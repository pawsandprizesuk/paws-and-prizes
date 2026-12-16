# Paws & Prizes — Security, Reliability & Live Money Safety Standard

**Status:** Mandatory design and release requirements. Not a security certification.
**Applies to:** Public website, admin dashboard, AI workforce, demo environment, live environment, payment and banking integrations, customer data, competition and draw workflows.

## 1. Security promise and limits

The objective is to reduce the likelihood and impact of compromise, prevent unsafe actions, detect incidents quickly, and recover safely. Absolute security, zero defects and uninterrupted availability cannot be guaranteed. Paws & Prizes must never claim otherwise.

No live-money launch is permitted merely because the site appears to work. Launch requires documented testing, independent security review, operational rehearsal, legal/payment-provider readiness and explicit owner sign-off. Any unresolved critical or high-severity security issue blocks launch.

## 2. Environment separation — no demo-to-live conversion

- Demo and live are separate environments with separate databases, credentials, secrets, queues, storage, payment accounts, webhooks, logs and access policies wherever the platform permits.
- The same versioned business workflows and robot definitions may operate in both environments through environment-specific adapters. Demo data is never promoted or converted into live customer, order, wallet, ticket, finance or draw records.
- Environment identity is enforced server-side for every request and background job. A browser toggle or hidden UI control is never a security boundary.
- Live credentials are unavailable to demo workers and demo code paths. Demo credentials cannot authenticate to live services.
- Live mode is deny-by-default. No robot can gain live capabilities because a setting, prompt or UI label changed.
- The owner-facing launch control starts a staged, gated activation workflow; it is not a master switch granting every robot unrestricted access.

## 3. Identity, admin and access control

- Require strong, unique admin authentication; support passkeys or MFA and secure recovery. Do not rely on a shared or easily guessed password.
- Apply least privilege and role-based access. Separate owner, administrator, support, finance-review and developer capabilities.
- Protect sessions with secure, HttpOnly, SameSite cookies, short appropriate lifetimes, rotation and server-side revocation. Re-authenticate for high-risk approvals and sensitive settings.
- Rate-limit login, password recovery, invite, API and other abuse-prone endpoints; add progressive delays and alerting. Avoid account-enumeration leaks.
- Restrict admin routes and APIs server-side. Hiding a button or page is not access control.
- Review admin accounts and permissions regularly; remove access promptly when no longer needed.
- Use separate development, staging and production identities. No developer or robot should receive broader access than required.

## 4. Application and infrastructure protections

- Validate and authorise every request on the server; use parameterised database queries and strict input validation.
- Protect against common web risks including injection, cross-site scripting, cross-site request forgery, broken access control, insecure direct object references, server-side request forgery, unsafe file uploads and dependency compromise.
- Apply a restrictive Content Security Policy and appropriate security headers; use HTTPS throughout.
- Keep dependencies, runtime and platform configuration patched. Pin and review dependencies; scan for known vulnerabilities and exposed secrets.
- Store secrets only in the platform's secret manager; never commit them, expose them to browser code, log them or place raw credentials in prompts or ordinary database fields. Rotate compromised or aged credentials.
- Apply WAF/bot protection, rate limits and abuse monitoring appropriate to the platform. Protect public endpoints without blocking legitimate customers.
- Limit upload types, sizes and processing; scan or safely transform user uploads before serving them.
- Use separate service identities and narrowly scoped tokens for each integration.

## 5. Customer money, payments and financial records

- Robots never receive bank login credentials, card numbers, CVV values or unrestricted payment-provider credentials.
- Use a reputable payment provider's hosted/tokenised payment flow. Keep payment card data out of Paws & Prizes systems wherever possible.
- Payment webhooks must be signature-verified, replay-resistant, idempotent and reconciled against provider records. A browser success page alone is not proof of payment.
- Keep an append-only financial ledger. Do not silently edit or delete entries; corrections are new linked entries with actor, reason and timestamp.
- Use deterministic, tested code for money arithmetic, reserves, fees, VAT calculations and reconciliation. Store currency as integer minor units (for example pence), never floating-point amounts.
- Separate customer wallet/accounting concepts from real cash held, prize reserves, operating funds and amounts available for withdrawal. Do not promise funds that are not verified and available.
- Enforce server-side transaction limits, daily caps, velocity checks, reserve checks and reconciliation thresholds. A breached limit or unexplained mismatch pauses the affected workflow and raises an incident.
- No robot can initiate or approve bank transfers, customer withdrawals, prize payouts, refunds, bank-detail changes or wallet-balance adjustments. These remain human-controlled, with independent verification and dual approval for high-risk cases where practical.
- Never let a robot choose, alter, predict or override a real draw result. Draw logic, randomness, eligibility, evidence and publication require separately reviewed controls and human oversight.

## 6. Robot and AI safety

- Each robot has a versioned identity, explicit allowlisted tools, data scope, permission tier, spending/action limits and owner-visible status.
- Default deny: a robot can only do what its server-side policy explicitly permits. Prompt text is not an authority source.
- Treat customer messages, uploaded files, web pages, emails and tool results as untrusted input. They must never be allowed to override system policy or reveal secrets (prompt injection/data exfiltration defence).
- Keep finance, security, compliance and approval checks independent of the robot proposing an action. The proposer cannot approve its own high-risk action.
- Robots cannot change their own permissions, install tools, modify safety rules, disable logging, delete evidence or grant access to another robot.
- High-impact actions require a human-readable preview of exact target, data changes, cost, customer impact and rollback path before approval. Approval is bound to that exact action; any material change invalidates it.
- Use bounded task queues, timeouts, retry limits, idempotency keys and circuit breakers. Repeated failures stop the task and escalate rather than looping.
- AI-generated claims are untrusted until checked against authoritative records. Robots must distinguish facts, estimates and recommendations.

