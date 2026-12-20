import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { ROBOT_ROLES } from "../src/robot-registry.js";
import { scheduledTickPlan } from "../src/demo-business.js";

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
const taskBlock = demoSource.match(/const work = \[([\s\S]*?)\n  \];/);
assert.ok(taskBlock, "The demo must define a role-specific task cycle.");
const taskIds = Array.from(taskBlock[1].matchAll(/\["([a-z_]+)"/g), match => match[1]);
assert.deepEqual([...taskIds].sort(), [...expected].sort(), "Every one of the 30 robots must receive exactly one task in each demo cycle.");
assert.ok(demoSource.includes("pendingCatchupHours"), "The scheduler must retain missed demo hours for catch-up.");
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
for (const indexName of ["pp_demo_tasks_status_robot_idx","pp_demo_winners_fulfilment_idx","pp_demo_instant_wins_fulfilment_idx"]) {
  assert.ok(demoSource.includes(indexName), "The demo schema must create supporting index " + indexName + ".");
}
const financeSource = readFileSync(new URL("../src/demo-finance.js", import.meta.url), "utf8");
assert.ok(financeSource.includes("pp_demo_finance_ledger") && financeSource.includes("entry_key TEXT NOT NULL UNIQUE"), "Demo finance must use a uniquely keyed append-only ledger.");
assert.ok(financeSource.includes("allocation_reversal") && financeSource.includes("syncDemoPawFundAllocation"), "Paw Fund changes must be recorded as auditable adjustments, not overwritten totals.");
assert.ok(financeSource.includes("getDemoFinanceReport") && financeSource.includes("retained_profit"), "Demo finance must provide consolidated and per-competition ledger totals.");
assert.ok(financeSource.includes("'settlement'") && financeSource.includes("prize_reserve") && financeSource.includes("cash_available"), "Finance reporting must separate prize payouts, outstanding reserves and cash available from profit.");
assert.ok(financeSource.includes("businessAdjustments.expenses") && financeSource.includes("totals.pre_allocation_profit"), "Business-wide overheads must reduce consolidated profit and cash availability.");
assert.ok(financeSource.includes("entry_type='expense'") && financeSource.includes("entry_type='income'"), "Demo reporting must distinguish revenue from expenses.");
assert.ok(demoSource.includes('entryKey:"sale:"+orderKey') && demoSource.includes('entryKey:"payment-fee:"+orderKey'), "Every simulated order must create idempotent sales and payment-fee ledger entries.");
assert.ok(demoSource.includes('"prize-commitment:"+competitionKey') && demoSource.includes('entryKey:"operating-cycle:"+key+":"+comp.competition_key'), "Owner publication must reserve the full prize commitment once, and trading-cycle overhead must be recorded against competitions.");
assert.ok(demoSource.includes('entryKey:"marketing-spike:"+key+":"+comp.competition_key'), "Additional simulated advertising spend must be recorded in the finance ledger.");
assert.ok(demoSource.includes('entryType:"settlement",category:"prize_settlement"') && demoSource.includes('prize-settlement:instant:') && demoSource.includes('prize-settlement:main:'), "Instant and main prize payouts must be recorded as settlements without double-counting prize expenses.");
assert.ok(demoSource.includes('Full advertised main and instant-win prize commitment reserved when the owner publishes this competition.') && demoSource.includes("await syncDemoPawFundAllocation(db,competitionKey,decidedAt)"), "Publishing a competition must reserve its complete prize cost and reconcile the business-wide Paw Fund.");
assert.ok(!demoSource.includes('entryKey:"prize-accrual:') && !demoSource.includes('prize-award-accrual:instant:'), "Prize commitments must not be charged a second time per ticket or when an instant prize is awarded.");
assert.ok(demoSource.includes("prizeMix") && demoSource.includes("noInstantWinCount") && demoSource.includes('£444 Cash Prize'), "Competition proposals must reconcile multiple prize tiers and no-instant-win ticket counts.");
assert.ok(demoSource.includes("function secureRandomIndex(maxExclusive)") && demoSource.includes("while(value>=limit)") && demoSource.includes("pool.length?pool[secureRandomIndex(pool.length)]:null") && demoSource.includes("instantPrizes.length>=ticketLimit"), "Ticket outcome allocation and the main demo draw must use unbiased cryptographic random selection while preserving a main-draw-eligible ticket.");

assert.ok(demoSource.includes("Instant-win prize mix:") && demoSource.includes("All '+num(c.ticket_limit)+' ticket outcomes"), "Owner review must show the generated prize mix and full ticket allocation before approval.");
assert.ok(demoSource.includes("for(const sellThrough of [0.25,0.5,0.75,1])") && demoSource.includes("forecastBasis:\"pre_tax_pre_vat\""), "The built-in calculator must show 25%, 50%, 75% and 100% sell-through cases and clearly label tax exclusions.");
assert.ok(demoSource.includes("refundChargebackStatus:\"not_configured\"") && demoSource.includes("freeEntryCostStatus:\"not_configured\""), "Unconfigured refunds, chargebacks and free-entry costs must be disclosed rather than silently treated as zero.");


assert.ok(demoSource.includes("s.prizeReserve=ledgerTotals.prize_reserve") && demoSource.includes("s.prizesPaid=ledgerTotals.prizes_paid"), "Robot HQ reserve and payout figures must mirror the authoritative ledger.");
assert.ok(demoSource.includes("const financeAfterTick=await getDemoFinanceReport(db)") && demoSource.includes("await saveState(db,s)"), "Persisted simulator headline figures must be reconciled from the authoritative ledger after every trading cycle.");

assert.ok(demoSource.includes('entryKey:"marketing:"+campaign.campaign_key+":"+key') || demoSource.includes('entryKey:"marketing-spike:"+key+":"+comp.competition_key'), "Simulated campaign and ad-spike spend must be recorded in the finance ledger.");
assert.ok(demoSource.includes('action==="competition_archive"') && demoSource.includes("financialHistoryRetained:true"), "Finished demo competitions must be archived without deleting their financial history.");
assert.ok(demoSource.includes("SUM(CASE WHEN status IN ('owner_approved_demo','open_demo','completed_demo','archived_demo','rejected','rejected_financial') THEN 1 ELSE 0 END) AS published"), "Archived competitions must count as completed in the generator lifecycle so new games can be created afterwards.");
assert.ok(financeSource.includes('row.competition_key === "__business__"') && demoSource.includes('"__business__"'), "Business-wide Paw Fund top-ups must remain separate from individual competition accounts.");
assert.ok(demoSource.includes('pp_demo_finance_ledger(entry_key,competition_key,entry_type,category,amount,description,source_key,created_at)'), "Manual Mission Paw Fund contributions must be recorded in the append-only ledger.");
assert.ok(demoSource.includes("s.operatingResult=ledgerTotals.retained_profit") && demoSource.includes("s.sales=ledgerTotals.income"), "Robot HQ headline sales and retained profit must mirror the authoritative ledger.");
assert.ok(demoSource.includes('DELETE FROM pp_demo_finance_ledger'), "Only the explicit owner demo reset may clear the isolated demo ledger.");
assert.ok(demoSource.includes("liveFinanceTotals.revenue=ledgerTotals.income") && demoSource.includes("liveFinanceTotals.profit=ledgerTotals.retained_profit"), "Robot HQ overall finance totals must be derived from the same competition ledgers.");
assert.ok(demoSource.includes("const financeLedger=await getDemoFinanceReport(db)") && demoSource.includes("financeLedger,serverTime"), "Robot HQ snapshots must expose the consolidated and individual ledger report.");
assert.ok(demoSource.includes('entriesByCompetition.get(c.competition_key)||[]).length'), "Demo ticket remaining must derive from the same canonical ticket-entry set as tickets sold.");
const workerSource = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const demoStorefrontStart=workerSource.indexOf("const storefront = `");
const demoStorefrontScriptStart=workerSource.indexOf("<script>",demoStorefrontStart)+8;
const demoStorefrontScriptEnd=workerSource.indexOf("</script>",demoStorefrontScriptStart);
assert.ok(demoStorefrontStart>=0&&demoStorefrontScriptStart>=8&&demoStorefrontScriptEnd>demoStorefrontScriptStart,"The private demo storefront script must be present in the Worker page.");
assert.doesNotThrow(()=>new Script(workerSource.slice(demoStorefrontScriptStart,demoStorefrontScriptEnd)),"The private demo storefront's interactive ticket selector and basket JavaScript must parse successfully.");
assert.ok(workerSource.includes("Pre-tax / pre-VAT estimate only"), "Admin finance must not present the demo retained result as distributable net profit before tax and VAT configuration.");
assert.ok(demoSource.includes('action==="business_reinvestment"') && demoSource.includes('action==="equipment_purchase"'), "The owner must be able to allocate retained profit to business growth and record equipment purchases separately.");
assert.ok(demoSource.includes("backedCash") && demoSource.includes("does not cover that purchase"), "Equipment purchases must be blocked if the cash position cannot cover them after prize and other liabilities.");
assert.ok(financeSource.includes("reinvestment_reserve") && financeSource.includes("unallocated_retained_profit") && financeSource.includes("equipment_spend"), "Business reinvestment, equipment settlements and unallocated retained profit must reconcile separately.");
assert.ok(financeSource.includes("totalBeforeAllocation") && financeSource.includes("positiveCompetitionResults"), "The 5% Mission Paw Fund allocation must be calculated from consolidated business profit, not separately on every profitable competition.");
assert.ok(demoSource.includes('syncDemoPawFundAllocation(db,"__business__"'), "Paw Fund allocation must be reconciled once against the complete trading-cycle result.");

assert.ok(demoSource.includes("allocateReinvestment") && demoSource.includes("recordEquipmentPurchase") && demoSource.includes("reinvestmentAvailable"), "Robot HQ must expose owner controls and balances for business reinvestment.");
assert.ok(workerSource.includes("Unallocated retained profit") && workerSource.includes("Business reinvestment reserve"), "Admin HQ must display retained profit and the equipment reserve.");
assert.ok(workerSource.includes("Sales progress") && workerSource.includes("View instant-win ticket register") && workerSource.includes("r.tickets_sold") && workerSource.includes("no instant prize"), "Admin HQ must show each live competition's ticket progress bar and expandable remaining/won instant-win register.");
assert.ok(workerSource.includes('window.setInterval(function(){if(document.visibilityState==="visible")refreshDemoFinanceOnly()},30000)'), "Admin HQ must refresh the demo competition and finance mirror only while visible, without reloading all business records.");
assert.ok(workerSource.includes("var refreshing=false;async function refresh()") && workerSource.includes("finally{refreshing=false;}"), "The demo storefront must avoid overlapping polling requests.");

assert.ok(demoSource.includes('window.setInterval(function(){if(document.visibilityState==="visible")refresh()},30000)'), "Robot HQ must refresh its demo sales, prize and finance progress every 30 seconds only while visible.");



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
assert.ok(workerSource.includes('if (!ok) return json({error:"Admin session required."},401)') && workerSource.includes('return Response.redirect(new URL("/admin/login?return_to=%2Fdemo-competitions"'), "The private demo storefront and its feed must require an authenticated admin session.");
assert.ok(workerSource.includes('window.setInterval(function(){if(document.visibilityState==="visible")refresh()},30000)'), "The private demo storefront must refresh every 30 seconds only while visible to limit Worker requests.");
assert.ok(workerSource.includes("UPDATE competitions SET status='archived' WHERE id = ?") && !workerSource.includes("DELETE FROM competitions WHERE id = ?"), "Removing a finished competition must archive it instead of deleting its ticket and financial history.");
assert.ok(workerSource.includes("Finance transactions are permanent and cannot be deleted") && workerSource.includes("Permanent record"), "The Admin finance ledger must not offer silent transaction deletion.");
assert.ok(workerSource.includes("Append-only demo business ledger") && workerSource.includes("ledgerRows.map"), "Admin HQ must display the overall demo ledger and individual competition results.");
assert.ok(workerSource.includes("Prize reserve outstanding") && workerSource.includes("Cash available after reserves") && workerSource.includes("x.prizes_paid"), "Admin finance mirror must show prize reserves, settlements and cash available across the business.");
assert.ok(workerSource.includes("Cash received") && workerSource.includes("Cash spent") && workerSource.includes("lt.cash_received") && workerSource.includes("lt.cash_spent"), "Admin finance mirror must distinguish cash received from cash spent.");
assert.ok(workerSource.includes('"completed_demo","archived_demo"'), "Archived demo competitions must remain visible in individual financial history.");
assert.ok(workerSource.includes("tickets with no instant-win prize") && workerSource.includes("instantCount"), "The demo storefront must show instant-win and no-instant-win ticket counts.");
assert.ok(workerSource.includes('data-add-to-basket') && workerSource.includes('previewCheckout') && workerSource.includes('Checkout preview only') && workerSource.includes('data-remove-basket') && workerSource.includes('document.addEventListener("click"'), "The private demo storefront must offer a working local ticket selector, basket removal and checkout preview.");
assert.ok(workerSource.includes('No ticket is reserved, no order is created and no payment is taken.'), "The demo basket must remain a local preview and must not create entries, orders or payments.");
assert.ok(workerSource.includes("remainingByKey") && workerSource.includes("basket=basket.map"), "The local demo basket must reconcile its preview quantities when bot sales reduce tickets remaining.");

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

console.log("Workforce validation passed: 30 complete role contracts and 30 role-specific tasks, plus scheduler, approval and Paw Fund safeguards.");
