# Paws & Prizes — Payment Provider Adapter Contract

**Status:** Provider-neutral contract only. No payment provider is connected and no real payments can be accepted.

## Non-negotiable rules

1. A browser redirect, success page, client-side callback or customer screenshot is never proof of payment.
2. Only a provider-specific server-side adapter may mark an event as verified.
3. The adapter must validate the provider's documented signature scheme over the exact raw request body, including timestamp/replay requirements where supported.
4. The adapter must reject invalid signatures, stale/replayed requests, malformed payloads, unsupported currencies and amount mismatches.
5. Provider event IDs must be stored with a unique (provider,event_id) constraint before processing to make retries idempotent.
6. Payment success must not create tickets until the verified amount exactly matches the server-created order amount in integer pence.
7. Ticket allocation, order payment state, payment attempt state and webhook event processing must be committed atomically.
8. Duplicate events must return a safe idempotent response and must never allocate extra tickets.
9. Refunds, chargebacks and disputes must update the order and finance ledger without deleting the original audit trail.
10. No provider credentials or webhook secrets may be stored in source code or exposed to the browser.

## Normalized adapter output

A provider adapter must verify its own payload, then map it to this internal event shape:

- verified: true — set only after provider signature verification succeeds.
- provider — exact provider identifier.
- event_id — provider's unique event ID.
- event_type — one of payment_pending, payment_succeeded, payment_failed, payment_cancelled, refund_succeeded, dispute_opened, dispute_won, dispute_lost.
- order_reference — server-generated Paws & Prizes order reference.
- payment_reference — provider payment/transaction reference.
- amount_pence — integer amount in pence.
- currency — GBP.
- provider_created_at — provider event timestamp, if supplied.

The internal payment state machine rejects unverified events, invalid amounts, unsupported currency and illegal state transitions.

## Required provider-specific work

After the provider has explicitly approved the exact Paws & Prizes model in writing:

- implement its checkout/session creation API;
- implement its documented signature verification and webhook parsing;
- store provider customer/session/payment references;
- handle payment success, failure, cancellation, refund, dispute and duplicate events;
- allocate random unique ticket numbers only after verified payment;
- reconcile provider settlement reports to the business bank account;
- test the provider's sandbox and then a controlled low-value live transaction.

Do not invent a signature format or assume two providers use the same webhook rules. Do not enable the webhook endpoint until the exact provider adapter and secrets are configured and independently tested.
