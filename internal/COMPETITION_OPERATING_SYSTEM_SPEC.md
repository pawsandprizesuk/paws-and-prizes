# Paws & Prizes — Competition Operating System Specification

**Status:** Build specification; not legal approval or launch approval.  
**Applies to:** Competition creation, publication, entry, customer information, draw, prize fulfilment and records.

## Product promise

An owner should be able to create and operate a competition from one Admin workflow. The system prepares the competition page, rule pack, free-entry instructions (where required), customer disclosures, operational tasks and finance forecast from structured competition data. It blocks publication when required information, approvals or evidence are missing.

Automation is a compliance assistant and control system. It cannot certify legality, replace qualified legal advice, or mark a competition legally approved merely because fields are complete.

## 1. One competition record, one source of truth

Each competition must have a structured, versioned record containing:
- title, description, artwork and prize description;
- prize type, each cash tier, winner count and total committed prize value;
- ticket price, maximum paid entries, per-person limits and any account-level limits;
- entry routes and the exact free-entry method, instructions and allocation treatment;
- start, closing and draw dates/times with timezone;
- eligible territories, minimum age and excluded persons;
- draw method, eligibility cut-off, treatment of invalid/refunded entries and tie/failure procedure;
- winner verification, notification, response deadline and prize payment timetable;
- cancellation, postponement, unclaimed prize and complaint procedures;
- operator legal identity and contact details;
- legal template version, reviewer, review date and approval evidence;
- customer-facing disclosure version and immutable publication snapshot.

Store money in integer pence. Do not rely on browser calculations for authoritative validation or finance.

## 2. Generated competition legal pack

When an owner creates a draft, generate a preview pack from the approved master templates and that competition's structured fields. The pack must contain:

1. Competition-specific terms and conditions.
2. Eligibility, age and territory restrictions.
3. Start, closing and draw arrangements.
4. Prize details, quantity, value, cash-only wording and fulfilment.
5. Paid entry details and any per-person limits.
6. Free-entry route and clear instructions, prominently displayed at the same level as paid entry.
7. Entry allocation and equal-chance explanation.
8. Draw method, audit and winner selection explanation.
9. Winner notification, verification and payment arrangements.
10. Cancellation, low-sales, technical failure and unclaimed-prize rules.
11. Refund, complaints and dispute process.
12. Privacy notice link and data-use explanation.
13. Operator identity, address and contact details.
14. Responsible participation information and account controls.

Do not hard-code a universal postal clause. Free-entry details are generated only from an approved route configuration and must be reviewed for each competition format. Do not promise that a particular postcard process, deadline or entry limit is compliant without legal approval.

The public competition page must show the significant conditions before entry. Free entry must not be hidden in a footer or long terms page. The same eligibility pool and prize-selection process must apply to valid paid and free entries.

## 3. Template governance

- Master legal templates are versioned and centrally maintained.
- Each competition stores the exact template version and rendered wording used at publication.
- Publishing freezes a read-only snapshot of all material terms and disclosures.
- Editing a published competition creates a proposed change; it never silently rewrites the original terms.
- Material changes require owner review and, where required, legal review before they can take effect.
- Expired, unreviewed or superseded templates automatically block new publication.
- The system labels documents as draft, awaiting legal review, approved template, published snapshot or withdrawn.
- Never display a "legally compliant" badge. Display factual states such as "Required fields complete", "Legal review outstanding" and "Approved template version applied".

## 4. Publication gate

The server, not only the browser, must block a competition from becoming public unless all applicable checks pass:

- operator identity and contact details are configured;
- title, description, prize and full prize funding are present;
- ticket quantity, price and entry limits are valid;
- start, closing and draw timing are coherent;
- eligible territory and age requirements are set;
- free-entry route is approved, operational and prominently represented where required;
- paid and free entries receive equivalent treatment and join the same draw pool;
- full competition-specific terms and disclosures have been generated;
- approved legal template is current and its review evidence is recorded;
- prize funding and downside financial checks pass;
- draw and winner fulfilment procedures are configured;
- customer support, complaint, refund and privacy links are active;
- safer participation controls are enabled;
- payment provider approval is recorded for the exact business model and payment flow;
- owner approval is recorded against the exact version being published.

A green technical checklist is not a legal opinion. Any unresolved legal question, missing provider approval or failed test blocks live publication.

## 5. Player protection controls

