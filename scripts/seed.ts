import { connectToDatabase } from "../src/lib/db";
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
} from "../src/models";

const now = Date.now();
const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000);
const hoursAgo = (hours: number) => new Date(now - hours * 3_600_000);
const daysFromNow = (days: number, hour = 9) => {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
};

async function seed() {
  await connectToDatabase();

  const services = [
    {
      slug: "checkout-api",
      name: "Checkout API",
      description: "Customer checkout, cart validation, and order submission.",
      team: "Payments",
      owner: "Maya Chen",
      tier: 1,
      status: "degraded",
      escalationPolicyId: "payments-primary",
      tags: ["production", "customer-facing", "critical"],
    },
    {
      slug: "payments",
      name: "Payments",
      description: "Payment authorization, capture, and settlement services.",
      team: "Payments",
      owner: "Jordan Lee",
      tier: 1,
      status: "degraded",
      escalationPolicyId: "payments-primary",
      tags: ["production", "pci", "critical"],
    },
    {
      slug: "event-pipeline",
      name: "Event Pipeline",
      description: "Streaming ingestion and downstream event delivery.",
      team: "Platform",
      owner: "Sam Rivera",
      tier: 2,
      status: "healthy",
      escalationPolicyId: "platform-critical",
      tags: ["production", "streaming"],
    },
    {
      slug: "public-api",
      name: "Public API",
      description: "External REST and GraphQL APIs for Northstar customers.",
      team: "API Reliability",
      owner: "Alex Morgan",
      tier: 1,
      status: "healthy",
      escalationPolicyId: "api-reliability",
      tags: ["production", "customer-facing"],
    },
    {
      slug: "identity",
      name: "Identity Service",
      description: "Authentication, sessions, and access-token issuance.",
      team: "Platform",
      owner: "Priya Nair",
      tier: 1,
      status: "healthy",
      escalationPolicyId: "platform-critical",
      tags: ["production", "security"],
    },
    {
      slug: "notifications",
      name: "Notifications",
      description: "Transactional email and in-product notification delivery.",
      team: "Customer Experience",
      owner: "Taylor Brooks",
      tier: 3,
      status: "maintenance",
      escalationPolicyId: "cx-business-hours",
      tags: ["production", "async"],
    },
  ];
  for (const service of services) {
    await Service.updateOne(
      { slug: service.slug },
      { $setOnInsert: service },
      { upsert: true },
    );
  }

  const responders = [
    ["maya@northstar.demo", "Maya Chen", "Platform", "Staff Engineer", "America/Los_Angeles", "on-call", "#7666c9"],
    ["jordan@northstar.demo", "Jordan Lee", "Payments", "Engineering Manager", "America/Los_Angeles", "on-call", "#4086bd"],
    ["sam@northstar.demo", "Sam Rivera", "Platform", "Senior SRE", "America/Chicago", "on-call", "#3c987e"],
    ["alex@northstar.demo", "Alex Morgan", "API Reliability", "Senior Engineer", "America/New_York", "available", "#d57861"],
    ["priya@northstar.demo", "Priya Nair", "Platform", "Staff Engineer", "Europe/London", "available", "#aa6e9a"],
    ["taylor@northstar.demo", "Taylor Brooks", "Customer Experience", "Support Engineer", "America/Denver", "available", "#a88645"],
    ["devon@northstar.demo", "Devon Kim", "Payments", "Site Reliability Engineer", "America/Los_Angeles", "off-duty", "#5874a6"],
  ] as const;
  for (const [email, name, team, role, timezone, availability, color] of responders) {
    await Responder.updateOne(
      { email },
      {
        $setOnInsert: {
          email,
          name,
          team,
          role,
          timezone,
          availability,
          color,
          phoneLabel: "Demo profile · no contact details",
        },
      },
      { upsert: true },
    );
  }

  const policies = [
    {
      policyId: "payments-primary",
      name: "Payments — Primary",
      description: "Page the on-call engineer, then the payments lead.",
      team: "Payments",
      serviceIds: ["checkout-api", "payments"],
      repeatCount: 1,
      rules: [
        { level: 1, delayMinutes: 0, targetType: "schedule", target: "Payments Primary", notify: "Push, email" },
        { level: 2, delayMinutes: 5, targetType: "user", target: "Jordan Lee", notify: "Push, email" },
        { level: 3, delayMinutes: 15, targetType: "team", target: "Incident Command", notify: "Push, email" },
      ],
    },
    {
      policyId: "platform-critical",
      name: "Platform — Critical",
      description: "Round-the-clock response for platform infrastructure.",
      team: "Platform",
      serviceIds: ["event-pipeline", "identity"],
      repeatCount: 1,
      rules: [
        { level: 1, delayMinutes: 0, targetType: "schedule", target: "Platform Engineering", notify: "Push, email" },
        { level: 2, delayMinutes: 10, targetType: "user", target: "Sam Rivera", notify: "Push, email" },
      ],
    },
    {
      policyId: "api-reliability",
      name: "API Reliability — 24/7",
      description: "API Reliability primary and secondary responders.",
      team: "API Reliability",
      serviceIds: ["public-api"],
      repeatCount: 0,
      rules: [
        { level: 1, delayMinutes: 0, targetType: "schedule", target: "API Reliability", notify: "Push, email" },
        { level: 2, delayMinutes: 10, targetType: "user", target: "Alex Morgan", notify: "Push, email" },
      ],
    },
    {
      policyId: "cx-business-hours",
      name: "Customer Experience — Business Hours",
      description: "Business-hours response for customer experience systems.",
      team: "Customer Experience",
      serviceIds: ["notifications"],
      repeatCount: 0,
      rules: [
        { level: 1, delayMinutes: 0, targetType: "user", target: "Taylor Brooks", notify: "Push, email" },
        { level: 2, delayMinutes: 30, targetType: "team", target: "Customer Experience", notify: "Push, email" },
      ],
    },
  ];
  for (const policy of policies) {
    await EscalationPolicy.updateOne(
      { policyId: policy.policyId },
      { $setOnInsert: policy },
      { upsert: true },
    );
  }

  const coverage = (emails: string[]) =>
    Array.from({ length: 7 }, (_, day) => ({
      day,
      start: "09:00",
      end: "17:00",
      participantEmail: emails[day % emails.length],
    }));
  const schedules = [
    {
      scheduleId: "platform-weekly",
      name: "Platform Engineering",
      team: "Platform",
      timezone: "America/Los_Angeles",
      rotationLengthDays: 7,
      participants: [
        { name: "Maya Chen", email: "maya@northstar.demo", color: "#7666c9" },
        { name: "Sam Rivera", email: "sam@northstar.demo", color: "#3c987e" },
        { name: "Priya Nair", email: "priya@northstar.demo", color: "#aa6e9a" },
      ],
      weeklyCoverage: coverage(["maya@northstar.demo", "sam@northstar.demo", "priya@northstar.demo"]),
    },
    {
      scheduleId: "payments-weekly",
      name: "Payments Primary",
      team: "Payments",
      timezone: "America/Los_Angeles",
      rotationLengthDays: 7,
      participants: [
        { name: "Jordan Lee", email: "jordan@northstar.demo", color: "#4086bd" },
        { name: "Devon Kim", email: "devon@northstar.demo", color: "#5874a6" },
        { name: "Maya Chen", email: "maya@northstar.demo", color: "#7666c9" },
      ],
      weeklyCoverage: coverage(["jordan@northstar.demo", "devon@northstar.demo", "maya@northstar.demo"]),
    },
    {
      scheduleId: "api-weekly",
      name: "API Reliability",
      team: "API Reliability",
      timezone: "America/New_York",
      rotationLengthDays: 7,
      participants: [
        { name: "Alex Morgan", email: "alex@northstar.demo", color: "#d57861" },
        { name: "Priya Nair", email: "priya@northstar.demo", color: "#aa6e9a" },
      ],
      weeklyCoverage: coverage(["alex@northstar.demo", "priya@northstar.demo"]),
    },
  ];
  for (const schedule of schedules) {
    await OnCallSchedule.updateOne(
      { scheduleId: schedule.scheduleId },
      { $setOnInsert: schedule },
      { upsert: true },
    );
  }

  const incidentSeeds = [
    { publicId: "PD-2841", title: "Elevated checkout latency in us-east-1", description: "p95 latency crossed the 1.2s threshold for checkout requests.", serviceId: "checkout-api", serviceName: "Checkout API", urgency: "high", severity: "SEV 1", status: "triggered", assignee: "Maya Chen", assigneeEmail: "maya@northstar.demo", source: "Datadog · Checkout latency monitor", environment: "Production", responders: ["Maya Chen"], alertCount: 3, startedAt: minutesAgo(2) },
    { publicId: "PD-2840", title: "Payment authorization error rate above threshold", description: "Authorization failures reached 8.4% over a rolling five-minute window.", serviceId: "payments", serviceName: "Payments", urgency: "high", severity: "SEV 2", status: "acknowledged", assignee: "Jordan Lee", assigneeEmail: "jordan@northstar.demo", source: "Prometheus · auth_error_rate", environment: "Production", responders: ["Jordan Lee", "Devon Kim"], alertCount: 2, startedAt: minutesAgo(14), acknowledgedAt: minutesAgo(12) },
    { publicId: "PD-2839", title: "Queue depth approaching capacity", description: "Event delivery queue is above 85% of configured capacity.", serviceId: "event-pipeline", serviceName: "Event Pipeline", urgency: "high", severity: "SEV 2", status: "investigating", assignee: "Sam Rivera", assigneeEmail: "sam@northstar.demo", source: "CloudWatch · event queue depth", environment: "Production", responders: ["Sam Rivera"], alertCount: 4, startedAt: minutesAgo(31), acknowledgedAt: minutesAgo(28) },
    { publicId: "PD-2838", title: "Elevated token refresh failures", description: "Refresh token requests are timing out in one availability zone.", serviceId: "identity", serviceName: "Identity Service", urgency: "high", severity: "SEV 2", status: "triggered", assignee: "Unassigned", assigneeEmail: "", source: "Synthetic · identity health check", environment: "Production", responders: [], alertCount: 1, startedAt: minutesAgo(47) },
    { publicId: "PD-2837", title: "Elevated 5xx responses on public API", description: "Traffic shift caused elevated 5xx responses on v2 endpoints.", serviceId: "public-api", serviceName: "Public API", urgency: "low", severity: "SEV 3", status: "resolved", assignee: "Alex Morgan", assigneeEmail: "alex@northstar.demo", source: "Prometheus · api_5xx_ratio", environment: "Production", responders: ["Alex Morgan"], alertCount: 2, startedAt: hoursAgo(1.7), acknowledgedAt: hoursAgo(1.6), resolvedAt: hoursAgo(0.7) },
    { publicId: "PD-2836", title: "Delayed invoice webhook delivery", description: "Webhook delivery backlog drained after worker capacity was increased.", serviceId: "payments", serviceName: "Payments", urgency: "low", severity: "SEV 3", status: "resolved", assignee: "Jordan Lee", assigneeEmail: "jordan@northstar.demo", source: "Synthetic · webhook backlog", environment: "Production", responders: ["Jordan Lee"], alertCount: 1, startedAt: hoursAgo(7), acknowledgedAt: hoursAgo(6.8), resolvedAt: hoursAgo(5.5) },
    { publicId: "PD-2835", title: "Search index replication lag", description: "A delayed replica caught up after a scheduled storage rebalance.", serviceId: "event-pipeline", serviceName: "Event Pipeline", urgency: "low", severity: "SEV 4", status: "resolved", assignee: "Sam Rivera", assigneeEmail: "sam@northstar.demo", source: "Synthetic · replica lag", environment: "Production", responders: ["Sam Rivera"], alertCount: 1, startedAt: hoursAgo(28), acknowledgedAt: hoursAgo(27.5), resolvedAt: hoursAgo(25) },
    { publicId: "PD-2834", title: "Login challenge delivery degraded", description: "A provider retry recovered all queued login challenges.", serviceId: "identity", serviceName: "Identity Service", urgency: "low", severity: "SEV 3", status: "resolved", assignee: "Priya Nair", assigneeEmail: "priya@northstar.demo", source: "Synthetic · auth delivery", environment: "Production", responders: ["Priya Nair"], alertCount: 1, startedAt: hoursAgo(54), acknowledgedAt: hoursAgo(53.8), resolvedAt: hoursAgo(52) },
    { publicId: "PD-2833", title: "Notification worker saturation", description: "Worker pool returned to normal after backpressure tuning.", serviceId: "notifications", serviceName: "Notifications", urgency: "low", severity: "SEV 4", status: "resolved", assignee: "Taylor Brooks", assigneeEmail: "taylor@northstar.demo", source: "Synthetic · worker utilization", environment: "Production", responders: ["Taylor Brooks"], alertCount: 1, startedAt: hoursAgo(82), acknowledgedAt: hoursAgo(81), resolvedAt: hoursAgo(79) },
  ];
  for (const incident of incidentSeeds) {
    await Incident.updateOne(
      { publicId: incident.publicId },
      { $setOnInsert: incident },
      { upsert: true },
    );
  }

  const logSeeds = [
    ["PD-2841:triggered", "PD-2841", "triggered", "PagerDuty", "Incident triggered by Checkout latency monitor.", 2],
    ["PD-2841:alert", "PD-2841", "alert", "Datadog · Checkout latency monitor", "3 related alerts grouped into this incident.", 1],
    ["PD-2840:triggered", "PD-2840", "triggered", "PagerDuty", "Incident triggered after payment authorization errors crossed threshold.", 14],
    ["PD-2840:acknowledged", "PD-2840", "acknowledged", "Jordan Lee", "Acknowledged the incident and started investigation.", 12],
    ["PD-2840:assigned", "PD-2840", "assigned", "Jordan Lee", "Assigned to Jordan Lee · Payments Primary.", 11],
    ["PD-2839:triggered", "PD-2839", "triggered", "PagerDuty", "Incident triggered by event queue depth monitor.", 31],
    ["PD-2839:acknowledged", "PD-2839", "acknowledged", "Sam Rivera", "Acknowledged and began investigating queue consumers.", 28],
    ["PD-2839:note", "PD-2839", "note", "Sam Rivera", "Consumer group rebalance in progress; checking partition lag.", 21],
    ["PD-2838:triggered", "PD-2838", "triggered", "Synthetic monitor", "Token refresh health check failed in us-west-2.", 47],
    ["PD-2837:triggered", "PD-2837", "triggered", "PagerDuty", "Incident triggered by Public API 5xx ratio.", 102],
    ["PD-2837:acknowledged", "PD-2837", "acknowledged", "Alex Morgan", "Acknowledged; traffic shift rollback started.", 96],
    ["PD-2837:resolved", "PD-2837", "resolved", "Alex Morgan", "Resolved after reverting the traffic policy.", 42],
    ["PD-2836:triggered", "PD-2836", "triggered", "PagerDuty", "Webhook delivery backlog exceeded the warning threshold.", 420],
    ["PD-2836:resolved", "PD-2836", "resolved", "Jordan Lee", "Resolved after increasing worker capacity.", 330],
    ["PD-2835:triggered", "PD-2835", "triggered", "PagerDuty", "Replica replication lag exceeded five minutes.", 1680],
    ["PD-2835:resolved", "PD-2835", "resolved", "Sam Rivera", "Replica caught up after storage rebalance completed.", 1500],
  ] as const;
  for (const [eventKey, incidentNumber, type, actor, message, ageMinutes] of logSeeds) {
    const incident = await Incident.findOne({ publicId: incidentNumber }).select("_id").lean();
    await ActivityLog.updateOne(
      { eventKey },
      {
        $setOnInsert: {
          eventKey,
          incidentId: incident?._id,
          incidentNumber,
          type,
          actor,
          message,
          createdAt: minutesAgo(ageMinutes),
        },
      },
      { upsert: true },
    );
  }

  const alerts = [
    ["AL-7731", "Checkout p95 latency > 1.2s", "p95 latency is 1.48s over 5 minutes.", "checkout-api", "Checkout API", "SEV 1", "triggered", "Datadog", "checkout-latency", "PD-2841", 2],
    ["AL-7730", "Checkout error budget burn", "Fast burn rate detected for checkout SLO.", "checkout-api", "Checkout API", "SEV 1", "grouped", "Datadog", "checkout-errors", "PD-2841", 3],
    ["AL-7729", "Authorization declines > 8%", "Current decline ratio is 8.4%.", "payments", "Payments", "SEV 2", "acknowledged", "Prometheus", "payment-auth-errors", "PD-2840", 14],
    ["AL-7728", "Payment gateway timeout ratio", "Timeout ratio increased across two regions.", "payments", "Payments", "SEV 2", "grouped", "Prometheus", "gateway-timeouts", "PD-2840", 15],
    ["AL-7727", "Event queue depth > 85%", "Queue holds 86,400 unprocessed events.", "event-pipeline", "Event Pipeline", "SEV 2", "acknowledged", "CloudWatch", "event-queue-depth", "PD-2839", 31],
    ["AL-7726", "Identity refresh check failed", "Synthetic refresh flow failed twice.", "identity", "Identity Service", "SEV 2", "triggered", "Synthetic monitor", "identity-refresh", "PD-2838", 47],
    ["AL-7725", "Webhook delivery delayed", "Webhook p95 delivery time exceeded 3 minutes.", "payments", "Payments", "SEV 3", "resolved", "Synthetic monitor", "webhook-lag", "PD-2836", 420],
    ["AL-7724", "Notification worker saturation", "Worker utilization reached 92%.", "notifications", "Notifications", "SEV 4", "resolved", "Prometheus", "notify-workers", "PD-2833", 4900],
  ] as const;
  for (const [alertId, title, description, serviceId, serviceName, severity, status, source, dedupKey, incidentNumber, ageMinutes] of alerts) {
    await Alert.updateOne(
      { alertId },
      {
        $setOnInsert: {
          alertId,
          title,
          description,
          serviceId,
          serviceName,
          severity,
          status,
          source,
          dedupKey,
          incidentNumber,
          createdAt: minutesAgo(ageMinutes),
        },
      },
      { upsert: true },
    );
  }

  const maintenance = [
    { windowId: "MW-120", title: "Checkout database index rollout", serviceIds: ["checkout-api", "payments"], description: "Apply index changes and verify query plans.", owner: "Maya Chen", startsAt: daysFromNow(1, 8), endsAt: daysFromNow(1, 10), status: "scheduled" },
    { windowId: "MW-119", title: "Identity cache cluster upgrade", serviceIds: ["identity"], description: "Rolling upgrade of the session cache nodes.", owner: "Priya Nair", startsAt: daysFromNow(3, 21), endsAt: daysFromNow(3, 22), status: "scheduled" },
    { windowId: "MW-118", title: "Notifications queue maintenance", serviceIds: ["notifications"], description: "Drain and rebalance the notification queue.", owner: "Taylor Brooks", startsAt: daysFromNow(-1, 7), endsAt: daysFromNow(-1, 8), status: "completed" },
  ];
  for (const window of maintenance) {
    await MaintenanceWindow.updateOne(
      { windowId: window.windowId },
      { $setOnInsert: window },
      { upsert: true },
    );
  }

  const postmortems = [
    {
      postmortemId: "PM-041",
      incidentNumber: "PD-2837",
      title: "Public API elevated 5xx responses",
      status: "published",
      detection: "Automated API error-rate alert fired 2 minutes after the routing change.",
      impact: "Approximately 6% of v2 API requests returned a 5xx response for 24 minutes.",
      rootCause: "A new traffic policy sent a larger share of requests to a pool with insufficient warm capacity.",
      timeline: [
        { at: "09:08", label: "Traffic policy changed", detail: "Regional traffic weights were adjusted." },
        { at: "09:10", label: "Alert triggered", detail: "5xx ratio crossed the 3% threshold." },
        { at: "09:12", label: "Incident acknowledged", detail: "API Reliability began investigation." },
        { at: "09:32", label: "Traffic policy reverted", detail: "Error rates returned to baseline." },
      ],
      actionItems: [
        { title: "Add capacity check to traffic policy rollout", assignee: "Alex Morgan", status: "in-progress", dueAt: "2026-12-12" },
        { title: "Review regional warm-pool alert thresholds", assignee: "Priya Nair", status: "open", dueAt: "2026-12-18" },
      ],
    },
    {
      postmortemId: "PM-039",
      incidentNumber: "PD-2836",
      title: "Invoice webhook delivery delay",
      status: "in-review",
      detection: "Webhook delivery lag monitor alerted after the queue age exceeded 3 minutes.",
      impact: "A small set of invoice webhooks were delivered 5–11 minutes late. No events were lost.",
      rootCause: "Worker capacity did not scale quickly enough during a short burst of invoice events.",
      timeline: [
        { at: "14:20", label: "Queue began growing", detail: "Event volume rose above forecast." },
        { at: "14:31", label: "Alert triggered", detail: "Queue age exceeded the warning threshold." },
        { at: "15:05", label: "Capacity increased", detail: "Additional workers drained the backlog." },
      ],
      actionItems: [
        { title: "Tune queue autoscaling cooldown", assignee: "Jordan Lee", status: "done", dueAt: "2026-12-02" },
      ],
    },
  ];
  for (const postmortem of postmortems) {
    await Postmortem.updateOne(
      { postmortemId: postmortem.postmortemId },
      { $setOnInsert: postmortem },
      { upsert: true },
    );
  }

  const names = [
    ["services", Service],
    ["incidents", Incident],
    ["schedules", OnCallSchedule],
    ["policies", EscalationPolicy],
    ["responders", Responder],
    ["alerts", Alert],
    ["maintenance", MaintenanceWindow],
    ["postmortems", Postmortem],
    ["logs", ActivityLog],
  ] as const;
  const counts = await Promise.all(names.map(async ([name, model]) => [name, await model.countDocuments()] as const));
  console.log("PagerDuty Reference seed complete (safe upsert-only):");
  for (const [name, count] of counts) console.log(`  ${name}: ${count}`);
  await (await import("mongoose")).default.disconnect();
}

seed().catch(async (error: unknown) => {
  console.error("Seed failed:", error);
  await (await import("mongoose")).default.disconnect();
  process.exitCode = 1;
});
