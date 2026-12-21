# Owner-first Admin HQ and Robot Operations

## Purpose

Paws & Prizes must be operable by one non-technical owner from a phone. The owner should make the important decisions; approved bots should complete repeatable, low-risk work and bring exceptions to the owner.

This is a product and engineering specification, not a claim that the features below are already implemented.

## Owner experience

### One Home screen

The first screen should answer, in this order:

1. Is the business safe and running normally?
2. What needs the owner's attention today?
3. Are any competitions waiting for review or approval?
4. Are there customer cases, payment mismatches or payout requests needing attention?
5. Are any bots paused, blocked or failing?
6. What are the verified business figures, and when were they last reconciled?

Show a short list of actions, not a wall of charts. Each item opens the exact record that needs attention.

### Simple main navigation

Use a small, stable set of phone-friendly destinations:

- **Home** — daily briefing, alerts and shortcuts.
- **Competitions** — create, check, approve and monitor competitions.
- **Customers** — accounts, orders, entries, support cases, winners and payouts.
- **Money** — reconciled income, costs, reserves, liabilities, cash and profit.
- **Robots** — departments, tasks, reports, permissions and pause controls.
- **Paw Fund** — allocation, applications, awards and impact.
- **More** — website/design tools, launch checklist, reports and business settings.

Do not delete useful existing features just to shorten the menu. Group them under the right destination, preserve direct links and make search/shortcuts available. Keep the existing public website design and imagery unchanged.

### Approvals inbox

Provide one chronological, filterable inbox for consequential actions, including:

- competition publication or material competition changes;
- public social posts, marketing campaigns and paid spend;
- unusual refunds, complaints and disputes;
- high-value payouts and prize payments;
- material finance adjustments;
- changes to live settings, permissions or deployment.

Each approval must show what will happen, the exact record/content/destination, supporting evidence, financial impact where relevant, the requesting bot/person and the consequences of approving. Approval must be recorded server-side and bound to the exact proposed action. Editing the proposal after approval invalidates that approval.

### Daily owner routine

The normal routine should be short:

1. Open Home and read the plain-English daily briefing.
2. Review urgent alerts and exceptions.
3. Open Approvals and decide the items that genuinely need the owner.
4. Check the verified Money summary and any reconciliation warnings.
5. Let the bots continue their permitted routine tasks.

The system should not create busywork by asking for approval for harmless internal drafting or reporting.

## Robot operating model

### Required robot states

Every robot and task must have an honest, persisted state such as:

- Ready
- Working
- Waiting for owner
- Paused
- Blocked
- Failed
- Completed

Show last activity, current task, next scheduled check, permission level and any error. A role shown in a directory is not evidence of an active agent.

### Permission levels

- **Read-only:** inspect permitted records and report.
- **Prepare:** create internal drafts, calculations and proposed changes.
- **Approved routine action:** perform narrowly defined actions within an owner-set allowlist and limits.
- **Owner approval required:** any consequential external, financial, customer-impacting or public action.
- **Never permitted:** move money, alter draw results, bypass eligibility/safety controls, self-approve, grant its own permissions or erase audit evidence.

Bots must use deterministic application services for money, ticket allocation, eligibility and draw operations. A language model must never be the authority for balances, payment verification, ticket allocation, random draw selection or legal decisions.

### Emergency controls

Provide clearly visible controls to:

- pause one robot;
- pause one department;
- pause all automation;
- stop outbound customer messages and social publishing separately;
- view tasks already in progress and their final state.

Pause controls must be enforced by the server, not just by hiding or disabling a button. Resuming must not silently replay stale or duplicate tasks. Record who paused/resumed, when, why and what was stopped.

### Bot task requirements

Every task must have a unique idempotency key, owner, status, priority, timestamps, input references, output/evidence, retry count and escalation reason. Failed tasks must remain visible. Retries must be safe and must not duplicate messages, payments, ticket entries or other side effects.

## Verified current-state audit (21 December 2026)

- The existing Admin HQ navigation is a long list of separate sections. It is functional structure, but not yet the requested simplified owner-first phone navigation.
- The existing demo business has isolated `pp_demo_*` tables for simulated tasks, approvals, robot controls, customers, orders, competitions and related activity.
- The demo includes robot pause controls and a demo approvals queue. Those controls and approvals are explicitly demo-only.
- `src/robot-registry.js` defines robot role contracts and permissions. Its own header says role definitions do not mean live AI agents or integrations are active.
- `src/workforce-demo.js` is a visual training simulator. Its page explicitly says it is not a functioning autonomous agent network.
- Therefore, the robot directory/role registry and demo simulator must not be represented as live operational bots. Live bots need real authorised tools, persisted task execution, evidence, permission enforcement, error handling and monitoring.
- The existing competition approval UI in the demo is not proof of a server-enforced live competition approval workflow.
- The existing dashboard contains estimated ticket turnover and ledger-based estimates. These must not be presented as verified cash or reconciled profit.

## Build and acceptance order

1. Map current admin views, routes, permissions and mobile behaviour; preserve existing working features.
2. Build the phone-first Home and grouped navigation, with links into existing sections.
3. Build the shared owner approvals inbox with server-side approval records and audit history.
4. Build live-mode robot controls and task records separately from demo tables.
5. Connect one low-risk live read-only/reporting bot first; verify permissions, evidence, pause behaviour and failure reporting.
6. Add permitted routine drafting and communications only after the relevant external integration and owner permission exist.
7. Add each department incrementally, with automated tests for its allowlist and prohibited actions.
8. Test demo/live isolation, pause-all, retry/idempotency, mobile accessibility and recovery before any live activation.

## Acceptance tests

- An owner can find any key daily action from Home in no more than two taps.
- Main navigation is usable on a narrow phone screen without horizontal scrolling.
- A single approval inbox lists pending actions from all relevant departments.
- No bot can approve its own proposal or act outside its server-enforced permissions.
- Pause-one, pause-department and pause-all stop new work and safely handle in-progress work.
- Every failed or blocked task remains visible with a plain-English reason and next step.
- Demo records and simulated money never appear in live queues, reports or ledgers.
- A robot is labelled active only after a real permitted task has run and its evidence has been stored.
- The owner can use the core workflow without a laptop or needing to edit code.

## Safety boundary

This specification does not authorise deployment, merging, live-mode activation, real payments, competition publication, real customer messaging or real payouts. Each requires separate testing and explicit owner approval.
