"use client";

import {
  Activity,
  ArrowDown,
  ArrowUpRight,
  BellRing,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Flame,
  MoreHorizontal,
  Pencil,
  Search,
  Shield,
  Siren,
  Trash2,
  UserRound,
  UsersRound,
  Wrench,
} from "lucide-react";
import type {
  AlertRecord,
  EscalationPolicyRecord,
  IncidentRecord,
  MaintenanceRecord,
  PostmortemRecord,
  ResponderRecord,
  ScheduleRecord,
  ServiceRecord,
} from "@/lib/domain";

type Resource =
  | "service"
  | "schedule"
  | "policy"
  | "maintenance"
  | "postmortem";
type IncidentAction =
  | { action: "acknowledge"; publicId: string }
  | { action: "assign"; publicId: string; assignee: string; assigneeEmail: string }
  | { action: "escalate"; publicId: string; target: string }
  | { action: "resolve"; publicId: string; message: string }
  | { action: "reopen"; publicId: string; message: string }
  | { action: "note"; publicId: string; message: string };
type AlertAction =
  | { action: "acknowledge"; alertId: string }
  | { action: "create-incident"; alertId: string };

export type AnalyticsData = {
  totals: {
    activeIncidents: number;
    triggered: number;
    acknowledged: number;
    resolvedToday: number;
    serviceCount: number;
    impactedServices: number;
    meanAcknowledgementMs: number;
    totalResolved: number;
  };
  days: { date: string; label: string; count: number }[];
};

type Props = {
  section: string;
  incidents: IncidentRecord[];
  services: ServiceRecord[];
  alerts: AlertRecord[];
  schedules: ScheduleRecord[];
  policies: EscalationPolicyRecord[];
  responders: ResponderRecord[];
  maintenance: MaintenanceRecord[];
  postmortems: PostmortemRecord[];
  analytics: AnalyticsData | null;
  search: string;
  onSearch: (value: string) => void;
  statusFilter: string;
  onStatusFilter: (value: string) => void;
  onOpenIncident: (incident: IncidentRecord) => void;
  onOpenEditor: (resource: Resource, record: object) => void;
  onDeleteService: (service: ServiceRecord) => void;
  onIncidentAction: (action: IncidentAction) => Promise<void>;
  onAlertAction: (action: AlertAction) => Promise<void>;
  onCreatePostmortem: (incidentNumber: string, title: string) => void;
};

const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatRelative(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    "in-review": "In review",
    "in-progress": "In progress",
    "on-call": "On call",
    "off-duty": "Off duty",
  };
  return labels[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
}

export default function WorkspaceSections(props: Props) {
  switch (props.section) {
    case "services":
      return <ServicesView {...props} />;
    case "alerts":
      return <AlertsView {...props} />;
    case "schedules":
      return <SchedulesView {...props} />;
    case "policies":
      return <PoliciesView {...props} />;
    case "responders":
      return <RespondersView {...props} />;
    case "maintenance":
      return <MaintenanceView {...props} />;
    case "postmortems":
      return <PostmortemsView {...props} />;
    case "analytics":
      return <AnalyticsView {...props} />;
    default:
      return <IncidentsView {...props} />;
  }
}

