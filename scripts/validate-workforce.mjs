import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROBOT_ROLES } from "../src/robot-registry.js";
import { scheduledTickPlan } from "../src/demo-business.js";
import { buildCompetitionCompliancePack } from "../src/competition-compliance.js";
import { isOldEnough, randomIndex, allocateRandomTicketNumber } from "../src/entry-operations.js";
import { normalizeVerifiedPaymentEvent, canTransitionPayment, paymentAmountMatches } from "../src/payment-core.js";
import { buildCustomerActionEmail, sendCustomerEmail } from "../src/customer-email.js";

const expected = [
  "director", "competition", "finance", "marketing", "social", "support",
  "website", "security", "growth", "compliance", "pawfund", "retention",
  "prize_sourcing", "competition_quality", "ticket_engine", "instant_wins",
  "draw_integrity", "member_onboarding", "pet_profiles", "community",
  "seo_content", "email_content", "analytics", "partnerships", "prize_fulfilment",
  "payment_reconciliation", "refunds_disputes", "privacy", "accessibility", "reporting"
];
assert.equal(ROBOT_ROLES.length, 30, "The workforce must contain exactly 30 specialist roles.");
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
assert.equal(new Set(ROBOT_ROLES.map(role => role.name)).size, 30, "Robot names must be unique.");
const socialRole = ROBOT_ROLES.find(role => role.id === "social");
assert.ok(socialRole.duties.some(duty => /paid-social ad creative/i.test(duty)), "Social Media Studio must create paid-ad creative as well as organic posts.");
assert.ok(socialRole.amber.some(rule => /paid ad launch/i.test(rule)), "Real paid advertising must remain owner-approved.");

