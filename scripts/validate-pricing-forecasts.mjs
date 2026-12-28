import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const match = source.match(/function updateCompetitionPricingAdvice\(\)\s*\{[\s\S]*?\n\}/);
assert.ok(match, "The competition pricing calculator must exist.");

function calculate(overrides = {}) {
  const values = {
    cQuantity: "1000",
    cPrizeValue: "1000",
    cExtraPrizeCost: "0",
    cMarketing: "0",
    cOperating: "0",
    cFeeRate: "1.5",
    cOrderFee: "0.20",
    cAverageOrder: "2",
    cPawRate: "5",
    cTargetMargin: "0",
    cTargetSales: "50",
    cPrice: "2",
    ...overrides
  };
  const panel = { innerHTML: "" };
  const suggested = {};
  const nodes = { competitionPricingAdvice: panel, useSuggestedPrice: suggested, cPrice: { value: values.cPrice } };
  const context = { value: id => values[id], $: id => nodes[id] ?? null, ownerSettings: { corporation_tax_reserve_percent: "0" } };
  vm.runInNewContext("(" + match[0] + ")", context)();
  return { html: panel.innerHTML, nodes };
}

const base = calculate();
assert.match(base.html, /Suggested ticket price: £2\.14/, "Suggested price must cover costs at the selected 50% sales target.");
assert.match(base.html, /50% \(500\)<\/td><td>£1,000\.00<\/td><td>£65\.00<\/td><td>£0\.00<\/td><td[^>]*>£-65\.00/, "50% forecast must include percentage and per-order fees.");
assert.match(base.html, /70% \(700\)<\/td><td>£1,400\.00<\/td><td>£91\.00<\/td><td>£15\.45<\/td><td[^>]*>£293\.55/, "70% forecast must calculate positive surplus and Paw Fund.");
assert.match(base.html, /100% \(1,000\)<\/td><td>£2,000\.00<\/td><td>£130\.00<\/td><td>£43\.50<\/td><td[^>]*>£826\.50/, "Sell-out forecast must reconcile revenue, fees, Paw Fund and surplus.");
assert.match(base.html, /535 tickets \(53\.5% sold\)/, "Break-even ticket count must use the same fee and prize assumptions.");

const taxed = calculate();
taxed.nodes.useSuggestedPrice.onclick?.();
const taxedContext = { value: id => ({cQuantity:"1000",cPrizeValue:"1000",cExtraPrizeCost:"0",cMarketing:"0",cOperating:"0",cFeeRate:"1.5",cOrderFee:"0.20",cAverageOrder:"2",cPawRate:"5",cTargetMargin:"0",cTargetSales:"50",cPrice:"2"}[id]), $: id => ({competitionPricingAdvice:{innerHTML:""},useSuggestedPrice:{},cPrice:{value:"2"}})[id]??null, ownerSettings:{corporation_tax_reserve_percent:"20"} };
vm.runInNewContext("("+match[0]+")",taxedContext)();
assert.match(taxedContext.$("competitionPricingAdvice").innerHTML,/70% \(700\)<\\/td><td>£1,400\\.00<\\/td><td>£91\\.00<\\/td><td>£61\\.80<\\/td><td>£12\\.36<\\/td><td[^>]*>£234\\.84/,"Paw Fund must be calculated after the configured tax reserve.");

const invalid = calculate({ cFeeRate: "100" });
assert.match(invalid.html, /Check the percentages/, "A 100% payment fee must be rejected.");
const noPawOnLoss = calculate({ cPrice: "1" });
assert.match(noPawOnLoss.html, /£0\.00<\/td><td[^>]*>£-557\.50/, "Paw Fund must not be charged on a loss.");

console.log("Competition pricing and financial forecast tests passed.");