function TableToolbar({
  search,
  onSearch,
  statusFilter,
  onStatusFilter,
  placeholder,
  statuses,
}: {
  search: string;
  onSearch: (value: string) => void;
  statusFilter: string;
  onStatusFilter: (value: string) => void;
  placeholder: string;
  statuses: [string, string][];
}) {
  return (
    <div className="panel-controls">
      <label className="table-search"><Search size={14} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
      <select className="table-filter" value={statusFilter} onChange={(event) => onStatusFilter(event.target.value)} aria-label="Filter by status">{statuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
    </div>
  );
}

function IncidentsView({
  incidents,
  services,
  analytics,
  search,
  onSearch,
  statusFilter,
  onStatusFilter,
  onOpenIncident,
}: Props) {
  const filtered = incidents.filter((incident) => {
    const query = search.trim().toLowerCase();
    const matchesText =
      !query ||
      [incident.publicId, incident.title, incident.serviceName, incident.assignee]
        .some((value) => value.toLowerCase().includes(query));
    return matchesText && (statusFilter === "all" || incident.status === statusFilter);
  });
  const active = incidents.filter((incident) => incident.status !== "resolved");
  const ackMs = analytics?.totals.meanAcknowledgementMs ?? 0;
  const ackLabel = ackMs > 0 ? `${Math.floor(ackMs / 60_000)}m ${Math.floor((ackMs % 60_000) / 1000)}s` : "—";
  const impacted = services.filter((service) => service.status !== "healthy").length;
  const metrics = [
    { label: "Active incidents", value: String(analytics?.totals.activeIncidents ?? active.length).padStart(2, "0"), note: `${analytics?.totals.triggered ?? active.filter((item) => item.status === "triggered").length} triggered · ${analytics?.totals.acknowledged ?? active.length} acknowledged`, icon: Siren, color: "red" },
    { label: "Acknowledgement", value: ackLabel, note: "Mean time to acknowledge", icon: Clock3, color: "blue" },
    { label: "Resolved today", value: String(analytics?.totals.resolvedToday ?? 0).padStart(2, "0"), note: "Incidents resolved in this workspace", icon: Shield, color: "green" },
    { label: "Impacted services", value: String(impacted).padStart(2, "0"), note: `of ${services.length} services affected`, icon: Flame, color: "amber" },
  ];
  return (
    <>
      <section className="metric-grid" aria-label="Incident overview">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          return <article className="metric-card" key={metric.label}><div className="metric-label">{metric.label}<span className={`metric-icon metric-${metric.color}`}><Icon size={15} /></span></div><div className="metric-value">{metric.value}</div><div className="metric-note">{metric.note}</div>{index < 3 && <div className={`metric-spark spark-${metric.color}`}>{(analytics?.days ?? [{ count: 2 }, { count: 4 }, { count: 3 }, { count: 6 }, { count: 4 }, { count: 7 }, { count: 5 }]).slice(-7).map((day, sparkIndex) => <span key={sparkIndex} style={{ height: `${18 + Math.min(day.count * 9, 75)}%` }} />)}</div>}{index === 3 && <div className="service-bars"><span style={{ width: "78%" }} /><span style={{ width: "51%" }} /><span style={{ width: "34%" }} /></div>}</article>;
        })}
      </section>
      <section className="panel incidents-panel">
        <div className="panel-heading"><div className="panel-title-block"><h2>Incidents</h2><span className="total-pill">{incidents.length}</span><span className="updated-text"><span className="live-dot" /> Live updates</span></div><TableToolbar search={search} onSearch={onSearch} statusFilter={statusFilter} onStatusFilter={onStatusFilter} placeholder="Search incidents" statuses={[["all", "All statuses"], ["triggered", "Triggered"], ["acknowledged", "Acknowledged"], ["investigating", "Investigating"], ["resolved", "Resolved"]]} /></div>
        <div className="table-wrap"><table className="incident-table"><thead><tr><th><input type="checkbox" aria-label="Select all incidents" /></th><th>INCIDENT</th><th>SERVICE</th><th>URGENCY</th><th>STATUS</th><th>ASSIGNED TO</th><th>CREATED</th><th /></tr></thead><tbody>
          {filtered.map((incident) => <tr key={incident.publicId} data-testid={`incident-row-${incident.publicId}`}><td><input type="checkbox" aria-label={`Select ${incident.publicId}`} /></td><td><button className="incident-title-button" type="button" onClick={() => onOpenIncident(incident)}><span className={`severity-bar ${incident.severity.toLowerCase().replace(" ", "-")}`} /><span className="incident-title-copy"><strong>{incident.title}</strong><small>{incident.publicId} <span>·</span> {incident.environment}</small></span></button></td><td><span className="service-cell"><span className="service-glyph">{incident.serviceName.slice(0, 1)}</span>{incident.serviceName}</span></td><td><span className={`severity-label ${incident.severity.toLowerCase().replace(" ", "-")}`}><span />{incident.severity}</span></td><td><span className={`status-label status-${incident.status}`}><span />{statusLabel(incident.status)}</span></td><td><span className="assigned-cell"><span className={`avatar avatar-${incident.assigneeEmail.split("@")[0].slice(0, 2) || "more"}`}>{incident.assignee === "Unassigned" ? "—" : initials(incident.assignee)}</span>{incident.assignee}</span></td><td className="time-cell">{formatRelative(incident.startedAt)}</td><td><button className="row-more" aria-label={`View ${incident.publicId}`} type="button" onClick={() => onOpenIncident(incident)}><ChevronRight size={16} /></button></td></tr>)}
          {filtered.length === 0 && <tr><td colSpan={8}><div className="table-empty"><Search size={18} /><strong>No matching incidents</strong><span>Try a different search or status filter.</span></div></td></tr>}
        </tbody></table></div>
        <div className="table-footer"><span>Showing <strong>{filtered.length}</strong> of <strong>{incidents.length}</strong> incidents</span><span>Sorted by most recently created</span></div>
      </section>
      <section className="bottom-grid">
        <article className="panel trend-panel"><div className="panel-heading"><div><h2>Incident activity</h2><p>Incident volume over the last 7 days</p></div><span className="chart-legend"><i /> Created</span></div><ActivityChart days={analytics?.days ?? []} /></article>
        <article className="panel response-panel"><div className="panel-heading"><div><h2>Response activity</h2><p>Current incident response</p></div><span className="response-safe-label">DEMO</span></div><div className="response-stat"><div className="response-stat-icon"><UsersRound size={17} /></div><div><span>On-call responders</span><strong>{new Set(respondersOnCall(services, incidents)).size || 3} <small>across {new Set(services.map((service) => service.team)).size} teams</small></strong></div><span className="response-avatars">{respondersOnCall(services, incidents).slice(0, 3).map((name) => <span className="avatar avatar-indigo" key={name}>{initials(name)}</span>)}</span></div><div className="response-stat"><div className="response-stat-icon"><BellRing size={17} /></div><div><span>Unacknowledged alerts</span><strong>{incidents.filter((incident) => incident.status === "triggered").reduce((total, incident) => total + incident.alertCount, 0)} <small className="urgent-small">· synthetic alerts</small></strong></div></div><div className="response-stat"><div className="response-stat-icon"><Clock3 size={17} /></div><div><span>Mean time to resolve</span><strong>28m 16s <small className="success-small">illustrative average</small></strong></div></div></article>
      </section>
    </>
  );
}

