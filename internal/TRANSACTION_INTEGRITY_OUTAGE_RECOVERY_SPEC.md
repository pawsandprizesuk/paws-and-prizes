# Paws & Prizes — Transaction Integrity, Ticket Allocation & Outage Recovery

**Status:** Mandatory design and release requirements. Not yet implemented or certified.
**Scope:** Checkout, payment confirmation, ticket reservation/allocation, order history, competition capacity, refunds/voids, draw eligibility and recovery.

## 1. The core invariant

For every customer attempt, the system must be able to prove exactly one of these outcomes:
- no payment was taken and no entry was issued;
- payment was verified and the corresponding order and ticket allocation were durably recorded; or
- payment was taken but the order/entry is unresolved, in which case the affected workflow is automatically held, the customer is not charged again, and a reconciliation process resolves the case.

Never silently lose a paid order, issue duplicate entries, exceed a competition's ticket cap, or treat an uncertain payment as a completed entry.

## 2. One authoritative transaction record

- Use a server-side order/checkout state machine with explicit states such as CREATED, AWAITING_PAYMENT, PAYMENT_PENDING, PAID_UNALLOCATED, ALLOCATED, FAILED, EXPIRED, REFUND_PENDING, REFUNDED and MANUAL_REVIEW. Define allowed transitions and reject invalid transitions.
- Give every checkout attempt and provider payment intent a globally unique, immutable identifier. Enforce database uniqueness for provider event IDs, payment IDs, order IDs and ticket numbers within their competition.
- Persist the order intent and a time-limited ticket reservation before redirecting to payment. Reservation expiry and release must be deterministic and audited.
- Never rely on the customer's browser redirect or success screen as proof of payment. Only a verified server-to-server provider notification or authoritative provider lookup can confirm payment.
- Verify webhook signatures, expected account, amount, currency, order reference and event freshness. Store the raw event safely (with secrets/payment data redacted), provider event ID, verification result and processing status.
- Process webhooks idempotently: repeated delivery of the same event must have no additional effect. Handle events arriving out of order by checking the state machine and authoritative provider status.
- After verified payment, atomically record the payment confirmation, convert the reservation to allocated tickets and mark the order complete in one database transaction where supported. If the database transaction fails, retain a durable pending state and reconcile; do not report success prematurely.
- Return a clear pending confirmation to the customer while the provider result is uncertain. Do not ask the customer to pay again while the first attempt is unresolved.

## 3. Ticket reservation and allocation integrity

- Reserve ticket capacity atomically on the server before payment; concurrent checkouts must not oversell. Enforce capacity in the database with transactional updates/constraints, not only UI counters.
- Ticket numbers are generated and assigned server-side using a cryptographically secure, reviewed method appropriate to the published competition rules. The method must prevent duplicates and preserve an auditable allocation record.
- A reservation is not an entry. Only the documented verified-payment and allocation workflow can create a valid paid entry, subject to the approved free-entry route and competition rules.
- Every allocated ticket maps to exactly one order/member/competition and has a unique allocation record. Every completed paid order maps to its exact allocation set; counts and amounts must reconcile.
- Never silently reuse a ticket number from an uncertain or disputed transaction. Release capacity only after a definitive failed/expired/refunded policy outcome and audit record.
- Closing a competition or starting a draw requires a pre-flight integrity check: paid orders, provider payments, reservations, ticket allocations, capacity, refunds/voids and eligibility must reconcile exactly. Any mismatch blocks closure/draw and alerts the owner.

## 4. Safe failure and outage behaviour

