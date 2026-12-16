# Paws & Prizes — Complete Demo Business Specification

## Purpose

Build an isolated, end-to-end simulation of Paws & Prizes so the owner can rehearse how the business, customer journey, website and AI workforce could operate before any real-money launch.

The demo must feel like a functioning prize-competition business, but every person, account, balance, order, ticket, competition, transaction, message, metric and outcome is fictional.



## 30-day owner trial and continuous operation

The owner-facing trial runs for 30 consecutive calendar days from activation. Its clock and state persist when the owner closes the app, logs out or switches off their phone.

- The simulation runs continuously in the background, 24/7, using scheduled/background execution rather than relying on an open browser tab.
- In normal-speed mode, simulated activity continues throughout each real hour. Reopening the dashboard an hour later must show new events and changed figures, not a frozen snapshot.
- Default speed is real-time: 24 real hours advances one simulated business day. Optional accelerated modes let the owner experience several simulated days more quickly; always show simulation speed and simulated date/time.
- Pause/resume stops or restarts simulated business events without deleting history. Reset requires confirmation and starts a fresh fictional dataset.
- Persist the simulation clock, seed/configuration, state, event queue, robot tasks, approvals, play-money ledger and audit history. Background jobs must be idempotent so retries do not duplicate events.
- If a scheduled run is missed or service is interrupted, show the last successful update and catch-up status. Never invent activity or claim robots worked while offline.
- Show a visible 30-day counter, start/end dates, daily milestones and day-by-day timeline. At expiry, stop automatic progression and retain history read-only until the owner explicitly starts another trial or resets it.
- The visual command centre should show changing metrics, robot status/activity, task hand-offs, fictional storefront activity, mock social feeds, finance movements, alerts, owner approvals and daily reports.
- Include a timestamped “since your last visit” feed identifying which robot or fictional customer caused each event and how it affected the figures.
- Simulate realistic variation: quiet/busy periods, overnight activity, successful and unsuccessful campaigns, complaints, abandoned baskets, refunds/voids, costs and operational incidents. Do not make every metric rise automatically.
- Clearly state that fictional outcomes are not forecasts or guarantees of real-world revenue, profit or demand.

## Non-negotiable separation

- Demo and live data must be physically/logically separated. Prefer dedicated demo tables or a separate D1 database; never write simulated records into live customer, order, wallet, competition, finance or draw tables.
- Every demo page, record and report must carry a visible DEMO / FICTIONAL DATA label.
- Demo mode must not call payment providers, send real emails/SMS, publish to social platforms, contact real customers, create real prize obligations, or trigger real payouts.
- Demo balances are play-money ledger entries, never redeemable, transferable or withdrawable.
- Simulated draws are demonstrations only and must never be represented as legally valid live competition results.
- No real customer personal data is copied into the demo. Use generated fictional personas and clearly fictional contact details.
- A live-mode switch must not convert demo records into live records. Live activation is a separate, owner-approved release process after legal, operational, security and payment checks.

## Two connected experiences

### 1. Demo customer website

Create a separate customer-facing demo storefront that mirrors the intended public Paws & Prizes experience without replacing or changing the current public site.

It should include:
- Home page and competition listings.
- Competition detail pages with prize, ticket price, ticket availability, closing date and demo rules.
- Fictional member registration and sign-in, or selectable pre-seeded demo personas.
- Member account with fictional profile, pet companions, play-money wallet, order history and ticket numbers.
- Basket and simulated checkout that clearly says no payment is taken.
- Simulated confirmation, ticket allocation and demo winner journey.
- Community/Paw Fund areas showing sample activity, clearly labelled as illustrative.

### 2. Private admin AI Command Centre

The existing admin workforce dashboard should show the same simulated business state:
- Member registrations and activity.
- Competitions proposed, approved, published, paused and closed by demo robots.
- Ticket allocations and simulated orders.
- Fake wallet credits/debits and a non-redeemable play-money ledger.
- Revenue-like sales volume, costs, advertising spend, prize reserve, VAT estimate and operating result, all labelled simulated.
- Customer enquiries, support cases and robot responses.
- Marketing plans, draft social posts, simulated reach/followers/engagement.
- Paw Fund allocations as illustrative figures.
- Robot-to-robot messages, tasks, decisions, approvals and audit history.

The demo storefront and admin must read/write the same demo data model so an action on one side appears on the other side immediately.

## Simulated customer population

Seed configurable fictional personas with varied behaviour:
- New visitors who browse but do not register.
- Members who register and add pet profiles.
- Members who view competitions and enter using play money.
- Repeat entrants and occasional entrants.
- Members who abandon baskets.
- Members who ask support questions or raise a complaint.
- Members who request account changes or opt out of simulated marketing.

Use obviously fictional names and reserved example email domains. Do not send messages to those addresses.

A simulation day should generate believable, configurable activity rather than simply increasing every metric. Include visitors, conversion, registrations, basket abandonment, orders, ticket allocations, support demand, refunds/voids in the simulated ledger, and churn. Results should vary with campaign performance, competition appeal, price, available tickets and scenario settings.

## Competition robot and catalogue

