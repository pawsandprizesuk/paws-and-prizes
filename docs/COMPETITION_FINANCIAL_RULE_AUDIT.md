# Competition financial rule and simulator calculation audit

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## Owner-selected planning target
The owner has delegated the choice of target to the assistant. The selected planning target is a **15% indicative net-surplus margin at 50% ticket sell-through**.

The margin is estimated profit after the listed prize commitments, payment fees, entered marketing and operating costs, and the planned 5% Mission Paw Fund allocation, divided by forecast ticket revenue. This is a planning threshold, not guaranteed profit or a substitute for tax, VAT, legal or accounting review.

Traffic-light behaviour:
- GREEN: positive estimated profit and at least 15% net-surplus margin at 50% sold.
- AMBER: positive estimated profit at 50% sold, but below the 15% target.
- RED: estimated profit is zero or negative at 50% sold.

The simulator now forecasts 30%, 50%, 70% and 100% sell-through. The 50% forecast is the decision point for the traffic light. The higher forecasts show how results could improve as more tickets sell; they do not replace the 50% safety check.

## Calculation issues found and addressed
1. The earlier 80% target at 70% sell-through was an extremely demanding margin threshold for cash-prize competitions and could encourage unrealistic ticket economics. It has been replaced by the owner-selected 15% indicative net-surplus target at 50% sell-through.
2. The proposal generator and proposal editor now use the same 30%, 50%, 70% and 100% forecast points and apply the 15% target to the 50% forecast.
3. The break-even calculation now uses a binary search against the same ticket-price, payment-fee, prize-cost and entered-cost assumptions as the forecast. It returns an explicit not-reached result if even a sell-out cannot cover known costs.
4. The owner approval screen now shows a line-by-line forecast at 30%, 50%, 70% and 100% sold: ticket revenue, payment fees, total prize commitment, marketing, operating costs, Paw Fund and estimated net surplus/margin. Its live editor recalculates the same breakdown, break-even estimate and 50% traffic-light result as figures are changed.
5. Marketing and operating costs default to £0 because no paid advertising or paid staff are assumed. Actual costs must be entered when known; £0 defaults are not evidence that the business has no overheads.
6. Forecasts still do not comprehensively include every live-business liability: VAT where applicable, refunds, chargebacks, free-entry administration costs, technology costs unless entered, prize fulfilment/shipping, insurance/professional costs and other actual costs.
7. Forecasts use assumed provider fees, not a selected provider's confirmed pricing. Fee assumptions must remain editable and labelled estimates until provider pricing is known.
8. A GREEN result is a preliminary planning estimate only. It is not a guarantee, legal approval, tax calculation or permission to publish.

## Required behaviour still outstanding
- Use one shared deterministic calculation function for initial generation, edits, approval review and reporting; eliminate duplicate formulas as the calculator is developed further.
- Show a missing-cost checklist and make the result amber/unknown when required inputs are not known; do not silently treat unknown liabilities as zero.
- Never shrink or reduce the requested prize budget to force the target to pass. Show the shortfall and let the owner change the prize, price, ticket cap or target.
- Recalculate every time the owner edits the prize, ticket price, ticket quantity, instant-win prizes or cost assumptions.
- A competition cannot pass the final owner approval gate until the financial check and all legal/free-entry/customer-protection checks are complete.
- Add the full live liabilities and reconciliation model before any real competition can be published.

## Explicitly not done
No live competition, payment, prize budget, public website or production deployment was changed. The code changes are on `build/complete-business-system` only and have not been deployed. The separate pull request #72 remains unmerged; its changes have not been treated as automatically applied to this branch.

## Missing-cost safeguards added
The demo proposal now starts with seven unconfirmed cost checks: VAT treatment, refunds/chargebacks, free-entry administration, hosting/software/API, prize fulfilment/shipping, insurance/professional costs and other operating costs. Each check must be deliberately confirmed by the owner after including any relevant amount in the editable cost assumptions or confirming it genuinely does not apply.

The proposal's displayed viability is held at AMBER while any required check remains unconfirmed, even where the entered figures would otherwise qualify for GREEN. A loss-making 50% forecast remains RED. The owner confirmation state is stored inside the proposal's financial JSON and recalculated on every save. The server rejects initial approval and final artwork approval while any required cost check is missing; a client-side checkbox alone cannot bypass this rule. These confirmations are not legal, tax or accounting clearance and do not replace a full live-liability model.
