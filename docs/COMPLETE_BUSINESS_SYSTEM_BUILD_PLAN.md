# Paws & Prizes — Complete Business System Build Plan

This is the controlled build plan for completing Paws & Prizes. Work is developed on `build/complete-business-system`; the public `main` branch and live Worker are not changed by this plan.

## Non-negotiable operating rules

- Preserve the existing public design, images, navigation and brand unless the owner explicitly asks for a design change.
- Keep demo/test data isolated from live customers, orders, entries, payments and finance at the database and API layers.
- Demo and live journeys should use equivalent workflows and validation, with simulated providers and fictional money in demo mode.
- No competition moves from draft to live without an explicit owner approval action and server-side checks.
- Never enable live mode, accept real payments, publish a competition, reset demo data, or deploy without the owner's explicit approval.
- No paid employee or marketing labour is assumed at launch. Track actual hosting, software, API, payment and other genuine costs; paid advertising is opt-in.
- Owner approval is required for high-impact actions including publishing, exceptional refunds, disputes and high-value payouts.

## Owner-first, phone-first operation

The system must be manageable by one owner from a mobile phone, without requiring technical knowledge or routine laptop use.

- Provide one simple Owner Home screen with today's priorities, business health, money alerts, customer issues, robot activity and a short list of actions needing owner approval.
- Use plain-English labels, clear status colours with text labels, readable figures, large touch targets, short screens and predictable navigation.
- Every important item should explain what happened, why it matters and the next safe action. Avoid technical error messages where a useful explanation can be shown.
- Keep the main navigation consistent across Admin HQ and Robot HQ. Avoid duplicate screens that make the owner hunt for the same information.
- Provide search, filters and useful shortcuts, but keep advanced settings out of the owner's everyday path.
- Show a clear activity history: what a bot did, when it did it, what data it used, the result, and whether the owner needs to act.
- Provide a single approvals inbox for competitions, sensitive customer cases, refunds, disputes, high-value payouts, marketing publication and other consequential actions.
- Allow the owner to pause a bot, pause a department or pause all automation quickly. Show whether a task is running, paused, failed or awaiting approval.
- Never hide a failed task or silently mark an incomplete task as successful. Give a plain-English explanation and a retry or escalation path.
- Do not require the owner to understand code, database tables, API names or deployment tools to operate the finished business.

## Bot operating rules

- Bots should handle repeatable, low-risk work: preparing reports, monitoring queues, drafting content, answering approved FAQs, sending permitted status updates and flagging anomalies.
- Each bot must have a defined job, limited permissions, approved knowledge, an activity log, clear success/failure states and a named escalation route.
- Bots may prepare actions, but must request owner approval before publishing competitions or marketing, making unusual refunds, resolving disputes, approving high-value payouts, changing live settings or taking other consequential actions.
- Bots must never invent policies, financial figures, customer promises, legal conclusions or completed actions.
- Use scheduled checks and event-driven work where appropriate; avoid unnecessary repeated jobs and avoidable software/API costs.
- Provide a simple Bot Manager showing each bot's purpose, current status, last activity, pending tasks, errors, permissions and pause/resume control.
- A bot is not considered operational merely because it appears in a directory. It must complete a real permitted task, save its output and report its result.

## Workstreams and acceptance criteria

### 1. Customer accounts and protection
- Registration, email verification, sign-in, sign-out, password reset and account recovery.
- Age assurance suitable for an 18+ service; a checkbox alone is not treated as verified age.
- Customer profile, accessible account history, support contact and account closure/data request workflow.
- Spending limits, cooling-off, self-exclusion/account pause and clear safer-play information.
- Privacy notices, retention schedule, access controls and breach-response process.

### 2. Competition lifecycle
- Builder accepts prize budget, ticket quantity, ticket price or target return as starting inputs and recalculates related values.
- Prize tiers reconcile exactly to the approved prize budget; no silent reduction of prizes to force profitability.
- Forecasts at 25%, 50%, 75% and 100% sold with clear assumptions and genuine costs.
- Draft → owner review → approved → live → closed → drawn → fulfilled lifecycle.
- Server-side approval and eligibility validation; client-side buttons are not security controls.
- Rules, dates, free-entry method, prize details, ticket limits and odds are visible and versioned.

