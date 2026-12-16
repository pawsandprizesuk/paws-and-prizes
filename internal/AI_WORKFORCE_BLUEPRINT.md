# Paws & Prizes AI Workforce — Foundation Blueprint

**Status:** Design and implementation plan. Not deployed; no agents are active yet.
**Branch:** `feature/ai-workforce-foundation`

## Product goal

Extend the existing private Paws & Prizes admin dashboard into a mobile-first AI workforce control centre. The owner remains the accountable decision-maker. Specialist AI agents perform bounded research, drafting, analysis and approved routine operations, with a Chief Executive coordinator supervising task flow and reporting.

This is an extension of the existing website/admin system, not a separate public website.

## Workforce structure

1. **Chief Executive / Orchestrator** — receives owner requests, breaks work into tasks, assigns specialist agents, checks outputs, tracks approvals and produces one consolidated owner report.
2. **Competition Operations** — researches prize ideas, prepares competition briefs, checks ticket/prize-cost assumptions and drafts listings.
3. **Finance & Reconciliation** — reads verified transaction records, prepares reconciliations and forecasts, flags anomalies; never moves funds or changes balances.
4. **Marketing & Campaigns** — plans campaigns, drafts copy and creative briefs, tracks campaign performance.
5. **Social Media** — prepares platform-specific calendars, captions, images/video briefs and performance reports; publishing only through approved official integrations and owner-configured permissions.
6. **Customer Support** — drafts responses from approved policies and account/order data; escalates complaints, safeguarding concerns, disputes and unusual cases.
7. **Website Operations** — monitors health checks, error rates, checkout and registration journeys; creates incident reports and proposed fixes.
8. **Security & Reliability** — reviews logs and dependency/security alerts, proposes remediation and escalates suspected incidents.
9. **Growth & Competitor Research** — analyses site analytics and public competitor information, clearly labelling estimates and sources.
10. **Compliance & Safer Participation** — checks drafts against the approved policy register and product controls; flags gaps for qualified human review and never certifies legal compliance.
11. **Paw Fund & Partnerships** — tracks approved allocations, drafts impact updates and researches potential animal-welfare partners.
12. **Customer Retention** — drafts newsletters and retention campaigns subject to marketing consent and suppression rules.

## Permission levels

- **Green — autonomous, reversible, low-risk:** internal research, summaries, drafts, routine monitoring, scheduled internal reports and task assignment within approved limits.
- **Amber — owner approval required:** publishing public content, sending bulk/customer-facing messages, launching or changing competitions, changing prices or promotional terms, deploying code, changing customer account/order states, and any action with material financial or reputational impact.
- **Red — human-only / dual-control where appropriate:** moving money, changing wallet balances, paying prizes or withdrawals, changing payment/bank details, overriding draw outcomes, deleting audit records, disabling safety controls, legal sign-off and final regulatory decisions.

No agent may grant itself permissions, bypass approval, fabricate metrics, alter source financial records, or treat generated content as verified fact.

## Core technical design

- Reuse the existing Cloudflare Worker, D1 database and authenticated private admin area.
- Add an agent registry with stable IDs, role descriptions, model/provider configuration, allowed tools, permission tier, enabled/paused state and versioned instructions.
- Add a task queue with task status, assigned agent, input references, output, timestamps, retry limits and escalation reason.
- Add an audit event log for agent actions, approvals, failures and configuration changes. Corrections are appended, not silently overwritten.
- Add an approval inbox with action summary, evidence/source links, risk tier, proposed changes and explicit approve/reject controls.
- Add scheduled jobs and event triggers only after idempotency, rate limits, retry handling and alerting are implemented.
- Keep provider API keys and social platform credentials in encrypted secrets/configuration, never in browser code or ordinary D1 text fields.
- Minimise personal data in agent prompts; enforce role-based access and redact payment credentials and sensitive customer data.

## Social media integration plan

