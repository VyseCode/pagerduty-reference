import { z } from "zod";

const emailSchema = z.email().max(180);
const clockSchema = z.string().regex(/^\d{2}:\d{2}$/, "Use 24-hour HH:MM time.");

export const incidentCreateSchema = z.object({
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().max(2000).default(""),
  serviceId: z.string().trim().min(1),
  urgency: z.enum(["high", "low"]).default("high"),
  severity: z.enum(["SEV 1", "SEV 2", "SEV 3", "SEV 4"]).default("SEV 3"),
  source: z.string().trim().min(1).max(100).default("Manual"),
  assignee: z.string().trim().max(100).default("Unassigned"),
  assigneeEmail: emailSchema.optional().or(z.literal("")).default(""),
  fromAlertId: z.string().optional(),
});

export const serviceInputSchema = z.object({
  name: z.string().trim().min(2).max(90),
  description: z.string().trim().max(500).default(""),
  team: z.string().trim().min(2).max(90),
  owner: z.string().trim().min(2).max(90),
  tier: z.coerce.number().int().min(1).max(4).default(2),
  status: z.enum(["healthy", "degraded", "maintenance"]).default("healthy"),
  escalationPolicyId: z.string().trim().default(""),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
});

export const simulatedAlertSchema = z.object({
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().max(1000).default(""),
  serviceId: z.string().trim().min(1),
  severity: z.enum(["SEV 1", "SEV 2", "SEV 3", "SEV 4"]).default("SEV 3"),
  source: z.string().trim().min(2).max(90).default("Simulated monitor"),
  dedupKey: z.string().trim().max(120).optional(),
});

const scheduleParticipantSchema = z.object({
  name: z.string().trim().min(2).max(90),
  email: emailSchema,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6389d8"),
});
const weeklyCoverageSchema = z.object({
  day: z.coerce.number().int().min(0).max(6),
  start: clockSchema,
  end: clockSchema,
  participantEmail: emailSchema,
});
export const scheduleInputSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    team: z.string().trim().min(2).max(90),
    timezone: z.string().trim().min(3).max(80),
    rotationLengthDays: z.coerce.number().int().min(1).max(90).default(7),
    participants: z.array(scheduleParticipantSchema).min(1).max(20),
    weeklyCoverage: z.array(weeklyCoverageSchema).min(1).max(14),
  })
  .superRefine((schedule, context) => {
    const participants = new Set(schedule.participants.map((person) => person.email));
    for (const [index, coverage] of schedule.weeklyCoverage.entries()) {
      if (!participants.has(coverage.participantEmail)) {
        context.addIssue({
          code: "custom",
          path: ["weeklyCoverage", index, "participantEmail"],
          message: "Assigned responder must be included in this schedule.",
        });
      }
      if (coverage.start >= coverage.end) {
        context.addIssue({
          code: "custom",
          path: ["weeklyCoverage", index, "end"],
          message: "Coverage end must be later than its start.",
        });
      }
    }
    const days = schedule.weeklyCoverage.map((coverage) => coverage.day);
    if (new Set(days).size !== days.length) {
      context.addIssue({
        code: "custom",
        path: ["weeklyCoverage"],
        message: "A schedule can have one coverage block per day.",
      });
    }
  });

const escalationRuleSchema = z.object({
  level: z.coerce.number().int().min(1).max(10),
  delayMinutes: z.coerce.number().int().min(0).max(1440).default(0),
  targetType: z.enum(["user", "schedule", "team"]),
  target: z.string().trim().min(2).max(100),
  notify: z.string().trim().min(2).max(80).default("Push, email"),
});
export const policyInputSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).default(""),
    team: z.string().trim().min(2).max(90),
    serviceIds: z.array(z.string().trim().min(1)).max(30).default([]),
    repeatCount: z.coerce.number().int().min(0).max(5).default(0),
    rules: z.array(escalationRuleSchema).min(1).max(10),
  })
  .superRefine((policy, context) => {
    const levels = policy.rules.map((rule) => rule.level);
    if (new Set(levels).size !== levels.length) {
      context.addIssue({
        code: "custom",
        path: ["rules"],
        message: "Escalation levels must be unique.",
      });
    }
  });

