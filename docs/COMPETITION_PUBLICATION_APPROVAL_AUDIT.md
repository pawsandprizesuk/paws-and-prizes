# Competition publication approval security audit

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## Finding
The real Admin API currently accepts competition status values `draft`, `scheduled`, `live` and `closed` through `cleanCompetition()`. The authenticated admin competition POST can create a competition with a supplied status, and PUT/PATCH can update the status directly. The server does not check for a separate, recorded owner approval before accepting `status: "live"`.

The browser's confirmation prompt and the separate demo approval queue are not server-side protection. A direct API request made with a valid admin session can bypass a front-end confirmation.

## Why this matters
A competition could be marked live without a persistent approval record bound to the exact competition version, prize, ticket price/quantity, rules and dates. This does not meet the agreed draft → owner review → approved → live process.

## Required correction
1. Add persistent live approval records, separate from all `pp_demo_*` tables.
2. Competition creation and edits that affect publication-critical fields must remain draft or return to pending review.
3. The owner reviews a snapshot containing the exact terms, price, ticket cap, prize, dates, free-entry route, financial assessment and supporting evidence.
4. Approval is bound to a version/hash of that exact snapshot. Any material edit invalidates approval.
5. Only a dedicated server-side publish action may change a competition to live, and only after checking the matching owner approval and all launch gates.
6. The ordinary competition POST/PUT/PATCH routes must reject direct transitions to `live` and direct edits to already-live critical fields.
7. Every request, decision, rejection, invalidation and publication is audited with actor, timestamp, reason and snapshot hash.
8. Demo approvals must continue to affect demo records only. No demo approval may satisfy a live publish gate.

## Additional checks needed
- Confirm whether the competition publication endpoint is protected against CSRF and whether admin session checks cover all state-changing requests.
- Add tests for direct API attempts to set status live, edit a previously approved competition, reuse stale approvals, and publish with missing legal/financial checks.
- Verify a rejected or withdrawn approval cannot be reused.
- Ensure no bot or scheduled task can publish without the same server-side owner approval.

## Explicitly not done
No competition API, database or UI was changed in this audit. No competition was published, and no live approval has been created. This is a confirmed code-path gap that must be fixed before real competitions can be launched.
