import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// Exercise the exact approval-notification function embedded in the demo HQ.
// This regression test is deliberately isolated: it does not connect to D1,
// Cloudflare, payment services, customer accounts, or the live storefront.
const source = await readFile(new URL("../src/demo-business.js", import.meta.url), "utf8");
const functionLine = source.split("\n").find(line => line.startsWith("function noticeNewApprovals("));
assert.ok(functionLine, "Demo HQ must define noticeNewApprovals().");

const shown = [];
const sounds = [];
const context = {
  lastPendingApprovalKeys: null,
  showApprovalPopup: approval => shown.push(approval.approval_key),
  playRobotSound: sound => sounds.push(sound)
};
vm.runInNewContext(functionLine, context);

const proposalOne = { id: 1, approval_key: "competition:first", status: "pending" };
context.noticeNewApprovals([proposalOne]);
assert.deepEqual(shown, ["competition:first"], "The first pending proposal should open the approval popup.");

context.noticeNewApprovals([proposalOne]);
assert.equal(shown.length, 1, "A routine refresh must not reopen the same pending proposal.");

context.noticeNewApprovals([]);
assert.equal(context.lastPendingApprovalKeys.size, 0, "An empty queue must clear the remembered pending keys.");

const proposalAfterReset = { id: 1, approval_key: "competition:after-reset", status: "pending" };
context.noticeNewApprovals([proposalAfterReset]);
assert.deepEqual(
  shown,
  ["competition:first", "competition:after-reset"],
  "A new proposal must trigger the popup after reset even when the database reuses its row ID."
);
assert.deepEqual(sounds, ["attention"], "A newly arrived proposal after reset should trigger the attention sound.");

console.log("Demo approval notification regression passed: first proposal, duplicate refresh, empty queue/reset, and new proposal with a reused database ID.");
