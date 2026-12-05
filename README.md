# PagerDuty Reference

A single-user, local reference implementation of an incident-response operations console. It uses synthetic Northstar Labs data and original UI styling; it is not affiliated with PagerDuty.

## Run locally

Requirements: Node.js 20.9+, npm, and MongoDB.

```bash
npm install
cp .env.example .env.local
npm run seed
npm run dev
```

Open [http://127.0.0.1:4025](http://127.0.0.1:4025). The default database is `pagerduty_ref` at `mongodb://127.0.0.1:27017/pagerduty_ref`. Override it with `MONGODB_URI`.

The TypeScript seed is idempotent and uses `$setOnInsert` upserts only. It never drops collections or resets the database.

## Workspace

- Incident queue with search, status filters, urgency and severity, assignment, escalation steps, acknowledgement, resolution, reopen, and a persisted activity timeline.
- Service catalog with owner, team, tier, health, tags, and escalation-policy ownership; create, edit, and guarded delete.
- Simulated alert inbox with acknowledge and convert-to-incident actions.
- Weekly on-call schedules with editable participants, coverage, rotation length, and timezone.
- Escalation policies with editable targets, delays, services, and repeat count.
- Responder directory, maintenance windows, postmortem review with action items, and incident analytics.
- Responsive navigation, dense tables, incident details, and timeline views.

## Scripts

```bash
npm run lint
npm run typecheck
npm test
npm run seed
npm run build
npm run start
npm run test:e2e
```

`npm run test:e2e` uses headless Chrome at `/usr/bin/google-chrome` by default; set `CHROME_BIN` or `BASE_URL` to override. It visits all workspace views, exercises incident, schedule, escalation, service, alert, and postmortem workflows, checks a mobile viewport and zero page errors, then removes only its own smoke-test records and restores edited seed records.

## Safety and scope

- All records and alerts are synthetic. No real outage data is included.
- Notifications and escalation are simulated in the interface only. There are no pages, calls, SMS, emails, or third-party integrations.
- This app has no authentication and is intended to stay bound to loopback for local reference use.
- Analytics are calculated from the local synthetic MongoDB records and are illustrative, not service-level reporting.

## Stack

Next.js 16.4.6 App Router, React 19.3, TypeScript, Tailwind CSS 4.3, Mongoose 9.13, Zod 4.6, and Lucide icons.
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