function respondersOnCall(_services: ServiceRecord[], incidents: IncidentRecord[]) {
  return [...new Set(incidents.filter((incident) => incident.status !== "resolved" && incident.assignee !== "Unassigned").map((incident) => incident.assignee))];
}

function ActivityChart({ days }: { days: AnalyticsData["days"] }) {
  const values = days.length ? days : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, index) => ({ label, count: [2, 4, 3, 5, 2, 6, 4][index], date: "" }));
  const max = Math.max(1, ...values.map((day) => day.count));
  return <div className="chart-area"><div className="chart-y-labels"><span>{max}</span><span>{Math.ceil(max * .75)}</span><span>{Math.ceil(max * .5)}</span><span>{Math.ceil(max * .25)}</span><span>0</span></div><div className="chart-content"><div className="chart-grid"><i /><i /><i /><i /><i /></div><div className="chart-columns">{values.map((day) => <div className="chart-col" key={day.date || day.label}><div className="bar-stack" style={{ height: `${Math.max(7, (day.count / max) * 90)}%` }}><i style={{ height: "43%" }} /></div><span>{day.label}</span></div>)}</div></div></div>;
}

function ServicesView({ services, incidents, search, onSearch, onOpenEditor, onDeleteService }: Props) {
  const filtered = services.filter((service) => [service.name, service.team, service.owner, service.tags.join(" ")].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <section className="panel collection-panel"><div className="panel-heading"><div className="panel-title-block"><h2>Service directory</h2><span className="total-pill">{filtered.length}</span></div><TableToolbar search={search} onSearch={onSearch} statusFilter="all" onStatusFilter={() => undefined} placeholder="Search services" statuses={[["all", "All services"]]} /></div><div className="table-wrap"><table className="wide-table"><thead><tr><th>SERVICE</th><th>HEALTH</th><th>TEAM</th><th>OWNER</th><th>TIER</th><th>OPEN INCIDENTS</th><th>TAGS</th><th /></tr></thead><tbody>{filtered.map((service) => { const count = incidents.filter((incident) => incident.serviceId === service.slug && incident.status !== "resolved").length; return <tr key={service.slug}><td><div className="directory-name"><span className="service-glyph">{service.name.slice(0, 1)}</span><span><strong>{service.name}</strong><small>{service.description}</small></span></div></td><td><span className={`service-health health-${service.status}`}><i />{statusLabel(service.status)}</span></td><td>{service.team}</td><td><span className="owner-cell"><span className="avatar avatar-indigo">{initials(service.owner)}</span>{service.owner}</span></td><td><span className={`tier-pill tier-${service.tier}`}>TIER {service.tier}</span></td><td><span className={count ? "open-count" : "muted-count"}>{count} open</span></td><td><div className="tag-list">{service.tags.slice(0, 2).map((tag) => <span key={tag}>{tag}</span>)}</div></td><td><div className="row-actions"><button type="button" aria-label={`Edit ${service.name}`} onClick={() => onOpenEditor("service", service)}><Pencil size={14} /></button><button type="button" aria-label={`Delete ${service.name}`} onClick={() => onDeleteService(service)}><Trash2 size={14} /></button></div></td></tr>; })}{filtered.length === 0 && <EmptyRow colSpan={8} label="No services match this search." />}</tbody></table></div><div className="collection-footer">Service health is demo status only. Ownership, tags, and escalation policy mappings persist locally.</div></section>;
}

function AlertsView({ alerts, services, search, onSearch, statusFilter, onStatusFilter, onAlertAction }: Props) {
  const filtered = alerts.filter((alert) => [alert.alertId, alert.title, alert.serviceName, alert.source].join(" ").toLowerCase().includes(search.toLowerCase()) && (statusFilter === "all" || alert.status === statusFilter));
  return <section className="panel collection-panel"><div className="panel-heading"><div className="panel-title-block"><h2>Alert inbox</h2><span className="total-pill">{alerts.filter((alert) => alert.status === "triggered").length} active</span></div><TableToolbar search={search} onSearch={onSearch} statusFilter={statusFilter} onStatusFilter={onStatusFilter} placeholder="Search alerts" statuses={[["all", "All alert states"], ["triggered", "Triggered"], ["acknowledged", "Acknowledged"], ["grouped", "Grouped"], ["resolved", "Resolved"]]} /></div><div className="table-wrap"><table className="wide-table alert-table"><thead><tr><th>ALERT</th><th>SERVICE</th><th>SEVERITY</th><th>STATUS</th><th>SOURCE</th><th>CREATED</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map((alert) => <tr key={alert.alertId}><td><div className="directory-name"><span className={`alert-indicator ${alert.severity.toLowerCase().replace(" ", "-")}`}><BellRing size={14} /></span><span><strong>{alert.title}</strong><small>{alert.alertId} · {alert.dedupKey}</small></span></div></td><td>{alert.serviceName}</td><td><span className={`severity-label ${alert.severity.toLowerCase().replace(" ", "-")}`}><i />{alert.severity}</span></td><td><span className={`status-label status-${alert.status === "grouped" ? "acknowledged" : alert.status}`}><i />{statusLabel(alert.status)}</span></td><td><span className="source-chip">{alert.source}</span></td><td>{formatRelative(alert.createdAt)}</td><td><div className="alert-actions">{alert.status === "triggered" && <button type="button" className="small-action" onClick={() => void onAlertAction({ action: "acknowledge", alertId: alert.alertId })}><Check size={12} /> Ack</button>}{!alert.incidentNumber && alert.status !== "resolved" && <button type="button" className="small-action primary" onClick={() => void onAlertAction({ action: "create-incident", alertId: alert.alertId })}><Siren size={12} /> Create incident</button>}{alert.incidentNumber && <span className="linked-incident">{alert.incidentNumber}</span>}</div></td></tr>)}{filtered.length === 0 && <EmptyRow colSpan={7} label="No alerts match this filter." />}</tbody></table></div><div className="collection-footer">Simulated monitor events only — no third-party alert sources or paging integrations are connected. {services.length} services monitored in this demo.</div></section>;
}

