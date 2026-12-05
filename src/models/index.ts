import { model, models, Schema } from "mongoose";

const serviceSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    team: { type: String, required: true },
    owner: { type: String, required: true },
    tier: { type: Number, min: 1, max: 4, default: 2 },
    status: {
      type: String,
      enum: ["healthy", "degraded", "maintenance"],
      default: "healthy",
    },
    escalationPolicyId: { type: String, default: "" },
    tags: { type: [String], default: [] },
  },
  { timestamps: true },
);

const incidentSchema = new Schema(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    serviceId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    urgency: { type: String, enum: ["high", "low"], default: "high" },
    severity: {
      type: String,
      enum: ["SEV 1", "SEV 2", "SEV 3", "SEV 4"],
      default: "SEV 3",
    },
    status: {
      type: String,
      enum: ["triggered", "acknowledged", "investigating", "resolved"],
      default: "triggered",
      index: true,
    },
    assignee: { type: String, default: "Unassigned" },
    assigneeEmail: { type: String, default: "" },
    source: { type: String, default: "Manual" },
    environment: { type: String, default: "Production" },
    escalationLevel: { type: Number, min: 1, max: 10, default: 1 },
    responders: { type: [String], default: [] },
    alertCount: { type: Number, default: 1 },
    startedAt: { type: Date, default: Date.now },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);
incidentSchema.index({ status: 1, createdAt: -1 });
incidentSchema.index({ serviceId: 1, createdAt: -1 });

const activityLogSchema = new Schema(
  {
    eventKey: { type: String, required: true, unique: true, index: true },
    incidentId: { type: Schema.Types.ObjectId, ref: "Incident" },
    incidentNumber: { type: String, index: true },
    type: {
      type: String,
      enum: [
        "triggered",
        "acknowledged",
        "assigned",
        "escalated",
        "resolved",
        "reopened",
        "note",
        "alert",
        "policy",
      ],
      required: true,
    },
    actor: { type: String, required: true },
    message: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
activityLogSchema.index({ incidentNumber: 1, createdAt: 1 });

const alertSchema = new Schema(
  {
    alertId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    serviceId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    severity: {
      type: String,
      enum: ["SEV 1", "SEV 2", "SEV 3", "SEV 4"],
      default: "SEV 3",
    },
    status: {
      type: String,
      enum: ["triggered", "acknowledged", "grouped", "resolved"],
      default: "triggered",
      index: true,
    },
    source: { type: String, required: true },
    dedupKey: { type: String, required: true, index: true },
    incidentNumber: { type: String },
  },
  { timestamps: true },
);

const scheduleSchema = new Schema(
  {
    scheduleId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    team: { type: String, required: true },
    timezone: { type: String, required: true, default: "America/Los_Angeles" },
    rotationLengthDays: { type: Number, min: 1, max: 90, default: 7 },
    participants: {
      type: [
        {
          name: { type: String, required: true },
          email: { type: String, required: true },
          color: { type: String, default: "#6389d8" },
        },
      ],
      default: [],
    },
    weeklyCoverage: {
      type: [
        {
          day: { type: Number, min: 0, max: 6, required: true },
          start: { type: String, required: true },
          end: { type: String, required: true },
          participantEmail: { type: String, required: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

const escalationPolicySchema = new Schema(
  {
    policyId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    team: { type: String, required: true },
    serviceIds: { type: [String], default: [] },
    repeatCount: { type: Number, min: 0, max: 5, default: 0 },
    rules: {
      type: [
        {
          level: { type: Number, min: 1, max: 10, required: true },
          delayMinutes: { type: Number, min: 0, max: 1440, default: 0 },
          targetType: {
            type: String,
            enum: ["user", "schedule", "team"],
            default: "user",
          },
          target: { type: String, required: true },
          notify: { type: String, default: "push, email" },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

const responderSchema = new Schema({
  email: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  team: { type: String, required: true },
  role: { type: String, required: true },
  timezone: { type: String, required: true },
  phoneLabel: { type: String, default: "Demo only" },
  availability: {
    type: String,
    enum: ["on-call", "available", "off-duty"],
    default: "available",
  },
  color: { type: String, default: "#6389d8" },
});

const maintenanceSchema = new Schema(
  {
    windowId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    serviceIds: { type: [String], default: [] },
    description: { type: String, default: "" },
    owner: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["scheduled", "active", "completed"],
      default: "scheduled",
    },
  },
  { timestamps: true },
);

const postmortemSchema = new Schema(
  {
    postmortemId: { type: String, required: true, unique: true, index: true },
    incidentNumber: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    status: {
      type: String,
      enum: ["draft", "in-review", "published"],
      default: "draft",
    },
    detection: { type: String, default: "" },
    impact: { type: String, default: "" },
    rootCause: { type: String, default: "" },
    timeline: {
      type: [
        {
          at: { type: String, required: true },
          label: { type: String, required: true },
          detail: { type: String, default: "" },
        },
      ],
      default: [],
    },
    actionItems: {
      type: [
        {
          title: { type: String, required: true },
          assignee: { type: String, default: "Unassigned" },
          status: {
            type: String,
            enum: ["open", "in-progress", "done"],
            default: "open",
          },
          dueAt: { type: String, default: "" },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const Service = models.Service ?? model("Service", serviceSchema);
export const Incident = models.Incident ?? model("Incident", incidentSchema);
export const ActivityLog = models.ActivityLog ?? model("ActivityLog", activityLogSchema);
export const Alert = models.Alert ?? model("Alert", alertSchema);
export const OnCallSchedule = models.OnCallSchedule ?? model("OnCallSchedule", scheduleSchema);
export const EscalationPolicy =
  models.EscalationPolicy ?? model("EscalationPolicy", escalationPolicySchema);
export const Responder = models.Responder ?? model("Responder", responderSchema);
export const MaintenanceWindow =
  models.MaintenanceWindow ?? model("MaintenanceWindow", maintenanceSchema);
export const Postmortem = models.Postmortem ?? model("Postmortem", postmortemSchema);
