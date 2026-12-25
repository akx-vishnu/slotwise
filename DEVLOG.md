# Slotwise devlog

**Buyer and problem:** the owner of a 1 to 5 provider dental, physio or derm clinic loses 15 to 30 percent of booked visits to no-shows and pays rent and staff for the empty chair.

## Idea scores (1 to 10; lead appeal and reach counted double)
| Idea | Pain | Leads (x2) | Reach (x2) | Range | Differentiation | Feasibility | Portfolio |
|---|---|---|---|---|---|---|---|
| **Slotwise: clinic no-show recovery** | 9 | 9 | 8 | 8 | 7 | 8 | 9 |
| AgentFlow visual workflow builder | 6 | 7 | 8 | 8 | 5 | 6 | 8 |
| Restaurant reservation deposit and waitlist | 8 | 8 | 7 | 7 | 6 | 8 | 8 |
| Freight quote copilot | 7 | 8 | 6 | 8 | 7 | 5 | 8 |
| Invoice chaser for agencies | 8 | 7 | 6 | 6 | 5 | 8 | 7 |
| Salon booking with deposits | 7 | 7 | 7 | 6 | 4 | 8 | 6 |

Chosen for a clear buyer, a measurable money story and a demo a non-developer understands in 30 seconds. Runners-up were added to the ROADMAP queue. No web research pass was run this time (chosen from known demand).

## What was built
Landing with ROI calculator and pricing, a six-screen app (schedule, waitlist backfill, insights, patients, owner report, settings), a serverless API (`/api/backfill`, `/api/risk`, `/api/report`, `/api/health`), a seeded clinic of 240 patients and about 1,100 past visits, 77 tests.

## Key decision
The API handlers and the UI share one domain package, and the UI falls back to it when the API is down. That kept the product working in every environment (local dev has no `/api`) and made the server code trivially testable by calling the handlers with `Request` objects.

## Bug worth remembering
The first seed produced almost no bookings made 31 or more days ahead, so the "longer lead time means more no-shows" chart was empty at the tail. Widening the lead-time distribution fixed the chart and a test now guards the trend.

**Lesson:** when a demo depends on synthetic data, assert the shapes the story relies on (spread of risk levels, a trend in each chart) as tests, not just that code runs.

Tests: 77. Screenshots: marketing\ (gitignored) and docs\.
