# Paws & Prizes — Owner-first build plan

## The single goal

Build a reliable, phone-first Admin Dashboard that lets the owner run Paws & Prizes simply. The owner should not need to understand the code, database, deployment process or robot internals to do ordinary business tasks.

This plan is the source of truth for build priorities. Work is completed in order; new ideas go into Later unless they are essential for launch, customer safety, legal compliance, security or reliability.

## Product structure

Keep three connected but clearly separated workspaces:

1. **Public website** — customer-facing pages, accounts, competitions, entry, payment and results.
2. **Admin HQ** — the owner's simple business control centre.
3. **Robot HQ** — staff-like assistants that prepare work, monitor approved workflows and report exceptions. Robots never self-approve sensitive actions.

## Target Admin HQ navigation

Keep the primary navigation short and phone-friendly:

- **Home** — today's priorities, alerts requiring the owner's attention, launch status and a few trustworthy business figures.
- **Competitions** — one clear New Competition action; creator, live/draft list, pricing calculator, preview, entries, draw and prize fulfilment.
- **Customers** — customer accounts, orders, support cases, refunds and payout requests.
- **Money** — payment reconciliation, income, costs, prize reserve, Paw Fund allocation and reports. Clearly distinguish estimates, recorded transactions and verified provider/bank data.
- **Website** — homepage content, images, announcements and public-page checks.
- **Robot HQ** — separate workspace, reachable from the Admin header; jobs, reports, approvals and pause/resume controls.
- **More / Settings** — launch checklist, legal and policy drafts, business settings, audit log, advanced reports and later-stage tools.

Do not delete customer-facing features or records just to simplify the menu. First hide, group or defer nonessential admin tools. Remove code only after confirming it is unused and safe to remove.

## Build order and acceptance criteria

### Phase 0 — Baseline audit (first)

- [ ] Inspect the deployed/main branch, all open pull requests and branch differences.
- [ ] Identify the actual Worker entry points, routes, D1 tables, scheduled jobs, payment integrations and test commands.
- [ ] Confirm what is genuinely live, demo-only, incomplete or only a role definition.
- [ ] Check current mobile layout, errors, accessibility, security boundaries and D1 query patterns.
- [ ] Produce a short keep / simplify / defer / remove list before destructive changes.

### Phase 1 — Stable owner dashboard

- [ ] Home screen answers: What needs my attention? What can I do next? Is the site safe to operate?
- [ ] Clear loading, empty, success and error states.
- [ ] Manual refresh for business summaries; no unnecessary polling.
- [ ] Load detailed data only when the owner opens that section.
- [ ] No fictional simulator numbers mixed with real business figures.
- [ ] Phone-first navigation and large, understandable actions.

### Phase 2 — Competition management

- [ ] One obvious manual **New Competition** action.
- [ ] Creator includes prize cost, additional costs, ticket quantity, expected sell-through, fees and minimum target profit margin.
- [ ] All calculator figures update immediately as inputs change.
- [ ] Show break-even, suggested minimum ticket price, estimated profit at the current price and warnings when the current price is not profitable under the assumptions.
- [ ] Make assumptions and omitted costs visible; estimates are not guarantees.
- [ ] Robot team may research and propose a competition plan inside the creator, but cannot create, save, schedule or publish a real competition without the owner's explicit action.
- [ ] Draft preview and validation before publishing.
- [ ] One end-to-end competition acceptance test before adding more competitions.

### Phase 3 — Safe daily operations

- [ ] Orders and payment status reconcile with the payment provider; an order record alone is not proof of payment.
- [ ] Customer support queue and clear escalation rules.
- [ ] Refund and payout requests require review; sensitive or high-value actions require manual approval.
- [ ] Prize reserve and advertised prize commitments are visible.
- [ ] Ticket allocation and draw process are independently tested, reproducible/auditable and protected from admin/robot manipulation.
- [ ] Prize winner verification, contact and fulfilment checklist.
- [ ] Activity/audit trail for important actions.

### Phase 4 — Website and customer experience

- [ ] Owner can safely update homepage text and images from a phone.
- [ ] Public site, customer account, pet profile and competition pages tested on mobile.
- [ ] Privacy, accessibility, cookie and contact information checked against actual site behaviour.
- [ ] Paw Fund page clearly explains current capabilities and future ambitions without promising services or grants that are not yet funded.

### Phase 5 — Launch gate and controlled launch

- [ ] Legal review of the actual competition model, rules and free-entry route.
- [ ] Confirm company/operator details, payment-provider approval, privacy/data protection, consumer terms, tax/VAT and accounting arrangements with appropriate professionals.
- [ ] Security review, backups, recovery plan, monitoring and incident process.
- [ ] End-to-end private test completed with no real payments, public entries or real prizes.
- [ ] Launch checklist blocks real publishing/entry until every mandatory gate is signed off.
- [ ] Owner explicitly approves launch.
- [ ] Start with one competition and review actual results before scaling.

## Robot operating rules

- Robots can research, analyse, draft, check, summarise and recommend.
- Robots must show evidence/source, assumptions, confidence and the next action.
- Robots cannot approve their own requests.
- Robots cannot move money, make payouts/refunds, spend advertising money, publish public campaigns, alter draw outcomes, change prize commitments or deploy code without explicit owner approval and the relevant secure workflow.
- A role listed in the registry is not proof that an independent AI agent or external integration is active.
- Simulator data and actions must remain isolated from production data and actions.

## Cost and reliability rules

- Prefer event-driven work and manual refresh over frequent polling.
- Avoid repeated schema setup, duplicate reads, broad snapshots and unnecessary writes.
- Load only the data needed for the current screen.
- Keep demo/simulator work separate from production.
- Measure Cloudflare usage before recommending a paid plan. Never reset, delete or migrate live data as part of routine optimisation.

## Change control

- Work on a dedicated feature branch.
- Review diffs and run available checks before merge.
- Never merge or deploy merely because a change has been written.
- Never change live business settings, payments, customer data, prize commitments or competition status without the owner's explicit approval.
- Maintain this checklist as work progresses. Keep the next task small and state clearly what is done, tested, merged and deployed.

## Current known baseline (from the initial audit)

- Main Worker source contains a large, combined Admin HQ and multiple advanced sections.
- Current primary navigation exposes many separate sections; the owner-first target above consolidates them.
- A separate Robot HQ exists, and simulator/demo content is labelled as fictional in parts of the UI.
- The repository currently has several open pull requests. PR #43 (D1 schema setup optimisation) and PR #44 (competition price calculator) are open draft changes and are not deployed by virtue of being open.
- Older open PRs also exist and need relevance/conflict review before merging.
- The current competition creator already has a manual New Competition action on main. The calculator work is on PR #44.
- The actual deployment state, runtime test coverage, payment-provider integration, scheduled-job behaviour and launch readiness still require verification. Do not infer readiness from the presence of UI, routes or role definitions.