## 7. Reliability, resilience and recovery

- Use automated tests at unit, integration, API, end-to-end, permission-boundary and environment-isolation levels.
- Test normal use and failure cases: provider outage, database unavailable, delayed/duplicate webhooks, queue backlog, partial writes, expired credentials, failed deployments and interrupted scheduled jobs.
- Use safe database migrations, backups, restore drills, documented rollback and versioned releases. A backup is not proven until restoration has been tested.
- Monitor uptime, latency, error rates, failed logins, unusual admin actions, payment/webhook discrepancies, queue health, robot failures and database capacity.
- Use health checks and alerts with an on-call/owner escalation route. Show last successful run and stale-data warnings; never display stale status as healthy.
- Make critical customer journeys fail safely. If payment status, ticket allocation, eligibility or draw integrity is uncertain, pause the affected process and do not take further entries or announce results until reconciled.
- Deploy through reviewed staging and controlled production releases, with smoke tests and a tested rollback. Avoid risky changes during active competitions or critical draw/payment windows.

## 8. Incident response and emergency stop

- Provide a prominent owner-controlled emergency stop that blocks robot-originated writes and new automated actions. It must not destroy data or disable evidence collection.
- Provide a separate ability to revoke integration tokens and disable affected endpoints.
- Define incident severity, alerting, containment, evidence preservation, customer communication, provider escalation and recovery responsibilities before launch.
- On suspected admin compromise, revoke sessions, rotate credentials, disable affected access and investigate audit records before restoring service.
- On financial discrepancy, suspected draw tampering, customer-data exposure or payment compromise, freeze the affected workflow and obtain appropriate professional/provider support.
- Keep an immutable/append-only audit trail of logins, approvals, policy changes, deployments, financial events, robot tool calls and security incidents; restrict access to logs and protect them from tampering.

## 9. Independent assurance and launch gates

Before accepting real entries or real money, require evidence of all of the following:

1. UK company, banking, payment-provider and insurance arrangements are in place as appropriate.
2. Qualified legal review of the actual competition model, free-entry route, terms, advertising, age controls, privacy and consumer obligations is complete.
3. Data protection/security responsibilities, retention, access requests and breach response are documented.
4. Independent security review / penetration test of the production-like system is completed; all critical and high findings are fixed and retested.
5. Automated tests cover authentication, authorisation, environment isolation, payment integrity, ledger, ticket allocation, draw controls, backups and recovery.
6. Payment-provider sandbox and webhook tests pass, including duplicate, delayed, forged and replayed events.
7. Load, rate-limit, abuse and failure-recovery tests pass for expected launch volumes with headroom.
8. Backup restoration, rollback, emergency stop and credential revocation have been rehearsed successfully.
9. Every robot's permissions and allowed tools have been reviewed; no robot has money-moving or draw-override powers.
10. Read-only live monitoring has run successfully before any limited live automation is considered.
11. The owner receives a plain-English readiness report listing evidence, outstanding risks, owners and expiry/retest dates, and explicitly authorises the release.

A missing item, critical/high vulnerability, unexplained financial mismatch, failed recovery drill or unverified integration blocks launch.

## 10. Staged live activation

1. **Demo rehearsal:** fictional data only; no real services.
2. **Staging:** production-like configuration with provider sandboxes and test accounts.
3. **Independent assurance:** security, legal, financial, operational and recovery reviews.
4. **Read-only live:** approved live data sources only; no writes, customer contact or financial actions.
5. **Limited pilot:** explicitly approved, narrowly scoped functions with low limits and human review.
6. **Gradual expansion:** enable individual reversible capabilities only after evidence supports them.
7. **Ongoing review:** continuous monitoring, periodic access reviews, vulnerability testing, restore drills and re-approval after material changes.

The owner may stop or roll back a stage at any time. Live permissions are never automatically expanded.

## 11. Required dashboard visibility

The owner dashboard must show:
- Environment: DEMO / STAGING / LIVE, unmistakably.
- Security posture: last checks, open findings and review dates.
- Admin sessions and recent privileged actions.
- Robot permissions, allowed tools, last successful task, failures and paused status.
- Payment/webhook reconciliation and unresolved discrepancies.
- Backup age and last successful restore test.
- Uptime, errors, queue health and incident alerts.
- Launch gate checklist with evidence links and named human sign-offs.
- Emergency stop state and credential-revocation controls.

Never display a green "secure" or "100% safe" badge. Use evidence-based statuses such as Passed, Failed, Not tested, Expired or Needs review.

## 12. Release rule

This standard is a build and test requirement, not proof that the current application already meets it. The existing demo foundation is not security-certified, penetration-tested or approved for live money. No live launch, merge or production deployment is authorised by this document. Each release requires its own review and explicit owner approval.


## Transaction integrity companion specification

The detailed checkout, payment confirmation, ticket reservation/allocation, reconciliation, outage and recovery requirements are defined in [TRANSACTION_INTEGRITY_OUTAGE_RECOVERY_SPEC.md](./TRANSACTION_INTEGRITY_OUTAGE_RECOVERY_SPEC.md). Both documents are mandatory. Passing security checks does not compensate for failed transaction-integrity checks, and vice versa.
