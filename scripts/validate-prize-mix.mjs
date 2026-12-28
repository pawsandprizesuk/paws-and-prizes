import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const match = source.match(/function generateCashPrizeMix\(\)\s*\{[\s\S]*?\n\}/);
assert.ok(match, "The admin competition creator must contain the cash prize generator.");
const generatorSource = match[0];
assert.ok(!generatorSource.includes('join("\\\\n")'), "Prize tiers must be separated by real line breaks, not literal backslash-n text.");

function generate(budget, quantity) {
  const nodes = {
    cCashTiers: { value: "" },
    cashTierSummary: { textContent: "Ready" }
  };
  const context = {
    value: id => id === "cPrizeBudget" ? String(budget) : String(quantity),
    $: id => nodes[id],
    updateCashPrizeTierTotal: () => {},
    autoPrizeMixEnabled: false
  };
  const fn = vm.runInNewContext("(" + generatorSource + ")", context);
  assert.equal(fn(), true, "A valid budget and ticket quantity should generate a prize mix.");
  const lines = nodes.cCashTiers.value.split("\n").filter(Boolean);
  assert.ok(lines.length > 0, "Generated tiers must be separate readable lines.");
  const tiers = lines.map(line => {
    const parsed = line.match(/^(\d+) x £(\d+)$/);
    assert.ok(parsed, "Each generated line must be a valid whole-pound cash tier: " + line);
    return { winners: Number(parsed[1]), amount: Number(parsed[2]) };
  });
  assert.ok(tiers.length <= 7, "The generator must create no more than seven prize tiers.");
  assert.ok(tiers.every(t => t.winners > 0 && t.amount > 0 && Number.isInteger(t.amount)), "All generated prizes must be positive whole pounds.");
  assert.ok(tiers.reduce((sum, t) => sum + t.winners, 0) <= quantity, "There cannot be more winning positions than tickets.");
  assert.equal(tiers.reduce((sum, t) => sum + t.winners * t.amount, 0), Math.floor(budget), "Every pound of the selected budget must be assigned exactly once.");
  return tiers;
}

for (const [budget, quantity] of [[1000,1000],[1000,10000],[10000,10000],[250,1000],[1,1]]) {
  const tiers = generate(budget, quantity);
  console.log("Prize mix passed:", budget, "budget /", quantity, "tickets /", tiers.length, "tiers");
}
