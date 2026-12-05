export const INCIDENT_STATUSES = [
  "triggered",
  "acknowledged",
  "investigating",
  "resolved",
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const URGENCIES = ["high", "low"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const SEVERITIES = ["SEV 1", "SEV 2", "SEV 3", "SEV 4"] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface ServiceRecord {
  _id: string;
  slug: string;
  name: string;
  description: string;
  team: string;
  owner: string;
  tier: number;
  status: "healthy" | "degraded" | "maintenance";
  escalationPolicyId: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface IncidentRecord {
  _id: string;
  publicId: string;
  title: string;
  description: string;
  serviceId: string;
  serviceName: string;
  urgency: Urgency;
  severity: Severity;
  status: IncidentStatus;
  assignee: string;
  assigneeEmail: string;
  source: string;
  environment: string;
  escalationLevel: number;
  responders: string[];
  alertCount: number;
  startedAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LogRecord {
  _id: string;
  eventKey: string;
  incidentId?: string;
  incidentNumber?: string;
  type: string;
  actor: string;
  message: string;
  createdAt: string;
}

export interface AlertRecord {
  _id: string;
  alertId: string;
  title: string;
  description: string;
  serviceId: string;
  serviceName: string;
  severity: Severity;
  status: "triggered" | "acknowledged" | "grouped" | "resolved";
  source: string;
  dedupKey: string;
  incidentNumber?: string;
  createdAt: string;
}

export interface ScheduleRecord {
  _id: string;
  scheduleId: string;
  name: string;
  team: string;
  timezone: string;
  rotationLengthDays: number;
  participants: { name: string; email: string; color: string }[];
  weeklyCoverage: {
    day: number;
    start: string;
    end: string;
    participantEmail: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface EscalationPolicyRecord {
  _id: string;
  policyId: string;
  name: string;
  description: string;
  team: string;
  serviceIds: string[];
  repeatCount: number;
  rules: {
    level: number;
    delayMinutes: number;
    targetType: "user" | "schedule" | "team";
    target: string;
    notify: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface ResponderRecord {
  _id: string;
  email: string;
  name: string;
  team: string;
  role: string;
  timezone: string;
  phoneLabel: string;
  availability: "on-call" | "available" | "off-duty";
  color: string;
}

export interface MaintenanceRecord {
  _id: string;
  windowId: string;
  title: string;
  serviceIds: string[];
  description: string;
  owner: string;
  startsAt: string;
  endsAt: string;
  status: "scheduled" | "active" | "completed";
}

export interface PostmortemRecord {
  _id: string;
  postmortemId: string;
  incidentNumber: string;
  title: string;
  status: "draft" | "in-review" | "published";
  detection: string;
  impact: string;
  rootCause: string;
  timeline: { at: string; label: string; detail: string }[];
  actionItems: {
    title: string;
    assignee: string;
    status: "open" | "in-progress" | "done";
    dueAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export type CollectionName =
  | "incidents"
  | "services"
  | "alerts"
  | "schedules"
  | "policies"
  | "responders"
  | "maintenance"
  | "postmortems"
  | "analytics";
