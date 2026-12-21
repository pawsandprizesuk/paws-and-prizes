# Customer journey and payment readiness audit

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## What is present
- Private test registration at `POST /api/test/register`, protected by the `PP_TEST_INVITE_CODE` Worker secret and an 18+ confirmation.
- Private test login/logout/session and pet profile endpoints.
- Admin-only manual customer order records in `customer_orders`.
- Admin-only manual ticket-entry recording in `competition_entries`.
- Ticket numbers are unique per competition; duplicate numbers are rejected.
- Ticket-entry records can be voided/refunded before a draw; entries are locked after a draw.
- Draw records have a unique competition constraint and store an entry count, snapshot hash, results and random method.
- The public competition listing is only returned when the site mode is live and the competition status is live.

## Critical gaps before real customer trading
1. The inspected public customer API has private test registration, but no verified general live customer registration/account journey was found in the inspected routes.
2. No payment-provider checkout session creation, signed payment webhook, provider-side payment verification or settlement reconciliation route was found in the inspected Worker routes.
3. Admin order records are manually entered. Their status values are `awaiting_payment`, `manual_check`, `cancelled` and `refunded_manual`; this is record-keeping, not payment processing.
4. Admin ticket entry recording accepts a payment reference typed into the admin form. It does not independently verify that reference with a payment provider.
5. The manual ticket-entry endpoint inserts entries and updates the competition's sold-ticket count, but does not prove that money has cleared or that the order was paid.
6. The draw endpoint selects from eligible entries. Until verified payment/free-entry eligibility and automated allocation exist, it must not be used for real customer competitions.
7. Customer payouts are manual records. A status marked `paid` is not evidence of an actual bank transfer or settlement.
8. The private test accounts and pet profiles are correctly separate from the real customer-order/ticket tables in the inspected routes. Keep that boundary intact.

## Safe target customer journey
1. Customer registers and verifies their email; age assurance and customer-protection checks are completed before paid entry.
2. Customer chooses a competition and sees clear terms, ticket cap, price and free-entry instructions.
3. Server creates an order with a unique idempotency key and a pending payment state.
4. An approved payment provider handles checkout. The Worker never trusts a browser success redirect as proof of payment.
5. A verified, signed provider webhook confirms the exact amount, currency, order and final payment state.
6. A deterministic server-side transaction allocates tickets exactly once, within the competition cap. Duplicate webhook delivery cannot create duplicate orders or entries.
7. Free-entry submissions use a separate audited route with equivalent eligibility and ticket-allocation fairness; they are not silently excluded from the draw.
8. Refunds, chargebacks, cancellations and failed/late payments update order and entry eligibility safely and are reconciled.
9. Draw eligibility is generated from the authoritative order/payment/free-entry records, not admin-entered payment references.
10. Customer confirmation, ticket receipt, draw and winner notifications are sent only through verified, approved communication services.

## Required engineering safeguards
- Provider signature verification and strict amount/currency/order matching.
- Idempotency for checkout creation, webhook processing, refunds and ticket allocation.
- Atomic database operations for payment state and entry allocation, with unique constraints.
- Competition-cap enforcement inside the server transaction, not only in the browser.
- Explicit order/payment state machine and handling for pending, succeeded, failed, cancelled, refunded, disputed and chargeback states.
- Audit evidence for payment events and all entry changes.
- Reconciliation between provider settlements, internal orders, refunds, fees and bank receipts.
- Free-entry process tested for equivalent treatment and included in the draw snapshot.
- Customer account security, email verification, password reset, privacy/data-rights processes and safer-participation controls.
- No real provider integration, live payments, real entries or deployment until the owner approves the provider choice and the full journey passes tests.

## Explicitly not done in this audit
No payment provider was selected or connected. No customer-facing checkout, webhook, live account, ticket allocation or payout code was added. No live payments or deployments were performed.
