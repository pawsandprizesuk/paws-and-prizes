# Admin HQ navigation audit and phone-first grouping

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## Current structure found
The existing Admin HQ is one large page in `src/index.js` with 18 main navigation links and 17 view sections. The current links are:

- Overview
- Business plan & launch HQ
- My Pawsome Pal
- Competitions
- Creative Studio (separate route)
- Competition Growth Planner
- Social media growth
- Business Intelligence Centre
- Customers & orders
- Customer payouts
- People & payroll
- Finances
- Tickets & winners
- Paw Fund
- Website editor
- Business health check
- Activity log
- Reports
- Settings

The page already has an independent navigation fallback script. It hides all `main section[id^='view-']` elements and reveals the selected section. Keep this working when simplifying the navigation.

## Proposed owner-facing groups
Keep all existing views and routes; group them under the seven owner destinations rather than deleting or rebuilding them:

| Owner destination | Existing views/routes to keep |
| --- | --- |
| Home | Overview, Business health check, Activity log |
| Competitions | Competitions, Competition Growth Planner, Tickets & winners |
| Customers | Customers & orders, Customer payouts, My Pawsome Pal |
| Money | Finances, People & payroll, relevant Reports |
| Robots | Robot HQ at `/admin/workforce`, plus future task/approval controls |
| Paw Fund | Paw Fund |
| More | Business plan & launch HQ, Social media growth, Business Intelligence Centre, Creative Studio, Website editor, remaining Reports, Settings |

The global Approvals inbox should be reachable from Home and Robots and should aggregate consequential requests from all departments. It must not be a demo-only alias for the existing demo queue.

## Important implementation constraints
1. Preserve all current section IDs, data attributes, forms, event handlers, API routes and separate Creative Studio/Robot HQ routes.
2. Do not change the public website or existing pet imagery as part of this navigation work.
3. Keep the mobile layout vertical and tap-friendly; avoid horizontal navigation that requires sideways scrolling.
4. Keep a direct route or shortcut to every existing view so no feature becomes hidden or unreachable.
5. Do not label simulated or estimated values as verified live cash, active bots or reconciled profit.
6. The current Home/Overview displays estimated ticket turnover, ledger-recorded income/expenses and a ledger profit estimate. These labels must remain explicit until full payment and finance reconciliation exists.
7. Build the new Home/approval summaries only from server-returned, permission-checked data. Never infer approvals or robot activity from front-end labels.
8. Keep practice/demo records and real business records isolated at the database and API layers.

## Safe delivery sequence
1. Build and test a grouped navigation shell while preserving the existing view IDs and fallback navigation.
2. Add a compact Home action list using real counts/statuses from existing APIs, with unknown values shown as unknown rather than zero.
3. Add a unified approvals endpoint and persistent live approval records before showing a live Approvals inbox.
4. Add real task/robot status endpoints only after task execution, permission checks, audit evidence, retries and server-enforced pause controls exist.
5. Test every existing section on a narrow phone viewport and verify the old deep links still open the correct section.

## Explicitly not done in this audit
No navigation, page layout, API, database, public-site, payment, competition or live-mode changes were made. This document records the current structure and the safe grouping plan only.
