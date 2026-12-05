"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  LayoutDashboard,
  LifeBuoy,
  Plus,
  Search,
  Settings2,
  Siren,
  UsersRound,
  Wrench,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import IncidentDetail from "@/components/incident-detail";
import RecordDialog, { type DialogKind } from "@/components/record-dialog";
import WorkspaceSections, { type AnalyticsData } from "@/components/workspace-sections";
import type {
  AlertRecord,
  EscalationPolicyRecord,
  IncidentRecord,
  LogRecord,
  MaintenanceRecord,
  PostmortemRecord,
  ResponderRecord,
  ScheduleRecord,
  ServiceRecord,
} from "@/lib/domain";

type Resource =
  | "incidents"
  | "services"
  | "alerts"
  | "schedules"
  | "policies"
  | "responders"
  | "maintenance"
  | "postmortems"
  | "analytics";

type DataStore = {
  incidents: IncidentRecord[];
  services: ServiceRecord[];
  alerts: AlertRecord[];
  schedules: ScheduleRecord[];
  policies: EscalationPolicyRecord[];
  responders: ResponderRecord[];
  maintenance: MaintenanceRecord[];
  postmortems: PostmortemRecord[];
  analytics: AnalyticsData | null;
};

const emptyData: DataStore = {
  incidents: [],
  services: [],
  alerts: [],
  schedules: [],
  policies: [],
  responders: [],
  maintenance: [],
  postmortems: [],
  analytics: null,
};

const navGroups = [
  {
    label: "Operations",
    items: [
      { name: "Incidents", href: "/", icon: Siren, key: "incidents" as const },
      { name: "Alerts", href: "/alerts", icon: Bell, key: "alerts" as const },
      { name: "Services", href: "/services", icon: Activity, key: "services" as const },
      { name: "On-call", href: "/schedules", icon: CalendarDays, key: "schedules" as const },
      { name: "Escalation policies", href: "/policies", icon: ArrowUpRight, key: "policies" as const },
      { name: "Responders", href: "/responders", icon: UsersRound, key: "responders" as const },
    ],
  },
  {
    label: "Reliability",
    items: [
      { name: "Maintenance windows", href: "/maintenance", icon: Wrench, key: "maintenance" as const },
      { name: "Postmortems", href: "/postmortems", icon: BookOpenCheck, key: "postmortems" as const },
      { name: "Analytics", href: "/analytics", icon: LayoutDashboard, key: "analytics" as const },
    ],
  },
];

const pageCopy: Record<string, { title: string; subtitle: string; create?: DialogKind }> = {
  "/": { title: "Incidents", subtitle: "Triage and manage active incidents across your services.", create: "incident" },
  "/incidents": { title: "Incidents", subtitle: "Triage and manage active incidents across your services.", create: "incident" },
  "/alerts": { title: "Alert inbox", subtitle: "Review incoming signals and group related alerts.", create: "alert" },
  "/services": { title: "Services", subtitle: "Monitor service health and maintain clear ownership.", create: "service" },
  "/schedules": { title: "On-call schedules", subtitle: "See who's on call and manage weekly rotations.", create: "schedule" },
  "/policies": { title: "Escalation policies", subtitle: "Route incidents to the right responders, every time.", create: "policy" },
  "/responders": { title: "Responders", subtitle: "People and teams ready to help resolve incidents." },
  "/maintenance": { title: "Maintenance windows", subtitle: "Coordinate planned work without noisy alert inboxes.", create: "maintenance" },
  "/postmortems": { title: "Postmortems", subtitle: "Learn from incidents and track reliability follow-ups.", create: "postmortem" },
  "/analytics": { title: "Analytics", subtitle: "Understand incident trends and response performance." },
};

const resourceForDialog: Record<DialogKind, Resource> = {
  incident: "incidents",
  service: "services",
  alert: "alerts",
  schedule: "schedules",
  policy: "policies",
  maintenance: "maintenance",
  postmortem: "postmortems",
};

