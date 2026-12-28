import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const demo = readFileSync(new URL("../src/demo-business.js", import.meta.url), "utf8");
const registry = readFileSync(new URL("../src/robot-registry.js", import.meta.url), "utf8");
const admin = worker.slice(worker.indexOf("function dashboardPage()"));
const loginPage = readFileSync(new URL("../login.html", import.meta.url), "utf8");
const accountPage = readFileSync(new URL("../account.html", import.meta.url), "utf8");

const requiredTestRoutes = [
  'path === "/api/test/register"',
  'path === "/api/test/login"',
  'path==="/api/test/logout"',
  'path==="/api/test/me"',
  'path==="/api/test/wallet"',
  'path==="/api/test/competitions"',
  'path==="/api/test/orders"'
];
for (const route of requiredTestRoutes) assert.ok(worker.includes(route), "Private practice route missing: " + route);

assert.ok(worker.includes('path === "/api/test/register" && method === "POST"') &&
  worker.includes('path === "/api/test/login" && method === "POST"') &&
  worker.includes('path==="/api/test/logout"&&method==="POST"'),
  "Private tester registration, sign-in and sign-out API routes must be present.");
assert.ok(loginPage.includes('fetch("/api/test/login"') && loginPage.includes('location.href="/account.html"'),
  "The customer sign-in screen must use the private tester login and open the account page.");
assert.ok(accountPage.includes('fetch("/api/test/me")') && accountPage.includes('fetch("/api/test/wallet")') &&
  accountPage.includes('fetch("/api/test/competitions")') && accountPage.includes('fetch("/api/test/orders")') &&
  accountPage.includes('fetch("/api/test/logout"'),
  "The account page must connect to private identity, wallet, practice shop, order history and sign-out.");
assert.ok(accountPage.includes("Buy with practice credit") && accountPage.includes("Practice order #") &&
  accountPage.includes("Tickets: ") && accountPage.includes("fictional practice checkout"),
  "The private account screen must let testers place fictional orders and view allocated ticket numbers.");

assert.ok(worker.includes("test_members") && worker.includes("test_sessions") &&
  worker.includes("test_wallet_accounts") && worker.includes("test_wallet_ledger"),
  "Practice identities, sessions and fictional wallet must use their dedicated tables.");
assert.ok(worker.includes("Each private tester receives £100 in fictional practice credit."),
  "New private testers must receive the disclosed opening practice balance.");
assert.ok(worker.includes("A personal invitation from the Paws & Prizes owner is required.") &&
  worker.includes("used_at IS NULL") && worker.includes("revoked_at IS NULL") &&
  worker.includes("expires_at>?"),
  "Practice registration must require an unexpired, unused, unrevoked personal invitation.");
assert.ok(worker.includes("UPDATE test_invites SET used_at=CURRENT_TIMESTAMP"),
  "Practice invitations must be consumed once during registration.");

const publicShop = worker.slice(worker.indexOf('if (path === "/api/competitions" && method === "GET")'), worker.indexOf("// Everything below this point is private admin API."));
const practiceShop = worker.slice(worker.indexOf('if(path==="/api/test/competitions"&&method==="GET")'), worker.indexOf('if(path==="/api/test/orders"'));
assert.ok(publicShop.includes("mode.setting_value='live'") && publicShop.includes("c.status='live'"),
  "The public competition feed must remain unavailable until the owner explicitly switches the site to live.");
assert.ok(practiceShop.includes('mode?.setting_value==="live"') &&
  practiceShop.includes("Private practice checkout is disabled while the public site is live.") &&
  practiceShop.includes("test_order_tickets"),
  "The private practice shop must be blocked in live mode and count only private practice tickets.");
const checkoutIsolation = worker.slice(worker.indexOf('if(path==="/api/test/orders"'), worker.indexOf('if(path==="/api/test/pets"'));
assert.ok(!checkoutIsolation.includes("INSERT INTO competition_entries") && !checkoutIsolation.includes("INSERT INTO orders") &&
  !checkoutIsolation.includes("finance_transactions"),
  "Private practice checkout must never write into live customer orders, entries or business finance.");

const checkout = worker.slice(worker.indexOf('if(path==="/api/test/orders"'), worker.indexOf('if(path==="/api/test/pets"'));
assert.ok(checkout.includes('mode?.setting_value==="live"') &&
  checkout.includes("Private practice checkout is disabled while the public site is live."),
  "Practice checkout must fail closed when the site is in live mode.");
assert.ok(checkout.includes("test_wallet_accounts") && checkout.includes("test_wallet_ledger") &&
  checkout.includes("test_orders") && checkout.includes("test_order_items") &&
  checkout.includes("test_order_tickets"),
  "Practice checkout must debit fictional funds and record practice orders, items and tickets.");
assert.ok(checkout.includes("env.DB.batch(statements)") && checkout.includes("idempotencyKey"),
  "Practice checkout must commit as a batch and protect retries with an idempotency key.");
assert.ok(checkout.includes("balance_pence>=?") && checkout.includes("occupied.size+item.quantity>limit") &&
  checkout.includes("Ticket allocation is busy"),
  "Practice checkout must check funds and available ticket stock before completing an order.");
assert.ok(checkout.includes("Private practice purchase — fictional funds only"),
  "Practice wallet history must clearly label fictional purchases.");

const inviteAdmin = worker.slice(worker.indexOf("if (adminTestInvites)"), worker.indexOf("if (adminTestWallets)"));
assert.ok(inviteAdmin.includes("validSession") === false,
  "Invitation route is expected to sit inside the already authenticated admin router, not add a second session check.");
