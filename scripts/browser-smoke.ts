import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db";
import { ActivityLog, Alert, Incident, OnCallSchedule, EscalationPolicy, Postmortem, Service } from "../src/models";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:4025";
const smokeTag = `Browser smoke ${Date.now()}`;
const incidentTitle = `${smokeTag} lifecycle incident`;
const ackAlertTitle = `${smokeTag} acknowledgement alert`;
const linkedAlertTitle = `${smokeTag} linked alert`;
const smokeServiceName = `${smokeTag} service`;
const smokePostmortemTitle = `${smokeTag} postmortem`;
const pageErrors: string[] = [];

async function clickSubmit(page: import("@playwright/test").Page) {
  await page.locator(".record-modal button[type='submit']").click();
}

async function main() {
  await connectToDatabase();
  const originalSchedule = await OnCallSchedule.findOne({ scheduleId: "api-weekly" }).lean();
  const originalPolicy = await EscalationPolicy.findOne({ policyId: "api-reliability" }).lean();
  const hadPostmortem = Boolean(await Postmortem.findOne({ incidentNumber: "PD-2834" }));

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN ?? "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  try {
    const views = [
      ["/", "Incidents"],
      ["/alerts", "Alert inbox"],
      ["/services", "Services"],
      ["/schedules", "On-call schedules"],
      ["/policies", "Escalation policies"],
      ["/responders", "Responders"],
      ["/maintenance", "Maintenance windows"],
      ["/postmortems", "Postmortems"],
      ["/analytics", "Analytics"],
    ] as const;
    for (const [path, title] of views) {
      const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, `${path} should return HTTP 200`);
      await expect(page.getByRole("heading", { name: title, exact: true }).first()).toBeVisible();
      await expect(page.getByText("MongoDB connected")).toBeVisible();
      console.log(`✓ ${title} view`);
    }

    await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await expect(page.getByText("MongoDB connected")).toBeVisible();
    await mkdir(join(process.cwd(), ".artifacts"), { recursive: true });
    await page.screenshot({
      path: join(process.cwd(), ".artifacts", "dashboard.png"),
      fullPage: true,
    });

    await page.getByRole("button", { name: "Create incident" }).click();
    await page.getByLabel("Title").fill(incidentTitle);
    await page.getByLabel("Service").selectOption("checkout-api");
    await page.getByLabel("Severity").selectOption("SEV 2");
    await page.getByLabel("Urgency").selectOption("high");
    await clickSubmit(page);
    const incidentRow = page.locator("tr[data-testid^='incident-row-']").filter({ hasText: incidentTitle });
    await expect(incidentRow).toBeVisible();
    await incidentRow.locator(".incident-title-button").click();
    const details = page.getByRole("dialog", { name: /incident details/i });
    await expect(details.getByText("Incident triggered")).toBeVisible();
    const createdPublicId = (await details.locator(".detail-id").innerText()).trim();
    assert.match(createdPublicId, /^PD-/);

    await details.getByRole("button", { name: "Acknowledge" }).click();
    await expect(details.getByText("Acknowledged", { exact: false }).first()).toBeVisible();
    await details.getByLabel("Assign responder").selectOption("jordan@northstar.demo");
    await details.getByRole("button", { name: "Save assignee" }).click();
    await expect(details.getByText("Assigned to Jordan Lee.")).toBeVisible();
    await details.getByRole("button", { name: "Escalate" }).click();
    await expect(details.getByText(/Escalated to Jordan Lee at policy level 2/)).toBeVisible();
    await expect(details.getByText("Level 2", { exact: true })).toBeVisible();
    await details.getByLabel("Add a timeline note").fill("Browser smoke checkpoint recorded.");
    await details.getByRole("button", { name: "Post note" }).click();
    await expect(details.getByText("Browser smoke checkpoint recorded.")).toBeVisible();
    await details.getByRole("button", { name: "Resolve" }).click();
    await expect(details.getByText("Incident resolved", { exact: true })).toBeVisible();
    await details.getByRole("button", { name: "Reopen" }).click();
    await expect(details.getByText("Incident reopened", { exact: true })).toBeVisible();
    await details.getByRole("button", { name: "Resolve" }).click();
    await expect(details.getByText("Incident resolved", { exact: true })).toBeVisible();
    console.log("✓ incident create, acknowledge, assign, escalate, note, resolve, reopen");
    await details.getByRole("button", { name: "Close incident details" }).click();

    await page.goto(`${baseUrl}/services`, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Service directory" })).toBeVisible();
    await page.getByRole("button", { name: "New service" }).click();
    await page.getByLabel("Service name").fill(smokeServiceName);
    await page.getByLabel("Owning team").fill("Browser Smoke");
    await page.getByLabel("Service owner").fill("Alex Rivera");
    await clickSubmit(page);
    const serviceRow = page.getByRole("row").filter({ hasText: smokeServiceName });
    await expect(serviceRow).toBeVisible();
    await serviceRow.getByRole("button", { name: `Delete ${smokeServiceName}` }).click();
    await expect(serviceRow).toHaveCount(0);
    console.log("✓ service create, ownership, and delete");

    await page.goto(`${baseUrl}/alerts`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Simulate alert" }).click();
    await page.getByLabel("Title").fill(ackAlertTitle);
    await page.getByLabel("Service").selectOption("payments");
    await page.getByLabel("Simulated source").fill("Browser smoke monitor");
    await clickSubmit(page);
    const ackAlertRow = page.getByRole("row").filter({ hasText: ackAlertTitle });
    await expect(ackAlertRow).toBeVisible();
    await ackAlertRow.getByRole("button", { name: /Ack/ }).click();
    await expect(ackAlertRow.getByText("Acknowledged")).toBeVisible();
    await page.getByRole("button", { name: "Simulate alert" }).click();
    await page.getByLabel("Title").fill(linkedAlertTitle);
    await page.getByLabel("Service").selectOption("payments");
    await page.getByLabel("Simulated source").fill("Browser smoke monitor");
    await clickSubmit(page);
    const linkedAlertRow = page.getByRole("row").filter({ hasText: linkedAlertTitle });
    await expect(linkedAlertRow).toBeVisible();
    await linkedAlertRow.getByRole("button", { name: "Create incident" }).click();
    await expect(linkedAlertRow.getByText(/^PD-/)).toBeVisible();
    console.log("✓ simulated alerts, acknowledgement, incident grouping");

    await page.goto(`${baseUrl}/schedules`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Edit schedule" }).first().click();
    await page.getByLabel("Monday start").fill("10:00");
    await clickSubmit(page);
    await expect(page.getByText("On-call schedule updated.")).toBeVisible();
    await page.getByRole("button", { name: "Edit schedule" }).first().click();
    await page.getByLabel("Monday start").fill("09:00");
    await clickSubmit(page);
    await expect(page.getByText("On-call schedule updated.")).toBeVisible();
    console.log("✓ weekly schedule edit and restoration");

    await page.goto(`${baseUrl}/policies`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Edit policy" }).first().click();
    await page.getByRole("button", { name: "Add level" }).click();
    await page.getByLabel("Level 3 target", { exact: true }).fill("Browser Smoke Incident Command");
    await clickSubmit(page);
    await expect(page.getByText("Escalation policy updated.")).toBeVisible();
    await page.getByRole("button", { name: "Edit policy" }).first().click();
    await page.getByRole("button", { name: "Remove level 3" }).click();
    await clickSubmit(page);
    await expect(page.getByText("Escalation policy updated.")).toBeVisible();
    console.log("✓ escalation level add, edit, and restoration");

    await page.goto(`${baseUrl}/postmortems`, { waitUntil: "domcontentloaded" });
    await page.locator("#postmortem-incident").selectOption("PD-2834");
    await page.getByRole("button", { name: "Create postmortem" }).click();
    await expect(page.getByRole("dialog", { name: "Create postmortem" })).toBeVisible();
    await page.getByLabel("Postmortem title").fill(smokePostmortemTitle);
    await page.getByLabel("Detection").fill("A synthetic health check detected the issue.");
    await page.getByLabel("Impact").fill("A small number of synthetic requests were delayed.");
    await page.getByLabel("Root cause").fill("Smoke-test review: no real incident data.");
    await clickSubmit(page);
    await expect(page.getByText(smokePostmortemTitle)).toBeVisible();
    console.log("✓ postmortem creation and review fields");

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on("pageerror", (error) => pageErrors.push(error.message));
    await mobile.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await expect(mobile.locator("h1", { hasText: "Incidents" })).toBeVisible();
    const dimensions = await mobile.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    assert.ok(dimensions.content <= dimensions.viewport + 1, `mobile layout overflows: ${JSON.stringify(dimensions)}`);
    await mobile.close();
    console.log("✓ responsive mobile layout");

    assert.deepEqual(pageErrors, [], `browser page errors: ${pageErrors.join("; ")}`);
    console.log("✓ zero browser page errors");
  } finally {
    await page.close();
    await browser.close();
    const smokeIncidents = await Incident.find({ title: { $regex: `^${smokeTag}` } }).select("publicId").lean();
    const incidentNumbers = smokeIncidents.map((incident) => incident.publicId);
    if (incidentNumbers.length) {
      await ActivityLog.deleteMany({ incidentNumber: { $in: incidentNumbers } });
      await Incident.deleteMany({ publicId: { $in: incidentNumbers } });
    }
    await Alert.deleteMany({ title: { $regex: `^${smokeTag}` } });
    await Service.deleteMany({ name: smokeServiceName });
    if (originalSchedule) {
      await OnCallSchedule.updateOne(
        { scheduleId: originalSchedule.scheduleId },
        { $set: { weeklyCoverage: originalSchedule.weeklyCoverage } },
      );
    }
    if (originalPolicy) {
      await EscalationPolicy.updateOne(
        { policyId: originalPolicy.policyId },
        { $set: { rules: originalPolicy.rules } },
      );
    }
    if (!hadPostmortem) await Postmortem.deleteOne({ title: smokePostmortemTitle });
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
