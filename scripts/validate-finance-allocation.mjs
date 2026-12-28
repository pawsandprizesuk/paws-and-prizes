import assert from "node:assert/strict";
import { allocateOperatingCost } from "../src/demo-business.js";
import { readFileSync } from "node:fs";

const demoSource=readFileSync(new URL("../src/demo-business.js",import.meta.url),"utf8");
assert.ok(demoSource.includes("WITH recent AS (SELECT * FROM pp_demo_competitions), entry_totals"),"Competition finance must include every competition, not just the latest 50.");
assert.ok(demoSource.includes("const liveCards=liveRows.slice(0,20).map(c=>"),"The finance report must keep the visible competition list compact.");

assert.equal(allocateOperatingCost(1000, 2000, 84), 42);
assert.equal(allocateOperatingCost(500, 2000, 84), 21);
assert.equal(allocateOperatingCost(0, 2000, 84), 0);
assert.equal(allocateOperatingCost(1000, 0, 84), 0);
assert.equal(allocateOperatingCost(1000, 2000, 0), 0);
assert.equal(allocateOperatingCost(1000, 1000, 84), 84);
assert.equal(allocateOperatingCost(1, 3, 1), 0.33);

const allocated = [allocateOperatingCost(1000, 2000, 84), allocateOperatingCost(1000, 2000, 84)];
assert.equal(allocated.reduce((sum, amount) => sum + amount, 0), 84);
console.log("Operating-cost allocation tests passed.");