function SchedulesView({ schedules, responders, onOpenEditor }: Props) {
  const today = new Date().getDay();
  return <div className="schedule-view">{schedules.map((schedule) => { const current = schedule.weeklyCoverage.find((coverage) => coverage.day === today); const currentPerson = schedule.participants.find((person) => person.email === current?.participantEmail); return <article className="panel schedule-card" key={schedule.scheduleId}><div className="schedule-card-head"><div className="schedule-title"><span className="schedule-icon"><CalendarDays size={17} /></span><div><h2>{schedule.name}</h2><p>{schedule.team} · {schedule.timezone.replaceAll("_", " ")}</p></div></div><div className="schedule-head-actions"><span className="on-call-now"><i /> ON CALL NOW</span><button className="button button-table" type="button" onClick={() => onOpenEditor("schedule", schedule)}><Pencil size={13} /> Edit schedule</button></div></div><div className="current-oncall"><span className="current-label">CURRENT PRIMARY</span><span className="avatar avatar-indigo">{initials(currentPerson?.name ?? "—")}</span><strong>{currentPerson?.name ?? "Unassigned"}</strong><span className="current-window">{current?.start ?? "09:00"}–{current?.end ?? "17:00"} · {schedule.timezone}</span><button className="subtle-link" type="button" onClick={() => onOpenEditor("schedule", schedule)}>View rotation <ChevronRight size={13} /></button></div><div className="schedule-week"><div className="week-heading"><strong>Weekly coverage</strong><span>Rotation changes every {schedule.rotationLengthDays} days</span></div><div className="week-grid">{dayLabels.map((label, day) => { const shift = schedule.weeklyCoverage.find((coverage) => coverage.day === day); const person = schedule.participants.find((participant) => participant.email === shift?.participantEmail); return <div className={`week-day ${today === day ? "today" : ""}`} key={day}><span className="week-day-label">{label}{today === day && <i />}</span><div className="week-person" title={person?.name}><span className="week-avatar" style={{ backgroundColor: person?.color ?? "#c3ccda" }}>{initials(person?.name ?? "?")}</span><strong>{person?.name.split(" ")[0] ?? "Open"}</strong></div><small>{shift?.start ?? "09:00"}–{shift?.end ?? "17:00"}</small></div>; })}</div></div><div className="schedule-card-foot"><span><UsersRound size={13} /> {schedule.participants.length} rotation members</span><span><Clock3 size={13} /> {schedule.timezone}</span><span>{responders.filter((responder) => responder.team === schedule.team).length} responders in team</span></div></article>; })}{schedules.length === 0 && <EmptyPanel icon={<CalendarDays size={19} />} title="No schedules yet" detail="Create a weekly on-call rotation for your team." />}</div>;
}

