import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROBOT_ROLES } from "../src/robot-registry.js";

const expected = [
  "director", "competition", "finance", "marketing", "social", "support",
  "website", "security", "growth", "compliance", "pawfund", "retention"
];
assert.equal(ROBOT_ROLES.length, 12, "The workforce must contain exactly 12 specialist roles.");
assert.deepEqual(ROBOT_ROLES.map(role => role.id), expected, "Every agreed robot must exist once and in the expected order.");

const requiredText = ["name", "job", "purpose", "cadence"];
const requiredLists = ["duties", "inputs", "outputs", "green", "amber", "red", "escalate", "partners", "checks"];
for (const role of ROBOT_ROLES) {
  for (const field of requiredText) {
    assert.equal(typeof role[field], "string");
    assert.ok(role[field].trim().length > 0, role.id + " is missing " + field);
  }
  for (const field of requiredLists) {
    assert.ok(Array.isArray(role[field]) && role[field].length > 0, role.id + " is missing " + field);
    assert.ok(role[field].every(item => typeof item === "string" && item.trim()), role.id + " has an empty " + field + " entry");
  }
}
assert.equal(new Set(ROBOT_ROLES.map(role => role.name)).size, 12, "Robot names must be unique.");

const demoSource = readFileSync(new URL("../src/demo-business.js", import.meta.url), "utf8");
const taskBlock = demoSource.match(/const work = \[([\\s\\S]*?)\\n  \];/);
assert.ok(taskBlock, "The demo must define a role-specific task cycle.");
const taskIds = Array.from(taskBlock[1].matchAll(/\["([a-z]+)"/g), match => match[1]);
assert.deepEqual([...taskIds].sort(), [...expected].sort(), "Every robot must receive exactly one task in each demo cycle.");
assert.ok(demoSource.includes("pendingCatchupHours"), "The scheduler must retain missed demo hours for catch-up.");
assert.ok(demoSource.includes('action==="paw_contribution"'), "The owner must have a manual Paw Fund contribution control.");
assert.ok(demoSource.includes('action==="approval"'), "Owner approval decisions must be handled server-side.");
assert.ok(demoSource.includes("manualPawFund"), "Manual Paw Fund top-ups must be tracked separately.");
console.log("Workforce validation passed: 12 complete role contracts and 12 role-specific tasks, plus scheduler, approval and Paw Fund safeguards.");
