import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
assert.ok(demoSource.includes('const ads=0; // Organic robot promotion has no advertising spend.'), "Organic robot promotion must not create paid advertising spend by default.");
assert.ok(!demoSource.includes("proposalMarketing"), "The competition forecast must not show a separate marketing or advertising cost line.");
assert.ok(!demoSource.includes("targetProfitMarginPercent=80"), "Competition viability must not depend on an arbitrary 80% profit-margin target.");
assert.ok(demoSource.includes('operating:Number(value?.operating_cost??0)'), "Unverified operating costs must default to zero until the owner enters real costs.");
assert.ok(demoSource.includes('const viability=forecasts[1].profit<=0?"RED":forecasts[0].profit<=0?"AMBER":"GREEN";'), "Competition viability must use break-even at 70% and downside at 50%, not an arbitrary margin target.");
assert.ok(demoSource.includes("breakEvenTickets=(ticketPrice*(1-assumptions.paymentFeePercent/100)-assumptions.perOrderFee/assumptions.averageTicketsPerOrder)>0?Math.ceil((totalPrizeCost+assumptions.marketing+assumptions.operating)"), "Break-even must use actual editable costs and net ticket contribution.");
const taskBlock = demoSource.match(/const work = \[([\s\S]*?)\n  \];/);
assert.ok(taskBlock, "The demo must define a role-specific task cycle.");
const taskIds = Array.from(taskBlock[1].matchAll(/\["([a-z_]+)"/g), match => match[1]);
assert.deepEqual([...taskIds].sort(), [...expected].sort(), "Every one of the 30 robots must receive exactly one task in each demo cycle.");
assert.ok(demoSource.includes("pendingCatchupHours"), "The scheduler must retain missed demo hours for catch-up.");
assert.ok(demoSource.includes('scenario==="quiet"?300:scenario==="surge"?3000:1200'), "Demo traffic must model 300 quiet, 1,200 balanced and 3,000 surge visits per simulated hour.");
assert.ok(demoSource.includes('scenario==="quiet"?.025:scenario==="surge"?.06:.05'), "Demo conversion assumptions must vary by traffic scenario.");
assert.ok(demoSource.includes('basketRoll<.38?1:basketRoll<.66?2:basketRoll<.83?3:basketRoll<.93?5:basketRoll<.98?10:basketRoll<.995?20:25'), "Demo orders must model varied baskets from one ticket to occasional 25-ticket purchases.");
assert.ok(demoSource.includes("Math.min(basket.quantity,available.length-cursor)"), "Competition inventory must cap each simulated basket at the remaining available tickets.");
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
assert.ok(workerSource.includes("function ownerFinanceSummary()"), "The owner dashboard must use one shared finance calculation.");
assert.ok(workerSource.includes("const prizeOutstanding=commitment?.outstanding||0"), "Competition profit must deduct only the unpaid prize balance after recorded prize payments.");
assert.ok(workerSource.includes("net:gross-costs-prizeOutstanding"), "Competition profit must not deduct the full prize again after recorded prize costs.");
assert.ok(workerSource.includes("Positive recorded movement today"), "Daily cash activity must not be mislabeled as accounting profit.");
assert.ok(workerSource.includes("const prizeOutstanding=prizeCommitmentData().reduce"), "Unpaid prize commitments must be deducted before profit is shown as available.");
assert.ok(workerSource.includes('category(t)!=="vat collected"'), "VAT collected must not be counted as business income.");
assert.ok(workerSource.includes('"vat payment","corporation tax payment","tax provision","paw fund payment","prize reserve"'), "Tax, VAT and fund transfers must not be double-counted as operating expenses.");
assert.ok(workerSource.includes("const pawFund=profitAfterTax*rate(\"paw_fund_percent\")"), "The Paw Fund allocation must be based on positive profit after the provisional tax reserve.");
assert.ok(workerSource.includes("finance.retained-vat-ops-payroll"), "Cash remaining must be shown after tax, Paw Fund and separately reserved operating pots.");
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

console.log("Workforce validation passed: 30 complete role contracts and 30 role-specific tasks, plus scheduler, approval and Paw Fund safeguards.");
