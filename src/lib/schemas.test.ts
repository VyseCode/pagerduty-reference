import assert from "node:assert/strict";
import test from "node:test";
import {
  incidentActionSchema,
  incidentCreateSchema,
  maintenanceInputSchema,
  policyInputSchema,
  scheduleInputSchema,
} from "@/lib/schemas";

test("incident creation validates required routing fields and applies safe defaults", () => {
  const parsed = incidentCreateSchema.parse({
    title: "Checkout latency elevated",
    serviceId: "checkout-api",
  });
  assert.equal(parsed.urgency, "high");
  assert.equal(parsed.severity, "SEV 3");
  assert.equal(parsed.source, "Manual");
  assert.throws(() =>
    incidentCreateSchema.parse({
      title: "x",
      serviceId: "missing",
      urgency: "urgent",
    }),
  );
});

test("incident actions are discriminated and require a note message", () => {
  assert.equal(
    incidentActionSchema.parse({
      action: "acknowledge",
      publicId: "PD-2841",
    }).action,
    "acknowledge",
  );
  assert.throws(() =>
    incidentActionSchema.parse({
      action: "note",
      publicId: "PD-2841",
      message: "",
    }),
  );
});

test("weekly schedules require valid participant references and unique days", () => {
  const schedule = {
    name: "Platform Weekly",
    team: "Platform",
    timezone: "America/Los_Angeles",
    rotationLengthDays: 7,
    participants: [
      { name: "Maya Chen", email: "maya@northstar.demo", color: "#7666c9" },
    ],
    weeklyCoverage: Array.from({ length: 7 }, (_, day) => ({
      day,
      start: "09:00",
      end: "17:00",
      participantEmail: "maya@northstar.demo",
    })),
  };
  assert.equal(scheduleInputSchema.parse(schedule).weeklyCoverage.length, 7);
  assert.throws(() =>
    scheduleInputSchema.parse({
      ...schedule,
      weeklyCoverage: [
        ...schedule.weeklyCoverage,
        { ...schedule.weeklyCoverage[0], day: 0 },
      ],
    }),
  );
  assert.throws(() =>
    scheduleInputSchema.parse({
      ...schedule,
      weeklyCoverage: schedule.weeklyCoverage.map((coverage, index) =>
        index === 0 ? { ...coverage, participantEmail: "unknown@example.demo" } : coverage,
      ),
    }),
  );
});

test("escalation policies require unique levels", () => {
  const policy = {
    name: "Payments primary",
    team: "Payments",
    repeatCount: 1,
    serviceIds: ["payments"],
    rules: [
      { level: 1, delayMinutes: 0, targetType: "schedule", target: "Payments Primary" },
      { level: 1, delayMinutes: 5, targetType: "user", target: "Jordan Lee" },
    ],
  };
  assert.throws(() => policyInputSchema.parse(policy));
});

test("maintenance windows reject end times that do not follow the start", () => {
  assert.throws(() =>
    maintenanceInputSchema.parse({
      title: "Cache cluster upgrade",
      serviceIds: ["identity"],
      owner: "Priya Nair",
      startsAt: "2026-12-10T12:00:00.000Z",
      endsAt: "2026-12-10T11:00:00.000Z",
    }),
  );
});
