# Consolidated finance and reconciliation audit

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## What is currently present
- `finance_transactions` stores manually entered income and expenses, with a free-text category, date and optional competition ID.
- `finance_pot_movements` stores manual virtual-pot allocations and withdrawals. Pot balances are calculated from those entries; they are not bank balances or transfers.
- Separate tables exist for customer payout requests, Paw Fund award payments, payroll entries, and competition prize commitments.
- Prize commitments are estimated per competition as the listed prize value less expenses manually recorded under the exact category `Prize cost` and matching competition ID. Draft competitions are excluded from outstanding commitments.
- The Finance screen and reports calculate recorded income minus recorded expenses as a ledger profit estimate.
- The current Paw Fund estimate uses positive ledger profit, first applies the configured corporation-tax planning percentage, then applies the Paw Fund percentage. This is a planning estimate, not a tax calculation or transfer.
- The health check warns that finance records need reconciliation against payment-provider and bank statements.
- Existing finance forms allow manual entry, and transaction records can be deleted. There is no established immutable accounting audit trail or double-entry ledger in the inspected code.

## Material gaps and risks
1. **No verified cash position:** there is no bank feed, payment-provider settlement feed or bank reconciliation. Recorded income is not proof that money cleared.
2. **Prize commitments are not deducted from consolidated profit/cash:** the current headline ledger profit is income minus recorded expenses. Outstanding prize commitments are shown separately and are not consistently deducted from the headline figure.
3. **Other liabilities are incomplete:** customer payouts, refunds/chargebacks, VAT payable, payment fees, payroll and Paw Fund award obligations are stored in separate areas and are not comprehensively reconciled into one cash-available calculation.
4. **Separate payment records can be omitted or double-counted:** Paw Fund payments and payroll records do not automatically create or reconcile matching ledger entries. Payout status marked paid is not independent proof of a bank transfer.
5. **Virtual pots can be mistaken for funds held:** pot movements are manual planning records and do not prove money has been moved into separate bank accounts.
6. **Tax assumptions are not authoritative:** a configurable corporation-tax percentage and VAT reserve percentage are planning inputs only. They do not determine the business's actual tax liability or VAT treatment.
7. **Paw Fund basis needs alignment:** the current estimate deducts the configured corporation-tax planning reserve before calculating 5%. The agreed business rule is 5% of positive profit; final accounting definition and timing should be confirmed with an accountant before live use. The UI must not imply the estimate is a transfer.
8. **Editable/deletable entries weaken auditability:** deleting a transaction removes its record rather than preserving a reversal/correction trail.
9. **No clear reconciliation status:** the dashboard does not consistently distinguish imported/verified, manually recorded, pending, disputed and unreconciled amounts.

## Required target finance model
Build one consolidated finance view, with a separate statement for each competition and a whole-business position. Keep these values distinct:

- Gross sales / other income recorded.
- Cleared customer receipts, matched to provider settlements and bank deposits.
- VAT collected and VAT payable where applicable, based on reviewed tax treatment.
- Payment processing fees, refunds, chargebacks and disputes.
- Prize costs already paid.
- Outstanding prize commitments for live/approved competitions.
- Customer payouts due and actually paid.
- Operating and technology costs (actual amounts only; no assumed paid marketing labour or advertising spend).
- Payroll/contractor costs only when actually used.
- Corporation-tax planning reserve and other tax liabilities, clearly labelled estimates until accountant-confirmed.
- Paw Fund allocation and award commitments/payments.
- Cash in bank, cash reserved, and genuinely available cash.
- Accounting profit estimate, clearly separate from available cash.

A suggested high-level calculation is:
1. Reconcile actual receipts and other income.
2. Deduct refunds, chargebacks, payment fees and applicable VAT liabilities.
3. Deduct actual operating costs and prize costs, and separately protect all unpaid prize commitments and other amounts owed.
4. Calculate positive profit using the accountant-approved basis.
5. Calculate the planned 5% Mission Paw Fund contribution from positive profit, not from sales.
6. Show remaining funds only after all known commitments and liabilities, with clear warnings where records are missing or unreconciled.

## Required engineering controls
- Introduce a controlled ledger with immutable posted entries; corrections use reversals and replacement entries, not deletion.
- Give every external payment, refund, payout and settlement a unique provider reference and idempotency key.
- Add reconciliation records matching orders, provider transactions, settlements and bank statement lines.
- Link prize commitments to an approved competition snapshot and update them when a competition is lawfully cancelled or fulfilled.
- Link customer payouts, Paw Fund payments and payroll payments to their corresponding ledger and bank/provider evidence.
- Prevent duplicate ledger postings when webhook events or payment records are retried.
- Keep virtual pots as internal allocations only and label them clearly as not bank balances.
- Show unknown/unreconciled values as unknown, not £0.
- Keep demo financial data in separate `pp_demo_*` records and label all practice figures as fictional.
- Require accountant review of VAT, tax, profit basis and Paw Fund timing before live finance calculations are relied upon.

## Safe implementation order
1. Map all existing finance-related tables and routes, including payout, Paw Fund and payroll status changes.
2. Define a canonical transaction and liability model with immutable corrections.
3. Add reconciliation status and references before attempting automatic bank/provider feeds.
4. Connect verified provider settlements only after the payment provider has been selected and approved.
5. Build per-competition and consolidated statements from the same canonical ledger.
6. Add cash-available calculation only when bank balances and all material liabilities are represented.
7. Add automated tests for duplicate events, partial refunds, chargebacks, unpaid prizes, paid prizes, customer payouts, Paw Fund awards, payroll and missing reconciliation evidence.

## Explicitly not done
No finance schema, accounting calculation, UI, tax rate, Paw Fund rule, bank connection or payment integration was changed in this audit. No money was moved. Existing finance figures remain manual ledger estimates and must not be treated as verified cash or final profit.