async function getWorkspaceData(): Promise<DataStore> {
  const resources: Resource[] = [
    "incidents", "services", "alerts", "schedules", "policies",
    "responders", "maintenance", "postmortems", "analytics",
  ];
  const responses = await Promise.all(
    resources.map(async (resource) => {
      const response = await fetch(`/api/${resource}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? `Could not load ${resource}.`);
      return [resource, result] as const;
    }),
  );
  const next = { ...emptyData };
  for (const [resource, records] of responses) {
    if (resource === "analytics") next.analytics = records as AnalyticsData;
    else next[resource] = records as never;
  }
  return next;
}

function Logo() {
  return <div className="brand-lockup" aria-label="PagerDuty reference"><span className="brand-mark"><span /></span><span className="brand-name">pagerduty</span><span className="brand-reference">REFERENCE</span></div>;
}

function recordKey(kind: DialogKind, record: object) {
  const values = record as Record<string, unknown>;
  const keyName: Record<DialogKind, string> = {
    incident: "publicId",
    service: "slug",
    alert: "alertId",
    schedule: "scheduleId",
    policy: "policyId",
    maintenance: "windowId",
    postmortem: "postmortemId",
  };
  return String(values[keyName[kind]] ?? "");
}

export default function OperationsConsole() {
  const pathname = usePathname();
  const page = pageCopy[pathname] ?? pageCopy["/"];
  const section = pathname.replace(/^\//, "") || "incidents";
  const [data, setData] = useState<DataStore>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialog, setDialog] = useState<{ kind: DialogKind; record?: object } | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState("");
  const [incidentDetail, setIncidentDetail] = useState<{ record: IncidentRecord; timeline: LogRecord[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const refresh = useCallback(async () => {
    setData(await getWorkspaceData());
    setError("");
  }, []);

  useEffect(() => {
    let active = true;
    getWorkspaceData()
      .then((freshData) => active && setData(freshData))
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not connect to the local workspace.");
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedIncidentId) return;
    let active = true;
    fetch(`/api/incidents?id=${encodeURIComponent(selectedIncidentId)}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load incident details.");
        if (active) setIncidentDetail(result);
      })
      .catch((detailError: unknown) => {
        if (active) setNotice(detailError instanceof Error ? detailError.message : "Could not load the timeline.");
      })
      .finally(() => active && setDetailLoading(false));
    return () => { active = false; };
  }, [selectedIncidentId, data.incidents]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function send(resource: Resource, method: "POST" | "PATCH" | "DELETE", payload?: Record<string, unknown>, id?: string) {
    const url = id && method === "DELETE" ? `/api/${resource}?id=${encodeURIComponent(id)}` : `/api/${resource}`;
    const response = await fetch(url, {
      method,
      headers: method === "DELETE" ? undefined : { "Content-Type": "application/json" },
      body: method === "DELETE" ? undefined : JSON.stringify(payload ?? {}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "The operation could not be completed.");
    await refresh();
    if (selectedIncidentId) {
      const detailResponse = await fetch(`/api/incidents?id=${encodeURIComponent(selectedIncidentId)}`, { cache: "no-store" });
      if (detailResponse.ok) setIncidentDetail(await detailResponse.json());
    }
    return result;
  }

  async function submitRecord(payload: Record<string, unknown>) {
    if (!dialog) return;
    const resource = resourceForDialog[dialog.kind];
    if (dialog.record && recordKey(dialog.kind, dialog.record) && dialog.kind !== "incident" && dialog.kind !== "alert") {
      await send(resource, "PATCH", { id: recordKey(dialog.kind, dialog.record), ...payload });
      const labels: Record<DialogKind, string> = {
        incident: "Incident",
        service: "Service",
        alert: "Alert",
        schedule: "On-call schedule",
        policy: "Escalation policy",
        maintenance: "Maintenance window",
        postmortem: "Postmortem",
      };
      setNotice(`${labels[dialog.kind]} updated.`);
    } else {
      await send(resource, "POST", payload);
      setNotice(dialog.kind === "alert" ? "Synthetic alert added to the inbox." : "Record created successfully.");
    }
    setDialog(null);
  }

  async function handleIncidentAction(action: {
    action: string;
    publicId: string;
    assignee?: string;
    assigneeEmail?: string;
    target?: string;
    message?: string;
  }) {
    const result = await send("incidents", "PATCH", action);
    if (
      result &&
      typeof result === "object" &&
      "incident" in result &&
      "timeline" in result
    ) {
      const updated = result as { incident: IncidentRecord; timeline: LogRecord[] };
      setIncidentDetail({ record: updated.incident, timeline: updated.timeline });
    }
    const labels: Record<string, string> = {
      acknowledge: "Incident acknowledged.",
      assign: "Responder assigned.",
      escalate: "Escalation simulated.",
      resolve: "Incident resolved.",
      reopen: "Incident reopened.",
      note: "Timeline note added.",
    };
    setNotice(labels[action.action] ?? "Incident updated.");
  }

  async function handleAlertAction(action: { action: string; alertId: string }) {
    await send("alerts", "PATCH", action);
    setNotice(action.action === "acknowledge" ? "Alert acknowledged." : "Incident created from alert.");
  }

  async function deleteService(service: ServiceRecord) {
    try {
      await send("services", "DELETE", undefined, service.slug);
      setNotice(`${service.name} deleted.`);
    } catch (deleteError) {
      setNotice(deleteError instanceof Error ? deleteError.message : "Could not delete service.");
    }
  }

  const postmortemIncidentNumbers = useMemo(
    () => data.postmortems.map((postmortem) => postmortem.incidentNumber),
    [data.postmortems],
  );
  const activeIncidents = data.incidents.filter((incident) => incident.status !== "resolved").length;
  const activeAlerts = data.alerts.filter((alert) => alert.status === "triggered").length;
  const canCreate = Boolean(page.create);
  const selectedIncident = incidentDetail?.record ??
    data.incidents.find((incident) => incident.publicId === selectedIncidentId) ??
    null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Logo />
          <button className="workspace-switch" type="button" aria-label="Switch workspace">
            <span className="workspace-avatar">N</span>
            <span className="workspace-copy"><strong>Northstar Labs</strong><small>Operations</small></span>
            <ChevronDown size={15} />
          </button>
        </div>
        <label className="sidebar-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this view" aria-label="Search current view" /><kbd>⌘ K</kbd></label>
        <nav className="side-nav" aria-label="Main navigation">
          {navGroups.map((group) => <div className="nav-group" key={group.label}><div className="nav-group-label">{group.label}</div>{group.items.map(({ name, href, icon: Icon, key }) => {
            const active = section === key || (key === "incidents" && section === "incidents");
            const count = key === "incidents" ? activeIncidents : key === "alerts" ? activeAlerts : 0;
            return <Link className={`nav-item ${active ? "active" : ""}`} href={href} key={href}><Icon size={17} strokeWidth={1.8} /><span>{name}</span>{count > 0 && <span className={`nav-count ${key === "incidents" ? "nav-count-hot" : ""}`}>{count}</span>}</Link>;
          })}</div>)}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-bottom">
          <div className="on-call-card"><div className="on-call-card-head"><span className="presence-dot" /> ON CALL NOW <ChevronRight size={13} /></div>{data.responders.filter((responder) => responder.availability === "on-call").slice(0, 2).map((responder) => <div className="on-call-person" key={responder.email}><div className="avatar" style={{ backgroundColor: responder.color }}>{responder.name.split(" ").map((part) => part[0]).join("")}</div><div><strong>{responder.name}</strong><small>{responder.team} · local schedule</small></div></div>)}</div>
          <button className="nav-item sidebar-utility" type="button"><Settings2 size={17} /><span>Settings</span></button>
          <button className="nav-item sidebar-utility" type="button"><CircleHelp size={17} /><span>Help center</span><ArrowUpRight size={13} className="utility-arrow" /></button>
          <div className="profile-row"><div className="avatar avatar-coral">AR</div><div className="profile-copy"><strong>Alex Rivera</strong><small>Local workspace admin</small></div><ChevronDown size={15} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Northstar Labs</span><ChevronRight size={14} /><strong>{page.title}</strong></div>
          <div className="topbar-actions"><div className="system-health"><span className="health-pulse" /> Local demo · no paging</div><button className="icon-button" aria-label="Notifications" type="button" onClick={() => setNotice("Notifications are simulated in this local demo.")}><Bell size={17} />{activeAlerts > 0 && <i />}</button><button className="icon-button" aria-label="Help" type="button" onClick={() => setNotice("Synthetic data only. No external integrations are connected.")}><CircleHelp size={17} /></button><span className="topbar-divider" /><div className="avatar avatar-coral">AR</div></div>
        </header>

        <div className="page-content">
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> INCIDENT RESPONSE</div><h1>{page.title}</h1><p>{page.subtitle}</p></div><div className="heading-actions"><span className="workspace-status"><span className="presence-dot" />{loading ? "Connecting…" : "MongoDB connected"}</span>{canCreate && <button className="button button-primary" type="button" onClick={() => setDialog({ kind: page.create! })}><Plus size={15} /> <span>{page.create === "incident" ? "Create incident" : page.create === "alert" ? "Simulate alert" : page.create === "schedule" ? "New schedule" : page.create === "policy" ? "New policy" : page.create === "maintenance" ? "Schedule work" : page.create === "postmortem" ? "New postmortem" : "New service"}</span></button>}</div></div>

          {error && <div className="connection-banner" role="alert"><LifeBuoy size={16} /><div><strong>Unable to load the local workspace</strong><span>{error}. Check that MongoDB is running and try again.</span></div><button className="button button-table" type="button" onClick={() => { setLoading(true); refresh().catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Connection failed.")).finally(() => setLoading(false)); }}>Retry</button></div>}

          {!error && loading && <div className="loading-banner"><span className="loading-spinner" /> Loading workspace data…</div>}
          <WorkspaceSections
            section={section}
            incidents={data.incidents}
            services={data.services}
            alerts={data.alerts}
            schedules={data.schedules}
            policies={data.policies}
            responders={data.responders}
            maintenance={data.maintenance}
            postmortems={data.postmortems}
            analytics={data.analytics}
            search={search}
            onSearch={setSearch}
            statusFilter={statusFilter}
            onStatusFilter={setStatusFilter}
            onOpenIncident={(incident) => { setDetailLoading(true); setSelectedIncidentId(incident.publicId); }}
            onOpenEditor={(resource, record) => setDialog({ kind: resource, record })}
            onDeleteService={(service) => void deleteService(service)}
            onIncidentAction={handleIncidentAction}
            onAlertAction={handleAlertAction}
            onCreatePostmortem={(incidentNumber, title) => setDialog({ kind: "postmortem", record: { incidentNumber, title } as unknown as IncidentRecord })}
          />
          <footer className="page-footer"><span>PagerDuty Reference · Synthetic demo data</span><span>All times shown in your local timezone <ChevronDown size={12} /></span></footer>
        </div>
      </main>

      {dialog && <RecordDialog key={`${dialog.kind}-${dialog.record ? recordKey(dialog.kind, dialog.record) : "new"}`} kind={dialog.kind} initial={dialog.record as never} services={data.services} policies={data.policies} responders={data.responders} incidents={data.incidents} postmortemIncidentNumbers={postmortemIncidentNumbers} onClose={() => setDialog(null)} onSubmit={submitRecord} />}
      {selectedIncident && <IncidentDetail incident={selectedIncident} timeline={incidentDetail?.record.publicId === selectedIncident.publicId ? incidentDetail.timeline : []} responders={data.responders} onAction={handleIncidentAction} onClose={() => { setSelectedIncidentId(""); setIncidentDetail(null); setDetailLoading(false); }} />}
      {selectedIncidentId && detailLoading && <div className="detail-loading">Loading incident timeline…</div>}
      {notice && <div className="toast" role="status"><span className="toast-check">✓</span>{notice}<button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}>×</button></div>}
    </div>
  );
}
