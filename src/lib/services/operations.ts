import { randomUUID } from "node:crypto";
import {
  ActivityLog,
  Alert,
  EscalationPolicy,
  Incident,
  MaintenanceWindow,
  OnCallSchedule,
  Postmortem,
  Responder,
  Service,
} from "@/models";
import {
  alertActionSchema,
  incidentActionSchema,
  incidentCreateSchema,
  maintenanceInputSchema,
  policyInputSchema,
  postmortemInputSchema,
  postmortemUpdateSchema,
  scheduleInputSchema,
  serviceInputSchema,
  simulatedAlertSchema,
} from "@/lib/schemas";
import type { CollectionName } from "@/lib/domain";

type Resource = CollectionName;
type Query = URLSearchParams;

export class OperationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "OperationError";
    this.status = status;
  }
}

function escapedRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function searchClause(query: Query, fields: string[]) {
  const term = query.get("q")?.trim();
  return term
    ? {
        $or: fields.map((field) => ({
          [field]: { $regex: escapedRegex(term), $options: "i" },
        })),
      }
    : {};
}

function filtersFor(resource: Resource, query: Query): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  const status = query.get("status");
  const team = query.get("team");
  const serviceId = query.get("serviceId");
  if (status && status !== "all") filter.status = status;
  if (team && team !== "all") filter.team = team;
  if (serviceId) filter.serviceId = serviceId;
  const searchFields: Record<string, string[]> = {
    incidents: ["publicId", "title", "serviceName", "assignee"],
    services: ["name", "description", "team", "owner", "tags"],
    alerts: ["alertId", "title", "serviceName", "source"],
    schedules: ["name", "team"],
    policies: ["name", "team", "description"],
    responders: ["name", "email", "team", "role"],
    maintenance: ["title", "owner", "description"],
    postmortems: ["title", "incidentNumber", "rootCause"],
    analytics: [],
  };
  return { ...filter, ...searchClause(query, searchFields[resource] ?? []) };
}

export async function listResource(resource: Resource, query: Query) {
  if (resource === "analytics") return getAnalytics();
  const filter = filtersFor(resource, query);
  const limit = Math.min(200, Math.max(1, Number(query.get("limit")) || 100));
  switch (resource) {
    case "incidents":
      return Incident.find(filter as never).sort({ startedAt: -1 }).limit(limit).lean();
    case "services":
      return Service.find(filter as never).sort({ name: 1 }).limit(limit).lean();
    case "alerts":
      return Alert.find(filter as never).sort({ createdAt: -1 }).limit(limit).lean();
    case "schedules":
      return OnCallSchedule.find(filter as never).sort({ name: 1 }).limit(limit).lean();
    case "policies":
      return EscalationPolicy.find(filter as never).sort({ name: 1 }).limit(limit).lean();
    case "responders":
      return Responder.find(filter as never).sort({ team: 1, name: 1 }).limit(limit).lean();
    case "maintenance":
      return MaintenanceWindow.find(filter as never).sort({ startsAt: 1 }).limit(limit).lean();
    case "postmortems":
      return Postmortem.find(filter as never).sort({ updatedAt: -1 }).limit(limit).lean();
  }
}

export async function getResourceDetail(resource: Resource, id: string) {
  if (resource === "incidents") {
    const record = await Incident.findOne({ publicId: id }).lean();
    if (!record) throw new OperationError("Incident not found.", 404);
    const timeline = await ActivityLog.find({ incidentNumber: id })
      .sort({ createdAt: 1 })
      .lean();
    return { record, timeline };
  }
  const lookups: Partial<Record<Resource, [typeof Service, string]>> = {
    services: [Service, "slug"],
    alerts: [Alert, "alertId"],
    schedules: [OnCallSchedule, "scheduleId"],
    policies: [EscalationPolicy, "policyId"],
    responders: [Responder, "email"],
    maintenance: [MaintenanceWindow, "windowId"],
    postmortems: [Postmortem, "postmortemId"],
  };
  const lookup = lookups[resource];
  if (!lookup) throw new OperationError("This resource does not support item details.", 400);
  const [model, key] = lookup;
  const record = await model.findOne({ [key]: id } as never).lean();
  if (!record) throw new OperationError("Record not found.", 404);
  return { record };
}

