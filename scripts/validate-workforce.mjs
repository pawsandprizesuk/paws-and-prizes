import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROBOT_ROLES } from "../src/robot-registry.js";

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
const taskBlock = demoSource.match(/const work = \[([\s\S]*?)\n\s*\];/);
assert.ok(taskBlock, "The demo must define a role-specific task cycle.");
const taskIds = Array.from(taskBlock[1].matchAll(/\["([a-z_]+)"/g), match => match[1]);
assert.deepEqual([...taskIds].sort(), [...expected].sort(), "Every one of the 30 robots must receive exactly one task in each demo cycle.");
assert.ok(demoSource.includes("pendingCatchupHours"), "The scheduler must retain missed demo hours for catch-up.");
assert.ok(demoSource.includes('key+":handoff:"+i') && demoSource.includes('key+":task:"+robot'), "Robot hand-offs and role-specific task history must be recorded on every simulator trading cycle.");
assert.ok(demoSource.includes("db.batch(taskWrites)") && demoSource.includes("pausedRobotIds.has(robot)"), "Cycle task writes must be batched while respecting each robot's owner pause control.");
assert.ok(demoSource.includes("demoTick(db, source=\"scheduled\", initialState=null)") && demoSource.includes('demoTick(db, "scheduled", state)'), "A scheduled demo tick must reuse its already-read state instead of querying it twice.");
assert.ok(demoSource.includes("initialLaunchSetCreated") && demoSource.includes("legacyCampaignRepairDone"), "Demo launch preparation and legacy campaign repair must run once, not on every dashboard refresh.");
assert.ok(demoSource.includes('if(s.hasPendingWinnerFulfilment!==false)') && demoSource.includes('s.hasPendingWinnerFulfilment=true'), "Winner fulfilment rows must only be scanned while work is outstanding, and new winners must re-enable the scan.");
assert.ok(demoSource.includes("LEFT JOIN pp_demo_posts p ON p.campaign_key=c.campaign_key") && demoSource.includes("const campaignMap=new Map()"), "Active demo campaigns and their posts must be loaded in one joined query rather than one extra read per campaign.");
assert.ok(demoSource.includes("ticketOrder:pool") && demoSource.includes("SELECT COUNT(*) AS sold FROM pp_demo_entries"), "New demo competitions must persist one random ticket order and use a count-only lookup instead of re-reading every sold ticket.");
assert.ok(demoSource.includes("JOIN (SELECT competition_key FROM pp_demo_competitions ORDER BY id DESC LIMIT 50) recent ON recent.competition_key=w.competition_key"), "Instant-win snapshot reads must be limited to the same 50 recent competitions used by the finance breakdown.");
assert.ok(demoSource.includes("pp_demo_orders_competition_created_idx ON pp_demo_orders(competition_key,created_at)") && demoSource.includes("pp_demo_campaigns_competition_idx ON pp_demo_campaigns(competition_key)"), "Finance snapshot order and campaign aggregates must have competition-key indexes to avoid repeated historical ledger scans.");
assert.ok(demoSource.includes("JOIN pp_demo_competitions c ON c.competition_key=w.competition_key WHERE c.status IN ('owner_approved_demo','open_demo','completed_demo')") && demoSource.includes("JOIN pp_demo_competitions c ON c.competition_key=e.competition_key WHERE c.status IN ('owner_approved_demo','open_demo','completed_demo')"), "Public competition ticket and winner snapshots must not read unpublished draft records.");
assert.ok(demoSource.includes("One-time compatibility path") && demoSource.includes("Persist the migrated order"), "Older demo competitions must migrate their existing ticket inventory once before using the saved random order.");
assert.ok(demoSource.includes('if(s.hasPendingInstantWinFulfilment!==false)') && demoSource.includes('s.hasPendingInstantWinFulfilment=true'), "Instant-win fulfilment rows must only be scanned while work is outstanding, and new wins must re-enable the scan.");
assert.ok(demoSource.includes("s.hasPendingWinnerFulfilment=winnerFulfilmentStillPending") && demoSource.includes("s.hasPendingInstantWinFulfilment=instantFulfilmentStillPending"), "Fulfilment scan flags must clear when all mock payouts have completed.");
assert.ok(demoSource.includes("fulfilmentFlagsBefore.winner!==s.hasPendingWinnerFulfilment") && demoSource.includes("fulfilmentFlagsBefore.instant!==s.hasPendingInstantWinFulfilment"), "Changed fulfilment scan flags must be persisted so empty scans stay skipped on later ticks.");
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
assert.ok(demoSource.includes("pp_demo_withdrawals") && demoSource.includes('action==="withdrawal_request"') && demoSource.includes('action==="withdrawal_decision"'), "Demo winner withdrawals must have their own persistent request and decision workflow.");
assert.ok(demoSource.includes('amount>1000?"manual_review":"auto_queue"'), "Withdrawals above £1,000 must enter manual review.");
assert.ok(demoSource.includes('decision==="paid"&&row.status!=="approved"'), "A withdrawal cannot be marked paid before approval.");
assert.ok(demoSource.includes("withdrawals:withdrawalRows") && demoSource.includes("status:isPaused?\"paused\""), "The Bot HQ snapshot must expose individual robot controls and withdrawal records.");
const workerSource = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
assert.ok(workerSource.includes("Winner withdrawal ledger · demo only") && workerSource.includes("withdrawalsManualReview"), "Manual Admin finance must mirror the Bot HQ winner withdrawal ledger.");
assert.ok(/else\s*\{[\s\S]*?adminReadCache\.clear\(\)/.test(workerSource), "Every Admin HQ write must invalidate the shared read cache so dependent panels cannot display stale data.");
const demoControlRoute = workerSource.slice(workerSource.indexOf('if (path === "/api/admin/demo/control"'), workerSource.indexOf('if (path === "/admin/creative-studio"'));
assert.ok(demoControlRoute.includes('return json({ok:true})') && !demoControlRoute.includes("demoSnapshot(env.DB)"), "Demo controls must not return a full snapshot that the client immediately fetches again.");
assert.ok(workerSource.includes("await load()}catch(e){$(\"competitionCreationStatus\").textContent=e.message}"), "Robot HQ must refresh its state after a successful control update when the API returns only an acknowledgement.");

console.log("Workforce validation passed: 30 complete role contracts and 30 role-specific tasks, plus scheduler, approval and Paw Fund safeguards.");
