"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  MessageSquareText,
  RotateCcw,
  Send,
  Siren,
  UserRoundPlus,
  X,
} from "lucide-react";
import type { IncidentRecord, LogRecord, ResponderRecord } from "@/lib/domain";

type IncidentAction =
  | { action: "acknowledge"; publicId: string }
  | { action: "assign"; publicId: string; assignee: string; assigneeEmail: string }
  | { action: "escalate"; publicId: string; target: string }
  | { action: "resolve"; publicId: string; message: string }
  | { action: "reopen"; publicId: string; message: string }
  | { action: "note"; publicId: string; message: string };

type Props = {
  incident: IncidentRecord;
  timeline: LogRecord[];
  responders: ResponderRecord[];
  onAction: (action: IncidentAction) => Promise<void>;
  onClose: () => void;
};

const eventLabels: Record<string, string> = {
  triggered: "Incident triggered",
  acknowledged: "Acknowledged",
  assigned: "Responder assigned",
  escalated: "Escalation simulated",
  resolved: "Incident resolved",
  reopened: "Incident reopened",
  note: "Timeline note",
  alert: "Alert grouped",
  policy: "Policy applied",
};

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function IncidentDetail({
  incident,
  timeline,
  responders,
  onAction,
  onClose,
}: Props) {
  const [selectedResponder, setSelectedResponder] = useState(incident.assigneeEmail);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const assignedResponder = useMemo(
    () => responders.find((responder) => responder.email === selectedResponder),
    [responders, selectedResponder],
  );
  const isResolved = incident.status === "resolved";

  async function submit(action: IncidentAction) {
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="incident-detail" aria-label={`${incident.publicId} incident details`} role="dialog" aria-modal="true">
        <div className="detail-header">
          <div className="detail-breadcrumb"><span>INCIDENT</span><span className="detail-id">{incident.publicId}</span></div>
          <button className="icon-button" type="button" aria-label="Close incident details" onClick={onClose}><X size={17} /></button>
        </div>
        <div className="detail-scroll">
          <div className="detail-title-row">
            <span className={`detail-severity-dot ${incident.severity.toLowerCase().replace(" ", "-")}`} />
            <h2>{incident.title}</h2>
          </div>
          <div className="detail-pills">
            <span className={`status-label status-${incident.status}`}><i />{incident.status}</span>
            <span className={`severity-label ${incident.severity.toLowerCase().replace(" ", "-")}`}><i />{incident.severity}</span>
            <span className={`urgency-pill ${incident.urgency}`}>{incident.urgency} urgency</span>
          </div>
          <div className="detail-actions">
            {!isResolved && incident.status === "triggered" && (
              <button className="button button-primary" type="button" disabled={busy} onClick={() => submit({ action: "acknowledge", publicId: incident.publicId })}>
                <Check size={14} /> Acknowledge
              </button>
            )}
            {isResolved ? (
              <button className="button button-primary" type="button" disabled={busy} onClick={() => submit({ action: "reopen", publicId: incident.publicId, message: "Incident reopened for further investigation." })}>
                <RotateCcw size={14} /> Reopen
              </button>
            ) : (
              <button className="button button-resolve" type="button" disabled={busy} onClick={() => submit({ action: "resolve", publicId: incident.publicId, message: "Resolved after verification." })}>
                <CircleCheck size={14} /> Resolve
              </button>
            )}
            <button className="button button-table" type="button" disabled={busy || isResolved} onClick={() => submit({ action: "escalate", publicId: incident.publicId, target: "next escalation level" })}>
              <ArrowUpRight size={14} /> Escalate
            </button>
          </div>
          <section className="detail-section">
            <div className="detail-section-heading"><h3>Incident details</h3><button className="tiny-chevron" type="button" aria-label="Collapse incident details"><ChevronDown size={15} /></button></div>
            <div className="detail-fields">
              <div><span>Service</span><strong><span className="service-glyph">{incident.serviceName.slice(0, 1)}</span>{incident.serviceName}</strong></div>
              <div><span>Assigned to</span><div className="assign-controls"><select aria-label="Assign responder" value={selectedResponder} disabled={busy || isResolved} onChange={(event) => setSelectedResponder(event.target.value)}><option value="">Unassigned</option>{responders.map((responder) => <option value={responder.email} key={responder.email}>{responder.name} · {responder.team}</option>)}</select><button className="assign-button" type="button" disabled={busy || isResolved || !assignedResponder} aria-label="Save assignee" onClick={() => assignedResponder && submit({ action: "assign", publicId: incident.publicId, assignee: assignedResponder.name, assigneeEmail: assignedResponder.email })}><UserRoundPlus size={14} /></button></div></div>
              <div><span>Created</span><strong>{formatTime(incident.startedAt)}</strong></div>
              <div><span>Escalation level</span><strong>Level {incident.escalationLevel ?? 1}</strong></div>
              <div><span>Alert source</span><strong>{incident.source}</strong></div>
              <div><span>Environment</span><strong><span className="environment-dot" />{incident.environment}</strong></div>
              <div><span>Alerts</span><strong><Siren size={13} /> {incident.alertCount}</strong></div>
            </div>
            {incident.description && <p className="detail-description">{incident.description}</p>}
          </section>
          <section className="detail-section timeline-section">
            <div className="detail-section-heading"><div><h3>Activity timeline</h3><small>{timeline.length} updates</small></div><Clock3 size={15} /></div>
            <div className="timeline">
              {timeline.map((item, index) => (
                <div className={`timeline-item timeline-${item.type}`} key={item._id ?? `${item.eventKey}-${index}`}>
                  <span className="timeline-marker">{item.type === "note" ? <MessageSquareText size={11} /> : item.type === "resolved" ? <CircleCheck size={11} /> : <i />}</span>
                  <div className="timeline-copy"><div className="timeline-event"><strong>{eventLabels[item.type] ?? item.type}</strong><time>{formatTime(item.createdAt)}</time></div><p>{item.message}</p><small>{item.actor}</small></div>
                </div>
              ))}
              {timeline.length === 0 && <div className="empty-mini">No activity recorded yet.</div>}
            </div>
          </section>
          <form className="detail-note-form" onSubmit={(event) => { event.preventDefault(); if (note.trim()) { void submit({ action: "note", publicId: incident.publicId, message: note.trim() }).then(() => setNote("")); } }}>
            <label htmlFor="incident-note">Add a timeline note</label>
            <div className="note-entry"><textarea id="incident-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Share an update with the response team…" maxLength={1000} /><button type="submit" className="send-note" aria-label="Post note" disabled={busy || !note.trim()}><Send size={14} /></button></div>
            <small>Notes are stored locally in this demo.</small>
          </form>
        </div>
      </aside>
    </div>
  );
}
