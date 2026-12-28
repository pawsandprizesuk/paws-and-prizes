import assert from "node:assert/strict";
import { calculateDemoPaymentFees } from "../src/demo-business.js";

assert.equal(calculateDemoPaymentFees(100, 2), 1.90);
assert.equal(calculateDemoPaymentFees(100, 2, 2, 0.25), 2.50);
assert.equal(calculateDemoPaymentFees(0, 0, 2, 0.25), 0);
assert.equal(calculateDemoPaymentFees(100, 0, 2, 0.25), 2);
assert.equal(calculateDemoPaymentFees(0, 3, 2, 0.25), 0.75);
assert.equal(calculateDemoPaymentFees(19.99, 1, 1.5, 0.20), 0.50);
assert.equal(calculateDemoPaymentFees(100, 2, 0, 0), 0);
console.log("Demo payment-fee calculation tests passed.");