For a Great Britain prize-draw model, build to the current Government Voluntary Code as the minimum operational standard, while separately meeting applicable law:
- 18+ access and reasonable age verification;
- monthly spend limits across all draws, with a player-set £0 option;
- credit-card controls consistent with the Code, including its £250 monthly cap and prohibition for instant-win draws;
- temporary suspension for at least six months and permanent account closure;
- suppression of marketing during suspension;
- activity monitoring for potential financial or other harm;
- proportionate intervention, including preventing further participation where warranted;
- signposting to appropriate support;
- transparent complaints and dispute processes;
- adequate time for free-entry submissions;
- no lowering prizes, moving closing dates or cancelling because sales are low;
- transparent, auditable prize allocation and prompt prize fulfilment;
- public explanation of the operator's protections and procedures.

These requirements must be reviewed against the latest Code and applicable law before launch. Northern Ireland requires separate legal review and must not be assumed covered by a Great Britain configuration.

## 6. Competition lifecycle

Use one controlled state machine:
- Draft
- Checks in progress
- Owner review
- Legal review required
- Approved to schedule
- Scheduled
- Open
- Closing / entry reconciliation
- Closed — draw pending
- Draw locked
- Draw completed
- Winner verification
- Prize payment pending
- Fulfilled
- Archived
- Suspended / incident

Only authorised owner actions can approve publication, change material terms, lock a draw, approve exceptional refunds or mark prize fulfilment. Robots may prepare, validate, monitor and alert; they cannot approve their own high-risk actions.

## 7. Entry, draw and evidence controls

- Paid entries are eligible only after provider-confirmed payment, not a browser return URL.
- Postal/free entries are recorded with receipt date, validation result, operator and audit trail.
- Use a single canonical eligibility ledger for both entry routes.
- Enforce unique ticket/entry allocation transactionally.
- Freeze the eligible-entry set before drawing and create a cryptographic hash of the canonical set.
- Use a reviewed, verifiably random and auditable draw process; record algorithm/version, inputs, timestamp, operator/supervisor and results.
- Prevent reruns or edits without a formally recorded incident and approved process.
- Store draw evidence and immutable event history.
- Keep simulation entries, draw evidence and play-money ledgers completely separate from live records.

## 8. Finance and prize controls

- Forecast sales and break-even at conservative, expected and sell-out scenarios.
- Include prize commitment, payment fees, refunds/chargebacks, operating costs, tax/VAT estimates and Paw Fund allocation.
- Distinguish gross sales, cleared funds, prize reserve, paid prizes, liabilities and genuinely available retained profit.
- Do not treat unsold tickets or forecast income as available cash.
- Reconcile payment provider, bank, order, entry and ledger records.
- Pause sales if funds, payment status or ticket allocation cannot be reconciled.
- No robot may move money, approve payouts or alter financial ledger history.

## 9. Owner dashboard — one daily operating view

The dashboard must show:
- competitions needing owner action;
- competitions blocked and the exact reason;
- current public status and next deadline;
- sales, valid paid entries, valid free entries and remaining capacity;
- finance and prize-reserve position;
- postal entries awaiting processing;
- draw readiness and outstanding reconciliation;
- winner verification and prize payments outstanding;
- customer complaints and support cases;
- safer-participation alerts requiring human review;
- payment/provider, security, backup and system-health alerts;
- robot tasks, last successful run and failures;
- append-only activity and approval history.

Each alert must link directly to the relevant record and explain the next safe action. Avoid duplicate dashboards and unnecessary polling.

## 10. Required test evidence

Before live release, test:
- every required legal field and each blocked-publication reason;
- generated terms against approved template fixtures;
- template expiry/version change and immutable published snapshots;
- free-entry prominence and equivalent eligibility;
- duplicate, late, invalid and valid postal entries;
- duplicate/replayed/forged payment webhooks in provider sandbox;
- ticket collisions and concurrent purchases;
- refunds, chargebacks and ledger reconciliation;
- draw locking, reproducibility evidence and audit preservation;
- age, spend-limit, pause, suspension and account-closure controls;
- customer complaints, winner contact and prize payment records;
- database outage, retry, backup restore, emergency stop and rollback;
- strict demo/staging/live isolation.

## 11. Delivery order

1. Audit existing competition schema, create/edit/publication routes and public competition page.
2. Map existing fields and tables; reuse them where sound and avoid duplicate databases.
3. Add structured legal-pack fields, versioned templates and publication snapshots.
4. Add server-side publication gate and explainable blocker list.
5. Render the complete competition information consistently on the public page and before checkout.
6. Add postal-entry intake/reconciliation and shared eligibility ledger.
7. Complete safer-participation and customer-protection controls.
8. Complete payment, finance, draw and fulfilment controls.
9. Add dashboard action queue, evidence and operational reporting.
10. Run automated, D1 integration, browser, security and independent legal/payment reviews.

**Release rule:** no public paid competition until the actual business model, legal templates, payment provider, production system and operating procedures have all been independently checked and the owner has approved the release.