function PoliciesView({ policies, services, onOpenEditor }: Props) {
  return <div className="policy-list">{policies.map((policy) => <article className="panel policy-card" key={policy.policyId}><div className="policy-card-top"><div className="policy-title"><span className="policy-icon"><ArrowUpRight size={17} /></span><div><h2>{policy.name}</h2><p>{policy.description || "No description added."}</p></div></div><button className="button button-table" type="button" onClick={() => onOpenEditor("policy", policy)}><Pencil size={13} /> Edit policy</button></div><div className="policy-meta"><span><UsersRound size={13} /> {policy.team}</span><span><Activity size={13} /> {policy.serviceIds.length} services</span><span><RotateCycleIcon /> repeats {policy.repeatCount}×</span></div><div className="policy-steps">{policy.rules.slice().sort((a, b) => a.level - b.level).map((rule, index) => <div className="policy-step-wrap" key={`${policy.policyId}-${rule.level}`}><div className="policy-step"><span className="level-number">{rule.level}</span><div className="step-copy"><span>Notify {statusLabel(rule.targetType)}</span><strong>{rule.target}</strong><small>{rule.notify}</small></div><span className="step-delay">{rule.delayMinutes === 0 ? "Immediately" : `After ${rule.delayMinutes} min`}</span></div>{index < policy.rules.length - 1 && <div className="step-connector" />}</div>)}</div><div className="policy-services"><span>Applied to</span><div className="tag-list">{policy.serviceIds.map((id) => { const service = services.find((item) => item.slug === id); return <span key={id}>{service?.name ?? id}</span>; })}{policy.serviceIds.length === 0 && <em>No services assigned</em>}</div></div></article>)}{policies.length === 0 && <EmptyPanel icon={<ArrowUpRight size={18} />} title="No escalation policies" detail="Set up routing rules for incident response." />}</div>;
}

function RotateCycleIcon() {
  return <ArrowDown size={13} className="repeat-icon" />;
}

