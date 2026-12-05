"use client";

import { FormEvent, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import type {
  EscalationPolicyRecord,
  IncidentRecord,
  MaintenanceRecord,
  PostmortemRecord,
  ResponderRecord,
  ScheduleRecord,
  ServiceRecord,
} from "@/lib/domain";

export type DialogKind =
  | "incident"
  | "service"
  | "alert"
  | "schedule"
  | "policy"
  | "maintenance"
  | "postmortem";

type Props = {
  kind: DialogKind;
  initial?:
    | ServiceRecord
    | ScheduleRecord
    | EscalationPolicyRecord
    | MaintenanceRecord
    | PostmortemRecord
    | IncidentRecord;
  services: ServiceRecord[];
  policies: EscalationPolicyRecord[];
  responders: ResponderRecord[];
  incidents: IncidentRecord[];
  postmortemIncidentNumbers: string[];
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
};

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const defaultColors = ["#7666c9", "#4086bd", "#3c987e", "#d57861", "#aa6e9a", "#a88645"];

function localDateTime(hoursFromNow: number) {
  const date = new Date(Date.now() + hoursFromNow * 3_600_000);
  date.setMinutes(0, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function dateTimeInput(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function fieldText(value: unknown, fallback = "") {
  return typeof value === "string" || typeof value === "number" ? String(value) : fallback;
}

function inputErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return "Could not save this record.";
}

export default function RecordDialog({
  kind,
  initial,
  services,
  policies,
  responders,
  incidents,
  postmortemIncidentNumbers,
  onClose,
  onSubmit,
}: Props) {
  const initialRecord = initial as Record<string, unknown> | undefined;
  const [values, setValues] = useState<Record<string, string>>({
    title: fieldText(initialRecord?.title),
    name: fieldText(initialRecord?.name),
    description: fieldText(initialRecord?.description),
    team: fieldText(initialRecord?.team, responders[0]?.team ?? "Platform"),
    owner: fieldText(initialRecord?.owner, "Alex Rivera"),
    serviceId: fieldText(initialRecord?.serviceId, services[0]?.slug ?? ""),
    urgency: fieldText(initialRecord?.urgency, "high"),
    severity: fieldText(initialRecord?.severity, "SEV 2"),
    source: fieldText(initialRecord?.source, "Simulated monitor"),
    dedupKey: fieldText(initialRecord?.dedupKey),
    tier: fieldText(initialRecord?.tier, "2"),
    status: fieldText(
      initialRecord?.status,
      kind === "postmortem" ? "draft" : kind === "maintenance" ? "scheduled" : "healthy",
    ),
    escalationPolicyId: fieldText(initialRecord?.escalationPolicyId),
    tags: Array.isArray(initialRecord?.tags) ? initialRecord.tags.join(", ") : "",
    timezone: fieldText(initialRecord?.timezone, "America/Los_Angeles"),
    rotationLengthDays: fieldText(initialRecord?.rotationLengthDays, "7"),
    repeatCount: fieldText(initialRecord?.repeatCount, "0"),
    startsAt: initialRecord?.startsAt
      ? dateTimeInput(String(initialRecord.startsAt))
      : localDateTime(24),
    endsAt: initialRecord?.endsAt
      ? dateTimeInput(String(initialRecord.endsAt))
      : localDateTime(26),
    incidentNumber: fieldText(
      initialRecord?.incidentNumber,
      incidents.find((incident) => !postmortemIncidentNumbers.includes(incident.publicId))?.publicId ?? "",
    ),
    detection: fieldText(initialRecord?.detection),
    impact: fieldText(initialRecord?.impact),
    rootCause: fieldText(initialRecord?.rootCause),
  });
  const initialParticipants = (
    initialRecord?.participants as ScheduleRecord["participants"] | undefined
  ) ?? [
    ...responders.slice(0, 2).map((responder, index) => ({
      name: responder.name,
      email: responder.email,
      color: responder.color || defaultColors[index],
    })),
  ];
  const [participants, setParticipants] = useState(initialParticipants);
  const [weeklyCoverage, setWeeklyCoverage] = useState<
    ScheduleRecord["weeklyCoverage"]
  >(
    (initialRecord?.weeklyCoverage as ScheduleRecord["weeklyCoverage"] | undefined) ??
      Array.from({ length: 7 }, (_, day) => ({
        day,
        start: "09:00",
        end: "17:00",
        participantEmail:
          initialParticipants[day % Math.max(1, initialParticipants.length)]?.email ?? "",
      })),
  );
  const [rules, setRules] = useState<
    EscalationPolicyRecord["rules"]
  >(
    (initialRecord?.rules as EscalationPolicyRecord["rules"] | undefined) ?? [
      { level: 1, delayMinutes: 0, targetType: "schedule", target: "Platform Engineering", notify: "Push, email" },
      { level: 2, delayMinutes: 10, targetType: "user", target: "Sam Rivera", notify: "Push, email" },
    ],
  );
  const [serviceIds, setServiceIds] = useState<string[]>(
    (initialRecord?.serviceIds as string[] | undefined) ?? [],
  );
  const [timeline, setTimeline] = useState<PostmortemRecord["timeline"]>(
    (initialRecord?.timeline as PostmortemRecord["timeline"] | undefined) ?? [],
  );
  const [actionItems, setActionItems] = useState<PostmortemRecord["actionItems"]>(
    (initialRecord?.actionItems as PostmortemRecord["actionItems"] | undefined) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const identifier = initialRecord?.[
    kind === "service"
      ? "slug"
      : kind === "schedule"
        ? "scheduleId"
        : kind === "policy"
          ? "policyId"
          : kind === "maintenance"
            ? "windowId"
            : kind === "postmortem"
              ? "postmortemId"
              : ""
  ];
  const editing = Boolean(identifier);

  const title = useMemo(() => {
    const labels: Record<DialogKind, string> = {
      incident: "Create incident",
      service: editing ? "Edit service" : "Create service",
      alert: "Simulate alert",
      schedule: editing ? "Edit on-call schedule" : "Create on-call schedule",
      policy: editing ? "Edit escalation policy" : "Create escalation policy",
      maintenance: editing ? "Edit maintenance window" : "Schedule maintenance",
      postmortem: editing ? "Edit postmortem" : "Create postmortem",
    };
    return labels[kind];
  }, [editing, kind]);

  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      let payload: Record<string, unknown>;
      if (kind === "incident") {
        payload = {
          title: values.title,
          description: values.description,
          serviceId: values.serviceId,
          urgency: values.urgency,
          severity: values.severity,
          source: "Manual",
        };
      } else if (kind === "service") {
        payload = {
          name: values.name,
          description: values.description,
          team: values.team,
          owner: values.owner,
          tier: Number(values.tier),
          status: values.status,
          escalationPolicyId: values.escalationPolicyId,
          tags: values.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        };
      } else if (kind === "alert") {
        payload = {
          title: values.title,
          description: values.description,
          serviceId: values.serviceId,
          severity: values.severity,
          source: values.source,
          dedupKey: values.dedupKey || undefined,
        };
      } else if (kind === "schedule") {
        payload = {
          name: values.name,
          team: values.team,
          timezone: values.timezone,
          rotationLengthDays: Number(values.rotationLengthDays),
          participants,
          weeklyCoverage,
        };
      } else if (kind === "policy") {
        payload = {
          name: values.name,
          description: values.description,
          team: values.team,
          repeatCount: Number(values.repeatCount),
          serviceIds,
          rules,
        };
      } else if (kind === "maintenance") {
        payload = {
          title: values.title,
          description: values.description,
          owner: values.owner,
          serviceIds,
          startsAt: new Date(values.startsAt).toISOString(),
          endsAt: new Date(values.endsAt).toISOString(),
          status: values.status,
        };
      } else {
        payload = {
          incidentNumber: values.incidentNumber,
          title: values.title,
          status: values.status || "draft",
          detection: values.detection,
          impact: values.impact,
          rootCause: values.rootCause,
          timeline,
          actionItems,
        };
      }
      await onSubmit(payload);
    } catch (submitError) {
      setError(inputErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  function toggleService(id: string) {
    setServiceIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="record-modal-title">
        <div className="modal-header">
          <div><span className="modal-kicker">OPERATIONS WORKSPACE</span><h2 id="record-modal-title">{title}</h2></div>
          <button className="icon-button" aria-label="Close dialog" type="button" onClick={onClose}><X size={17} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            {(kind === "incident" || kind === "alert") && (
              <>
                <Field label="Title" name="title" value={values.title} onChange={setValue} placeholder="What is happening?" required autoFocus />
                <div className="form-grid two">
                  <SelectField label="Service" name="serviceId" value={values.serviceId} onChange={setValue} required options={services.map((service) => [service.slug, service.name])} />
                  <SelectField label="Severity" name="severity" value={values.severity} onChange={setValue} options={["SEV 1", "SEV 2", "SEV 3", "SEV 4"].map((item) => [item, item])} />
                  {kind === "incident" && <SelectField label="Urgency" name="urgency" value={values.urgency} onChange={setValue} options={[["high", "High"], ["low", "Low"]]} />}
                  {kind === "alert" && <Field label="Simulated source" name="source" value={values.source} onChange={setValue} placeholder="e.g. Datadog monitor" required />}
                </div>
                <Field label="Description" name="description" value={values.description} onChange={setValue} multiline placeholder="Add context for responders…" />
                {kind === "alert" && <Field label="Deduplication key (optional)" name="dedupKey" value={values.dedupKey} onChange={setValue} placeholder="checkout-latency-prod" />}
                {kind === "alert" && <p className="form-hint">Creates a synthetic alert in this local demo. Nothing is paged or sent externally.</p>}
              </>
            )}

            {kind === "service" && (
              <>
                <Field label="Service name" name="name" value={values.name} onChange={setValue} placeholder="e.g. Checkout API" required autoFocus />
                <Field label="Description" name="description" value={values.description} onChange={setValue} placeholder="What does this service do?" multiline />
                <div className="form-grid two">
                  <Field label="Owning team" name="team" value={values.team} onChange={setValue} required />
                  <Field label="Service owner" name="owner" value={values.owner} onChange={setValue} required />
                  <SelectField label="Criticality tier" name="tier" value={values.tier} onChange={setValue} options={[["1", "Tier 1 · Critical"], ["2", "Tier 2 · High"], ["3", "Tier 3 · Standard"], ["4", "Tier 4 · Low"]]} />
                  <SelectField label="Health status" name="status" value={values.status} onChange={setValue} options={[["healthy", "Healthy"], ["degraded", "Degraded"], ["maintenance", "Maintenance"]]} />
                </div>
                <SelectField label="Escalation policy" name="escalationPolicyId" value={values.escalationPolicyId} onChange={setValue} options={[["", "No policy assigned"], ...policies.map((policy) => [policy.policyId, policy.name] as [string, string])]} />
                <Field label="Tags" name="tags" value={values.tags} onChange={setValue} placeholder="production, customer-facing" />
                <p className="form-hint">Separate tags with commas. Service ownership and metadata are stored in MongoDB.</p>
              </>
            )}

            {kind === "schedule" && (
              <>
                <div className="form-grid two">
                  <Field label="Schedule name" name="name" value={values.name} onChange={setValue} placeholder="Platform Engineering" required autoFocus />
                  <Field label="Team" name="team" value={values.team} onChange={setValue} required />
                  <SelectField label="Timezone" name="timezone" value={values.timezone} onChange={setValue} options={[["America/Los_Angeles", "Pacific Time"], ["America/Chicago", "Central Time"], ["America/New_York", "Eastern Time"], ["Europe/London", "London"], ["UTC", "UTC"]]} />
                  <Field label="Rotation length (days)" name="rotationLengthDays" value={values.rotationLengthDays} onChange={setValue} type="number" min="1" max="90" required />
                </div>
                <div className="form-subhead"><div><strong>Schedule participants</strong><small>These people can be assigned weekly coverage.</small></div><button className="inline-add" type="button" onClick={() => setParticipants((current) => [...current, { name: "", email: "", color: defaultColors[current.length % defaultColors.length] }])}><Plus size={13} /> Add responder</button></div>
                <div className="participant-editor">{participants.map((participant, index) => <div className="participant-edit-row" key={`participant-${index}`}><span className="participant-color" style={{ backgroundColor: participant.color }} /><input aria-label={`Responder ${index + 1} name`} value={participant.name} placeholder="Name" onChange={(event) => setParticipants((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, name: event.target.value } : item))} /><input aria-label={`Responder ${index + 1} email`} value={participant.email} placeholder="email@northstar.demo" onChange={(event) => { const nextEmail = event.target.value; const oldEmail = participant.email; setParticipants((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, email: nextEmail } : item)); setWeeklyCoverage((current) => current.map((item) => item.participantEmail === oldEmail ? { ...item, participantEmail: nextEmail } : item)); }} /><button type="button" className="row-remove" aria-label={`Remove responder ${index + 1}`} onClick={() => { if (participants.length > 1) { const fallbackEmail = participants.find((_, currentIndex) => currentIndex !== index)?.email ?? ""; const removedEmail = participant.email; setParticipants((current) => current.filter((_, currentIndex) => currentIndex !== index)); setWeeklyCoverage((current) => current.map((item) => item.participantEmail === removedEmail ? { ...item, participantEmail: fallbackEmail } : item)); } }}>×</button></div>)}</div>
                <div className="form-subhead schedule-subhead"><div><strong>Weekly coverage</strong><small>Assign one responder and coverage hours to each day.</small></div></div>
                <div className="weekly-editor">{weeklyCoverage.map((coverage) => <div className="weekly-edit-row" key={coverage.day}><strong>{days[coverage.day]}</strong><select aria-label={`${days[coverage.day]} responder`} value={coverage.participantEmail} onChange={(event) => setWeeklyCoverage((current) => current.map((item) => item.day === coverage.day ? { ...item, participantEmail: event.target.value } : item))}>{participants.map((participant) => <option value={participant.email} key={participant.email}>{participant.name || participant.email}</option>)}</select><input aria-label={`${days[coverage.day]} start`} type="time" value={coverage.start} onChange={(event) => setWeeklyCoverage((current) => current.map((item) => item.day === coverage.day ? { ...item, start: event.target.value } : item))} /><span>to</span><input aria-label={`${days[coverage.day]} end`} type="time" value={coverage.end} onChange={(event) => setWeeklyCoverage((current) => current.map((item) => item.day === coverage.day ? { ...item, end: event.target.value } : item))} /></div>)}</div>
              </>
            )}

            {kind === "policy" && (
              <>
                <div className="form-grid two">
                  <Field label="Policy name" name="name" value={values.name} onChange={setValue} placeholder="Payments — Primary" required autoFocus />
                  <Field label="Owning team" name="team" value={values.team} onChange={setValue} required />
                </div>
                <Field label="Description" name="description" value={values.description} onChange={setValue} placeholder="When and how this policy routes incidents" multiline />
                <div className="form-subhead"><div><strong>Escalation levels</strong><small>Each level simulates a notification step.</small></div><button className="inline-add" type="button" onClick={() => setRules((current) => [...current, { level: current.length + 1, delayMinutes: 10, targetType: "user", target: "", notify: "Push, email" }])}><Plus size={13} /> Add level</button></div>
                <div className="rules-editor">{rules.map((rule, index) => <div className="rule-edit-row" key={`rule-${index}`}><div className="rule-level">LEVEL {index + 1}<small>{index === 0 ? "immediately" : `after ${rule.delayMinutes} min`}</small></div><select aria-label={`Level ${index + 1} target type`} value={rule.targetType} onChange={(event) => setRules((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, targetType: event.target.value as "user" | "schedule" | "team" } : item))}><option value="schedule">Schedule</option><option value="user">Responder</option><option value="team">Team</option></select><input aria-label={`Level ${index + 1} target`} value={rule.target} placeholder="Name or schedule" onChange={(event) => setRules((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, target: event.target.value } : item))} /><input aria-label={`Level ${index + 1} delay minutes`} type="number" min="0" max="1440" value={rule.delayMinutes} onChange={(event) => setRules((current) => current.map((item, currentIndex) => currentIndex === index ? { ...item, delayMinutes: Number(event.target.value) } : item))} /><span>min delay</span><button type="button" className="row-remove" aria-label={`Remove level ${index + 1}`} onClick={() => { if (rules.length > 1) setRules((current) => current.filter((_, currentIndex) => currentIndex !== index)); }}>×</button></div>)}</div>
                <div className="form-grid two"><Field label="Repeat policy (0–5)" name="repeatCount" value={values.repeatCount} onChange={setValue} type="number" min="0" max="5" /><div className="field"><label>Apply to services</label><div className="service-checklist">{services.map((service) => <label key={service.slug}><input type="checkbox" checked={serviceIds.includes(service.slug)} onChange={() => toggleService(service.slug)} />{service.name}</label>)}</div></div></div>
              </>
            )}

            {kind === "maintenance" && (
              <>
                <Field label="Window name" name="title" value={values.title} onChange={setValue} placeholder="Database maintenance" required autoFocus />
                <Field label="Description" name="description" value={values.description} onChange={setValue} placeholder="Planned change and expected impact" multiline />
                <Field label="Owner" name="owner" value={values.owner} onChange={setValue} required />
                <div className="form-grid two"><Field label="Starts" name="startsAt" value={values.startsAt} onChange={setValue} type="datetime-local" required /><Field label="Ends" name="endsAt" value={values.endsAt} onChange={setValue} type="datetime-local" required /></div>
                <div className="field"><label>Services to suppress</label><div className="service-checklist">{services.map((service) => <label key={service.slug}><input type="checkbox" checked={serviceIds.includes(service.slug)} onChange={() => toggleService(service.slug)} />{service.name}</label>)}</div></div>
                {editing && <SelectField label="Window status" name="status" value={values.status} onChange={setValue} options={[["scheduled", "Scheduled"], ["active", "Active"], ["completed", "Completed"]]} />}
              </>
            )}

            {kind === "postmortem" && (
              <>
                <div className="form-grid two">
                  <SelectField label="Related incident" name="incidentNumber" value={values.incidentNumber} onChange={setValue} required options={incidents.filter((incident) => !postmortemIncidentNumbers.includes(incident.publicId) || incident.publicId === values.incidentNumber).map((incident) => [incident.publicId, `${incident.publicId} · ${incident.title}`])} />
                  <Field label="Postmortem title" name="title" value={values.title} onChange={setValue} placeholder="Incident review" required />
                </div>
                {editing && <SelectField label="Review status" name="status" value={values.status} onChange={setValue} options={[["draft", "Draft"], ["in-review", "In review"], ["published", "Published"]]} />}
                <Field label="Detection" name="detection" value={values.detection} onChange={setValue} multiline placeholder="How was the incident detected?" />
                <Field label="Impact" name="impact" value={values.impact} onChange={setValue} multiline placeholder="Who or what was affected?" />
                <Field label="Root cause" name="rootCause" value={values.rootCause} onChange={setValue} multiline placeholder="Describe the contributing factors" />
                <div className="form-subhead"><div><strong>Timeline</strong><small>Key milestones from detection through resolution.</small></div><button className="inline-add" type="button" onClick={() => setTimeline((current) => [...current, { at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), label: "", detail: "" }])}><Plus size={13} /> Add event</button></div>
                <div className="postmortem-list-editor">{timeline.map((item, index) => <div className="postmortem-edit-row" key={`timeline-${index}`}><input aria-label={`Timeline event ${index + 1} time`} value={item.at} placeholder="09:30" onChange={(event) => setTimeline((current) => current.map((value, currentIndex) => currentIndex === index ? { ...value, at: event.target.value } : value))} /><input aria-label={`Timeline event ${index + 1} title`} value={item.label} placeholder="Event or milestone" onChange={(event) => setTimeline((current) => current.map((value, currentIndex) => currentIndex === index ? { ...value, label: event.target.value } : value))} /><button type="button" className="row-remove" aria-label={`Remove event ${index + 1}`} onClick={() => setTimeline((current) => current.filter((_, currentIndex) => currentIndex !== index))}>×</button></div>)}</div>
                <div className="form-subhead"><div><strong>Follow-up actions</strong><small>Track reliability improvements from this review.</small></div><button className="inline-add" type="button" onClick={() => setActionItems((current) => [...current, { title: "", assignee: "Unassigned", status: "open", dueAt: "" }])}><Plus size={13} /> Add action</button></div>
                <div className="postmortem-list-editor">{actionItems.map((item, index) => <div className="action-edit-row" key={`action-${index}`}><input aria-label={`Action item ${index + 1}`} value={item.title} placeholder="Follow-up action" onChange={(event) => setActionItems((current) => current.map((value, currentIndex) => currentIndex === index ? { ...value, title: event.target.value } : value))} /><select aria-label={`Action item ${index + 1} assignee`} value={item.assignee} onChange={(event) => setActionItems((current) => current.map((value, currentIndex) => currentIndex === index ? { ...value, assignee: event.target.value } : value))}><option>Unassigned</option>{responders.map((responder) => <option key={responder.email}>{responder.name}</option>)}</select><select aria-label={`Action item ${index + 1} status`} value={item.status} onChange={(event) => setActionItems((current) => current.map((value, currentIndex) => currentIndex === index ? { ...value, status: event.target.value as "open" | "in-progress" | "done" } : value))}><option value="open">Open</option><option value="in-progress">In progress</option><option value="done">Done</option></select></div>)}</div>
              </>
            )}
            {error && <div className="form-error" role="alert">{error}</div>}
          </div>
          <div className="modal-footer"><span>Changes are saved to the local demo database.</span><div><button className="button button-quiet" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : kind === "alert" ? "Add simulated alert" : kind === "incident" ? "Create incident" : `Create ${kind === "policy" ? "policy" : kind}`}</button></div></div>
        </form>
      </section>
    </div>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
  autoFocus = false,
  min,
  max,
  multiline = false,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (name: string, value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  autoFocus?: boolean;
  min?: string;
  max?: string;
  multiline?: boolean;
}) {
  return (
    <div className={`field ${multiline ? "field-wide" : ""}`}>
      <label htmlFor={`field-${name}`}>{label}{required && <i> *</i>}</label>
      {multiline ? (
        <textarea id={`field-${name}`} name={name} value={value} onChange={(event) => onChange(name, event.target.value)} placeholder={placeholder} required={required} rows={3} />
      ) : (
        <input id={`field-${name}`} name={name} type={type} value={value} onChange={(event) => onChange(name, event.target.value)} placeholder={placeholder} required={required} autoFocus={autoFocus} min={min} max={max} />
      )}
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  required = false,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (name: string, value: string) => void;
  options: [string, string][];
  required?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={`field-${name}`}>{label}{required && <i> *</i>}</label>
      <select id={`field-${name}`} name={name} value={value} onChange={(event) => onChange(name, event.target.value)} required={required}>
        {options.map(([optionValue, optionLabel]) => <option value={optionValue} key={optionValue}>{optionLabel}</option>)}
      </select>
    </div>
  );
}
