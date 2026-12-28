import assert from "node:assert/strict";
import { calculateDemoPaymentFees, calculateDemoPawFund } from "../src/demo-business.js";

assert.equal(calculateDemoPaymentFees(100, 2), 1.90);
assert.equal(calculateDemoPaymentFees(100, 2, 2, 0.25), 2.50);
assert.equal(calculateDemoPaymentFees(0, 0, 2, 0.25), 0);
assert.equal(calculateDemoPaymentFees(100, 0, 2, 0.25), 2);
assert.equal(calculateDemoPaymentFees(0, 3, 2, 0.25), 0.75);
assert.equal(calculateDemoPaymentFees(19.99, 1, 1.5, 0.20), 0.50);
assert.equal(calculateDemoPaymentFees(100, 2, 0, 0), 0);
console.log("Demo payment-fee calculation tests passed.");

assert.equal(calculateDemoPawFund(100), 5);
assert.equal(calculateDemoPawFund(100, 10), 10);
assert.equal(calculateDemoPawFund(-50, 10), 0);
assert.equal(calculateDemoPawFund(100, 0), 0);
assert.equal(calculateDemoPawFund(100, 100), 100);