The Competition Planner may propose fictional competitions based on configured catalogue/prize templates and simulated demand. It should calculate:
- Ticket price and ticket cap.
- Gross sales ceiling and sell-through scenarios.
- Prize cost and reserve requirement.
- Payment/processing cost assumptions.
- Advertising and operating cost assumptions.
- Break-even and downside cases.

In demo only, an authorised demo approval can publish the proposed competition to the demo storefront. It must never publish to the real website. A competition must not be launched in simulation if the reserve and downside checks fail; instead the robot should explain the issue and recommend a smaller or delayed launch.

## Robot workforce and coordination

Each robot needs an explicit role, input data, permitted tools, output schema, decision rules, escalation triggers, dependencies and tests. The Business Director coordinates work but cannot override safety controls or grant permissions.

Initial departments:
1. Business Director / Orchestrator.
2. Competition Planning & Operations.
3. Finance & Reconciliation.
4. Marketing & Campaigns.
5. Social Media Studio (drafts and simulated analytics only).
6. Customer Support.
7. Website Operations.
8. Security & Reliability.
9. Growth & Competitor Research.
10. Compliance & Safer Participation.
11. Paw Fund & Partnerships.
12. Customer Retention.

Robots should exchange structured tasks/events through a shared task queue and append-only activity/audit log. Use deterministic rules for critical calculations; AI may explain, classify and recommend, but must not invent verified financial figures or bypass deterministic limits.

## Demo day controls and scenarios

Provide:
- Run one simulated day.
- Run 7 / 30 simulated days.
- Pause and resume.
- Reset demo to seed state, with confirmation.
- Choose a scenario and adjust safe simulation parameters.
- View a day-by-day timeline and compare periods.
- Replay a robot decision and inspect its inputs and explanation.

Scenarios should include steady growth, slow ticket sales, high advertising costs, prize-reserve pressure, sudden demand surge, high basket abandonment, customer complaint spike, website outage, and a campaign that performs poorly.

Simulation must be reproducible from a saved seed/configuration where practical, so the owner can compare robot decisions across runs.

## Finance and reporting

Keep separate play-money ledger entries and calculated management metrics. Clearly distinguish:
- Simulated gross sales.
- Simulated refunds/voids.
- Simulated payment fees.
- Simulated prize reserve.
- Simulated VAT estimate (illustrative only).
- Simulated advertising and operating costs.
- Simulated Paw Fund allocation.
- Simulated operating result.

Never call a simulated balance cash, available funds or withdrawable profit without the DEMO qualifier. Do not imply that simulation figures forecast real results.

## Permissions

- Green: read demo data, calculate, monitor, draft, create internal tasks and run simulation steps.
- Amber: owner approval within demo before publishing a demo competition, changing simulation assumptions, or triggering a simulated customer-facing action.
- Red: real payments, bank/wallet transfers, real prize awards, real draws, real customer account actions, legal sign-off, disabling safeguards and live deployment remain unavailable to demo robots.

## Live transition

Demo mode is not a switch that turns fake data into real business. A separate go-live checklist must be completed by the owner and relevant professionals. Live services must be connected individually, with least-privilege credentials, explicit owner approval, audit logs, tested rollback and a kill switch. Legal review must cover the actual competition mechanics, free-entry route, advertising, consumer terms, data protection, age controls, tax and payment flows.

## Acceptance tests

1. Demo storefront and admin display the same competition, member, order and ticket records.
2. A simulated member can register/sign in, view a demo competition, use play money and receive demo ticket numbers.
3. The corresponding order, wallet ledger entry and ticket allocation appear in admin.
4. Competition Robot can propose a competition, show its economics and publish only after demo approval.
5. Finance Robot reconciles only demo ledger entries and flags reserve pressure.
6. Business Director receives outputs from other robots and creates a coordinated daily plan.
7. Social Robot creates drafts and simulated analytics without contacting any platform.
8. Customer Support handles fictional cases without sending real communications.
9. Advancing days creates coherent history; pause, reset and replay behave predictably.
10. Automated tests prove demo routes cannot read or write live money, customer, order, competition or draw records.
11. All demo pages and figures are visibly labelled fictional.
12. Existing public website and current live admin functions remain unchanged until separately reviewed and approved.


## Mandatory security and live-money gate

The demo/live separation and all eventual live activation must comply with [SECURITY_RELIABILITY_LIVE_MONEY_STANDARD.md](./SECURITY_RELIABILITY_LIVE_MONEY_STANDARD.md). That standard is mandatory and blocks release if any required evidence is missing.

The demo must also include test scenarios for:
- attempted access to live APIs/data from demo routes and scheduled jobs;
- forged, duplicate, delayed and replayed payment webhooks (using provider sandbox only);
- compromised/expired robot credentials and revoked admin sessions;
- prompt-injection attempts in fictional customer messages and uploaded content;
- database/queue/provider outages, retries, duplicate jobs and partial failures;
- emergency stop, safe pause, audit preservation, restore and rollback.

A successful demo rehearsal is not a security certification. Live activation remains a separate staged process with independent security testing, professional/legal/payment checks and explicit owner approval. No robot receives unrestricted access to money or draw outcomes.