### 3. Checkout, payments and ticket entries
- Payment provider integration only after provider approval and owner authorisation.
- Server-verified payment webhooks with signature verification, idempotency and duplicate-event handling.
- Order state machine for pending, paid, failed, cancelled, partially refunded and refunded.
- Tickets allocated atomically only after verified payment; concurrency and overselling protections.
- Reconciliation for provider transactions, orders, refunds, chargebacks and ticket allocations.
- Free-entry route with equal treatment, auditable receipt and equivalent eligibility; legal review before launch.

### 4. Draws and winners
- Immutable, timestamped eligible-entry snapshot with a verifiable hash and recorded draw algorithm/version.
- Secure random selection on the server, unbiased selection, no duplicate winners unless rules explicitly permit it.
- Draw approval/checklist, repeat-draw protection, recovery from partial failures and audit events.
- Winner age/identity/eligibility checks, contact history, prize acceptance and fulfilment evidence.
- Public winner announcements follow consent and privacy rules.

### 5. Finance and UK records
- Competition-level statement and consolidated business accounts based on source records.
- Separate revenue, cleared cash, prize commitments, payment fees, refunds/chargebacks, genuine operating/technology costs, tax/VAT liabilities and cash available.
- Reconciled customer payouts, Paw Fund awards, payroll if later introduced, and bank/provider balances.
- Virtual pots clearly labelled as allocations, never represented as bank balances or actual transfers.
- Paw Fund contribution calculated as 5% of positive profit under the owner's agreed policy, after the defined costs and liabilities.
- Tax/VAT treatment and filing obligations reviewed by a qualified UK accountant before trading; the system organises records but does not replace professional advice.

### 6. Customer service and operations
- Customer order/ticket status, automated transactional emails, delivery and draw notifications.
- Support inbox, complaint workflow, response deadlines, escalation and owner approval for sensitive resolutions.
- Bot assistance limited to approved information; no invented promises, unauthorised refunds or independent financial decisions.
- Daily/weekly operations report and alerts for failed jobs, mismatches, unusual activity and deadlines.

### 7. Marketing and growth
- Content calendar, social drafts, campaign tracking and owner approval controls.
- Bot labour budget defaults to £0; paid advertising defaults to £0 and is opt-in.
- Record real platform/API/software costs separately from labour and advertising.
- Growth forecasts use reconciled actuals and clearly labelled projections.

### 8. Mission Paw Fund
- Applications, eligibility review, award approval, payment records and evidence.
- Transparent impact reporting without exposing applicants' private information.
- Wider partnerships and services are presented as future possibilities, not promises before funding and capacity exist.

### 9. Security, reliability and governance
- Admin authentication, least-privilege permissions, secure secrets and session controls.
- Input validation, rate limits, CSRF/origin protection where applicable, safe logging and no secrets in logs.
- Backups, restore tests, monitoring, incident response and audit trail.
- Automated tests for critical money, ticket, approval and demo-isolation paths.

## Delivery order

1. Map existing code, routes, schema and external dependencies; identify what is implemented versus planned.
2. Establish test coverage and harden demo/live isolation.
3. Complete the end-to-end demo customer journey.
4. Implement payment simulation, order idempotency and atomic ticket allocation.
5. Complete free-entry and customer-protection workflows.
6. Harden owner approval, draw audit and winner fulfilment.
7. Connect finance to all underlying transactions and reconciliation.
8. Complete support, marketing, Mission Paw Fund, reporting and security operations.
9. Build and test the phone-first Owner Home, approvals inbox and Bot Manager against real task flows.
10. Run a full launch rehearsal and independent UK legal/accounting checks.

## Definition of done

A feature is not called complete merely because a screen or database table exists. It must have server-side behaviour, clear owner controls, audit records, error handling, automated tests and a working demo journey. Live integrations remain disabled until separately approved.

The finished owner experience must let a non-technical owner see what is happening, understand what needs attention, approve important actions and pause automation from a phone. The live system must use real verified services and real records, not simulated outcomes, before it is declared launch-ready.