export async function getAnalytics() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const [allIncidents, recentIncidents, serviceCount] =
    await Promise.all([
      Incident.find({}, { status: 1, serviceId: 1, startedAt: 1, acknowledgedAt: 1, resolvedAt: 1 }).lean(),
      Incident.find({ startedAt: { $gte: sevenDaysAgo } }, { startedAt: 1 }).lean(),
      Service.countDocuments(),
    ]);
  const active = allIncidents.filter((incident) => incident.status !== "resolved");
  const resolved = allIncidents.filter((incident) => incident.status === "resolved");
  const acknowledged = allIncidents.filter((incident) => incident.acknowledgedAt);
  const meanAcknowledgementMs = acknowledged.length
    ? acknowledged.reduce(
        (total, incident) =>
          total +
          new Date(incident.acknowledgedAt!).getTime() -
          new Date(incident.startedAt).getTime(),
        0,
      ) / acknowledged.length
    : 0;
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() - (6 - index) * 86_400_000);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      count: recentIncidents.filter(
        (incident) => new Date(incident.startedAt).toISOString().slice(0, 10) === key,
      ).length,
    };
  });
  return {
    totals: {
      activeIncidents: active.length,
      triggered: active.filter((incident) => incident.status === "triggered").length,
      acknowledged: active.filter((incident) => incident.status === "acknowledged").length,
      resolvedToday: resolved.filter(
        (incident) =>
          incident.resolvedAt &&
          new Date(incident.resolvedAt).toDateString() ===
          new Date().toDateString(),
      ).length,
      serviceCount,
      impactedServices: new Set(active.map((incident) => incident.serviceId)).size,
      meanAcknowledgementMs,
      totalResolved: resolved.length,
    },
    days,
  };
}

async function addActivity(
  incident: { _id: unknown; publicId: string },
  type: string,
  actor: string,
  message: string,
) {
  return ActivityLog.create({
    eventKey: randomUUID(),
    incidentId: incident._id,
    incidentNumber: incident.publicId,
    type,
    actor,
    message,
  });
}

async function refreshServiceHealth(serviceId: string) {
  const service = await Service.findOne({ slug: serviceId });
  if (!service || service.status === "maintenance") return;
  const activeCount = await Incident.countDocuments({
    serviceId,
    status: { $ne: "resolved" },
  });
  service.status = activeCount > 0 ? "degraded" : "healthy";
  await service.save();
}

export async function createIncident(input: unknown) {
  const data = incidentCreateSchema.parse(input);
  let serviceId = data.serviceId;
  let serviceName = "";
  let title = data.title;
  let description = data.description;
  let severity = data.severity;
  let source = data.source;
  let alert;
  if (data.fromAlertId) {
    alert = await Alert.findOne({ alertId: data.fromAlertId });
    if (!alert) throw new OperationError("Alert not found.", 404);
    serviceId = alert.serviceId;
    serviceName = alert.serviceName;
    title = alert.title;
    description = alert.description;
    severity = alert.severity;
    source = alert.source;
  } else {
    const service = await Service.findOne({ slug: serviceId });
    if (!service) throw new OperationError("Select an existing service.", 422);
    serviceName = service.name;
  }
  const now = new Date();
  const publicId = `PD-${now.getTime()}`;
  const incident = await Incident.create({
    publicId,
    title,
    description,
    serviceId,
    serviceName,
    urgency: data.urgency,
    severity,
    status: "triggered",
    assignee: data.assignee,
    assigneeEmail: data.assigneeEmail,
    source,
    environment: "Production",
    responders: data.assignee === "Unassigned" ? [] : [data.assignee],
    alertCount: alert ? 1 : 0,
    startedAt: now,
  });
  await addActivity(
    incident,
    "triggered",
    data.fromAlertId ? "Alert inbox" : "Alex Rivera",
    `Incident created${data.fromAlertId ? ` from ${data.fromAlertId}` : ""}.`,
  );
  await Service.updateOne({ slug: serviceId }, { $set: { status: "degraded" } });
  if (alert) {
    alert.status = "grouped";
    alert.incidentNumber = publicId;
    await alert.save();
  }
  return incident.toObject();
}