function RespondersView({ responders, schedules, incidents }: Props) {
  return <><div className="responder-summary"><div className="panel"><span>Total responders</span><strong>{responders.length}</strong><small>Across {new Set(responders.map((responder) => responder.team)).size} teams</small></div><div className="panel"><span>On-call now</span><strong>{responders.filter((responder) => responder.availability === "on-call").length}</strong><small>Across {schedules.length} schedules</small></div><div className="panel"><span>Available</span><strong>{responders.filter((responder) => responder.availability === "available").length}</strong><small>Ready to be assigned</small></div></div><div className="responder-grid">{responders.map((responder) => { const assigned = incidents.filter((incident) => incident.assigneeEmail === responder.email && incident.status !== "resolved").length; return <article className="panel responder-card" key={responder.email}><div className="responder-card-head"><span className="avatar responder-avatar" style={{ backgroundColor: responder.color }}>{initials(responder.name)}</span><span className={`availability-pill availability-${responder.availability}`}><i />{statusLabel(responder.availability)}</span><button type="button" className="dots-button" aria-label={`More options for ${responder.name}`}><MoreHorizontal size={17} /></button></div><h2>{responder.name}</h2><p>{responder.role}</p><div className="responder-team"><span className="team-dot" style={{ backgroundColor: responder.color }} />{responder.team}</div><div className="responder-meta"><span><Clock3 size={13} />{responder.timezone.replaceAll("_", " ")}</span><span><Siren size={13} />{assigned} active incident{assigned === 1 ? "" : "s"}</span></div></article>; })}</div></>;
}

function MaintenanceView({ maintenance, services, onOpenEditor }: Props) {
  const current = maintenance.filter((window) => window.status === "active");
  const upcoming = maintenance.filter((window) => window.status === "scheduled");
  const complete = maintenance.filter((window) => window.status === "completed");
  return <div className="maintenance-layout"><section className="panel maintenance-board"><div className="panel-heading"><div><h2>Planned work</h2><p>{current.length} active · {upcoming.length} upcoming · {complete.length} completed</p></div><Wrench size={17} className="muted-icon" /></div><div className="maintenance-list">{[...current, ...upcoming, ...complete].map((window) => <MaintenanceRow key={window.windowId} window={window} services={services} onEdit={() => onOpenEditor("maintenance", window)} />)}{maintenance.length === 0 && <div className="empty-panel-inline">No maintenance windows are scheduled yet.</div>}</div></section><aside className="panel maintenance-note"><span className="maintenance-note-icon"><Shield size={17} /></span><h2>Keep alerting quiet during planned work</h2><p>Maintenance windows are local simulations that mark planned service work. They do not suppress notifications from any external system.</p><div className="maintenance-note-stat"><span>Scheduled windows</span><strong>{maintenance.length}</strong></div><div className="maintenance-note-stat"><span>Covered services</span><strong>{new Set(maintenance.flatMap((window) => window.serviceIds)).size}</strong></div></aside></div>;
}

function MaintenanceRow({ window, services, onEdit }: { window: MaintenanceRecord; services: ServiceRecord[]; onEdit: () => void }) {
  return <article className="maintenance-row"><div className={`maintenance-status-mark ${window.status}`}><Wrench size={15} /></div><div className="maintenance-row-main"><div className="maintenance-row-title"><h3>{window.title}</h3><span className={`maintenance-status status-${window.status}`}>{statusLabel(window.status)}</span></div><p>{window.description}</p><div className="maintenance-row-meta"><span><CalendarDays size={12} />{formatDate(window.startsAt)} – {formatDate(window.endsAt)}</span><span><UserRound size={12} />{window.owner}</span></div><div className="tag-list">{window.serviceIds.map((id) => <span key={id}>{services.find((service) => service.slug === id)?.name ?? id}</span>)}</div></div><button className="button button-table" type="button" onClick={onEdit}><Pencil size={13} /> Manage</button></article>;
}