export const incidentActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("acknowledge"), publicId: z.string().min(3), actor: z.string().default("Alex Rivera") }),
  z.object({ action: z.literal("assign"), publicId: z.string().min(3), assignee: z.string().trim().min(2).max(90), assigneeEmail: emailSchema.optional().or(z.literal("")).default(""), actor: z.string().default("Alex Rivera") }),
  z.object({ action: z.literal("escalate"), publicId: z.string().min(3), target: z.string().trim().min(2).max(100).default("next escalation level"), actor: z.string().default("Alex Rivera") }),
  z.object({ action: z.literal("resolve"), publicId: z.string().min(3), message: z.string().trim().max(500).default("Resolved after verification."), actor: z.string().default("Alex Rivera") }),
  z.object({ action: z.literal("reopen"), publicId: z.string().min(3), message: z.string().trim().max(500).default("Reopened for follow-up investigation."), actor: z.string().default("Alex Rivera") }),
  z.object({ action: z.literal("note"), publicId: z.string().min(3), message: z.string().trim().min(1).max(1000), actor: z.string().default("Alex Rivera") }),
]);

export const alertActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("acknowledge"), alertId: z.string().min(3), actor: z.string().default("Alex Rivera") }),
  z.object({ action: z.literal("create-incident"), alertId: z.string().min(3), assignee: z.string().optional().default("Unassigned"), actor: z.string().default("Alex Rivera") }),
]);

export const maintenanceInputSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    serviceIds: z.array(z.string().trim().min(1)).min(1).max(20),
    description: z.string().trim().max(500).default(""),
    owner: z.string().trim().min(2).max(90),
    startsAt: z.string().min(10),
    endsAt: z.string().min(10),
    status: z.enum(["scheduled", "active", "completed"]).default("scheduled"),
  })
  .refine((window) => new Date(window.endsAt) > new Date(window.startsAt), {
    path: ["endsAt"],
    message: "The end time must be after the start time.",
  });

const postmortemTimelineSchema = z.object({
  at: z.string().trim().min(1).max(30),
  label: z.string().trim().min(2).max(120),
  detail: z.string().trim().max(500).default(""),
});
const actionItemSchema = z.object({
  title: z.string().trim().min(2).max(180),
  assignee: z.string().trim().min(2).max(90).default("Unassigned"),
  status: z.enum(["open", "in-progress", "done"]).default("open"),
  dueAt: z.string().trim().max(30).default(""),
});
export const postmortemInputSchema = z.object({
  incidentNumber: z.string().trim().min(3),
  title: z.string().trim().min(3).max(180),
  status: z.enum(["draft", "in-review", "published"]).default("draft"),
  detection: z.string().trim().max(3000).default(""),
  impact: z.string().trim().max(3000).default(""),
  rootCause: z.string().trim().max(3000).default(""),
  timeline: z.array(postmortemTimelineSchema).max(30).default([]),
  actionItems: z.array(actionItemSchema).max(30).default([]),
});

export const postmortemUpdateSchema = postmortemInputSchema
  .omit({ incidentNumber: true })
  .partial();

export const resourceNames = [
  "incidents",
  "services",
  "alerts",
  "schedules",
  "policies",
  "responders",
  "maintenance",
  "postmortems",
  "analytics",
] as const;
export const resourceNameSchema = z.enum(resourceNames);

export const resourceInputSchemas = {
  services: serviceInputSchema,
  schedules: scheduleInputSchema,
  policies: policyInputSchema,
  maintenance: maintenanceInputSchema,
  postmortems: postmortemInputSchema,
  alerts: simulatedAlertSchema,
  incidents: incidentCreateSchema,
} as const;