export async function createResource(resource: Resource, input: unknown) {
  if (resource === "incidents") return createIncident(input);
  switch (resource) {
    case "services": {
      const data = serviceInputSchema.parse(input);
      const base = data.name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const slug = `${base || "service"}-${Date.now().toString(36)}`;
      return (await Service.create({ ...data, slug })).toObject();
    }
    case "alerts": {
      const data = simulatedAlertSchema.parse(input);
      const service = await Service.findOne({ slug: data.serviceId });
      if (!service) throw new OperationError("Select an existing service.", 422);
      return (
        await Alert.create({
          ...data,
          alertId: `AL-${Date.now()}`,
          serviceName: service.name,
          dedupKey: data.dedupKey || `${service.slug}:${Date.now()}`,
          status: "triggered",
        })
      ).toObject();
    }
    case "schedules": {
      const data = scheduleInputSchema.parse(input);
      const scheduleId = `schedule-${Date.now().toString(36)}`;
      return (await OnCallSchedule.create({ ...data, scheduleId })).toObject();
    }
    case "policies": {
      const data = policyInputSchema.parse(input);
      const policyId = `policy-${Date.now().toString(36)}`;
      return (await EscalationPolicy.create({ ...data, policyId })).toObject();
    }
    case "maintenance": {
      const data = maintenanceInputSchema.parse(input);
      const windowId = `MW-${Date.now()}`;
      return (
        await MaintenanceWindow.create({
          ...data,
          windowId,
          startsAt: new Date(data.startsAt),
          endsAt: new Date(data.endsAt),
        })
      ).toObject();
    }
    case "postmortems": {
      const data = postmortemInputSchema.parse(input);
      const incident = await Incident.findOne({ publicId: data.incidentNumber });
      if (!incident) throw new OperationError("Incident not found.", 404);
      const existing = await Postmortem.findOne({ incidentNumber: data.incidentNumber });
      if (existing) throw new OperationError("A postmortem already exists for this incident.", 409);
      const postmortemId = `PM-${Date.now()}`;
      return (await Postmortem.create({ ...data, postmortemId })).toObject();
    }
    case "responders":
    case "analytics":
      throw new OperationError("This resource does not support creation.", 405);
  }
}

export async function updateResource(resource: Resource, id: string, input: unknown) {
  switch (resource) {
    case "services": {
      const data = serviceInputSchema.parse(input);
      return Service.findOneAndUpdate(
        { slug: id },
        { $set: data },
        { new: true, runValidators: true },
      ).lean();
    }
    case "schedules": {
      const data = scheduleInputSchema.parse(input);
      return OnCallSchedule.findOneAndUpdate(
        { scheduleId: id },
        { $set: data },
        { new: true, runValidators: true },
      ).lean();
    }
    case "policies": {
      const data = policyInputSchema.parse(input);
      return EscalationPolicy.findOneAndUpdate(
        { policyId: id },
        { $set: data },
        { new: true, runValidators: true },
      ).lean();
    }
    case "maintenance": {
      const data = maintenanceInputSchema.parse(input);
      return MaintenanceWindow.findOneAndUpdate(
        { windowId: id },
        {
          $set: {
            ...data,
            startsAt: new Date(data.startsAt),
            endsAt: new Date(data.endsAt),
          },
        },
        { new: true, runValidators: true },
      ).lean();
    }
    case "postmortems": {
      const data = postmortemUpdateSchema.parse(input);
      return Postmortem.findOneAndUpdate(
        { postmortemId: id },
        { $set: data },
        { new: true, runValidators: true },
      ).lean();
    }
    default:
      throw new OperationError("This resource does not support updates.", 405);
  }
}

export async function deleteResource(resource: Resource, id: string) {
  if (resource !== "services") {
    throw new OperationError("Only services can be deleted from this workspace.", 405);
  }
  const activeCount = await Incident.countDocuments({
    serviceId: id,
    status: { $ne: "resolved" },
  });
  if (activeCount > 0) {
    throw new OperationError("Resolve or reassign active incidents before deleting this service.", 409);
  }
  const result = await Service.deleteOne({ slug: id });
  if (result.deletedCount === 0) throw new OperationError("Service not found.", 404);
  return { deleted: true, id };
}

type ScheduleForRouting = {
  weeklyCoverage: { day: number; participantEmail: string }[];
  participants: { name: string; email: string }[];
};
type PolicyForRouting = {
  repeatCount: number;
  rules: {
    level: number;
    delayMinutes: number;
    targetType: "user" | "schedule" | "team";
    target: string;
    notify: string;
  }[];
};

async function resolveEscalationResponder(
  targetType: "user" | "schedule" | "team",
  target: string,
) {
  if (targetType === "user") {
    return Responder.findOne({ name: target }).lean();
  }
  if (targetType === "schedule") {
    const schedule = (await OnCallSchedule.findOne({ name: target }).lean()) as
      | ScheduleForRouting
      | null;
    if (!schedule) return null;
    const coverage = schedule.weeklyCoverage.find(
      (shift) => shift.day === new Date().getDay(),
    );
    if (!coverage) return null;
    return (
      schedule.participants.find(
        (participant) => participant.email === coverage.participantEmail,
      ) ?? null
    );
  }
  return Responder.findOne({
    team: target,
    availability: { $in: ["on-call", "available"] },
  })
    .sort({ availability: 1, name: 1 })
    .lean();
}