assert.ok(inviteAdmin.includes("Single-use invitation for this email address") &&
  inviteAdmin.includes("expires in 7 days") && inviteAdmin.includes("action==="),
  "Owner invitation management must provide expiring single-use invites and revocation.");
const walletAdmin = worker.slice(worker.indexOf("if (adminTestWallets)"), worker.indexOf("if (adminLaunch)"));
assert.ok(walletAdmin.includes("test_wallet_accounts") && walletAdmin.includes("test_wallet_ledger") &&
  walletAdmin.includes("DEMO ONLY") && walletAdmin.includes("amount > 100000"),
  "Owner wallet controls must adjust only capped fictional practice balances and record a ledger.");

assert.ok(worker.includes('path === "/api/admin/demo/state" && method === "GET"') &&
  worker.includes('path === "/api/admin/demo/control" && method === "POST"') &&
  worker.includes("validSession(request, env.SESSION_SECRET)"),
  "Robot HQ simulator state and controls must be owner-session protected.");
assert.ok(demo.includes("if(!s.ownerStarted || s.status!==\"running\" || trialExpired)") &&
  demo.includes("export async function demoScheduledTick") &&
  demo.includes("DELETE FROM pp_demo_state") && demo.includes("DELETE FROM pp_demo_events"),
  "Simulator must remain owner-started, pause-aware, scheduled safely and reset only on explicit owner action.");
assert.ok(demo.includes("pp_demo_tasks") && demo.includes("pp_demo_events") &&
  demo.includes("robot_handoff") && registry.includes("export const ROBOT_ROLES"),
  "Robot tasks, handoffs and role definitions must be present for auditable simulator activity.");

const socialPack = demo.slice(demo.indexOf("async function createSocialPack"), demo.indexOf("async function ensureNextCompetitionDraft"));
assert.ok(socialPack.includes("Facebook") && socialPack.includes("Instagram") &&
  socialPack.includes("TikTok") && socialPack.includes("YouTube") &&
  socialPack.includes("awaiting_content_approval") && socialPack.includes("approval_requested"),
  "Social robot must create four channel-specific mock posts and send them for owner approval, never publish live.");
const competitionDraft = demo.slice(demo.indexOf("async function createCompetitionDraft"), demo.indexOf("async function createSocialPack"));
assert.ok(competitionDraft.includes("awaiting_owner_review") && competitionDraft.includes("pp_demo_approvals"),
  "Competition robot must create a draft and approval request, not publish a competition itself.");
assert.ok(demo.includes("const work = [") && demo.includes('"ticket_engine"') &&
  demo.includes('"payment_reconciliation"') && demo.includes('"draw_integrity"') &&
  demo.includes('"prize_fulfilment"') && demo.includes('"privacy"') &&
  demo.includes('"reporting"'),
  "The simulator must create auditable work records for the key operating teams.");
assert.ok(demo.includes('INSERT OR IGNORE INTO pp_demo_tasks') && demo.includes('await db.batch(taskWrites)'),
  "Robot work must be written to the demo task register in bounded batches.");
assert.ok(demo.includes("finance-loss-recovery") && demo.includes("Negative simulated operating result detected"),
  "Finance robot must open a recovery task and alert when simulated trading falls below break-even.");
assert.ok(demo.includes("INSERT OR IGNORE INTO pp_demo_posts") && demo.includes("INSERT OR IGNORE INTO pp_demo_approvals") && demo.includes("Four platform-specific social drafts are ready for your approval") && demo.includes("awaiting_owner_approval"),
  "Marketing/social work must create four platform-specific mock-post records and a pending owner approval hand-off.");

assert.ok(worker.includes('path === "/api/demo-competitions" && method === "GET"') &&
  worker.includes("Read-only demo storefront feed"),
  "Demo storefront feed must remain read-only.");
assert.ok(worker.includes('const PLATFORM_LAUNCH_READY = false'),
  "Public launch must remain locked during private practice testing.");

const calculatorKeys = [
  "default_comp_marketing_cost","default_comp_operating_cost","default_comp_fee_rate",
  "default_comp_order_fee","default_comp_average_order","default_comp_paw_rate",
  "default_comp_target_sales","default_comp_target_margin"
];
for (const key of calculatorKeys) assert.ok(worker.includes(key), "Saved calculator default missing: " + key);
assert.ok(worker.includes('id="sDefaultAds"') && worker.includes('id="sDefaultOperating"') &&
  worker.includes('id="sDefaultTargetSurplus"'),
  "Owner settings must expose saved advertising, operating and target-surplus assumptions.");
assert.ok(worker.includes('id="cMarketing" type="hidden"') &&
  worker.includes('default_comp_marketing_cost??0'),
  "Organic promotion must default to zero and paid advertising must come from saved owner settings.");
assert.ok(worker.includes('default_comp_target_margin??0') &&
  worker.includes('default_comp_average_order??2'),
  "New competition planning defaults must use zero target surplus and two tickets per order unless the owner changes them.");
assert.ok(worker.includes('(revenue-fees-marketing-operating-extra)*(1-pawRate)') &&
  worker.includes('revenue-prizeCost-fees-marketing-operating'),
  "Paid advertising must be included in prize affordability and profit forecasts.");
assert.ok(worker.includes('"default_comp_marketing_cost","default_comp_operating_cost","default_comp_fee_rate"'),
  "Owner settings API must allow saved calculator defaults.");

console.log("Private practice contract checks passed: invitations, fictional wallets, isolated checkout, ticket allocation, owner controls, simulator safety and robot audit trail.");
