import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/demo-business.js", import.meta.url), "utf8");

// Source-level regression guards for the demo order reconciliation path.
// These protect the key safeguards, but do not replace a D1 runtime test.
const orderInsert = source.indexOf("const orderInsert=await db.prepare(\"INSERT OR IGNORE INTO pp_demo_orders");
assert.notEqual(orderInsert, -1, "demo order insert must expose D1 changes metadata");

const duplicateOrderGuard = source.indexOf("if(Number(orderInsert.meta?.changes||0)!==1) continue;", orderInsert);
assert.notEqual(duplicateOrderGuard, -1, "ignored duplicate orders must stop before ticket allocation");

const entryInsert = source.indexOf("const entryInsert=await db.prepare(\"INSERT OR IGNORE INTO pp_demo_entries", orderInsert);
assert.notEqual(entryInsert, -1, "ticket entry insert must expose D1 changes metadata");

const insertedTicketGuard = source.indexOf("if(Number(entryInsert.meta?.changes||0)!==1) continue;", entryInsert);
assert.notEqual(insertedTicketGuard, -1, "ignored duplicate ticket entries must not count");

const zeroAllocationGuard = source.indexOf("if(insertedTickets===0){", insertedTicketGuard);
assert.notEqual(zeroAllocationGuard, -1, "orders with no allocated tickets must be removed");

const partialAllocationGuard = source.indexOf("if(insertedTickets!==quantity){", zeroAllocationGuard);
assert.notEqual(partialAllocationGuard, -1, "partial allocations must reconcile the stored order");

const counters = source.indexOf("actualOrders++;actualTickets+=insertedTickets;cycleTicketRevenue+=allocatedAmount;", partialAllocationGuard);
assert.notEqual(counters, -1, "sales counters and revenue must use successfully allocated tickets");

const prizeAccrual = source.indexOf("cyclePrizeAccrual+=insertedTickets*", counters);
assert.notEqual(prizeAccrual, -1, "prize accrual must use successfully allocated tickets");

console.log("Demo order reconciliation source guards passed (D1 runtime test still required).");
