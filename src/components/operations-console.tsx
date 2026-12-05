"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUpRight,
  Bell,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Command,
  Filter,
  Flame,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  ListFilter,
  Plus,
  Search,
  Settings2,
  Shield,
  Siren,
  UsersRound,
  Wrench,
} from "lucide-react";

const navigation = [
  {
    label: "Operations",
    items: [
      { name: "Incidents", href: "/", icon: Siren, count: "4" },
      { name: "Alerts", href: "/alerts", icon: Bell, count: "12" },
      { name: "Services", href: "/services", icon: Activity },
      { name: "On-call", href: "/schedules", icon: CalendarDays },
      { name: "Escalation policies", href: "/policies", icon: ArrowUpRight },
      { name: "Responders", href: "/responders", icon: UsersRound },
    ],
  },
  {
    label: "Reliability",
    items: [
      { name: "Maintenance windows", href: "/maintenance", icon: Wrench },
      { name: "Postmortems", href: "/postmortems", icon: BookOpenCheck },
      { name: "Analytics", href: "/analytics", icon: LayoutDashboard },
    ],
  },
];

const incidents = [
  {
    id: "PD-2841",
    title: "Elevated checkout latency in us-east-1",
    service: "Checkout API",
    severity: "SEV 1",
    status: "Triggered",
    owner: "Maya Chen",
    time: "2 min ago",
    initials: "MC",
  },
  {
    id: "PD-2840",
    title: "Payment authorization error rate above threshold",
    service: "Payments",
    severity: "SEV 2",
    status: "Acknowledged",
    owner: "Jordan Lee",
    time: "14 min ago",
    initials: "JL",
  },
  {
    id: "PD-2839",
    title: "Queue depth approaching capacity",
    service: "Event Pipeline",
    severity: "SEV 2",
    status: "Investigating",
    owner: "Sam Rivera",
    time: "31 min ago",
    initials: "SR",
  },
  {
    id: "PD-2837",
    title: "Elevated 5xx responses on public API",
    service: "Public API",
    severity: "SEV 3",
    status: "Resolved",
    owner: "Alex Morgan",
    time: "1 hr ago",
    initials: "AM",
  },
];

const sectionTitles: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Incidents", subtitle: "Triage and manage active incidents across your services." },
  "/alerts": { title: "Alert inbox", subtitle: "Review incoming signals and group related alerts." },
  "/services": { title: "Services", subtitle: "Monitor service health and ownership." },
  "/schedules": { title: "On-call schedules", subtitle: "See who's on call and manage rotations." },
  "/policies": { title: "Escalation policies", subtitle: "Route incidents to the right responders." },
  "/responders": { title: "Responders", subtitle: "People and teams ready to help resolve incidents." },
  "/maintenance": { title: "Maintenance windows", subtitle: "Coordinate planned work without noisy alerts." },
  "/postmortems": { title: "Postmortems", subtitle: "Learn from incidents and track follow-up actions." },
  "/analytics": { title: "Analytics", subtitle: "Understand incident trends and response performance." },
};

function Logo() {
  return (
    <div className="brand-lockup" aria-label="PagerDuty reference">
      <span className="brand-mark"><span /></span>
      <span className="brand-name">pagerduty</span>
      <span className="brand-reference">REFERENCE</span>
    </div>
  );
}

