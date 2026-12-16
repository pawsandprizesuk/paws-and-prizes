import assert from "node:assert/strict";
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
console.log("Workforce contract validation passed: 12 complete robot roles, with duties, inputs, outputs, permissions, escalation paths, partners, cadence and checks.");
