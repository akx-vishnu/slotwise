# Slotwise

[![CI](https://github.com/akx-vishnu/slotwise/actions/workflows/ci.yml/badge.svg)](https://github.com/akx-vishnu/slotwise/actions/workflows/ci.yml)

**No-show recovery for appointment clinics.** Slotwise predicts which bookings will be missed, plans smarter reminders and refills cancelled slots from the waitlist in one click.

**Live demo: https://slotwise-akshaj.vercel.app** (no sign-up)

Built by [Akshaj V Nair](https://akshajvnair.vercel.app) · [![GitHub](https://img.shields.io/badge/GitHub-akx--vishnu-181717?logo=github)](https://github.com/akx-vishnu) [akx-vishnu](https://github.com/akx-vishnu) · **[Hire me / work with me](https://akshajvnair.vercel.app)**

![Slotwise schedule view](docs/schedule.png)

## The problem and the buyer

A dental, physio or dermatology practice owner loses 15 to 30 percent of booked appointments to no-shows. Rent and staff are paid either way, so each empty hour costs real money, and the front desk spends the day chasing people by phone. Slotwise targets the owner or practice manager of a 1 to 5 provider clinic.

## What it does

- **Explainable no-show risk** for every booking. A logistic model built from named factors (past no-shows, late cancellations, lead time, first visit, confirmation, deposit, time of day, age, distance, channel). Staff see which factor moved the score and by how much.
- **Reminder plans by risk.** High risk gets a deposit offer, a confirm request, a phone-call task and same-day nudge. Low risk gets one message.
- **Waitlist backfill.** When a slot opens, the waitlist is filtered for fit (length, weekday, hours) and ranked by expected value, urgency and chance of saying yes. Send an offer, or run autopilot down the list.
- **Insights.** Weekly trend, weekday, lead-time and hour breakdowns, a calibration check of predicted versus actual, and an ROI calculator.
- **Owner report.** The high-risk bookings to call first, with CSV export and print-to-PDF.
- **Settings.** Risk thresholds change what the schedule and report flag.

## Architecture

```mermaid
flowchart LR
  UI[React + Vite UI] -->|POST /api/backfill| API[Vercel serverless functions]
  UI -->|GET /api/report| API
  UI -->|POST /api/risk| API
  API --> Domain[src/domain: risk, backfill, reminders, analytics, report]
  UI --> Domain
  Domain --> Seed[Deterministic seeded clinic: 240 patients, 1,100 visits]
  UI --> LS[(localStorage: demo session)]
```

The domain package is plain TypeScript with no framework imports. The same code runs in the browser and in the serverless handlers, and the UI falls back to the in-browser engine if the API is unreachable (the Backfill and Report screens show which one answered).

## Key decisions

- **Explainable model over a black box.** A hand-built logistic score with named factors is easy to audit and good enough for the first version. The Insights calibration chart shows whether predicted risk matches reality.
- **Deterministic simulation.** Patient replies come from a seeded hash weighted by response rate, so the demo and every test are repeatable.
- **Shared domain code.** API handlers are thin: validate, call the domain, return JSON.

## What is mocked and what is real

| Real | Mocked |
|---|---|
| Risk model, ranking, reminder plans, analytics, report, API handlers, tests | All patients and visit history are synthetic and generated from a seed |
| Serverless API with input validation | No SMS, WhatsApp or email is sent; messages are previews |
| Print-to-PDF and CSV export | Patient replies are simulated; no calendar or practice-management integration yet |

No paid keys, no LLM, no sign-up. Pricing on the landing page is illustrative.

## Tech stack

React 19, TypeScript (strict), Vite, Vercel serverless functions, Vitest and Testing Library, oxlint, GitHub Actions.

## Run locally

```bash
npm install
npm run dev      # app (API calls fall back to the in-browser engine)
npm test         # 77 tests
npm run lint && npm run typecheck && npm run build
```

Credit: Built by [Akshaj V Nair](https://akshajvnair.vercel.app), [akx-vishnu](https://github.com/akx-vishnu). MIT licensed.