Start in **draft-only mode**. Build a content calendar, platform-specific drafts, asset library, approval queue and performance dashboard. Connect official platform APIs only after the owner authorises each account and required app permissions are approved. Respect each platform's publishing limits, disclosure rules, media rights and messaging policies. Do not automate fake engagement, unsolicited spam, deceptive testimonials or mass unsolicited DMs.

## Delivery phases

### Phase 1 — Workforce control centre (first build)
- Mobile-first admin navigation entry: **AI Workforce**.
- Overview cards for agents, queued tasks, approvals, recent activity and incidents.
- Agent directory with role, status, permission tier and last activity.
- Task inbox and task detail view.
- Approval inbox with explicit action preview and audit trail.
- Initially use safe demo/sample tasks clearly labelled as demo; do not imply agents are active or connected.

### Phase 2 — Orchestrator and first useful agents
- Chief Executive task planner and reporting.
- Growth/research agent (public information and verified first-party analytics only).
- Competition preparation agent (drafts only).
- Finance reporting agent (read-only verified records).

### Phase 3 — Social media studio
- Content calendar and platform-specific draft generation.
- Asset approval and publishing queue.
- Official account connections and publish approval gates.
- Metrics imported from authorised platform APIs.

### Phase 4 — Customer and operations agents
- Customer-support response drafts and escalation.
- Website monitoring and incident reporting.
- Retention and Paw Fund reporting.

### Phase 5 — Controlled automation
- Enable only individually tested, reversible green-tier actions.
- Monitor quality, cost, latency, error rates and human override rate.
- Keep amber and red actions gated.

## Acceptance criteria for Phase 1

- Works on a phone and fits the existing admin visual language.
- Only authenticated admins can access it.
- Clearly distinguishes demo data from real activity.
- Agent status controls pause/resume the agent; they do not falsely claim work is running.
- Tasks and approvals persist in D1 and survive reloads.
- Every action is attributable and recorded.
- Approval details show exactly what would happen before an owner approves.
- No public competition, payment, wallet, prize, customer or social account action can occur from the initial foundation.
- No deployment to production until tests pass and the owner has reviewed the change.

## Operational truthfulness

An agent is not "working" merely because a card says so. Status must come from actual task execution and health checks. Forecasts must identify assumptions and uncertainty. Social reach, followers, sales and profit must come from connected source data, not generated estimates presented as facts.


## Mandatory security and live-money standard

The detailed requirements are maintained in [SECURITY_RELIABILITY_LIVE_MONEY_STANDARD.md](./SECURITY_RELIABILITY_LIVE_MONEY_STANDARD.md). This standard is a release blocker, not an optional future enhancement.

- Build the same versioned robot/workflow definitions for demo and live, but isolate their databases, credentials, queues, storage, integrations and permissions. Demo records must never be converted into live records.
- Live activation is a staged, owner-approved process, not an unrestricted toggle. Server-side environment checks and deny-by-default capability policies enforce the boundary.
- No robot has authority to move money, change balances or bank details, approve payouts/refunds/withdrawals, alter draw outcomes, delete audit evidence or disable safety controls.
- Financial arithmetic, payment verification, ledger entries, reserves and reconciliation use deterministic tested code and authoritative provider records, not AI estimates.
- Use least-privilege access, strong admin authentication/MFA, secure sessions, protected secrets, input validation, rate limits, dependency scanning, monitoring, backups and tested recovery.
- Treat external content and customer input as untrusted; defend against prompt injection and data exfiltration. AI agents cannot modify their own policies or approve their own high-risk actions.
- Emergency stop, credential revocation, circuit breakers, immutable/append-only audit events, safe retries and incident procedures are required before live use.
- Independent penetration testing, legal and payment readiness, recovery rehearsals and documented owner sign-off are mandatory before accepting real money.
- Never label the system 100% secure or guarantee zero errors. Show evidence-based security and readiness statuses, and fail safely when integrity is uncertain.

The existing demo foundation does not yet meet or prove this standard. No live-money capability is authorised until each launch gate has evidence and has been independently reviewed.