export async function performIncidentAction(input: unknown) {
  const action = incidentActionSchema.parse(input);
  const incident = await Incident.findOne({ publicId: action.publicId });
  if (!incident) throw new OperationError("Incident not found.", 404);
  const now = new Date();
  switch (action.action) {
    case "acknowledge":
      if (incident.status !== "triggered") {
        throw new OperationError("Only triggered incidents can be acknowledged.", 409);
      }
      incident.status = "acknowledged";
      incident.acknowledgedAt = now;
      await incident.save();
      await addActivity(incident, "acknowledged", action.actor, "Acknowledged the incident.");
      break;
    case "assign":
      if (incident.status === "resolved") {
        throw new OperationError("Reopen the incident before assigning a responder.", 409);
      }
      incident.assignee = action.assignee;
      incident.assigneeEmail = action.assigneeEmail;
      incident.responders = [...new Set([...incident.responders, action.assignee])];
      await incident.save();
      await addActivity(incident, "assigned", action.actor, `Assigned to ${action.assignee}.`);
      break;
    case "escalate":
      if (incident.status === "resolved") {
        throw new OperationError("Reopen the incident before escalating it.", 409);
      }
      {
        const service = await Service.findOne({ slug: incident.serviceId }).lean();
        const policy = service?.escalationPolicyId
          ? ((await EscalationPolicy.findOne({ policyId: service.escalationPolicyId }).lean()) as
              | PolicyForRouting
              | null)
          : null;
        const steps = policy?.rules.slice().sort((left, right) => left.level - right.level) ?? [];
        const currentLevel = incident.escalationLevel ?? 1;
        let nextStep = steps.find((step) => step.level > currentLevel);
        if (!nextStep && policy && policy.repeatCount > 0) nextStep = steps[0];
        if (policy && steps.length > 0 && !nextStep) {
          throw new OperationError("This escalation policy has no remaining steps.", 409);
        }
        incident.escalationLevel = nextStep?.level ?? Math.min(currentLevel + 1, 10);
        let targetName = action.target;
        let notify = "simulated only";
        let delay = 0;
        if (nextStep) {
          targetName = nextStep.target;
          notify = nextStep.notify;
          delay = nextStep.delayMinutes;
          const responder = await resolveEscalationResponder(
            nextStep.targetType,
            nextStep.target,
          );
          if (responder && "email" in responder && "name" in responder) {
            targetName = responder.name;
            incident.assignee = responder.name;
            incident.assigneeEmail = responder.email;
            incident.responders = [...new Set([...incident.responders, responder.name])];
          }
        }
        await incident.save();
        const delayText = delay > 0 ? ` · configured delay ${delay} min` : "";
        await addActivity(
          incident,
          "escalated",
          action.actor,
          `Escalated to ${targetName} at policy level ${incident.escalationLevel}${delayText}. Notifications (${notify}) are simulated only.`,
        );
      }
      break;
    case "resolve":
      if (incident.status === "resolved") {
        throw new OperationError("This incident is already resolved.", 409);
      }
      incident.status = "resolved";
      incident.resolvedAt = now;
      await incident.save();
      await addActivity(incident, "resolved", action.actor, action.message);
      await refreshServiceHealth(incident.serviceId);
      break;
    case "reopen":
      if (incident.status !== "resolved") {
        throw new OperationError("Only resolved incidents can be reopened.", 409);
      }
      incident.status = "triggered";
      incident.resolvedAt = undefined;
      incident.acknowledgedAt = undefined;
      await incident.save();
      await addActivity(incident, "reopened", action.actor, action.message);
      await Service.updateOne({ slug: incident.serviceId }, { $set: { status: "degraded" } });
      break;
    case "note":
      await addActivity(incident, "note", action.actor, action.message);
      break;
  }
  const timeline = await ActivityLog.find({ incidentNumber: incident.publicId })
    .sort({ createdAt: 1 })
    .lean();
  return { incident: incident.toObject(), timeline };
}

export async function performAlertAction(input: unknown) {
  const action = alertActionSchema.parse(input);
  const alert = await Alert.findOne({ alertId: action.alertId });
  if (!alert) throw new OperationError("Alert not found.", 404);
  if (action.action === "acknowledge") {
    if (alert.status === "resolved" || alert.status === "grouped") {
      throw new OperationError("This alert is already grouped or resolved.", 409);
    }
    alert.status = "acknowledged";
    await alert.save();
    return alert.toObject();
  }
  if (alert.incidentNumber) {
    const existing = await Incident.findOne({ publicId: alert.incidentNumber }).lean();
    if (existing) return existing;
  }
  return createIncident({
    title: alert.title,
    description: alert.description,
    serviceId: alert.serviceId,
    urgency: alert.severity === "SEV 1" ? "high" : "low",
    severity: alert.severity,
    source: alert.source,
    assignee: action.assignee,
    fromAlertId: alert.alertId,
  });
}

