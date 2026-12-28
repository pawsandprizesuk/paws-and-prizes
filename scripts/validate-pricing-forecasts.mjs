import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const match = source.match(/function updateCompetitionPricingAdvice\(\)\s*\{[\s\S]*?\n\}/);
assert.ok(match, "The competition pricing calculator must exist.");

function calculate(overrides = {}, taxReservePercent = "0") {
  const values = {
    cQuantity: "1000", cPrizeValue: "1000", cExtraPrizeCost: "0",
    cMarketing: "0", cOperating: "0", cFeeRate: "1.5",
    cOrderFee: "0.20", cAverageOrder: "2", cPawRate: "5",
    cTargetMargin: "0", cTargetSales: "50", cPrice: "2",
    ...overrides
  };
  const panel = { innerHTML: "" };
  const nodes = { competitionPricingAdvice: panel, useSuggestedPrice: {}, cPrice: { value: values.cPrice } };
  const context = { value: id => values[id], $: id => nodes[id] ?? null, ownerSettings: { corporation_tax_reserve_percent: taxReservePercent } };
  vm.runInNewContext("(" + match[0] + ")", context)();
  return panel.innerHTML;
}

const base = calculate();
assert.match(base, /Suggested ticket price: £2\.14/, "Suggested price must cover costs at the selected 50% sales target.");
assert.match(base, /50% \(500\)<\/td><td>£1,000\.00<\/td><td>£65\.00<\/td><td>£0\.00<\/td><td>£0\.00<\/td><td[^>]*>£-65\.00/, "50% forecast must include fees, tax reserve and no Paw Fund on a loss.");
assert.match(base, /70% \(700\)<\/td><td>£1,400\.00<\/td><td>£91\.00<\/td><td>£0\.00<\/td><td>£15\.45<\/td><td[^>]*>£293\.55/, "70% forecast must calculate Paw Fund after tax.");
assert.match(base, /100% \(1,000\)<\/td><td>£2,000\.00<\/td><td>£130\.00<\/td><td>£0\.00<\/td><td>£43\.50<\/td><td[^>]*>£826\.50/, "Sell-out forecast must reconcile revenue, fees, tax, Paw Fund and net profit.");
assert.match(base, /535 tickets \(53\.5% sold\)/, "Break-even ticket count must use the same fee and prize assumptions.");

const taxed = calculate({}, "20");
assert.match(taxed, /70% \(700\)<\/td><td>£1,400\.00<\/td><td>£91\.00<\/td><td>£61\.80<\/td><td>£12\.36<\/td><td[^>]*>£234\.84/, "Paw Fund must be calculated on profit after the configured tax reserve.");

const invalid = calculate({ cFeeRate: "100" });
assert.match(invalid, /Check the percentages/, "A 100% payment fee must be rejected.");
const noPawOnLoss = calculate({ cPrice: "1" });
assert.match(noPawOnLoss, /£0\.00<\/td><td[^>]*>£-557\.50/, "Paw Fund must not be charged on a loss.");

console.log("Competition pricing and financial forecast tests passed.");