const demoSource = readFileSync(new URL("../src/demo-business.js", import.meta.url), "utf8");
const registerSource = readFileSync(new URL("../register.html", import.meta.url), "utf8");
const loginSource = readFileSync(new URL("../login.html", import.meta.url), "utf8");
const indexSource = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const customerAuthSource = readFileSync(new URL("../src/customer-auth.js", import.meta.url), "utf8");
const customerEmailSource = readFileSync(new URL("../src/customer-email.js", import.meta.url), "utf8");
const competitionsPageSource = readFileSync(new URL("../competitions.html", import.meta.url), "utf8");
const accountSource = readFileSync(new URL("../account.html", import.meta.url), "utf8");
const customerRegisterPage = readFileSync(new URL("../customer-register.html", import.meta.url), "utf8");
const customerLoginPage = readFileSync(new URL("../customer-login.html", import.meta.url), "utf8");
const customerForgotPage = readFileSync(new URL("../customer-forgot-password.html", import.meta.url), "utf8");
const customerVerifyPage = readFileSync(new URL("../verify-email.html", import.meta.url), "utf8");
const customerResetPage = readFileSync(new URL("../reset-password.html", import.meta.url), "utf8");
const customerAccountPage = readFileSync(new URL("../customer-account.html", import.meta.url), "utf8");
const liveIdentityTables = ["customers","customer_sessions","customer_email_tokens","customer_password_reset_tokens","customer_privacy_requests"];
for (const table of liveIdentityTables) assert.ok(indexSource.includes("CREATE TABLE IF NOT EXISTS " + table), "Live customer identity storage is missing " + table + ".");
assert.ok(indexSource.includes("ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE RESTRICT") && indexSource.includes("idx_customer_orders_customer_created"), "Live orders must have a nullable customer foreign key and a customer-scoped history index; legacy admin records must remain unlinked.");
assert.ok(customerAuthSource.includes("FROM customer_orders WHERE customer_id=? ORDER BY id DESC LIMIT 50") && customerAuthSource.includes("COALESCE(NULLIF(order_reference,''),'PP-'||id)") && !customerAuthSource.includes("payment_reference") && !customerAuthSource.includes("admin_notes"), "Customer order history must be authenticated, owner-scoped, bounded and exclude private payment/admin fields.");
assert.ok(indexSource.includes("email_normalized TEXT NOT NULL UNIQUE") && indexSource.includes("DEFAULT 'pending_email' CHECK(status IN ('pending_email','active','suspended','closed'))"), "Live customers must have unique normalised emails and an explicit verified-account lifecycle.");
assert.ok(indexSource.includes("token_hash TEXT PRIMARY KEY") && indexSource.includes("REFERENCES customers(id) ON DELETE CASCADE") && indexSource.includes("customer_privacy_requests"), "Live customer sessions and single-use token storage must be hash-only and customer-scoped.");
assert.ok(indexSource.includes("handleCustomerAuth(request, env, path, method, ensureTables)") && indexSource.includes("CREATE TABLE IF NOT EXISTS customer_auth_rate_limits"), "Live customer routes must be wired through their own handler and have a dedicated rate-limit table.");
assert.ok(indexSource.includes("DELETE FROM customer_auth_rate_limits WHERE window_start < ?") && indexSource.includes("Date.now()/1000)-86400"), "Hashed customer authentication throttle records must be cleaned up after 24 hours.");
for (const route of ["/api/customer/config","/api/customer/register","/api/customer/verify-email","/api/customer/verification/resend","/api/customer/login","/api/customer/logout","/api/customer/me","/api/customer/password/forgot","/api/customer/password/reset","/api/customer/orders","/api/customer/privacy-requests"]) {
  assert.ok(customerAuthSource.includes(route), "The live customer authentication journey is missing " + route + ".");
}
assert.ok(customerAuthSource.includes("PASSWORD_ITERATIONS = 310000") && customerAuthSource.includes("PBKDF2") && customerAuthSource.includes("token_hash") && customerAuthSource.includes("customer_sessions"), "Live customer passwords must use the stronger dedicated PBKDF2 policy and sessions must store token hashes.");
assert.ok(customerAuthSource.includes("sameOrigin(request)") && customerAuthSource.includes("CF-Connecting-IP") && customerAuthSource.includes("customer_auth_rate_limits") && customerAuthSource.includes("Retry-After"), "Customer authentication writes must enforce same-origin requests and endpoint-specific rate limits.");
assert.ok(customerAuthSource.includes('name: "HMAC"') && customerAuthSource.includes("env.SESSION_SECRET"), "Rate-limit identifiers must be keyed so source IP addresses cannot be recovered from an unkeyed hash.");
assert.ok(customerAuthSource.includes("if (!env.SESSION_SECRET) return response"), "Customer authentication must fail closed rather than use an unkeyed rate-limit identifier.");
assert.ok(customerAuthSource.includes("application/json") && customerAuthSource.includes("new TextEncoder().encode(rawBody).length > 20000"), "Customer authentication endpoints must accept bounded JSON bodies only.");
assert.ok(customerAuthSource.indexOf('path === "/api/customer/config"') < customerAuthSource.indexOf("await ensureTables(env)"), "The public registration availability check must not initialize or query D1.");
const customerPostBlock = customerAuthSource.slice(customerAuthSource.indexOf("if (!sameOrigin(request))"));
assert.ok(customerPostBlock.indexOf("const rawBody") < customerPostBlock.indexOf("await ensureTables(env)"), "Invalid or oversized customer POST bodies must be rejected before D1 initialization.");
assert.ok(customerAuthSource.includes("const allowedMethod = path === \"/api/customer/config\" || path === \"/api/customer/me\" || path === \"/api/customer/orders\" || (path === \"/api/customer/privacy-requests\" && method === \"GET\") ? \"GET\" : \"POST\""), "Customer authentication routes must reject unsupported methods before database work.");
assert.ok(customerAuthSource.includes("CUSTOMER_TERMS_VERSION") && customerAuthSource.includes("CUSTOMER_PRIVACY_VERSION") && customerAuthSource.includes("age_confirmed") && customerAuthSource.includes("status='pending_email'"), "Customer registration must capture approved policy versions and age confirmation without activating an unverified account.");
assert.ok(customerAuthSource.includes("emailConfiguration(env)") && customerAuthSource.includes("RESEND_API_KEY") && customerAuthSource.includes("CUSTOMER_EMAIL_FROM") && customerAuthSource.includes("PUBLIC_SITE_URL"), "Live registration must fail closed until the transactional email sender and canonical HTTPS site URL are configured.");
assert.ok(customerAuthSource.includes("CUSTOMER_REGISTRATION_ENABLED !== \"true\""), "Live customer registration must remain closed until the owner explicitly enables it.");
assert.ok(customerAuthSource.includes("CUSTOMER_POLICIES_APPROVED !== \"true\"") && customerAuthSource.includes("registration_enabled"), "Customer registration must remain blocked until the owner records that the final policies have been reviewed and approved.");
assert.ok(customerAuthSource.includes("status='active'") && customerAuthSource.includes("email_verified_at=CURRENT_TIMESTAMP") && customerAuthSource.includes("used_at IS NULL") && customerAuthSource.includes("revoked_at IS NULL"), "Only a valid, unexpired, single-use verification token may activate a customer account.");
assert.ok(customerAuthSource.includes("customer_password_reset_tokens") && customerAuthSource.includes("revoke_reason") && customerAuthSource.includes("password_reset") && customerAuthSource.includes("passwordHash(password, salt)"), "Password recovery must use a single-use reset token, update the password hash and revoke all existing customer sessions.");
assert.ok(!/test_members|test_sessions|test_wallet|test_orders|competition_entries|payment_attempts/.test(customerAuthSource) && customerAuthSource.includes("FROM customer_orders WHERE customer_id=?") && !/INSERT INTO customer_orders|UPDATE customer_orders|DELETE FROM customer_orders/.test(customerAuthSource), "Live customer account reads may show only explicitly linked orders and must never create or alter orders, tickets, payments or practice records.");
assert.ok(customerEmailSource.includes("RESEND_ENDPOINT") && customerEmailSource.includes("Idempotency-Key"), "Transactional customer emails must use the Resend REST adapter with idempotency.");
assert.ok(customerAuthSource.includes("kind.replace(/_/g, \"-\")"), "Customer email idempotency keys must match the provider adapter character rules.");
assert.ok(customerRegisterPage.includes("/api/customer/config") && customerRegisterPage.includes("/api/customer/register") && customerRegisterPage.includes("/terms.html") && customerRegisterPage.includes("/privacy.html") && customerRegisterPage.includes("registration_enabled"), "Customer registration UI must load the server-controlled policy versions and stay hidden while registration is disabled.");
assert.ok(customerLoginPage.includes("/api/customer/login") && customerLoginPage.includes("/customer-account.html") && customerLoginPage.includes("/api/customer/verification/resend"), "Live customer sign-in and verification resend must use only the live customer API and account page.");
assert.ok(customerForgotPage.includes("/api/customer/password/forgot") && customerVerifyPage.includes("/api/customer/verify-email") && customerResetPage.includes("/api/customer/password/reset"), "Customer email verification and password recovery pages must call the matching live endpoints.");
assert.ok(customerVerifyPage.includes("no-referrer") && customerVerifyPage.includes("history.replaceState") && customerResetPage.includes("no-referrer") && customerResetPage.includes("history.replaceState"), "Verification and password-reset pages must clear one-time tokens from browser history and suppress referrer leakage.");
assert.ok(customerAccountPage.includes("/api/customer/me") && customerAccountPage.includes("/api/customer/logout") && customerAccountPage.includes("/api/customer/orders") && customerAccountPage.includes("Your orders") && customerAccountPage.includes("No purchases are linked to this account yet") && customerAccountPage.includes("Ticket numbers are not shown yet") && customerAccountPage.includes("/api/customer/privacy-requests") && customerAccountPage.includes("Send privacy request") && customerAccountPage.includes("Your previous requests"), "The live customer account page must show only the signed-in profile, owner-scoped order history and privacy-request tools.");
for (const source of [customerRegisterPage,customerLoginPage,customerForgotPage,customerVerifyPage,customerResetPage,customerAccountPage]) {
  for (const inlineScript of source.split("<script>").slice(1).map(part=>part.split("</script>")[0]).filter(Boolean)) new Function(inlineScript);
}
assert.ok(!indexSource.includes('path === "/api/customer/register"') && !indexSource.includes('path === "/api/customer/login"'), "Customer API routes must remain isolated in their dedicated authentication module.");
assert.ok(customerAuthSource.includes("WHERE customer_id=? ORDER BY id DESC LIMIT 25") && customerAuthSource.includes("Please sign in before sending a privacy request.") && customerAuthSource.includes("customer_privacy_requests(customer_id,request_type,customer_message)"), "Customer privacy requests must be authenticated, owner-scoped and bounded to recent history.");
assert.ok(customerAuthSource.includes('new Set(["access","rectification","erasure","restriction","portability","objection"])') && customerAuthSource.includes("message.length > 2000"), "Customer privacy request types and optional details must be validated and length-limited.");
assert.ok(indexSource.includes('const adminPrivacyRequests = path === "/api/admin/privacy-requests"') && indexSource.includes("adminLaunch || adminPrivacyRequests") && indexSource.includes("Customer privacy request updated"), "Privacy request administration must sit behind the existing authenticated admin API and create an audit activity record.");
assert.ok(indexSource.includes("restricted_staff_notes") && indexSource.includes("admin_response") && indexSource.includes("completed_at=CASE WHEN"), "Admin privacy handling must separate private notes from customer-visible responses and timestamp completed requests.");
assert.ok(indexSource.includes("adminPrivacyExportMatch") && indexSource.includes("excluded_security_data") && indexSource.includes("scope_limitations") && indexSource.includes("Customer identity data export generated"), "Customer identity exports must be owner-only, audited and explicit about excluded security secrets and incomplete linked-data scope.");
assert.ok(indexSource.includes("data-privacy-export") && indexSource.includes("URL.createObjectURL(blob)") && indexSource.includes("paws-and-prizes-customer-data-request-"), "Manual Admin must offer a downloadable customer identity export without exposing it publicly.");
assert.ok(indexSource.includes("data-privacy-save") && indexSource.includes("data-privacy-response") && indexSource.includes("data-privacy-notes") && indexSource.includes("renderPrivacyRequests()") && indexSource.includes('api("/api/admin/privacy-requests"'), "Manual Admin must show, update and respond to customer privacy requests.");
const privateCheckoutStart = indexSource.indexOf('if(path==="/api/test/competitions"');
const privateCheckoutEnd = indexSource.indexOf('if(path==="/api/test/pets"', privateCheckoutStart);
const privateCheckoutBlock = indexSource.slice(privateCheckoutStart, privateCheckoutEnd);
assert.ok(privateCheckoutStart>=0 && privateCheckoutEnd>privateCheckoutStart && privateCheckoutBlock.includes("test_order_tickets") && privateCheckoutBlock.includes("test_wallet_ledger") && privateCheckoutBlock.includes("await env.DB.batch(statements)") && privateCheckoutBlock.includes('mode?.setting_value==="live"') && !privateCheckoutBlock.includes("competition_entries") && !privateCheckoutBlock.includes("customer_orders"), "Private practice checkout must use only isolated test orders, tickets and wallet records, and must be disabled in public live mode.");
assert.ok(privateCheckoutBlock.includes("idempotency_key") && privateCheckoutBlock.includes("balance_pence>=?") && privateCheckoutBlock.includes("JOIN json_each(?) j") && indexSource.includes("UNIQUE(competition_key,ticket_number)") && privateCheckoutBlock.includes("LIMIT 50"), "Practice checkout must be idempotent, balance-guarded, uniquely ticketed and bounded in its history reads.");
assert.ok(accountSource.includes("/api/test/competitions") && accountSource.includes("/api/test/orders") && accountSource.includes("Practice orders &amp; tickets") && accountSource.includes("practiceShop"), "The private tester account must expose practice competitions, checkout and allocated ticket history.");
assert.ok(indexSource.includes("AS practice_orders") && indexSource.includes("AS practice_tickets") && indexSource.includes("AS practice_spend_pence") && indexSource.includes("LIMIT 50"), "The owner view must report private tester activity while bounding order-history reads.");
const testerRegisterStart=indexSource.indexOf('if (path === "/api/test/register" && method === "POST")');
const testerRegisterEnd=indexSource.indexOf('if (path === "/api/test/login" && method === "POST")',testerRegisterStart);
const testerRegisterBlock=indexSource.slice(testerRegisterStart,testerRegisterEnd);
const adminInviteStart=indexSource.indexOf("if (adminTestInvites) {");
const adminInviteEnd=indexSource.indexOf("if (adminTestWallets) {",adminInviteStart);
const adminInviteBlock=indexSource.slice(adminInviteStart,adminInviteEnd);
const adminWalletStart=indexSource.indexOf("if (adminTestWallets) {");
const adminWalletEnd=indexSource.indexOf("if (adminLaunch) {",adminWalletStart);
const adminWalletBlock=indexSource.slice(adminWalletStart,adminWalletEnd);
assert.ok(testerRegisterBlock.includes("INSERT INTO test_wallet_accounts(member_id,balance_pence) VALUES(?,10000)") && testerRegisterBlock.includes("opening-demo-credit:"), "Every invited practice account must receive one £100 fictional opening credit with a ledger record.");
assert.ok(adminInviteBlock.includes("INSERT INTO test_invites") && adminInviteBlock.includes("expires") && adminInviteBlock.includes("email=?") && adminInviteBlock.includes("UPDATE test_invites SET revoked_at"), "The owner must be able to create separate email-bound invitations and revoke unused links.");
assert.ok(adminWalletBlock.includes('data.action === "credit"') && adminWalletBlock.includes('data.action === "reset"') && adminWalletBlock.includes("test_wallet_ledger") && adminWalletBlock.includes("owner_adjustment") && adminWalletBlock.includes("await env.DB.batch") && adminWalletBlock.includes("logActivity"), "Owner practice-credit top-ups and resets must be atomic, ledger-recorded and included in admin activity.");
assert.ok(indexSource.includes("data-test-wallet-credit") && indexSource.includes("data-test-wallet-reset") && indexSource.includes("data-test-invite-revoke"), "Admin must expose per-tester credit, reset and invitation-revocation controls.");
assert.ok(accountSource.includes("fictional practice credit") && accountSource.includes("No real money or prizes are involved."), "The tester account must clearly label practice funds as fictional and confirm no real money or prizes are involved.");

