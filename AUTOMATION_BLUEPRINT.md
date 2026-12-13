# Paws & Prizes — Automation Blueprint

This document defines the operating model for a one-person business. It is a build specification, not a statement that integrations are already live.

## Operating principle

A customer or provider event should update one authoritative record. Every dependent figure, status, notification, and report should be derived from that record automatically. Do not ask the owner to re-enter the same information in multiple admin sections.

The owner should handle exceptions and business decisions, not routine data entry.

## Event-driven workflows

| Trigger | System actions | Owner involvement |
|---|---|---|
| Customer registers | Create account, verify email, save consent/eligibility records, initialise pet companion, send welcome message | Only account/security exceptions |
| Customer completes hosted checkout | Verify signed provider webhook, reject duplicate events, record payment, allocate available tickets atomically, update order and competition totals, create finance ledger entry, send receipt | Only failed, disputed, suspicious, or unmatched payments |
| Payment fails or expires | Mark order unpaid/expired, release any temporary reservation, notify customer | None unless repeated/fraud concern |
| Refund or chargeback event | Record provider event, mark affected order/entries correctly, update net sales and reconciliation, notify owner | Review disputes and any manual refund decision |
| Competition reaches a configured threshold/date | Recalculate progress and remaining tickets; send scheduled customer reminders only where permitted | Owner approves launch rules and any extension/cancellation |
| Competition closes | Stop new entries, freeze eligible-entry snapshot, reconcile paid/free entries and refunds, prepare draw | Owner authorises draw unless a separately approved process permits automatic draw |
| Draw completes | Store immutable draw evidence, create winner record, notify winner and owner, publish approved result | Owner verifies winner and approves fulfilment |
| Prize marked dispatched/delivered | Send customer updates and retain tracking evidence | Owner handles fulfilment and delivery problems |
| Paw Fund eligible profit is finalised | Calculate proposed allocation from reconciled net figures and show supporting transactions | Owner approves transfer; system never pretends a ledger allocation is a bank transfer |
| Daily/weekly schedule | Reconcile provider events, flag anomalies, send one concise digest, back up records, report upcoming closures and unresolved cases | Owner reviews exceptions digest |

## One source of truth

- **Sales:** provider-confirmed successful payments, net of recorded refunds and chargebacks. A browser success page is never proof of payment.
- **Orders:** one order record linked to the provider payment and customer.
- **Tickets:** unique ticket/entry records created only after verified payment or accepted free entry. Allocation must be atomic and idempotent. The development branch now calculates competition ticket totals from eligible ticket-register rows instead of allowing the competition form to type a sold figure. At this stage, admin-recorded ticket entries are still manual; automatic paid-sale ingestion remains dependent on the approved payment webhook.
- **Competition progress:** calculated from eligible entries, not manually typed sales totals.
- **Turnover and finance:** derived from the sales/refund ledger and reconciled against provider settlement reports. Estimated turnover must be labelled separately from cash received and profit.
- **Pots and Paw Fund:** calculated allocations are internal records until a real bank transfer is evidenced.
- **Customer messages:** generated from the same event records, with delivery status and retry handling.

## Admin dashboard: what should be automatic

- Live sales, paid orders, refunds, chargebacks, tickets allocated, tickets remaining, conversion, and competition progress.
- Revenue by competition and period, fees, net receipts, prize costs, operating costs, reserves, and estimated profit — each clearly distinguished.
- Paw Fund allocation estimate and amount actually transferred.
- Customer account, entry, payment, winner, and fulfilment timelines.
- Alerts only for exceptions: failed webhook, unmatched settlement, duplicate/over-capacity allocation, unusual activity, complaint, chargeback, overdue winner response, or a competition approaching closure.
- A daily/weekly owner digest rather than repeated notifications for routine events.

## Guardrails and approval gates

Automation must not silently:
- publish a competition that has not passed its launch checklist;
- change a prize, price, terms, closing date, or entry limit;
- draw a winner before the entry snapshot and reconciliation are complete;
- approve a disputed refund, make a bank transfer, or mark a prize delivered without evidence;
- increase a customer's spend limit or override a pause/self-exclusion;
- treat estimated revenue, internal pot movements, or an unpaid order as money received.

Keep customer checkout disabled until a specialist payment provider has approved the exact prize-competition model in writing and the signed webhook, refund, chargeback, and settlement flows have been tested. Do not assume Stripe approval.

## Build order

1. **Reliable data foundation:** immutable event/idempotency records; derived sales and competition totals; reconciliation and audit trail.
2. **Customer accounts:** secure registration, verification, login, recovery, account dashboard, saved pet companion.
3. **Customer journey:** competition entry, free-entry route, hosted checkout adapter, verified payment webhook, atomic ticket allocation, receipts.
4. **Owner dashboard:** live figures, exception queue, customer/order timelines, competition management and one-click approvals only where genuinely needed.
5. **Lifecycle automation:** scheduled reminders, closure workflow, draw preparation, winner communications, fulfilment tracking, Paw Fund calculations, owner digest.
6. **Launch hardening:** security, privacy, age/eligibility controls, responsible-play controls, backups, legal review, payment-provider approval, and full end-to-end tests.

## Website launch control

The development branch adds an owner-only launch control in Admin → Settings. The site defaults to setup mode, public homepage/competition pages show a coming-soon screen, and the public competition API returns no competitions until the owner switches the site live. The launch button requires all nine saved checklist confirmations (legal review, business registration, written payment-provider approval and tested checkout, verified email, terms/privacy/free-entry information, age controls, customer protections, draw testing, and security/backups). The owner can switch back to maintenance mode at any time. These are owner attestations, not independent verification. In addition, the code-level launch-ready flag remains locked until customer accounts, approved payment integration, email delivery, customer safeguards and end-to-end tests are actually completed; ticking the boxes alone cannot launch the site.

## Current status

The development branch also adds a private owner launch/maintenance switch and derives displayed competition entry totals from the eligible ticket register. These changes are not yet on the live main branch. The existing site has a private admin dashboard, competition records, manual order/finance records, ticket register, draw records, and activity log. These are useful foundations but are not yet a live payment-to-ticket-to-ledger automation chain. No live customer checkout or automatic ticket allocation should be advertised until the full chain is integrated and tested.