function PostmortemsView({ postmortems, incidents, onOpenEditor, onCreatePostmortem }: Props) {
  return <div className="postmortem-view"><div className="postmortem-list">{postmortems.map((postmortem) => <article className="panel postmortem-card" key={postmortem.postmortemId}><div className="postmortem-top"><span className="postmortem-icon"><BookOpenCheck size={17} /></span><span className={`postmortem-status postmortem-${postmortem.status}`}>{statusLabel(postmortem.status)}</span><button className="dots-button" type="button" aria-label={`More options for ${postmortem.postmortemId}`}><MoreHorizontal size={17} /></button></div><h2>{postmortem.title}</h2><p className="postmortem-incident">{postmortem.incidentNumber} <span>·</span> {incidents.find((incident) => incident.publicId === postmortem.incidentNumber)?.serviceName ?? "Service"}</p><p className="postmortem-summary">{postmortem.impact || postmortem.detection || "Add incident impact and detection details."}</p><div className="postmortem-progress"><span><Check size={12} /> {postmortem.actionItems.filter((action) => action.status === "done").length}/{postmortem.actionItems.length} action items complete</span><span>{postmortem.timeline.length} timeline events</span></div><div className="postmortem-card-foot"><span>Updated {formatRelative(postmortem.updatedAt)}</span><button className="subtle-link" type="button" onClick={() => onOpenEditor("postmortem", postmortem)}>Open review <ChevronRight size={13} /></button></div></article>)}{postmortems.length === 0 && <EmptyPanel icon={<BookOpenCheck size={19} />} title="No postmortems yet" detail="Create a review from a resolved incident to capture what happened." />}</div><aside className="panel postmortem-aside"><div className="postmortem-aside-icon"><BookOpenCheck size={18} /></div><h2>Turn incidents into learning</h2><p>Capture detection, impact, root cause, and follow-up tasks in one review.</p><span className="postmortem-aside-stat"><strong>{postmortems.filter((item) => item.status !== "published").length}</strong> reviews need attention</span><div className="postmortem-select"><label htmlFor="postmortem-incident">Start from an incident</label><select id="postmortem-incident" defaultValue=""><option value="" disabled>Select a resolved incident…</option>{incidents.filter((incident) => incident.status === "resolved" && !postmortems.some((item) => item.incidentNumber === incident.publicId)).map((incident) => <option value={incident.publicId} key={incident.publicId}>{incident.publicId} · {incident.title}</option>)}</select><button className="button button-primary" type="button" onClick={() => { const select = document.getElementById("postmortem-incident") as HTMLSelectElement | null; const incident = incidents.find((item) => item.publicId === select?.value); if (incident) onCreatePostmortem(incident.publicId, incident.title); }}>Create postmortem</button></div></aside></div>;
}

function AnalyticsView({ analytics, incidents, services }: Props) {
  const totals = analytics?.totals;
  const active = incidents.filter((incident) => incident.status !== "resolved");
  const sevCounts = ["SEV 1", "SEV 2", "SEV 3", "SEV 4"].map((severity) => ({ severity, count: incidents.filter((incident) => incident.severity === severity).length }));
  const maxSev = Math.max(1, ...sevCounts.map((item) => item.count));
  return <><div className="analytics-kpis"><div className="panel"><span>Active incidents</span><strong>{totals?.activeIncidents ?? active.length}</strong><small>Currently open</small></div><div className="panel"><span>Avg. acknowledgement</span><strong>{totals?.meanAcknowledgementMs ? `${Math.floor(totals.meanAcknowledgementMs / 60_000)}m ${Math.floor((totals.meanAcknowledgementMs % 60_000) / 1000)}s` : "—"}</strong><small>Across acknowledged incidents</small></div><div className="panel"><span>Resolved incidents</span><strong>{totals?.totalResolved ?? incidents.filter((incident) => incident.status === "resolved").length}</strong><small>In this demo workspace</small></div><div className="panel"><span>Impacted services</span><strong>{totals?.impactedServices ?? services.filter((service) => service.status !== "healthy").length}</strong><small>Of {services.length} total services</small></div></div><div className="analytics-grid"><section className="panel analytics-chart-panel"><div className="panel-heading"><div><h2>Incident volume</h2><p>Created incidents over the last seven days</p></div><span className="chart-legend"><i /> Incidents</span></div><ActivityChart days={analytics?.days ?? []} /></section><section className="panel severity-panel"><div className="panel-heading"><div><h2>Incidents by severity</h2><p>All incident records in the workspace</p></div></div><div className="severity-breakdown">{sevCounts.map((item) => <div className="severity-breakdown-row" key={item.severity}><span className={`severity-label ${item.severity.toLowerCase().replace(" ", "-")}`}><i />{item.severity}</span><div className="severity-track"><span className={item.severity.toLowerCase().replace(" ", "-")} style={{ width: `${(item.count / maxSev) * 100}%` }} /></div><strong>{item.count}</strong></div>)}</div></section></div><section className="panel reliability-note"><span><Activity size={16} /></span><div><strong>Demo analytics</strong><p>Metrics are calculated from synthetic records stored in the local MongoDB database. No real outage data or third-party telemetry is used.</p></div></section></>;
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
  return <tr><td colSpan={colSpan}><div className="table-empty"><Search size={18} /><strong>{label}</strong></div></td></tr>;
}

function EmptyPanel({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <section className="panel section-placeholder"><div className="placeholder-icon">{icon}</div><h2>{title}</h2><p>{detail}</p></section>;
}
