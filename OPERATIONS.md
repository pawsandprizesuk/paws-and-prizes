# Paws & Prizes UK — Operations and Launch Runbook

This is the working operating procedure for the private admin dashboard and public competition website. It is not legal, tax, accounting, or payment-provider approval. Keep competitions in Draft until every relevant launch gate below has been independently checked.

## Current platform boundaries

The platform currently includes competition drafting/publishing controls, a private owner dashboard, finance and manual pot ledgers, staff/payroll records, Paw Fund application/payment records, customer order and payout records, winner fulfilment records, a verified-ticket register, and a secure random draw workflow.

The following are **not connected or automated yet**:
- Card checkout, payment confirmation webhooks, refunds, chargebacks, and payment reconciliation.
- Automatic ticket allocation after a confirmed payment.
- Customer accounts, customer self-service order history, and customer cash-withdrawal requests.
- Actual bank transfers or automatic customer payouts. The £1,000 threshold is a dashboard routing rule only: amounts up to £1,000 are queued; amounts above £1,000 require manual review.
- Email/SMS notifications and customer support ticketing.
- Independent external draw certification or publication of an independently verifiable draw report.
- Payroll processing, PAYE submissions, pension submissions, statutory holiday calculations, or payslips.
- Automatic bank-feed reconciliation, VAT returns, corporation-tax calculations, or real bank-pot transfers.

Do not describe any of these as live features until a provider has been integrated and end-to-end tested.

## Launch gates — complete before accepting entries

### Company and money
- [ ] Confirm the company structure, directors, shareholders, registered office, and Companies House filings.
- [ ] Open and test a dedicated business bank account. Keep company money separate from personal money.
- [ ] Agree bookkeeping categories and reconciliation procedures with a UK accountant.
- [ ] Confirm VAT registration status and the correct VAT treatment of each competition and entry route.
- [ ] Confirm corporation-tax treatment, director remuneration, dividends, and Paw Fund accounting with the accountant.
- [ ] Set up approved bookkeeping and retain invoices, receipts, payment-provider statements, prize invoices, and bank evidence.
- [ ] Confirm the actual payment provider supports the business model and obtain written approval before taking payments.

### Competition rules and consumer fairness
- [ ] Obtain UK legal review of the prize-competition model, each entry route, and all customer-facing wording.
- [ ] Have the skill/knowledge question independently reviewed so it is genuinely capable of preventing a significant proportion of entrants from winning where required.
- [ ] Have the free-entry route reviewed for legal compliance, equal prominence, accessibility, timing, and fair treatment.
- [ ] Publish full terms before launch: promoter identity, eligibility, entry limits, closing/draw process, prize details, winner contact, claim deadlines, refunds/cancellation, complaints, and privacy.
- [ ] State age and geographic eligibility clearly and apply checks consistently.
- [ ] Define what happens if minimum entries are not reached, a competition is extended/cancelled, or a prize becomes unavailable.
- [ ] Verify each prize exists, is accurately described, is available to fulfil, and has a documented value and purchase/delivery plan.
- [ ] Confirm the draw method, entry cut-off, treatment of refunded/void entries, winner verification, and record retention.
- [ ] Do not use “lottery”, “raffle”, or similar descriptions unless legal advice confirms the exact wording and structure.

### Privacy, security, and customer care
- [ ] Publish reviewed privacy, cookie, terms, refund, complaints, and contact pages.
- [ ] Confirm UK GDPR / Data Protection Act obligations, ICO fee/registration requirements, lawful bases, retention periods, data-subject request handling, and processor contracts.
- [ ] Confirm age checks and any additional fraud/identity controls with the payment provider and legal adviser.
- [ ] Configure and test business email, support response times, complaints escalation, and account recovery.
- [ ] Review admin access, password-manager use, unique strong secrets, least privilege, and staff access removal.
- [ ] Test backups and a restore procedure for the D1 database and website assets.
- [ ] Obtain appropriate insurance and review advertising/social-media claims.

## Competition workflow

