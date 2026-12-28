import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../src/demo-business.js",import.meta.url),"utf8");
function loadFunction(name){
  const match=source.match(new RegExp("export function "+name+"\\([\\s\\S]*?\\n\\}"));
  assert.ok(match,"Expected finance helper "+name+" to exist.");
  return vm.runInNewContext("("+match[0].replace(/^export /,"")+")",{});
}
const calculateDemoPaymentFees=loadFunction("calculateDemoPaymentFees");
const calculateDemoPawFund=loadFunction("calculateDemoPawFund");
assert.ok(source.includes("financeSettingsRows"),"Competition reports must load the saved finance assumptions.");
assert.ok(source.includes("fees=calculateDemoPaymentFees(revenue,ordersCount,financeFeePercent,financeOrderFee)"),"Competition reports must use the same configurable payment-fee helper.");
assert.ok(source.includes("pawFund=calculateDemoPawFund(beforePaw,financePawRate)"),"Competition reports must use the shared Paw Fund percentage.");

assert.equal(calculateDemoPaymentFees(100,2),1.90);
assert.equal(calculateDemoPaymentFees(100,2,2,0.25),2.50);
assert.equal(calculateDemoPaymentFees(0,0,2,0.25),0);
assert.equal(calculateDemoPaymentFees(100,0,2,0.25),2);
assert.equal(calculateDemoPaymentFees(0,3,2,0.25),0.75);
assert.equal(calculateDemoPaymentFees(19.99,1,1.5,0.20),0.50);
assert.equal(calculateDemoPaymentFees(100,2,0,0),0);

assert.equal(calculateDemoPawFund(100),5);
assert.equal(calculateDemoPawFund(100,10),10);
assert.equal(calculateDemoPawFund(-50,10),0);
assert.equal(calculateDemoPawFund(100,0),0);
assert.equal(calculateDemoPawFund(100,100),100);

console.log("Demo payment-fee and Paw Fund tests passed.");
// Keep this regression test in the pull-request validation workflow.