export default function OperationsConsole() {
  const pathname = usePathname();
  const page = sectionTitles[pathname] ?? sectionTitles["/"];
  const isIncidents = pathname === "/";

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
        <div className="sidebar-search">
          <Search size={15} />
          <span>Search anything</span>
          <kbd>⌘ K</kbd>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map(({ name, href, icon: Icon, count }) => {
                const active = pathname === href;
                return (
                  <Link className={`nav-item ${active ? "active" : ""}`} href={href} key={href}>
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{name}</span>
                    {count && <span className={`nav-count ${name === "Incidents" ? "nav-count-hot" : ""}`}>{count}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-bottom">
          <div className="on-call-card">
            <div className="on-call-card-head"><span className="presence-dot" /> ON CALL NOW <ChevronRight size={13} /></div>
            <div className="on-call-person"><div className="avatar avatar-indigo">MC</div><div><strong>Maya Chen</strong><small>Platform · until 9:00 AM</small></div></div>
            <div className="on-call-person"><div className="avatar avatar-blue">JL</div><div><strong>Jordan Lee</strong><small>Payments · until 6:00 PM</small></div></div>
          </div>
          <button className="nav-item sidebar-utility" type="button"><Settings2 size={17} /><span>Settings</span></button>
          <button className="nav-item sidebar-utility" type="button"><CircleHelp size={17} /><span>Help center</span><ArrowUpRight size={13} className="utility-arrow" /></button>
          <div className="profile-row"><div className="avatar avatar-coral">AR</div><div className="profile-copy"><strong>Alex Rivera</strong><small>Admin</small></div><ChevronDown size={15} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Northstar Labs</span><ChevronRight size={14} /><strong>{page.title}</strong></div>
          <div className="topbar-actions">
            <div className="system-health"><span className="health-pulse" /> All systems operational</div>
            <button className="icon-button" aria-label="Notifications" type="button"><Bell size={17} /><i /></button>
            <button className="icon-button" aria-label="Help" type="button"><CircleHelp size={17} /></button>
            <span className="topbar-divider" />
            <div className="avatar avatar-coral">AR</div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> INCIDENT RESPONSE</div>
              <h1>{page.title}</h1>
              <p>{page.subtitle}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-quiet" type="button"><Clock3 size={15} /> Last 24 hours <ChevronDown size={14} /></button>
              <button className="button button-primary" type="button"><Plus size={16} /> {isIncidents ? "Create incident" : `New ${page.title.replace(/s$/, "").toLowerCase()}`}</button>
            </div>
          </div>

          {isIncidents ? (
            <>
              <section className="metric-grid" aria-label="Incident overview">
                <article className="metric-card"><div className="metric-label">Active incidents <span className="metric-icon metric-red"><Siren size={15} /></span></div><div className="metric-value">04</div><div className="metric-note"><span className="note-danger"><ArrowUpRight size={13} /> 2 new</span> in the last hour</div><div className="metric-spark spark-red"><span style={{ height: "28%" }} /><span style={{ height: "42%" }} /><span style={{ height: "34%" }} /><span style={{ height: "52%" }} /><span style={{ height: "48%" }} /><span style={{ height: "73%" }} /><span style={{ height: "59%" }} /><span style={{ height: "88%" }} /><span style={{ height: "65%" }} /><span style={{ height: "100%" }} /></div></article>
                <article className="metric-card"><div className="metric-label">Acknowledgement <span className="metric-icon metric-blue"><Clock3 size={15} /></span></div><div className="metric-value">3<span className="metric-unit">m 42s</span></div><div className="metric-note"><span className="note-positive"><ArrowDown size={13} /> 18%</span> vs. previous 7 days</div><div className="metric-spark spark-blue"><span style={{ height: "66%" }} /><span style={{ height: "54%" }} /><span style={{ height: "70%" }} /><span style={{ height: "46%" }} /><span style={{ height: "58%" }} /><span style={{ height: "42%" }} /><span style={{ height: "51%" }} /><span style={{ height: "33%" }} /><span style={{ height: "47%" }} /><span style={{ height: "25%" }} /></div></article>
                <article className="metric-card"><div className="metric-label">Resolved today <span className="metric-icon metric-green"><Shield size={15} /></span></div><div className="metric-value">12</div><div className="metric-note"><span className="note-positive"><ArrowUpRight size={13} /> 3 more</span> than yesterday</div><div className="metric-spark spark-green"><span style={{ height: "30%" }} /><span style={{ height: "45%" }} /><span style={{ height: "38%" }} /><span style={{ height: "60%" }} /><span style={{ height: "52%" }} /><span style={{ height: "72%" }} /><span style={{ height: "50%" }} /><span style={{ height: "76%" }} /><span style={{ height: "68%" }} /><span style={{ height: "100%" }} /></div></article>
                <article className="metric-card"><div className="metric-label">Impacted services <span className="metric-icon metric-amber"><Flame size={15} /></span></div><div className="metric-value">03</div><div className="metric-note"><span className="note-muted">of 18</span> services affected</div><div className="service-bars"><span style={{ width: "78%" }} /><span style={{ width: "51%" }} /><span style={{ width: "34%" }} /></div></article>
              </section>

              <section className="panel incidents-panel">
                <div className="panel-heading">
                  <div className="panel-title-block"><h2>Incidents</h2><span className="total-pill">28</span><span className="updated-text"><span className="live-dot" /> Live updates</span></div>
                  <div className="panel-controls">
                    <label className="table-search"><Search size={14} /><input placeholder="Search incidents" aria-label="Search incidents" /></label>
                    <button className="button button-table" type="button"><Filter size={14} /> Filters <span className="filter-count">2</span></button>
                    <button className="button button-table button-square" aria-label="More table options" type="button"><ListFilter size={15} /></button>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="incident-table">
                    <thead><tr><th><input type="checkbox" aria-label="Select all incidents" /></th><th>INCIDENT</th><th>SERVICE</th><th>URGENCY</th><th>STATUS</th><th>ASSIGNED TO</th><th>CREATED</th><th /></tr></thead>
                    <tbody>{incidents.map((incident) => (
                      <tr key={incident.id}>
                        <td><input type="checkbox" aria-label={`Select ${incident.id}`} /></td>
                        <td><div className="incident-title-cell"><span className={`severity-bar ${incident.severity.toLowerCase().replace(" ", "-")}`} /><div><strong>{incident.title}</strong><small>{incident.id} <span>·</span> Production</small></div></div></td>
                        <td><span className="service-cell"><span className="service-glyph">{incident.service.slice(0, 1)}</span>{incident.service}</span></td>
                        <td><span className={`severity-label ${incident.severity.toLowerCase().replace(" ", "-")}`}><span />{incident.severity}</span></td>
                        <td><span className={`status-label status-${incident.status.toLowerCase()}`}><span />{incident.status}</span></td>
                        <td><span className="assigned-cell"><span className={`avatar avatar-${incident.initials.toLowerCase()}`}>{incident.initials}</span>{incident.owner}</span></td>
                        <td className="time-cell">{incident.time}</td>
                        <td><button className="row-more" aria-label={`Open ${incident.id}`} type="button"><ChevronRight size={16} /></button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <div className="table-footer"><span>Showing <strong>4</strong> of <strong>28</strong> incidents</span><div className="pagination"><button type="button" disabled>Previous</button><button type="button" className="page-number active-page">1</button><button type="button" className="page-number">2</button><button type="button" className="page-number">3</button><span>…</span><button type="button" className="page-number">7</button><button type="button">Next <ChevronRight size={13} /></button></div></div>
              </section>

              <section className="bottom-grid">
                <article className="panel trend-panel"><div className="panel-heading"><div><h2>Incident activity</h2><p>Incident volume over the last 7 days</p></div><button className="button button-table" type="button">This week <ChevronDown size={13} /></button></div><div className="chart-area"><div className="chart-y-labels"><span>20</span><span>15</span><span>10</span><span>5</span><span>0</span></div><div className="chart-content"><div className="chart-grid"><i /><i /><i /><i /><i /></div><div className="chart-columns">{[["Tue", 44, 18], ["Wed", 64, 29], ["Thu", 48, 16], ["Fri", 82, 36], ["Sat", 35, 18], ["Sun", 56, 27], ["Mon", 72, 32]].map(([day, total, resolved]) => <div className="chart-col" key={day}><div className="bar-stack" style={{ height: `${total}%` }}><i style={{ height: `${Number(resolved) / Number(total) * 100}%` }} /></div><span>{day}</span></div>)}</div></div></div></article>
                <article className="panel response-panel"><div className="panel-heading"><div><h2>Response activity</h2><p>Current incident response</p></div><button className="dots-button" aria-label="More response options" type="button">•••</button></div><div className="response-stat"><div className="response-stat-icon"><Headphones size={17} /></div><div><span>On-call responders</span><strong>06 <small>across 3 teams</small></strong></div><span className="response-avatars"><span className="avatar avatar-mc">M</span><span className="avatar avatar-jl">J</span><span className="avatar avatar-sr">S</span><span className="avatar avatar-more">+3</span></span></div><div className="response-stat"><div className="response-stat-icon"><AlertCircle size={17} /></div><div><span>Unacknowledged alerts</span><strong>12 <small className="urgent-small">· 4 need attention</small></strong></div><span className="response-arrow"><ArrowUpRight size={15} /></span></div><div className="response-stat"><div className="response-stat-icon"><Command size={17} /></div><div><span>Mean time to resolve</span><strong>28m 16s <small className="success-small">↓ 12% this week</small></strong></div></div></article>
              </section>
            </>
          ) : (
            <section className="panel section-placeholder">
              <div className="placeholder-icon"><LifeBuoy size={22} /></div>
              <h2>{page.title}</h2>
              <p>{page.subtitle} Workspace data and actions will appear here.</p>
              <button className="button button-primary" type="button"><Plus size={15} /> Create {page.title.replace(/s$/, "").toLowerCase()}</button>
            </section>
          )}
          <footer className="page-footer"><span>PagerDuty Reference · Synthetic demo data</span><span>All times shown in your local timezone <ChevronDown size={12} /></span></footer>
        </div>
      </main>
    </div>
  );
}
