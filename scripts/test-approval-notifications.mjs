import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile("src/demo-business.js", "utf8");
const start = source.indexOf("function noticeNewApprovals(");
const end = source.indexOf("\n\nfunction closeModal", start);
assert.notEqual(start, -1, "approval notification function must exist");
assert.notEqual(end, -1, "approval notification function must have a clear boundary");

const notificationFunction = source.slice(start, end);
const shown = [];
const sounds = [];
const notify = new Function(
  "showApprovalPopup",
  "playRobotSound",
  "let lastPendingApprovalKeys=null; " + notificationFunction + "; return noticeNewApprovals;"
)((approval) => shown.push(approval.approval_key), (sound) => sounds.push(sound));

notify([]);
notify([{ id: 1, approval_key: "competition:first", status: "pending" }]);
assert.deepEqual(shown, ["competition:first"], "a newly pending proposal should open the approval popup");
notify([{ id: 1, approval_key: "competition:first", status: "pending" }]);
assert.equal(shown.length, 1, "the same pending proposal must not repeatedly reopen the popup");

notify([]);
notify([{ id: 1, approval_key: "competition:after-reset", status: "pending" }]);
assert.deepEqual(
  shown,
  ["competition:first", "competition:after-reset"],
  "a new proposal must be detected after reset even when its numeric ID is reused"
);

notify([
  { id: 1, approval_key: "competition:after-reset", status: "pending" },
  { id: 2, approval_key: "competition:second", status: "pending" }
]);
assert.equal(shown.at(-1), "competition:second", "a second new proposal should also trigger the popup");
assert.ok(sounds.length >= 2, "new proposals should play the attention sound");

console.log("Approval popup notification regression tests passed.");