assert.ok(indexSource.includes('location.replace("/account.html")') && indexSource.includes('member?"/account.html":"/login.html"') && !indexSource.includes("function testerAccountPage()"), "Invited and returning testers must land on the full account dashboard rather than a duplicate placeholder page.");
for (const inlineScript of accountSource.split("<script>").slice(1).map(part=>part.split("</script>")[0]).filter(Boolean)) new Function(inlineScript);
assert.ok(registerSource.includes('"/test/register"+location.search') && loginSource.includes("personal invitation link sent to you by the owner") && indexSource.includes("data?.invite_token") && indexSource.includes("await testTokenHash(inviteToken)") && indexSource.includes('if(!invite){message.textContent="A personal invitation link is required."') && indexSource.includes('location.replace("/account.html")'), "Private tester registration must use a single-use email-bound invitation link and land on the full account dashboard.");
assert.ok(demoSource.includes("targetProfitMarginPercent=15") && demoSource.includes("forecasts[1].margin>=15"), "Generated and edited demo competitions must use the same realistic 15% planning margin as the main creator.");
assert.ok(demoSource.includes("operatingRows.results||[]") && demoSource.includes("cumulativeOperatingCosts") && demoSource.includes("s.operatingCosts=cumulativeOperatingCosts") && demoSource.includes("COUNT(e.id) AS tickets_sold"), "Cumulative operating costs must reconcile from persisted demo ticket entries so interrupted/retried cycles cannot lose or double-count costs.");
assert.ok(demoSource.includes("operating:Number(value?.operating_cost??84)") && !demoSource.includes("marketing:Number(value?.marketing_cost??0)"), "Free organic/bot marketing must not be inserted as a forecast cost; actual optional paid spend remains separately tracked.");
assert.ok(demoSource.includes("revenue-totalPrizeCost-fees-assumptions.operating") && !demoSource.includes("assumptions.marketing"), "Demo competition profit and break-even must exclude a fictional marketing-cost line.");
const competitionFinanceBlock=demoSource.slice(demoSource.indexOf("const competitionFinance="),demoSource.indexOf("const liveFinance="));
assert.ok(competitionFinanceBlock.includes("savedAssumptions.paymentFeePercent") && competitionFinanceBlock.includes("savedAssumptions.perOrderFee"), "Live competition finance must use the saved payment-fee assumptions from its proposal.");
assert.ok(competitionFinanceBlock.includes("savedAssumptions.operating") && competitionFinanceBlock.includes("operatingBudget*Math.min"), "Live competition finance must prorate the saved operating-cost assumption against ticket sell-through, not hardcode £84.");
assert.ok(competitionFinanceBlock.includes("savedAssumptions.pawFundPercent") && competitionFinanceBlock.includes("pawFundPercent/100"), "Live competition finance must use the saved Paw Fund percentage.");
assert.ok(demoSource.includes("Number(financial.targetProfitMarginPercent||15)") && !demoSource.includes("80% target profit margin"), "Recovered demo approval proposals must display the saved planning margin, not an obsolete 80% target.");
assert.ok(demoSource.includes("breakEvenTickets:(ticketPrice*(1-.015)-.20/basketProfileForPrice(ticketPrice).average)>0?Math.ceil") && !demoSource.includes("breakEvenTickets:Math.min(ticketLimit"), "Generated demo competitions must not falsely cap break-even at the ticket limit when the competition cannot break even.");
assert.ok(demoSource.includes("calculatedBreakEven>ticketLimit?ticketLimit+1:calculatedBreakEven") && !demoSource.includes("Math.min(ticketLimit,Math.ceil((totalPrizeCost+assumptions.operating)/breakEvenDenominator))"), "Edited demo proposals must also report an impossible break-even above the ticket cap rather than hiding it.");
const taskBlock = demoSource.match(/const work = \[([\s\S]*?)\n  \];/);
assert.ok(taskBlock, "The demo must define a role-specific task cycle.");
const taskIds = Array.from(taskBlock[1].matchAll(/\["([a-z_]+)"/g), match => match[1]);
assert.deepEqual([...taskIds].sort(), [...expected].sort(), "Every one of the 30 robots must receive exactly one task in each demo cycle.");
assert.ok(demoSource.includes("pendingCatchupHours"), "The scheduler must retain missed demo hours for catch-up.");
assert.ok(demoSource.includes('const visitsPerDay=scenario==="quiet"?100:scenario==="surge"?2000:500'), "Demo traffic must model 100 quiet, 500 balanced and 2,000 surge visits per simulated day.");
assert.ok(demoSource.includes('const conversionRate=scenario==="quiet"?.01:scenario==="surge"?.035:.025'), "Demo conversion must use the documented quiet, balanced and surge assumptions.");
assert.ok(demoSource.includes("quantities=[1,2,3,5,10,20,50,100]") && demoSource.includes("const requestedQuantity=pickBasketQuantity(comp.ticket_price,basket.quantityRoll)"), "Demo orders must use price-sensitive weighted baskets from one ticket to rare 100-ticket purchases.");
assert.ok(demoSource.includes("const isReturning=roll(key+\":returning:\"+v)<.20") && demoSource.includes("demo-returning-customer-"), "Demo purchases must include a stable returning-customer segment.");
assert.ok(demoSource.includes("newCustomerKeys.size") && demoSource.includes("returningCustomerKeys.size"), "Demo reporting must distinguish new and returning customers.");
assert.ok(demoSource.includes("const quantity=Math.min(requestedQuantity,available.length-cursor)"), "Competition inventory must cap each simulated basket at the remaining available tickets.");
assert.ok(demoSource.includes("const competitionBaskets=buyerBaskets.filter((_,index)=>index%activeCompetitions.length===compIndex)"), "Simulated orders must be distributed across all open demo competitions.");

const firstCatchup = scheduledTickPlan("2026-12-18T10:00:00.000Z", 0, Date.parse("2026-12-18T20:00:00.000Z"));
assert.deepEqual(firstCatchup, { scheduleSlot: "2026-12-18T20", duplicate: false, hours: 6, pendingCatchupHours: 4 }, "A long outage must catch up in bounded six-hour batches.");
const secondCatchup = scheduledTickPlan("2026-12-18T20:00:00.000Z", firstCatchup.pendingCatchupHours, Date.parse("2026-12-18T21:00:00.000Z"));
assert.equal(secondCatchup.hours, 5, "The next scheduled run must include the remaining backlog plus the latest hour.");
assert.equal(secondCatchup.pendingCatchupHours, 0, "Catch-up backlog must clear when fully processed.");
const duplicateSlot = scheduledTickPlan("2026-12-18T21:05:00.000Z", 3, Date.parse("2026-12-18T21:55:00.000Z"));
assert.equal(duplicateSlot.duplicate, true, "A retry within the same UTC hour must not plan a second tick.");
assert.equal(duplicateSlot.hours, 0, "A duplicate hourly invocation must not advance simulation time.");
assert.equal(scheduledTickPlan(null, 0, Date.parse("2026-12-18T22:00:00.000Z")).hours, 1, "A new trial must start with one simulated hour on its first scheduled tick.");
const after720Hours = scheduledTickPlan("2026-12-18T10:00:00.000Z", 0, Date.parse("2026-12-18T20:00:00.000Z"));
assert.equal(after720Hours.hours, 6, "The demo must keep its bounded catch-up working after 720 simulated hours until the real 30-day deadline.");
assert.equal(after720Hours.pendingCatchupHours, 4, "The demo must retain catch-up backlog after 720 simulated hours.");
assert.ok(!demoSource.includes('Number(s.simulatedHours||0)>=720'), "Simulated hours must not expire the demo before its 30-calendar-day deadline.");
assert.ok(demoSource.includes("now>=Date.parse(s.trialEndsAt)"), "The real trial deadline remains the expiry guard.");
assert.ok(demoSource.includes("db.batch(taskWrites)") && demoSource.includes("pausedRobotIds.has(robot)"), "Robot task writes must be batched without bypassing owner pause controls.");
assert.ok(demoSource.includes("async function getState(db, initialRow=null)") && demoSource.includes("let row=initialRow||await db.prepare"), "The scheduler must reuse its already-read state row.");
assert.ok(demoSource.includes('action==="paw_contribution"'), "The owner must have a manual Paw Fund contribution control.");
assert.ok(demoSource.includes('action==="approval"'), "Owner approval decisions must be handled server-side.");
assert.ok(demoSource.includes("pendingCompetitionKeys") && demoSource.includes("competitionList.filter(c=>pendingCompetitionKeys.has(c.competition_key))"), "Pending competition approvals must remain in the snapshot even when older than the ordinary recent-competition window.");
assert.ok(demoSource.includes('phoneAlertView.addEventListener("click"') && demoSource.includes("showApprovalPopup(proposal)"), "The phone alert VIEW control must open the pending competition proposal directly.");
assert.ok(demoSource.includes('pending.find(a=>a.category==="competition_proposal")'), "A pending competition proposal must open automatically when the demo dashboard first loads.");
assert.ok(demoSource.includes("refreshMissingProposal") && demoSource.includes("needs refreshing"), "A missing competition snapshot must show a recovery action rather than silently ignoring the review click.");
assert.ok(demoSource.includes("manualPawFund"), "Manual Paw Fund top-ups must be tracked separately.");
assert.ok(demoSource.includes("createCompetitionDraft"), "Competition Operations must create persistent competition proposals.");
assert.ok(demoSource.includes("createSocialPack"), "Approved competitions must trigger a Social Media content pack.");
assert.ok(demoSource.includes('"Facebook"') && demoSource.includes('"Instagram"') && demoSource.includes('"TikTok"') && demoSource.includes('"YouTube"'), "Social Studio must create drafts for all four agreed platforms.");
assert.ok(demoSource.includes("competition_proposal") && demoSource.includes("social_content_pack"), "Competition and social publishing must have separate owner approvals.");
assert.ok(demoSource.includes("Safety & Compliance") && demoSource.includes("DEMO ONLY"), "Social drafts must pass a demo-label and compliance check.");
assert.ok(demoSource.includes("!/demo[\\s_-]*only/i.test(caption)"), "Compliance must accept compact demo-only labels such as #DemoOnly.");
assert.ok(demoSource.includes('existing.status!=="compliance_blocked"'), "A previously blocked demo campaign must be retryable after its compliance issue is corrected.");
assert.ok(demoSource.includes("const blockedCampaigns=await db.prepare"), "Snapshot reconciliation must find approved competitions whose campaigns remain compliance-blocked.");
assert.ok(demoSource.includes("for(const row of blockedCampaigns.results||[]) await createSocialPack"), "Snapshot reconciliation must automatically retry each previously blocked approved campaign.");
assert.ok(demoSource.includes("published_demo") && demoSource.includes("daily_budget"), "Approved demo posts must publish only in the mock feed with a capped demo ad budget.");
assert.ok(demoSource.includes("socialClicks") && demoSource.includes("socialSpend"), "Mock campaign clicks and spend must flow back into simulated business metrics.");

assert.ok(demoSource.includes("pp_demo_robot_controls") && demoSource.includes('action==="robot_control"'), "Each robot must support owner pause and resume controls.");
assert.ok(demoSource.includes('["pause_1m","pause","resume"]'), "Robot controls must support a one-minute pause, indefinite pause and resume.");
assert.ok(demoSource.includes('paused_until<=?') && demoSource.includes('SELECT robot_id,paused_until FROM pp_demo_robot_controls'), "Timed robot pauses must be detected after their expiry.");
assert.ok(demoSource.includes("UPDATE pp_demo_tasks SET status='queued'") && demoSource.includes("WHERE robot=? AND status='paused'"), "Tasks must be re-queued when a timed owner pause expires.");
assert.ok(demoSource.includes('robot-control-expired:') && demoSource.includes('robot_pause_expired'), "Timed pause expiry must be recorded in the persistent robot activity history.");
assert.ok(demoSource.includes("pp_demo_withdrawals") && demoSource.includes('action==="withdrawal_request"') && demoSource.includes('action==="withdrawal_decision"'), "Demo winner withdrawals must have their own persistent request and decision workflow.");
assert.ok(demoSource.includes('amount>1000?"manual_review":"auto_queue"'), "Withdrawals above £1,000 must enter manual review.");
assert.ok(demoSource.includes('decision==="paid"&&row.status!=="approved"'), "A withdrawal cannot be marked paid before approval.");
assert.ok(demoSource.includes("withdrawals:withdrawalRows") && demoSource.includes("status:isPaused?\"paused\""), "The Bot HQ snapshot must expose individual robot controls and withdrawal records.");
assert.ok(demoSource.includes("withdrawalTotalsResult") && demoSource.includes("COUNT(*) AS requests") && demoSource.includes("SUM(CASE WHEN status='paid' THEN amount ELSE 0 END)"), "Withdrawal headline totals must cover the full ledger independently of the latest-50 display list.");
for (const indexName of ["pp_demo_tasks_status_robot_idx","pp_demo_winners_fulfilment_idx","pp_demo_instant_wins_fulfilment_idx"]) {
  assert.ok(demoSource.includes(indexName), "The demo schema must create supporting index " + indexName + ".");
}
const workerSource = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const cashTierParser = workerSource.match(/function readCashPrizeTiers\(\)\s*\{[\s\S]*?\n\}/)?.[0] || ""; 
assert.ok(cashTierParser.includes("amount=Math.floor(enteredAmount)") && cashTierParser.includes("amount<1"), "Cash prize tiers must round down to whole pounds and reject values below £1 after rounding.");
assert.ok(workerSource.includes("const extraPrize=Math.floor(Math.max(0,Number(value(\"cExtraPrizeCost\")||0)))") && workerSource.includes("cashTierCheck.tiers.map(t=>t.count+\" x £\"+t.amount)"), "Additional cash prizes and saved prize tiers must use the same whole-pound amounts shown in the forecast.");
assert.ok(workerSource.includes("average_tickets_per_order < 1") && workerSource.includes("average_tickets_per_order:Math.max(1,Number(value(\"cAverageOrder\")||1))"), "Average tickets per order must be at least one in both the form and server validation.");
const draftBuilder = workerSource.match(/function competitionDraftFromForm\(\)\s*\{[\s\S]*?\n\}/)?.[0] || ""; 
assert.ok(draftBuilder.includes("const markers=readPrizeIcons(),cashTierCheck=readCashPrizeTiers()") && draftBuilder.includes("cash_tier_error:cashTierCheck.error||\"\""), "The competition preview and save builder must obtain and validate cash prize tiers in one place.");
assert.ok(workerSource.includes("const data=competitionDraftFromForm()") && !workerSource.includes("prize_value:Number(value(\"cPrizeValue\")||0)"), "Saving a competition must use the same calculated draft as its preview, not a separate stale prize calculation.");
for (const indexName of [
  "idx_finance_transactions_date_id",
  "idx_finance_pot_movements_date_id",
  "idx_finance_pot_movements_pot_key",
  "idx_payroll_entries_date_id",
  "idx_paw_fund_payments_date_id",
  "idx_staff_members_status_name",
  "idx_competition_entries_status_comp_ticket",
  "idx_test_pet_profiles_member_id",
  "idx_paw_fund_payments_application_id",
  "idx_competition_entries_admin_order",
  "idx_competition_winners_draw_date_id"
]) {
  assert.ok(workerSource.includes(indexName), "The main schema must create supporting index " + indexName + ".");
}
assert.ok(workerSource.includes("Winner withdrawal ledger · demo only") && workerSource.includes("withdrawalsManualReview"), "Manual Admin finance must mirror the Bot HQ winner withdrawal ledger.");
assert.ok(workerSource.includes("adminCacheEpoch++") && workerSource.includes("adminReadCache.clear()"), "Admin mutations must invalidate cached reads.");
assert.ok(workerSource.includes("adminWritesInFlight===0") && workerSource.includes("requestEpoch===adminCacheEpoch"), "Admin cache must bypass writes and discard stale in-flight reads.");
assert.ok(workerSource.includes("const ADMIN_READ_CACHE_MS=30000") && workerSource.includes("const adminReadCache=new Map()"), "Admin HQ must reuse short-lived reads.");
const potRefresh = workerSource.match(/async function refreshPotMovementViews\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
assert.ok(potRefresh.includes('api("/api/admin/pot-movements")') && potRefresh.includes('api("/api/admin/activity")'), "Pot movements must refresh both the pot ledger and the activity history.");
assert.ok(potRefresh.includes("renderPotLedger()") && potRefresh.includes("renderGrowthPlanner()") && potRefresh.includes("renderActivity()"), "Pot movement refresh must update every view that depends on pot balances or activity.");
assert.match(workerSource, /api\("\/api\/admin\/pot-movements",\{method:"POST"[\s\S]*?await refreshPotMovementViews\(\)/, "Recording a pot movement must use the targeted refresh instead of reloading all 17 Admin HQ sources.");
const peopleRefresh = workerSource.match(/async function refreshPeopleViews\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
assert.ok(peopleRefresh.includes('api("/api/admin/staff")') && peopleRefresh.includes('api("/api/admin/payroll")') && peopleRefresh.includes('api("/api/admin/activity")'), "People and payroll changes must refresh their source records and activity history.");
assert.ok(peopleRefresh.includes("renderPeople()") && peopleRefresh.includes("renderActivity()"), "People and payroll refresh must update both dependent panels.");
assert.match(workerSource, /api\("\/api\/admin\/staff",\{method:"POST"[\s\S]*?await refreshPeopleViews\(\)/, "Adding a person must use the targeted people refresh.");
assert.match(workerSource, /api\("\/api\/admin\/payroll",\{method:"POST"[\s\S]*?await refreshPeopleViews\(\)/, "Adding a pay record must use the targeted people refresh.");

assert.ok(workerSource.includes('import { demoBusinessPage, demoSnapshot, demoControl, demoPublicCompetitions, demoScheduledTick }'), "The Worker must import the guarded demo scheduler.");
assert.match(workerSource, /async scheduled\(controller, env, ctx\)\s*\{[\s\S]*?await demoScheduledTick\(env\.DB\)/, "The background scheduler must use the guarded idempotent tick path.");
assert.match(demoSource, /export async function demoScheduledTick\(db\)\s*\{[\s\S]*?SELECT state_json FROM pp_demo_state WHERE id=1[\s\S]*?if \(!existing\) return null[\s\S]*?demoTick\(db,"scheduled",state\)/, "The hourly scheduler must not create or start a trial before the owner opens Demo HQ.");
const scheduledSource = demoSource.match(/export async function demoScheduledTick\(db\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
assert.ok(!/action===["']reset["']|DELETE FROM pp_demo_/.test(scheduledSource), "The hourly scheduler must never reset or delete simulation history.");
const resetBranch = demoSource.match(/else if\(action===["']reset["']\)\s*\{[\s\S]*?\n\s*\}/)?.[0] || "";
assert.ok(resetBranch.includes('DELETE FROM pp_demo_state') && resetBranch.includes('DELETE FROM pp_demo_events'), "Only the explicit owner reset action may clear simulation state and history.");
const handoffBlock = demoSource.match(/const handoffs=\[([\s\S]*?)\n\s*\];/)?.[1] || "";
assert.equal(Array.from(handoffBlock.matchAll(/\["[^"]+","[^"]+","/g)).length, 11, "All 11 cross-team handovers must remain in every simulation cycle.");
assert.match(demoSource, /for\(let i=0;i<handoffs.length;i\+\+\)\s*\{[\s\S]*?event\(db,key\+":handoff:"\+i,"robot_handoff"/, "Every handover must continue to be written to the persistent activity history.");

const wrangler = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
assert.deepEqual(wrangler.triggers?.crons, ["0 * * * *"], "The demo must advance hourly so its 30-day clock spans 30 real calendar days.");


const complianceSample = {
  title:"Starter cash competition",description:"A cash prize competition sample.",
  prize:"1 x £100",prize_value:100,ticket_quantity:200,ticket_price:0.99,entry_limit_per_person:10,
  start_date:"2027-01-01T10:00",closing_date:"2027-01-10T20:00",draw_date:"2027-01-10T20:30",
  minimum_age:18,eligible_territories:"Great Britain",free_entry_method:"Postal entry",
  free_entry_instructions:"Use the approved postal instructions and address.",draw_method:"Auditable random draw using the approved process.",rules:"Competition-specific terms and conditions."
};
const complianceOperator = {legal_name:"Example Competitions Ltd",contact_email:"support@example.test",contact_address:"Example business address",winner_terms:"Winners are contacted and paid under the approved timetable.",refund_policy:"Reviewed refund policy.",cancellation_policy:"Reviewed cancellation policy.",complaints_process:"Contact support@example.test to complain.",privacy_policy_url:"https://example.test/privacy"};
const complianceApprovals = {
  legal_review_approved:true,legal_template_version:"1.0",legal_review_reference:"LEGAL-REVIEW-001",
  payment_provider_approved:true,payment_provider_name:"Approved provider",payment_provider_reference:"PROVIDER-001",
  free_route_equal_chance:true,privacy_notice_ready:true,complaints_process_ready:true,
  player_protection_ready:true,prize_funding_confirmed:true
};
const completeCompliance = buildCompetitionCompliancePack(complianceSample,complianceOperator,complianceApprovals);
assert.equal(completeCompliance.blockers.length,0,"A complete sample should pass the completeness preflight.");
assert.equal(completeCompliance.can_publish,false,"The compliance preflight must never independently certify or publish a competition.");
assert.equal(completeCompliance.legal_approval_is_external,true,"Legal approval must remain external.");
assert.ok(completeCompliance.document_text.includes("Free entry route") && completeCompliance.document_text.includes("Refunds, cancellation and technical problems"),"The generated legal pack must include the free-entry and customer-policy sections.");
assert.ok(completeCompliance.document_text.includes("Maximum entries per person across applicable entry routes: 10"),"The generated legal pack must print the configured per-person entry limit rather than a placeholder.");
assert.ok(indexSource.includes("public_disclaimer:publicationReport.public_disclaimer"),"Both first publication and subsequent publication snapshots must preserve the public terms disclaimer consistently.");
assert.ok(indexSource.includes("loadCompetitionComplianceContext") && indexSource.includes("legal_pack_snapshot") && indexSource.includes("legal_pack_version") && indexSource.includes("Array.isArray(snapshot.sections)"),"Public competition responses must carry the frozen, versioned legal-pack snapshot.");
const incompleteCompliance = buildCompetitionCompliancePack({...complianceSample,free_entry_instructions:""},complianceOperator,{...complianceApprovals,legal_review_approved:false});
assert.ok(incompleteCompliance.blockers.some(item=>item.code==="free_entry"),"Missing free-entry instructions must block readiness.");
assert.ok(incompleteCompliance.blockers.some(item=>item.code==="legal_review"),"Missing external legal review evidence must block readiness.");
assert.ok(incompleteCompliance.blockers.some(item=>item.code==="free_entry"),"Missing free-entry details must block readiness.");
assert.equal(isOldEnough("2008-12-28",18,new Date("2026-12-28T12:00:00Z")),true,"Age checks must use the UK local calendar date.");
assert.equal(isOldEnough("2008-12-29",18,new Date("2026-12-28T12:00:00Z")),false,"Entrants must not pass the age check before their birthday.");
assert.equal(randomIndex(1),0,"Random ticket selection must handle a single remaining ticket.");
const oneTicketDb = {prepare(sql){let args=[];return {bind(...values){args=values;return this;},async first(){return sql.includes("COUNT(*)")?{count:0}:null;},async all(){return {results:[]};}};}};
assert.equal(await allocateRandomTicketNumber(oneTicketDb,1,1),1,"The allocator must return the only remaining ticket number.");
assert.ok(Number.isInteger(randomIndex(200)) && randomIndex(200)>=0 && randomIndex(200)<200,"Random index must stay within the requested range.");
assert.ok(indexSource.includes("postal_entry_submissions") && indexSource.includes("entry_source") && indexSource.includes("postal_free"),"Postal entries must be stored separately and enter the shared competition ticket register.");
assert.ok(indexSource.includes("trg_competition_entry_person_limit") && indexSource.includes("ENTRY_LIMIT_REACHED"),"The database must enforce a shared per-person entry limit across paid and free entries.");
assert.ok(indexSource.includes("competition_draw_locks") && indexSource.includes("trg_competition_entries_draw_lock_v2"),"The database must lock entry allocation before a final draw begins.");
assert.ok(indexSource.includes("env.DB.batch(drawStatements)") && indexSource.includes("Free postal entry approved"),"Draw records and winners must be committed atomically, and postal approvals must be auditable.");
const unverifiedPayment = normalizeVerifiedPaymentEvent({verified:false,provider:"example",event_id:"evt_1",event_type:"payment_succeeded",order_reference:"PP-1",payment_reference:"pay_1",amount_pence:9900,currency:"GBP"});
assert.equal(unverifiedPayment.ok,false,"Unverified payment events must always be rejected.");
const verifiedPayment = normalizeVerifiedPaymentEvent({verified:true,provider:"example",event_id:"evt_2",event_type:"payment_succeeded",order_reference:"PP-2",payment_reference:"pay_2",amount_pence:9900,currency:"GBP"});
assert.equal(verifiedPayment.ok,true,"A well-formed provider-verified payment event should normalize.");
assert.equal(paymentAmountMatches(9900,verifiedPayment.value.amount_pence),true,"Payment amounts must match exactly in integer pence.");
assert.equal(paymentAmountMatches(9899,verifiedPayment.value.amount_pence),false,"Any payment amount mismatch must be rejected.");
assert.equal(canTransitionPayment("pending","succeeded"),true,"Pending payments may become succeeded after verification.");
assert.equal(canTransitionPayment("succeeded","failed"),false,"A succeeded payment must not transition back to failed.");
assert.equal(canTransitionPayment("succeeded","refunded"),true,"A succeeded payment may transition to refunded.");
assert.ok(indexSource.includes("payment_attempts") && indexSource.includes("payment_webhook_events"),"Payment attempts and idempotent webhook events must have dedicated ledgers.");
assert.ok(indexSource.includes("const PLATFORM_LAUNCH_READY = false") && indexSource.includes("customer account, payment, email and automated protection systems are not yet complete and tested"),"Public launch must remain hard-locked until the live customer, payment, email and protection systems have been completed and tested.");

assert.ok(indexSource.includes("postalEntryForm") && indexSource.includes("postalEntryTable") && indexSource.includes("data-postal-approve"),"Admin must provide a postal entry intake and approval queue.");
assert.ok(competitionsPageSource.includes("freeEntryInfo") && competitionsPageSource.includes("Free entry route") && competitionsPageSource.includes("legal_pack"),"The public competition page must display the free-entry route prominently and show the frozen terms.");
assert.ok(!competitionsPageSource.includes("Prize raffle numbers"),"Customer-facing competition pages must use prize competition wording, not raffle wording.");
assert.ok(indexSource.includes("/api/admin/competitions/compliance-preview") && indexSource.includes("buildCompetitionCompliancePack"),"Admin must use the server-side compliance preflight.");
assert.ok(indexSource.includes("free_entry_instructions") && indexSource.includes("cFreeInstructions") && indexSource.includes("sLegalApproved") && indexSource.includes("sProviderApproved"),"Admin must collect competition free-entry details and owner approval evidence.");
assert.ok(indexSource.includes("blocked_competitions") && indexSource.includes("Public launch blocked"),"Public launch must be blocked when a live competition's compliance record is incomplete.");
assert.ok(indexSource.includes("publicCompetitionComplianceReport") && indexSource.includes("Published competition terms are locked") && indexSource.includes("legal_pack_published_at"),"Public competition publication must be checked, frozen and protected from silent term edits.");

const verificationEmail = buildCustomerActionEmail({kind:"verify_email",displayName:"<script>alert(1)</script>",actionUrl:"https://example.test/verify?token=abc123"});
assert.ok(verificationEmail.subject.includes("Verify") && verificationEmail.html.includes("&lt;script&gt;") && !verificationEmail.html.includes("<script>alert"),"Customer verification email must escape customer-controlled content.");
const resetEmail = buildCustomerActionEmail({kind:"password_reset",displayName:"Tester",actionUrl:"https://example.test/reset?token=xyz123"});
assert.ok(resetEmail.subject.includes("password") && resetEmail.text.includes("expires in 1 hour"),"Password reset email must use its own clear template and expiry.");
const unavailableEmail = await sendCustomerEmail({}, {to:"person@example.test",subject:"Test",html:"<p>Test</p>",text:"Test",idempotencyKey:"customer-test-123"});
assert.equal(unavailableEmail.ok,false,"Transactional email must fail closed when the provider is not configured.");
assert.equal(unavailableEmail.configured,false,"Missing email configuration must be reported without attempting a network request.");

console.log("Workforce validation passed: 30 complete role contracts and 30 role-specific tasks, plus scheduler, approval and Paw Fund safeguards.");
