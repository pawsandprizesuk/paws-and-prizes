# Robot operations and live automation readiness audit

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## What exists today
- `src/robot-registry.js` contains 30 role contracts. Its own header says these are intended responsibilities, not proof that live AI agents or integrations are active.
- The role contracts are useful policy definitions: they describe duties, inputs, outputs, allowed actions, owner-approval actions, prohibited actions, escalation triggers and checks.
- `src/workforce-demo.js` is explicitly a training simulator. It uses illustrative figures and scenario rules, not autonomous AI decisions or live financial data.
- `src/demo-business.js` creates isolated demo tables including `pp_demo_tasks`, `pp_demo_approvals`, `pp_demo_events` and `pp_demo_robot_controls`.
- The demo workforce dashboard reads those demo records through authenticated `GET /api/admin/demo/state` and allows demo-only controls through authenticated `POST /api/admin/demo/control`.
- Demo pause controls persist in `pp_demo_robot_controls`; the simulator updates demo task statuses and records events. A timed one-minute pause and indefinite pause/resume are supported for individual demo robots.
- The Robot HQ page explicitly labels its records as demo activity and explains that recorded task status is not proof of autonomous AI execution.
- The current admin workforce summary reports 30 registered role contracts, not 30 active live bots.

## What is not yet established for live operations
1. No live robot task/approval/control tables or live task API were found in the inspected Worker routes. The task, approval and pause records identified above are demo-only.
2. No live agent runner, queue consumer, scheduled task executor or connected AI tool chain was established by this audit.
3. The role registry is descriptive policy. It does not itself enforce permissions at the API or service boundary.
4. Demo pause controls do not pause live work because a live robot execution system has not been established.
5. The demo task records have a useful robot/title/status/priority/details structure, but the live operating model still needs durable task ownership, idempotency keys, dependencies, attempts, evidence, output, deadlines and escalation records.
6. No live unified approval inbox was found. Demo approvals cannot authorise live competition publishing, public posts, refunds, payouts or other real actions.
7. The workforce UI displays the latest recorded task and event feed. This is useful for the simulator, but must not be relabelled as a functioning autonomous workforce until actual execution and evidence are connected.

## Required live robot architecture
- Persist live tasks, approvals, events, robot controls and permission grants in tables separate from all `pp_demo_*` tables.
- Every task must have a unique idempotency key, department/robot owner, task type, status, priority, creation/update timestamps, deadline, dependencies, input reference, evidence/output reference, attempt count, retry policy and escalation reason.
- Use a controlled task runner with an explicit allowlist of tools per robot role. Verify permission on the server for every action; never trust the browser or an LLM's own claim that an action is authorised.
- Implement status transitions: queued, working, waiting for owner, paused, blocked, failed and completed. A task can be completed only after its acceptance checks and evidence are recorded.
- Retries must be safe and idempotent. A repeated task or webhook must not create duplicate customer messages, posts, orders, tickets, refunds or payments.
- Implement persistent controls for one robot, one department, all automation, outbound customer messages and social publishing. Check controls inside the runner immediately before each side effect, not only when a task is queued.
- Consequential actions must create a pending owner approval bound to the exact action payload/version. Approval must be recorded by an authenticated owner; a robot cannot approve its own request.
- Record an append-only audit trail for task creation, assignment, tool calls, permission denials, approval decisions, pause/resume, retries, failures and completion.
- LLMs may prepare drafts and explanations, but must not be the source of truth for balances, payment verification, ticket allocation, random draw selection, eligibility or legal decisions. Use deterministic services and authoritative records.
- Keep demo and live credentials, queues, tables, controls and execution paths strictly separate. No demo control or approval can affect live data.

## Recommended implementation order
1. Live task/approval/control schema and authenticated read-only owner endpoints.
2. Server-enforced permission policy and audit events, with tests proving denied actions cannot execute.
3. Task runner for low-risk read-only/reporting tasks only.
4. Owner approval workflow for drafts and consequential actions.
5. Persistent pause controls enforced immediately before side effects.
6. Connect one department at a time, beginning with internal reporting; only later consider approved customer-facing integrations.
7. Test duplicate delivery, retry, timeout, worker restart, permission revocation, pause during execution, stale approval, and audit completeness.

## Owner-facing requirement
The phone-first Robots area should show real task counts and the last verified execution time. If there is no live task runner or no recent evidence, say `Not connected` or `No live activity recorded`, not `Working`. Keep the existing simulator available as a separate practice area.

## Explicitly not done
No live bot runner, live task tables, permission engine, approval inbox or live pause controls were implemented in this audit. No bots were connected to external services, and no customer, payment, competition or social actions were executed.
