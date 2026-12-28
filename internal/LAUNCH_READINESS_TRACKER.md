# Paws & Prizes — Launch Readiness Tracker

**Last updated:** 28 December 2026  
**Development branch:** `fix/simulator-sales-reconciliation`  
**Public launch:** Locked. No deployment or merge authorised.

This tracker distinguishes code present in development from features that have been tested against real Cloudflare D1, approved by an external professional, or enabled for customers. A code check is not a live integration test or legal approval.

## Current progress

| Area | Development status | Still required |
|---|---|---|
| Competition creator | Structured prize, price, quantity, dates, age, territory, free-entry, draw-method and per-person limit fields | Browser testing against deployed preview and full edge-case review |
| Legal-pack preparation | Server-side generator creates 11 sections and reports missing information | Qualified legal review of the actual business model and exact templates |
| Owner compliance settings | Operator identity, policy text and legal/provider approval evidence fields | Real company details and genuine written approval references |
| Publication gate | Server checks global and competition-level blockers before public launch | Full legal, provider, finance and operational sign-off |
| Published terms | Versioned snapshot stored at publication; public feed reads frozen snapshot | Verify snapshot behaviour in live D1 and add formal material-change workflow |
| Public competition display | Displays saved terms and a prominent free-entry section when live data is available | Checkout, customer account and ticket status display |
| Postal entry intake | Admin queue records submissions, checks age/closing/entry limits, and allocates random numbers on approval | Live postal processing test, secure postal handling procedure and privacy retention review |
| Shared entry register | Paid and free entries use the same `competition_entries` table | Provider-confirmed paid checkout and end-to-end reconciliation |
| Per-person limits | Database trigger applies one limit across paid and postal entries by email | Identity/duplicate-account controls and review of lawful limit design |
| Draw safety | Draw lock blocks new entries; draw record and winner rows are batched atomically; SHA-256 snapshot stored | Independent draw-process review and real D1 concurrency testing |
| Private family checkout | Separate test-member accounts, fictional wallet, practice purchases and history | Full browser and deployed D1 test |
| Live customer accounts | Registration, verification, sign-in, password reset and profile APIs/pages implemented behind owner-controlled gates | Configure and verify email delivery; complete browser/D1/provider end-to-end and security tests; keep registration disabled until policies are approved |
| Customer privacy requests | Signed-in customer request form, owner-only queue, separate customer-visible responses/private notes and limited identity export | Full DSAR data scope, identity-check procedure, documented response deadlines, correction/erasure/restriction/portability handling and privacy review |\n| Customer order history | Customer-scoped read-only endpoint and account view; nullable customer foreign key added to existing orders | Live checkout must create customer-linked orders; actual ticket numbers need a secure order/entry relationship; never infer ownership from email |\n| Payment safety foundation | Provider-neutral payment state machine, integer-pence fields, payment-attempt ledger and unique webhook-event ledger added | Server-created multi-item orders, reservations, approved-provider checkout, signed webhook adapter, atomic ticket allocation, refunds and disputes |
| Email delivery | Resend adapter and verification/reset templates implemented in development | Configure restricted API key, verify sending domain, test delivery/bounce/retry/outage behaviour and add durable outbox with retry/backoff |
| Bookkeeping / tax | Existing finance and forecast foundations | Accountant review, real bank/payment reconciliation, tax/VAT treatment and filing calendar |
| Security / operations | Existing admin authentication and launch lock | Independent security review, backup restore, incident response and production monitoring |
| Marketing automation | Existing content and robot foundations | Permission-safe publishing, consent/unsubscribe controls and platform-policy review |

## Important technical controls now in development

- The public site remains locked by `PLATFORM_LAUNCH_READY = false`.
- Private practice checkout remains isolated from live orders and entries.
- Postal entry intake is disabled outside approved public live mode, so real postal details cannot be mixed into demo records.
- Competition legal text is frozen into a versioned snapshot when public launch is approved.
- Published competition terms cannot be silently edited or deleted while the public site is live.
- Paid and postal entries share a single eligible draw pool.
- Ticket allocation is unique and random; a database-level draw lock prevents new entries after draw preparation begins.
- Draw and winner records are written in one database batch.
- No payment-provider-specific code is enabled until the exact provider has approved the business and supplied its technical requirements.

## Next delivery order

1. Finish and validate postal-entry processing, including real D1 integration tests and audit display.
2. Complete live customer authentication and account testing against Cloudflare D1, including real verification/reset email delivery and account-security edge cases.
3. Build the live multi-competition order-item model, secure customer/order/entry relationships, stock reservation and ticket-allocation transaction. Keep checkout disabled while this is being tested.
4. Obtain written approval from a suitable payment provider for the exact prize-competition model; only then implement its hosted checkout and exact signed-webhook adapter.
5. Complete payment retries, refunds, chargebacks, customer notifications and full order-to-entry-to-provider-to-bank reconciliation.
6. Complete customer privacy procedures and full linked-data export/erasure controls, plus draw audit, winner verification and prize-payment controls.
7. Complete full browser, concurrency, security, backup/restore and operational testing.
8. Obtain legal/accountant/provider sign-off and explicit owner approval before any merge or deployment.

## Release rule

Do not merge, deploy, accept real customer registrations, accept paid entries or process real money until the outstanding legal, provider, finance, security and end-to-end testing requirements are satisfied and the owner explicitly authorises launch.
