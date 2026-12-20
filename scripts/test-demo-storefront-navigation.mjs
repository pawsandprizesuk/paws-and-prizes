import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const demo = await readFile(new URL("../src/demo-business.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

// The owner must be able to open the separate, read-only demo storefront
// directly from the simulator on mobile or desktop.
assert.match(
  demo,
  /<a class="btn" href="\/demo-competitions" target="_blank" rel="noopener">View demo shop ↗<\/a>/,
  "Simulator HQ must expose a direct View demo shop link."
);
assert.match(
  worker,
  /if \(path === "\/demo-competitions" && method === "GET"\)/,
  "Worker must serve the authenticated demo storefront route."
);
assert.match(
  worker,
  /if \(path === "\/api\/demo-competitions" && method === "GET"\)/,
  "Demo storefront must read the existing simulator competition feed."
);
assert.match(
  worker,
  /Checkout preview only — no customer details are collected, no ticket numbers are allocated and no payment is taken\./,
  "Demo storefront checkout must remain preview-only and must not allocate real tickets."
);

console.log("Demo storefront navigation and preview-only safety checks passed.");
