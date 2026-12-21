# Competition financial rule and simulator calculation audit

## Audit date
21 December 2026. Source inspected on `build/complete-business-system`.

## Existing 80% rule
The demo competition generator and proposal editor both use an 80% target **profit margin** at the 70% sell-through forecast:
`profit margin = estimated profit ÷ forecast revenue × 100`.
A proposal is GREEN at 70% sell-through when that margin reaches 80%, AMBER when it has positive profit but misses the target, and RED when estimated profit is zero or negative.

This is a defined margin rule in the current code. It is not the same as an 80% markup/return on prize cost or an 80% share of revenue. Do not silently reinterpret it.

## Calculation issues found
1. The proposal generator forecasts 50%, 70% and 100% sell-through. It estimates payment fees at 1.5% plus £0.20 per order and assumes two tickets per order.
2. The generator's break-even calculation uses a simplified formula and does not use the same full forecast calculation for every cost component.
3. The proposal editor recalculates forecasts from editable assumptions, but its break-even formula adds a hard-coded £168 to prize costs. That amount is not explained by the displayed marketing/operating assumptions and does not match the default £0 marketing / £0 operating policy.
4. The forecast does not include all live-business liabilities: VAT where applicable, refunds, chargebacks, free-entry administration costs, technology costs unless entered, prize fulfilment/shipping, insurance/professional costs and other actual costs.
5. Forecasts use assumed provider fees, not a selected provider's confirmed pricing. Fee assumptions must be editable and labelled estimates until provider pricing is known.
6. A green 80% margin result can be misleading if omitted costs or liabilities are not represented. It must be labelled a preliminary planning estimate, not a guarantee or approval to publish.

## Required behaviour
- Preserve the user's 80% target as a visible traffic-light goal, but make the metric definition explicit as profit margin unless the owner changes it.
- Use one shared deterministic calculation function for initial generation, edits, approval review and reporting; do not maintain separate formulas.
- Remove unexplained hard-coded costs such as the £168 in the editor's break-even calculation; every cost must have a named, editable or sourced basis.
- Forecast 25%, 50%, 70%, 80% and 100% sales (or another owner-approved set), showing revenue, payment fees, prize commitment, actual entered operating/technology costs, other known costs, Paw Fund on positive profit, estimated profit, margin and break-even.
- Show a missing-cost checklist and make the result amber/unknown when required inputs are not known; do not silently treat unknown liabilities as zero.
- Never shrink or reduce the requested prize budget to force the target to pass. Show the shortfall and let the owner change the prize, price, ticket cap or target.
- Recalculate every time the owner edits the prize, ticket price, ticket quantity, instant-win prizes or cost assumptions.
- A competition cannot pass the final owner approval gate until the financial check and all legal/free-entry/customer-protection checks are complete.

## Explicitly not done
No 80% target definition, simulator formula, competition price, prize budget or financial calculation was changed in this audit. The existing target is recorded as an 80% profit-margin target because that is what the code currently implements; confirm with the owner before changing it.