- If the payment provider is unavailable, checkout must fail closed or remain clearly pending; it must not issue tickets based on an unverified result.
- If the database or allocation service is unavailable, stop new checkout/entry attempts for affected competitions. Do not accept payment when the system cannot safely persist the order and reservation.
- If a payment succeeds but the site, Worker, queue or database fails before allocation completes, keep the provider payment reference and durable pending order/reservation; automatically reconcile after recovery.
- If the system cannot prove whether payment succeeded, do not retry a charge or allocate a second set of tickets. Mark the order for reconciliation/manual review and give the customer a safe status message.
- Use a circuit breaker: repeated database errors, webhook backlog, allocation failures, reconciliation mismatch or stale health checks automatically pause affected competitions and disable new checkouts.
- The pause must be enforced server-side at the checkout API, not merely by hiding the Buy button. It must be possible to pause all competitions globally and one competition individually.
- Keep customer account access and read-only order history available where safe, even when purchasing is paused. Display a clear service notice rather than a broken or misleading checkout.
- Recovery must process pending events in a controlled, idempotent manner, reconcile before reopening, and never invent missing ticket allocations.

## 5. Reconciliation and customer protection

- Run frequent automated reconciliation between provider payment records, webhook inbox, internal order ledger, reservations, ticket allocations, refunds and competition totals.
- Provide an owner-visible exception queue with order ID, provider reference, amount, state, timestamps, discrepancy reason and recommended safe action. Mask personal/payment data.
- Alert on unmatched provider charges, internal paid orders with no provider confirmation, duplicate events, duplicate allocations, expired reservations with payment, unexpected amount/currency, over-capacity risk and webhook processing delay.
- Do not automatically issue refunds or alter balances to make totals appear correct. Refunds and manual adjustments require authorised human action, independent verification and audit evidence.
- Give customers a clear pending/under-review message and a support route. Do not promise an entry or refund until verified.
- Preserve all relevant records and event timestamps for investigation and dispute handling.

## 6. Resilient background processing

- Use a durable queue or database-backed outbox/inbox pattern for payment events and ticket allocation jobs; do not rely on in-memory tasks or a browser session.
- Commit business state and an outbox event together where possible, then deliver asynchronously with idempotent consumers.
- Use bounded retries with exponential backoff and jitter, dead-letter/failed-event storage, alerting and owner-visible replay tools. Never retry forever.
- Use idempotency keys on payment-provider requests and internal commands to prevent duplicate charges/orders.
- Track queue age, attempts, dead-letter count, last successful processing time and end-to-end completion latency.
- Scheduled jobs must use leases/locks or equivalent concurrency control so overlapping runs cannot process the same order or draw twice.

## 7. Audit, monitoring and reporting

- Maintain append-only records for checkout creation, reservation, payment intent, webhook receipt/verification, state transitions, allocation, release, refund, reconciliation and manual intervention.
- Record actor (customer/system/robot/admin), correlation ID, timestamp, previous/new state, reason and source evidence. Protect audit records from ordinary admin and robot modification.
- Provide an end-to-end trace from a customer order to provider payment, ledger entry, reservation, exact ticket numbers and competition.
- Dashboard totals must be calculated from authoritative records and show when data was last reconciled. Never show stale totals as current.
- Provide operational alerts for checkout error rate, payment-provider health, Worker/API errors, database latency/failures, queue backlog, webhook age, allocation failures, duplicate detection and reconciliation differences.

## 8. Required automated and independent tests

Tests must include:
1. Customer closes browser after payment; webhook still completes the order.
2. Provider sends the same webhook repeatedly; exactly one payment and one allocation are recorded.
3. Webhooks arrive out of order; invalid state transitions are rejected.
4. Provider reports success while the database is temporarily unavailable; order remains pending and reconciles after recovery.
5. Database fails before checkout; no payment is initiated.
6. Provider times out with an unknown payment result; no duplicate charge or ticket allocation occurs.
7. Two customers attempt to buy the final available tickets simultaneously; capacity is never exceeded.
8. Queue worker crashes during allocation; safe retry completes once only.
9. Competition pause activates during checkout; server-side controls prevent unsafe new purchases.
10. Payment amount, currency, account or order reference does not match; transaction is quarantined.
11. Refund/void events arrive after allocation; the defined policy prevents invalid draw eligibility and records the full history.
12. Competition close/draw pre-flight detects any mismatch and blocks progression.
13. Restore from backup and replay pending events without duplicates or lost records.
14. Load, latency and provider/database outage tests meet documented capacity and recovery objectives.

No real-money launch until all critical transaction-integrity tests pass, independent review is complete, and the owner receives evidence of the results.