1. Create a competition as Draft. Check title, prize description/value, ticket price/quantity, dates, rules, artwork, and prize-rank icons.
2. Preview the public presentation. Have a second person proofread the terms and prize description.
3. Keep it Draft until legal, payment, prize, and customer-service gates are complete.
4. Publish only when the entry process and payment provider are connected and tested.
5. During sales, reconcile successful payments, refunds, chargebacks, and allocated ticket numbers against provider reports.
6. Import only verified paid ticket allocations into Tickets, winners & prize fulfilment. Never use the register to guess or fabricate paid entries.
7. Close the competition. Reconcile the competition's sold-ticket total against the eligible ticket register. The draw is blocked if those totals differ.
8. Run the secure draw once. The system uses Cloudflare Web Crypto random values with unbiased rejection sampling, selects distinct winners without replacement, stores the entry-snapshot SHA-256 hash, and prevents a second draw for that competition.
9. Verify winner eligibility and identity, contact the winner, record responses, and fulfil the prize. Retain dispatch/collection evidence.
10. Reconcile prize costs and payment-provider settlement in the finance ledger.

### Ticket register and draw safeguards

- Ticket numbers must be unique within a competition and within the configured ticket range.
- Only entries marked eligible participate. Void and refunded entries are excluded.
- The competition must be Closed, must have eligible entries, and the recorded sold-ticket total must exactly match the eligible register.
- Prize icon ranks determine the number and labels of winning positions; they do not select ticket numbers.
- The draw is not an external audit or legal certification. Preserve the draw record, entry snapshot hash, provider reports, terms version, and any independent witness evidence.
- Do not edit the entry register after a draw; the platform locks ticket additions once the draw record exists.

## Money and payout workflow

- Record income and expenses from source documents; reconcile to the business bank and payment-provider statements.
- Record prize costs against the correct competition ID so outstanding prize commitments can be calculated.
- Treat finance pots as internal planning/record-keeping only. They do not move money between bank accounts.
- VAT reserves should only be used according to the company's actual VAT position and accountant's advice.
- Corporation-tax estimates are planning estimates, not a tax computation.
- Paw Fund's intended 5% allocation is a business policy target; confirm its accounting and tax treatment with the accountant.
- A company profit balance is not automatically the owner's personal income. Process salary/dividends correctly.
- Record Paw Fund payments only after the payment has actually left the business account and retain supporting evidence.
- Customer cash payouts: requests of £1,000 or less enter the automatic queue; requests above £1,000 enter manual review. Neither route transfers money today. Verify the customer, balance, fraud checks, and payment details before paying through an approved provider/bank process. Record the payment reference only after settlement.

## Weekly operating rhythm

- Reconcile orders, successful payments, refunds, chargebacks, and ticket allocations.
- Check competitions approaching their closing dates and confirm prize availability.
- Review customer enquiries, complaints, winner contact, and fulfilment.
- Reconcile bank balances, finance transactions, pot movements, VAT/tax estimates, and payroll records.
- Review Paw Fund decisions and payments privately; keep applicant information confidential.
- Review admin activity logs and remove access no longer required.
- Back up records and verify that the restore process remains usable.

## Monthly operating rhythm

- Reconcile bank and payment-provider statements to the finance ledger.
- Review cash flow, prize commitments, operating costs, payroll, tax reserves, and Paw Fund allocation.
- Review refunds, disputes, complaints, fraud patterns, and customer feedback.
- Review access, security settings, software updates, and data-retention requests.
- Prepare records for the accountant and complete statutory filing/payment obligations on time.

## Incident response

If a payment, draw, customer-data, or security incident occurs:
1. Stop the affected competition or workflow; do not delete records.
2. Preserve timestamps, order/provider references, admin activity, and relevant communications.
3. Restrict compromised access and rotate affected secrets.
4. Contact the payment provider, hosting provider, accountant, insurer, or legal adviser as appropriate.
5. Assess customer impact and legal notification duties, including any personal-data breach deadlines.
6. Record the incident, actions, decisions, and follow-up controls.

## Important technical notes

- Admin API routes require a valid private admin session.
- The public competitions endpoint returns only competitions with status live.
- Database schema updates are applied by the Worker when its table-initialisation routine runs.
- GitHub commits do not deploy the Cloudflare Worker. Deployment is a separate, deliberate action.
- Do not put bank account numbers, card data, passwords, session secrets, or identity documents in admin notes.
