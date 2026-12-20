import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const simulator = await readFile(new URL("../src/demo-business.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const storefront = await readFile(new URL("../competitions.html", import.meta.url), "utf8");

assert.match(simulator, /href="\/demo-competitions"[^>]*>View demo shop/,
  "Simulator HQ must provide a direct link to the demo shop.");
assert.match(worker, /path === "\/demo-competitions" && method === "GET"[\s\S]{0,180}Response\.redirect\(new URL\("\/competitions\.html"/,
  "The demo shop route must open the shared competitions storefront.");
assert.match(worker, /path === "\/api\/demo-competitions" && method === "GET"/,
  "The demo shop API must remain read-only.");
assert.match(storefront, /fetch\(['"]\/api\/demo-competitions['"]/,
  "The storefront must load its demo competition feed.");

console.log("Demo shop navigation and read-only storefront checks passed.");
