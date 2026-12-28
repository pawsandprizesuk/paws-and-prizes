import { ROBOT_ROLES } from "./robot-registry.js";
const DEMO_PREFIX = "pp_demo_";
const SEED = {
  customers: 0, followers: 0, visits: 0, orders: 0,
  ticketEntries: 0, sales: 0, paymentFees: 0, adSpend: 0, prizeReserve: 0, prizesPaid: 0,
  pawFund: 0, manualPawFund: 0, operatingCosts: 0, operatingResult: 0,
  day: 1, simulatedHours: 0, pendingCatchupHours: 0, status: "paused", speed: 1, ownerStarted: false, startedAt: null, lastTickAt: null,
  trialEndsAt: null, lastVisitAt: null, scenario: "balanced", competitionCreationPaused: true
};
const ROBOTS = ROBOT_ROLES.map(r=>[r.id,r.emoji,r.name,r.job]);

// Attribute shared, actually-recorded business operating costs to competitions by their share of recorded revenue.
export function calculateDemoPawFund(surplus,rate=5){
  const positiveSurplus=Math.max(0,Number(surplus)||0);
  const percentage=Math.min(100,Math.max(0,Number(rate)||0));
  return Number((positiveSurplus*percentage/100).toFixed(2));
}
export function calculateDemoPaymentFees(sales,orders,feePercent=1.5,perOrderFee=0.20){
  const revenue=Math.max(0,Number(sales)||0);
  const count=Math.max(0,Math.floor(Number(orders)||0));
  const rate=Math.max(0,Number(feePercent)||0);
  const fixed=Math.max(0,Number(perOrderFee)||0);
  return Number((revenue*rate/100+count*fixed).toFixed(2));
}
export function allocateOperatingCost(competitionRevenue,totalBusinessRevenue,totalBusinessOperatingCost){
  const revenue=Math.max(0,Number(competitionRevenue)||0);
  const totalRevenue=Math.max(0,Number(totalBusinessRevenue)||0);
  const totalOperating=Math.max(0,Number(totalBusinessOperatingCost)||0);
  if(totalRevenue<=0||revenue<=0||totalOperating<=0)return 0;
  return Number((totalOperating*revenue/totalRevenue).toFixed(2));
}
const ROBOT_AVATARS={"director":'/assets/robot-avatars/IMG_4724.webp',"competition":'/assets/robot-avatars/IMG_4725.webp',"finance":'/assets/robot-avatars/IMG_4726.webp',"marketing":'/assets/robot-avatars/IMG_4727.webp',"social":'/assets/robot-avatars/IMG_4728.webp',"support":'/assets/robot-avatars/IMG_4729.webp',"website":'/assets/robot-avatars/IMG_4730.webp',"security":'/assets/robot-avatars/IMG_4731.webp',"growth":'/assets/robot-avatars/IMG_4732.webp',"compliance":'/assets/robot-avatars/IMG_4733.webp',"pawfund":'/assets/robot-avatars/IMG_4734.webp',"retention":'/assets/robot-avatars/IMG_4735.webp',"prize_sourcing":'/assets/robot-avatars/IMG_4736.webp',"competition_quality":'/assets/robot-avatars/IMG_4737.webp',"ticket_engine":'/assets/robot-avatars/IMG_4738.webp',"instant_wins":'/assets/robot-avatars/IMG_4739.webp',"draw_integrity":'/assets/robot-avatars/IMG_4740.webp',"member_onboarding":'/assets/robot-avatars/IMG_4741.webp',"pet_profiles":'/assets/robot-avatars/IMG_4742.webp',"community":'/assets/robot-avatars/IMG_4743.webp',"seo_content":'/assets/robot-avatars/IMG_4744.webp',"email_content":'/assets/robot-avatars/IMG_4745.webp',"analytics":'/assets/robot-avatars/IMG_4746.webp',"partnerships":'/assets/robot-avatars/IMG_4747.webp',"prize_fulfilment":'/assets/robot-avatars/IMG_4748.webp',"payment_reconciliation":'/assets/robot-avatars/IMG_4749.webp',"refunds_disputes":'/assets/robot-avatars/IMG_4750.webp',"privacy":'/assets/robot-avatars/IMG_4751.webp',"accessibility":'/assets/robot-avatars/IMG_4752.webp',"reporting":'/assets/robot-avatars/IMG_4753.webp'};
const robotAvatar=id=>ROBOT_AVATARS[id]||'';
const nowIso = () => new Date().toISOString();
const money = n => Math.round(Number(n)||0);
const roundPrizeDown = value => { const n=Math.max(0,Number(value)||0); const step=n>=10000?1000:n>=1000?500:n>=100?50:5; return Math.floor(n/step)*step; };
// Share demo schema setup across requests handled by the same Worker isolate.
// The previous implementation reissued every CREATE/ALTER/INDEX statement whenever
// getState() ran, including every simulator tick and Robot HQ refresh.
const demoSchemaPromises = new WeakMap();

function schema(db) {
  const ready = demoSchemaPromises.get(db);
  if (ready) return ready;
  const pending = initializeDemoSchema(db).catch(error => {
    demoSchemaPromises.delete(db);
    throw error;
  });
  demoSchemaPromises.set(db, pending);
  return pending;
}

async function initializeDemoSchema(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_state (id INTEGER PRIMARY KEY CHECK(id=1), state_json TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT NOT NULL UNIQUE, event_type TEXT NOT NULL, actor TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, task_key TEXT NOT NULL UNIQUE, robot TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal', details TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, approval_key TEXT NOT NULL UNIQUE, category TEXT NOT NULL, title TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, decided_at TEXT)`).run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_competitions (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, prize TEXT NOT NULL, prize_value REAL NOT NULL, ticket_price REAL NOT NULL, ticket_limit INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', closing_date TEXT NOT NULL DEFAULT '', rules TEXT NOT NULL DEFAULT '')").run();
  for(const [col,def] of [["published_at","TEXT"],["financial_json","TEXT NOT NULL DEFAULT '{}'"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_instant_wins (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, prize_label TEXT NOT NULL, prize_value REAL NOT NULL DEFAULT 0, emoji TEXT NOT NULL DEFAULT '🐾', status TEXT NOT NULL DEFAULT 'available', winner_name TEXT, winner_email TEXT, won_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', won_sim_hours REAL NOT NULL DEFAULT 0, UNIQUE(competition_key,ticket_number))").run();
  for(const [col,def] of [["fulfilment_status","TEXT NOT NULL DEFAULT 'winner_selected'"],["won_sim_hours","REAL NOT NULL DEFAULT 0"]]){try{await db.prepare("ALTER TABLE pp_demo_instant_wins ADD COLUMN "+col+" "+def).run();}catch{}}
  for(const [col,def] of [["description","TEXT NOT NULL DEFAULT ''"],["image_url","TEXT NOT NULL DEFAULT ''"],["closing_date","TEXT NOT NULL DEFAULT ''"],["rules","TEXT NOT NULL DEFAULT ''"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_customers (customer_key TEXT PRIMARY KEY, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, order_count INTEGER NOT NULL DEFAULT 0, ticket_count INTEGER NOT NULL DEFAULT 0, total_spend REAL NOT NULL DEFAULT 0)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_orders (order_key TEXT PRIMARY KEY, customer_key TEXT NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, competition_key TEXT NOT NULL, ticket_quantity INTEGER NOT NULL, amount REAL NOT NULL, status TEXT NOT NULL DEFAULT 'paid_demo', created_at TEXT NOT NULL)").run();
  try { await db.prepare("ALTER TABLE pp_demo_entries ADD COLUMN order_key TEXT NOT NULL DEFAULT ''").run(); } catch {}
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS pp_demo_ticket_unique ON pp_demo_entries(competition_key,ticket_number)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_entries_order_idx ON pp_demo_entries(order_key)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_winners (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize TEXT NOT NULL, status TEXT NOT NULL, drawn_at TEXT NOT NULL, notified_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', drawn_sim_hours REAL NOT NULL DEFAULT 0)").run();
  try { await db.prepare("ALTER TABLE pp_demo_winners ADD COLUMN drawn_sim_hours REAL NOT NULL DEFAULT 0").run(); } catch {}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, name TEXT NOT NULL, daily_budget REAL NOT NULL, status TEXT NOT NULL, spend_day INTEGER NOT NULL DEFAULT 0, spent_today REAL NOT NULL DEFAULT 0, spent_total REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, post_key TEXT NOT NULL UNIQUE, campaign_key TEXT NOT NULL, platform TEXT NOT NULL, caption TEXT NOT NULL, creative_brief TEXT NOT NULL, status TEXT NOT NULL, reach INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_robot_controls (robot_id TEXT PRIMARY KEY, is_paused INTEGER NOT NULL DEFAULT 0, paused_until TEXT, note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, request_key TEXT NOT NULL UNIQUE, winner_id INTEGER, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize_label TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>0), status TEXT NOT NULL CHECK(status IN ('auto_queue','manual_review','approved','paid','rejected')), source TEXT NOT NULL DEFAULT 'winner', requested_at TEXT NOT NULL, reviewed_at TEXT, paid_at TEXT, admin_notes TEXT NOT NULL DEFAULT '')").run();
  // Create indexes only after every table exists; this also supports clean first-time installs.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_comp_idx ON pp_demo_instant_wins(competition_key,status,prize_value DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_competitions_status_id_idx ON pp_demo_competitions(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_status_id_idx ON pp_demo_campaigns(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_competition_idx ON pp_demo_campaigns(competition_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_posts_campaign_status_id_idx ON pp_demo_posts(campaign_key,status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_competition_idx ON pp_demo_orders(competition_key)").run();
  // The simulator's recent-orders panel sorts by creation time; this lets D1 stop after the newest 30.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_created_idx ON pp_demo_orders(created_at DESC,order_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_robot_status_idx ON pp_demo_tasks(robot,status)").run();
  // The hourly workflow filters outstanding tasks and undelivered prizes by status.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_status_robot_idx ON pp_demo_tasks(status,robot)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_winners_fulfilment_idx ON pp_demo_winners(fulfilment_status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_fulfilment_idx ON pp_demo_instant_wins(status,fulfilment_status,id)").run();
}
async function event(db,key,type,actor,target,message,payload={}) {
  await db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) VALUES(?,?,?,?,?,?,?)")
    .bind(key,type,actor,target,message,JSON.stringify(payload),nowIso()).run();
}

const COMPETITION_IDEAS=[
  {title:"The Cosy Companion Bundle",prize:"Luxury pet hamper",value:250,ticketPrice:1.99,ticketLimit:500},
  {title:"Paws & Play Garden Pack",prize:"Pet-friendly garden play bundle",value:400,ticketPrice:2.49,ticketLimit:600},
  {title:"The Pampered Paws Treat",prize:"Pet grooming and care package",value:300,ticketPrice:1.99,ticketLimit:500},
  {title:"Adventure Buddy Bundle",prize:"Outdoor pet adventure bundle",value:350,ticketPrice:2.49,ticketLimit:600},
  {title:"The Big Paws Cash Prize",prize:"£500 cash prize",value:500,ticketPrice:2.99,ticketLimit:1000}
];
async function createCompetitionDraft(db,state,cycleKey,options={}){
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const competitionKey=options.competitionKey||"demo-competition-cycle-"+cycle;
  const existing=options.existingCompetitionKeys
    ? (options.existingCompetitionKeys.has(competitionKey) ? {id:true} : null)
    : await db.prepare("SELECT id FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(existing)return null;
  const ideaIndex=Number.isInteger(options.ideaIndex)?options.ideaIndex%COMPETITION_IDEAS.length:(state.day-1)%COMPETITION_IDEAS.length;
  const idea=COMPETITION_IDEAS[ideaIndex];
  const createdAt=nowIso();
  const ticketPrice=Number(idea.ticketPrice),ticketLimit=Number(idea.ticketLimit),grossPotential=Number((ticketPrice*ticketLimit).toFixed(2));
  const prizeSets=[
    [...Array.from({length:10},()=>({label:"Pet Treat Voucher",value:5,emoji:"🐶"})),...Array.from({length:5},()=>({label:"Pet Shop Voucher",value:10,emoji:"🐱"}))],
    [...Array.from({length:5},()=>({label:"Treat Bundle",value:5,emoji:"🐰"})),...Array.from({length:5},()=>({label:"Grooming Voucher",value:10,emoji:"🐩"})),...Array.from({length:2},()=>({label:"Pet Store Bundle",value:25,emoji:"🐾"}))],
    Array.from({length:15},(_,i)=>({label:i<5?"Grooming Treat":i<10?"Pet Toy Treat":"Healthy Snack Pack",value:5,emoji:["🐹","🐶","🐱"][i%3]})),
    [...Array.from({length:5},()=>({label:"Adventure Pet Voucher",value:10,emoji:"🐕"})),...Array.from({length:2},()=>({label:"Adventure Accessories Pack",value:25,emoji:"🦮"}))],
    [...Array.from({length:10},()=>({label:"Paws Cash Bonus",value:5,emoji:"🐾"})),...Array.from({length:5},()=>({label:"Big Paws Cash Bonus",value:10,emoji:"🐶"}))]
  ];
  const instantPrizes=prizeSets[ideaIndex];
  const instantPrizeCost=instantPrizes.reduce((sum,p)=>sum+p.value,0);
  const totalPrizeCost=Number((Number(idea.value)+instantPrizeCost).toFixed(2));
  const expected=[];
  for(const sellThrough of [0.5,0.7,1]){
    const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
    const estimatedOrders=Math.max(1,Math.ceil(tickets/2));
    const fees=Number((revenue*.015+estimatedOrders*.20).toFixed(2));
    const marketing=84,operating=84;
    const beforePaw=Number((revenue-totalPrizeCost-fees-marketing-operating).toFixed(2));
    const paw=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    const profit=Number((beforePaw-paw).toFixed(2));
    expected.push({sellThrough,tickets,revenue,fees,marketing,operating,totalPrizeCost,pawFund:paw,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0});
  }
  const target=expected[1],targetProfitMarginPercent=80;
  const viability=target.profit<=0?"RED":target.margin>=targetProfitMarginPercent?"GREEN":"AMBER";
  const financial={maximumGross:grossPotential,mainPrizeCost:Number(idea.value),instantPrizeCost,totalPrizeCost,targetProfitMarginPercent,assumptions:{paymentFeePercent:1.5,perOrderFee:0.20,averageTicketsPerOrder:2,marketing:84,operating:84,pawFundPercent:5},forecasts:expected,breakEvenTickets:Math.min(ticketLimit,Math.ceil((totalPrizeCost+84+84)/(ticketPrice*(1-.015)-.10))),viability,checkedAt:createdAt};
  const status=viability==="RED"?"rejected_financial":"awaiting_owner_review";
  await db.prepare("INSERT OR IGNORE INTO pp_demo_competitions(competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json) VALUES(?,?,?,?,?,?,?,?,?)").bind(competitionKey,idea.title,idea.prize,idea.value,ticketPrice,ticketLimit,status,createdAt,JSON.stringify(financial)).run();
  const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
  for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
  const statements=instantPrizes.map((prize,i)=>db.prepare("INSERT OR IGNORE INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(competitionKey,pool[i],prize.label,prize.value,prize.emoji));
  if(statements.length)await db.batch(statements);
  const financialPlan="COMPETITION FINANCIAL CHECK · "+viability+" at the 70% planning case against the 80% target profit margin. Main prize £"+Number(idea.value).toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Maximum gross turnover £"+grossPotential.toFixed(2)+". Forecasts: 50% sold £"+expected[0].revenue.toFixed(2)+" revenue / £"+expected[0].profit.toFixed(2)+" estimated profit; 70% sold £"+expected[1].revenue.toFixed(2)+" revenue / £"+expected[1].profit.toFixed(2)+" estimated profit; sell-out £"+expected[2].revenue.toFixed(2)+" revenue / £"+expected[2].profit.toFixed(2)+" estimated profit. Estimated break-even: "+financial.breakEvenTickets+" tickets. Assumptions: 1.5% plus £0.20 per order, 7-day marketing £84, operating cost £84, Paw Fund 5% of positive surplus. These are fictional planning assumptions, not actual quotes, guaranteed results, VAT advice or legal approval.";
  if(viability==="RED"){
    await event(db,cycleKey+":competition-rejected-finance","competition_rejected_finance","Finance & Reconciliation","Competition Operations","A fictional competition failed the 70% sell-through viability check and was automatically rejected before owner approval.",{competitionKey,financial,demoOnly:true});
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-red","finance","Reject financially unviable competition","completed","urgent",financialPlan,createdAt,createdAt).run();
    return competitionKey;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition:"+competitionKey,"competition_proposal","Approve demo competition: "+idea.title,financialPlan+" Instant-win numbers are generated and stored before approval. Proposal remains unpublished until you approve it. DEMO ONLY.","pending",createdAt).run();
  await event(db,cycleKey+":competition-created","approval_requested","Competition Operations","Owner","A financially checked fictional competition proposal is ready for your review. It will not publish until you approve it.",{competitionKey,viability,financial,demoOnly:true,approvalRequired:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-proposal","competition","Prepare and financially check competition proposal","working",viability==="AMBER"?"high":"normal",idea.title+" · Main prize £"+idea.value+" · Instant wins £"+instantPrizeCost+" · Ticket £"+ticketPrice.toFixed(2)+" · Cap "+ticketLimit+" · Viability "+viability+". Routed to owner approval; no public competition is created.",createdAt,createdAt).run();
  return competitionKey;
}
async function createSocialPack(db,competitionKey,createdAt){
  const competition=await db.prepare("SELECT * FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(!competition)throw new Error("The demo competition could not be found.");
  const campaignKey="demo-campaign-"+competitionKey;
  const existing=await db.prepare("SELECT id,status FROM pp_demo_campaigns WHERE campaign_key=?").bind(campaignKey).first();
  if(existing && existing.status!=="compliance_blocked")return;
  if(existing){
    await db.prepare("UPDATE pp_demo_campaigns SET status=? WHERE campaign_key=?").bind("awaiting_content_approval",campaignKey).run();
    await db.prepare("UPDATE pp_demo_tasks SET status=?,details=?,updated_at=? WHERE task_key=?").bind("completed","Previous false-positive compliance block cleared after correcting demo-label matching. Content is being rechecked; owner approval is still required.",createdAt, "compliance-block:"+campaignKey).run();
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_campaigns(campaign_key,competition_key,name,daily_budget,status,created_at) VALUES(?,?,?,?,?,?)").bind(campaignKey,competitionKey,"Launch awareness · "+competition.title,12,"awaiting_content_approval",createdAt).run();
  const posts=[
    ["Facebook","🐾 Meet our latest fictional prize idea: "+competition.title+"! The demo prize is "+competition.prize+". Explore the mock competition in our private practice shop. DEMO ONLY — no real entries or prizes.","Friendly community update with the prize details and a clear demo-only label."],
    ["Instagram","A little something for your furry best friend 🐾 "+competition.title+" features a fictional "+competition.prize+". Tap through our private demo shop to see how the competition journey could look. DEMO ONLY.","Square feed creative: pet-focused hero image, prize title, concise caption and visible demo label."],
    ["TikTok","POV: your pet spots the "+competition.title+" 🐶🐱 A fictional "+competition.prize+" is being tested in our private demo shop. No real competition is live. #PawsAndPrizes #PetCommunity #DemoOnly","Short vertical video storyboard showing prize reveal, pet reactions and an on-screen DEMO ONLY notice."],
    ["YouTube","DEMO ONLY · Paws & Prizes Preview: "+competition.title+" | A look at the fictional "+competition.prize+". This is a private simulation only; no real entries or prizes are available.","Short-form video title, description and thumbnail brief. Keep the fictional status explicit."]
  ];
  const flagged=posts.filter(([,caption])=>!/demo[\s_-]*only/i.test(caption)||/guaranteed win|guaranteed prize|risk[- ]free|100% chance|buy now or lose/i.test(caption));
  await event(db,"social-compliance:"+campaignKey,"robot_review","Safety & Compliance","Social Media Studio","First-pass demo content check: "+(flagged.length?flagged.map(p=>p[0]).join(", ")+" need revision.":"all four posts contain a clear demo label and no configured high-risk promotional claims."),{campaignKey,flagged:flagged.map(p=>p[0]),demoOnly:true});
  if(flagged.length){
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-block:"+campaignKey,"compliance","Revise flagged social content","blocked","high","Posts requiring revision: "+flagged.map(p=>p[0]).join(", ")+". No owner approval or mock publishing is available until revised.",createdAt,createdAt).run();
    await db.prepare("UPDATE pp_demo_campaigns SET status='compliance_blocked' WHERE campaign_key=?").bind(campaignKey).run();
    return;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("marketing-task:"+campaignKey,"marketing","Prepare campaign brief and demo ad budget","completed","normal","Campaign facts checked against the approved fictional competition. Daily demo budget: £12; no real spend is possible.",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-task:"+campaignKey,"compliance","Complete first-pass social content review","completed","high","Four posts checked for clear demo labelling and configured high-risk claims. This is an automated demo check, not legal or platform approval.",createdAt,createdAt).run();
  for(const [platform,caption,brief] of posts) await db.prepare("INSERT OR IGNORE INTO pp_demo_posts(post_key,campaign_key,platform,caption,creative_brief,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(campaignKey+":"+platform.toLowerCase(),campaignKey,platform,caption,brief,"awaiting_owner_approval",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("social:"+campaignKey,"social_content_pack","Review social campaign: "+competition.title,"Marketing handed the approved demo competition facts to Social Media Studio. Four platform-specific posts are drafted and waiting for your approval. The proposed £12/day budget is fictional; nothing will be published or spent.","pending",createdAt).run();
  await db.prepare("UPDATE pp_demo_campaigns SET status='awaiting_content_approval' WHERE campaign_key=?").bind(campaignKey).run();
  await event(db,"social-pack:"+campaignKey,"approval_requested","Social Media Studio","Owner","Four platform-specific social drafts are ready for your approval. Nothing has been published or spent.",{campaignKey,competitionKey,platforms:posts.map(p=>p[0]),demoOnly:true,approvalRequired:true});
  await event(db,"social-drafts:"+campaignKey,"robot_handoff","Social Media Studio","Safety & Compliance","Four platform-specific draft posts have passed the first-pass demo claims and labelling check and are ready for owner review.",{campaignKey,demoOnly:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("social-task:"+campaignKey,"social","Create four platform-specific competition posts","working","high","Facebook, Instagram, TikTok and YouTube drafts created. Awaiting owner approval; mock feed only.",createdAt,createdAt).run();
}
async function ensureNextCompetitionDraft(db,state,manual=false){
  if(!manual && state.competitionCreationPaused) return null;
  // Keep the proposal-to-publication journey strictly one competition at a
  // time. Existing published competitions may continue selling while the
  // next proposal is prepared, reviewed and given its final artwork approval.
  // Manual "extra draft" requests obey the same queue rule as robot automation.
  const inFlight=await db.prepare(
    "SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1"
  ).first();
  if(inFlight) {
    // Recover a partially-created proposal. Competition rows and instant-win
    // tickets are written before the approval row; if D1 interrupted that
    // sequence, the existing in-flight competition must not block its own
    // approval forever.
    const proposal=await db.prepare("SELECT competition_key,title,financial_json,status FROM pp_demo_competitions WHERE id=?").bind(inFlight.id).first();
    if(proposal) {
      const approvalKey="competition:"+proposal.competition_key;
      const existingApproval=await db.prepare("SELECT id FROM pp_demo_approvals WHERE approval_key=?").bind(approvalKey).first();
      if(!existingApproval) {
        let financial={};
        try { financial=JSON.parse(proposal.financial_json||"{}"); } catch {}
        const details="RECOVERED COMPETITION PROPOSAL · "+String(financial.viability||"Not checked")+
          " at the 70% planning case against the 80% target profit margin. Main prize "+
          Number(financial.mainPrizeCost||0).toFixed(2)+"; instant-win prizes "+
          Number(financial.instantPrizeCost||0).toFixed(2)+"; total prize commitment "+
          Number(financial.totalPrizeCost||0).toFixed(2)+". Maximum gross turnover "+
          Number(financial.maximumGross||0).toFixed(2)+". The competition and its pre-allocated instant-win tickets already exist. "+
          "This recovery creates the missing owner approval request only; it does not publish or approve the competition. DEMO ONLY.";
        await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)")
          .bind(approvalKey,"competition_proposal","Approve demo competition: "+proposal.title,details,"pending",nowIso()).run();
        await event(db,"approval-recovered:"+proposal.competition_key,"approval_requested","Demo recovery","Owner",
          "Recovered the missing owner approval request for an existing unpublished competition. No publication or approval was performed.",
          {competitionKey:proposal.competition_key,demoOnly:true,recovered:true});
      }
    }
    return null;
  }
  const pendingApproval=await db.prepare(
    "SELECT id FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork') LIMIT 1"
  ).first();
  if(pendingApproval) return null;
  const counts=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_competitions").first();
  const sequence=Number(counts?.total||0)+1;
  // The cycle key makes snapshot refreshes idempotent and prevents duplicates.
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const key=manual?"demo-competition-manual-"+Date.now():"demo-competition-cycle-"+cycle;
  const created=await createCompetitionDraft(db,state,key,{
    competitionKey:key,
    ideaIndex:(sequence-1)%COMPETITION_IDEAS.length
  });
  return created?key:null;
}
async function getState(db, initialRow=null) {
  await schema(db);
  let row=initialRow||await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  if(!row) {
    const s={...SEED};
    await db.prepare("INSERT OR IGNORE INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?)").bind(JSON.stringify(s),nowIso()).run();
    row=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    await event(db,"seed:welcome","system","Business Director","All departments","Demo business initialised. All data is fictional and isolated.",{demo:true});
    for(const [id,emoji,name,desc] of ROBOTS) {
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?)")
        .bind("welcome:"+id,id,"Complete initial department check","queued",desc,nowIso(),nowIso()).run();
    }
  }
  try {
    const saved=JSON.parse(row.state_json);
    if(typeof saved.competitionCreationPaused!=="boolean") saved.competitionCreationPaused=true;
    if(typeof saved.ownerStarted!=="boolean") {
      // Legacy demos may have been initialised merely by opening HQ. Preserve every
      // record and counter, but pause them until the owner explicitly starts the trial.
      saved.ownerStarted=false;saved.status="paused";saved.startedAt=null;saved.lastTickAt=null;saved.trialEndsAt=null;
      await saveState(db,saved);
    }
    // Existing simulation data is never auto-cleared by a migration. Only the explicit owner reset action may reset it.
    return saved;
  } catch { return {...SEED,status:"paused"}; }
}
async function saveState(db,s) {
  await db.prepare("INSERT INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json,updated_at=excluded.updated_at")
    .bind(JSON.stringify(s),nowIso()).run();
}
function roll(key) {
  let h=2166136261; for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)/4294967295;
}
export function scheduledTickPlan(lastTickAt,pendingCatchupHours,now,remainingHours=Number.POSITIVE_INFINITY) {
  const scheduleSlot=new Date(now).toISOString().slice(0,13);
  const lastScheduleSlot=lastTickAt?new Date(lastTickAt).toISOString().slice(0,13):"";
  if(scheduleSlot===lastScheduleSlot) return {scheduleSlot,duplicate:true,hours:0,pendingCatchupHours:Math.max(0,Number(pendingCatchupHours||0))};
  const lastTickMs=Date.parse(lastTickAt||"");
  const elapsedHours=Number.isFinite(lastTickMs)?Math.max(1,Math.floor((now-lastTickMs)/3600000)):1;
  const availableHours=elapsedHours+Math.max(0,Number(pendingCatchupHours||0));
  const remaining=Math.max(0,Number(remainingHours)||0);
  const hours=Math.min(6,availableHours,remaining);
  const pending=hours>=remaining?0:Math.max(0,availableHours-hours);
  return {scheduleSlot,duplicate:false,hours,pendingCatchupHours:pending};
}

export async function demoTick(db, source="scheduled", initialState=null) {
  let s=initialState||await getState(db);
  const now=Date.now();
  const trialExpired=!!s.trialEndsAt && now>=Date.parse(s.trialEndsAt);
  if(!s.ownerStarted || s.status!=="running" || trialExpired) {
    if(s.ownerStarted && trialExpired){s.status="expired";await saveState(db,s);}
    return s;
  }
  // A one-minute owner pause expires automatically. Clear its control and re-queue
  // the robot's paused tasks; indefinite pauses have paused_until=NULL and remain.
  const expiredRobotPauses=await db.prepare(
    "SELECT robot_id,paused_until FROM pp_demo_robot_controls WHERE is_paused=1 AND paused_until IS NOT NULL AND paused_until<=?"
  ).bind(nowIso()).all();
  for(const control of expiredRobotPauses.results||[]) {
    await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=? AND is_paused=1 AND paused_until=?")
      .bind(control.robot_id,control.paused_until).run();
    await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Timed owner pause expired; robot re-queued.',updated_at=? WHERE robot=? AND status='paused'")
      .bind(nowIso(),control.robot_id).run();
    await event(db,"robot-control-expired:"+control.robot_id+":"+control.paused_until,"robot_pause_expired","System",control.robot_id,"The one-minute owner pause expired and the robot was returned to the queue.",{robotId:control.robot_id,pausedUntil:control.paused_until,demoOnly:true});
  }
  const remainingHours=Number.POSITIVE_INFINITY;
  const plan=scheduledTickPlan(s.lastTickAt,s.pendingCatchupHours,now,remainingHours);
  const scheduleSlot=plan.scheduleSlot;
  if(source==="scheduled" && plan.duplicate) return s;
  let hours=Number(s.speed||1);
  if(source==="scheduled") {
    hours=plan.hours;
    s.pendingCatchupHours=plan.pendingCatchupHours;
  }
  hours=Math.min(hours,remainingHours);
  const key=source==="scheduled"?"tick:"+scheduleSlot:"manual:"+now;
  const scenario=s.scenario||"balanced";
  const r=roll((source==="manual"?key:scheduleSlot)+scenario);
  const visitorRate=scenario==="quiet"?.55:scenario==="surge"?8:1;
  // Scheduled ticks normally advance one simulated business hour; delayed ticks catch up in bounded batches. The simulation remains capped at 720 hours. Traffic rates below are per simulated hour.
  // Traffic targets represent a busy online competition business, not a hard ceiling.
  // Campaign clicks are added on top of the organic/direct visitor baseline below.
  const visitsPerHour=scenario==="quiet"?300:scenario==="surge"?3000:1200;
  const expectedVisits=visitsPerHour*hours;
  let visits=Math.floor(expectedVisits)+(roll(key+":traffic-fraction")<expectedVisits%1?1:0);
  let socialClicks=0,socialSpend=0;
  const campaignHours=Math.min(24,hours);
  // One LEFT JOIN loads active campaigns and their eligible posts together.
  // LEFT JOIN preserves campaigns with no approved posts, so budget/status updates still run.
  const campaignRows=await db.prepare("SELECT c.*,p.id AS post_id,p.post_key,p.platform,p.status AS post_status,p.reach AS post_reach,p.clicks AS post_clicks FROM pp_demo_campaigns c LEFT JOIN pp_demo_posts p ON p.campaign_key=c.campaign_key AND p.status IN ('approved_demo','published_demo') WHERE c.status IN ('scheduled_demo','active') ORDER BY c.id,p.id").all();
  const activeCampaigns=[],postsByCampaign=new Map(),campaignsSeen=new Set();
  for(const row of campaignRows.results||[]){
    if(!campaignsSeen.has(row.id)){
      campaignsSeen.add(row.id);
      activeCampaigns.push(row);
    }
    if(row.post_id!==null && row.post_id!==undefined){
      if(!postsByCampaign.has(row.campaign_key))postsByCampaign.set(row.campaign_key,[]);
      postsByCampaign.get(row.campaign_key).push({id:row.post_id,post_key:row.post_key,platform:row.platform,status:row.post_status,reach:row.post_reach,clicks:row.post_clicks});
    }
  }
  for(const campaign of activeCampaigns){
    const campaignPosts=postsByCampaign.get(campaign.campaign_key)||[];
    const spendDay=Number(campaign.spend_day||0)===s.day?Number(campaign.spent_today||0):0;
    const spend=Math.min(Math.max(0,Number(campaign.daily_budget||0)-spendDay),Number(campaign.daily_budget||0)*campaignHours/24);
    socialSpend+=spend;
    for(const post of campaignPosts){
      const postRoll=roll(key+":"+post.post_key);
      const reach=Math.max(1,Math.round((22+postRoll*68)*campaignHours));
      const clicks=Math.max(0,Math.round(reach*(.012+postRoll*.035)));
      socialClicks+=clicks;
      await db.prepare("UPDATE pp_demo_posts SET status='published_demo',reach=reach+?,clicks=clicks+?,updated_at=? WHERE id=?").bind(reach,clicks,nowIso(),post.id).run();
    }
    await db.prepare("UPDATE pp_demo_campaigns SET status='active',spend_day=?,spent_today=?,spent_total=spent_total+? WHERE id=?").bind(s.day,spendDay+spend,spend,campaign.id).run();
    if(campaign.status==="scheduled_demo"){
      await event(db,"social-published:"+campaign.campaign_key,"social_published","Social Media Studio","Mock Social Feed","Approved posts are now appearing in the fictional social feed across the selected demo platforms. No real platform was contacted.",{campaignKey:campaign.campaign_key,platforms:campaignPosts.map(p=>p.platform),demoOnly:true});
      await event(db,"ads-started:"+campaign.campaign_key,"ad_campaign_started","Marketing & Campaigns","Demo Advertising Simulator","The fictional campaign has started within its £"+Number(campaign.daily_budget||0).toFixed(2)+" daily demo budget. No real ad spend occurred.",{campaignKey:campaign.campaign_key,dailyBudget:campaign.daily_budget,demoOnly:true});
    }
  }
  visits+=socialClicks;
  // Fictional audience growth follows simulated reach; it is not connected to real social accounts.
  const followerExpected=visits*(.012+r*.018)*(scenario==="quiet"?.7:scenario==="surge"?1.5:1)+Number(s.followerRemainder||0);
  const newFollowers=Math.floor(followerExpected);
  s.followerRemainder=Number((followerExpected-newFollowers).toFixed(6));
  const openComps=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo') ORDER BY id").all();
  // Higher but variable demo conversion; no pretend sales without an approved demo competition.
  const conversionRate=scenario==="quiet"?.025:scenario==="surge"?.06:.05;
  let orders=0,ticketCount=0;
  const fakeNames=["Sophie Bennett","Oliver Hayes","Amelia Clarke","Noah Wilson","Isla Thompson","Jack Morgan","Mia Robinson","George Walker","Lily Cooper","Charlie Edwards","Freya Hall","Oscar Wright","Poppy Green","Harry Scott","Evie Turner","Theo Baker"];
  const buyerBaskets=[];
  if((openComps.results||[]).length){
    for(let v=0;v<visits;v++) if(roll(key+":buyer:"+v)<conversionRate){
      // Baskets vary from single tickets to larger 10, 20 and occasional 25-ticket purchases.
      const basketRoll=roll(key+":basket:"+v);
      const quantity=basketRoll<.38?1:basketRoll<.66?2:basketRoll<.83?3:basketRoll<.93?5:basketRoll<.98?10:basketRoll<.995?20:25;
      const person=fakeNames[Math.floor(roll(key+":customer:"+v)*fakeNames.length)];
      buyerBaskets.push({visitor:v,name:person,email:"member"+String(Math.floor(roll(key+":email:"+v)*899999)+100000)+"@example.test",quantity});
      orders++;ticketCount+=quantity;
    }
  }
  const ads=Number((socialSpend+(scenario==="ad_spike"?hours*2:0)).toFixed(2));
  const ops=Number((hours*(.45+Math.floor(r*6)/100)).toFixed(2));
  s.simulatedHours=Number(s.simulatedHours||0)+hours;
  s.day=Math.max(1,Math.floor(s.simulatedHours/24)+1);
  s.lastTickAt=new Date(now).toISOString();
  // Load instant-win inventory and occupied ticket numbers together for all open
  // competitions. Both result sets remain complete and are separated by row kind.
  const inventoryRows=buyerBaskets.length&&(openComps.results||[]).length
    ? await db.prepare(`
        SELECT 'instant' AS kind,w.id,w.competition_key,w.ticket_number,w.prize_label,w.prize_value,w.status,
          SUM(w.prize_value) OVER (PARTITION BY w.competition_key) AS total_prize_value
        FROM pp_demo_instant_wins w INNER JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        UNION ALL
        SELECT 'entry' AS kind,NULL AS id,e.competition_key,e.ticket_number,NULL AS prize_label,NULL AS prize_value,
          NULL AS status,NULL AS total_prize_value
        FROM pp_demo_entries e INNER JOIN pp_demo_competitions c ON c.competition_key=e.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        ORDER BY 3,4
      `).all()
    : {results:[]};
  const instantWinsByTicket=new Map(),instantPrizeTotalsByCompetition=new Map(),occupiedTicketsByCompetition=new Map();
  for(const row of inventoryRows.results||[]){
    if(row.kind==="instant"){
      instantPrizeTotalsByCompetition.set(row.competition_key,Number(row.total_prize_value||0));
      if(row.status==="available")instantWinsByTicket.set(row.competition_key+":"+row.ticket_number,row);
    } else {
      if(!occupiedTicketsByCompetition.has(row.competition_key))occupiedTicketsByCompetition.set(row.competition_key,[]);
      occupiedTicketsByCompetition.get(row.competition_key).push(row);
    }
  }
  let actualTickets=0,cycleTicketRevenue=0,cyclePrizeAccrual=0,actualOrders=0;
  const activeCompetitions=openComps.results||[];
  for(let compIndex=0;compIndex<activeCompetitions.length;compIndex++){
    const comp=activeCompetitions[compIndex];
    const occupiedTickets=occupiedTicketsByCompetition.get(comp.competition_key)||[];
    const sold=occupiedTickets.length,cap=Math.max(0,Number(comp.ticket_limit)-sold);
    if(!cap)continue;
    const used=new Set(occupiedTickets.map(x=>Number(x.ticket_number)));
    const available=[];
    for(let n=1;n<=Number(comp.ticket_limit);n++)if(!used.has(n))available.push(n);
    // Shuffle available ticket numbers so every fictional order receives random, unique allocations.
    for(let i=available.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[available[i],available[j]]=[available[j],available[i]];}
    let cursor=0;
    const compStartTickets=actualTickets,compStartOrders=actualOrders;
    const totalPrizeCommitment=Number(comp.prize_value||0)+Number(instantPrizeTotalsByCompetition.get(comp.competition_key)||0);
    // Spread each cycle's fictional customer baskets across every approved
    // competition instead of exhausting the first competition before the next.
    const competitionBaskets=buyerBaskets.filter((_,index)=>index%activeCompetitions.length===compIndex);
    for(const basket of competitionBaskets){
      if(cursor>=available.length)break;
      const quantity=Math.min(basket.quantity,available.length-cursor);
      if(quantity<1)continue;
      const orderKey="demo-order-"+key.replace(/[^a-z0-9]/gi,"")+"-"+basket.visitor+"-"+comp.competition_key;
      const customerKey="demo-customer-"+basket.email.split("@")[0];
      const amount=Number((quantity*Number(comp.ticket_price||0)).toFixed(2));
      await db.prepare("INSERT OR IGNORE INTO pp_demo_customers(customer_key,customer_name,customer_email,created_at) VALUES(?,?,?,?)").bind(customerKey,basket.name,basket.email,nowIso()).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_orders(order_key,customer_key,customer_name,customer_email,competition_key,ticket_quantity,amount,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(orderKey,customerKey,basket.name,basket.email,comp.competition_key,quantity,amount,"paid_demo",nowIso()).run();
      for(let j=0;j<quantity;j++){
        const ticket=available[cursor++];
        await db.prepare("INSERT OR IGNORE INTO pp_demo_entries(entry_key,competition_key,ticket_number,customer_name,customer_email,created_at,order_key) VALUES(?,?,?,?,?,?,?)").bind(comp.competition_key+":"+ticket,comp.competition_key,ticket,basket.name,basket.email,nowIso(),orderKey).run();
        const instantWinKey=comp.competition_key+":"+ticket;
        const instantWin=instantWinsByTicket.get(instantWinKey);
        if(instantWin){
          instantWinsByTicket.delete(instantWinKey);
          await db.prepare("UPDATE pp_demo_instant_wins SET status='won',winner_name=?,winner_email=?,won_at=?,fulfilment_status='winner_selected',won_sim_hours=? WHERE id=? AND status='available'").bind(basket.name,basket.email,nowIso(),Number(s.simulatedHours||0),instantWin.id).run();
          await event(db,"instant-win:"+comp.competition_key+":"+ticket,"instant_win_won","Competition Operations","Customer Support","A fictional customer won "+instantWin.prize_label+" on ticket #"+ticket+" in "+comp.title+".",{competitionKey:comp.competition_key,ticketNumber:ticket,customerName:basket.name,prize:instantWin.prize_label,prizeValue:Number(instantWin.prize_value),demoOnly:true});
        }
      }
      await db.prepare("UPDATE pp_demo_customers SET order_count=order_count+1,ticket_count=ticket_count+?,total_spend=total_spend+? WHERE customer_key=?").bind(quantity,amount,customerKey).run();
      actualOrders++;actualTickets+=quantity;cycleTicketRevenue+=amount;
      cyclePrizeAccrual+=quantity*(totalPrizeCommitment/Math.max(1,Number(comp.ticket_limit||1)));
    }
    const soldNow=sold+(actualTickets-compStartTickets);
    if(soldNow>=Number(comp.ticket_limit)){
      const eligible=await db.prepare("SELECT e.ticket_number,e.customer_name,e.customer_email FROM pp_demo_entries e WHERE e.competition_key=? AND NOT EXISTS (SELECT 1 FROM pp_demo_instant_wins w WHERE w.competition_key=e.competition_key AND w.ticket_number=e.ticket_number) ORDER BY e.id").bind(comp.competition_key).all();
      const pool=eligible.results||[];
      const picked=pool[Math.floor(roll(key+comp.competition_key+":winner")*pool.length)];
      if(picked){
        await db.prepare("INSERT OR IGNORE INTO pp_demo_winners(competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,fulfilment_status,drawn_sim_hours) VALUES(?,?,?,?,?,?,?,?,?)").bind(comp.competition_key,picked.ticket_number,picked.customer_name,picked.customer_email,comp.prize,"winner_selected",nowIso(),"winner_selected",Number(s.simulatedHours||0)).run();
        await db.prepare("UPDATE pp_demo_competitions SET status='completed_demo' WHERE competition_key=?").bind(comp.competition_key).run();
        await event(db,"winner-drawn:"+comp.competition_key,"demo_winner_drawn","Competition Operations","Customer Support & Prize Fulfilment","A fictional winner was selected for "+comp.title+": "+picked.customer_name+" (ticket #"+picked.ticket_number+"), prize "+comp.prize+" (£"+Number(comp.prize_value||0).toFixed(2)+").",{competitionKey:comp.competition_key,ticketNumber:picked.ticket_number,customerName:picked.customer_name,prize:comp.prize,prizeValue:Number(comp.prize_value||0),demoOnly:true});
      }
    }
  }
  orders=actualOrders;
  ticketCount=actualTickets;
  // Reconcile revenue and prize liability only from the tickets actually allocated this cycle.
  const sales=Number(cycleTicketRevenue.toFixed(2));
  const prizes=Number(cyclePrizeAccrual.toFixed(2));
  if(actualTickets===0) orders=0;
  const registrations=orders;
  let feePercent=1.5,perOrderFee=0.20,configured={};
  try{
    const settings=await db.prepare("SELECT setting_key,setting_value FROM owner_settings WHERE setting_key IN ('default_comp_fee_rate','default_comp_order_fee','paw_fund_percent')").all();
    configured=Object.fromEntries((settings.results||[]).map(row=>[row.setting_key,Number(row.setting_value)]));
    if(Number.isFinite(configured.default_comp_fee_rate)&&configured.default_comp_fee_rate>=0&&configured.default_comp_fee_rate<100)feePercent=configured.default_comp_fee_rate;
    if(Number.isFinite(configured.default_comp_order_fee)&&configured.default_comp_order_fee>=0)perOrderFee=configured.default_comp_order_fee;
  }catch(error){if(!/no such table/i.test(error?.message||String(error)))throw error;}
  const fees=calculateDemoPaymentFees(sales,orders,feePercent,perOrderFee);
  const pawRate=Number.isFinite(configured.paw_fund_percent)&&configured.paw_fund_percent>=0&&configured.paw_fund_percent<=100?configured.paw_fund_percent:5;
  s.visits+=visits;s.customers+=registrations;s.followers+=newFollowers;s.orders+=orders;s.ticketEntries+=actualTickets;
  s.sales=Number((Number(s.sales||0)+sales).toFixed(2));s.paymentFees=Number((Number(s.paymentFees||0)+fees).toFixed(2));s.adSpend=Number((Number(s.adSpend||0)+ads).toFixed(2));s.prizeReserve=Number((Number(s.prizeReserve||0)+prizes).toFixed(2));s.operatingCosts=Number((Number(s.operatingCosts||0)+ops).toFixed(2));
  const periodSurplus=sales-fees-ads-ops-prizes;
  const paw=calculateDemoPawFund(periodSurplus,pawRate);
  s.pawFund=Math.round((Number(s.pawFund||0)+paw)*100)/100;
  s.operatingResult=Math.round((Number(s.operatingResult||0)+periodSurplus-paw)*100)/100;
  await saveState(db,s);
  await event(db,key,"business_tick","Simulation Engine","All departments",`Trading update: ${visits} fictional visits, ${registrations} customers, ${newFollowers} mock followers, ${orders} orders and ${actualTickets} allocated tickets. Ticket revenue £${sales.toFixed(2)}; payment fees £${fees.toFixed(2)}; prize reserve added £${prizes.toFixed(2)}; demo advertising £${ads.toFixed(2)}; operating costs £${ops.toFixed(2)}. Scenario: ${scenario}.`,{visits,socialClicks,socialSpend,registrations,newFollowers,orders,tickets:actualTickets,sales,fees,ads,prizes,ops,paw,source});
  // Reconcile both main and instant prize fulfilment from one combined read.
  const pendingPrizeRows=await db.prepare(`
    SELECT 'winner' AS kind,w.id,w.competition_key,w.ticket_number,w.customer_name,w.prize,
      w.drawn_sim_hours,w.fulfilment_status,c.prize_value AS prize_value,NULL AS won_sim_hours,
      NULL AS winner_name,NULL AS prize_label
    FROM pp_demo_winners w LEFT JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
    WHERE w.fulfilment_status!='mock_delivered'
    UNION ALL
    SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,
      NULL AS drawn_sim_hours,fulfilment_status,prize_value,won_sim_hours,winner_name,prize_label
    FROM pp_demo_instant_wins WHERE status='won' AND fulfilment_status!='mock_delivered'
  `).all();
  const pendingWinners=(pendingPrizeRows.results||[]).filter(row=>row.kind==="winner");
  const pendingInstantWins=(pendingPrizeRows.results||[]).filter(row=>row.kind==="instant");
  let prizePaymentsChanged=false;
  for(const winner of pendingWinners){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(winner.drawn_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==winner.fulfilment_status){
      let paidAmount=0;
      await db.prepare("UPDATE pp_demo_winners SET status='winner_notified_demo',notified_at=COALESCE(notified_at,?),fulfilment_status=? WHERE id=?").bind(nowIso(),next,winner.id).run();
      if(next==="mock_delivered"){
        paidAmount=Number(winner.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paidAmount).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paidAmount).toFixed(2));
        prizePaymentsChanged=true;
      }
      await event(db,"winner-fulfilment:"+winner.competition_key+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock winner workflow update for "+winner.customer_name+": "+next.replace("mock_","")+" for "+winner.prize+(paidAmount?". £"+paidAmount.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:winner.competition_key,customerName:winner.customer_name,fulfilmentStatus:next,prizePaid:paidAmount,demoOnly:true});
    }
  }
  if(prizePaymentsChanged) await saveState(db,s);
  for(const win of pendingInstantWins){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(win.won_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==win.fulfilment_status){
      let paid=0;
      await db.prepare("UPDATE pp_demo_instant_wins SET fulfilment_status=? WHERE id=?").bind(next,win.id).run();
      if(next==="mock_delivered"){
        paid=Number(win.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paid).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paid).toFixed(2));
        await saveState(db,s);
      }
      await event(db,"instant-win-fulfilment:"+win.id+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock instant-win fulfilment update for "+win.winner_name+": "+next.replace("mock_","")+" for "+win.prize_label+(paid?". £"+paid.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:win.competition_key,ticketNumber:win.ticket_number,winnerName:win.winner_name,prize:win.prize_label,fulfilmentStatus:next,prizePaid:paid,demoOnly:true});
    }
  }
  const conversion=visits?((orders/visits)*100).toFixed(1):"0.0";
  const adReturn=ads>0?(sales/ads).toFixed(2):"not applicable";
  const autoPaw=paw.toFixed(2);
  const manualPaw=Number(s.manualPawFund||0).toFixed(2);
  const handoffs=[
    ["Business Director","Finance & Reconciliation","Please reconcile this cycle's sales, advertising, operating costs and prize reserve."],
    ["Finance & Reconciliation","Competition Operations","Reserve summary is ready; check proposal downside against covered costs."],
    ["Competition Operations","Safety & Compliance","The fictional competition checklist needs a policy review; no public launch is authorised."],
    ["Marketing & Campaigns","Social Media Studio","Prepare channel-specific draft concepts from the fictional campaign brief."],
    ["Social Media Studio","Safety & Compliance","Mock-platform drafts are ready for a claims and safeguarding check."],
    ["Customer Support","Website Operations","A recurring fictional checkout question has been sent for journey review."],
    ["Website Operations","Security & Reliability","Synthetic journey status and any exceptions have been sent for monitoring."],
    ["Growth & Competitor Research","Marketing & Campaigns","Funnel findings and channel hypotheses are ready for campaign planning."],
    ["Paw Fund & Partnerships","Finance & Reconciliation","Automatic and manual Paw Fund movements are ready for reconciliation."],
    ["Customer Retention","Customer Support","Common support themes have been supplied for service-improvement ideas."],
    ["Safety & Compliance","Business Director","Policy checklist flags and owner-approval requirements are summarised."]
  ];
  for(let i=0;i<handoffs.length;i++){
    const [actor,target,msg]=handoffs[i];
    await event(db,key+":handoff:"+i,"robot_handoff",actor,target,msg,{demo:true,cycle:key});
  }
  await db.prepare("UPDATE pp_demo_tasks SET status='completed',updated_at=? WHERE status IN ('working','queued') AND robot NOT IN (SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?))").bind(nowIso(),nowIso()).run();
  const work = [
    ["director","Set priorities and coordinate department hand-offs","working","high",visits+" new fictional visits and "+orders+" pretend orders recorded; coordinating finance, competition, marketing and safety reviews."],
    ["competition","Review prize-reserve cover and downside assumptions","completed","high","Simulated reserve movement this cycle: £"+prizes.toFixed(2)+". Check proposed prize costs against conservative sales assumptions; no competition is launched."],
    ["finance","Reconcile this cycle's simulated trading figures","working","high","Sales £"+sales.toFixed(2)+"; payment fees £"+fees.toFixed(2)+"; advertising £"+ads.toFixed(2)+"; operating costs £"+ops.toFixed(2)+"; prize reserve added £"+prizes.toFixed(2)+"; automatic Paw Fund allocation £"+autoPaw+"; cumulative simulated prizes paid £"+Number(s.prizesPaid||0).toFixed(2)+". Manual top-ups to date £"+manualPaw+"."],
    ["marketing","Review campaign efficiency and conversion","completed","normal","This cycle's simulated sales-to-ad-spend ratio is "+adReturn+"; visitor-to-order conversion is "+conversion+"%. Recommend review only; no budget or campaign changes are made."],
    ["social","Publish approved mock posts and report campaign results","completed","normal",socialClicks+" simulated clicks and £"+socialSpend.toFixed(2)+" fictional ad spend recorded. Approved posts appear only in the private mock feed; no social account or advertising platform is connected."],
    ["support","Triage fictional member questions and complaints","completed","normal","Review sample questions about entries, pet profiles and checkout. Sensitive, payment or safeguarding cases must be escalated; no real messages are sent."],
    ["website","Check registration, pet-profile and checkout journeys","working","high","Review synthetic demo journeys and report broken steps. Payment success is never inferred from a browser screen; no live checkout is contacted."],
    ["security","Review access, demo isolation and service health","completed","high","Check available demo health signals and confirm this cycle did not call live integrations. This is a simulation check, not a security certification."],
    ["growth","Analyse funnel performance and public-market research","completed","normal","Visitor-to-order conversion: "+conversion+"%. Prepare sourced competitor research separately from simulated first-party figures; no estimate is presented as verified fact."],
    ["compliance","Check competition, advertising and safer-participation controls","completed","high","Review demo drafts against the configured policy checklist. Missing professional/legal evidence remains unverified; this robot cannot certify legal compliance."],
    ["pawfund","Reconcile automatic and owner-added Paw Fund contributions","completed","normal","Automatic allocation this cycle: £"+autoPaw+". Owner-added contributions to date: £"+manualPaw+". Keep the two sources separately identifiable; no donation or partner commitment is made."],
    ["retention","Review consent and suppression before retention drafts","queued","normal","Prepare fictional welcome and community-message ideas only. Any real send requires valid permissions, suppression checks and owner approval."],
    ["prize_sourcing","Research prize options and evidence-backed costs","completed","normal","Compare public prize options, supplier prices and availability; record source/date and mark unverified estimates."],
    ["competition_quality","Run proposal completeness and arithmetic checks","completed","high","Check prize, ticket price/cap, closing date, rules, photo, gross revenue and finance gate before owner review."],
    ["ticket_engine","Reconcile unique ticket allocation and remaining inventory","working","high","Check each fictional order against unique in-range ticket numbers; report duplicates, gaps and sold/remaining mismatches."],
    ["instant_wins","Reconcile preallocated instant-win ticket register","working","high","Verify unique pre-publication winning numbers, animal prize markers, won status and prize commitment totals."],
    ["draw_integrity","Check demo draw readiness and audit trail","completed","high","Verify the fictional eligible pool, excluded instant-win tickets, entry count and immutable draw evidence."],
    ["member_onboarding","Review synthetic registration and welcome journey","completed","normal","Check fictional registration steps, age-gate messaging, privacy notice and welcome drafts; no external messages are sent."],
    ["pet_profiles","Check companion profile persistence and controls","completed","normal","Review synthetic add/edit/hide/delete companion journeys and independent ON/OFF preferences."],
    ["community","Prepare safe pet-community activity ideas","queued","normal","Draft fictional community prompts and moderation scenarios; sensitive reports are routed to Support and Compliance."],
    ["seo_content","Audit pet-content metadata and internal links","completed","normal","Prepare original search-friendly content briefs and check headings, metadata and internal links."],
    ["email_content","Prepare consent-aware message drafts","queued","normal","Draft fictional transactional and marketing messages separately; no message is sent and suppression checks remain mandatory."],
    ["analytics","Reconcile visits, registrations, orders and conversion","completed","high","Check the cycle's synthetic funnel metrics and confirm demo labels, date range and metric definitions."],
    ["partnerships","Research future pet-friendly partnership prospects","completed","normal","Prepare a non-binding prospect brief for pet shops, cafes, vets and welfare services; no contact or commitment is made."],
    ["prize_fulfilment","Update fictional winner fulfilment checklist","queued","normal","Review mock winner verification, contact and delivery stages; no real winner is contacted and no item is ordered."],
    ["payment_reconciliation","Match simulated orders, tickets and fee assumptions","completed","high","Reconcile order values against ticket quantities and assumed payment fees; flag mismatches without editing source records."],
    ["refunds_disputes","Triage fictional refund and dispute scenarios","queued","normal","Prepare evidence checklists for synthetic cases; no payment reversal, refund or customer decision is made."],
    ["privacy","Review data minimisation and retention controls","completed","high","Check documented demo/live boundaries, profile data minimisation and privacy escalation requirements."],
    ["accessibility","Check mobile layout and accessible controls","completed","normal","Review mobile-first layouts, readable content, labels, keyboard access and tap-target issues."],
    ["reporting","Prepare owner business summary and action list","working","normal","Summarise reconciled demo results, published-only competition performance, pending approvals and open exceptions."]
  ];
  const pausedRobotsResult=await db.prepare("SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?)").bind(nowIso()).all();
  const pausedRobotIds=new Set((pausedRobotsResult.results||[]).map(row=>row.robot_id));
  // Preserve each robot's own task record and pause control while batching independent D1 writes.
  const taskTime=nowIso();
  const taskWrites=work.filter(([robot])=>!pausedRobotIds.has(robot)).map(([robot,title,status,priority,details])=>
    db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)")
      .bind(key+":task:"+robot,robot,title,status,priority,details,taskTime,taskTime)
  );
  if(taskWrites.length) await db.batch(taskWrites);
  // Finance actively flags a cumulative loss and gives the owner a practical recovery plan.
  if(Number(s.operatingResult||0)<0){
    const loss=Math.abs(Number(s.operatingResult||0)).toFixed(2);
    const financeAdvice="URGENT: Demo trading is £"+loss+" below break-even. Recovery plan: (1) increase qualified visits using approved organic pet-community content; (2) improve the visit-to-order conversion by checking the competition page, prize clarity and checkout journey; (3) direct attention to approved competitions with the strongest ticket sales; (4) compare each campaign's attributed clicks and ticket revenue, then recommend pausing any inefficient fictional campaign; (5) review operating cost assumptions and prize reserve before proposing new comps. Break-even requires additional contribution after prize reserve and costs. No prices, budgets, prizes or live settings are changed automatically; owner approval remains required.";
    await db.prepare("INSERT INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(task_key) DO UPDATE SET status='working',priority='urgent',details=excluded.details,updated_at=excluded.updated_at")
      .bind("finance-loss-recovery","finance","URGENT: Find a route back to profit","working","urgent",financeAdvice,nowIso(),nowIso()).run();
    await event(db,"finance-loss-alert-day-"+s.day,"finance_alert","Finance & Reconciliation","Business Director","Negative simulated operating result detected: -£"+loss+". Finance has opened a recovery plan focused on more qualified visits, better conversion, competition sales performance and cost control.",{operatingResult:Number(s.operatingResult||0),loss:Number(loss),recommendations:["increase qualified organic traffic","improve visit-to-order conversion","prioritise best-selling approved competitions","review campaign efficiency","review operating costs and prize reserve"],demoOnly:true});
  } else {
    await db.prepare("UPDATE pp_demo_tasks SET status='completed',details='Trading is currently at or above simulated break-even. Continue monitoring sales conversion, campaign efficiency and operating costs.',updated_at=? WHERE task_key='finance-loss-recovery'").bind(nowIso()).run();
  }
  return s;
}
export async function demoScheduledTick(db) {
  // Do not create the full demo schema on every hourly wake-up while the demo is idle.
  let existing;
  try {
    existing = await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  } catch (error) {
    if (/no such table/i.test(error?.message || String(error))) return null;
    throw error;
  }
  if (!existing) return null; // The owner starts the trial by opening Demo HQ.
  const state=await getState(db,existing);
  return await demoTick(db,"scheduled",state);
}

export async function demoPublicCompetitions(db) {
  await schema(db);
  // Restrict public-facing reads to competitions that are actually visible.
  const result=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo') ORDER BY id DESC").all();
  const prizeRows=await db.prepare(`
    SELECT 'winner' AS kind,id AS record_id,competition_key,ticket_number,customer_name,prize,drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_winners
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'instant' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      prize_label,prize_value,emoji,status,winner_name,won_at
    FROM pp_demo_instant_wins
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'entry' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_entries
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    ORDER BY competition_key,ticket_number
  `).all();
  const winners=new Map(),instantWins=new Map(),entriesByCompetition=new Map();
  for(const row of prizeRows.results||[]){
    if(row.kind==="winner"){
      const current=winners.get(row.competition_key);
      if(!current||Number(row.record_id)>Number(current.record_id))winners.set(row.competition_key,{record_id:Number(row.record_id),competition_key:row.competition_key,ticket_number:row.ticket_number,customer_name:row.customer_name,prize:row.prize,drawn_at:row.drawn_at});
    } else if(row.kind==="instant"){
      if(!instantWins.has(row.competition_key))instantWins.set(row.competition_key,[]);
      instantWins.get(row.competition_key).push({competition_key:row.competition_key,ticket_number:row.ticket_number,prize_label:row.prize_label,prize_value:Number(row.prize_value||0),emoji:row.emoji,status:row.status,winner_name:row.winner_name,won_at:row.won_at});
    } else {
      if(!entriesByCompetition.has(row.competition_key))entriesByCompetition.set(row.competition_key,[]);
      entriesByCompetition.get(row.competition_key).push(Number(row.ticket_number));
    }
  }
  for(const rows of instantWins.values())rows.sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number));
  for(const winner of winners.values())delete winner.record_id;
  return (result.results||[]).map(c=>({
    ticket_statuses:{
      sold:entriesByCompetition.get(c.competition_key)||[],
      instant_won:(instantWins.get(c.competition_key)||[]).filter(w=>w.status==="won").map(w=>Number(w.ticket_number)),
      winning:winners.get(c.competition_key)?[Number(winners.get(c.competition_key).ticket_number)]:[]
    },
    competition_key:c.competition_key,title:c.title,prize:c.prize,prize_value:Number(c.prize_value||0),
    description:c.description||"",image_url:c.image_url||"",closing_date:c.closing_date||"",rules:c.rules||"",
    ticket_price:Number(c.ticket_price||0),ticket_limit:Number(c.ticket_limit||0),tickets_sold:(entriesByCompetition.get(c.competition_key)||[]).length,
    tickets_remaining:Math.max(0,Number(c.ticket_limit||0)-(entriesByCompetition.get(c.competition_key)||[]).length),status:c.status,
    published_at:c.published_at||c.created_at,winner:winners.get(c.competition_key)||null,
    instant_wins:instantWins.get(c.competition_key)||[],financial:JSON.parse(c.financial_json||"{}"),demo_only:true
  }));
}

export async function demoSnapshot(db, stateOverride=null) {
  const s=stateOverride||await getState(db);
  // Maintain an independent proposal pipeline: new drafts may be created every six
  // simulated hours while automatic creation is enabled. Pending approvals never block
  // other proposals, and the owner can pause automation without stopping existing comps.
  if(s.ownerStarted && s.status==="running") await ensureNextCompetitionDraft(db,s,false);
  // Recover approved demo competitions whose campaign was left blocked by an earlier
  // false-positive compliance result. The original approval is already final, so
  // this repair belongs in the snapshot/reconciliation path, not the approval handler.
  const blockedCampaigns=await db.prepare("SELECT c.competition_key FROM pp_demo_competitions c JOIN pp_demo_campaigns m ON m.competition_key=c.competition_key WHERE c.status='owner_approved_demo' AND m.status='compliance_blocked' ORDER BY c.id").all();
  for(const row of blockedCampaigns.results||[]) await createSocialPack(db,row.competition_key,nowIso());
  const [activityRows,competitionRows,marketingRows,winnerRows,orders,withdrawals,withdrawalTotalsResult,robotControls,financeSettingsRows]=await Promise.all([
    db.prepare(`
      SELECT 'event' AS kind,id,event_type,actor,target,message,NULL AS robot,NULL AS title,NULL AS status,NULL AS priority,NULL AS details,NULL AS approval_key,NULL AS category,created_at,NULL AS updated_at
      FROM (SELECT id,event_type,actor,target,message,created_at FROM pp_demo_events ORDER BY id DESC LIMIT 25)
      UNION ALL
      SELECT 'task' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,robot,title,status,priority,details,NULL AS approval_key,NULL AS category,NULL AS created_at,updated_at
      FROM (SELECT id,robot,title,status,priority,details,updated_at FROM pp_demo_tasks ORDER BY id DESC LIMIT 90)
      UNION ALL
      SELECT 'approval' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,NULL AS robot,title,status,NULL AS priority,details,approval_key,category,created_at,NULL AS updated_at
      FROM (SELECT id,approval_key,category,title,details,status,created_at FROM pp_demo_approvals ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare("WITH recent AS (SELECT * FROM pp_demo_competitions WHERE competition_key IN (SELECT substr(approval_key,13) FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork')) UNION SELECT * FROM (SELECT * FROM pp_demo_competitions ORDER BY id DESC LIMIT 50)), entry_totals AS (SELECT competition_key,COUNT(*) AS tickets_sold FROM pp_demo_entries WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), order_totals AS (SELECT competition_key,COALESCE(SUM(amount),0) AS revenue,COUNT(*) AS order_count FROM pp_demo_orders WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), campaign_totals AS (SELECT competition_key,COALESCE(SUM(spent_total),0) AS marketing_spend FROM pp_demo_campaigns WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), instant_totals AS (SELECT competition_key,COALESCE(SUM(prize_value),0) AS instant_prize_cost,COALESCE(SUM(CASE WHEN fulfilment_status='mock_delivered' THEN prize_value ELSE 0 END),0) AS instant_prizes_paid FROM pp_demo_instant_wins WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), winner_totals AS (SELECT competition_key,MAX(CASE WHEN fulfilment_status='mock_delivered' THEN 1 ELSE 0 END) AS main_prize_delivered FROM pp_demo_winners WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key) SELECT c.*,COALESCE(e.tickets_sold,0) AS tickets_sold,COALESCE(o.revenue,0) AS revenue,COALESCE(o.order_count,0) AS order_count,COALESCE(m.marketing_spend,0) AS marketing_spend,COALESCE(i.instant_prize_cost,0) AS instant_prize_cost,COALESCE(i.instant_prizes_paid,0) AS instant_prizes_paid,CASE WHEN COALESCE(w.main_prize_delivered,0)=1 THEN c.prize_value ELSE 0 END AS main_prize_paid FROM recent c LEFT JOIN entry_totals e ON e.competition_key=c.competition_key LEFT JOIN order_totals o ON o.competition_key=c.competition_key LEFT JOIN campaign_totals m ON m.competition_key=c.competition_key LEFT JOIN instant_totals i ON i.competition_key=c.competition_key LEFT JOIN winner_totals w ON w.competition_key=c.competition_key ORDER BY c.id DESC").all(),
    db.prepare(`
      SELECT 'campaign' AS kind,id,campaign_key,competition_key,name,daily_budget,status,spend_day,spent_today,spent_total,created_at,
        NULL AS post_key,NULL AS platform,NULL AS caption,NULL AS creative_brief,NULL AS reach,NULL AS clicks,NULL AS updated_at
      FROM (SELECT * FROM pp_demo_campaigns ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'post' AS kind,id,campaign_key,NULL AS competition_key,NULL AS name,NULL AS daily_budget,status,NULL AS spend_day,NULL AS spent_today,NULL AS spent_total,created_at,
        post_key,platform,caption,creative_brief,reach,clicks,updated_at
      FROM (SELECT * FROM pp_demo_posts ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare(`
      SELECT 'winner' AS kind,id,competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,notified_at,fulfilment_status,drawn_sim_hours,
        NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS winner_name,NULL AS winner_email,NULL AS won_at
      FROM (SELECT * FROM pp_demo_winners ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS customer_email,NULL AS prize,status,NULL AS drawn_at,NULL AS notified_at,fulfilment_status,won_sim_hours,
        prize_label,prize_value,emoji,winner_name,winner_email,won_at
      FROM pp_demo_instant_wins
    `).all(),
    db.prepare("SELECT o.*,c.title AS competition_title FROM pp_demo_orders o LEFT JOIN pp_demo_competitions c ON c.competition_key=o.competition_key ORDER BY o.created_at DESC LIMIT 30").all(),
    db.prepare("SELECT * FROM pp_demo_withdrawals ORDER BY id DESC LIMIT 50").all(),
    db.prepare("SELECT COUNT(*) AS requests,COALESCE(SUM(CASE WHEN status='manual_review' THEN amount ELSE 0 END),0) AS manual_review,COALESCE(SUM(CASE WHEN status='approved' THEN amount ELSE 0 END),0) AS approved,COALESCE(SUM(CASE WHEN status='paid' THEN amount ELSE 0 END),0) AS paid,SUM(CASE WHEN status IN ('auto_queue','manual_review','approved') THEN 1 ELSE 0 END) AS pending_count FROM pp_demo_withdrawals").first(),
    db.prepare("SELECT robot_id,is_paused,paused_until,note FROM pp_demo_robot_controls").all(),
    db.prepare("SELECT setting_key,setting_value FROM owner_settings WHERE setting_key IN ('default_comp_fee_rate','default_comp_order_fee','paw_fund_percent')").all()
  ]);
  const activity=activityRows.results||[];
  const events={results:activity.filter(row=>row.kind==="event").map(row=>({id:row.id,event_type:row.event_type,actor:row.actor,target:row.target,message:row.message,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const tasks={results:activity.filter(row=>row.kind==="task").map(row=>({id:row.id,robot:row.robot,title:row.title,status:row.status,priority:row.priority,details:row.details,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const approvals={results:activity.filter(row=>row.kind==="approval").map(row=>({id:row.id,approval_key:row.approval_key,category:row.category,title:row.title,details:row.details,status:row.status,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const financeRows=competitionRows;
  const pendingCompetitionKeys=new Set(approvals.results.filter(a=>a.status==='pending'&&['competition_proposal','competition_artwork'].includes(a.category)).map(a=>String(a.approval_key||'').replace(/^competition-artwork:/,'').replace(/^competition:/,'')));const competitionList=competitionRows.results||[];const competitions={results:[...competitionList.filter(c=>pendingCompetitionKeys.has(c.competition_key)),...competitionList.filter(c=>!pendingCompetitionKeys.has(c.competition_key)).slice(0,20)]};
  const marketing=marketingRows.results||[];
  const campaigns={results:marketing.filter(row=>row.kind==="campaign").map(row=>({id:row.id,campaign_key:row.campaign_key,competition_key:row.competition_key,name:row.name,daily_budget:row.daily_budget,status:row.status,spend_day:row.spend_day,spent_today:row.spent_today,spent_total:row.spent_total,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const posts={results:marketing.filter(row=>row.kind==="post").map(row=>({id:row.id,post_key:row.post_key,campaign_key:row.campaign_key,platform:row.platform,caption:row.caption,creative_brief:row.creative_brief,status:row.status,reach:row.reach,clicks:row.clicks,created_at:row.created_at,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const prizeActivity=winnerRows.results||[];
  const winners={results:prizeActivity.filter(row=>row.kind==="winner").map(({kind,prize_label,prize_value,emoji,winner_name,winner_email,won_at,...row})=>row).sort((a,b)=>b.id-a.id)};
  const instantWins={results:prizeActivity.filter(row=>row.kind==="instant").map(({kind,customer_name,customer_email,prize,drawn_at,notified_at,drawn_sim_hours,...row})=>row).sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number))};
  const instantWinsByCompetition=new Map();
  for(const row of instantWins.results){if(!instantWinsByCompetition.has(row.competition_key))instantWinsByCompetition.set(row.competition_key,[]);instantWinsByCompetition.get(row.competition_key).push(row);}
  const financeSettings=Object.fromEntries((financeSettingsRows.results||[]).map(row=>[row.setting_key,Number(row.setting_value)]));
  const financeFeePercent=Number.isFinite(financeSettings.default_comp_fee_rate)&&financeSettings.default_comp_fee_rate>=0&&financeSettings.default_comp_fee_rate<100?financeSettings.default_comp_fee_rate:1.5;
  const financeOrderFee=Number.isFinite(financeSettings.default_comp_order_fee)&&financeSettings.default_comp_order_fee>=0?financeSettings.default_comp_order_fee:0.20;
  const financePawRate=Number.isFinite(financeSettings.paw_fund_percent)&&financeSettings.paw_fund_percent>=0&&financeSettings.paw_fund_percent<=100?financeSettings.paw_fund_percent:5;
  const competitionFinance=(financeRows.results||[]).map(row=>{
    const sold=Number(row.tickets_sold||0),revenue=Number(row.revenue||0),ordersCount=Number(row.order_count||0),fees=calculateDemoPaymentFees(revenue,ordersCount,financeFeePercent,financeOrderFee);
    const totalPrize=Number(row.prize_value||0)+Number(row.instant_prize_cost||0),prizeCostRecognized=Number((Math.max(0,sold)/Math.max(1,Number(row.ticket_limit||1))*totalPrize).toFixed(2)),prizePaid=Number(row.instant_prizes_paid||0)+Number(row.main_prize_paid||0),reserve=Math.max(0,Number((prizeCostRecognized-prizePaid).toFixed(2)));
    const marketing=Number(row.marketing_spend||0),operating=allocateOperatingCost(revenue,s.sales,s.operatingCosts);
    const beforePaw=Number((revenue-fees-marketing-operating-prizeCostRecognized).toFixed(2)),pawFund=calculateDemoPawFund(beforePaw,financePawRate);
    return {...row,tickets_sold:sold,revenue,fees,total_prize_commitment:totalPrize,prize_cost_recognized:prizeCostRecognized,prize_paid:prizePaid,prize_reserve:reserve,marketing_spend:marketing,operating_cost_estimate:operating,paw_fund_estimate:pawFund,profit_estimate:Number((beforePaw-pawFund).toFixed(2)),instant_wins:instantWinsByCompetition.get(row.competition_key)||[]};
  });
  const liveFinance=competitionFinance.filter(row=>["owner_approved_demo","open_demo","completed_demo"].includes(row.status));
  const withdrawalRows=withdrawals.results||[];
  // Keep the on-screen request list deliberately recent, but calculate headline
  // totals across the complete ledger so older requests never disappear from
  // lifetime finance figures when the list grows beyond its 50-row display.
  const withdrawalTotalsRow=withdrawalTotalsResult||{};
  const withdrawalTotals={requests:Number(withdrawalTotalsRow.requests||0),manualReview:Number(withdrawalTotalsRow.manual_review||0),approved:Number(withdrawalTotalsRow.approved||0),paid:Number(withdrawalTotalsRow.paid||0),pendingCount:Number(withdrawalTotalsRow.pending_count||0)};
  const liveFinanceTotals={competitions:liveFinance.length,ticketsSold:Number(s.ticketEntries||0),revenue:Number(Number(s.sales||0).toFixed(2)),fees:Number(Number(s.paymentFees||0).toFixed(2)),prizeReserve:Number(Number(s.prizeReserve||0).toFixed(2)),marketing:Number(Number(s.adSpend||0).toFixed(2)),operating:Number(Number(s.operatingCosts||0).toFixed(2)),pawFund:Number(Number(s.pawFund||0).toFixed(2)),profit:Number(Number(s.operatingResult||0).toFixed(2)),withdrawalsRequested:withdrawalRows.reduce((n,x)=>n+Number(x.amount||0),0),withdrawalsManualReview:withdrawalTotals.manualReview,withdrawalsApproved:withdrawalTotals.approved,withdrawalsPaid:withdrawalTotals.paid,withdrawalsPendingCount:withdrawalTotals.pendingCount};
  const latestByRobot=new Map();
  for(const task of tasks.results||[]) if(!latestByRobot.has(task.robot)) latestByRobot.set(task.robot,task);
  const controlsByRobot=new Map((robotControls.results||[]).map(x=>[x.robot_id,x]));
  return {demo:true,label:"DEMO — FICTIONAL DATA",state:s,robots:ROBOTS.map(([id,emoji,name,job])=>{const task=latestByRobot.get(id),control=controlsByRobot.get(id),isPaused=!!control?.is_paused&&(!control.paused_until||Date.parse(control.paused_until)>Date.now());return {id,emoji,name,job,role:ROBOT_ROLES.find(r=>r.id===id),status:isPaused?"paused":s.status==="running"?(task?.status==="paused"?"waiting":task?.status||"waiting"):s.status,currentTask:isPaused?"Paused by owner"+(control.paused_until?" until "+new Date(control.paused_until).toLocaleTimeString():" until resumed"):task?.status==="paused"?"Ready for next task":task?.title||"Awaiting first simulation cycle",pausedUntil:isPaused?control.paused_until:null};}),events:events.results||[],tasks:tasks.results||[],approvals:approvals.results||[],competitions:competitions.results||[],competitionFinance,winners:winners.results||[],withdrawals:withdrawalRows,withdrawalTotals,campaigns:campaigns.results||[],posts:posts.results||[],orders:orders.results||[],liveFinanceTotals,serverTime:nowIso()};
}
export async function demoControl(db,action,value,requestId) {
  let s=await getState(db);
  if(action==="pause") s.status="paused";
  else if(action==="resume") {
    if(!s.ownerStarted) {
      s.ownerStarted=true;s.status="running";s.competitionCreationPaused=false;s.startedAt=nowIso();s.lastTickAt=nowIso();s.trialEndsAt=new Date(Date.now()+30*86400000).toISOString();
      await event(db,"demo-owner-start:"+s.startedAt,"demo_started","Owner","All departments","Owner explicitly started the 30-day demo trial. The simulation may now run automatically until paused or the trial ends.",{demoOnly:true,ownerStarted:true});
      // Persist the started state before proposal creation. If Cloudflare/D1 is
      // temporarily throttled, the next dashboard refresh can safely retry.
      await saveState(db,s);
      // Prepare the first pre-made competition immediately; it remains unpublished.
      const firstProposal=await ensureNextCompetitionDraft(db,s,false);
      if(!firstProposal){
        const pending=await db.prepare("SELECT id FROM pp_demo_approvals WHERE status='pending' AND category='competition_proposal' LIMIT 1").first();
        const inFlight=await db.prepare("SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1").first();
        if(!pending&&!inFlight) throw new Error("The demo started, but its first competition could not be saved. Please retry once; if this repeats, check the Cloudflare D1 usage limit.");
      }
    } else if(s.trialEndsAt && Date.now()<Date.parse(s.trialEndsAt)) s.status="running";
    else throw new Error("This 30-day demo trial has expired. Use the owner reset control only if you intend to start a fresh trial.");
  }
  else if(action==="robot_control") {
    const robotId=String(value?.robot_id||""),mode=String(value?.mode||"");
    if(!ROBOTS.some(row=>row[0]===robotId)) throw new Error("Choose a valid robot.");
    if(!["pause_1m","pause","resume"].includes(mode)) throw new Error("Choose pause for one minute, pause until resumed, or resume.");
    const until=mode==="pause_1m"?new Date(Date.now()+60000).toISOString():null;
    if(mode==="resume"){
      await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=?").bind(robotId).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Owner resumed this robot.',updated_at=? WHERE robot=? AND status='paused'").bind(nowIso(),robotId).run();
    } else {
      await db.prepare("INSERT INTO pp_demo_robot_controls(robot_id,is_paused,paused_until,note,updated_at) VALUES(?,1,?,?,?) ON CONFLICT(robot_id) DO UPDATE SET is_paused=1,paused_until=excluded.paused_until,note=excluded.note,updated_at=excluded.updated_at")
        .bind(robotId,until,mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until manually resumed.",nowIso()).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='paused',details=details||' · Paused manually by owner.',updated_at=? WHERE robot=? AND status IN ('working','queued')").bind(nowIso(),robotId).run();
    }
    const robot=ROBOTS.find(row=>row[0]===robotId);
    await event(db,"robot-control:"+robotId+":"+mode+":"+Date.now(),"robot_manual_control","Owner",robot[2],mode==="resume"?"Owner resumed this robot.":mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until resumed.",{robotId,mode,pausedUntil:until,demoOnly:true});
  }
  else if(action==="withdrawal_request") {
    const winnerId=Number(value?.winner_id||0),isTest=value?.test===true;
    if(!winnerId&&!isTest) throw new Error("Choose a winner or create the clearly marked test withdrawal.");
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the withdrawal request.");
    let customerName,customerEmail,prizeLabel,amount,source,winner=null;
    if(isTest){
      customerName="Amelia Clarke · Test Winner";customerEmail="amelia.test@example.test";prizeLabel="£1,250 cash prize · test scenario";amount=1250;source="test_scenario";
    } else {
      winner=await db.prepare("SELECT w.id,w.customer_name,w.customer_email,w.prize,c.prize_value FROM pp_demo_winners w JOIN pp_demo_competitions c ON c.competition_key=w.competition_key WHERE w.id=?").bind(winnerId).first();
      if(!winner||!/cash/i.test(winner.prize||"")) throw new Error("Only a fictional cash-prize winner can request a cash withdrawal.");
      customerName=winner.customer_name;customerEmail=winner.customer_email;prizeLabel=winner.prize;amount=Number(winner.prize_value||0);source="competition_winner";
    }
    const status=amount>1000?"manual_review":"auto_queue",key="withdrawal:"+requestId;
    await db.prepare("INSERT OR IGNORE INTO pp_demo_withdrawals(request_key,winner_id,customer_name,customer_email,prize_label,amount,status,source,requested_at,admin_notes) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .bind(key,winner?winner.id:null,customerName,customerEmail,prizeLabel,amount,status,source,nowIso(),isTest?"Test-only workflow; no customer or payment exists.":"Fictional winner request; no payment provider is connected.").run();
    await event(db,key,"demo_withdrawal_requested","Winner","Owner","A fictional winner requested £"+amount.toFixed(2)+" for "+prizeLabel+". "+(status==="manual_review"?"This exceeds £1,000 and is waiting for your manual approval.":"This request is in the simulated standard queue."),{amount,status,source,winnerId:winner?.id||null,demoOnly:true});
  }
  else if(action==="withdrawal_decision") {
    const id=Number(value?.id),decision=String(value?.decision||"");
    if(!Number.isInteger(id)||id<1||!["approved","rejected","paid"].includes(decision)) throw new Error("Choose a valid withdrawal and decision.");
    const row=await db.prepare("SELECT * FROM pp_demo_withdrawals WHERE id=?").bind(id).first();
    if(!row) throw new Error("Withdrawal request not found.");
    if(row.status==="paid"||row.status==="rejected") throw new Error("This withdrawal has already been closed.");
    if(Number(row.amount)>1000&&row.status==="manual_review"&&!["approved","rejected"].includes(decision)) throw new Error("Withdrawals over £1,000 must be manually approved first.");
    if(decision==="paid"&&row.status!=="approved") throw new Error("Approve the withdrawal before recording it as paid.");
    if(decision==="approved"&&row.status!=="manual_review"&&row.status!=="auto_queue") throw new Error("Only a queued withdrawal can be approved.");
    await db.prepare("UPDATE pp_demo_withdrawals SET status=?,reviewed_at=CASE WHEN ? IN ('approved','rejected') THEN ? ELSE reviewed_at END,paid_at=CASE WHEN ?='paid' THEN ? ELSE paid_at END,admin_notes=admin_notes||? WHERE id=?")
      .bind(decision,decision,nowIso(),decision,nowIso()," · Owner action: "+decision+".",id).run();
    await event(db,"withdrawal-decision:"+id+":"+decision,"demo_withdrawal_"+decision,"Owner","Finance & Reconciliation","Owner "+decision+" the fictional £"+Number(row.amount).toFixed(2)+" withdrawal for "+row.customer_name+". This is demo bookkeeping only; no payment was sent.",{withdrawalId:id,amount:Number(row.amount),decision,source:row.source,demoOnly:true});
  }
  else if(action==="competition_creation") {
    if(typeof value!=="boolean") throw new Error("Choose whether competition creation is paused.");
    s.competitionCreationPaused=value;
    await event(db,"competition-creation:"+value+":"+Date.now(),"owner_control","Owner","Competition Operations",value?"Owner paused automatic competition creation. Other departments will continue working.":"Owner resumed automatic competition creation.",{paused:value,demoOnly:true});
  }
  else if(action==="scenario" && ["balanced","quiet","surge","ad_spike"].includes(value)) s.scenario=value;
  else if(action==="speed" && [1,2,4,8].includes(Number(value))) s.speed=Number(value);
  else if(action==="competition_edit") {
    const id=Number(value?.id),title=String(value?.title||"").trim(),prize=String(value?.prize||"").trim(),description=String(value?.description||"").trim(),rules=String(value?.rules||"").trim(),imageUrl=String(value?.image_url||"").trim(),closingDate=String(value?.closing_date||"").trim();
    const prizeValue=roundPrizeDown(value?.prize_value),ticketPrice=Number(value?.ticket_price),ticketLimit=Math.floor(Number(value?.ticket_limit));
    const comp=await db.prepare("SELECT competition_key,ticket_price,ticket_limit,prize_value,financial_json,status FROM pp_demo_competitions WHERE id=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(id).first();
    if(!comp)throw new Error("This proposal is no longer awaiting owner review.");
    if(!title||!prize||!Number.isFinite(prizeValue)||prizeValue<=0||!Number.isFinite(ticketPrice)||ticketPrice<=0||!Number.isInteger(ticketLimit)||ticketLimit<1)throw new Error("Complete the title, prize, prize value, ticket price and ticket limit.");
    if(ticketLimit>1000000)throw new Error("Ticket quantity cannot exceed 1,000,000.");
    const entries=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_entries WHERE competition_key=?").bind(comp.competition_key).first();
    if(Number(entries?.total||0)>0&&(ticketPrice!==Number(comp.ticket_price)||ticketLimit!==Number(comp.ticket_limit)||prizeValue!==Number(comp.prize_value)))throw new Error("Ticket and prize figures can only be changed before simulated sales begin.");
    if(imageUrl&&!/^data:image\/(jpeg|png|webp);base64,/i.test(imageUrl)&&!/^https:\/\//i.test(imageUrl))throw new Error("Use an uploaded photo or a secure https image URL.");
    const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
    const winsResult=await db.prepare("SELECT prize_label,prize_value,emoji FROM pp_demo_instant_wins WHERE competition_key=? ORDER BY id").bind(comp.competition_key).all();
    const existingWins=winsResult.results||[];
    const suppliedWins=Array.isArray(value?.instant_prizes)?value.instant_prizes:null;
    const wins=suppliedWins===null?existingWins:suppliedWins.map((w)=>({prize_label:String(w?.label||"").trim(),prize_value:roundPrizeDown(w?.value),emoji:String(w?.emoji||"🐾")}));
    if(wins.length>250)throw new Error("A competition can have up to 250 instant-win prizes in this builder.");
    if(wins.some(w=>!w.prize_label||w.prize_label.length>120||!Number.isFinite(Number(w.prize_value))||Number(w.prize_value)<=0||Number(w.prize_value)>1000000))throw new Error("Every instant-win prize needs a description and a value greater than £0.");
    const instantPrizeCost=wins.reduce((sum,w)=>sum+roundPrizeDown(w.prize_value||0),0);
    const totalPrizeCost=Number((prizeValue+instantPrizeCost).toFixed(2));
    const assumptions={paymentFeePercent:Number(value?.payment_fee_percent??1.5),perOrderFee:Number(value?.per_order_fee??0.20),averageTicketsPerOrder:Number(value?.average_tickets_per_order??2),marketing:Number(value?.marketing_cost??84),operating:Number(value?.operating_cost??84),pawFundPercent:Number(value?.paw_fund_percent??5)};
    if(Object.values(assumptions).some(n=>!Number.isFinite(n)||n<0)||assumptions.averageTicketsPerOrder<1||assumptions.pawFundPercent>100||assumptions.paymentFeePercent>100)throw new Error("Check the editable fee, cost and Paw Fund assumptions.");
    const forecasts=[0.5,0.7,1].map(sellThrough=>{
      const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
      const orders=Math.max(1,Math.ceil(tickets/assumptions.averageTicketsPerOrder));
      const fees=Number((revenue*assumptions.paymentFeePercent/100+orders*assumptions.perOrderFee).toFixed(2));
      const beforePaw=Number((revenue-totalPrizeCost-fees-assumptions.marketing-assumptions.operating).toFixed(2));
      const pawFund=Number((Math.max(0,beforePaw)*assumptions.pawFundPercent/100).toFixed(2));
      const profit=Number((beforePaw-pawFund).toFixed(2));
      return {sellThrough,tickets,revenue,fees,marketing:assumptions.marketing,operating:assumptions.operating,totalPrizeCost,pawFund,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0};
    });
    const maximumGross=Number((ticketLimit*ticketPrice).toFixed(2));
    const viability=forecasts[1].profit<=0?"RED":forecasts[1].margin>=80?"GREEN":"AMBER";
    const breakEvenTickets=Math.min(ticketLimit,Math.ceil((totalPrizeCost+168)/(ticketPrice*(1-assumptions.paymentFeePercent/100)-assumptions.perOrderFee/assumptions.averageTicketsPerOrder)));
    Object.assign(plan,{maximumGross,mainPrizeCost:prizeValue,instantPrizeCost,totalPrizeCost,assumptions,forecasts,breakEvenTickets,viability,checkedAt:nowIso()});
    const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
    for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
    await db.prepare("DELETE FROM pp_demo_instant_wins WHERE competition_key=?").bind(comp.competition_key).run();
    const winStatements=wins.map((w,i)=>db.prepare("INSERT INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(comp.competition_key,pool[i],w.prize_label,Number(w.prize_value||0),w.emoji||"🐾"));
    if(winStatements.length)await db.batch(winStatements);
    await db.prepare("UPDATE pp_demo_competitions SET title=?,prize=?,prize_value=?,ticket_price=?,ticket_limit=?,description=?,image_url=?,closing_date=?,rules=?,financial_json=? WHERE id=?").bind(title,prize,prizeValue,ticketPrice,ticketLimit,description,imageUrl,closingDate,rules,JSON.stringify(plan),id).run();
    const detail="EDITED COMPETITION FINANCIAL CHECK · "+viability+" at 70% against the 80% target margin. Main prize £"+prizeValue.toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Ticket £"+ticketPrice.toFixed(2)+"; cap "+ticketLimit+"; maximum gross £"+maximumGross.toFixed(2)+". "+forecasts.map(f=>Math.round(f.sellThrough*100)+"% sold ("+f.tickets+") £"+f.revenue.toFixed(2)+" revenue / £"+f.profit.toFixed(2)+" estimated profit / £"+f.pawFund.toFixed(2)+" Paw Fund").join("; ")+". Break-even "+breakEvenTickets+" tickets. Ticket allocation and forecasts recalculated. "+(closingDate?"Proposed closing date: "+closingDate+". ":"")+"Owner must approve. Demo only.";
    const approvalKey=comp.status==="artwork_pending"?"competition-artwork:"+comp.competition_key:"competition:"+comp.competition_key;
    await db.prepare("UPDATE pp_demo_approvals SET title=?,details=? WHERE approval_key=? AND status='pending'").bind(comp.status==="artwork_pending"?"Final artwork approval: "+title:"Approve demo competition proposal: "+title,detail,approvalKey).run();
    await event(db,"competition-edited:"+comp.competition_key+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner edited the proposal and saved its photo and financial details. It remains unpublished pending explicit approval.",{competitionKey:comp.competition_key,demoOnly:true});
  }
  else if(action==="instant_win_emoji") {
    const competitionKey=String(value?.competition_key||""),ticketNumber=Number(value?.ticket_number),emoji=String(value?.emoji||"").trim();
    if(!competitionKey||!Number.isInteger(ticketNumber)||ticketNumber<1||!emoji||emoji.length>12)throw new Error("Enter a valid ticket number and one animal-related emoji.");
    const comp=await db.prepare("SELECT status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
    if(!comp||comp.status!=="awaiting_owner_review")throw new Error("Prize icons can only be edited before a competition is published.");
    const result=await db.prepare("UPDATE pp_demo_instant_wins SET emoji=? WHERE competition_key=? AND ticket_number=? AND status='available'").bind(emoji,competitionKey,ticketNumber).run();
    if(result.meta?.changes!==1)throw new Error("That instant-win ticket could not be updated.");
    await event(db,"instant-win-icon:"+competitionKey+":"+ticketNumber+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner changed the animal icon for instant-win ticket #"+ticketNumber+".",{competitionKey,ticketNumber,emoji,demoOnly:true});
  }
  else if(action==="approval") {
    const id=Number(value?.id);
    const decision=value?.decision;
    if(!Number.isInteger(id)||id<=0||!["approved","rejected"].includes(decision)) throw new Error("Choose a valid approval decision.");
    const existing=await db.prepare("SELECT id,approval_key,category,title,status FROM pp_demo_approvals WHERE id=?").bind(id).first();
    if(!existing) throw new Error("That approval could not be found.");
    if(existing.status!=="pending") throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const proposal=await db.prepare("SELECT title,prize,prize_value,ticket_price,ticket_limit,image_url,status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
      if(!proposal||proposal.status!=="artwork_pending") throw new Error("This competition is not waiting for final artwork approval.");
      if(!proposal.image_url) throw new Error("Creative Studio must add and save the competition artwork before final approval.");
      if(!proposal.title||!proposal.prize||Number(proposal.prize_value)<=0||Number(proposal.ticket_price)<=0||Number(proposal.ticket_limit)<=0) throw new Error("Complete all competition details before final approval.");
    }
    const decidedAt=nowIso();
    const eventKey="approval:"+id+":"+decision;
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_approvals SET status=?,decided_at=? WHERE id=? AND status='pending'").bind(decision,decidedAt,id),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_approvals WHERE id=? AND status=? AND decided_at=?")
        .bind(eventKey,"owner_approval","Owner",existing.category,"Owner "+decision+" the demo-only request: "+existing.title,JSON.stringify({approvalId:id,decision,demoOnly:true}),decidedAt,id,decision,decidedAt)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_proposal"){
      const competitionKey=existing.approval_key.slice("competition:".length);
      const proposal=await db.prepare("SELECT title FROM pp_demo_competitions WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).first();
      if(!proposal) throw new Error("This competition proposal is no longer awaiting review.");
      await db.prepare("UPDATE pp_demo_competitions SET status='artwork_pending',published_at=NULL WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition-artwork:"+competitionKey,"competition_artwork","Final artwork approval: "+proposal.title,"The proposal has passed its initial review. Prepare the final image and customer-facing presentation in Creative Studio, save it, preview the finished competition, then give final approval. It remains hidden from the public website and excluded from sales and finance until this second approval. DEMO ONLY.","pending",decidedAt).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("creative-studio:"+competitionKey,"website","Prepare competition artwork and mobile preview","queued","high",proposal.title+" · Waiting for owner artwork preparation and final approval. Not published.",decidedAt,decidedAt).run();
      await event(db,"competition-artwork-stage:"+competitionKey,"owner_approval","Owner","Creative Studio","Initial proposal accepted. The competition has moved to artwork preparation and remains unpublished until final owner approval.",{competitionKey,demoOnly:true,approvalRequired:true});
    } else if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const result=await db.prepare("UPDATE pp_demo_competitions SET status='owner_approved_demo',published_at=? WHERE competition_key=? AND status='artwork_pending'").bind(decidedAt,competitionKey).run();
      if(result.meta?.changes!==1) throw new Error("This competition has already moved on or is no longer awaiting final approval.");
      await createSocialPack(db,competitionKey,decidedAt);
      await db.prepare("UPDATE pp_demo_tasks SET status='completed',details=details||' · Owner gave final approval and the demo competition was published.',updated_at=? WHERE task_key=?").bind(decidedAt,"creative-studio:"+competitionKey).run();
      await event(db,"competition-published:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner gave final approval after artwork preparation. The fictional competition is now published in the demo storefront.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='scheduled_demo' WHERE campaign_key=? AND status='awaiting_content_approval'").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='approved_demo',updated_at=? WHERE campaign_key=? AND status='awaiting_owner_approval'").bind(decidedAt,campaignKey).run();
      await event(db,"social-approved:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner approved the exact demo content pack. Posts are queued for the mock feed; no external platform will be contacted.",{campaignKey,demoOnly:true});
    } else if(decision==="rejected"&&(existing.category==="competition_proposal"||existing.category==="competition_artwork")){
      const prefix=existing.category==="competition_artwork"?"competition-artwork:":"competition:";
      const competitionKey=existing.approval_key.slice(prefix.length);
      await db.prepare("UPDATE pp_demo_competitions SET status='rejected',published_at=NULL WHERE competition_key=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(competitionKey).run();
      await db.prepare("UPDATE pp_demo_approvals SET status='rejected',decided_at=? WHERE approval_key=? AND status='pending'").bind(decidedAt,existing.category==="competition_artwork"?"competition:"+competitionKey:"competition-artwork:"+competitionKey).run();
      await event(db,"competition-rejected:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner rejected the fictional competition at its current approval stage. It was not published.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='rejected' WHERE campaign_key=?").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='rejected',updated_at=? WHERE campaign_key=?").bind(decidedAt,campaignKey).run();
      await event(db,"social-rejected:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner rejected the demo content pack. Nothing was published in the mock feed.",{campaignKey,demoOnly:true});
    }
    return s;
  }
  else if(action==="paw_contribution") {
    const amount=Number(value);
    if(!Number.isFinite(amount)||amount<=0) throw new Error("Enter a contribution greater than £0.");
    const rounded=Math.round(amount*100)/100;
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the Paw Fund contribution.");
    const eventKey="manual-paw-fund:"+requestId;
    const alreadyRecorded=await db.prepare("SELECT id FROM pp_demo_events WHERE event_key=?").bind(eventKey).first();
    if(alreadyRecorded) return s;
    const current=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    const expectedState=current?.state_json;
    if(expectedState!==JSON.stringify(s)) throw new Error("The demo figures changed. Refresh the dashboard and try again.");
    const available=Math.max(0,Math.round(Number(s.operatingResult||0)*100)/100);
    if(rounded>available) throw new Error("That is more than the available simulated profit. You can contribute up to "+available.toFixed(2)+".");
    s.operatingResult=Math.round((available-rounded)*100)/100;
    s.pawFund=Math.round((Number(s.pawFund||0)+rounded)*100)/100;
    s.manualPawFund=Math.round((Number(s.manualPawFund||0)+rounded)*100)/100;
    s.lastPawContributionRequestId=requestId;
    const recordedAt=nowIso();
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_state SET state_json=?,updated_at=? WHERE id=1 AND state_json=?").bind(JSON.stringify(s),recordedAt,expectedState),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_state WHERE id=1 AND json_extract(state_json,'$.lastPawContributionRequestId')=?")
        .bind(eventKey,"paw_fund_contribution","Owner","Mission Paw Fund","Owner added £"+rounded.toFixed(2)+" from simulated operating profit to Mission Paw Fund.",JSON.stringify({amount:rounded,source:"manual_profit_contribution",demoOnly:true}),recordedAt,requestId)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("The demo figures changed before the contribution was recorded. Refresh and try again.");
    return s;
  }
  else if(action==="create_extra_competition") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start the demo before creating an extra competition draft.");
    const created=await ensureNextCompetitionDraft(db,s,true);
    if(!created) throw new Error("An extra competition draft could not be created. Check the competition queue.");
    await event(db,"owner-extra-competition:"+created,"owner_control","Owner","Competition Operations","Owner requested one additional competition draft.",{competitionKey:created,demoOnly:true});
  }
  else if(action==="visit") s.lastVisitAt=nowIso();
  else if(action==="advance") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start or resume the demo before advancing simulated time.");
    return await demoTick(db,"manual");
  }
  else if(action==="reset") {
    await db.prepare("DELETE FROM pp_demo_withdrawals").run();await db.prepare("DELETE FROM pp_demo_robot_controls").run();await db.prepare("DELETE FROM pp_demo_events").run();await db.prepare("DELETE FROM pp_demo_tasks").run();await db.prepare("DELETE FROM pp_demo_approvals").run();await db.prepare("DELETE FROM pp_demo_winners").run();await db.prepare("DELETE FROM pp_demo_orders").run();await db.prepare("DELETE FROM pp_demo_customers").run();await db.prepare("DELETE FROM pp_demo_entries").run();await db.prepare("DELETE FROM pp_demo_posts").run();await db.prepare("DELETE FROM pp_demo_campaigns").run();await db.prepare("DELETE FROM pp_demo_instant_wins").run();await db.prepare("DELETE FROM pp_demo_competitions").run();await db.prepare("DELETE FROM pp_demo_state").run();
    const fresh=await getState(db);
    fresh.competitionCreationPaused=true;fresh.ownerStarted=false;fresh.status="paused";fresh.startedAt=null;fresh.lastTickAt=null;fresh.trialEndsAt=null;
    await saveState(db,fresh);
    await event(db,"seed:zero-start:"+Date.now(),"system","Business Director","All departments","The demo has been reset to zero. Press Start demo to prepare your first pre-made competition for owner approval.",{demo:true,zeroStart:true,competitionCreationPaused:true});
    return fresh;
  } else throw new Error("Unsupported demo control.");
  await saveState(db,s);
  await event(db,"control:"+action+":"+Date.now(),"owner_control","Owner","Demo Business","Owner changed demo setting: "+action,{value});
  return s;
}
export function demoBusinessPage() {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#173F38"><title>Paws &amp; Prizes | Demo Business HQ</title>
<style>
:root{color-scheme:dark;--bg:#12342F;--panel:#173F38;--line:#315F56;--blue:#70B7AA;--cyan:#B9DCD1;--gold:#D6B15C;--text:#FFF9EC;--muted:#D2DFD5;--green:#8bd5ad;--amber:#f2d18b}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -15%,#123c67 0,#173F38 48%,#040b15 100%);color:var(--text);font:14px/1.5 system-ui,-apple-system,Segoe UI,Arial}.wrap{max-width:1450px;margin:auto;padding:16px}.top,.between,.controls,.robot{display:flex;align-items:center;justify-content:space-between;gap:10px}.top{margin-bottom:15px}.brand{font-weight:900;letter-spacing:1px}.brand small{display:block;color:var(--gold);font-size:10px}.pill{border:1px solid #267b5d;background:#09271f;color:#8df0c5;border-radius:99px;padding:7px 11px;font-size:10px;font-weight:900}.warning{border:1px solid #8c692d;background:#2b2418;color:#ffe2a4;padding:12px;border-radius:12px;margin-bottom:13px;font-size:12px}.hero,.panel,.metric{border:1px solid var(--line);background:linear-gradient(145deg,#0d2038,#091729);border-radius:15px;padding:15px}.hero{background:linear-gradient(115deg,#102d4b,#0a1a30 62%,#102943);margin-bottom:13px}.eyebrow{color:var(--cyan);font-size:10px;font-weight:800;letter-spacing:2px}h1{font-size:clamp(24px,4vw,36px);margin:4px 0}.muted,small{color:var(--muted)}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}.metric span{font-size:10px;color:var(--muted);text-transform:uppercase}.metric strong{display:block;font-size:clamp(20px,3vw,28px);margin:5px 0}.cols{display:grid;grid-template-columns:1.05fr .95fr;gap:12px}.panel h2{font-size:16px;margin:0 0 10px}.robot{justify-content:flex-start;padding:10px 0;border-top:1px solid #1a3550}.robot:first-of-type{border:0}.avatar{width:38px;height:38px;border-radius:12px;background:#153654;display:grid;place-items:center;font-size:20px;flex-shrink:0;overflow:hidden}.avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block}.robot .info{flex:1;min-width:0}.robot b{font-size:12px}.robot small{display:block;font-size:10px}.role-details{margin-top:5px;font-size:10px;color:#b9cde2}.role-details summary{cursor:pointer;color:#78d8ff;font-weight:700;padding:3px 0}.role-details h4{font-size:10px;color:#f4d38b;margin:9px 0 3px}.role-details ul{margin:3px 0 5px;padding-left:17px}.role-details li{margin:3px 0}.role-tier{padding:7px 8px;border:1px solid #254663;border-radius:8px;margin:5px 0;background:#091a2d}.role-tier strong{display:block;margin-bottom:3px}.status{font-size:9px;color:#8df0c5;background:#103b31;padding:4px 7px;border-radius:99px}.feed{display:grid;gap:8px}.event{padding:9px 10px;border:1px solid #1a3b5b;background:#0a1b30;border-radius:10px;font-size:11px;color:#b6cce0}.event b{display:block;color:#eff7ff}.btn,select{background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px 11px;border-radius:9px;font-weight:700}.btn.primary{background:linear-gradient(135deg,#f7d98e,#b98534);color:#17202b;border-color:var(--gold)}.btn:disabled{opacity:.5}.controls{justify-content:flex-start;flex-wrap:wrap;margin-top:12px}
.fine{font-size:10px;color:#829bb4;margin-top:12px}
@keyframes robotFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes corePulse{0%,100%{box-shadow:0 0 0 0 #70B7AA33,0 0 18px #70B7AA22}50%{box-shadow:0 0 0 12px #70B7AA00,0 0 30px #70B7AA77}}
@keyframes signalTravel{0%{stroke-dashoffset:100;opacity:.2}50%{opacity:1}100%{stroke-dashoffset:0;opacity:.2}}
@keyframes nodeBlink{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes dataGlow{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 16px #B9DCD188}}
.website-screen{margin:12px 0;overflow:hidden}.site-preview-shell{border:1px solid #315879;border-radius:13px;overflow:hidden;background:#f7f5ef;color:#203047}.site-preview-nav{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 15px;background:#fff;color:#18324b;font-size:11px;font-weight:900;letter-spacing:.5px}.site-preview-nav span{font-size:8px;color:#52667b;letter-spacing:0}.site-preview-hero{padding:18px 17px;background:linear-gradient(115deg,#e8f2ec,#f7ead8);color:#203047}.site-preview-hero .eyebrow{color:#557b68}.site-preview-hero h2{font-size:clamp(19px,3vw,27px);max-width:540px;margin:6px 0}.site-preview-hero p{font-size:11px;color:#536477;margin:0 0 10px}.site-preview-tag{display:inline-block;border:1px solid #b5c6bb;background:#e8f1e9;color:#315d48;border-radius:99px;padding:5px 8px;font-size:8px;font-weight:900;letter-spacing:.5px}.site-preview-content{padding:14px}.site-preview-content h3{font-size:16px;color:#203047}.site-preview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.site-comp-card{background:#fff;border:1px solid #e0e5e2;border-radius:11px;overflow:hidden;color:#203047;min-width:0}.site-comp-art{height:74px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#fff8e9,#dcebe3);font-size:34px}.site-comp-body{padding:10px}.site-comp-body strong{display:block;font-size:12px;line-height:1.3}.site-comp-body p{font-size:10px;color:#637184;margin:5px 0}.site-comp-meta{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:8px;padding-top:7px;border-top:1px solid #edf0ed;font-size:9px;color:#536477}.site-comp-state{display:inline-block;border-radius:99px;padding:4px 6px;background:#fff0d8;color:#80551b;font-size:8px;font-weight:900}.site-comp-state.approved{background:#e2f3e9;color:#286345}.site-comp-state.rejected{background:#fbe7e7;color:#963d3d}.site-preview-empty{grid-column:1/-1;padding:18px;text-align:center;border:1px dashed #c7d3cb;border-radius:9px;color:#637184;font-size:11px}.site-preview-price{font-weight:900;color:#244c3d}.site-preview-foot{font-size:8px;color:#7a8793;margin-top:7px}@media(max-width:480px){.site-preview-nav span{display:none} .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.site-preview-hero{padding:15px}.site-comp-art{height:58px}}.network{position:relative;overflow:hidden;min-height:240px;background:radial-gradient(ellipse at center,#123455 0,#091a2d 60%,#071526 100%);border:1px solid #315F56;border-radius:15px;padding:15px;margin:12px 0}
.network:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#28527422 1px,transparent 1px),linear-gradient(90deg,#28527422 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(to bottom,black,transparent)}
.network-head{position:relative;z-index:1;display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:14px}
.network-stage{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:stretch;padding:12px 8px 20px;background:linear-gradient(180deg,#0a1c2d55 0%,#0b2036aa 72%,#071321dd 100%);border:1px solid #28527488;border-radius:14px;box-shadow:inset 0 -22px 35px #020b16aa}
.net-node{--bot-accent:#53c8f2;position:relative;min-width:0;min-height:150px;text-align:center;border:1px solid color-mix(in srgb,var(--bot-accent) 60%,#17334a);background:linear-gradient(155deg,#142e48f2,#081727f5);border-radius:14px 14px 9px 9px;padding:10px 9px 12px;box-shadow:inset 0 1px #ffffff12,0 12px 22px #0005;animation:nodeBlink 3.2s ease-in-out infinite;transition:border-color .25s,transform .25s,box-shadow .25s;overflow:hidden}
.net-node:before{content:"";position:absolute;left:10%;right:10%;bottom:5px;height:5px;border-radius:5px;background:linear-gradient(90deg,#183d58,var(--bot-accent),#183d58);box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 65%,transparent)}
.net-node:after{content:"";display:block;height:34px;margin:8px 2px 0;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#275778);border-radius:6px;background:linear-gradient(90deg,#071a2b,#102f49 48%,#071a2b);box-shadow:inset 0 0 16px color-mix(in srgb,var(--bot-accent) 25%,transparent),0 0 10px #020b16}
.net-node.working{transform:translateY(-3px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 38%,transparent),inset 0 1px #ffffff22}
.net-node:nth-child(2n){animation-delay:.7s}.net-node:nth-child(3n){animation-delay:1.3s}
.net-avatar{width:48px;height:48px;margin:0 auto 5px;display:flex;align-items:center;justify-content:center;font-size:30px;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#24415a);border-radius:15px 15px 11px 11px;background:radial-gradient(circle at 50% 20%,color-mix(in srgb,var(--bot-accent) 30%,#17334a),#081827 76%);animation:robotFloat 2.8s ease-in-out infinite;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--bot-accent) 50%,transparent))}
.net-node b{display:block;width:100%;font-size:10px;line-height:1.25;color:#f1f8ff;white-space:normal;overflow-wrap:anywhere;margin:2px auto 3px;padding:4px 3px;border:1px solid color-mix(in srgb,var(--bot-accent) 50%,#24415a);border-radius:5px;background:#061625;box-shadow:inset 0 0 10px color-mix(in srgb,var(--bot-accent) 12%,transparent)}
.net-node small{display:block;font-size:8px;color:#79dfbd}.net-node.working{border-color:var(--bot-accent);box-shadow:0 0 18px color-mix(in srgb,var(--bot-accent) 32%,transparent)}.net-node.queued{border-style:dashed;opacity:.88}.net-node.completed{border-color:#55b98a}.net-task{color:#d0e4f4!important;white-space:normal;overflow-wrap:anywhere;line-height:1.3;margin-top:4px!important}.net-duty{display:block;color:#80a9c6!important;font-size:7px!important;text-transform:uppercase;letter-spacing:.5px;margin-top:3px}
.net-node:nth-child(1){--bot-accent:#9a8cff}.net-node:nth-child(2){--bot-accent:#ffbf69}.net-node:nth-child(3){--bot-accent:#70d6b2}.net-node:nth-child(4){--bot-accent:#ff8f9b}.net-node:nth-child(5){--bot-accent:#8bc8ff}.net-node:nth-child(6){--bot-accent:#f3a7e8}.net-node:nth-child(7){--bot-accent:#75dfdf}.net-node:nth-child(8){--bot-accent:#f2d16d}.net-node:nth-child(9){--bot-accent:#a6db83}.net-node:nth-child(10){--bot-accent:#ffad7a}.net-node:nth-child(11){--bot-accent:#8fbcff}.net-node:nth-child(12){--bot-accent:#d3a5ff}
.net-core{position:relative;z-index:2;width:116px;margin:12px auto 0;border:1px solid #3d9ad0;border-radius:15px;background:#102f4c;padding:10px;text-align:center;animation:corePulse 2.4s infinite}
.net-core strong{display:block;font-size:10px}.net-core span{font-size:8px;color:#8ddcff}
.signal{position:absolute;left:7%;right:7%;top:54%;width:86%;height:40px;z-index:0;overflow:visible}
.signal path{fill:none;stroke:#4acbff;stroke-width:2;stroke-dasharray:7 12;animation:signalTravel 2.8s linear infinite}
.metric strong.updated{animation:dataGlow .9s ease}

/* Mission-control room treatment */
.network{min-height:500px;padding:16px;background:radial-gradient(ellipse at 50% 0%,#1d5276 0,#102d49 38%,#071727 100%);box-shadow:inset 0 0 65px #020b16aa,0 14px 32px #0004}
.network:before{background-image:linear-gradient(#5eb8e622 1px,transparent 1px),linear-gradient(90deg,#5eb8e622 1px,transparent 1px);background-size:34px 34px;opacity:.55}
.network:after{content:"";position:absolute;left:0;right:0;bottom:0;height:23%;background:linear-gradient(180deg,#0a2030aa,#06111eee);border-top:1px solid #2c6684;transform:perspective(220px) rotateX(8deg);transform-origin:bottom;pointer-events:none}
.network-head{padding:11px 13px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(110deg,#0b263eeF,#174765eF);box-shadow:0 0 24px #29b9ff20}
.network-head b{font-size:14px;letter-spacing:.3px;color:#e7f8ff}
.network-stage{gap:14px;perspective:900px}
.net-node{z-index:1;min-height:142px;padding:12px 10px 10px;background:linear-gradient(155deg,#17415fee 0%,#0b2239f5 68%,#071a2cf5 100%);border:1px solid #39789a;border-radius:14px;box-shadow:inset 0 1px #ffffff18,0 12px 20px #0005;overflow:hidden}
.net-node:after{height:34px;margin-top:12px;border:1px solid #3b8db3;border-radius:6px;background:repeating-linear-gradient(90deg,transparent 0 13px,#2aa9dc22 14px 15px),linear-gradient(90deg,#061522,#174765 48%,#061522);box-shadow:inset 0 0 16px #23baff44,0 0 12px #1fa9e522}
.net-node:before{bottom:5px;width:35px;height:4px;background:#5eb6d8;box-shadow:0 0 8px #3bc6ff88}
.net-node.working{border-color:#69d8ff;box-shadow:0 0 25px #20bfff55,inset 0 1px #ffffff22}
.net-avatar{font-size:31px;margin-right:7px;filter:drop-shadow(0 0 9px #72dcff88)}
.net-node b{font-size:11px;color:#f0faff}
.net-node small{font-size:9px}
.net-task{display:block;margin-top:4px;max-width:100%}
.net-core{width:min(250px,80%);padding:13px 18px;margin:18px auto 2px;border-color:#62cfff;background:linear-gradient(120deg,#123b59,#0b233a);box-shadow:0 0 30px #21baff35}
.hq-wall{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0 14px;padding:10px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(120deg,#061522ee,#123653ee);box-shadow:inset 0 0 20px #1e9bd522,0 8px 18px #0004}
.hq-wall-item{min-width:0;padding:7px 8px;border:1px solid #245474;border-radius:8px;background:#0b2136;color:#91b9d1}
.hq-wall-item span{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.7px}
.hq-wall-item strong{display:block;margin-top:4px;font-size:13px;color:#dff7ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:600px){.network{min-height:0;padding:10px}.network-head{align-items:flex-start}.network-head b{font-size:12px}.network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.net-node{min-height:132px;padding:9px 8px}.net-avatar{font-size:27px}.hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px}.hq-wall-item strong{font-size:12px}.net-core{margin-top:14px}}
@media(min-width:1100px){.network{padding:22px}.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.net-node{min-height:156px;padding:14px}.net-avatar{font-size:36px}.net-node b{font-size:12px}.hq-wall{gap:12px;padding:14px}.hq-wall-item{padding:10px 12px}.hq-wall-item span{font-size:9px}.hq-wall-item strong{font-size:16px}}

.robot .avatar{animation:robotFloat 3s ease-in-out infinite}
@media(max-width:760px){.network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.network{padding:11px}.net-node{min-height:105px;padding:8px 7px}.net-avatar{font-size:21px}.net-node b{font-size:9px;max-width:calc(100% - 32px)}.signal{top:60%}}@media(max-width:390px){.network-stage{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.net-node,.net-avatar,.net-core,.signal path,.robot .avatar,.metric strong.updated{animation:none!important;transition:none!important}}.list{font-size:11px;color:#bdd1e5;padding:8px 0;border-top:1px solid #1a3550}.list:first-of-type{border:0}@media(max-width:760px){.metrics{grid-template-columns:repeat(2,1fr)}.cols{grid-template-columns:1fr}.wrap{padding:12px}.top{align-items:flex-start}.top .controls{margin:0}}

/* Paws & Prizes responsive mission-control shell: portrait phone / panoramic desktop */
body{background:radial-gradient(ellipse at 50% -10%,#194d78 0,#07182d 48%,#030914 100%)}
.wrap{max-width:1600px;padding:18px 22px 34px}
.top{position:sticky;top:0;z-index:20;padding:12px 18px;margin:0 -22px 16px;background:linear-gradient(100deg,#07172beF,#102e4eef);border-bottom:1px solid #347eae;box-shadow:0 8px 28px #0007;backdrop-filter:blur(16px)}
.brand{font-size:20px;letter-spacing:.2px}.brand small{font-size:10px;color:#8edfff;letter-spacing:1.5px}
.top:after{content:"HQ   ◈   COMPETITIONS   ◈   ANALYTICS   ◈   TEAM   ◈   PAW FUND   ◈   SETTINGS";color:#c4eaff;font-size:10px;font-weight:900;letter-spacing:1px;margin:auto}
.top .controls{margin-left:auto}
.hero{position:relative;overflow:hidden;border-color:#3389c5;background:linear-gradient(115deg,#0d3156,#10284a 56%,#251e50);box-shadow:0 0 28px #168dff35,inset 0 1px #ffffff22;padding:20px 22px}
.hero:after{content:"🐾";position:absolute;right:24px;top:4px;font-size:68px;color:#55d8ff;opacity:.15;text-shadow:0 0 25px #28aaff}
.hero h1{font-size:clamp(24px,3vw,34px)}
.metrics{gap:10px}.metric{border-color:#2d6e9a;background:linear-gradient(145deg,#102e4d,#081b31);box-shadow:inset 0 1px #ffffff15,0 8px 20px #0003}.metric strong{color:#e9faff}
.network{border:1px solid #3988b5;box-shadow:inset 0 0 80px #061020aa,0 14px 32px #0005}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.net-node{min-height:170px;border-radius:17px 17px 9px 9px;background:linear-gradient(155deg,#19466a,#0a1d34 75%);box-shadow:0 12px 25px #0008,inset 0 1px #ffffff25}
.net-avatar{width:66px;height:66px;font-size:42px;border-radius:22px 22px 15px 15px;background:radial-gradient(circle at 50% 20%,#4f91bd,#102e4b 76%)}
.net-node b{font-size:12px;padding:6px 4px;border-radius:7px;box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 30%,transparent)}
.net-node:after{height:42px;background:repeating-linear-gradient(90deg,transparent 0 18px,#35c8ff22 19px 20px),linear-gradient(90deg,#061522,#1a5276 48%,#061522);box-shadow:inset 0 0 20px #23baff55,0 0 15px #1fa9e544}
.hq-wall{padding:15px;gap:12px;background:linear-gradient(110deg,#06182bea,#123d5eee);box-shadow:0 0 25px #26baff25}
.hq-wall-item{padding:12px;border-color:#347ca6;background:#061a2c}.hq-wall-item strong{font-size:18px;color:#5de2ff}
.panel{border-color:#285f86;box-shadow:0 10px 25px #0003,inset 0 1px #ffffff12}
.site-preview-shell{box-shadow:0 8px 25px #0004}
.mobile-bottom-nav{display:none}
.desktop-alert-strip{display:none}
@media(min-width:1100px){
 .wrap{padding-left:28px;padding-right:28px}
 .top:after{display:block;text-align:center}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
 .network{min-height:680px;padding:22px}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;padding:22px 18px 30px}
 .net-node{min-height:185px}
 .net-avatar{width:76px;height:76px;font-size:48px}
 .cols{grid-template-columns:1.1fr .9fr}
}
@media(max-width:760px){
 body{padding-bottom:76px}
 .wrap{padding:0 12px 24px}
 .top{margin:0 -12px 12px;padding:13px 14px}
 .top:after{display:none}
 .brand{font-size:16px}.brand small{font-size:8px}
 .top .controls .btn{display:none}
 .warning{font-size:10px;padding:9px;margin-bottom:9px}
 .hero{padding:15px;border-radius:16px;margin-bottom:10px}
 .hero h1{font-size:22px}
 .hero:after{font-size:48px;right:12px}
 .hero .controls{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}.hero .controls .btn{display:block!important;width:100%;min-width:0}.hero .controls #reset{grid-column:1/-1;background:linear-gradient(135deg,#7b2534,#4d1722);border:1px solid #e28b9a;color:#fff;font-weight:900;min-height:44px}
 .metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}
 .metric{padding:10px;border-radius:12px}
 .metric span{font-size:8px;letter-spacing:.3px}
 .metric strong{font-size:19px;margin:3px 0}
 .network{padding:11px;margin:10px 0;border-radius:17px;min-height:0}
 .network-head{margin-bottom:9px;padding:9px}
 .network-head b{font-size:11px}
 .network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:9px 7px 14px}
 .net-node{min-height:142px;padding:9px 7px}
 .net-avatar{width:54px;height:54px;font-size:34px}
 .net-node b{font-size:10px}
 .net-node small{font-size:8px}
 .hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px;margin:8px 0}
 .hq-wall-item{padding:8px}.hq-wall-item span{font-size:7px}.hq-wall-item strong{font-size:14px}
 .net-core{margin-top:10px}
 .cols{grid-template-columns:1fr;gap:9px}
 .panel{padding:12px;border-radius:14px}
 .website-screen{margin:9px 0}
 .site-preview-nav{padding:9px}.site-preview-hero{padding:13px}
 .site-preview-content{padding:10px}
 .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .mobile-bottom-nav{position:fixed;z-index:50;display:grid;grid-template-columns:repeat(4,1fr);left:0;right:0;bottom:0;padding:8px 5px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#0b2341f5,#061329f8);border-top:1px solid #3286b5;box-shadow:0 -8px 28px #0008;backdrop-filter:blur(16px)}
 .mobile-bottom-nav a{color:#b8d8f1;text-decoration:none;text-align:center;font-size:9px;font-weight:800;padding:5px 2px}
 .mobile-bottom-nav a span{display:block;font-size:19px;line-height:1.3;color:#63d9ff}
 .mobile-bottom-nav a:active{color:#fff}
}
@media(max-width:390px){
 .metric strong{font-size:17px}
 .net-node{min-height:132px}
 .net-avatar{width:48px;height:48px;font-size:30px}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}

/* Phone HQ: fit the essential command view into one compact screen */
.phone-alert{display:none}
.phone-overview{display:none}
@media(max-width:760px){
 .phone-alert{display:flex;align-items:center;gap:9px;margin:8px 0;padding:9px 11px;border:1px solid #ed9ec8;border-radius:13px;background:linear-gradient(100deg,#ffe4f0,#ffd0e5);color:#26162b;box-shadow:0 4px 16px #0004}
 .phone-alert .bell{font-size:23px;flex:0 0 auto}
 .phone-alert .alert-copy{min-width:0;flex:1}
 .phone-alert strong{display:block;font-size:12px;line-height:1.2}
 .phone-alert small{display:block;color:#68445c;font-size:9px;line-height:1.2;margin-top:2px}
 .phone-alert a{background:#4c22bd;color:white;text-decoration:none;font-size:10px;font-weight:900;padding:8px 11px;border-radius:9px;white-space:nowrap}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:8px 0}
 .phone-overview article{min-width:0;text-align:center;padding:8px 3px;border:1px solid #2874a3;border-radius:10px;background:linear-gradient(145deg,#102d4b,#07182c);box-shadow:inset 0 1px #ffffff18}
 .phone-overview span{display:block;font-size:7px;color:#9bc9e5;text-transform:uppercase;letter-spacing:.2px;white-space:nowrap}
 .phone-overview strong{display:block;font-size:13px;line-height:1.25;color:#f4fbff;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .metrics{display:none}
 .hero{margin-bottom:8px;padding:11px 13px}
 .hero .eyebrow{font-size:8px;letter-spacing:1px}
 .hero h1{font-size:17px;margin:1px 0}
 .hero .muted{font-size:9px}
 .hero:after{font-size:34px;top:0;right:9px}
 .network{margin:8px 0;padding:8px 8px 10px;min-height:0}
 .network-head{margin-bottom:6px;padding:6px 8px}
 .network-head .eyebrow{font-size:7px;letter-spacing:1px}
 .network-head b{font-size:10px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:6px 5px 10px}
 .net-node{min-height:93px;padding:5px 4px 7px;border-radius:10px}
 .net-avatar{width:36px;height:36px;font-size:24px;margin-bottom:2px;border-radius:12px}
 .net-node b{font-size:8px;line-height:1.1;padding:3px 2px;margin:1px auto 2px}
 .net-node small{font-size:7px;line-height:1.15}
 .net-duty{font-size:6px!important;margin-top:1px}
 .net-task{font-size:7px!important;line-height:1.1;margin-top:2px!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{display:none}
 .net-core{display:none}
 .network .signal{display:none}
 .network-head #networkPulse{font-size:7px;padding:4px 6px}
 .mobile-bottom-nav a span{font-size:17px}
 .website-screen{margin-top:10px}
}

/* OWNER-FACING HQ REDESIGN: compact command strip and individual robot workstations. */
:root{--gold:#f6d45f;--blue:#2b9fe8}
.wrap{max-width:1600px;padding:clamp(9px,1.5vw,18px)}
.top{margin-bottom:8px}
.warning{padding:8px 11px;margin-bottom:8px;font-size:10px}
.hero{padding:11px 14px;margin-bottom:8px;border-color:#7b6a38;background:linear-gradient(105deg,#173957,#205249 65%,#3a321d)}
.hero h1{font-size:clamp(19px,2.4vw,27px);margin:2px 0}
.metrics{gap:7px;margin:8px 0}
.metric{padding:9px 11px;border-radius:12px}
.metric span{font-size:9px}.metric strong{font-size:clamp(17px,2vw,23px);margin:2px 0}
.network{min-height:0;padding:10px;margin:8px 0;background:radial-gradient(ellipse at 50% 0%,#1b5275,#0a2037 65%,#071321);border-color:#5c8ba0}
.network-head{margin-bottom:7px;padding:7px 9px}
.network-head b{font-size:13px}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:8px}
.net-node{min-height:118px;padding:7px 6px 9px;border-radius:12px}
.net-avatar{width:43px;height:43px;margin:0 auto 3px;border-radius:13px;background:linear-gradient(145deg,#d6e9f5,#739ab8 55%,#1c4567);border:2px solid var(--bot-accent);font-size:0;position:relative;filter:drop-shadow(0 3px 8px #0008)}
.net-avatar:before{content:"";position:absolute;left:9px;right:9px;top:9px;height:24px;border-radius:9px 9px 12px 12px;background:linear-gradient(145deg,#edf8ff,#9abbd1);border:1px solid #dff5ff}
.net-avatar:after{content:"•  •";position:absolute;left:0;right:0;top:12px;text-align:center;letter-spacing:3px;font-size:14px;font-weight:1000;color:#123653;text-shadow:0 8px 0 #123653}
.net-node b{font-size:9px;padding:3px 2px;margin:2px auto}
.net-node small{font-size:8px}
.net-duty{font-size:6px!important;margin-top:2px}
.net-task{font-size:8px!important;line-height:1.15}
.net-node:after{height:15px;margin-top:5px}
.net-node:before{height:3px}
.net-core{display:none}
.hq-wall{margin:7px 0;padding:6px;gap:5px}
.hq-wall-item{padding:5px 6px}.hq-wall-item strong{font-size:11px}
.cols{gap:8px}
.panel{padding:11px;border-radius:12px}
.panel h2{font-size:14px;margin-bottom:7px}
.robot{padding:7px 0}
.fine{font-size:9px;margin-top:7px}
@media(max-width:700px){
 .wrap{padding:7px 8px 84px}
 .top{gap:5px;margin-bottom:6px}
 .brand{font-size:13px}.brand small{font-size:8px}
 .top .controls{gap:5px}.top .btn{padding:7px 8px;font-size:10px}
 .warning{font-size:9px;padding:6px 8px;margin-bottom:6px}
 .hero{padding:8px 10px;margin-bottom:6px}.hero h1{font-size:18px}
 .eyebrow{font-size:8px;letter-spacing:1px}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:6px 0}
 .metric{padding:7px 6px;border-radius:9px}
 .metric span{font-size:7px;line-height:1.15;display:block}
 .metric strong{font-size:14px;margin:2px 0;white-space:nowrap}
 .network{padding:7px;margin:6px 0;border-radius:12px}
 .network-head{padding:5px 6px;margin-bottom:5px}.network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:5px}
 .net-node{min-height:96px;padding:5px 4px 7px;border-radius:9px}
 .net-avatar{width:34px;height:34px;border-radius:10px}
 .net-avatar:before{left:7px;right:7px;top:7px;height:19px;border-radius:7px 7px 9px 9px}
 .net-avatar:after{top:9px;font-size:11px;letter-spacing:2px;text-shadow:0 6px 0 #123653}
 .net-node b{font-size:8px;line-height:1.1;padding:2px 1px}
 .net-node small{font-size:7px}
 .net-duty{font-size:5px!important;letter-spacing:0}
 .net-task{font-size:7px!important;line-height:1.05;margin-top:2px!important}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:4px;margin:5px 0}
 .hq-wall-item{padding:4px}.hq-wall-item span{font-size:6px;letter-spacing:0}.hq-wall-item strong{font-size:9px}
 .cols{grid-template-columns:1fr;gap:7px}
 .panel{padding:9px;margin:7px 0}
 .panel h2{font-size:12px}
 .mobile-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;justify-content:space-around;gap:3px;padding:7px 4px calc(7px + env(safe-area-inset-bottom));background:#173F38f2;border-top:1px solid #34516c;backdrop-filter:blur(12px)}
 .mobile-bottom-nav a{font-size:9px;display:flex;flex-direction:column;align-items:center;gap:2px}
}
@media(max-width:370px){.net-node{min-height:91px}.net-task{display:none}.metric strong{font-size:12px}}

/* Owner-facing robot room: the team is the main attraction, not another long report. */
.net-avatar{width:60px;height:65px;margin:0 auto 4px;background:transparent;border:0;box-shadow:none;filter:drop-shadow(0 4px 6px #0008)}
.net-avatar:before,.net-avatar:after{display:none}
.net-avatar svg,.net-avatar img{width:100%;height:100%;overflow:visible;object-fit:contain;border-radius:inherit;display:block;animation:botBob 2.8s ease-in-out infinite}
.net-node:nth-child(2n) .net-avatar svg{animation-delay:-1.2s}
@keyframes botBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.net-node{display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
.net-node b{margin:2px auto 3px}
.net-node .net-status{font-weight:800;color:var(--bot-accent);font-size:8px}
.net-node .net-task{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;min-height:2.2em}
@media(max-width:700px){
 .wrap{padding:5px 7px 80px}
 .top{padding:7px 9px;margin:0 -7px 5px}
 .brand{font-size:12px}.brand small{font-size:7px}
 .warning{padding:5px 7px;margin-bottom:5px;font-size:8px}
 .hero{padding:6px 9px;margin-bottom:5px}
 .hero h1{font-size:15px;margin:0 0 2px}
 .hero .eyebrow{font-size:7px}
 .hero .muted,.hero .fine{font-size:8px;margin:1px 0}
 .hero .controls{display:none}
 .phone-alert{margin:5px 0;padding:6px 8px;min-height:38px}
 .phone-alert .alert-copy strong{font-size:10px}
 .phone-alert .alert-copy small{font-size:8px}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 .phone-overview article{padding:5px 4px;border-radius:8px}
 .phone-overview article span{font-size:7px}
 .phone-overview article strong{font-size:11px}
 .metrics,.website-screen,.workforce-detail-panel{display:none!important}
 .network{padding:6px;margin:5px 0 8px;border-radius:11px}
 .network-head{margin:0 0 4px;padding:3px 5px}
 .network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .hq-wall,.signal,.net-core{display:none}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 .net-node{min-height:0;height:103px;padding:3px 3px 5px;border-radius:9px}
 .net-avatar{width:43px;height:49px;margin:0 auto 1px}
 .net-node b{font-size:8px;line-height:1.05;padding:1px;margin:1px auto 2px;white-space:normal}
 .net-node .net-status{font-size:6px;line-height:1}
 .net-node .net-task{font-size:6px!important;line-height:1.05;margin-top:2px!important;min-height:2.1em}
 .net-node:after{height:5px;margin:2px 2px 0}
 .net-node:before{height:2px}
 .cols{grid-template-columns:1fr;gap:6px}
}
@media(max-width:380px){.net-node{height:96px}.net-avatar{width:38px;height:43px}.net-node .net-task{font-size:5.5px!important}}

.sound-toggle{border:1px solid #6485a1;background:#102b46;color:#f7d96c;border-radius:999px;padding:7px 11px;font-weight:800;cursor:pointer;white-space:nowrap}
.sound-toggle[aria-pressed="true"]{background:#254c3d;border-color:#73c69b;color:#c7ffdc}
@media(max-width:700px){
 .top .controls{display:flex;align-items:center;gap:5px;flex-wrap:nowrap}
 .sound-toggle{font-size:9px;padding:6px 8px;min-height:32px}.top #simulationToggle{font-size:9px;padding:6px 8px;min-height:32px;white-space:nowrap}
 .top .btn[href="/admin/classic"]{font-size:9px;padding:6px 7px;white-space:nowrap}
}

@media(max-width:700px){.top #runStatus{display:none}}

/* App-style iPhone navigation: each tab is a screen, not an anchor that scrolls a long page. */
@media(max-width:700px){
 body{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
 .app-tabs{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:6px 5px calc(6px + env(safe-area-inset-bottom))}
 .app-tabs button{appearance:none;position:relative;z-index:1;pointer-events:auto;touch-action:manipulation;border:0;background:transparent;color:#a9c3d9;border-radius:10px;padding:5px 1px 4px;font:800 9px/1.15 system-ui;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
 .app-tabs button span{font-size:18px;line-height:1.15}
 .app-tabs button.active{background:linear-gradient(180deg,#244d70,#102943);color:#ffe17a;box-shadow:inset 0 0 0 1px #e4bd4c66}
 body[data-app-view="home"] .metrics,body[data-app-view="home"] .website-screen,body[data-app-view="home"] .app-more-screen,body[data-app-view="home"] .app-more-screen:not(.workforce-detail-panel),body[data-app-view="home"] .cols{display:none!important}
 body[data-app-view="home"] .network{display:block!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
 body[data-app-view="home"] .net-node{height:88px;min-height:88px;padding:3px 2px}
 body[data-app-view="home"] .net-avatar{width:36px;height:39px}
 body[data-app-view="home"] .net-node b{font-size:7px}
 body[data-app-view="home"] .net-node .net-task{font-size:6px!important}
 body[data-app-view="home"] .hero{padding:6px 9px}
 body[data-app-view="home"] .hero h1{font-size:14px}
 body[data-app-view="home"] .warning{font-size:7px;padding:4px 6px}
 body[data-app-view="home"] .phone-alert{margin:4px 0;min-height:34px}
 body[data-app-view="home"] .phone-overview{margin:4px 0}
 body[data-app-view="team"] .hero,body[data-app-view="team"] .warning,body[data-app-view="team"] .phone-alert,body[data-app-view="team"] .phone-overview,body[data-app-view="team"] .website-screen,body[data-app-view="team"] .metrics,body[data-app-view="team"] #business-controls,body[data-app-view="team"] #social-studio-screen,body[data-app-view="team"] #activity-screen,body[data-app-view="team"] #tasks-screen{display:none!important}
 body[data-app-view="team"] .network{display:block!important}
 body[data-app-view="team"] .workforce-detail-panel{display:block!important}
 body[data-app-view="competitions"] .hero,body[data-app-view="competitions"] .warning,body[data-app-view="competitions"] .phone-alert,body[data-app-view="competitions"] .phone-overview,body[data-app-view="competitions"] .network,body[data-app-view="competitions"] .metrics,body[data-app-view="competitions"] .cols,body[data-app-view="competitions"] #social-studio-screen,body[data-app-view="competitions"] #activity-screen,body[data-app-view="competitions"] #tasks-screen{display:none!important}
 body[data-app-view="competitions"] .website-screen{display:block!important}
 body[data-app-view="performance"] .hero,body[data-app-view="performance"] .warning,body[data-app-view="performance"] .phone-alert,body[data-app-view="performance"] .phone-overview,body[data-app-view="performance"] .network,body[data-app-view="performance"] .metrics,body[data-app-view="performance"] .website-screen,body[data-app-view="performance"] .cols,body[data-app-view="performance"] #social-studio-screen,body[data-app-view="performance"] #activity-screen,body[data-app-view="performance"] #tasks-screen{display:none!important}
 body[data-app-view="performance"] #competition-performance-screen{display:block!important}
 body[data-app-view="alerts"] .hero,body[data-app-view="alerts"] .warning,body[data-app-view="alerts"] .phone-overview,body[data-app-view="alerts"] .network,body[data-app-view="alerts"] .metrics,body[data-app-view="alerts"] .website-screen,body[data-app-view="alerts"] #scenario-controls-panel,body[data-app-view="alerts"] #paw-fund-panel,body[data-app-view="alerts"] #social-studio-screen,body[data-app-view="alerts"] #activity-screen,body[data-app-view="alerts"] #tasks-screen{display:none!important}
 body[data-app-view="alerts"] .cols{display:grid!important}
 body[data-app-view="alerts"] .workforce-detail-panel{display:none!important}
 body[data-app-view="alerts"] #owner-approval-panel{display:block!important}
 body[data-app-view="more"] .hero,body[data-app-view="more"] .warning,body[data-app-view="more"] .phone-alert,body[data-app-view="more"] .phone-overview,body[data-app-view="more"] .network,body[data-app-view="more"] .metrics,body[data-app-view="more"] .website-screen{display:none!important}
 body[data-app-view="more"] .cols{display:grid!important}
 body[data-app-view="more"] .workforce-detail-panel{display:none!important}
 body[data-app-view="more"] #business-controls,body[data-app-view="more"] #paw-fund-panel,body[data-app-view="more"] #social-studio-screen,body[data-app-view="more"] #activity-screen,body[data-app-view="more"] #tasks-screen{display:block!important}
}

/* Reference-led HQ room: individual seated characters, real desks and compact app dashboard. */
.net-node{height:176px;min-height:176px;padding:7px 5px 8px;border-radius:13px;background:linear-gradient(160deg,#1a3857,#081a2e 72%);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22;animation:stationGlow 3.4s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:before,.net-node:after{display:none!important}
.net-avatar{display:block;width:100%;height:116px;margin:0 auto 2px;border:0;border-radius:0;background:transparent;filter:drop-shadow(0 3px 4px #02091699);animation:none}
.net-avatar svg{width:100%;height:100%;overflow:visible;animation:botBob 2.8s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:nth-child(3n) .net-avatar svg{animation-delay:-1.1s}
.net-node b{font-size:10px;padding:4px 2px;margin:1px auto 2px;border-radius:6px;background:linear-gradient(180deg,#193c5d,#081a2e);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);white-space:nowrap}
.net-node .net-status{font-size:7px;color:#7ff0b8;line-height:1.1}
.net-node .net-task{font-size:7px!important;line-height:1.15;min-height:0;margin-top:2px!important;color:#d7e8f7!important}
@keyframes stationGlow{0%,100%{box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22}50%{box-shadow:0 8px 20px color-mix(in srgb,var(--bot-accent) 20%,#020916),inset 0 1px #ffffff33}}
.network{background:radial-gradient(ellipse at 50% 0%,#1d4b70 0,#0a2038 55%,#061426 100%);border-color:#3d77a0}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:10px;background:linear-gradient(180deg,#102d49aa,#061426ee);border-color:#416d91}
@media(max-width:700px){
 body{background:#061426}
 .wrap{padding:5px 7px calc(76px + env(safe-area-inset-bottom));max-width:100%;height:100dvh;overflow-y:auto;overscroll-behavior:contain}
 .top{position:sticky;top:0;z-index:20;padding:7px 9px;margin:0 -7px 5px;background:#081a30f5;backdrop-filter:blur(14px);border-bottom:1px solid #345875}
 .brand{font-size:13px}.brand small{font-size:7px}
 body[data-app-view="home"] .warning{display:none!important}
 body[data-app-view="home"] .hero{padding:8px 10px;margin:4px 0 6px;border-radius:11px;background:linear-gradient(110deg,#18365b,#10233e);border:1px solid #e6c85d}
 body[data-app-view="home"] .hero h1{font-size:14px;margin:0}
 body[data-app-view="home"] .hero .eyebrow{font-size:7px}
 body[data-app-view="home"] .hero .muted,body[data-app-view="home"] .hero .fine{display:none}
 body[data-app-view="home"] .phone-alert{margin:5px 0;padding:7px 9px;min-height:42px;border-radius:10px}
 body[data-app-view="home"] .phone-overview{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 body[data-app-view="home"] .phone-overview article{padding:7px 3px;border-radius:9px;background:linear-gradient(155deg,#173b5b,#0a1e34);border:1px solid #3b7397}
 body[data-app-view="home"] .network{padding:6px;margin:5px 0 8px;border-radius:12px}
 body[data-app-view="home"] .network-head{margin:0 0 5px;padding:3px 4px}
 body[data-app-view="home"] .network-head b{font-size:10px}
 body[data-app-view="home"] .network-head .eyebrow{font-size:7px}
 body[data-app-view="home"] .network-head #networkPulse{font-size:7px}
 body[data-app-view="home"] .hq-wall,body[data-app-view="home"] .signal,body[data-app-view="home"] .net-core{display:none!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 body[data-app-view="home"] .net-node{height:108px;min-height:108px;padding:3px 2px;border-radius:9px}
 body[data-app-view="home"] .net-avatar{height:72px;width:100%;margin:0}
 body[data-app-view="home"] .net-node b{font-size:7px;line-height:1.05;padding:2px 1px}
 body[data-app-view="home"] .net-node .net-status{font-size:6px}
 body[data-app-view="home"] .net-node .net-task{font-size:5.5px!important;line-height:1.05;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
 .app-tabs{position:fixed;left:0;right:0;bottom:0;z-index:9999;pointer-events:auto;touch-action:manipulation;background:#07172bf5;border-top:1px solid #42627d;backdrop-filter:blur(16px)}
}

/* OWNER-APPROVED ROBOT OFFICE: room first, not a grid of dashboard cards */
.network{
 min-height:0!important;padding:15px!important;margin:10px 0 14px!important;
 border:1px solid #4c91b8!important;border-radius:20px!important;overflow:hidden!important;
 background:
  radial-gradient(ellipse at 50% 0%,#70d9ff55 0,transparent 24%),
  radial-gradient(ellipse at 12% 34%,#1b78a955 0,transparent 28%),
  radial-gradient(ellipse at 88% 34%,#6b59a344 0,transparent 27%),
  linear-gradient(180deg,#163d5d 0%,#0b2945 44%,#0a2037 73%,#071526 100%)!important;
 box-shadow:inset 0 0 65px #020b16bb,0 15px 34px #0008!important;
}
.network:before{
 content:"";position:absolute;inset:0;pointer-events:none;opacity:1;
 background:
  radial-gradient(ellipse at 50% -9%,#b9f1ff55 0 2%,transparent 2.5%),
  linear-gradient(180deg,transparent 0 8%,#8cdfff16 8.2% 8.8%,transparent 9%),
  repeating-linear-gradient(90deg,transparent 0 11%,#8edfff12 11.2% 11.5%,transparent 11.7% 22%),
  linear-gradient(180deg,#081a2a00 0 49%,#020b1840 50% 100%);
}
.network:after{
 height:20%!important;opacity:.95;
 background:repeating-linear-gradient(90deg,#193c55 0 2px,transparent 2px 76px),linear-gradient(180deg,#244a63,#071321 72%)!important;
 border-top:2px solid #5aa9c8!important;
 transform:perspective(300px) rotateX(13deg)!important;
}
.network-head{position:relative;z-index:3;padding:10px 13px!important;margin-bottom:9px!important;border:1px solid #69b8d8!important;background:linear-gradient(100deg,#071a2bee,#174b6bee)!important;box-shadow:0 0 25px #25bfff33!important}
.network-head b{font-size:13px!important;color:#effaff!important}
.hq-wall{position:relative;z-index:3;margin:8px 0 12px!important;padding:8px!important;background:linear-gradient(110deg,#061522ed,#174565ed)!important;border:1px solid #61b6dc!important;box-shadow:0 0 26px #20baff35!important}
.hq-wall-item{background:linear-gradient(145deg,#0d2e49,#071a2d)!important;border-color:#3984a9!important}
.hq-wall-item strong{color:#80eaff!important}
.network-stage{
 position:relative;z-index:2;gap:11px!important;padding:12px 10px 25px!important;
 border:1px solid #397fa2!important;border-radius:15px!important;
 background:
  radial-gradient(ellipse at 50% 0%,#5cb6dc22,transparent 52%),
  linear-gradient(180deg,#102f49aa 0%,#0a2036bb 60%,#071523ee 100%)!important;
 box-shadow:inset 0 -30px 38px #020a15bb,0 10px 22px #0005!important;
}
.net-node{
 min-height:145px!important;padding:5px 7px 9px!important;
 border:1px solid color-mix(in srgb,var(--bot-accent) 66%,#8edcff)!important;
 border-radius:15px 15px 9px 9px!important;
 background:linear-gradient(180deg,#1b4565aa 0%,#0a2037cc 100%)!important;
 box-shadow:0 9px 18px #0008,inset 0 1px #ffffff2b!important;
}
.net-node:after{
 height:10px!important;margin:4px 7px 0!important;border:1px solid #79c8e8!important;
 background:linear-gradient(180deg,#6e9bb2,#244967 55%,#0b2034)!important;
 box-shadow:0 4px 0 #061321,0 7px 12px #0008!important;
}
.net-node:before{bottom:2px!important;height:3px!important}
.net-avatar{
 display:flex!important;width:100%!important;height:91px!important;margin:0 auto 1px!important;
 border:0!important;border-radius:0!important;background:transparent!important;
 filter:drop-shadow(0 5px 5px #0008)!important;animation:robotFloat 3s ease-in-out infinite!important;
}
.net-avatar svg{width:100%!important;height:100%!important;overflow:visible}
.net-node b{font-size:10px!important;padding:3px 2px!important;margin:1px auto 2px!important;background:#071b2beF!important;border-color:color-mix(in srgb,var(--bot-accent) 75%,#fff)!important}
.net-node .net-status{font-size:8px!important}
.net-node .net-task{font-size:7px!important;line-height:1.15!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.net-node.working{transform:translateY(-2px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 45%,transparent),0 10px 20px #0008!important}
.net-core{position:relative;z-index:3}
.top{position:sticky;top:0}
@media(max-width:700px){
 .wrap{padding:8px 9px 76px!important}
 .top{min-height:64px!important;padding:8px 10px!important;margin:0 -9px 8px!important;align-items:center!important}
 .top:after{display:none!important}
 .brand{font-size:17px!important;line-height:1.1;padding-right:100px}
 .brand small{font-size:8px!important;letter-spacing:1.2px}
 .top .controls{position:absolute!important;right:9px!important;top:50%!important;transform:translateY(-50%)!important;display:flex!important;gap:0!important;margin:0!important}
 .top .controls .sound-toggle{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:36px!important;padding:7px 9px!important;font-size:10px!important;border-radius:999px!important;background:#173b56!important;border:1px solid #f2d16d!important;color:#ffe58a!important;box-shadow:0 0 14px #f2d16d33!important}
 .top .controls .btn[href="/admin/classic"],.top .controls #runStatus{display:none!important}
 .network{padding:8px!important;margin:7px 0 10px!important;border-radius:15px!important}
 .network-head{padding:7px 8px!important;margin-bottom:6px!important}
 .network-head b{font-size:10px!important}
 .network-head .eyebrow{font-size:7px!important}
 .network-head #networkPulse{font-size:7px!important}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:4px!important;padding:5px!important;margin:5px 0 7px!important}
 .hq-wall-item{padding:5px 3px!important}
 .hq-wall-item span{font-size:6px!important}
 .hq-wall-item strong{font-size:10px!important}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;padding:7px 5px 15px!important}
 .net-node{height:132px!important;min-height:132px!important;padding:4px 3px 7px!important;border-radius:11px!important}
 .net-avatar{height:80px!important;width:100%!important}
 .net-node b{font-size:7px!important;line-height:1.05!important}
 .net-node .net-status{font-size:6px!important}
 .net-node .net-task{font-size:6px!important;line-height:1.05!important}
 .phone-overview{margin:5px 0!important}
}
@media(max-width:380px){
 .net-node{height:124px!important;min-height:124px!important}
 .net-avatar{height:73px!important}
 .net-node .net-task{font-size:5.5px!important}
}
@media(min-width:1000px){
 .network{padding:22px!important}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:18px!important;padding:20px!important}
 .net-node{min-height:190px!important;padding:8px 10px 12px!important}
 .net-avatar{height:125px!important}
 .net-node b{font-size:12px!important}
}

 
/* Tap-to-inspect robot workstations and owner approval pop-ups */
.modal-shade{position:fixed;inset:0;z-index:200;background:#020914dd;backdrop-filter:blur(7px);display:none;align-items:center;justify-content:center;padding:14px}.modal-shade.open{display:flex}.modal-card{width:min(620px,100%);max-height:86dvh;overflow:auto;background:linear-gradient(145deg,#153653,#08182b);border:1px solid #68c8ed;border-radius:18px;padding:17px;box-shadow:0 20px 70px #000b}.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.modal-head h2{font-size:18px;margin:0}.modal-close{border:1px solid #52738e;background:#102a43;color:#fff;border-radius:9px;padding:7px 11px}.modal-section{margin-top:13px;padding:11px;border:1px solid #294f6d;border-radius:11px;background:#081b2e}.modal-section h3{font-size:12px;color:#ffe18a;margin:0 0 7px}.modal-section p,.modal-section li{font-size:11px;color:#c4d8e9}.modal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:13px}.net-node{cursor:pointer}.net-node:focus-visible{outline:3px solid #fff;outline-offset:3px}
.hero-sim-controls{margin-top:13px;padding:12px;border:1px solid #28618c;border-radius:12px;background:rgba(4,15,29,.48)}.hero-sim-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px}.hero-sim-grid label{display:grid;gap:5px;color:#b9cde2;font-size:11px;font-weight:800}.hero-sim-grid select{width:100%;min-width:0;background:#0d2a47;border:1px solid #3476a7;color:#FFF9EC;padding:10px;border-radius:9px;font:inherit;font-size:12px}@media(max-width:520px){.hero-sim-grid{grid-template-columns:1fr 1fr}.hero-sim-grid select{font-size:11px;padding:9px}}</style></head><body data-app-view="home"><main class="wrap">
<header class="top"><div class="brand">🐾 PAWS &amp; PRIZES<small>PRIVATE AI BUSINESS HEADQUARTERS</small></div><div class="controls"><button class="btn sound-toggle" id="soundToggle" type="button" aria-pressed="false">🔇 Sounds</button><button class="btn" id="simulationToggle" type="button" aria-pressed="false">▶ Start</button><a class="btn" href="/admin/classic">← Manual Admin</a><div class="pill" id="runStatus">● DEMO STARTING</div></div></header>
<div class="warning"><b>DEMO MODE — FICTIONAL BUSINESS ONLY.</b> No real money, customers, payments, competitions, draws, emails or social accounts are connected. Play-money figures are not redeemable and are not forecasts.</div>
<section class="hero"><div class="eyebrow">YOUR VIRTUAL BUSINESS · 30-DAY OWNER TRIAL</div><h1>Your demo is ready when you are.</h1><div class="muted" id="clock">Loading the simulation clock…</div><div class="fine" id="trial">Loading trial details…</div><div class="controls"><button class="btn" id="pause">Pause demo</button><button class="btn" id="resume">Start / resume demo</button><button class="btn primary" id="advance">Run a pretend hour</button><button class="btn" id="reset">Reset demo</button></div><div class="hero-sim-controls"><div class="eyebrow">CHANGE THE PRETEND BUSINESS</div><div class="hero-sim-grid"><label>Business conditions<select id="scenario"><option value="balanced">Balanced trading</option><option value="quiet">Quiet sales period</option><option value="surge">Sudden demand surge</option><option value="ad_spike">Advertising cost spike</option></select></label><label>Simulation speed<select id="speed"><option value="1">Normal</option><option value="2">2× faster</option><option value="4">4× faster</option><option value="8">8× faster</option></select></label></div><div class="fine">Changes apply to fictional activity only. Use “Run a pretend hour” to test the team immediately.</div></div></section>
<section class="phone-alert" id="phoneAlert" aria-live="polite"><span class="bell">🔔</span><div class="alert-copy"><strong id="phoneAlertTitle">No new approval requests</strong><small id="phoneAlertDetail">Your team will flag anything needing your attention.</small></div><a href="#owner-approvals">VIEW</a></section>
<section class="phone-overview" aria-label="Business live overview"><article><span>Visitors</span><strong id="phoneVisitors">—</strong></article><article><span>Sales</span><strong id="phoneSales">—</strong></article><article><span>Competitions</span><strong id="phoneCompetitions">—</strong></article><article><span>Profit est.</span><strong id="phoneProfit">—</strong></article></section>
<section class="network" id="hq-floor" aria-label="Animated robot communications network">
<div class="network-head"><div><div class="eyebrow">MISSION CONTROL · HQ FLOOR</div><b>${ROBOTS.length} robot stations · live operations room</b></div><span class="pill" id="networkPulse">● SIGNALS ACTIVE</span></div>
<div class="hq-wall" aria-label="Central mission control display"><div class="hq-wall-item"><span>Website visitors</span><strong id="hqVisits">—</strong></div><div class="hq-wall-item"><span>Simulated sales</span><strong id="hqSales">—</strong></div><div class="hq-wall-item"><span>Competitions</span><strong id="hqComps">—</strong></div><div class="hq-wall-item"><span>Business result</span><strong id="hqResult">—</strong></div></div>
<svg class="signal" viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true"><path d="M0 25 H1000"/><path d="M0 8 C250 8 250 42 500 25 S750 8 1000 42"/></svg>
<div class="network-stage" id="networkNodes"></div>
<div class="net-core"><strong>🐾 BUSINESS DIRECTOR</strong><span>Coordinating departments</span></div>
</section>
<section class="metrics">
<div class="metric"><span>Fictional members</span><strong id="customers">—</strong></div><div class="metric"><span>Mock social followers</span><strong id="followers">—</strong></div><div class="metric"><span>Simulated sales volume</span><strong id="sales">—</strong></div><div class="metric"><span>Simulated operating result</span><strong id="result">—</strong></div>
<div class="metric"><span>Fictional website visits</span><strong id="visits">—</strong></div><div class="metric"><span>Simulated orders</span><strong id="orders">—</strong></div><div class="metric"><span>Prize reserve (demo)</span><strong id="reserve">—</strong></div><div class="metric"><span>Paw Fund allocation (demo)</span><strong id="pawfund">—</strong></div><div class="metric"><span>Payment processing fees (assumption)</span><strong id="fees">—</strong></div><div class="metric"><span>Prizes paid / fulfilled (demo)</span><strong id="prizesPaid">—</strong></div>
</section>
<section class="panel website-screen" id="website-preview" aria-label="Private Paws and Prizes website preview">
<div class="network-head"><div><div class="eyebrow">CENTRAL HQ DISPLAY · ROBOT-TO-WEBSITE SYNC</div><h2 style="margin:4px 0">Paws &amp; Prizes Website Preview</h2><div class="fine" style="margin:0">A private visual mirror of competition work created by the Demo Workforce.</div></div><span class="pill">● DEMO MIRROR</span></div>
<div class="controls" style="margin:10px 0;justify-content:flex-end"><span id="competitionCreationStatus" class="pill">Automatic proposals paused</span><button class="btn" id="toggleCompetitionCreation" type="button">Resume auto proposals</button><button class="btn" id="createExtraCompetition" type="button">Create extra draft</button></div>
<div class="site-preview-shell">
<div class="site-preview-nav"><strong>🐾 PAWS &amp; PRIZES</strong><span>HOME　 COMPETITIONS　 COMMUNITY　 ACCOUNT</span></div>
<div class="site-preview-hero"><div class="eyebrow">A LITTLE MORE JOY FOR PET LOVERS</div><h2>Something exciting for your furry best friend.</h2><p>Explore the competition ideas being prepared by your Paws &amp; Prizes team.</p><span class="site-preview-tag">PRIVATE WEBSITE PREVIEW · NOT PUBLIC</span></div>
<div class="site-preview-content"><div class="between"><div><div class="eyebrow">WHAT'S UP FOR GRABS</div><h3 style="margin:3px 0 10px">Competition preview</h3></div><span class="site-preview-tag">DEMO ONLY</span></div><div id="websitePreviewCompetitions" class="site-preview-grid"><div class="site-preview-empty">Waiting for Competition Operations to prepare its first proposal…</div></div></div>
<div style="margin-top:14px"><h3 style="font-size:14px;color:#203047">🏆 Draws &amp; fictional winners</h3><div id="winnerBoard" class="feed"><div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div></div></div>
</div>
<p class="fine">This screen reads the same fictional competition records as Mission Control and refreshes with the robot workflow. It is private and isolated: it does not add anything to the public competitions page, live customer records or real sales.</p>
</section>

<div class="cols app-more-screen"><section class="panel workforce-detail-panel"><h2>🤖 Your ${ROBOTS.length}-robot workforce</h2><div id="robots"></div></section><section class="panel" id="business-controls"><h2>Business controls &amp; scenarios</h2><p class="fine" id="scenario-controls-panel">Business conditions and simulation speed are now available at the top of your main HQ screen.</p><div id="paw-fund-panel"><h2 id="paw-fund" style="margin-top:20px">Mission Paw Fund · Owner contribution</h2><div class="muted" style="font-size:11px;margin-bottom:8px">Automatic demo allocation: 5% of positive operating surplus. You can add more from available simulated profit whenever you choose.</div><div class="list">Automatic + manual Paw Fund total: <b id="pawtotal">—</b></div><div class="list">Manual contributions from profit: <b id="pawmanual">—</b></div><div class="controls"><label for="pawAmount">Add from available profit (£)</label><input id="pawAmount" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="e.g. 25.00" style="width:125px;background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px;border-radius:9px"><button class="btn primary" id="addPaw">Add to Paw Fund</button></div><p class="fine">This moves fictional profit into the fictional Paw Fund pot. It does not move real money.</p></div><div id="owner-approval-panel"><h2 id="owner-approvals" style="margin-top:20px">Owner approval queue</h2><div id="approvals" class="muted">No pending demo approvals.</div><p class="fine">The robots can research, calculate, draft, monitor and coordinate. High-impact actions remain approval-gated. No real-world action is available here.</p></div></section></div>
<section class="panel app-more-screen" id="competition-performance-screen" style="margin-top:12px"><div class="network-head"><div><div class="eyebrow">LIVE DEMO SALES · SHARED TICKET RECORDS</div><h2 style="margin:4px 0">🏆 Competition, winners &amp; withdrawals</h2><div class="fine">Sales and ticket totals from the same fictional entries used by the demo storefront.</div></div><span class="pill">● LIVE DEMO DATA</span></div><div id="competitionPerformance"><div class="site-preview-empty">Loading competition results…</div></div><h3 style="margin:18px 0 8px">Recent simulated customer orders</h3><div id="demoOrders" class="feed"><div class="site-preview-empty">Waiting for the first pretend sale…</div></div><div class="withdrawal-desk" style="margin-top:18px;padding-top:14px;border-top:1px solid #285274"><div class="between"><div><h3 style="margin:0">💷 Winner withdrawal desk</h3><div class="fine">Fictional winner requests. Requests over £1,000 always require your manual approval before they can be marked paid.</div></div><button class="btn primary" id="createTestWithdrawal">Create £1,250 test request</button></div><div id="withdrawalDesk" class="feed" style="margin-top:10px"><div class="site-preview-empty">No withdrawal requests yet.</div></div><p class="fine">The £1,250 test request is a separate training scenario, not a real customer, competition win or payment. Approved/paid withdrawals are mirrored into Manual Admin finance as demo-only figures, never into your real ledger.</p></div></section>
<section class="panel app-more-screen" id="social-studio-screen" style="margin-top:12px"><h2>📣 Social Media Studio · Competition-to-campaign pipeline</h2><p class="fine">DEMO ONLY · The Competition robot creates a proposal, Marketing passes the facts to Social Media, Compliance checks the content, and you approve the mock campaign. No real account, post or advert is connected.</p><div id="campaignPipeline" class="feed">Waiting for the first competition proposal…</div><div id="socialStudio" class="cols" style="margin-top:10px"></div></section>
<section class="panel app-more-screen" id="activity-screen" style="margin-top:12px"><h2>Live robot activity &amp; hand-offs</h2><div id="feed" class="feed"><div class="event">Connecting to the isolated demo engine…</div></div></section>
<section class="panel app-more-screen" id="tasks-screen" style="margin-top:12px"><h2>Robot task board</h2><div id="tasks"></div></section>
<p class="fine app-more-screen">Figures are generated by deterministic simulation rules and fictional personas. A background scheduler updates the business; if it misses a run, the dashboard shows the last successful update. This is a learning rehearsal, not a revenue forecast or proof of real-world demand.</p>
</main><nav class="mobile-bottom-nav app-tabs" aria-label="Admin app navigation"><button type="button" data-app-view="home" class="active"><span>⌂</span>HQ</button><button type="button" data-app-view="team"><span>🤖</span>Team</button><button type="button" data-app-view="competitions"><span>🏆</span>Comps</button><button type="button" data-app-view="performance"><span>📊</span>Performance</button><button type="button" data-app-view="alerts"><span>🔔</span>Alerts</button><button type="button" data-app-view="more"><span>☰</span>More</button></nav>

<div class="modal-shade" id="robotModal" role="dialog" aria-modal="true" aria-labelledby="robotModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">ROBOT WORKSTATION</div><h2 id="robotModalTitle">Robot activity</h2></div><button class="modal-close" type="button" data-close-modal="robotModal">Close ✕</button></div><div id="robotModalBody"></div></div></div>
<div class="modal-shade" id="approvalModal" role="dialog" aria-modal="true" aria-labelledby="approvalModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">OWNER DECISION REQUIRED · DEMO ONLY</div><h2 id="approvalModalTitle">Approval request</h2></div><button class="modal-close" type="button" data-close-modal="approvalModal">Later ✕</button></div><div id="approvalModalBody"></div><div class="modal-actions" id="approvalModalActions"></div></div></div>
<script>
const $=id=>document.getElementById(id),money=n=>"£"+Number(n||0).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2}),num=n=>Number(n||0).toLocaleString("en-GB");
const roundPrizeDown=value=>{const n=Math.max(0,Number(value)||0),step=n>=10000?1000:n>=1000?500:n>=100?50:5;return Math.floor(n/step)*step;};
const ROBOT_AVATARS={"director":"/assets/robot-avatars/IMG_4724.webp","competition":"/assets/robot-avatars/IMG_4725.webp","finance":"/assets/robot-avatars/IMG_4726.webp","marketing":"/assets/robot-avatars/IMG_4727.webp","social":"/assets/robot-avatars/IMG_4728.webp","support":"/assets/robot-avatars/IMG_4729.webp","website":"/assets/robot-avatars/IMG_4730.webp","security":"/assets/robot-avatars/IMG_4731.webp","growth":"/assets/robot-avatars/IMG_4732.webp","compliance":"/assets/robot-avatars/IMG_4733.webp","pawfund":"/assets/robot-avatars/IMG_4734.webp","retention":"/assets/robot-avatars/IMG_4735.webp","prize_sourcing":"/assets/robot-avatars/IMG_4736.webp","competition_quality":"/assets/robot-avatars/IMG_4737.webp","ticket_engine":"/assets/robot-avatars/IMG_4738.webp","instant_wins":"/assets/robot-avatars/IMG_4739.webp","draw_integrity":"/assets/robot-avatars/IMG_4740.webp","member_onboarding":"/assets/robot-avatars/IMG_4741.webp","pet_profiles":"/assets/robot-avatars/IMG_4742.webp","community":"/assets/robot-avatars/IMG_4743.webp","seo_content":"/assets/robot-avatars/IMG_4744.webp","email_content":"/assets/robot-avatars/IMG_4745.webp","analytics":"/assets/robot-avatars/IMG_4746.webp","partnerships":"/assets/robot-avatars/IMG_4747.webp","prize_fulfilment":"/assets/robot-avatars/IMG_4748.webp","payment_reconciliation":"/assets/robot-avatars/IMG_4749.webp","refunds_disputes":"/assets/robot-avatars/IMG_4750.webp","privacy":"/assets/robot-avatars/IMG_4751.webp","accessibility":"/assets/robot-avatars/IMG_4752.webp","reporting":"/assets/robot-avatars/IMG_4753.webp"};const robotAvatar=id=>ROBOT_AVATARS[id]||"";
async function api(path,body){const r=await fetch(path,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"Demo service unavailable");return d;}

let soundEnabled=false,audioContext=null,lastSeenEventId=null,lastSeenApprovalId=null,currentDemoData=null,activeApprovalId=null,lastProfitValue=null,lastCompletedTaskIds=null;
try{soundEnabled=localStorage.getItem("pp_robot_sounds")==="on";}catch(e){}
function syncSoundButton(){const b=$("soundToggle");if(!b)return;b.textContent=soundEnabled?"🔔 Sound on":"🔇 Sounds off";b.setAttribute("aria-pressed",soundEnabled?"true":"false");}
function tone(freq,start,duration,wave="sine",volume=.045){if(!audioContext)return;const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq,audioContext.currentTime+start);gain.gain.setValueAtTime(.0001,audioContext.currentTime+start);gain.gain.exponentialRampToValueAtTime(volume,audioContext.currentTime+start+.012);gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+start+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(audioContext.currentTime+start);osc.stop(audioContext.currentTime+start+duration+.02);}
function playRobotSound(kind){if(!soundEnabled||!audioContext||audioContext.state!=="running")return;
 if(kind==="tick"){tone(1450,0,.035,"square",.009);}
 else if(kind==="handoff"){tone(1250,0,.055,"sine",.035);tone(1750,.065,.045,"sine",.025);tone(980,.14,.055,"triangle",.018);tone(1280,.205,.065,"triangle",.018);}
 else if(kind==="good"||kind==="complete"){tone(660,0,.10,"sine",.03);tone(830,.10,.12,"sine",.035);tone(1045,.22,.17,"sine",.04);}
 else if(kind==="giggle"){tone(920,0,.075,"triangle",.035);tone(1180,.075,.07,"triangle",.035);tone(980,.15,.08,"triangle",.03);tone(1390,.23,.14,"sine",.035);}
 else if(kind==="milestone"){tone(523,0,.13,"sine",.04);tone(659,.13,.13,"sine",.04);tone(784,.26,.13,"sine",.045);tone(1047,.39,.28,"sine",.05);}
 else if(kind==="attention"){tone(740,0,.12,"sine",.03);tone(740,.17,.12,"sine",.03);tone(988,.34,.16,"triangle",.035);}
}
$("soundToggle").addEventListener("click",async()=>{try{if(!audioContext){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)throw Error("Audio is not supported by this browser.");audioContext=new AudioCtx();}if(soundEnabled){soundEnabled=false;try{localStorage.setItem("pp_robot_sounds","off");}catch(e){}syncSoundButton();return;}await audioContext.resume();soundEnabled=true;try{localStorage.setItem("pp_robot_sounds","on");}catch(e){}syncSoundButton();playRobotSound("good");}catch(e){soundEnabled=false;syncSoundButton();alert("Your browser could not enable sound. Please check your iPhone silent mode and browser settings.");}});
syncSoundButton();
function noticeNewEvents(events){if(!Array.isArray(events)||!events.length)return;const newest=Math.max(...events.map(e=>Number(e.id)||0));if(lastSeenEventId===null){lastSeenEventId=newest;return;}const fresh=events.filter(e=>Number(e.id)>lastSeenEventId);lastSeenEventId=Math.max(lastSeenEventId,newest);if(!fresh.length)return;const types=fresh.map(e=>e.event_type);if(types.includes("approval_requested")||types.includes("approval_created"))playRobotSound("attention");else if(types.includes("demo_winner_drawn"))playRobotSound("giggle");else if(types.includes("owner_approval")||types.includes("robot_review")||types.includes("social_published")||types.includes("ad_campaign_started")||types.includes("demo_prize_fulfilment"))playRobotSound("good");else if(types.includes("robot_handoff"))playRobotSound("handoff");else if(types.includes("business_tick"))playRobotSound("tick");}
function noticeTaskCompletions(tasks){const completed=new Set((tasks||[]).filter(t=>t.status==="completed").map(t=>String(t.id)));if(lastCompletedTaskIds===null){lastCompletedTaskIds=completed;return;}const count=[...completed].filter(id=>!lastCompletedTaskIds.has(id)).length;lastCompletedTaskIds=completed;if(count)playRobotSound(count>2?"giggle":"complete");}
function noticeProfitMilestone(value){const profit=Number(value||0);if(lastProfitValue===null){lastProfitValue=profit;return;}const marks=[10,25,50,100,250,500,1000,2500,5000,10000];const reached=marks.find(mark=>lastProfitValue<mark&&profit>=mark);lastProfitValue=profit;if(reached)playRobotSound("milestone");}
function render(d){currentDemoData=d;const s=d.state;$("competitionCreationStatus").textContent=s.competitionCreationPaused?"● AUTO PROPOSALS PAUSED":"● AUTO PROPOSALS ON";$("toggleCompetitionCreation").textContent=s.competitionCreationPaused?"Resume auto proposals":"Pause auto proposals";noticeTaskCompletions(d.tasks||[]);noticeProfitMilestone(s.operatingResult);const backlog=Math.max(0,Number(s.pendingCatchupHours||0));$("runStatus").textContent=s.status==="running"?(backlog?"● DEMO CATCHING UP":"● DEMO RUNNING"):"● DEMO "+s.status.toUpperCase();const simButton=$("simulationToggle");if(simButton){const running=s.status==="running";simButton.textContent=running?"Ⅱ Pause":(s.ownerStarted?"▶ Resume demo":"▶ Start demo");simButton.setAttribute("aria-pressed",running?"true":"false");simButton.classList.toggle("primary",!running);} $("clock").textContent=s.ownerStarted?"Simulated business day "+s.day+" · Last engine update "+(s.lastTickAt?new Date(s.lastTickAt).toLocaleString():"Waiting for first cycle"):"Demo not started · your data is waiting safely";$("trial").textContent=s.ownerStarted&&s.trialEndsAt?"Trial ends "+new Date(s.trialEndsAt).toLocaleString()+" · "+Math.max(0,Math.ceil((Date.parse(s.trialEndsAt)-Date.now())/86400000))+" days remaining · "+s.speed+"× speed"+(backlog?" · "+backlog+" simulated hours queued for catch-up":""):"The 30-day trial starts only when you press Start demo.";
for(const [id,v] of Object.entries({customers:num(s.customers),followers:num(s.followers),sales:money(s.sales),result:money(s.operatingResult),visits:num(s.visits),orders:num(s.orders),reserve:money(s.prizeReserve),pawfund:money(s.pawFund),fees:money(s.paymentFees),prizesPaid:money(s.prizesPaid),pawtotal:money(s.pawFund),pawmanual:money(s.manualPawFund)}))$(id).textContent=v;
$("phoneVisitors").textContent=num(s.visits);$("phoneSales").textContent=money(s.sales);$("phoneCompetitions").textContent=num((d.competitions||[]).length);$("phoneProfit").textContent=money(s.operatingResult);
const phonePending=(d.approvals||[]).filter(a=>a.status==="pending");
$("phoneAlertTitle").textContent=phonePending.length?(phonePending.length+" approval request"+(phonePending.length===1?"":"s")+" waiting"):"No new approval requests";
$("phoneAlertDetail").textContent=phonePending.length?(phonePending[0].title+" · "+phonePending.length+" need your attention"):"Your team will flag anything needing your attention.";

$("robots").innerHTML=d.robots.map(r=>{const p=r.role||{};const list=(title,items)=>items&&items.length?'<h4>'+title+'</h4><ul>'+items.map(x=>'<li>'+safe(x)+'</li>').join("")+'</ul>':"";return '<div class="robot"><div class="avatar">'+(robotAvatar(r.id)?'<img src="'+robotAvatar(r.id)+'" alt="'+safe(r.name)+'" loading="lazy">' : safe(r.emoji))+'</div><div class="info"><b>'+safe(r.name)+'</b><small>'+safe(r.job)+'</small><small class="net-task">Now: '+safe(r.currentTask||"Waiting for task")+'</small><details class="role-details"><summary>View full duties &amp; boundaries</summary><div>'+safe(p.purpose||"")+list("Core duties",p.duties)+list("Information it uses",p.inputs)+list("What it produces",p.outputs)+'<div class="role-tier"><strong>GREEN · Can do independently</strong>'+(p.green||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>AMBER · Owner approval required</strong>'+(p.amber||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>RED · Never permitted</strong>'+(p.red||[]).map(safe).join(" · ")+'</div>'+list("Must escalate",p.escalate)+list("Works with",p.partners)+list("Working rhythm",p.cadence?[p.cadence]:[])+list("Completion checks",p.checks)+'</div></details></div><span class="status">'+safe(r.status.toUpperCase())+'</span></div>';}).join("");
$("hqVisits").textContent=num(s.visits);$("hqSales").textContent=money(s.sales);$("hqComps").textContent=String((d.competitions||[]).length);$("hqResult").textContent=money(s.operatingResult);
const botPalette=["#f7c96b","#79d7ce","#f59ca8","#91bdf6","#c2a0f5","#f2a66f","#8bd39b","#f2d46c","#83c5e8","#ed9bcf","#a9c7f2","#d3b28b"];$("networkNodes").innerHTML=d.robots.map((r,i)=>'<button type="button" class="net-node robot-'+safe(r.id||i)+' '+safe(r.status)+'" data-bot-id="'+safe(r.id)+'" style="--bot-accent:'+botPalette[i%botPalette.length]+';--bot-delay:'+(i*.12)+'s" aria-label="'+safe(r.name)+' workstation"><span class="net-avatar"><img src="'+(robotAvatar(r.id)||"")+'" alt="'+safe(r.name)+'" loading="lazy"></span><b>'+safe(r.name.replace(" Robot",""))+'</b><small class="net-status">● '+safe(r.status.toUpperCase())+'</small><small class="net-task">'+safe(r.currentTask||"Waiting for next task")+'</small></button>').join("");
for(const id of ["customers","followers","sales","result","visits","orders","reserve","pawfund"]){const el=$(id);el.classList.remove("updated");void el.offsetWidth;el.classList.add("updated");}
$("networkNodes").querySelectorAll("[data-bot-id]").forEach(b=>{b.onclick=()=>openRobot(b.dataset.botId);});noticeNewEvents(d.events);noticeNewApprovals(d.approvals);$("feed").innerHTML=d.events.map(e=>'<div class="event"><b>'+safe(e.actor)+' → '+safe(e.target||"Business")+'</b>'+safe(e.message)+'<div class="fine">'+new Date(e.created_at).toLocaleString()+'</div></div>').join("")||"No activity yet.";
$("tasks").innerHTML=d.tasks.map(t=>'<div class="list"><b>'+safe(t.robot)+'</b> · '+safe(t.title)+' · '+safe(t.status)+'<div class="fine">'+safe(t.details||"")+'</div></div>').join("")||"No tasks yet.";
$("approvals").innerHTML=d.approvals.length?d.approvals.map(a=>'<div class="list"><b>'+safe(a.title)+'</b> · '+safe(a.status)+'<div class="fine">'+safe(a.details)+'</div>'+(a.status==="pending"?(a.category==="competition_proposal"?'<div class="controls"><button class="btn primary" data-review-approval="'+Number(a.id)+'">Review competition proposal</button></div>':'<div class="controls"><button class="btn primary" data-approval-id="'+Number(a.id)+'" data-decision="approved">Approve demo only</button><button class="btn" data-approval-id="'+Number(a.id)+'" data-decision="rejected">Reject</button></div>'):'<div class="fine">Decision recorded · '+safe(a.status)+'</div>')+'</div>').join(""):"No pending demo approvals.";
$("approvals").querySelectorAll("[data-approval-id]").forEach(button=>button.addEventListener("click",()=>control("approval",{id:Number(button.dataset.approvalId),decision:button.dataset.decision})));
$("approvals").querySelectorAll("[data-review-approval]").forEach(button=>button.addEventListener("click",()=>{const a=(currentDemoData?.approvals||[]).find(x=>Number(x.id)===Number(button.dataset.reviewApproval));if(a)showApprovalPopup(a);}));
const previewRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","owner_approved_demo","open_demo","completed_demo"].includes(c.status));
$("websitePreviewCompetitions").innerHTML=previewRows.length?previewRows.map(c=>{const approved=["owner_approved_demo","open_demo","completed_demo"].includes(c.status);const state=approved?"Published demo competition":"Awaiting your approval";const cls=approved?"approved":"";const cf=(d.competitionFinance||[]).find(x=>x.competition_key===c.competition_key);const wins=(cf?.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:2px;padding:4px 5px;border-radius:6px;border:1px solid '+(w.status==="won"?'#aaa':'#c99b27')+';background:'+(w.status==="won"?'#ddd':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:8px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(c.ticket_limit||0).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="site-comp-card"><div class="site-comp-art">'+(c.image_url?'<img src="'+safe(c.image_url)+'" alt="'+safe(c.title)+'" style="width:100%;height:100%;object-fit:cover;border-radius:12px">':'🐾')+'</div><div class="site-comp-body"><strong>'+safe(c.title)+'</strong><p>'+safe(c.prize)+'</p><div class="site-comp-meta"><span class="site-preview-price">£'+Number(c.ticket_price||0).toFixed(2)+' demo entry</span><span class="site-comp-state '+cls+'">'+state+'</span></div><div class="site-preview-foot">Main prize value '+money(c.prize_value)+' · '+num(c.tickets_sold)+' / '+num(c.ticket_limit)+' tickets sold · Fictional</div>'+(wins?'<div style="margin-top:8px"><b style="font-size:9px">INSTANT-WIN TICKETS</b><div>'+wins+'</div></div>':'')+'</div></article>';}).join(""):'<div class="site-preview-empty">No competition proposals are currently waiting in the website preview. Competition Operations will place its next proposal here.</div>';
const financeRows=d.competitionFinance||[];
const liveRows=financeRows.filter(c=>["owner_approved_demo","open_demo","completed_demo"].includes(c.status));
const pendingRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","rejected_financial","rejected"].includes(c.status));
const totals=d.liveFinanceTotals||{competitions:0,ticketsSold:0,revenue:0,fees:0,prizeReserve:0,marketing:0,operating:0,pawFund:0,profit:0};
const liveCards=liveRows.map(c=>{const cap=Number(c.ticket_limit||0),sold=Number(c.tickets_sold||0),pct=cap?Math.min(100,sold/cap*100):0;const wins=(c.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:3px;padding:5px 7px;border-radius:7px;border:1px solid '+(w.status==="won"?'#777':'#c99b27')+';background:'+(w.status==="won"?'#d9d9d9':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:9px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(cap).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="list" style="margin:9px 0;padding:12px;border:1px solid #294f6d;border-radius:12px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Published: '+(c.published_at?new Date(c.published_at).toLocaleString():"Date not recorded")+'</div><div class="between" style="margin:7px 0"><strong style="font-size:20px;color:#8df0c5">'+num(sold)+' sold</strong><span class="muted">'+Math.max(0,cap-sold)+' left / '+cap+'</span></div><div style="height:8px;background:#203a52;border-radius:9px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,#d6a82c,#f6dc78);border-radius:9px"></div></div><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:9px 0"><div class="metric"><span>Ticket revenue</span><strong>'+money(c.revenue)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(c.prize_reserve)+'</strong></div><div class="metric"><span>Est. net result</span><strong>'+money(c.profit_estimate)+'</strong></div></div><div class="fine">Fees '+money(c.fees)+' · Prize payouts '+money(c.prize_paid)+' · Marketing '+money(c.marketing_spend)+' · Allocated operating cost share '+money(c.operating_cost_estimate)+' · Paw Fund estimate '+money(c.paw_fund_estimate)+'</div><div style="margin-top:8px"><b style="font-size:10px">Instant-win ticket register</b><div>'+wins+'</div></div></article>';}).join("");
const pendingCards=pendingRows.map(c=>{let f={};try{f=JSON.parse(c.financial_json||"{}")}catch{}return '<div class="list" style="margin:7px 0;padding:10px;border:1px solid #6d5a34;border-radius:10px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Not published · Excluded from live sales and finance totals</div><div class="fine">Viability: '+safe(f.viability||"Not checked")+' · Ticket cap '+num(c.ticket_limit)+' · Maximum gross '+money(f.maximumGross)+'</div><div class="fine">Instant-win numbers are prepared before approval; this proposal has no live sales.</div></div>';}).join("");
$("competitionPerformance").innerHTML='<h3 style="margin:12px 0 7px">🟡 Published competitions · included in live demo finance</h3><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:8px 0"><div class="metric"><span>Live competitions</span><strong>'+num(totals.competitions)+'</strong></div><div class="metric"><span>Tickets sold</span><strong>'+num(totals.ticketsSold)+'</strong></div><div class="metric"><span>Ticket revenue</span><strong>'+money(totals.revenue)+'</strong></div><div class="metric"><span>Fees</span><strong>'+money(totals.fees)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(totals.prizeReserve)+'</strong></div><div class="metric"><span>Net estimate</span><strong>'+money(totals.profit)+'</strong></div></div>'+(liveCards||'<div class="site-preview-empty">No published demo competitions yet. Unpublished proposals are deliberately excluded from live finance.</div>')+'<h3 style="margin:18px 0 7px">⏳ Unpublished competitions · awaiting owner review</h3>'+(pendingCards||'<div class="site-preview-empty">No unpublished competition proposals waiting for review.</div>')+'<p class="fine">Only approved/published competitions contribute to the live demo totals. Figures are fictional estimates, not real money or verified accounting.</p>';
$("demoOrders").innerHTML=(d.orders||[]).map(o=>'<div class="event"><b>'+safe(o.customer_name)+' · '+money(o.amount)+'</b>'+safe(o.competition_title||"Demo competition")+' · '+num(o.ticket_quantity)+' ticket(s)<div class="fine">'+safe(o.order_key)+' · '+safe(o.status.replaceAll("_"," "))+' · '+new Date(o.created_at).toLocaleString()+'</div></div>').join("")||'<div class="site-preview-empty">No pretend sales yet. The simulation engine will turn fictional visitors into customers and orders.</div>';
$("withdrawalDesk").innerHTML='<div class="event"><b>Withdrawal totals · demo only</b>Requests '+num(d.withdrawalTotals?.requests||0)+' · Manual review '+money(d.withdrawalTotals?.manualReview||0)+' · Approved '+money(d.withdrawalTotals?.approved||0)+' · Paid '+money(d.withdrawalTotals?.paid||0)+'</div>'+((d.withdrawals||[]).length?d.withdrawals.map(w=>'<div class="event"><b>💷 '+safe(w.customer_name)+' · '+money(w.amount)+'</b>'+safe(w.prize_label)+'<div class="fine">'+safe(w.customer_email)+' · '+safe(w.status.replaceAll("_"," "))+' · '+safe(w.source.replaceAll("_"," "))+' · '+new Date(w.requested_at).toLocaleString()+'</div>'+(w.status==="manual_review"||w.status==="auto_queue"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="approved">Approve</button><button class="btn" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="rejected">Reject</button></div>':w.status==="approved"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="paid">Mark as paid (demo)</button></div>':'<div class="fine">Closed · '+safe(w.status)+'</div>')+'</div>').join(""):'<div class="site-preview-empty">No withdrawal requests yet. Use the test request to try the £1,000 manual approval rule.</div>');
$("withdrawalDesk").querySelectorAll("[data-withdrawal-id]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_decision",{id:Number(button.dataset.withdrawalId),decision:button.dataset.withdrawalDecision})));
$("winnerBoard").innerHTML=(d.winners||[]).map(w=>{const hasRequest=(d.withdrawals||[]).some(x=>Number(x.winner_id)===Number(w.id));const cash=/cash/i.test(w.prize||"");return '<div class="event"><b>🏆 '+safe(w.customer_name)+' · ticket #'+num(w.ticket_number)+'</b>'+safe(w.prize)+' · '+safe(w.fulfilment_status.replaceAll("_"," "))+'<div class="fine">'+safe(w.customer_email)+' · Mock draw only — no real notification or prize.</div>'+(cash?(hasRequest?'<div class="fine">A simulated cash withdrawal request has already been recorded.</div>':'<div class="controls"><button class="btn" data-winner-withdrawal="'+Number(w.id)+'">Request cash withdrawal (demo)</button></div>'):"")+'</div>';}).join("")||'<div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div>';
$("winnerBoard").querySelectorAll("[data-winner-withdrawal]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_request",{winner_id:Number(button.dataset.winnerWithdrawal)})));
const latestCompetition=d.competitions?.[0];
const latestCampaign=d.campaigns?.[0];
$("campaignPipeline").innerHTML=latestCompetition?'<div class="event"><b>🏆 Competition Operations</b>'+safe(latestCompetition.title)+' · '+safe(latestCompetition.prize)+' · '+money(latestCompetition.prize_value)+' assumed value · '+safe(latestCompetition.status)+'</div><div class="event"><b>📣 Marketing &amp; Campaigns</b>'+(latestCampaign?safe(latestCampaign.name)+' · '+safe(latestCampaign.status)+' · fictional daily budget '+money(latestCampaign.daily_budget)+' · simulated spend to date '+money(latestCampaign.spent_total):"Waiting for owner approval before preparing promotion.")+'</div><div class="event"><b>📱 Social Media Studio</b>'+(latestCampaign?((d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).length+" platform drafts · "+(d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).map(p=>safe(p.platform)+": "+safe(p.status)).join(" · ")):"Will create Facebook, Instagram, TikTok and YouTube drafts after competition approval.")+'</div>':'The Competition robot will prepare its first proposal during the next simulation cycle.';
$("socialStudio").innerHTML=(d.posts||[]).slice(0,8).map(p=>'<div class="list"><b>'+safe(p.platform)+' · '+safe(p.status)+'</b><div class="fine">'+safe(p.caption)+'</div><div class="fine">'+safe(p.creative_brief)+'</div><div class="fine">Mock reach '+num(p.reach)+' · clicks '+num(p.clicks)+'</div></div>').join("")||'<div class="muted">No social drafts yet. The social robot receives its brief when a competition proposal is approved.</div>';
if(s.scenario)$("scenario").value=s.scenario;$("speed").value=String(s.speed||1);
}
function noticeNewApprovals(approvals){if(!Array.isArray(approvals))return;const pending=approvals.filter(a=>a.status==="pending").sort((a,b)=>Number(a.id)-Number(b.id));const newest=pending.reduce((m,a)=>Math.max(m,Number(a.id)||0),0);if(lastSeenApprovalId===null){lastSeenApprovalId=newest;if(pending.length)showApprovalPopup(pending.find(a=>a.category==="competition_proposal")||pending[0]);return;}if(newest>lastSeenApprovalId){playRobotSound("attention");const fresh=pending.find(a=>Number(a.id)>lastSeenApprovalId);showApprovalPopup((fresh?.category==="competition_proposal"?fresh:null)||pending.find(a=>a.category==="competition_proposal"&&Number(a.id)>lastSeenApprovalId)||fresh||pending.find(a=>a.category==="competition_proposal")||pending[0]);}lastSeenApprovalId=Math.max(lastSeenApprovalId,newest);}

function closeModal(id){$(id).classList.remove("open");}
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.closeModal)));
const phoneAlertView=$("phoneAlert")?.querySelector("a");if(phoneAlertView)phoneAlertView.addEventListener("click",async event=>{
 event.preventDefault();
 phoneAlertView.setAttribute("aria-busy","true");
 try{
  // Always load a fresh server snapshot: the alert can outlive the data it was rendered from.
  const fresh=await api("/api/admin/demo/state");
  render(fresh);
  const pending=(fresh.approvals||[]).filter(a=>a.status==="pending").sort((a,b)=>Number(b.id)-Number(a.id));
  const proposal=pending.find(a=>a.category==="competition_proposal")||pending[0];
  if(proposal){showApprovalPopup(proposal);return;}
  $("approvalModalTitle").textContent="No pending approval found";
  $("approvalModalBody").textContent="The latest server check did not return a pending approval. Refresh the HQ in a moment. If you expected a competition proposal, the demo has not saved one yet.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeNoApproval">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeNoApproval").onclick=()=>closeModal("approvalModal");
 }catch(error){
  $("approvalModalTitle").textContent="Could not load approvals";
  $("approvalModalBody").textContent=error?.message||"The approval list could not be refreshed. Check your connection and try again.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeApprovalError">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeApprovalError").onclick=()=>closeModal("approvalModal");
 }finally{phoneAlertView.removeAttribute("aria-busy");}
});
function openRobot(id){const r=currentDemoData?.robots?.find(x=>x.id===id);if(!r)return;const tasks=(currentDemoData.tasks||[]).filter(t=>t.robot===id);const events=(currentDemoData.events||[]).filter(e=>[e.actor,e.target].some(v=>String(v||"").toLowerCase().includes(String(r.name||"").replace(/ robot$/i,"").toLowerCase())||String(v||"").toLowerCase().includes(String(id).toLowerCase())));const paused=r.status==="paused";$("robotModalTitle").textContent=r.name;$("robotModalBody").innerHTML='<div class="modal-section"><h3>WHAT IT IS DOING NOW</h3><p>'+safe(r.currentTask||"Waiting for its next task")+'</p><p>Status: <b>'+safe(String(r.status).toUpperCase())+'</b></p></div><div class="modal-section"><h3>MANUAL ROBOT CONTROLS</h3><p>Pause this robot without stopping the rest of the simulated business.</p><div class="controls">'+(paused?'<button class="btn primary" data-robot-mode="resume">▶ Resume robot</button>':'<button class="btn" data-robot-mode="pause_1m">Ⅱ Pause for 1 minute</button><button class="btn" data-robot-mode="pause">Ⅱ Pause until I resume</button>')+'</div><p class="fine">These controls affect only this robot in the fictional simulation. No live business actions are enabled.</p></div><div class="modal-section"><h3>TASK HISTORY</h3>'+(tasks.length?tasks.slice(0,12).map(t=>'<p><b>'+safe(t.title)+'</b> · '+safe(t.status)+'<br>'+safe(t.details||"")+'</p>').join(""):'<p>No recorded tasks for this robot yet. Its work appears here as tasks are assigned.</p>')+'</div><div class="modal-section"><h3>RECENT HAND-OVERS & ACTIVITY</h3>'+(events.length?events.slice(0,12).map(e=>'<p><b>'+safe(e.actor)+' → '+safe(e.target)+'</b><br>'+safe(e.message)+'<br><small>'+new Date(e.created_at).toLocaleString()+'</small></p>').join(""):'<p>No direct hand-offs recorded yet.</p>')+'</div>';$("robotModal").classList.add("open");$("robotModalBody").querySelectorAll("[data-robot-mode]").forEach(button=>button.addEventListener("click",async()=>{const mode=button.dataset.robotMode;button.disabled=true;await control("robot_control",{robot_id:id,mode});if(currentDemoData)openRobot(id);}));}
function showApprovalPopup(a){
 if(!a||a.status!=="pending")return;
 activeApprovalId=Number(a.id);
 const key=String(a.approval_key||"");
 if(key.startsWith("competition:")){
  const competitionKey=key.slice("competition:".length).trim();
  const comp=(currentDemoData?.competitions||[]).find(x=>String(x.competition_key||"").trim()===competitionKey);
  if(!comp){$("approvalModalTitle").textContent="Competition proposal needs refreshing";$("approvalModalBody").textContent="This approval is still safely pending, but its competition details were not included in the latest dashboard snapshot. Refresh the proposal details and try again; nothing has been approved or rejected.";$("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="refreshMissingProposal">Refresh proposal</button>';$("approvalModal").classList.add("open");$("refreshMissingProposal").onclick=async()=>{try{const data=await api("/api/admin/demo/state");render(data);const refreshed=(data.approvals||[]).find(x=>Number(x.id)===Number(a.id));if(refreshed)showApprovalPopup(refreshed);}catch(e){alert(e.message)}};return;}
  const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
  const compFinance=(currentDemoData?.competitionFinance||[]).find(x=>x.competition_key===comp.competition_key);
  const instantWins=compFinance?.instant_wins||[];
  const gross=Number(plan.maximumGross||Number(comp.ticket_price||0)*Number(comp.ticket_limit||0)),feeEstimate=gross*.015+Number(comp.ticket_limit||0)/2*.20,marketingEstimate=84,opsEstimate=84,surplusEstimate=gross-Number(comp.prize_value||0)-Number(plan.instantPrizeCost||0)-feeEstimate-marketingEstimate-opsEstimate,pawEstimate=Math.max(0,surplusEstimate)*.05,afterPrize=surplusEstimate-pawEstimate;
  $("approvalModalTitle").textContent="Competition Approval Desk";
  $("approvalModalBody").innerHTML='<div class="modal-section"><h3>YOUR REVIEW · NOT PUBLISHED</h3><p>The bots have prepared the proposal. Check the prize, ticket economics, wording and dates. Add your own photo, save, then approve it yourself. Nothing appears on the demo shop until you approve.</p></div><div class="modal-section"><label>Competition title</label><input id="proposalTitle" value="'+safe(comp.title)+'"><label>Prize / prize package</label><input id="proposalPrize" value="'+safe(comp.prize)+'"><label>Prize value (£)</label><input id="proposalPrizeValue" type="number" min="1" step="1" value="'+Math.floor(Number(comp.prize_value||0))+'"><label>Ticket price (£)</label><input id="proposalTicketPrice" type="number" min="0.01" step="0.01" value="'+Number(comp.ticket_price||0)+'"><label>Maximum tickets</label><input id="proposalTicketLimit" type="number" min="1" step="1" value="'+Number(comp.ticket_limit||0)+'"><label>Description</label><textarea id="proposalDescription" rows="3">'+safe(comp.description||"")+'</textarea><label>Proposed closing date (optional)</label><input id="proposalClosingDate" type="date" value="'+safe(comp.closing_date||"")+'"><label>Competition rules / notes</label><textarea id="proposalRules" rows="3">'+safe(comp.rules||"")+'</textarea><div class="proposal-photo"><label>Your competition photo</label><div class="fine">Create artwork with ChatGPT or upload a photo from your phone. The photo is saved to this fictional proposal and is not published until you approve.</div><label class="fine" for="proposalArtPrompt">Image description</label><textarea id="proposalArtPrompt" rows="2" style="width:100%;margin:6px 0;padding:10px;border-radius:9px" placeholder="Describe the pet, prize and style you want…">Create premium, photorealistic pet prize competition artwork for '+safe(comp.title)+'. No text, logos or watermarks.</textarea><button type="button" class="btn" id="createProposalArt">✦ Create with ChatGPT</button><label class="btn" style="display:inline-block;margin:8px 0">＋ Upload from phone<input id="proposalPhoto" type="file" accept="image/jpeg,image/png,image/webp" style="display:none"></label><div class="fine">Choose a JPG, PNG or WebP image under 8 MB.</div><img id="proposalPhotoPreview" alt="Competition photo preview" style="display:'+(comp.image_url?'block':'none')+';width:100%;max-height:180px;object-fit:cover;border-radius:10px;margin-top:8px" src="'+(comp.image_url||"")+'"><div id="proposalPhotoStatus" class="fine">'+(comp.image_url?'Photo attached':'Photo required before approval')+'</div></div></div><div class="modal-section"><h3>COMP PREVIEW · INSTANT-WIN REGISTER</h3><p>These winning ticket numbers were randomly allocated from this competition&#39;s own ticket pool before publication. You can change the animal emoji on each available prize tile; the ticket number and prize value stay locked.</p><div class="event" style="margin:10px 0;padding:12px"><b>GROWING COMPETITION · SUGGESTED PRIZE BUDGET</b><div class="form-grid"><label>Prize budget (% of maximum ticket turnover)<input id="proposalPrizeBudgetPercent" type="number" min="1" max="80" step="1" value="30"></label><label>Suggested total prize pot (£)<input id="proposalSuggestedPrizePot" type="text" readonly value="£0.00"></label></div><p class="fine">The suggested prize pot grows automatically as you increase ticket quantity or ticket price. This is a planning guide, not a guaranteed profit figure. You remain in control of the final prizes.</p><button type="button" class="btn" id="applySuggestedPrizePot">Apply suggested prize package</button></div><div class="form-grid" style="margin:10px 0"><label>Main prize value (£)<input id="proposalPrizeValueMirror" type="number" min="1" step="1" value="'+Number(comp.prize_value||0)+'" disabled></label><label>Instant-win prize total (£)<input id="proposalInstantTotal" type="text" readonly value="'+money(instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label><label>Total prize commitment (£)<input id="proposalTotalPrize" type="text" readonly value="'+money(Number(comp.prize_value||0)+instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label></div><div id="proposalPrizeEditor" class="list">'+instantWins.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.prize_label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.prize_value||0)+'"></label><div class="fine">Current random ticket #'+String(w.ticket_number).padStart(String(comp.ticket_limit||0).length,"0")+' · icon '+safe(w.emoji||"🐾")+'</div><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("")+'</div><button type="button" class="btn" id="addInstantPrize">＋ Add another prize</button><p class="fine">Change prize descriptions and values, add or remove winners, and the total prize commitment and forecasts will update. Saving changes regenerates the random winning ticket numbers before publication. Gold = available; won tickets turn grey after a simulated win.</p></div><div class="modal-section"><h3>FINANCIAL CHECK · 50% / 70% / 100% SELL-THROUGH</h3><p><b>Viability at 70% (80% target profit margin):</b> '+safe(plan.viability||"Not checked")+'</p><p><b>Maximum ticket turnover:</b> '+money(gross)+'</p><p><b>Main prize cost:</b> '+money(comp.prize_value)+'</p><p><b>Instant-win prize commitment:</b> '+money(plan.instantPrizeCost||0)+'</p><p><b>Break-even estimate:</b> '+num(plan.breakEvenTickets)+' tickets</p>'+(plan.forecasts||[]).map(f=>'<p><b>'+Math.round(Number(f.sellThrough)*100)+'% sold:</b> '+money(f.revenue)+' revenue · '+money(f.profit)+' estimated profit</p>').join("")+'<p class="fine">Planning assumptions include 1.5% + £0.20/order payment fees, £84 marketing, £84 operating costs and 5% of positive surplus to Paw Fund. This is a fictional model, not actual supplier quotes, confirmed VAT treatment, legal approval or guaranteed profit.</p></div>';
  const financeInputs='<div class="modal-section"><h3>EDITABLE BUSINESS COST ASSUMPTIONS</h3><div class="form-grid"><label>Marketing (£)<input id="proposalMarketing" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.marketing??84)+'"></label><label>Operating costs (£)<input id="proposalOperating" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.operating??84)+'"></label><label>Payment fee (%)<input id="proposalFeePercent" type="number" min="0" max="100" step=".01" value="'+Number(plan.assumptions?.paymentFeePercent??1.5)+'"></label><label>Fee per order (£)<input id="proposalOrderFee" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.perOrderFee??.20)+'"></label><label>Average tickets per order<input id="proposalTicketsOrder" type="number" min="1" step="1" value="'+Number(plan.assumptions?.averageTicketsPerOrder??2)+'"></label><label>Paw Fund (%)<input id="proposalPawPercent" type="number" min="0" max="100" step=".1" value="'+Number(plan.assumptions?.pawFundPercent??5)+'"></label></div><div id="proposalLiveForecast" class="fine" style="margin-top:10px"></div></div>';
  $("approvalModalBody").insertAdjacentHTML("beforeend",financeInputs);
  const readProposalPrizes=()=>Array.from($("proposalPrizeEditor")?.querySelectorAll(".proposal-prize-row")||[]).map(row=>({label:row.querySelector("[data-prize-label]")?.value.trim()||"",value:roundPrizeDown(row.querySelector("[data-prize-value]")?.value||0),emoji:"🐾"}));
  const renderProposalPrizeEditor=(items)=>{$("proposalPrizeEditor").innerHTML=items.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.value||0)+'"></label><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("");};
  const suggestedPrizePot=()=>roundPrizeDown(Math.max(0,Number($("proposalTicketLimit").value)||0)*Math.max(0,Number($("proposalTicketPrice").value)||0)*Math.min(80,Math.max(1,Number($("proposalPrizeBudgetPercent").value)||30))/100);
  const updateProposalPrizeTotals=()=>{const rows=readProposalPrizes(),extra=rows.reduce((n,w)=>n+(Number.isFinite(w.value)?roundPrizeDown(w.value):0),0),main=roundPrizeDown($("proposalPrizeValue").value);$("proposalInstantTotal").value=money(extra);$("proposalTotalPrize").value=money(main+extra);$("proposalSuggestedPrizePot").value=money(suggestedPrizePot());};
  $("applySuggestedPrizePot").onclick=()=>{const pot=suggestedPrizePot(),main=roundPrizeDown(pot*.6),instant=Math.max(0,pot-main),q=Math.max(1,Math.floor(Number($("proposalTicketLimit").value)||1)),count=Math.max(1,Math.min(100,Math.ceil(q/500),instant||1)),each=roundPrizeDown(instant/count);$("proposalPrizeValue").value=main.toFixed(2);$("proposalPrizeValueMirror").value=main.toFixed(2);const rows=Array.from({length:count},(_,i)=>({label:"Instant-win cash prize "+(i+1),value:each,emoji:"🐾"}));renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("addInstantPrize").onclick=()=>{const rows=readProposalPrizes();rows.push({label:"New instant-win prize",value:10});renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("proposalPrizeEditor").addEventListener("click",event=>{const button=event.target.closest("[data-remove-prize]");if(!button)return;const rows=readProposalPrizes();rows.splice(Number(button.dataset.removePrize),1);renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();});
  $("proposalPrizeEditor").addEventListener("input",()=>{updateProposalPrizeTotals();updateProposalForecast();});
  const updateProposalForecast=()=>{
    const q=Math.max(0,Math.floor(Number($("proposalTicketLimit").value)||0)),p=Math.max(0,Number($("proposalTicketPrice").value)||0),main=roundPrizeDown($("proposalPrizeValue").value),extra=readProposalPrizes().reduce((n,w)=>n+roundPrizeDown(w.value),0);
    const marketing=Number($("proposalMarketing").value)||0,operating=Number($("proposalOperating").value)||0,fee=Number($("proposalFeePercent").value)||0,orderFee=Number($("proposalOrderFee").value)||0,avg=Math.max(1,Number($("proposalTicketsOrder").value)||1),pawRate=Number($("proposalPawPercent").value)||0;
    const prize=main+extra,gross=q*p;let html='<b>Live recalculation · maximum turnover '+money(gross)+'</b>';
    for(const ratio of [.5,.7,1]){const tickets=Math.floor(q*ratio),revenue=tickets*p,fees=revenue*fee/100+Math.max(1,Math.ceil(tickets/avg))*orderFee,before=revenue-prize-fees-marketing-operating,paw=Math.max(0,before)*pawRate/100,profit=before-paw;html+='<p>'+Math.round(ratio*100)+'% sold ('+tickets.toLocaleString('en-GB')+'): '+money(revenue)+' revenue · '+money(profit)+' estimated profit · '+money(paw)+' Paw Fund</p>';}
    $("proposalLiveForecast").innerHTML=html;
  };
  ["proposalPrizeValue","proposalTicketPrice","proposalTicketLimit","proposalPrizeBudgetPercent","proposalMarketing","proposalOperating","proposalFeePercent","proposalOrderFee","proposalTicketsOrder","proposalPawPercent"].forEach(id=>$(id).addEventListener("input",updateProposalForecast));
  $("proposalPrizeValue").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketPrice").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketLimit").addEventListener("input",updateProposalPrizeTotals);
  $("proposalPrizeBudgetPercent").addEventListener("input",updateProposalPrizeTotals);
  updateProposalPrizeTotals();
  updateProposalForecast();
  $("approvalModalActions").innerHTML='<button class="btn" type="button" id="saveProposal">Save edits &amp; photo</button><button class="btn primary" type="button" id="approveProposal" disabled>Approve and publish to demo shop</button><button class="btn" type="button" id="rejectProposal">Reject proposal</button>';
  let imageData=comp.image_url||"";
  let photoSaved=!!comp.image_url;
  $("createProposalArt").onclick=async()=>{const prompt=$("proposalArtPrompt").value.trim();try{window.open("https://chatgpt.com/","_blank");await navigator.clipboard.writeText(prompt);$("proposalPhotoStatus").textContent="Prompt copied. In ChatGPT, create the image, save it to your phone, then return here and tap Upload from phone.";}catch(e){$("proposalPhotoStatus").textContent="ChatGPT opened. Copy the image description above, create the image, save it to your phone, then upload it here.";}};
  const fileInput=$("proposalPhoto");
  fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){$("proposalPhotoStatus").textContent="Choose a JPG, PNG or WebP photo under 8 MB.";fileInput.value="";return;}try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});const img=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=reject;x.src=data});const canvas=document.createElement("canvas");const scale=Math.min(1,1200/img.width,900/img.height);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);imageData=canvas.toDataURL("image/jpeg",.78);$("proposalPhotoPreview").src=imageData;$("proposalPhotoPreview").style.display="block";photoSaved=false;$("proposalPhotoStatus").textContent="Photo ready — tap Save edits & photo."; $("approveProposal").disabled=true;}catch(e){$("proposalPhotoStatus").textContent="Could not read that photo. Please try another."}};
  $("approvalModalBody").querySelectorAll("[data-save-win-emoji]").forEach(button=>button.onclick=async()=>{const ticket=Number(button.dataset.saveWinEmoji),field=$("approvalModalBody").querySelector('[data-win-emoji="'+ticket+'"]');try{await api("/api/admin/demo/control",{action:"instant_win_emoji",value:{competition_key:comp.competition_key,ticket_number:ticket,emoji:field.value}});await refresh();alert("Animal icon saved. The winning ticket number and prize value have not changed.");}catch(e){alert(e.message)}});
  $("saveProposal").onclick=async()=>{try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await refresh();photoSaved=!!imageData;$("proposalPhotoStatus").textContent="Photo saved. Still waiting for your explicit approval.";$("approveProposal").disabled=!photoSaved;}catch(e){alert(e.message)}};
  $("approveProposal").disabled=!photoSaved;
  $("approveProposal").onclick=async()=>{if(!imageData||!photoSaved){alert("Add your competition photo and tap Save edits & photo before approving.");return;}try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await api("/api/admin/demo/control",{action:"approval",value:{id:activeApprovalId,decision:"approved"}});activeApprovalId=null;closeModal("approvalModal");await refresh();}catch(e){alert(e.message)}};
  $("rejectProposal").onclick=()=>decidePopupApproval("rejected");
  $("approvalModal").classList.add("open");return;
 }
 $("approvalModalTitle").textContent=a.title;
 $("approvalModalBody").innerHTML='<div class="modal-section"><h3>WHY THE ROBOTS NEED YOU</h3><p>'+safe(a.details)+'</p></div>';
 $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="popupApprove">Approve demo only</button><button class="btn" type="button" id="popupReject">Reject</button>';
 $("popupApprove").onclick=()=>decidePopupApproval("approved");$("popupReject").onclick=()=>decidePopupApproval("rejected");$("approvalModal").classList.add("open");
}
async function decidePopupApproval(decision){if(!activeApprovalId)return;const id=activeApprovalId;activeApprovalId=null;closeModal("approvalModal");await control("approval",{id,decision});}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refresh(){try{render(await api("/api/admin/demo/state"));}catch(e){$("runStatus").textContent="● CONNECTION ISSUE";$("feed").textContent=e.message;}}
$("simulationToggle").addEventListener("click",async()=>{const running=currentDemoData?.state?.status==="running";const button=$("simulationToggle");button.disabled=true;try{await control(running?"pause":"resume");}finally{button.disabled=false;}});
async function control(action,value){const button=action==="paw_contribution"?$("addPaw"):null;if(button)button.disabled=true;const requestId=["paw_contribution","withdrawal_request"].includes(action)?(action==="paw_contribution"?"paw-":"withdrawal-")+Date.now()+"-"+Math.random().toString(36).slice(2):undefined;try{await api("/api/admin/demo/control",{action,value,requestId});await refresh();}catch(e){alert(e.message);}finally{if(button)button.disabled=false;}}
$("createTestWithdrawal").onclick=()=>{if(!confirm("Create a fictional £1,250 winner withdrawal request? This is a training scenario only."))return;control("withdrawal_request",{test:true});};
$("toggleCompetitionCreation").onclick=()=>control("competition_creation",!currentDemoData?.state?.competitionCreationPaused);$("createExtraCompetition").onclick=()=>control("create_extra_competition");
$("addPaw").onclick=()=>{const amount=Number($("pawAmount").value);if(!Number.isFinite(amount)||amount<=0){alert("Enter an amount greater than £0.");return;}control("paw_contribution",amount).then(()=>{$("pawAmount").value="";});};
$("pause").onclick=()=>control("pause");$("resume").onclick=()=>control("resume");$("advance").onclick=()=>control("advance");$("scenario").onchange=async e=>{await control("scenario",e.target.value);await control("advance");};$("speed").onchange=async e=>{await control("speed",Number(e.target.value));await control("advance");};$("reset").onclick=async()=>{if(!confirm("Reset the entire fictional demo business and its history? This cannot be undone."))return;const button=$("reset");button.disabled=true;button.textContent="Resetting…";$("runStatus").textContent="● RESETTING DEMO";try{const result=await api("/api/admin/demo/control",{action:"reset"});render(result);$("runStatus").textContent="● RESET COMPLETE";button.textContent="Reset complete";alert("Demo reset successfully. Visitors, sales, members, competitions and demo finance are back to zero. Press Start demo and your first pre-made competition will be prepared for your approval.");}catch(error){$("runStatus").textContent="● RESET FAILED";button.textContent="Try reset again";alert("The demo was NOT reset. "+(error?.message||"Please check your admin session and try again."));}finally{button.disabled=false;}};
document.addEventListener("click",event=>{const button=event.target.closest(".app-tabs button[data-app-view]");if(!button)return;event.preventDefault();event.stopPropagation();const view=button.dataset.appView;if(!["home","team","competitions","performance","alerts","more"].includes(view))return;document.body.dataset.appView=view;document.querySelectorAll(".app-tabs button[data-app-view]").forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-current",active?"page":"false");});const wrap=document.querySelector(".wrap");if(wrap)wrap.scrollTo({top:0,behavior:"auto"});});refresh();
</script></body></html>`;
}

  const revenue=Math.max(0,Number(competitionRevenue)||0);
  const totalRevenue=Math.max(0,Number(totalBusinessRevenue)||0);
  const totalOperating=Math.max(0,Number(totalBusinessOperatingCost)||0);
  if(totalRevenue<=0||revenue<=0||totalOperating<=0)return 0;
  return Number((totalOperating*revenue/totalRevenue).toFixed(2));
}
const ROBOT_AVATARS={"director":'/assets/robot-avatars/IMG_4724.webp',"competition":'/assets/robot-avatars/IMG_4725.webp',"finance":'/assets/robot-avatars/IMG_4726.webp',"marketing":'/assets/robot-avatars/IMG_4727.webp',"social":'/assets/robot-avatars/IMG_4728.webp',"support":'/assets/robot-avatars/IMG_4729.webp',"website":'/assets/robot-avatars/IMG_4730.webp',"security":'/assets/robot-avatars/IMG_4731.webp',"growth":'/assets/robot-avatars/IMG_4732.webp',"compliance":'/assets/robot-avatars/IMG_4733.webp',"pawfund":'/assets/robot-avatars/IMG_4734.webp',"retention":'/assets/robot-avatars/IMG_4735.webp',"prize_sourcing":'/assets/robot-avatars/IMG_4736.webp',"competition_quality":'/assets/robot-avatars/IMG_4737.webp',"ticket_engine":'/assets/robot-avatars/IMG_4738.webp',"instant_wins":'/assets/robot-avatars/IMG_4739.webp',"draw_integrity":'/assets/robot-avatars/IMG_4740.webp',"member_onboarding":'/assets/robot-avatars/IMG_4741.webp',"pet_profiles":'/assets/robot-avatars/IMG_4742.webp',"community":'/assets/robot-avatars/IMG_4743.webp',"seo_content":'/assets/robot-avatars/IMG_4744.webp',"email_content":'/assets/robot-avatars/IMG_4745.webp',"analytics":'/assets/robot-avatars/IMG_4746.webp',"partnerships":'/assets/robot-avatars/IMG_4747.webp',"prize_fulfilment":'/assets/robot-avatars/IMG_4748.webp',"payment_reconciliation":'/assets/robot-avatars/IMG_4749.webp',"refunds_disputes":'/assets/robot-avatars/IMG_4750.webp',"privacy":'/assets/robot-avatars/IMG_4751.webp',"accessibility":'/assets/robot-avatars/IMG_4752.webp',"reporting":'/assets/robot-avatars/IMG_4753.webp'};
const robotAvatar=id=>ROBOT_AVATARS[id]||'';
const nowIso = () => new Date().toISOString();
const money = n => Math.round(Number(n)||0);
const roundPrizeDown = value => { const n=Math.max(0,Number(value)||0); const step=n>=10000?1000:n>=1000?500:n>=100?50:5; return Math.floor(n/step)*step; };
// Share demo schema setup across requests handled by the same Worker isolate.
// The previous implementation reissued every CREATE/ALTER/INDEX statement whenever
// getState() ran, including every simulator tick and Robot HQ refresh.
const demoSchemaPromises = new WeakMap();

function schema(db) {
  const ready = demoSchemaPromises.get(db);
  if (ready) return ready;
  const pending = initializeDemoSchema(db).catch(error => {
    demoSchemaPromises.delete(db);
    throw error;
  });
  demoSchemaPromises.set(db, pending);
  return pending;
}

async function initializeDemoSchema(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_state (id INTEGER PRIMARY KEY CHECK(id=1), state_json TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT NOT NULL UNIQUE, event_type TEXT NOT NULL, actor TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, task_key TEXT NOT NULL UNIQUE, robot TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal', details TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, approval_key TEXT NOT NULL UNIQUE, category TEXT NOT NULL, title TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, decided_at TEXT)`).run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_competitions (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, prize TEXT NOT NULL, prize_value REAL NOT NULL, ticket_price REAL NOT NULL, ticket_limit INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', closing_date TEXT NOT NULL DEFAULT '', rules TEXT NOT NULL DEFAULT '')").run();
  for(const [col,def] of [["published_at","TEXT"],["financial_json","TEXT NOT NULL DEFAULT '{}'"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_instant_wins (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, prize_label TEXT NOT NULL, prize_value REAL NOT NULL DEFAULT 0, emoji TEXT NOT NULL DEFAULT '🐾', status TEXT NOT NULL DEFAULT 'available', winner_name TEXT, winner_email TEXT, won_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', won_sim_hours REAL NOT NULL DEFAULT 0, UNIQUE(competition_key,ticket_number))").run();
  for(const [col,def] of [["fulfilment_status","TEXT NOT NULL DEFAULT 'winner_selected'"],["won_sim_hours","REAL NOT NULL DEFAULT 0"]]){try{await db.prepare("ALTER TABLE pp_demo_instant_wins ADD COLUMN "+col+" "+def).run();}catch{}}
  for(const [col,def] of [["description","TEXT NOT NULL DEFAULT ''"],["image_url","TEXT NOT NULL DEFAULT ''"],["closing_date","TEXT NOT NULL DEFAULT ''"],["rules","TEXT NOT NULL DEFAULT ''"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_customers (customer_key TEXT PRIMARY KEY, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, order_count INTEGER NOT NULL DEFAULT 0, ticket_count INTEGER NOT NULL DEFAULT 0, total_spend REAL NOT NULL DEFAULT 0)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_orders (order_key TEXT PRIMARY KEY, customer_key TEXT NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, competition_key TEXT NOT NULL, ticket_quantity INTEGER NOT NULL, amount REAL NOT NULL, status TEXT NOT NULL DEFAULT 'paid_demo', created_at TEXT NOT NULL)").run();
  try { await db.prepare("ALTER TABLE pp_demo_entries ADD COLUMN order_key TEXT NOT NULL DEFAULT ''").run(); } catch {}
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS pp_demo_ticket_unique ON pp_demo_entries(competition_key,ticket_number)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_entries_order_idx ON pp_demo_entries(order_key)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_winners (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize TEXT NOT NULL, status TEXT NOT NULL, drawn_at TEXT NOT NULL, notified_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', drawn_sim_hours REAL NOT NULL DEFAULT 0)").run();
  try { await db.prepare("ALTER TABLE pp_demo_winners ADD COLUMN drawn_sim_hours REAL NOT NULL DEFAULT 0").run(); } catch {}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, name TEXT NOT NULL, daily_budget REAL NOT NULL, status TEXT NOT NULL, spend_day INTEGER NOT NULL DEFAULT 0, spent_today REAL NOT NULL DEFAULT 0, spent_total REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, post_key TEXT NOT NULL UNIQUE, campaign_key TEXT NOT NULL, platform TEXT NOT NULL, caption TEXT NOT NULL, creative_brief TEXT NOT NULL, status TEXT NOT NULL, reach INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_robot_controls (robot_id TEXT PRIMARY KEY, is_paused INTEGER NOT NULL DEFAULT 0, paused_until TEXT, note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, request_key TEXT NOT NULL UNIQUE, winner_id INTEGER, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize_label TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>0), status TEXT NOT NULL CHECK(status IN ('auto_queue','manual_review','approved','paid','rejected')), source TEXT NOT NULL DEFAULT 'winner', requested_at TEXT NOT NULL, reviewed_at TEXT, paid_at TEXT, admin_notes TEXT NOT NULL DEFAULT '')").run();
  // Create indexes only after every table exists; this also supports clean first-time installs.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_comp_idx ON pp_demo_instant_wins(competition_key,status,prize_value DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_competitions_status_id_idx ON pp_demo_competitions(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_status_id_idx ON pp_demo_campaigns(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_competition_idx ON pp_demo_campaigns(competition_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_posts_campaign_status_id_idx ON pp_demo_posts(campaign_key,status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_competition_idx ON pp_demo_orders(competition_key)").run();
  // The simulator's recent-orders panel sorts by creation time; this lets D1 stop after the newest 30.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_created_idx ON pp_demo_orders(created_at DESC,order_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_robot_status_idx ON pp_demo_tasks(robot,status)").run();
  // The hourly workflow filters outstanding tasks and undelivered prizes by status.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_status_robot_idx ON pp_demo_tasks(status,robot)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_winners_fulfilment_idx ON pp_demo_winners(fulfilment_status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_fulfilment_idx ON pp_demo_instant_wins(status,fulfilment_status,id)").run();
}
async function event(db,key,type,actor,target,message,payload={}) {
  await db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) VALUES(?,?,?,?,?,?,?)")
    .bind(key,type,actor,target,message,JSON.stringify(payload),nowIso()).run();
}

const COMPETITION_IDEAS=[
  {title:"The Cosy Companion Bundle",prize:"Luxury pet hamper",value:250,ticketPrice:1.99,ticketLimit:500},
  {title:"Paws & Play Garden Pack",prize:"Pet-friendly garden play bundle",value:400,ticketPrice:2.49,ticketLimit:600},
  {title:"The Pampered Paws Treat",prize:"Pet grooming and care package",value:300,ticketPrice:1.99,ticketLimit:500},
  {title:"Adventure Buddy Bundle",prize:"Outdoor pet adventure bundle",value:350,ticketPrice:2.49,ticketLimit:600},
  {title:"The Big Paws Cash Prize",prize:"£500 cash prize",value:500,ticketPrice:2.99,ticketLimit:1000}
];
async function createCompetitionDraft(db,state,cycleKey,options={}){
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const competitionKey=options.competitionKey||"demo-competition-cycle-"+cycle;
  const existing=options.existingCompetitionKeys
    ? (options.existingCompetitionKeys.has(competitionKey) ? {id:true} : null)
    : await db.prepare("SELECT id FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(existing)return null;
  const ideaIndex=Number.isInteger(options.ideaIndex)?options.ideaIndex%COMPETITION_IDEAS.length:(state.day-1)%COMPETITION_IDEAS.length;
  const idea=COMPETITION_IDEAS[ideaIndex];
  const createdAt=nowIso();
  const ticketPrice=Number(idea.ticketPrice),ticketLimit=Number(idea.ticketLimit),grossPotential=Number((ticketPrice*ticketLimit).toFixed(2));
  const prizeSets=[
    [...Array.from({length:10},()=>({label:"Pet Treat Voucher",value:5,emoji:"🐶"})),...Array.from({length:5},()=>({label:"Pet Shop Voucher",value:10,emoji:"🐱"}))],
    [...Array.from({length:5},()=>({label:"Treat Bundle",value:5,emoji:"🐰"})),...Array.from({length:5},()=>({label:"Grooming Voucher",value:10,emoji:"🐩"})),...Array.from({length:2},()=>({label:"Pet Store Bundle",value:25,emoji:"🐾"}))],
    Array.from({length:15},(_,i)=>({label:i<5?"Grooming Treat":i<10?"Pet Toy Treat":"Healthy Snack Pack",value:5,emoji:["🐹","🐶","🐱"][i%3]})),
    [...Array.from({length:5},()=>({label:"Adventure Pet Voucher",value:10,emoji:"🐕"})),...Array.from({length:2},()=>({label:"Adventure Accessories Pack",value:25,emoji:"🦮"}))],
    [...Array.from({length:10},()=>({label:"Paws Cash Bonus",value:5,emoji:"🐾"})),...Array.from({length:5},()=>({label:"Big Paws Cash Bonus",value:10,emoji:"🐶"}))]
  ];
  const instantPrizes=prizeSets[ideaIndex];
  const instantPrizeCost=instantPrizes.reduce((sum,p)=>sum+p.value,0);
  const totalPrizeCost=Number((Number(idea.value)+instantPrizeCost).toFixed(2));
  const expected=[];
  for(const sellThrough of [0.5,0.7,1]){
    const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
    const estimatedOrders=Math.max(1,Math.ceil(tickets/2));
    const fees=Number((revenue*.015+estimatedOrders*.20).toFixed(2));
    const marketing=84,operating=84;
    const beforePaw=Number((revenue-totalPrizeCost-fees-marketing-operating).toFixed(2));
    const paw=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    const profit=Number((beforePaw-paw).toFixed(2));
    expected.push({sellThrough,tickets,revenue,fees,marketing,operating,totalPrizeCost,pawFund:paw,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0});
  }
  const target=expected[1],targetProfitMarginPercent=80;
  const viability=target.profit<=0?"RED":target.margin>=targetProfitMarginPercent?"GREEN":"AMBER";
  const financial={maximumGross:grossPotential,mainPrizeCost:Number(idea.value),instantPrizeCost,totalPrizeCost,targetProfitMarginPercent,assumptions:{paymentFeePercent:1.5,perOrderFee:0.20,averageTicketsPerOrder:2,marketing:84,operating:84,pawFundPercent:5},forecasts:expected,breakEvenTickets:Math.min(ticketLimit,Math.ceil((totalPrizeCost+84+84)/(ticketPrice*(1-.015)-.10))),viability,checkedAt:createdAt};
  const status=viability==="RED"?"rejected_financial":"awaiting_owner_review";
  await db.prepare("INSERT OR IGNORE INTO pp_demo_competitions(competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json) VALUES(?,?,?,?,?,?,?,?,?)").bind(competitionKey,idea.title,idea.prize,idea.value,ticketPrice,ticketLimit,status,createdAt,JSON.stringify(financial)).run();
  const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
  for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
  const statements=instantPrizes.map((prize,i)=>db.prepare("INSERT OR IGNORE INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(competitionKey,pool[i],prize.label,prize.value,prize.emoji));
  if(statements.length)await db.batch(statements);
  const financialPlan="COMPETITION FINANCIAL CHECK · "+viability+" at the 70% planning case against the 80% target profit margin. Main prize £"+Number(idea.value).toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Maximum gross turnover £"+grossPotential.toFixed(2)+". Forecasts: 50% sold £"+expected[0].revenue.toFixed(2)+" revenue / £"+expected[0].profit.toFixed(2)+" estimated profit; 70% sold £"+expected[1].revenue.toFixed(2)+" revenue / £"+expected[1].profit.toFixed(2)+" estimated profit; sell-out £"+expected[2].revenue.toFixed(2)+" revenue / £"+expected[2].profit.toFixed(2)+" estimated profit. Estimated break-even: "+financial.breakEvenTickets+" tickets. Assumptions: 1.5% plus £0.20 per order, 7-day marketing £84, operating cost £84, Paw Fund 5% of positive surplus. These are fictional planning assumptions, not actual quotes, guaranteed results, VAT advice or legal approval.";
  if(viability==="RED"){
    await event(db,cycleKey+":competition-rejected-finance","competition_rejected_finance","Finance & Reconciliation","Competition Operations","A fictional competition failed the 70% sell-through viability check and was automatically rejected before owner approval.",{competitionKey,financial,demoOnly:true});
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-red","finance","Reject financially unviable competition","completed","urgent",financialPlan,createdAt,createdAt).run();
    return competitionKey;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition:"+competitionKey,"competition_proposal","Approve demo competition: "+idea.title,financialPlan+" Instant-win numbers are generated and stored before approval. Proposal remains unpublished until you approve it. DEMO ONLY.","pending",createdAt).run();
  await event(db,cycleKey+":competition-created","approval_requested","Competition Operations","Owner","A financially checked fictional competition proposal is ready for your review. It will not publish until you approve it.",{competitionKey,viability,financial,demoOnly:true,approvalRequired:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-proposal","competition","Prepare and financially check competition proposal","working",viability==="AMBER"?"high":"normal",idea.title+" · Main prize £"+idea.value+" · Instant wins £"+instantPrizeCost+" · Ticket £"+ticketPrice.toFixed(2)+" · Cap "+ticketLimit+" · Viability "+viability+". Routed to owner approval; no public competition is created.",createdAt,createdAt).run();
  return competitionKey;
}
async function createSocialPack(db,competitionKey,createdAt){
  const competition=await db.prepare("SELECT * FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(!competition)throw new Error("The demo competition could not be found.");
  const campaignKey="demo-campaign-"+competitionKey;
  const existing=await db.prepare("SELECT id,status FROM pp_demo_campaigns WHERE campaign_key=?").bind(campaignKey).first();
  if(existing && existing.status!=="compliance_blocked")return;
  if(existing){
    await db.prepare("UPDATE pp_demo_campaigns SET status=? WHERE campaign_key=?").bind("awaiting_content_approval",campaignKey).run();
    await db.prepare("UPDATE pp_demo_tasks SET status=?,details=?,updated_at=? WHERE task_key=?").bind("completed","Previous false-positive compliance block cleared after correcting demo-label matching. Content is being rechecked; owner approval is still required.",createdAt, "compliance-block:"+campaignKey).run();
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_campaigns(campaign_key,competition_key,name,daily_budget,status,created_at) VALUES(?,?,?,?,?,?)").bind(campaignKey,competitionKey,"Launch awareness · "+competition.title,12,"awaiting_content_approval",createdAt).run();
  const posts=[
    ["Facebook","🐾 Meet our latest fictional prize idea: "+competition.title+"! The demo prize is "+competition.prize+". Explore the mock competition in our private practice shop. DEMO ONLY — no real entries or prizes.","Friendly community update with the prize details and a clear demo-only label."],
    ["Instagram","A little something for your furry best friend 🐾 "+competition.title+" features a fictional "+competition.prize+". Tap through our private demo shop to see how the competition journey could look. DEMO ONLY.","Square feed creative: pet-focused hero image, prize title, concise caption and visible demo label."],
    ["TikTok","POV: your pet spots the "+competition.title+" 🐶🐱 A fictional "+competition.prize+" is being tested in our private demo shop. No real competition is live. #PawsAndPrizes #PetCommunity #DemoOnly","Short vertical video storyboard showing prize reveal, pet reactions and an on-screen DEMO ONLY notice."],
    ["YouTube","DEMO ONLY · Paws & Prizes Preview: "+competition.title+" | A look at the fictional "+competition.prize+". This is a private simulation only; no real entries or prizes are available.","Short-form video title, description and thumbnail brief. Keep the fictional status explicit."]
  ];
  const flagged=posts.filter(([,caption])=>!/demo[\s_-]*only/i.test(caption)||/guaranteed win|guaranteed prize|risk[- ]free|100% chance|buy now or lose/i.test(caption));
  await event(db,"social-compliance:"+campaignKey,"robot_review","Safety & Compliance","Social Media Studio","First-pass demo content check: "+(flagged.length?flagged.map(p=>p[0]).join(", ")+" need revision.":"all four posts contain a clear demo label and no configured high-risk promotional claims."),{campaignKey,flagged:flagged.map(p=>p[0]),demoOnly:true});
  if(flagged.length){
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-block:"+campaignKey,"compliance","Revise flagged social content","blocked","high","Posts requiring revision: "+flagged.map(p=>p[0]).join(", ")+". No owner approval or mock publishing is available until revised.",createdAt,createdAt).run();
    await db.prepare("UPDATE pp_demo_campaigns SET status='compliance_blocked' WHERE campaign_key=?").bind(campaignKey).run();
    return;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("marketing-task:"+campaignKey,"marketing","Prepare campaign brief and demo ad budget","completed","normal","Campaign facts checked against the approved fictional competition. Daily demo budget: £12; no real spend is possible.",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-task:"+campaignKey,"compliance","Complete first-pass social content review","completed","high","Four posts checked for clear demo labelling and configured high-risk claims. This is an automated demo check, not legal or platform approval.",createdAt,createdAt).run();
  for(const [platform,caption,brief] of posts) await db.prepare("INSERT OR IGNORE INTO pp_demo_posts(post_key,campaign_key,platform,caption,creative_brief,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(campaignKey+":"+platform.toLowerCase(),campaignKey,platform,caption,brief,"awaiting_owner_approval",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("social:"+campaignKey,"social_content_pack","Review social campaign: "+competition.title,"Marketing handed the approved demo competition facts to Social Media Studio. Four platform-specific posts are drafted and waiting for your approval. The proposed £12/day budget is fictional; nothing will be published or spent.","pending",createdAt).run();
  await db.prepare("UPDATE pp_demo_campaigns SET status='awaiting_content_approval' WHERE campaign_key=?").bind(campaignKey).run();
  await event(db,"social-pack:"+campaignKey,"approval_requested","Social Media Studio","Owner","Four platform-specific social drafts are ready for your approval. Nothing has been published or spent.",{campaignKey,competitionKey,platforms:posts.map(p=>p[0]),demoOnly:true,approvalRequired:true});
  await event(db,"social-drafts:"+campaignKey,"robot_handoff","Social Media Studio","Safety & Compliance","Four platform-specific draft posts have passed the first-pass demo claims and labelling check and are ready for owner review.",{campaignKey,demoOnly:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("social-task:"+campaignKey,"social","Create four platform-specific competition posts","working","high","Facebook, Instagram, TikTok and YouTube drafts created. Awaiting owner approval; mock feed only.",createdAt,createdAt).run();
}
async function ensureNextCompetitionDraft(db,state,manual=false){
  if(!manual && state.competitionCreationPaused) return null;
  // Keep the proposal-to-publication journey strictly one competition at a
  // time. Existing published competitions may continue selling while the
  // next proposal is prepared, reviewed and given its final artwork approval.
  // Manual "extra draft" requests obey the same queue rule as robot automation.
  const inFlight=await db.prepare(
    "SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1"
  ).first();
  if(inFlight) {
    // Recover a partially-created proposal. Competition rows and instant-win
    // tickets are written before the approval row; if D1 interrupted that
    // sequence, the existing in-flight competition must not block its own
    // approval forever.
    const proposal=await db.prepare("SELECT competition_key,title,financial_json,status FROM pp_demo_competitions WHERE id=?").bind(inFlight.id).first();
    if(proposal) {
      const approvalKey="competition:"+proposal.competition_key;
      const existingApproval=await db.prepare("SELECT id FROM pp_demo_approvals WHERE approval_key=?").bind(approvalKey).first();
      if(!existingApproval) {
        let financial={};
        try { financial=JSON.parse(proposal.financial_json||"{}"); } catch {}
        const details="RECOVERED COMPETITION PROPOSAL · "+String(financial.viability||"Not checked")+
          " at the 70% planning case against the 80% target profit margin. Main prize "+
          Number(financial.mainPrizeCost||0).toFixed(2)+"; instant-win prizes "+
          Number(financial.instantPrizeCost||0).toFixed(2)+"; total prize commitment "+
          Number(financial.totalPrizeCost||0).toFixed(2)+". Maximum gross turnover "+
          Number(financial.maximumGross||0).toFixed(2)+". The competition and its pre-allocated instant-win tickets already exist. "+
          "This recovery creates the missing owner approval request only; it does not publish or approve the competition. DEMO ONLY.";
        await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)")
          .bind(approvalKey,"competition_proposal","Approve demo competition: "+proposal.title,details,"pending",nowIso()).run();
        await event(db,"approval-recovered:"+proposal.competition_key,"approval_requested","Demo recovery","Owner",
          "Recovered the missing owner approval request for an existing unpublished competition. No publication or approval was performed.",
          {competitionKey:proposal.competition_key,demoOnly:true,recovered:true});
      }
    }
    return null;
  }
  const pendingApproval=await db.prepare(
    "SELECT id FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork') LIMIT 1"
  ).first();
  if(pendingApproval) return null;
  const counts=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_competitions").first();
  const sequence=Number(counts?.total||0)+1;
  // The cycle key makes snapshot refreshes idempotent and prevents duplicates.
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const key=manual?"demo-competition-manual-"+Date.now():"demo-competition-cycle-"+cycle;
  const created=await createCompetitionDraft(db,state,key,{
    competitionKey:key,
    ideaIndex:(sequence-1)%COMPETITION_IDEAS.length
  });
  return created?key:null;
}
async function getState(db, initialRow=null) {
  await schema(db);
  let row=initialRow||await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  if(!row) {
    const s={...SEED};
    await db.prepare("INSERT OR IGNORE INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?)").bind(JSON.stringify(s),nowIso()).run();
    row=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    await event(db,"seed:welcome","system","Business Director","All departments","Demo business initialised. All data is fictional and isolated.",{demo:true});
    for(const [id,emoji,name,desc] of ROBOTS) {
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?)")
        .bind("welcome:"+id,id,"Complete initial department check","queued",desc,nowIso(),nowIso()).run();
    }
  }
  try {
    const saved=JSON.parse(row.state_json);
    if(typeof saved.competitionCreationPaused!=="boolean") saved.competitionCreationPaused=true;
    if(typeof saved.ownerStarted!=="boolean") {
      // Legacy demos may have been initialised merely by opening HQ. Preserve every
      // record and counter, but pause them until the owner explicitly starts the trial.
      saved.ownerStarted=false;saved.status="paused";saved.startedAt=null;saved.lastTickAt=null;saved.trialEndsAt=null;
      await saveState(db,saved);
    }
    // Existing simulation data is never auto-cleared by a migration. Only the explicit owner reset action may reset it.
    return saved;
  } catch { return {...SEED,status:"paused"}; }
}
async function saveState(db,s) {
  await db.prepare("INSERT INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json,updated_at=excluded.updated_at")
    .bind(JSON.stringify(s),nowIso()).run();
}
function roll(key) {
  let h=2166136261; for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)/4294967295;
}
export function scheduledTickPlan(lastTickAt,pendingCatchupHours,now,remainingHours=Number.POSITIVE_INFINITY) {
  const scheduleSlot=new Date(now).toISOString().slice(0,13);
  const lastScheduleSlot=lastTickAt?new Date(lastTickAt).toISOString().slice(0,13):"";
  if(scheduleSlot===lastScheduleSlot) return {scheduleSlot,duplicate:true,hours:0,pendingCatchupHours:Math.max(0,Number(pendingCatchupHours||0))};
  const lastTickMs=Date.parse(lastTickAt||"");
  const elapsedHours=Number.isFinite(lastTickMs)?Math.max(1,Math.floor((now-lastTickMs)/3600000)):1;
  const availableHours=elapsedHours+Math.max(0,Number(pendingCatchupHours||0));
  const remaining=Math.max(0,Number(remainingHours)||0);
  const hours=Math.min(6,availableHours,remaining);
  const pending=hours>=remaining?0:Math.max(0,availableHours-hours);
  return {scheduleSlot,duplicate:false,hours,pendingCatchupHours:pending};
}

export async function demoTick(db, source="scheduled", initialState=null) {
  let s=initialState||await getState(db);
  const now=Date.now();
  const trialExpired=!!s.trialEndsAt && now>=Date.parse(s.trialEndsAt);
  if(!s.ownerStarted || s.status!=="running" || trialExpired) {
    if(s.ownerStarted && trialExpired){s.status="expired";await saveState(db,s);}
    return s;
  }
  // A one-minute owner pause expires automatically. Clear its control and re-queue
  // the robot's paused tasks; indefinite pauses have paused_until=NULL and remain.
  const expiredRobotPauses=await db.prepare(
    "SELECT robot_id,paused_until FROM pp_demo_robot_controls WHERE is_paused=1 AND paused_until IS NOT NULL AND paused_until<=?"
  ).bind(nowIso()).all();
  for(const control of expiredRobotPauses.results||[]) {
    await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=? AND is_paused=1 AND paused_until=?")
      .bind(control.robot_id,control.paused_until).run();
    await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Timed owner pause expired; robot re-queued.',updated_at=? WHERE robot=? AND status='paused'")
      .bind(nowIso(),control.robot_id).run();
    await event(db,"robot-control-expired:"+control.robot_id+":"+control.paused_until,"robot_pause_expired","System",control.robot_id,"The one-minute owner pause expired and the robot was returned to the queue.",{robotId:control.robot_id,pausedUntil:control.paused_until,demoOnly:true});
  }
  const remainingHours=Number.POSITIVE_INFINITY;
  const plan=scheduledTickPlan(s.lastTickAt,s.pendingCatchupHours,now,remainingHours);
  const scheduleSlot=plan.scheduleSlot;
  if(source==="scheduled" && plan.duplicate) return s;
  let hours=Number(s.speed||1);
  if(source==="scheduled") {
    hours=plan.hours;
    s.pendingCatchupHours=plan.pendingCatchupHours;
  }
  hours=Math.min(hours,remainingHours);
  const key=source==="scheduled"?"tick:"+scheduleSlot:"manual:"+now;
  const scenario=s.scenario||"balanced";
  const r=roll((source==="manual"?key:scheduleSlot)+scenario);
  const visitorRate=scenario==="quiet"?.55:scenario==="surge"?8:1;
  // Scheduled ticks normally advance one simulated business hour; delayed ticks catch up in bounded batches. The simulation remains capped at 720 hours. Traffic rates below are per simulated hour.
  // Traffic targets represent a busy online competition business, not a hard ceiling.
  // Campaign clicks are added on top of the organic/direct visitor baseline below.
  const visitsPerHour=scenario==="quiet"?300:scenario==="surge"?3000:1200;
  const expectedVisits=visitsPerHour*hours;
  let visits=Math.floor(expectedVisits)+(roll(key+":traffic-fraction")<expectedVisits%1?1:0);
  let socialClicks=0,socialSpend=0;
  const campaignHours=Math.min(24,hours);
  // One LEFT JOIN loads active campaigns and their eligible posts together.
  // LEFT JOIN preserves campaigns with no approved posts, so budget/status updates still run.
  const campaignRows=await db.prepare("SELECT c.*,p.id AS post_id,p.post_key,p.platform,p.status AS post_status,p.reach AS post_reach,p.clicks AS post_clicks FROM pp_demo_campaigns c LEFT JOIN pp_demo_posts p ON p.campaign_key=c.campaign_key AND p.status IN ('approved_demo','published_demo') WHERE c.status IN ('scheduled_demo','active') ORDER BY c.id,p.id").all();
  const activeCampaigns=[],postsByCampaign=new Map(),campaignsSeen=new Set();
  for(const row of campaignRows.results||[]){
    if(!campaignsSeen.has(row.id)){
      campaignsSeen.add(row.id);
      activeCampaigns.push(row);
    }
    if(row.post_id!==null && row.post_id!==undefined){
      if(!postsByCampaign.has(row.campaign_key))postsByCampaign.set(row.campaign_key,[]);
      postsByCampaign.get(row.campaign_key).push({id:row.post_id,post_key:row.post_key,platform:row.platform,status:row.post_status,reach:row.post_reach,clicks:row.post_clicks});
    }
  }
  for(const campaign of activeCampaigns){
    const campaignPosts=postsByCampaign.get(campaign.campaign_key)||[];
    const spendDay=Number(campaign.spend_day||0)===s.day?Number(campaign.spent_today||0):0;
    const spend=Math.min(Math.max(0,Number(campaign.daily_budget||0)-spendDay),Number(campaign.daily_budget||0)*campaignHours/24);
    socialSpend+=spend;
    for(const post of campaignPosts){
      const postRoll=roll(key+":"+post.post_key);
      const reach=Math.max(1,Math.round((22+postRoll*68)*campaignHours));
      const clicks=Math.max(0,Math.round(reach*(.012+postRoll*.035)));
      socialClicks+=clicks;
      await db.prepare("UPDATE pp_demo_posts SET status='published_demo',reach=reach+?,clicks=clicks+?,updated_at=? WHERE id=?").bind(reach,clicks,nowIso(),post.id).run();
    }
    await db.prepare("UPDATE pp_demo_campaigns SET status='active',spend_day=?,spent_today=?,spent_total=spent_total+? WHERE id=?").bind(s.day,spendDay+spend,spend,campaign.id).run();
    if(campaign.status==="scheduled_demo"){
      await event(db,"social-published:"+campaign.campaign_key,"social_published","Social Media Studio","Mock Social Feed","Approved posts are now appearing in the fictional social feed across the selected demo platforms. No real platform was contacted.",{campaignKey:campaign.campaign_key,platforms:campaignPosts.map(p=>p.platform),demoOnly:true});
      await event(db,"ads-started:"+campaign.campaign_key,"ad_campaign_started","Marketing & Campaigns","Demo Advertising Simulator","The fictional campaign has started within its £"+Number(campaign.daily_budget||0).toFixed(2)+" daily demo budget. No real ad spend occurred.",{campaignKey:campaign.campaign_key,dailyBudget:campaign.daily_budget,demoOnly:true});
    }
  }
  visits+=socialClicks;
  // Fictional audience growth follows simulated reach; it is not connected to real social accounts.
  const followerExpected=visits*(.012+r*.018)*(scenario==="quiet"?.7:scenario==="surge"?1.5:1)+Number(s.followerRemainder||0);
  const newFollowers=Math.floor(followerExpected);
  s.followerRemainder=Number((followerExpected-newFollowers).toFixed(6));
  const openComps=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo') ORDER BY id").all();
  // Higher but variable demo conversion; no pretend sales without an approved demo competition.
  const conversionRate=scenario==="quiet"?.025:scenario==="surge"?.06:.05;
  let orders=0,ticketCount=0;
  const fakeNames=["Sophie Bennett","Oliver Hayes","Amelia Clarke","Noah Wilson","Isla Thompson","Jack Morgan","Mia Robinson","George Walker","Lily Cooper","Charlie Edwards","Freya Hall","Oscar Wright","Poppy Green","Harry Scott","Evie Turner","Theo Baker"];
  const buyerBaskets=[];
  if((openComps.results||[]).length){
    for(let v=0;v<visits;v++) if(roll(key+":buyer:"+v)<conversionRate){
      // Baskets vary from single tickets to larger 10, 20 and occasional 25-ticket purchases.
      const basketRoll=roll(key+":basket:"+v);
      const quantity=basketRoll<.38?1:basketRoll<.66?2:basketRoll<.83?3:basketRoll<.93?5:basketRoll<.98?10:basketRoll<.995?20:25;
      const person=fakeNames[Math.floor(roll(key+":customer:"+v)*fakeNames.length)];
      buyerBaskets.push({visitor:v,name:person,email:"member"+String(Math.floor(roll(key+":email:"+v)*899999)+100000)+"@example.test",quantity});
      orders++;ticketCount+=quantity;
    }
  }
  const ads=Number((socialSpend+(scenario==="ad_spike"?hours*2:0)).toFixed(2));
  const ops=Number((hours*(.45+Math.floor(r*6)/100)).toFixed(2));
  s.simulatedHours=Number(s.simulatedHours||0)+hours;
  s.day=Math.max(1,Math.floor(s.simulatedHours/24)+1);
  s.lastTickAt=new Date(now).toISOString();
  // Load instant-win inventory and occupied ticket numbers together for all open
  // competitions. Both result sets remain complete and are separated by row kind.
  const inventoryRows=buyerBaskets.length&&(openComps.results||[]).length
    ? await db.prepare(`
        SELECT 'instant' AS kind,w.id,w.competition_key,w.ticket_number,w.prize_label,w.prize_value,w.status,
          SUM(w.prize_value) OVER (PARTITION BY w.competition_key) AS total_prize_value
        FROM pp_demo_instant_wins w INNER JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        UNION ALL
        SELECT 'entry' AS kind,NULL AS id,e.competition_key,e.ticket_number,NULL AS prize_label,NULL AS prize_value,
          NULL AS status,NULL AS total_prize_value
        FROM pp_demo_entries e INNER JOIN pp_demo_competitions c ON c.competition_key=e.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        ORDER BY 3,4
      `).all()
    : {results:[]};
  const instantWinsByTicket=new Map(),instantPrizeTotalsByCompetition=new Map(),occupiedTicketsByCompetition=new Map();
  for(const row of inventoryRows.results||[]){
    if(row.kind==="instant"){
      instantPrizeTotalsByCompetition.set(row.competition_key,Number(row.total_prize_value||0));
      if(row.status==="available")instantWinsByTicket.set(row.competition_key+":"+row.ticket_number,row);
    } else {
      if(!occupiedTicketsByCompetition.has(row.competition_key))occupiedTicketsByCompetition.set(row.competition_key,[]);
      occupiedTicketsByCompetition.get(row.competition_key).push(row);
    }
  }
  let actualTickets=0,cycleTicketRevenue=0,cyclePrizeAccrual=0,actualOrders=0;
  const activeCompetitions=openComps.results||[];
  for(let compIndex=0;compIndex<activeCompetitions.length;compIndex++){
    const comp=activeCompetitions[compIndex];
    const occupiedTickets=occupiedTicketsByCompetition.get(comp.competition_key)||[];
    const sold=occupiedTickets.length,cap=Math.max(0,Number(comp.ticket_limit)-sold);
    if(!cap)continue;
    const used=new Set(occupiedTickets.map(x=>Number(x.ticket_number)));
    const available=[];
    for(let n=1;n<=Number(comp.ticket_limit);n++)if(!used.has(n))available.push(n);
    // Shuffle available ticket numbers so every fictional order receives random, unique allocations.
    for(let i=available.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[available[i],available[j]]=[available[j],available[i]];}
    let cursor=0;
    const compStartTickets=actualTickets,compStartOrders=actualOrders;
    const totalPrizeCommitment=Number(comp.prize_value||0)+Number(instantPrizeTotalsByCompetition.get(comp.competition_key)||0);
    // Spread each cycle's fictional customer baskets across every approved
    // competition instead of exhausting the first competition before the next.
    const competitionBaskets=buyerBaskets.filter((_,index)=>index%activeCompetitions.length===compIndex);
    for(const basket of competitionBaskets){
      if(cursor>=available.length)break;
      const quantity=Math.min(basket.quantity,available.length-cursor);
      if(quantity<1)continue;
      const orderKey="demo-order-"+key.replace(/[^a-z0-9]/gi,"")+"-"+basket.visitor+"-"+comp.competition_key;
      const customerKey="demo-customer-"+basket.email.split("@")[0];
      const amount=Number((quantity*Number(comp.ticket_price||0)).toFixed(2));
      await db.prepare("INSERT OR IGNORE INTO pp_demo_customers(customer_key,customer_name,customer_email,created_at) VALUES(?,?,?,?)").bind(customerKey,basket.name,basket.email,nowIso()).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_orders(order_key,customer_key,customer_name,customer_email,competition_key,ticket_quantity,amount,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(orderKey,customerKey,basket.name,basket.email,comp.competition_key,quantity,amount,"paid_demo",nowIso()).run();
      for(let j=0;j<quantity;j++){
        const ticket=available[cursor++];
        await db.prepare("INSERT OR IGNORE INTO pp_demo_entries(entry_key,competition_key,ticket_number,customer_name,customer_email,created_at,order_key) VALUES(?,?,?,?,?,?,?)").bind(comp.competition_key+":"+ticket,comp.competition_key,ticket,basket.name,basket.email,nowIso(),orderKey).run();
        const instantWinKey=comp.competition_key+":"+ticket;
        const instantWin=instantWinsByTicket.get(instantWinKey);
        if(instantWin){
          instantWinsByTicket.delete(instantWinKey);
          await db.prepare("UPDATE pp_demo_instant_wins SET status='won',winner_name=?,winner_email=?,won_at=?,fulfilment_status='winner_selected',won_sim_hours=? WHERE id=? AND status='available'").bind(basket.name,basket.email,nowIso(),Number(s.simulatedHours||0),instantWin.id).run();
          await event(db,"instant-win:"+comp.competition_key+":"+ticket,"instant_win_won","Competition Operations","Customer Support","A fictional customer won "+instantWin.prize_label+" on ticket #"+ticket+" in "+comp.title+".",{competitionKey:comp.competition_key,ticketNumber:ticket,customerName:basket.name,prize:instantWin.prize_label,prizeValue:Number(instantWin.prize_value),demoOnly:true});
        }
      }
      await db.prepare("UPDATE pp_demo_customers SET order_count=order_count+1,ticket_count=ticket_count+?,total_spend=total_spend+? WHERE customer_key=?").bind(quantity,amount,customerKey).run();
      actualOrders++;actualTickets+=quantity;cycleTicketRevenue+=amount;
      cyclePrizeAccrual+=quantity*(totalPrizeCommitment/Math.max(1,Number(comp.ticket_limit||1)));
    }
    const soldNow=sold+(actualTickets-compStartTickets);
    if(soldNow>=Number(comp.ticket_limit)){
      const eligible=await db.prepare("SELECT e.ticket_number,e.customer_name,e.customer_email FROM pp_demo_entries e WHERE e.competition_key=? AND NOT EXISTS (SELECT 1 FROM pp_demo_instant_wins w WHERE w.competition_key=e.competition_key AND w.ticket_number=e.ticket_number) ORDER BY e.id").bind(comp.competition_key).all();
      const pool=eligible.results||[];
      const picked=pool[Math.floor(roll(key+comp.competition_key+":winner")*pool.length)];
      if(picked){
        await db.prepare("INSERT OR IGNORE INTO pp_demo_winners(competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,fulfilment_status,drawn_sim_hours) VALUES(?,?,?,?,?,?,?,?,?)").bind(comp.competition_key,picked.ticket_number,picked.customer_name,picked.customer_email,comp.prize,"winner_selected",nowIso(),"winner_selected",Number(s.simulatedHours||0)).run();
        await db.prepare("UPDATE pp_demo_competitions SET status='completed_demo' WHERE competition_key=?").bind(comp.competition_key).run();
        await event(db,"winner-drawn:"+comp.competition_key,"demo_winner_drawn","Competition Operations","Customer Support & Prize Fulfilment","A fictional winner was selected for "+comp.title+": "+picked.customer_name+" (ticket #"+picked.ticket_number+"), prize "+comp.prize+" (£"+Number(comp.prize_value||0).toFixed(2)+").",{competitionKey:comp.competition_key,ticketNumber:picked.ticket_number,customerName:picked.customer_name,prize:comp.prize,prizeValue:Number(comp.prize_value||0),demoOnly:true});
      }
    }
  }
  orders=actualOrders;
  ticketCount=actualTickets;
  // Reconcile revenue and prize liability only from the tickets actually allocated this cycle.
  const sales=Number(cycleTicketRevenue.toFixed(2));
  const prizes=Number(cyclePrizeAccrual.toFixed(2));
  if(actualTickets===0) orders=0;
  const registrations=orders;
  const fees=Number((sales*.015+orders*.20).toFixed(2));
  s.visits+=visits;s.customers+=registrations;s.followers+=newFollowers;s.orders+=orders;s.ticketEntries+=actualTickets;
  s.sales=Number((Number(s.sales||0)+sales).toFixed(2));s.paymentFees=Number((Number(s.paymentFees||0)+fees).toFixed(2));s.adSpend=Number((Number(s.adSpend||0)+ads).toFixed(2));s.prizeReserve=Number((Number(s.prizeReserve||0)+prizes).toFixed(2));s.operatingCosts=Number((Number(s.operatingCosts||0)+ops).toFixed(2));
  const periodSurplus=sales-fees-ads-ops-prizes;
  const paw=Math.max(0,periodSurplus)*.05;
  s.pawFund=Math.round((Number(s.pawFund||0)+paw)*100)/100;
  s.operatingResult=Math.round((Number(s.operatingResult||0)+periodSurplus-paw)*100)/100;
  await saveState(db,s);
  await event(db,key,"business_tick","Simulation Engine","All departments",`Trading update: ${visits} fictional visits, ${registrations} customers, ${newFollowers} mock followers, ${orders} orders and ${actualTickets} allocated tickets. Ticket revenue £${sales.toFixed(2)}; payment fees £${fees.toFixed(2)}; prize reserve added £${prizes.toFixed(2)}; demo advertising £${ads.toFixed(2)}; operating costs £${ops.toFixed(2)}. Scenario: ${scenario}.`,{visits,socialClicks,socialSpend,registrations,newFollowers,orders,tickets:actualTickets,sales,fees,ads,prizes,ops,paw,source});
  // Reconcile both main and instant prize fulfilment from one combined read.
  const pendingPrizeRows=await db.prepare(`
    SELECT 'winner' AS kind,w.id,w.competition_key,w.ticket_number,w.customer_name,w.prize,
      w.drawn_sim_hours,w.fulfilment_status,c.prize_value AS prize_value,NULL AS won_sim_hours,
      NULL AS winner_name,NULL AS prize_label
    FROM pp_demo_winners w LEFT JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
    WHERE w.fulfilment_status!='mock_delivered'
    UNION ALL
    SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,
      NULL AS drawn_sim_hours,fulfilment_status,prize_value,won_sim_hours,winner_name,prize_label
    FROM pp_demo_instant_wins WHERE status='won' AND fulfilment_status!='mock_delivered'
  `).all();
  const pendingWinners=(pendingPrizeRows.results||[]).filter(row=>row.kind==="winner");
  const pendingInstantWins=(pendingPrizeRows.results||[]).filter(row=>row.kind==="instant");
  let prizePaymentsChanged=false;
  for(const winner of pendingWinners){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(winner.drawn_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==winner.fulfilment_status){
      let paidAmount=0;
      await db.prepare("UPDATE pp_demo_winners SET status='winner_notified_demo',notified_at=COALESCE(notified_at,?),fulfilment_status=? WHERE id=?").bind(nowIso(),next,winner.id).run();
      if(next==="mock_delivered"){
        paidAmount=Number(winner.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paidAmount).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paidAmount).toFixed(2));
        prizePaymentsChanged=true;
      }
      await event(db,"winner-fulfilment:"+winner.competition_key+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock winner workflow update for "+winner.customer_name+": "+next.replace("mock_","")+" for "+winner.prize+(paidAmount?". £"+paidAmount.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:winner.competition_key,customerName:winner.customer_name,fulfilmentStatus:next,prizePaid:paidAmount,demoOnly:true});
    }
  }
  if(prizePaymentsChanged) await saveState(db,s);
  for(const win of pendingInstantWins){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(win.won_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==win.fulfilment_status){
      let paid=0;
      await db.prepare("UPDATE pp_demo_instant_wins SET fulfilment_status=? WHERE id=?").bind(next,win.id).run();
      if(next==="mock_delivered"){
        paid=Number(win.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paid).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paid).toFixed(2));
        await saveState(db,s);
      }
      await event(db,"instant-win-fulfilment:"+win.id+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock instant-win fulfilment update for "+win.winner_name+": "+next.replace("mock_","")+" for "+win.prize_label+(paid?". £"+paid.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:win.competition_key,ticketNumber:win.ticket_number,winnerName:win.winner_name,prize:win.prize_label,fulfilmentStatus:next,prizePaid:paid,demoOnly:true});
    }
  }
  const conversion=visits?((orders/visits)*100).toFixed(1):"0.0";
  const adReturn=ads>0?(sales/ads).toFixed(2):"not applicable";
  const autoPaw=paw.toFixed(2);
  const manualPaw=Number(s.manualPawFund||0).toFixed(2);
  const handoffs=[
    ["Business Director","Finance & Reconciliation","Please reconcile this cycle's sales, advertising, operating costs and prize reserve."],
    ["Finance & Reconciliation","Competition Operations","Reserve summary is ready; check proposal downside against covered costs."],
    ["Competition Operations","Safety & Compliance","The fictional competition checklist needs a policy review; no public launch is authorised."],
    ["Marketing & Campaigns","Social Media Studio","Prepare channel-specific draft concepts from the fictional campaign brief."],
    ["Social Media Studio","Safety & Compliance","Mock-platform drafts are ready for a claims and safeguarding check."],
    ["Customer Support","Website Operations","A recurring fictional checkout question has been sent for journey review."],
    ["Website Operations","Security & Reliability","Synthetic journey status and any exceptions have been sent for monitoring."],
    ["Growth & Competitor Research","Marketing & Campaigns","Funnel findings and channel hypotheses are ready for campaign planning."],
    ["Paw Fund & Partnerships","Finance & Reconciliation","Automatic and manual Paw Fund movements are ready for reconciliation."],
    ["Customer Retention","Customer Support","Common support themes have been supplied for service-improvement ideas."],
    ["Safety & Compliance","Business Director","Policy checklist flags and owner-approval requirements are summarised."]
  ];
  for(let i=0;i<handoffs.length;i++){
    const [actor,target,msg]=handoffs[i];
    await event(db,key+":handoff:"+i,"robot_handoff",actor,target,msg,{demo:true,cycle:key});
  }
  await db.prepare("UPDATE pp_demo_tasks SET status='completed',updated_at=? WHERE status IN ('working','queued') AND robot NOT IN (SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?))").bind(nowIso(),nowIso()).run();
  const work = [
    ["director","Set priorities and coordinate department hand-offs","working","high",visits+" new fictional visits and "+orders+" pretend orders recorded; coordinating finance, competition, marketing and safety reviews."],
    ["competition","Review prize-reserve cover and downside assumptions","completed","high","Simulated reserve movement this cycle: £"+prizes.toFixed(2)+". Check proposed prize costs against conservative sales assumptions; no competition is launched."],
    ["finance","Reconcile this cycle's simulated trading figures","working","high","Sales £"+sales.toFixed(2)+"; payment fees £"+fees.toFixed(2)+"; advertising £"+ads.toFixed(2)+"; operating costs £"+ops.toFixed(2)+"; prize reserve added £"+prizes.toFixed(2)+"; automatic Paw Fund allocation £"+autoPaw+"; cumulative simulated prizes paid £"+Number(s.prizesPaid||0).toFixed(2)+". Manual top-ups to date £"+manualPaw+"."],
    ["marketing","Review campaign efficiency and conversion","completed","normal","This cycle's simulated sales-to-ad-spend ratio is "+adReturn+"; visitor-to-order conversion is "+conversion+"%. Recommend review only; no budget or campaign changes are made."],
    ["social","Publish approved mock posts and report campaign results","completed","normal",socialClicks+" simulated clicks and £"+socialSpend.toFixed(2)+" fictional ad spend recorded. Approved posts appear only in the private mock feed; no social account or advertising platform is connected."],
    ["support","Triage fictional member questions and complaints","completed","normal","Review sample questions about entries, pet profiles and checkout. Sensitive, payment or safeguarding cases must be escalated; no real messages are sent."],
    ["website","Check registration, pet-profile and checkout journeys","working","high","Review synthetic demo journeys and report broken steps. Payment success is never inferred from a browser screen; no live checkout is contacted."],
    ["security","Review access, demo isolation and service health","completed","high","Check available demo health signals and confirm this cycle did not call live integrations. This is a simulation check, not a security certification."],
    ["growth","Analyse funnel performance and public-market research","completed","normal","Visitor-to-order conversion: "+conversion+"%. Prepare sourced competitor research separately from simulated first-party figures; no estimate is presented as verified fact."],
    ["compliance","Check competition, advertising and safer-participation controls","completed","high","Review demo drafts against the configured policy checklist. Missing professional/legal evidence remains unverified; this robot cannot certify legal compliance."],
    ["pawfund","Reconcile automatic and owner-added Paw Fund contributions","completed","normal","Automatic allocation this cycle: £"+autoPaw+". Owner-added contributions to date: £"+manualPaw+". Keep the two sources separately identifiable; no donation or partner commitment is made."],
    ["retention","Review consent and suppression before retention drafts","queued","normal","Prepare fictional welcome and community-message ideas only. Any real send requires valid permissions, suppression checks and owner approval."],
    ["prize_sourcing","Research prize options and evidence-backed costs","completed","normal","Compare public prize options, supplier prices and availability; record source/date and mark unverified estimates."],
    ["competition_quality","Run proposal completeness and arithmetic checks","completed","high","Check prize, ticket price/cap, closing date, rules, photo, gross revenue and finance gate before owner review."],
    ["ticket_engine","Reconcile unique ticket allocation and remaining inventory","working","high","Check each fictional order against unique in-range ticket numbers; report duplicates, gaps and sold/remaining mismatches."],
    ["instant_wins","Reconcile preallocated instant-win ticket register","working","high","Verify unique pre-publication winning numbers, animal prize markers, won status and prize commitment totals."],
    ["draw_integrity","Check demo draw readiness and audit trail","completed","high","Verify the fictional eligible pool, excluded instant-win tickets, entry count and immutable draw evidence."],
    ["member_onboarding","Review synthetic registration and welcome journey","completed","normal","Check fictional registration steps, age-gate messaging, privacy notice and welcome drafts; no external messages are sent."],
    ["pet_profiles","Check companion profile persistence and controls","completed","normal","Review synthetic add/edit/hide/delete companion journeys and independent ON/OFF preferences."],
    ["community","Prepare safe pet-community activity ideas","queued","normal","Draft fictional community prompts and moderation scenarios; sensitive reports are routed to Support and Compliance."],
    ["seo_content","Audit pet-content metadata and internal links","completed","normal","Prepare original search-friendly content briefs and check headings, metadata and internal links."],
    ["email_content","Prepare consent-aware message drafts","queued","normal","Draft fictional transactional and marketing messages separately; no message is sent and suppression checks remain mandatory."],
    ["analytics","Reconcile visits, registrations, orders and conversion","completed","high","Check the cycle's synthetic funnel metrics and confirm demo labels, date range and metric definitions."],
    ["partnerships","Research future pet-friendly partnership prospects","completed","normal","Prepare a non-binding prospect brief for pet shops, cafes, vets and welfare services; no contact or commitment is made."],
    ["prize_fulfilment","Update fictional winner fulfilment checklist","queued","normal","Review mock winner verification, contact and delivery stages; no real winner is contacted and no item is ordered."],
    ["payment_reconciliation","Match simulated orders, tickets and fee assumptions","completed","high","Reconcile order values against ticket quantities and assumed payment fees; flag mismatches without editing source records."],
    ["refunds_disputes","Triage fictional refund and dispute scenarios","queued","normal","Prepare evidence checklists for synthetic cases; no payment reversal, refund or customer decision is made."],
    ["privacy","Review data minimisation and retention controls","completed","high","Check documented demo/live boundaries, profile data minimisation and privacy escalation requirements."],
    ["accessibility","Check mobile layout and accessible controls","completed","normal","Review mobile-first layouts, readable content, labels, keyboard access and tap-target issues."],
    ["reporting","Prepare owner business summary and action list","working","normal","Summarise reconciled demo results, published-only competition performance, pending approvals and open exceptions."]
  ];
  const pausedRobotsResult=await db.prepare("SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?)").bind(nowIso()).all();
  const pausedRobotIds=new Set((pausedRobotsResult.results||[]).map(row=>row.robot_id));
  // Preserve each robot's own task record and pause control while batching independent D1 writes.
  const taskTime=nowIso();
  const taskWrites=work.filter(([robot])=>!pausedRobotIds.has(robot)).map(([robot,title,status,priority,details])=>
    db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)")
      .bind(key+":task:"+robot,robot,title,status,priority,details,taskTime,taskTime)
  );
  if(taskWrites.length) await db.batch(taskWrites);
  // Finance actively flags a cumulative loss and gives the owner a practical recovery plan.
  if(Number(s.operatingResult||0)<0){
    const loss=Math.abs(Number(s.operatingResult||0)).toFixed(2);
    const financeAdvice="URGENT: Demo trading is £"+loss+" below break-even. Recovery plan: (1) increase qualified visits using approved organic pet-community content; (2) improve the visit-to-order conversion by checking the competition page, prize clarity and checkout journey; (3) direct attention to approved competitions with the strongest ticket sales; (4) compare each campaign's attributed clicks and ticket revenue, then recommend pausing any inefficient fictional campaign; (5) review operating cost assumptions and prize reserve before proposing new comps. Break-even requires additional contribution after prize reserve and costs. No prices, budgets, prizes or live settings are changed automatically; owner approval remains required.";
    await db.prepare("INSERT INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(task_key) DO UPDATE SET status='working',priority='urgent',details=excluded.details,updated_at=excluded.updated_at")
      .bind("finance-loss-recovery","finance","URGENT: Find a route back to profit","working","urgent",financeAdvice,nowIso(),nowIso()).run();
    await event(db,"finance-loss-alert-day-"+s.day,"finance_alert","Finance & Reconciliation","Business Director","Negative simulated operating result detected: -£"+loss+". Finance has opened a recovery plan focused on more qualified visits, better conversion, competition sales performance and cost control.",{operatingResult:Number(s.operatingResult||0),loss:Number(loss),recommendations:["increase qualified organic traffic","improve visit-to-order conversion","prioritise best-selling approved competitions","review campaign efficiency","review operating costs and prize reserve"],demoOnly:true});
  } else {
    await db.prepare("UPDATE pp_demo_tasks SET status='completed',details='Trading is currently at or above simulated break-even. Continue monitoring sales conversion, campaign efficiency and operating costs.',updated_at=? WHERE task_key='finance-loss-recovery'").bind(nowIso()).run();
  }
  return s;
}
export async function demoScheduledTick(db) {
  // Do not create the full demo schema on every hourly wake-up while the demo is idle.
  let existing;
  try {
    existing = await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  } catch (error) {
    if (/no such table/i.test(error?.message || String(error))) return null;
    throw error;
  }
  if (!existing) return null; // The owner starts the trial by opening Demo HQ.
  const state=await getState(db,existing);
  return await demoTick(db,"scheduled",state);
}

export async function demoPublicCompetitions(db) {
  await schema(db);
  // Restrict public-facing reads to competitions that are actually visible.
  const result=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo') ORDER BY id DESC").all();
  const prizeRows=await db.prepare(`
    SELECT 'winner' AS kind,id AS record_id,competition_key,ticket_number,customer_name,prize,drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_winners
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'instant' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      prize_label,prize_value,emoji,status,winner_name,won_at
    FROM pp_demo_instant_wins
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'entry' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_entries
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    ORDER BY competition_key,ticket_number
  `).all();
  const winners=new Map(),instantWins=new Map(),entriesByCompetition=new Map();
  for(const row of prizeRows.results||[]){
    if(row.kind==="winner"){
      const current=winners.get(row.competition_key);
      if(!current||Number(row.record_id)>Number(current.record_id))winners.set(row.competition_key,{record_id:Number(row.record_id),competition_key:row.competition_key,ticket_number:row.ticket_number,customer_name:row.customer_name,prize:row.prize,drawn_at:row.drawn_at});
    } else if(row.kind==="instant"){
      if(!instantWins.has(row.competition_key))instantWins.set(row.competition_key,[]);
      instantWins.get(row.competition_key).push({competition_key:row.competition_key,ticket_number:row.ticket_number,prize_label:row.prize_label,prize_value:Number(row.prize_value||0),emoji:row.emoji,status:row.status,winner_name:row.winner_name,won_at:row.won_at});
    } else {
      if(!entriesByCompetition.has(row.competition_key))entriesByCompetition.set(row.competition_key,[]);
      entriesByCompetition.get(row.competition_key).push(Number(row.ticket_number));
    }
  }
  for(const rows of instantWins.values())rows.sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number));
  for(const winner of winners.values())delete winner.record_id;
  return (result.results||[]).map(c=>({
    ticket_statuses:{
      sold:entriesByCompetition.get(c.competition_key)||[],
      instant_won:(instantWins.get(c.competition_key)||[]).filter(w=>w.status==="won").map(w=>Number(w.ticket_number)),
      winning:winners.get(c.competition_key)?[Number(winners.get(c.competition_key).ticket_number)]:[]
    },
    competition_key:c.competition_key,title:c.title,prize:c.prize,prize_value:Number(c.prize_value||0),
    description:c.description||"",image_url:c.image_url||"",closing_date:c.closing_date||"",rules:c.rules||"",
    ticket_price:Number(c.ticket_price||0),ticket_limit:Number(c.ticket_limit||0),tickets_sold:(entriesByCompetition.get(c.competition_key)||[]).length,
    tickets_remaining:Math.max(0,Number(c.ticket_limit||0)-(entriesByCompetition.get(c.competition_key)||[]).length),status:c.status,
    published_at:c.published_at||c.created_at,winner:winners.get(c.competition_key)||null,
    instant_wins:instantWins.get(c.competition_key)||[],financial:JSON.parse(c.financial_json||"{}"),demo_only:true
  }));
}

export async function demoSnapshot(db, stateOverride=null) {
  const s=stateOverride||await getState(db);
  // Maintain an independent proposal pipeline: new drafts may be created every six
  // simulated hours while automatic creation is enabled. Pending approvals never block
  // other proposals, and the owner can pause automation without stopping existing comps.
  if(s.ownerStarted && s.status==="running") await ensureNextCompetitionDraft(db,s,false);
  // Recover approved demo competitions whose campaign was left blocked by an earlier
  // false-positive compliance result. The original approval is already final, so
  // this repair belongs in the snapshot/reconciliation path, not the approval handler.
  const blockedCampaigns=await db.prepare("SELECT c.competition_key FROM pp_demo_competitions c JOIN pp_demo_campaigns m ON m.competition_key=c.competition_key WHERE c.status='owner_approved_demo' AND m.status='compliance_blocked' ORDER BY c.id").all();
  for(const row of blockedCampaigns.results||[]) await createSocialPack(db,row.competition_key,nowIso());
  const [activityRows,competitionRows,marketingRows,winnerRows,orders,withdrawals,withdrawalTotalsResult,robotControls]=await Promise.all([
    db.prepare(`
      SELECT 'event' AS kind,id,event_type,actor,target,message,NULL AS robot,NULL AS title,NULL AS status,NULL AS priority,NULL AS details,NULL AS approval_key,NULL AS category,created_at,NULL AS updated_at
      FROM (SELECT id,event_type,actor,target,message,created_at FROM pp_demo_events ORDER BY id DESC LIMIT 25)
      UNION ALL
      SELECT 'task' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,robot,title,status,priority,details,NULL AS approval_key,NULL AS category,NULL AS created_at,updated_at
      FROM (SELECT id,robot,title,status,priority,details,updated_at FROM pp_demo_tasks ORDER BY id DESC LIMIT 90)
      UNION ALL
      SELECT 'approval' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,NULL AS robot,title,status,NULL AS priority,details,approval_key,category,created_at,NULL AS updated_at
      FROM (SELECT id,approval_key,category,title,details,status,created_at FROM pp_demo_approvals ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare("WITH recent AS (SELECT * FROM pp_demo_competitions WHERE competition_key IN (SELECT substr(approval_key,13) FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork')) UNION SELECT * FROM (SELECT * FROM pp_demo_competitions ORDER BY id DESC LIMIT 50)), entry_totals AS (SELECT competition_key,COUNT(*) AS tickets_sold FROM pp_demo_entries WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), order_totals AS (SELECT competition_key,COALESCE(SUM(amount),0) AS revenue,COUNT(*) AS order_count FROM pp_demo_orders WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), campaign_totals AS (SELECT competition_key,COALESCE(SUM(spent_total),0) AS marketing_spend FROM pp_demo_campaigns WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), instant_totals AS (SELECT competition_key,COALESCE(SUM(prize_value),0) AS instant_prize_cost,COALESCE(SUM(CASE WHEN fulfilment_status='mock_delivered' THEN prize_value ELSE 0 END),0) AS instant_prizes_paid FROM pp_demo_instant_wins WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), winner_totals AS (SELECT competition_key,MAX(CASE WHEN fulfilment_status='mock_delivered' THEN 1 ELSE 0 END) AS main_prize_delivered FROM pp_demo_winners WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key) SELECT c.*,COALESCE(e.tickets_sold,0) AS tickets_sold,COALESCE(o.revenue,0) AS revenue,COALESCE(o.order_count,0) AS order_count,COALESCE(m.marketing_spend,0) AS marketing_spend,COALESCE(i.instant_prize_cost,0) AS instant_prize_cost,COALESCE(i.instant_prizes_paid,0) AS instant_prizes_paid,CASE WHEN COALESCE(w.main_prize_delivered,0)=1 THEN c.prize_value ELSE 0 END AS main_prize_paid FROM recent c LEFT JOIN entry_totals e ON e.competition_key=c.competition_key LEFT JOIN order_totals o ON o.competition_key=c.competition_key LEFT JOIN campaign_totals m ON m.competition_key=c.competition_key LEFT JOIN instant_totals i ON i.competition_key=c.competition_key LEFT JOIN winner_totals w ON w.competition_key=c.competition_key ORDER BY c.id DESC").all(),
    db.prepare(`
      SELECT 'campaign' AS kind,id,campaign_key,competition_key,name,daily_budget,status,spend_day,spent_today,spent_total,created_at,
        NULL AS post_key,NULL AS platform,NULL AS caption,NULL AS creative_brief,NULL AS reach,NULL AS clicks,NULL AS updated_at
      FROM (SELECT * FROM pp_demo_campaigns ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'post' AS kind,id,campaign_key,NULL AS competition_key,NULL AS name,NULL AS daily_budget,status,NULL AS spend_day,NULL AS spent_today,NULL AS spent_total,created_at,
        post_key,platform,caption,creative_brief,reach,clicks,updated_at
      FROM (SELECT * FROM pp_demo_posts ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare(`
      SELECT 'winner' AS kind,id,competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,notified_at,fulfilment_status,drawn_sim_hours,
        NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS winner_name,NULL AS winner_email,NULL AS won_at
      FROM (SELECT * FROM pp_demo_winners ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS customer_email,NULL AS prize,status,NULL AS drawn_at,NULL AS notified_at,fulfilment_status,won_sim_hours,
        prize_label,prize_value,emoji,winner_name,winner_email,won_at
      FROM pp_demo_instant_wins
    `).all(),
    db.prepare("SELECT o.*,c.title AS competition_title FROM pp_demo_orders o LEFT JOIN pp_demo_competitions c ON c.competition_key=o.competition_key ORDER BY o.created_at DESC LIMIT 30").all(),
    db.prepare("SELECT * FROM pp_demo_withdrawals ORDER BY id DESC LIMIT 50").all(),
    db.prepare("SELECT COUNT(*) AS requests,COALESCE(SUM(CASE WHEN status='manual_review' THEN amount ELSE 0 END),0) AS manual_review,COALESCE(SUM(CASE WHEN status='approved' THEN amount ELSE 0 END),0) AS approved,COALESCE(SUM(CASE WHEN status='paid' THEN amount ELSE 0 END),0) AS paid,SUM(CASE WHEN status IN ('auto_queue','manual_review','approved') THEN 1 ELSE 0 END) AS pending_count FROM pp_demo_withdrawals").first(),
    db.prepare("SELECT robot_id,is_paused,paused_until,note FROM pp_demo_robot_controls").all()
  ]);
  const activity=activityRows.results||[];
  const events={results:activity.filter(row=>row.kind==="event").map(row=>({id:row.id,event_type:row.event_type,actor:row.actor,target:row.target,message:row.message,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const tasks={results:activity.filter(row=>row.kind==="task").map(row=>({id:row.id,robot:row.robot,title:row.title,status:row.status,priority:row.priority,details:row.details,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const approvals={results:activity.filter(row=>row.kind==="approval").map(row=>({id:row.id,approval_key:row.approval_key,category:row.category,title:row.title,details:row.details,status:row.status,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const financeRows=competitionRows;
  const pendingCompetitionKeys=new Set(approvals.results.filter(a=>a.status==='pending'&&['competition_proposal','competition_artwork'].includes(a.category)).map(a=>String(a.approval_key||'').replace(/^competition-artwork:/,'').replace(/^competition:/,'')));const competitionList=competitionRows.results||[];const competitions={results:[...competitionList.filter(c=>pendingCompetitionKeys.has(c.competition_key)),...competitionList.filter(c=>!pendingCompetitionKeys.has(c.competition_key)).slice(0,20)]};
  const marketing=marketingRows.results||[];
  const campaigns={results:marketing.filter(row=>row.kind==="campaign").map(row=>({id:row.id,campaign_key:row.campaign_key,competition_key:row.competition_key,name:row.name,daily_budget:row.daily_budget,status:row.status,spend_day:row.spend_day,spent_today:row.spent_today,spent_total:row.spent_total,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const posts={results:marketing.filter(row=>row.kind==="post").map(row=>({id:row.id,post_key:row.post_key,campaign_key:row.campaign_key,platform:row.platform,caption:row.caption,creative_brief:row.creative_brief,status:row.status,reach:row.reach,clicks:row.clicks,created_at:row.created_at,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const prizeActivity=winnerRows.results||[];
  const winners={results:prizeActivity.filter(row=>row.kind==="winner").map(({kind,prize_label,prize_value,emoji,winner_name,winner_email,won_at,...row})=>row).sort((a,b)=>b.id-a.id)};
  const instantWins={results:prizeActivity.filter(row=>row.kind==="instant").map(({kind,customer_name,customer_email,prize,drawn_at,notified_at,drawn_sim_hours,...row})=>row).sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number))};
  const instantWinsByCompetition=new Map();
  for(const row of instantWins.results){if(!instantWinsByCompetition.has(row.competition_key))instantWinsByCompetition.set(row.competition_key,[]);instantWinsByCompetition.get(row.competition_key).push(row);}
  const competitionFinance=(financeRows.results||[]).map(row=>{
    const sold=Number(row.tickets_sold||0),revenue=Number(row.revenue||0),ordersCount=Number(row.order_count||0),fees=Number((revenue*.015+ordersCount*.20).toFixed(2));
    const totalPrize=Number(row.prize_value||0)+Number(row.instant_prize_cost||0),prizeCostRecognized=Number((Math.max(0,sold)/Math.max(1,Number(row.ticket_limit||1))*totalPrize).toFixed(2)),prizePaid=Number(row.instant_prizes_paid||0)+Number(row.main_prize_paid||0),reserve=Math.max(0,Number((prizeCostRecognized-prizePaid).toFixed(2)));
    const marketing=Number(row.marketing_spend||0),operating=allocateOperatingCost(revenue,s.sales,s.operatingCosts);
    const beforePaw=Number((revenue-fees-marketing-operating-prizeCostRecognized).toFixed(2)),pawFund=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    return {...row,tickets_sold:sold,revenue,fees,total_prize_commitment:totalPrize,prize_cost_recognized:prizeCostRecognized,prize_paid:prizePaid,prize_reserve:reserve,marketing_spend:marketing,operating_cost_estimate:operating,paw_fund_estimate:pawFund,profit_estimate:Number((beforePaw-pawFund).toFixed(2)),instant_wins:instantWinsByCompetition.get(row.competition_key)||[]};
  });
  const liveFinance=competitionFinance.filter(row=>["owner_approved_demo","open_demo","completed_demo"].includes(row.status));
  const withdrawalRows=withdrawals.results||[];
  // Keep the on-screen request list deliberately recent, but calculate headline
  // totals across the complete ledger so older requests never disappear from
  // lifetime finance figures when the list grows beyond its 50-row display.
  const withdrawalTotalsRow=withdrawalTotalsResult||{};
  const withdrawalTotals={requests:Number(withdrawalTotalsRow.requests||0),manualReview:Number(withdrawalTotalsRow.manual_review||0),approved:Number(withdrawalTotalsRow.approved||0),paid:Number(withdrawalTotalsRow.paid||0),pendingCount:Number(withdrawalTotalsRow.pending_count||0)};
  const liveFinanceTotals={competitions:liveFinance.length,ticketsSold:Number(s.ticketEntries||0),revenue:Number(Number(s.sales||0).toFixed(2)),fees:Number(Number(s.paymentFees||0).toFixed(2)),prizeReserve:Number(Number(s.prizeReserve||0).toFixed(2)),marketing:Number(Number(s.adSpend||0).toFixed(2)),operating:Number(Number(s.operatingCosts||0).toFixed(2)),pawFund:Number(Number(s.pawFund||0).toFixed(2)),profit:Number(Number(s.operatingResult||0).toFixed(2)),withdrawalsRequested:withdrawalRows.reduce((n,x)=>n+Number(x.amount||0),0),withdrawalsManualReview:withdrawalTotals.manualReview,withdrawalsApproved:withdrawalTotals.approved,withdrawalsPaid:withdrawalTotals.paid,withdrawalsPendingCount:withdrawalTotals.pendingCount};
  const latestByRobot=new Map();
  for(const task of tasks.results||[]) if(!latestByRobot.has(task.robot)) latestByRobot.set(task.robot,task);
  const controlsByRobot=new Map((robotControls.results||[]).map(x=>[x.robot_id,x]));
  return {demo:true,label:"DEMO — FICTIONAL DATA",state:s,robots:ROBOTS.map(([id,emoji,name,job])=>{const task=latestByRobot.get(id),control=controlsByRobot.get(id),isPaused=!!control?.is_paused&&(!control.paused_until||Date.parse(control.paused_until)>Date.now());return {id,emoji,name,job,role:ROBOT_ROLES.find(r=>r.id===id),status:isPaused?"paused":s.status==="running"?(task?.status==="paused"?"waiting":task?.status||"waiting"):s.status,currentTask:isPaused?"Paused by owner"+(control.paused_until?" until "+new Date(control.paused_until).toLocaleTimeString():" until resumed"):task?.status==="paused"?"Ready for next task":task?.title||"Awaiting first simulation cycle",pausedUntil:isPaused?control.paused_until:null};}),events:events.results||[],tasks:tasks.results||[],approvals:approvals.results||[],competitions:competitions.results||[],competitionFinance,winners:winners.results||[],withdrawals:withdrawalRows,withdrawalTotals,campaigns:campaigns.results||[],posts:posts.results||[],orders:orders.results||[],liveFinanceTotals,serverTime:nowIso()};
}
export async function demoControl(db,action,value,requestId) {
  let s=await getState(db);
  if(action==="pause") s.status="paused";
  else if(action==="resume") {
    if(!s.ownerStarted) {
      s.ownerStarted=true;s.status="running";s.competitionCreationPaused=false;s.startedAt=nowIso();s.lastTickAt=nowIso();s.trialEndsAt=new Date(Date.now()+30*86400000).toISOString();
      await event(db,"demo-owner-start:"+s.startedAt,"demo_started","Owner","All departments","Owner explicitly started the 30-day demo trial. The simulation may now run automatically until paused or the trial ends.",{demoOnly:true,ownerStarted:true});
      // Persist the started state before proposal creation. If Cloudflare/D1 is
      // temporarily throttled, the next dashboard refresh can safely retry.
      await saveState(db,s);
      // Prepare the first pre-made competition immediately; it remains unpublished.
      const firstProposal=await ensureNextCompetitionDraft(db,s,false);
      if(!firstProposal){
        const pending=await db.prepare("SELECT id FROM pp_demo_approvals WHERE status='pending' AND category='competition_proposal' LIMIT 1").first();
        const inFlight=await db.prepare("SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1").first();
        if(!pending&&!inFlight) throw new Error("The demo started, but its first competition could not be saved. Please retry once; if this repeats, check the Cloudflare D1 usage limit.");
      }
    } else if(s.trialEndsAt && Date.now()<Date.parse(s.trialEndsAt)) s.status="running";
    else throw new Error("This 30-day demo trial has expired. Use the owner reset control only if you intend to start a fresh trial.");
  }
  else if(action==="robot_control") {
    const robotId=String(value?.robot_id||""),mode=String(value?.mode||"");
    if(!ROBOTS.some(row=>row[0]===robotId)) throw new Error("Choose a valid robot.");
    if(!["pause_1m","pause","resume"].includes(mode)) throw new Error("Choose pause for one minute, pause until resumed, or resume.");
    const until=mode==="pause_1m"?new Date(Date.now()+60000).toISOString():null;
    if(mode==="resume"){
      await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=?").bind(robotId).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Owner resumed this robot.',updated_at=? WHERE robot=? AND status='paused'").bind(nowIso(),robotId).run();
    } else {
      await db.prepare("INSERT INTO pp_demo_robot_controls(robot_id,is_paused,paused_until,note,updated_at) VALUES(?,1,?,?,?) ON CONFLICT(robot_id) DO UPDATE SET is_paused=1,paused_until=excluded.paused_until,note=excluded.note,updated_at=excluded.updated_at")
        .bind(robotId,until,mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until manually resumed.",nowIso()).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='paused',details=details||' · Paused manually by owner.',updated_at=? WHERE robot=? AND status IN ('working','queued')").bind(nowIso(),robotId).run();
    }
    const robot=ROBOTS.find(row=>row[0]===robotId);
    await event(db,"robot-control:"+robotId+":"+mode+":"+Date.now(),"robot_manual_control","Owner",robot[2],mode==="resume"?"Owner resumed this robot.":mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until resumed.",{robotId,mode,pausedUntil:until,demoOnly:true});
  }
  else if(action==="withdrawal_request") {
    const winnerId=Number(value?.winner_id||0),isTest=value?.test===true;
    if(!winnerId&&!isTest) throw new Error("Choose a winner or create the clearly marked test withdrawal.");
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the withdrawal request.");
    let customerName,customerEmail,prizeLabel,amount,source,winner=null;
    if(isTest){
      customerName="Amelia Clarke · Test Winner";customerEmail="amelia.test@example.test";prizeLabel="£1,250 cash prize · test scenario";amount=1250;source="test_scenario";
    } else {
      winner=await db.prepare("SELECT w.id,w.customer_name,w.customer_email,w.prize,c.prize_value FROM pp_demo_winners w JOIN pp_demo_competitions c ON c.competition_key=w.competition_key WHERE w.id=?").bind(winnerId).first();
      if(!winner||!/cash/i.test(winner.prize||"")) throw new Error("Only a fictional cash-prize winner can request a cash withdrawal.");
      customerName=winner.customer_name;customerEmail=winner.customer_email;prizeLabel=winner.prize;amount=Number(winner.prize_value||0);source="competition_winner";
    }
    const status=amount>1000?"manual_review":"auto_queue",key="withdrawal:"+requestId;
    await db.prepare("INSERT OR IGNORE INTO pp_demo_withdrawals(request_key,winner_id,customer_name,customer_email,prize_label,amount,status,source,requested_at,admin_notes) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .bind(key,winner?winner.id:null,customerName,customerEmail,prizeLabel,amount,status,source,nowIso(),isTest?"Test-only workflow; no customer or payment exists.":"Fictional winner request; no payment provider is connected.").run();
    await event(db,key,"demo_withdrawal_requested","Winner","Owner","A fictional winner requested £"+amount.toFixed(2)+" for "+prizeLabel+". "+(status==="manual_review"?"This exceeds £1,000 and is waiting for your manual approval.":"This request is in the simulated standard queue."),{amount,status,source,winnerId:winner?.id||null,demoOnly:true});
  }
  else if(action==="withdrawal_decision") {
    const id=Number(value?.id),decision=String(value?.decision||"");
    if(!Number.isInteger(id)||id<1||!["approved","rejected","paid"].includes(decision)) throw new Error("Choose a valid withdrawal and decision.");
    const row=await db.prepare("SELECT * FROM pp_demo_withdrawals WHERE id=?").bind(id).first();
    if(!row) throw new Error("Withdrawal request not found.");
    if(row.status==="paid"||row.status==="rejected") throw new Error("This withdrawal has already been closed.");
    if(Number(row.amount)>1000&&row.status==="manual_review"&&!["approved","rejected"].includes(decision)) throw new Error("Withdrawals over £1,000 must be manually approved first.");
    if(decision==="paid"&&row.status!=="approved") throw new Error("Approve the withdrawal before recording it as paid.");
    if(decision==="approved"&&row.status!=="manual_review"&&row.status!=="auto_queue") throw new Error("Only a queued withdrawal can be approved.");
    await db.prepare("UPDATE pp_demo_withdrawals SET status=?,reviewed_at=CASE WHEN ? IN ('approved','rejected') THEN ? ELSE reviewed_at END,paid_at=CASE WHEN ?='paid' THEN ? ELSE paid_at END,admin_notes=admin_notes||? WHERE id=?")
      .bind(decision,decision,nowIso(),decision,nowIso()," · Owner action: "+decision+".",id).run();
    await event(db,"withdrawal-decision:"+id+":"+decision,"demo_withdrawal_"+decision,"Owner","Finance & Reconciliation","Owner "+decision+" the fictional £"+Number(row.amount).toFixed(2)+" withdrawal for "+row.customer_name+". This is demo bookkeeping only; no payment was sent.",{withdrawalId:id,amount:Number(row.amount),decision,source:row.source,demoOnly:true});
  }
  else if(action==="competition_creation") {
    if(typeof value!=="boolean") throw new Error("Choose whether competition creation is paused.");
    s.competitionCreationPaused=value;
    await event(db,"competition-creation:"+value+":"+Date.now(),"owner_control","Owner","Competition Operations",value?"Owner paused automatic competition creation. Other departments will continue working.":"Owner resumed automatic competition creation.",{paused:value,demoOnly:true});
  }
  else if(action==="scenario" && ["balanced","quiet","surge","ad_spike"].includes(value)) s.scenario=value;
  else if(action==="speed" && [1,2,4,8].includes(Number(value))) s.speed=Number(value);
  else if(action==="competition_edit") {
    const id=Number(value?.id),title=String(value?.title||"").trim(),prize=String(value?.prize||"").trim(),description=String(value?.description||"").trim(),rules=String(value?.rules||"").trim(),imageUrl=String(value?.image_url||"").trim(),closingDate=String(value?.closing_date||"").trim();
    const prizeValue=roundPrizeDown(value?.prize_value),ticketPrice=Number(value?.ticket_price),ticketLimit=Math.floor(Number(value?.ticket_limit));
    const comp=await db.prepare("SELECT competition_key,ticket_price,ticket_limit,prize_value,financial_json,status FROM pp_demo_competitions WHERE id=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(id).first();
    if(!comp)throw new Error("This proposal is no longer awaiting owner review.");
    if(!title||!prize||!Number.isFinite(prizeValue)||prizeValue<=0||!Number.isFinite(ticketPrice)||ticketPrice<=0||!Number.isInteger(ticketLimit)||ticketLimit<1)throw new Error("Complete the title, prize, prize value, ticket price and ticket limit.");
    if(ticketLimit>1000000)throw new Error("Ticket quantity cannot exceed 1,000,000.");
    const entries=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_entries WHERE competition_key=?").bind(comp.competition_key).first();
    if(Number(entries?.total||0)>0&&(ticketPrice!==Number(comp.ticket_price)||ticketLimit!==Number(comp.ticket_limit)||prizeValue!==Number(comp.prize_value)))throw new Error("Ticket and prize figures can only be changed before simulated sales begin.");
    if(imageUrl&&!/^data:image\/(jpeg|png|webp);base64,/i.test(imageUrl)&&!/^https:\/\//i.test(imageUrl))throw new Error("Use an uploaded photo or a secure https image URL.");
    const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
    const winsResult=await db.prepare("SELECT prize_label,prize_value,emoji FROM pp_demo_instant_wins WHERE competition_key=? ORDER BY id").bind(comp.competition_key).all();
    const existingWins=winsResult.results||[];
    const suppliedWins=Array.isArray(value?.instant_prizes)?value.instant_prizes:null;
    const wins=suppliedWins===null?existingWins:suppliedWins.map((w)=>({prize_label:String(w?.label||"").trim(),prize_value:roundPrizeDown(w?.value),emoji:String(w?.emoji||"🐾")}));
    if(wins.length>250)throw new Error("A competition can have up to 250 instant-win prizes in this builder.");
    if(wins.some(w=>!w.prize_label||w.prize_label.length>120||!Number.isFinite(Number(w.prize_value))||Number(w.prize_value)<=0||Number(w.prize_value)>1000000))throw new Error("Every instant-win prize needs a description and a value greater than £0.");
    const instantPrizeCost=wins.reduce((sum,w)=>sum+roundPrizeDown(w.prize_value||0),0);
    const totalPrizeCost=Number((prizeValue+instantPrizeCost).toFixed(2));
    const assumptions={paymentFeePercent:Number(value?.payment_fee_percent??1.5),perOrderFee:Number(value?.per_order_fee??0.20),averageTicketsPerOrder:Number(value?.average_tickets_per_order??2),marketing:Number(value?.marketing_cost??84),operating:Number(value?.operating_cost??84),pawFundPercent:Number(value?.paw_fund_percent??5)};
    if(Object.values(assumptions).some(n=>!Number.isFinite(n)||n<0)||assumptions.averageTicketsPerOrder<1||assumptions.pawFundPercent>100||assumptions.paymentFeePercent>100)throw new Error("Check the editable fee, cost and Paw Fund assumptions.");
    const forecasts=[0.5,0.7,1].map(sellThrough=>{
      const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
      const orders=Math.max(1,Math.ceil(tickets/assumptions.averageTicketsPerOrder));
      const fees=Number((revenue*assumptions.paymentFeePercent/100+orders*assumptions.perOrderFee).toFixed(2));
      const beforePaw=Number((revenue-totalPrizeCost-fees-assumptions.marketing-assumptions.operating).toFixed(2));
      const pawFund=Number((Math.max(0,beforePaw)*assumptions.pawFundPercent/100).toFixed(2));
      const profit=Number((beforePaw-pawFund).toFixed(2));
      return {sellThrough,tickets,revenue,fees,marketing:assumptions.marketing,operating:assumptions.operating,totalPrizeCost,pawFund,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0};
    });
    const maximumGross=Number((ticketLimit*ticketPrice).toFixed(2));
    const viability=forecasts[1].profit<=0?"RED":forecasts[1].margin>=80?"GREEN":"AMBER";
    const breakEvenTickets=Math.min(ticketLimit,Math.ceil((totalPrizeCost+168)/(ticketPrice*(1-assumptions.paymentFeePercent/100)-assumptions.perOrderFee/assumptions.averageTicketsPerOrder)));
    Object.assign(plan,{maximumGross,mainPrizeCost:prizeValue,instantPrizeCost,totalPrizeCost,assumptions,forecasts,breakEvenTickets,viability,checkedAt:nowIso()});
    const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
    for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
    await db.prepare("DELETE FROM pp_demo_instant_wins WHERE competition_key=?").bind(comp.competition_key).run();
    const winStatements=wins.map((w,i)=>db.prepare("INSERT INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(comp.competition_key,pool[i],w.prize_label,Number(w.prize_value||0),w.emoji||"🐾"));
    if(winStatements.length)await db.batch(winStatements);
    await db.prepare("UPDATE pp_demo_competitions SET title=?,prize=?,prize_value=?,ticket_price=?,ticket_limit=?,description=?,image_url=?,closing_date=?,rules=?,financial_json=? WHERE id=?").bind(title,prize,prizeValue,ticketPrice,ticketLimit,description,imageUrl,closingDate,rules,JSON.stringify(plan),id).run();
    const detail="EDITED COMPETITION FINANCIAL CHECK · "+viability+" at 70% against the 80% target margin. Main prize £"+prizeValue.toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Ticket £"+ticketPrice.toFixed(2)+"; cap "+ticketLimit+"; maximum gross £"+maximumGross.toFixed(2)+". "+forecasts.map(f=>Math.round(f.sellThrough*100)+"% sold ("+f.tickets+") £"+f.revenue.toFixed(2)+" revenue / £"+f.profit.toFixed(2)+" estimated profit / £"+f.pawFund.toFixed(2)+" Paw Fund").join("; ")+". Break-even "+breakEvenTickets+" tickets. Ticket allocation and forecasts recalculated. "+(closingDate?"Proposed closing date: "+closingDate+". ":"")+"Owner must approve. Demo only.";
    const approvalKey=comp.status==="artwork_pending"?"competition-artwork:"+comp.competition_key:"competition:"+comp.competition_key;
    await db.prepare("UPDATE pp_demo_approvals SET title=?,details=? WHERE approval_key=? AND status='pending'").bind(comp.status==="artwork_pending"?"Final artwork approval: "+title:"Approve demo competition proposal: "+title,detail,approvalKey).run();
    await event(db,"competition-edited:"+comp.competition_key+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner edited the proposal and saved its photo and financial details. It remains unpublished pending explicit approval.",{competitionKey:comp.competition_key,demoOnly:true});
  }
  else if(action==="instant_win_emoji") {
    const competitionKey=String(value?.competition_key||""),ticketNumber=Number(value?.ticket_number),emoji=String(value?.emoji||"").trim();
    if(!competitionKey||!Number.isInteger(ticketNumber)||ticketNumber<1||!emoji||emoji.length>12)throw new Error("Enter a valid ticket number and one animal-related emoji.");
    const comp=await db.prepare("SELECT status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
    if(!comp||comp.status!=="awaiting_owner_review")throw new Error("Prize icons can only be edited before a competition is published.");
    const result=await db.prepare("UPDATE pp_demo_instant_wins SET emoji=? WHERE competition_key=? AND ticket_number=? AND status='available'").bind(emoji,competitionKey,ticketNumber).run();
    if(result.meta?.changes!==1)throw new Error("That instant-win ticket could not be updated.");
    await event(db,"instant-win-icon:"+competitionKey+":"+ticketNumber+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner changed the animal icon for instant-win ticket #"+ticketNumber+".",{competitionKey,ticketNumber,emoji,demoOnly:true});
  }
  else if(action==="approval") {
    const id=Number(value?.id);
    const decision=value?.decision;
    if(!Number.isInteger(id)||id<=0||!["approved","rejected"].includes(decision)) throw new Error("Choose a valid approval decision.");
    const existing=await db.prepare("SELECT id,approval_key,category,title,status FROM pp_demo_approvals WHERE id=?").bind(id).first();
    if(!existing) throw new Error("That approval could not be found.");
    if(existing.status!=="pending") throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const proposal=await db.prepare("SELECT title,prize,prize_value,ticket_price,ticket_limit,image_url,status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
      if(!proposal||proposal.status!=="artwork_pending") throw new Error("This competition is not waiting for final artwork approval.");
      if(!proposal.image_url) throw new Error("Creative Studio must add and save the competition artwork before final approval.");
      if(!proposal.title||!proposal.prize||Number(proposal.prize_value)<=0||Number(proposal.ticket_price)<=0||Number(proposal.ticket_limit)<=0) throw new Error("Complete all competition details before final approval.");
    }
    const decidedAt=nowIso();
    const eventKey="approval:"+id+":"+decision;
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_approvals SET status=?,decided_at=? WHERE id=? AND status='pending'").bind(decision,decidedAt,id),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_approvals WHERE id=? AND status=? AND decided_at=?")
        .bind(eventKey,"owner_approval","Owner",existing.category,"Owner "+decision+" the demo-only request: "+existing.title,JSON.stringify({approvalId:id,decision,demoOnly:true}),decidedAt,id,decision,decidedAt)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_proposal"){
      const competitionKey=existing.approval_key.slice("competition:".length);
      const proposal=await db.prepare("SELECT title FROM pp_demo_competitions WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).first();
      if(!proposal) throw new Error("This competition proposal is no longer awaiting review.");
      await db.prepare("UPDATE pp_demo_competitions SET status='artwork_pending',published_at=NULL WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition-artwork:"+competitionKey,"competition_artwork","Final artwork approval: "+proposal.title,"The proposal has passed its initial review. Prepare the final image and customer-facing presentation in Creative Studio, save it, preview the finished competition, then give final approval. It remains hidden from the public website and excluded from sales and finance until this second approval. DEMO ONLY.","pending",decidedAt).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("creative-studio:"+competitionKey,"website","Prepare competition artwork and mobile preview","queued","high",proposal.title+" · Waiting for owner artwork preparation and final approval. Not published.",decidedAt,decidedAt).run();
      await event(db,"competition-artwork-stage:"+competitionKey,"owner_approval","Owner","Creative Studio","Initial proposal accepted. The competition has moved to artwork preparation and remains unpublished until final owner approval.",{competitionKey,demoOnly:true,approvalRequired:true});
    } else if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const result=await db.prepare("UPDATE pp_demo_competitions SET status='owner_approved_demo',published_at=? WHERE competition_key=? AND status='artwork_pending'").bind(decidedAt,competitionKey).run();
      if(result.meta?.changes!==1) throw new Error("This competition has already moved on or is no longer awaiting final approval.");
      await createSocialPack(db,competitionKey,decidedAt);
      await db.prepare("UPDATE pp_demo_tasks SET status='completed',details=details||' · Owner gave final approval and the demo competition was published.',updated_at=? WHERE task_key=?").bind(decidedAt,"creative-studio:"+competitionKey).run();
      await event(db,"competition-published:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner gave final approval after artwork preparation. The fictional competition is now published in the demo storefront.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='scheduled_demo' WHERE campaign_key=? AND status='awaiting_content_approval'").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='approved_demo',updated_at=? WHERE campaign_key=? AND status='awaiting_owner_approval'").bind(decidedAt,campaignKey).run();
      await event(db,"social-approved:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner approved the exact demo content pack. Posts are queued for the mock feed; no external platform will be contacted.",{campaignKey,demoOnly:true});
    } else if(decision==="rejected"&&(existing.category==="competition_proposal"||existing.category==="competition_artwork")){
      const prefix=existing.category==="competition_artwork"?"competition-artwork:":"competition:";
      const competitionKey=existing.approval_key.slice(prefix.length);
      await db.prepare("UPDATE pp_demo_competitions SET status='rejected',published_at=NULL WHERE competition_key=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(competitionKey).run();
      await db.prepare("UPDATE pp_demo_approvals SET status='rejected',decided_at=? WHERE approval_key=? AND status='pending'").bind(decidedAt,existing.category==="competition_artwork"?"competition:"+competitionKey:"competition-artwork:"+competitionKey).run();
      await event(db,"competition-rejected:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner rejected the fictional competition at its current approval stage. It was not published.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='rejected' WHERE campaign_key=?").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='rejected',updated_at=? WHERE campaign_key=?").bind(decidedAt,campaignKey).run();
      await event(db,"social-rejected:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner rejected the demo content pack. Nothing was published in the mock feed.",{campaignKey,demoOnly:true});
    }
    return s;
  }
  else if(action==="paw_contribution") {
    const amount=Number(value);
    if(!Number.isFinite(amount)||amount<=0) throw new Error("Enter a contribution greater than £0.");
    const rounded=Math.round(amount*100)/100;
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the Paw Fund contribution.");
    const eventKey="manual-paw-fund:"+requestId;
    const alreadyRecorded=await db.prepare("SELECT id FROM pp_demo_events WHERE event_key=?").bind(eventKey).first();
    if(alreadyRecorded) return s;
    const current=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    const expectedState=current?.state_json;
    if(expectedState!==JSON.stringify(s)) throw new Error("The demo figures changed. Refresh the dashboard and try again.");
    const available=Math.max(0,Math.round(Number(s.operatingResult||0)*100)/100);
    if(rounded>available) throw new Error("That is more than the available simulated profit. You can contribute up to "+available.toFixed(2)+".");
    s.operatingResult=Math.round((available-rounded)*100)/100;
    s.pawFund=Math.round((Number(s.pawFund||0)+rounded)*100)/100;
    s.manualPawFund=Math.round((Number(s.manualPawFund||0)+rounded)*100)/100;
    s.lastPawContributionRequestId=requestId;
    const recordedAt=nowIso();
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_state SET state_json=?,updated_at=? WHERE id=1 AND state_json=?").bind(JSON.stringify(s),recordedAt,expectedState),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_state WHERE id=1 AND json_extract(state_json,'$.lastPawContributionRequestId')=?")
        .bind(eventKey,"paw_fund_contribution","Owner","Mission Paw Fund","Owner added £"+rounded.toFixed(2)+" from simulated operating profit to Mission Paw Fund.",JSON.stringify({amount:rounded,source:"manual_profit_contribution",demoOnly:true}),recordedAt,requestId)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("The demo figures changed before the contribution was recorded. Refresh and try again.");
    return s;
  }
  else if(action==="create_extra_competition") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start the demo before creating an extra competition draft.");
    const created=await ensureNextCompetitionDraft(db,s,true);
    if(!created) throw new Error("An extra competition draft could not be created. Check the competition queue.");
    await event(db,"owner-extra-competition:"+created,"owner_control","Owner","Competition Operations","Owner requested one additional competition draft.",{competitionKey:created,demoOnly:true});
  }
  else if(action==="visit") s.lastVisitAt=nowIso();
  else if(action==="advance") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start or resume the demo before advancing simulated time.");
    return await demoTick(db,"manual");
  }
  else if(action==="reset") {
    await db.prepare("DELETE FROM pp_demo_withdrawals").run();await db.prepare("DELETE FROM pp_demo_robot_controls").run();await db.prepare("DELETE FROM pp_demo_events").run();await db.prepare("DELETE FROM pp_demo_tasks").run();await db.prepare("DELETE FROM pp_demo_approvals").run();await db.prepare("DELETE FROM pp_demo_winners").run();await db.prepare("DELETE FROM pp_demo_orders").run();await db.prepare("DELETE FROM pp_demo_customers").run();await db.prepare("DELETE FROM pp_demo_entries").run();await db.prepare("DELETE FROM pp_demo_posts").run();await db.prepare("DELETE FROM pp_demo_campaigns").run();await db.prepare("DELETE FROM pp_demo_instant_wins").run();await db.prepare("DELETE FROM pp_demo_competitions").run();await db.prepare("DELETE FROM pp_demo_state").run();
    const fresh=await getState(db);
    fresh.competitionCreationPaused=true;fresh.ownerStarted=false;fresh.status="paused";fresh.startedAt=null;fresh.lastTickAt=null;fresh.trialEndsAt=null;
    await saveState(db,fresh);
    await event(db,"seed:zero-start:"+Date.now(),"system","Business Director","All departments","The demo has been reset to zero. Press Start demo to prepare your first pre-made competition for owner approval.",{demo:true,zeroStart:true,competitionCreationPaused:true});
    return fresh;
  } else throw new Error("Unsupported demo control.");
  await saveState(db,s);
  await event(db,"control:"+action+":"+Date.now(),"owner_control","Owner","Demo Business","Owner changed demo setting: "+action,{value});
  return s;
}
export function demoBusinessPage() {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#173F38"><title>Paws &amp; Prizes | Demo Business HQ</title>
<style>
:root{color-scheme:dark;--bg:#12342F;--panel:#173F38;--line:#315F56;--blue:#70B7AA;--cyan:#B9DCD1;--gold:#D6B15C;--text:#FFF9EC;--muted:#D2DFD5;--green:#8bd5ad;--amber:#f2d18b}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -15%,#123c67 0,#173F38 48%,#040b15 100%);color:var(--text);font:14px/1.5 system-ui,-apple-system,Segoe UI,Arial}.wrap{max-width:1450px;margin:auto;padding:16px}.top,.between,.controls,.robot{display:flex;align-items:center;justify-content:space-between;gap:10px}.top{margin-bottom:15px}.brand{font-weight:900;letter-spacing:1px}.brand small{display:block;color:var(--gold);font-size:10px}.pill{border:1px solid #267b5d;background:#09271f;color:#8df0c5;border-radius:99px;padding:7px 11px;font-size:10px;font-weight:900}.warning{border:1px solid #8c692d;background:#2b2418;color:#ffe2a4;padding:12px;border-radius:12px;margin-bottom:13px;font-size:12px}.hero,.panel,.metric{border:1px solid var(--line);background:linear-gradient(145deg,#0d2038,#091729);border-radius:15px;padding:15px}.hero{background:linear-gradient(115deg,#102d4b,#0a1a30 62%,#102943);margin-bottom:13px}.eyebrow{color:var(--cyan);font-size:10px;font-weight:800;letter-spacing:2px}h1{font-size:clamp(24px,4vw,36px);margin:4px 0}.muted,small{color:var(--muted)}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}.metric span{font-size:10px;color:var(--muted);text-transform:uppercase}.metric strong{display:block;font-size:clamp(20px,3vw,28px);margin:5px 0}.cols{display:grid;grid-template-columns:1.05fr .95fr;gap:12px}.panel h2{font-size:16px;margin:0 0 10px}.robot{justify-content:flex-start;padding:10px 0;border-top:1px solid #1a3550}.robot:first-of-type{border:0}.avatar{width:38px;height:38px;border-radius:12px;background:#153654;display:grid;place-items:center;font-size:20px;flex-shrink:0;overflow:hidden}.avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block}.robot .info{flex:1;min-width:0}.robot b{font-size:12px}.robot small{display:block;font-size:10px}.role-details{margin-top:5px;font-size:10px;color:#b9cde2}.role-details summary{cursor:pointer;color:#78d8ff;font-weight:700;padding:3px 0}.role-details h4{font-size:10px;color:#f4d38b;margin:9px 0 3px}.role-details ul{margin:3px 0 5px;padding-left:17px}.role-details li{margin:3px 0}.role-tier{padding:7px 8px;border:1px solid #254663;border-radius:8px;margin:5px 0;background:#091a2d}.role-tier strong{display:block;margin-bottom:3px}.status{font-size:9px;color:#8df0c5;background:#103b31;padding:4px 7px;border-radius:99px}.feed{display:grid;gap:8px}.event{padding:9px 10px;border:1px solid #1a3b5b;background:#0a1b30;border-radius:10px;font-size:11px;color:#b6cce0}.event b{display:block;color:#eff7ff}.btn,select{background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px 11px;border-radius:9px;font-weight:700}.btn.primary{background:linear-gradient(135deg,#f7d98e,#b98534);color:#17202b;border-color:var(--gold)}.btn:disabled{opacity:.5}.controls{justify-content:flex-start;flex-wrap:wrap;margin-top:12px}
.fine{font-size:10px;color:#829bb4;margin-top:12px}
@keyframes robotFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes corePulse{0%,100%{box-shadow:0 0 0 0 #70B7AA33,0 0 18px #70B7AA22}50%{box-shadow:0 0 0 12px #70B7AA00,0 0 30px #70B7AA77}}
@keyframes signalTravel{0%{stroke-dashoffset:100;opacity:.2}50%{opacity:1}100%{stroke-dashoffset:0;opacity:.2}}
@keyframes nodeBlink{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes dataGlow{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 16px #B9DCD188}}
.website-screen{margin:12px 0;overflow:hidden}.site-preview-shell{border:1px solid #315879;border-radius:13px;overflow:hidden;background:#f7f5ef;color:#203047}.site-preview-nav{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 15px;background:#fff;color:#18324b;font-size:11px;font-weight:900;letter-spacing:.5px}.site-preview-nav span{font-size:8px;color:#52667b;letter-spacing:0}.site-preview-hero{padding:18px 17px;background:linear-gradient(115deg,#e8f2ec,#f7ead8);color:#203047}.site-preview-hero .eyebrow{color:#557b68}.site-preview-hero h2{font-size:clamp(19px,3vw,27px);max-width:540px;margin:6px 0}.site-preview-hero p{font-size:11px;color:#536477;margin:0 0 10px}.site-preview-tag{display:inline-block;border:1px solid #b5c6bb;background:#e8f1e9;color:#315d48;border-radius:99px;padding:5px 8px;font-size:8px;font-weight:900;letter-spacing:.5px}.site-preview-content{padding:14px}.site-preview-content h3{font-size:16px;color:#203047}.site-preview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.site-comp-card{background:#fff;border:1px solid #e0e5e2;border-radius:11px;overflow:hidden;color:#203047;min-width:0}.site-comp-art{height:74px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#fff8e9,#dcebe3);font-size:34px}.site-comp-body{padding:10px}.site-comp-body strong{display:block;font-size:12px;line-height:1.3}.site-comp-body p{font-size:10px;color:#637184;margin:5px 0}.site-comp-meta{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:8px;padding-top:7px;border-top:1px solid #edf0ed;font-size:9px;color:#536477}.site-comp-state{display:inline-block;border-radius:99px;padding:4px 6px;background:#fff0d8;color:#80551b;font-size:8px;font-weight:900}.site-comp-state.approved{background:#e2f3e9;color:#286345}.site-comp-state.rejected{background:#fbe7e7;color:#963d3d}.site-preview-empty{grid-column:1/-1;padding:18px;text-align:center;border:1px dashed #c7d3cb;border-radius:9px;color:#637184;font-size:11px}.site-preview-price{font-weight:900;color:#244c3d}.site-preview-foot{font-size:8px;color:#7a8793;margin-top:7px}@media(max-width:480px){.site-preview-nav span{display:none} .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.site-preview-hero{padding:15px}.site-comp-art{height:58px}}.network{position:relative;overflow:hidden;min-height:240px;background:radial-gradient(ellipse at center,#123455 0,#091a2d 60%,#071526 100%);border:1px solid #315F56;border-radius:15px;padding:15px;margin:12px 0}
.network:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#28527422 1px,transparent 1px),linear-gradient(90deg,#28527422 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(to bottom,black,transparent)}
.network-head{position:relative;z-index:1;display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:14px}
.network-stage{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:stretch;padding:12px 8px 20px;background:linear-gradient(180deg,#0a1c2d55 0%,#0b2036aa 72%,#071321dd 100%);border:1px solid #28527488;border-radius:14px;box-shadow:inset 0 -22px 35px #020b16aa}
.net-node{--bot-accent:#53c8f2;position:relative;min-width:0;min-height:150px;text-align:center;border:1px solid color-mix(in srgb,var(--bot-accent) 60%,#17334a);background:linear-gradient(155deg,#142e48f2,#081727f5);border-radius:14px 14px 9px 9px;padding:10px 9px 12px;box-shadow:inset 0 1px #ffffff12,0 12px 22px #0005;animation:nodeBlink 3.2s ease-in-out infinite;transition:border-color .25s,transform .25s,box-shadow .25s;overflow:hidden}
.net-node:before{content:"";position:absolute;left:10%;right:10%;bottom:5px;height:5px;border-radius:5px;background:linear-gradient(90deg,#183d58,var(--bot-accent),#183d58);box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 65%,transparent)}
.net-node:after{content:"";display:block;height:34px;margin:8px 2px 0;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#275778);border-radius:6px;background:linear-gradient(90deg,#071a2b,#102f49 48%,#071a2b);box-shadow:inset 0 0 16px color-mix(in srgb,var(--bot-accent) 25%,transparent),0 0 10px #020b16}
.net-node.working{transform:translateY(-3px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 38%,transparent),inset 0 1px #ffffff22}
.net-node:nth-child(2n){animation-delay:.7s}.net-node:nth-child(3n){animation-delay:1.3s}
.net-avatar{width:48px;height:48px;margin:0 auto 5px;display:flex;align-items:center;justify-content:center;font-size:30px;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#24415a);border-radius:15px 15px 11px 11px;background:radial-gradient(circle at 50% 20%,color-mix(in srgb,var(--bot-accent) 30%,#17334a),#081827 76%);animation:robotFloat 2.8s ease-in-out infinite;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--bot-accent) 50%,transparent))}
.net-node b{display:block;width:100%;font-size:10px;line-height:1.25;color:#f1f8ff;white-space:normal;overflow-wrap:anywhere;margin:2px auto 3px;padding:4px 3px;border:1px solid color-mix(in srgb,var(--bot-accent) 50%,#24415a);border-radius:5px;background:#061625;box-shadow:inset 0 0 10px color-mix(in srgb,var(--bot-accent) 12%,transparent)}
.net-node small{display:block;font-size:8px;color:#79dfbd}.net-node.working{border-color:var(--bot-accent);box-shadow:0 0 18px color-mix(in srgb,var(--bot-accent) 32%,transparent)}.net-node.queued{border-style:dashed;opacity:.88}.net-node.completed{border-color:#55b98a}.net-task{color:#d0e4f4!important;white-space:normal;overflow-wrap:anywhere;line-height:1.3;margin-top:4px!important}.net-duty{display:block;color:#80a9c6!important;font-size:7px!important;text-transform:uppercase;letter-spacing:.5px;margin-top:3px}
.net-node:nth-child(1){--bot-accent:#9a8cff}.net-node:nth-child(2){--bot-accent:#ffbf69}.net-node:nth-child(3){--bot-accent:#70d6b2}.net-node:nth-child(4){--bot-accent:#ff8f9b}.net-node:nth-child(5){--bot-accent:#8bc8ff}.net-node:nth-child(6){--bot-accent:#f3a7e8}.net-node:nth-child(7){--bot-accent:#75dfdf}.net-node:nth-child(8){--bot-accent:#f2d16d}.net-node:nth-child(9){--bot-accent:#a6db83}.net-node:nth-child(10){--bot-accent:#ffad7a}.net-node:nth-child(11){--bot-accent:#8fbcff}.net-node:nth-child(12){--bot-accent:#d3a5ff}
.net-core{position:relative;z-index:2;width:116px;margin:12px auto 0;border:1px solid #3d9ad0;border-radius:15px;background:#102f4c;padding:10px;text-align:center;animation:corePulse 2.4s infinite}
.net-core strong{display:block;font-size:10px}.net-core span{font-size:8px;color:#8ddcff}
.signal{position:absolute;left:7%;right:7%;top:54%;width:86%;height:40px;z-index:0;overflow:visible}
.signal path{fill:none;stroke:#4acbff;stroke-width:2;stroke-dasharray:7 12;animation:signalTravel 2.8s linear infinite}
.metric strong.updated{animation:dataGlow .9s ease}

/* Mission-control room treatment */
.network{min-height:500px;padding:16px;background:radial-gradient(ellipse at 50% 0%,#1d5276 0,#102d49 38%,#071727 100%);box-shadow:inset 0 0 65px #020b16aa,0 14px 32px #0004}
.network:before{background-image:linear-gradient(#5eb8e622 1px,transparent 1px),linear-gradient(90deg,#5eb8e622 1px,transparent 1px);background-size:34px 34px;opacity:.55}
.network:after{content:"";position:absolute;left:0;right:0;bottom:0;height:23%;background:linear-gradient(180deg,#0a2030aa,#06111eee);border-top:1px solid #2c6684;transform:perspective(220px) rotateX(8deg);transform-origin:bottom;pointer-events:none}
.network-head{padding:11px 13px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(110deg,#0b263eeF,#174765eF);box-shadow:0 0 24px #29b9ff20}
.network-head b{font-size:14px;letter-spacing:.3px;color:#e7f8ff}
.network-stage{gap:14px;perspective:900px}
.net-node{z-index:1;min-height:142px;padding:12px 10px 10px;background:linear-gradient(155deg,#17415fee 0%,#0b2239f5 68%,#071a2cf5 100%);border:1px solid #39789a;border-radius:14px;box-shadow:inset 0 1px #ffffff18,0 12px 20px #0005;overflow:hidden}
.net-node:after{height:34px;margin-top:12px;border:1px solid #3b8db3;border-radius:6px;background:repeating-linear-gradient(90deg,transparent 0 13px,#2aa9dc22 14px 15px),linear-gradient(90deg,#061522,#174765 48%,#061522);box-shadow:inset 0 0 16px #23baff44,0 0 12px #1fa9e522}
.net-node:before{bottom:5px;width:35px;height:4px;background:#5eb6d8;box-shadow:0 0 8px #3bc6ff88}
.net-node.working{border-color:#69d8ff;box-shadow:0 0 25px #20bfff55,inset 0 1px #ffffff22}
.net-avatar{font-size:31px;margin-right:7px;filter:drop-shadow(0 0 9px #72dcff88)}
.net-node b{font-size:11px;color:#f0faff}
.net-node small{font-size:9px}
.net-task{display:block;margin-top:4px;max-width:100%}
.net-core{width:min(250px,80%);padding:13px 18px;margin:18px auto 2px;border-color:#62cfff;background:linear-gradient(120deg,#123b59,#0b233a);box-shadow:0 0 30px #21baff35}
.hq-wall{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0 14px;padding:10px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(120deg,#061522ee,#123653ee);box-shadow:inset 0 0 20px #1e9bd522,0 8px 18px #0004}
.hq-wall-item{min-width:0;padding:7px 8px;border:1px solid #245474;border-radius:8px;background:#0b2136;color:#91b9d1}
.hq-wall-item span{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.7px}
.hq-wall-item strong{display:block;margin-top:4px;font-size:13px;color:#dff7ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:600px){.network{min-height:0;padding:10px}.network-head{align-items:flex-start}.network-head b{font-size:12px}.network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.net-node{min-height:132px;padding:9px 8px}.net-avatar{font-size:27px}.hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px}.hq-wall-item strong{font-size:12px}.net-core{margin-top:14px}}
@media(min-width:1100px){.network{padding:22px}.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.net-node{min-height:156px;padding:14px}.net-avatar{font-size:36px}.net-node b{font-size:12px}.hq-wall{gap:12px;padding:14px}.hq-wall-item{padding:10px 12px}.hq-wall-item span{font-size:9px}.hq-wall-item strong{font-size:16px}}

.robot .avatar{animation:robotFloat 3s ease-in-out infinite}
@media(max-width:760px){.network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.network{padding:11px}.net-node{min-height:105px;padding:8px 7px}.net-avatar{font-size:21px}.net-node b{font-size:9px;max-width:calc(100% - 32px)}.signal{top:60%}}@media(max-width:390px){.network-stage{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.net-node,.net-avatar,.net-core,.signal path,.robot .avatar,.metric strong.updated{animation:none!important;transition:none!important}}.list{font-size:11px;color:#bdd1e5;padding:8px 0;border-top:1px solid #1a3550}.list:first-of-type{border:0}@media(max-width:760px){.metrics{grid-template-columns:repeat(2,1fr)}.cols{grid-template-columns:1fr}.wrap{padding:12px}.top{align-items:flex-start}.top .controls{margin:0}}

/* Paws & Prizes responsive mission-control shell: portrait phone / panoramic desktop */
body{background:radial-gradient(ellipse at 50% -10%,#194d78 0,#07182d 48%,#030914 100%)}
.wrap{max-width:1600px;padding:18px 22px 34px}
.top{position:sticky;top:0;z-index:20;padding:12px 18px;margin:0 -22px 16px;background:linear-gradient(100deg,#07172beF,#102e4eef);border-bottom:1px solid #347eae;box-shadow:0 8px 28px #0007;backdrop-filter:blur(16px)}
.brand{font-size:20px;letter-spacing:.2px}.brand small{font-size:10px;color:#8edfff;letter-spacing:1.5px}
.top:after{content:"HQ   ◈   COMPETITIONS   ◈   ANALYTICS   ◈   TEAM   ◈   PAW FUND   ◈   SETTINGS";color:#c4eaff;font-size:10px;font-weight:900;letter-spacing:1px;margin:auto}
.top .controls{margin-left:auto}
.hero{position:relative;overflow:hidden;border-color:#3389c5;background:linear-gradient(115deg,#0d3156,#10284a 56%,#251e50);box-shadow:0 0 28px #168dff35,inset 0 1px #ffffff22;padding:20px 22px}
.hero:after{content:"🐾";position:absolute;right:24px;top:4px;font-size:68px;color:#55d8ff;opacity:.15;text-shadow:0 0 25px #28aaff}
.hero h1{font-size:clamp(24px,3vw,34px)}
.metrics{gap:10px}.metric{border-color:#2d6e9a;background:linear-gradient(145deg,#102e4d,#081b31);box-shadow:inset 0 1px #ffffff15,0 8px 20px #0003}.metric strong{color:#e9faff}
.network{border:1px solid #3988b5;box-shadow:inset 0 0 80px #061020aa,0 14px 32px #0005}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.net-node{min-height:170px;border-radius:17px 17px 9px 9px;background:linear-gradient(155deg,#19466a,#0a1d34 75%);box-shadow:0 12px 25px #0008,inset 0 1px #ffffff25}
.net-avatar{width:66px;height:66px;font-size:42px;border-radius:22px 22px 15px 15px;background:radial-gradient(circle at 50% 20%,#4f91bd,#102e4b 76%)}
.net-node b{font-size:12px;padding:6px 4px;border-radius:7px;box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 30%,transparent)}
.net-node:after{height:42px;background:repeating-linear-gradient(90deg,transparent 0 18px,#35c8ff22 19px 20px),linear-gradient(90deg,#061522,#1a5276 48%,#061522);box-shadow:inset 0 0 20px #23baff55,0 0 15px #1fa9e544}
.hq-wall{padding:15px;gap:12px;background:linear-gradient(110deg,#06182bea,#123d5eee);box-shadow:0 0 25px #26baff25}
.hq-wall-item{padding:12px;border-color:#347ca6;background:#061a2c}.hq-wall-item strong{font-size:18px;color:#5de2ff}
.panel{border-color:#285f86;box-shadow:0 10px 25px #0003,inset 0 1px #ffffff12}
.site-preview-shell{box-shadow:0 8px 25px #0004}
.mobile-bottom-nav{display:none}
.desktop-alert-strip{display:none}
@media(min-width:1100px){
 .wrap{padding-left:28px;padding-right:28px}
 .top:after{display:block;text-align:center}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
 .network{min-height:680px;padding:22px}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;padding:22px 18px 30px}
 .net-node{min-height:185px}
 .net-avatar{width:76px;height:76px;font-size:48px}
 .cols{grid-template-columns:1.1fr .9fr}
}
@media(max-width:760px){
 body{padding-bottom:76px}
 .wrap{padding:0 12px 24px}
 .top{margin:0 -12px 12px;padding:13px 14px}
 .top:after{display:none}
 .brand{font-size:16px}.brand small{font-size:8px}
 .top .controls .btn{display:none}
 .warning{font-size:10px;padding:9px;margin-bottom:9px}
 .hero{padding:15px;border-radius:16px;margin-bottom:10px}
 .hero h1{font-size:22px}
 .hero:after{font-size:48px;right:12px}
 .hero .controls{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}.hero .controls .btn{display:block!important;width:100%;min-width:0}.hero .controls #reset{grid-column:1/-1;background:linear-gradient(135deg,#7b2534,#4d1722);border:1px solid #e28b9a;color:#fff;font-weight:900;min-height:44px}
 .metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}
 .metric{padding:10px;border-radius:12px}
 .metric span{font-size:8px;letter-spacing:.3px}
 .metric strong{font-size:19px;margin:3px 0}
 .network{padding:11px;margin:10px 0;border-radius:17px;min-height:0}
 .network-head{margin-bottom:9px;padding:9px}
 .network-head b{font-size:11px}
 .network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:9px 7px 14px}
 .net-node{min-height:142px;padding:9px 7px}
 .net-avatar{width:54px;height:54px;font-size:34px}
 .net-node b{font-size:10px}
 .net-node small{font-size:8px}
 .hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px;margin:8px 0}
 .hq-wall-item{padding:8px}.hq-wall-item span{font-size:7px}.hq-wall-item strong{font-size:14px}
 .net-core{margin-top:10px}
 .cols{grid-template-columns:1fr;gap:9px}
 .panel{padding:12px;border-radius:14px}
 .website-screen{margin:9px 0}
 .site-preview-nav{padding:9px}.site-preview-hero{padding:13px}
 .site-preview-content{padding:10px}
 .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .mobile-bottom-nav{position:fixed;z-index:50;display:grid;grid-template-columns:repeat(4,1fr);left:0;right:0;bottom:0;padding:8px 5px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#0b2341f5,#061329f8);border-top:1px solid #3286b5;box-shadow:0 -8px 28px #0008;backdrop-filter:blur(16px)}
 .mobile-bottom-nav a{color:#b8d8f1;text-decoration:none;text-align:center;font-size:9px;font-weight:800;padding:5px 2px}
 .mobile-bottom-nav a span{display:block;font-size:19px;line-height:1.3;color:#63d9ff}
 .mobile-bottom-nav a:active{color:#fff}
}
@media(max-width:390px){
 .metric strong{font-size:17px}
 .net-node{min-height:132px}
 .net-avatar{width:48px;height:48px;font-size:30px}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}

/* Phone HQ: fit the essential command view into one compact screen */
.phone-alert{display:none}
.phone-overview{display:none}
@media(max-width:760px){
 .phone-alert{display:flex;align-items:center;gap:9px;margin:8px 0;padding:9px 11px;border:1px solid #ed9ec8;border-radius:13px;background:linear-gradient(100deg,#ffe4f0,#ffd0e5);color:#26162b;box-shadow:0 4px 16px #0004}
 .phone-alert .bell{font-size:23px;flex:0 0 auto}
 .phone-alert .alert-copy{min-width:0;flex:1}
 .phone-alert strong{display:block;font-size:12px;line-height:1.2}
 .phone-alert small{display:block;color:#68445c;font-size:9px;line-height:1.2;margin-top:2px}
 .phone-alert a{background:#4c22bd;color:white;text-decoration:none;font-size:10px;font-weight:900;padding:8px 11px;border-radius:9px;white-space:nowrap}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:8px 0}
 .phone-overview article{min-width:0;text-align:center;padding:8px 3px;border:1px solid #2874a3;border-radius:10px;background:linear-gradient(145deg,#102d4b,#07182c);box-shadow:inset 0 1px #ffffff18}
 .phone-overview span{display:block;font-size:7px;color:#9bc9e5;text-transform:uppercase;letter-spacing:.2px;white-space:nowrap}
 .phone-overview strong{display:block;font-size:13px;line-height:1.25;color:#f4fbff;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .metrics{display:none}
 .hero{margin-bottom:8px;padding:11px 13px}
 .hero .eyebrow{font-size:8px;letter-spacing:1px}
 .hero h1{font-size:17px;margin:1px 0}
 .hero .muted{font-size:9px}
 .hero:after{font-size:34px;top:0;right:9px}
 .network{margin:8px 0;padding:8px 8px 10px;min-height:0}
 .network-head{margin-bottom:6px;padding:6px 8px}
 .network-head .eyebrow{font-size:7px;letter-spacing:1px}
 .network-head b{font-size:10px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:6px 5px 10px}
 .net-node{min-height:93px;padding:5px 4px 7px;border-radius:10px}
 .net-avatar{width:36px;height:36px;font-size:24px;margin-bottom:2px;border-radius:12px}
 .net-node b{font-size:8px;line-height:1.1;padding:3px 2px;margin:1px auto 2px}
 .net-node small{font-size:7px;line-height:1.15}
 .net-duty{font-size:6px!important;margin-top:1px}
 .net-task{font-size:7px!important;line-height:1.1;margin-top:2px!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{display:none}
 .net-core{display:none}
 .network .signal{display:none}
 .network-head #networkPulse{font-size:7px;padding:4px 6px}
 .mobile-bottom-nav a span{font-size:17px}
 .website-screen{margin-top:10px}
}

/* OWNER-FACING HQ REDESIGN: compact command strip and individual robot workstations. */
:root{--gold:#f6d45f;--blue:#2b9fe8}
.wrap{max-width:1600px;padding:clamp(9px,1.5vw,18px)}
.top{margin-bottom:8px}
.warning{padding:8px 11px;margin-bottom:8px;font-size:10px}
.hero{padding:11px 14px;margin-bottom:8px;border-color:#7b6a38;background:linear-gradient(105deg,#173957,#205249 65%,#3a321d)}
.hero h1{font-size:clamp(19px,2.4vw,27px);margin:2px 0}
.metrics{gap:7px;margin:8px 0}
.metric{padding:9px 11px;border-radius:12px}
.metric span{font-size:9px}.metric strong{font-size:clamp(17px,2vw,23px);margin:2px 0}
.network{min-height:0;padding:10px;margin:8px 0;background:radial-gradient(ellipse at 50% 0%,#1b5275,#0a2037 65%,#071321);border-color:#5c8ba0}
.network-head{margin-bottom:7px;padding:7px 9px}
.network-head b{font-size:13px}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:8px}
.net-node{min-height:118px;padding:7px 6px 9px;border-radius:12px}
.net-avatar{width:43px;height:43px;margin:0 auto 3px;border-radius:13px;background:linear-gradient(145deg,#d6e9f5,#739ab8 55%,#1c4567);border:2px solid var(--bot-accent);font-size:0;position:relative;filter:drop-shadow(0 3px 8px #0008)}
.net-avatar:before{content:"";position:absolute;left:9px;right:9px;top:9px;height:24px;border-radius:9px 9px 12px 12px;background:linear-gradient(145deg,#edf8ff,#9abbd1);border:1px solid #dff5ff}
.net-avatar:after{content:"•  •";position:absolute;left:0;right:0;top:12px;text-align:center;letter-spacing:3px;font-size:14px;font-weight:1000;color:#123653;text-shadow:0 8px 0 #123653}
.net-node b{font-size:9px;padding:3px 2px;margin:2px auto}
.net-node small{font-size:8px}
.net-duty{font-size:6px!important;margin-top:2px}
.net-task{font-size:8px!important;line-height:1.15}
.net-node:after{height:15px;margin-top:5px}
.net-node:before{height:3px}
.net-core{display:none}
.hq-wall{margin:7px 0;padding:6px;gap:5px}
.hq-wall-item{padding:5px 6px}.hq-wall-item strong{font-size:11px}
.cols{gap:8px}
.panel{padding:11px;border-radius:12px}
.panel h2{font-size:14px;margin-bottom:7px}
.robot{padding:7px 0}
.fine{font-size:9px;margin-top:7px}
@media(max-width:700px){
 .wrap{padding:7px 8px 84px}
 .top{gap:5px;margin-bottom:6px}
 .brand{font-size:13px}.brand small{font-size:8px}
 .top .controls{gap:5px}.top .btn{padding:7px 8px;font-size:10px}
 .warning{font-size:9px;padding:6px 8px;margin-bottom:6px}
 .hero{padding:8px 10px;margin-bottom:6px}.hero h1{font-size:18px}
 .eyebrow{font-size:8px;letter-spacing:1px}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:6px 0}
 .metric{padding:7px 6px;border-radius:9px}
 .metric span{font-size:7px;line-height:1.15;display:block}
 .metric strong{font-size:14px;margin:2px 0;white-space:nowrap}
 .network{padding:7px;margin:6px 0;border-radius:12px}
 .network-head{padding:5px 6px;margin-bottom:5px}.network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:5px}
 .net-node{min-height:96px;padding:5px 4px 7px;border-radius:9px}
 .net-avatar{width:34px;height:34px;border-radius:10px}
 .net-avatar:before{left:7px;right:7px;top:7px;height:19px;border-radius:7px 7px 9px 9px}
 .net-avatar:after{top:9px;font-size:11px;letter-spacing:2px;text-shadow:0 6px 0 #123653}
 .net-node b{font-size:8px;line-height:1.1;padding:2px 1px}
 .net-node small{font-size:7px}
 .net-duty{font-size:5px!important;letter-spacing:0}
 .net-task{font-size:7px!important;line-height:1.05;margin-top:2px!important}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:4px;margin:5px 0}
 .hq-wall-item{padding:4px}.hq-wall-item span{font-size:6px;letter-spacing:0}.hq-wall-item strong{font-size:9px}
 .cols{grid-template-columns:1fr;gap:7px}
 .panel{padding:9px;margin:7px 0}
 .panel h2{font-size:12px}
 .mobile-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;justify-content:space-around;gap:3px;padding:7px 4px calc(7px + env(safe-area-inset-bottom));background:#173F38f2;border-top:1px solid #34516c;backdrop-filter:blur(12px)}
 .mobile-bottom-nav a{font-size:9px;display:flex;flex-direction:column;align-items:center;gap:2px}
}
@media(max-width:370px){.net-node{min-height:91px}.net-task{display:none}.metric strong{font-size:12px}}

/* Owner-facing robot room: the team is the main attraction, not another long report. */
.net-avatar{width:60px;height:65px;margin:0 auto 4px;background:transparent;border:0;box-shadow:none;filter:drop-shadow(0 4px 6px #0008)}
.net-avatar:before,.net-avatar:after{display:none}
.net-avatar svg,.net-avatar img{width:100%;height:100%;overflow:visible;object-fit:contain;border-radius:inherit;display:block;animation:botBob 2.8s ease-in-out infinite}
.net-node:nth-child(2n) .net-avatar svg{animation-delay:-1.2s}
@keyframes botBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.net-node{display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
.net-node b{margin:2px auto 3px}
.net-node .net-status{font-weight:800;color:var(--bot-accent);font-size:8px}
.net-node .net-task{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;min-height:2.2em}
@media(max-width:700px){
 .wrap{padding:5px 7px 80px}
 .top{padding:7px 9px;margin:0 -7px 5px}
 .brand{font-size:12px}.brand small{font-size:7px}
 .warning{padding:5px 7px;margin-bottom:5px;font-size:8px}
 .hero{padding:6px 9px;margin-bottom:5px}
 .hero h1{font-size:15px;margin:0 0 2px}
 .hero .eyebrow{font-size:7px}
 .hero .muted,.hero .fine{font-size:8px;margin:1px 0}
 .hero .controls{display:none}
 .phone-alert{margin:5px 0;padding:6px 8px;min-height:38px}
 .phone-alert .alert-copy strong{font-size:10px}
 .phone-alert .alert-copy small{font-size:8px}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 .phone-overview article{padding:5px 4px;border-radius:8px}
 .phone-overview article span{font-size:7px}
 .phone-overview article strong{font-size:11px}
 .metrics,.website-screen,.workforce-detail-panel{display:none!important}
 .network{padding:6px;margin:5px 0 8px;border-radius:11px}
 .network-head{margin:0 0 4px;padding:3px 5px}
 .network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .hq-wall,.signal,.net-core{display:none}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 .net-node{min-height:0;height:103px;padding:3px 3px 5px;border-radius:9px}
 .net-avatar{width:43px;height:49px;margin:0 auto 1px}
 .net-node b{font-size:8px;line-height:1.05;padding:1px;margin:1px auto 2px;white-space:normal}
 .net-node .net-status{font-size:6px;line-height:1}
 .net-node .net-task{font-size:6px!important;line-height:1.05;margin-top:2px!important;min-height:2.1em}
 .net-node:after{height:5px;margin:2px 2px 0}
 .net-node:before{height:2px}
 .cols{grid-template-columns:1fr;gap:6px}
}
@media(max-width:380px){.net-node{height:96px}.net-avatar{width:38px;height:43px}.net-node .net-task{font-size:5.5px!important}}

.sound-toggle{border:1px solid #6485a1;background:#102b46;color:#f7d96c;border-radius:999px;padding:7px 11px;font-weight:800;cursor:pointer;white-space:nowrap}
.sound-toggle[aria-pressed="true"]{background:#254c3d;border-color:#73c69b;color:#c7ffdc}
@media(max-width:700px){
 .top .controls{display:flex;align-items:center;gap:5px;flex-wrap:nowrap}
 .sound-toggle{font-size:9px;padding:6px 8px;min-height:32px}.top #simulationToggle{font-size:9px;padding:6px 8px;min-height:32px;white-space:nowrap}
 .top .btn[href="/admin/classic"]{font-size:9px;padding:6px 7px;white-space:nowrap}
}

@media(max-width:700px){.top #runStatus{display:none}}

/* App-style iPhone navigation: each tab is a screen, not an anchor that scrolls a long page. */
@media(max-width:700px){
 body{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
 .app-tabs{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:6px 5px calc(6px + env(safe-area-inset-bottom))}
 .app-tabs button{appearance:none;position:relative;z-index:1;pointer-events:auto;touch-action:manipulation;border:0;background:transparent;color:#a9c3d9;border-radius:10px;padding:5px 1px 4px;font:800 9px/1.15 system-ui;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
 .app-tabs button span{font-size:18px;line-height:1.15}
 .app-tabs button.active{background:linear-gradient(180deg,#244d70,#102943);color:#ffe17a;box-shadow:inset 0 0 0 1px #e4bd4c66}
 body[data-app-view="home"] .metrics,body[data-app-view="home"] .website-screen,body[data-app-view="home"] .app-more-screen,body[data-app-view="home"] .app-more-screen:not(.workforce-detail-panel),body[data-app-view="home"] .cols{display:none!important}
 body[data-app-view="home"] .network{display:block!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
 body[data-app-view="home"] .net-node{height:88px;min-height:88px;padding:3px 2px}
 body[data-app-view="home"] .net-avatar{width:36px;height:39px}
 body[data-app-view="home"] .net-node b{font-size:7px}
 body[data-app-view="home"] .net-node .net-task{font-size:6px!important}
 body[data-app-view="home"] .hero{padding:6px 9px}
 body[data-app-view="home"] .hero h1{font-size:14px}
 body[data-app-view="home"] .warning{font-size:7px;padding:4px 6px}
 body[data-app-view="home"] .phone-alert{margin:4px 0;min-height:34px}
 body[data-app-view="home"] .phone-overview{margin:4px 0}
 body[data-app-view="team"] .hero,body[data-app-view="team"] .warning,body[data-app-view="team"] .phone-alert,body[data-app-view="team"] .phone-overview,body[data-app-view="team"] .website-screen,body[data-app-view="team"] .metrics,body[data-app-view="team"] #business-controls,body[data-app-view="team"] #social-studio-screen,body[data-app-view="team"] #activity-screen,body[data-app-view="team"] #tasks-screen{display:none!important}
 body[data-app-view="team"] .network{display:block!important}
 body[data-app-view="team"] .workforce-detail-panel{display:block!important}
 body[data-app-view="competitions"] .hero,body[data-app-view="competitions"] .warning,body[data-app-view="competitions"] .phone-alert,body[data-app-view="competitions"] .phone-overview,body[data-app-view="competitions"] .network,body[data-app-view="competitions"] .metrics,body[data-app-view="competitions"] .cols,body[data-app-view="competitions"] #social-studio-screen,body[data-app-view="competitions"] #activity-screen,body[data-app-view="competitions"] #tasks-screen{display:none!important}
 body[data-app-view="competitions"] .website-screen{display:block!important}
 body[data-app-view="performance"] .hero,body[data-app-view="performance"] .warning,body[data-app-view="performance"] .phone-alert,body[data-app-view="performance"] .phone-overview,body[data-app-view="performance"] .network,body[data-app-view="performance"] .metrics,body[data-app-view="performance"] .website-screen,body[data-app-view="performance"] .cols,body[data-app-view="performance"] #social-studio-screen,body[data-app-view="performance"] #activity-screen,body[data-app-view="performance"] #tasks-screen{display:none!important}
 body[data-app-view="performance"] #competition-performance-screen{display:block!important}
 body[data-app-view="alerts"] .hero,body[data-app-view="alerts"] .warning,body[data-app-view="alerts"] .phone-overview,body[data-app-view="alerts"] .network,body[data-app-view="alerts"] .metrics,body[data-app-view="alerts"] .website-screen,body[data-app-view="alerts"] #scenario-controls-panel,body[data-app-view="alerts"] #paw-fund-panel,body[data-app-view="alerts"] #social-studio-screen,body[data-app-view="alerts"] #activity-screen,body[data-app-view="alerts"] #tasks-screen{display:none!important}
 body[data-app-view="alerts"] .cols{display:grid!important}
 body[data-app-view="alerts"] .workforce-detail-panel{display:none!important}
 body[data-app-view="alerts"] #owner-approval-panel{display:block!important}
 body[data-app-view="more"] .hero,body[data-app-view="more"] .warning,body[data-app-view="more"] .phone-alert,body[data-app-view="more"] .phone-overview,body[data-app-view="more"] .network,body[data-app-view="more"] .metrics,body[data-app-view="more"] .website-screen{display:none!important}
 body[data-app-view="more"] .cols{display:grid!important}
 body[data-app-view="more"] .workforce-detail-panel{display:none!important}
 body[data-app-view="more"] #business-controls,body[data-app-view="more"] #paw-fund-panel,body[data-app-view="more"] #social-studio-screen,body[data-app-view="more"] #activity-screen,body[data-app-view="more"] #tasks-screen{display:block!important}
}

/* Reference-led HQ room: individual seated characters, real desks and compact app dashboard. */
.net-node{height:176px;min-height:176px;padding:7px 5px 8px;border-radius:13px;background:linear-gradient(160deg,#1a3857,#081a2e 72%);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22;animation:stationGlow 3.4s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:before,.net-node:after{display:none!important}
.net-avatar{display:block;width:100%;height:116px;margin:0 auto 2px;border:0;border-radius:0;background:transparent;filter:drop-shadow(0 3px 4px #02091699);animation:none}
.net-avatar svg{width:100%;height:100%;overflow:visible;animation:botBob 2.8s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:nth-child(3n) .net-avatar svg{animation-delay:-1.1s}
.net-node b{font-size:10px;padding:4px 2px;margin:1px auto 2px;border-radius:6px;background:linear-gradient(180deg,#193c5d,#081a2e);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);white-space:nowrap}
.net-node .net-status{font-size:7px;color:#7ff0b8;line-height:1.1}
.net-node .net-task{font-size:7px!important;line-height:1.15;min-height:0;margin-top:2px!important;color:#d7e8f7!important}
@keyframes stationGlow{0%,100%{box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22}50%{box-shadow:0 8px 20px color-mix(in srgb,var(--bot-accent) 20%,#020916),inset 0 1px #ffffff33}}
.network{background:radial-gradient(ellipse at 50% 0%,#1d4b70 0,#0a2038 55%,#061426 100%);border-color:#3d77a0}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:10px;background:linear-gradient(180deg,#102d49aa,#061426ee);border-color:#416d91}
@media(max-width:700px){
 body{background:#061426}
 .wrap{padding:5px 7px calc(76px + env(safe-area-inset-bottom));max-width:100%;height:100dvh;overflow-y:auto;overscroll-behavior:contain}
 .top{position:sticky;top:0;z-index:20;padding:7px 9px;margin:0 -7px 5px;background:#081a30f5;backdrop-filter:blur(14px);border-bottom:1px solid #345875}
 .brand{font-size:13px}.brand small{font-size:7px}
 body[data-app-view="home"] .warning{display:none!important}
 body[data-app-view="home"] .hero{padding:8px 10px;margin:4px 0 6px;border-radius:11px;background:linear-gradient(110deg,#18365b,#10233e);border:1px solid #e6c85d}
 body[data-app-view="home"] .hero h1{font-size:14px;margin:0}
 body[data-app-view="home"] .hero .eyebrow{font-size:7px}
 body[data-app-view="home"] .hero .muted,body[data-app-view="home"] .hero .fine{display:none}
 body[data-app-view="home"] .phone-alert{margin:5px 0;padding:7px 9px;min-height:42px;border-radius:10px}
 body[data-app-view="home"] .phone-overview{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 body[data-app-view="home"] .phone-overview article{padding:7px 3px;border-radius:9px;background:linear-gradient(155deg,#173b5b,#0a1e34);border:1px solid #3b7397}
 body[data-app-view="home"] .network{padding:6px;margin:5px 0 8px;border-radius:12px}
 body[data-app-view="home"] .network-head{margin:0 0 5px;padding:3px 4px}
 body[data-app-view="home"] .network-head b{font-size:10px}
 body[data-app-view="home"] .network-head .eyebrow{font-size:7px}
 body[data-app-view="home"] .network-head #networkPulse{font-size:7px}
 body[data-app-view="home"] .hq-wall,body[data-app-view="home"] .signal,body[data-app-view="home"] .net-core{display:none!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 body[data-app-view="home"] .net-node{height:108px;min-height:108px;padding:3px 2px;border-radius:9px}
 body[data-app-view="home"] .net-avatar{height:72px;width:100%;margin:0}
 body[data-app-view="home"] .net-node b{font-size:7px;line-height:1.05;padding:2px 1px}
 body[data-app-view="home"] .net-node .net-status{font-size:6px}
 body[data-app-view="home"] .net-node .net-task{font-size:5.5px!important;line-height:1.05;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
 .app-tabs{position:fixed;left:0;right:0;bottom:0;z-index:9999;pointer-events:auto;touch-action:manipulation;background:#07172bf5;border-top:1px solid #42627d;backdrop-filter:blur(16px)}
}

/* OWNER-APPROVED ROBOT OFFICE: room first, not a grid of dashboard cards */
.network{
 min-height:0!important;padding:15px!important;margin:10px 0 14px!important;
 border:1px solid #4c91b8!important;border-radius:20px!important;overflow:hidden!important;
 background:
  radial-gradient(ellipse at 50% 0%,#70d9ff55 0,transparent 24%),
  radial-gradient(ellipse at 12% 34%,#1b78a955 0,transparent 28%),
  radial-gradient(ellipse at 88% 34%,#6b59a344 0,transparent 27%),
  linear-gradient(180deg,#163d5d 0%,#0b2945 44%,#0a2037 73%,#071526 100%)!important;
 box-shadow:inset 0 0 65px #020b16bb,0 15px 34px #0008!important;
}
.network:before{
 content:"";position:absolute;inset:0;pointer-events:none;opacity:1;
 background:
  radial-gradient(ellipse at 50% -9%,#b9f1ff55 0 2%,transparent 2.5%),
  linear-gradient(180deg,transparent 0 8%,#8cdfff16 8.2% 8.8%,transparent 9%),
  repeating-linear-gradient(90deg,transparent 0 11%,#8edfff12 11.2% 11.5%,transparent 11.7% 22%),
  linear-gradient(180deg,#081a2a00 0 49%,#020b1840 50% 100%);
}
.network:after{
 height:20%!important;opacity:.95;
 background:repeating-linear-gradient(90deg,#193c55 0 2px,transparent 2px 76px),linear-gradient(180deg,#244a63,#071321 72%)!important;
 border-top:2px solid #5aa9c8!important;
 transform:perspective(300px) rotateX(13deg)!important;
}
.network-head{position:relative;z-index:3;padding:10px 13px!important;margin-bottom:9px!important;border:1px solid #69b8d8!important;background:linear-gradient(100deg,#071a2bee,#174b6bee)!important;box-shadow:0 0 25px #25bfff33!important}
.network-head b{font-size:13px!important;color:#effaff!important}
.hq-wall{position:relative;z-index:3;margin:8px 0 12px!important;padding:8px!important;background:linear-gradient(110deg,#061522ed,#174565ed)!important;border:1px solid #61b6dc!important;box-shadow:0 0 26px #20baff35!important}
.hq-wall-item{background:linear-gradient(145deg,#0d2e49,#071a2d)!important;border-color:#3984a9!important}
.hq-wall-item strong{color:#80eaff!important}
.network-stage{
 position:relative;z-index:2;gap:11px!important;padding:12px 10px 25px!important;
 border:1px solid #397fa2!important;border-radius:15px!important;
 background:
  radial-gradient(ellipse at 50% 0%,#5cb6dc22,transparent 52%),
  linear-gradient(180deg,#102f49aa 0%,#0a2036bb 60%,#071523ee 100%)!important;
 box-shadow:inset 0 -30px 38px #020a15bb,0 10px 22px #0005!important;
}
.net-node{
 min-height:145px!important;padding:5px 7px 9px!important;
 border:1px solid color-mix(in srgb,var(--bot-accent) 66%,#8edcff)!important;
 border-radius:15px 15px 9px 9px!important;
 background:linear-gradient(180deg,#1b4565aa 0%,#0a2037cc 100%)!important;
 box-shadow:0 9px 18px #0008,inset 0 1px #ffffff2b!important;
}
.net-node:after{
 height:10px!important;margin:4px 7px 0!important;border:1px solid #79c8e8!important;
 background:linear-gradient(180deg,#6e9bb2,#244967 55%,#0b2034)!important;
 box-shadow:0 4px 0 #061321,0 7px 12px #0008!important;
}
.net-node:before{bottom:2px!important;height:3px!important}
.net-avatar{
 display:flex!important;width:100%!important;height:91px!important;margin:0 auto 1px!important;
 border:0!important;border-radius:0!important;background:transparent!important;
 filter:drop-shadow(0 5px 5px #0008)!important;animation:robotFloat 3s ease-in-out infinite!important;
}
.net-avatar svg{width:100%!important;height:100%!important;overflow:visible}
.net-node b{font-size:10px!important;padding:3px 2px!important;margin:1px auto 2px!important;background:#071b2beF!important;border-color:color-mix(in srgb,var(--bot-accent) 75%,#fff)!important}
.net-node .net-status{font-size:8px!important}
.net-node .net-task{font-size:7px!important;line-height:1.15!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.net-node.working{transform:translateY(-2px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 45%,transparent),0 10px 20px #0008!important}
.net-core{position:relative;z-index:3}
.top{position:sticky;top:0}
@media(max-width:700px){
 .wrap{padding:8px 9px 76px!important}
 .top{min-height:64px!important;padding:8px 10px!important;margin:0 -9px 8px!important;align-items:center!important}
 .top:after{display:none!important}
 .brand{font-size:17px!important;line-height:1.1;padding-right:100px}
 .brand small{font-size:8px!important;letter-spacing:1.2px}
 .top .controls{position:absolute!important;right:9px!important;top:50%!important;transform:translateY(-50%)!important;display:flex!important;gap:0!important;margin:0!important}
 .top .controls .sound-toggle{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:36px!important;padding:7px 9px!important;font-size:10px!important;border-radius:999px!important;background:#173b56!important;border:1px solid #f2d16d!important;color:#ffe58a!important;box-shadow:0 0 14px #f2d16d33!important}
 .top .controls .btn[href="/admin/classic"],.top .controls #runStatus{display:none!important}
 .network{padding:8px!important;margin:7px 0 10px!important;border-radius:15px!important}
 .network-head{padding:7px 8px!important;margin-bottom:6px!important}
 .network-head b{font-size:10px!important}
 .network-head .eyebrow{font-size:7px!important}
 .network-head #networkPulse{font-size:7px!important}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:4px!important;padding:5px!important;margin:5px 0 7px!important}
 .hq-wall-item{padding:5px 3px!important}
 .hq-wall-item span{font-size:6px!important}
 .hq-wall-item strong{font-size:10px!important}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;padding:7px 5px 15px!important}
 .net-node{height:132px!important;min-height:132px!important;padding:4px 3px 7px!important;border-radius:11px!important}
 .net-avatar{height:80px!important;width:100%!important}
 .net-node b{font-size:7px!important;line-height:1.05!important}
 .net-node .net-status{font-size:6px!important}
 .net-node .net-task{font-size:6px!important;line-height:1.05!important}
 .phone-overview{margin:5px 0!important}
}
@media(max-width:380px){
 .net-node{height:124px!important;min-height:124px!important}
 .net-avatar{height:73px!important}
 .net-node .net-task{font-size:5.5px!important}
}
@media(min-width:1000px){
 .network{padding:22px!important}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:18px!important;padding:20px!important}
 .net-node{min-height:190px!important;padding:8px 10px 12px!important}
 .net-avatar{height:125px!important}
 .net-node b{font-size:12px!important}
}

 
/* Tap-to-inspect robot workstations and owner approval pop-ups */
.modal-shade{position:fixed;inset:0;z-index:200;background:#020914dd;backdrop-filter:blur(7px);display:none;align-items:center;justify-content:center;padding:14px}.modal-shade.open{display:flex}.modal-card{width:min(620px,100%);max-height:86dvh;overflow:auto;background:linear-gradient(145deg,#153653,#08182b);border:1px solid #68c8ed;border-radius:18px;padding:17px;box-shadow:0 20px 70px #000b}.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.modal-head h2{font-size:18px;margin:0}.modal-close{border:1px solid #52738e;background:#102a43;color:#fff;border-radius:9px;padding:7px 11px}.modal-section{margin-top:13px;padding:11px;border:1px solid #294f6d;border-radius:11px;background:#081b2e}.modal-section h3{font-size:12px;color:#ffe18a;margin:0 0 7px}.modal-section p,.modal-section li{font-size:11px;color:#c4d8e9}.modal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:13px}.net-node{cursor:pointer}.net-node:focus-visible{outline:3px solid #fff;outline-offset:3px}
.hero-sim-controls{margin-top:13px;padding:12px;border:1px solid #28618c;border-radius:12px;background:rgba(4,15,29,.48)}.hero-sim-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px}.hero-sim-grid label{display:grid;gap:5px;color:#b9cde2;font-size:11px;font-weight:800}.hero-sim-grid select{width:100%;min-width:0;background:#0d2a47;border:1px solid #3476a7;color:#FFF9EC;padding:10px;border-radius:9px;font:inherit;font-size:12px}@media(max-width:520px){.hero-sim-grid{grid-template-columns:1fr 1fr}.hero-sim-grid select{font-size:11px;padding:9px}}</style></head><body data-app-view="home"><main class="wrap">
<header class="top"><div class="brand">🐾 PAWS &amp; PRIZES<small>PRIVATE AI BUSINESS HEADQUARTERS</small></div><div class="controls"><button class="btn sound-toggle" id="soundToggle" type="button" aria-pressed="false">🔇 Sounds</button><button class="btn" id="simulationToggle" type="button" aria-pressed="false">▶ Start</button><a class="btn" href="/admin/classic">← Manual Admin</a><div class="pill" id="runStatus">● DEMO STARTING</div></div></header>
<div class="warning"><b>DEMO MODE — FICTIONAL BUSINESS ONLY.</b> No real money, customers, payments, competitions, draws, emails or social accounts are connected. Play-money figures are not redeemable and are not forecasts.</div>
<section class="hero"><div class="eyebrow">YOUR VIRTUAL BUSINESS · 30-DAY OWNER TRIAL</div><h1>Your demo is ready when you are.</h1><div class="muted" id="clock">Loading the simulation clock…</div><div class="fine" id="trial">Loading trial details…</div><div class="controls"><button class="btn" id="pause">Pause demo</button><button class="btn" id="resume">Start / resume demo</button><button class="btn primary" id="advance">Run a pretend hour</button><button class="btn" id="reset">Reset demo</button></div><div class="hero-sim-controls"><div class="eyebrow">CHANGE THE PRETEND BUSINESS</div><div class="hero-sim-grid"><label>Business conditions<select id="scenario"><option value="balanced">Balanced trading</option><option value="quiet">Quiet sales period</option><option value="surge">Sudden demand surge</option><option value="ad_spike">Advertising cost spike</option></select></label><label>Simulation speed<select id="speed"><option value="1">Normal</option><option value="2">2× faster</option><option value="4">4× faster</option><option value="8">8× faster</option></select></label></div><div class="fine">Changes apply to fictional activity only. Use “Run a pretend hour” to test the team immediately.</div></div></section>
<section class="phone-alert" id="phoneAlert" aria-live="polite"><span class="bell">🔔</span><div class="alert-copy"><strong id="phoneAlertTitle">No new approval requests</strong><small id="phoneAlertDetail">Your team will flag anything needing your attention.</small></div><a href="#owner-approvals">VIEW</a></section>
<section class="phone-overview" aria-label="Business live overview"><article><span>Visitors</span><strong id="phoneVisitors">—</strong></article><article><span>Sales</span><strong id="phoneSales">—</strong></article><article><span>Competitions</span><strong id="phoneCompetitions">—</strong></article><article><span>Profit est.</span><strong id="phoneProfit">—</strong></article></section>
<section class="network" id="hq-floor" aria-label="Animated robot communications network">
<div class="network-head"><div><div class="eyebrow">MISSION CONTROL · HQ FLOOR</div><b>${ROBOTS.length} robot stations · live operations room</b></div><span class="pill" id="networkPulse">● SIGNALS ACTIVE</span></div>
<div class="hq-wall" aria-label="Central mission control display"><div class="hq-wall-item"><span>Website visitors</span><strong id="hqVisits">—</strong></div><div class="hq-wall-item"><span>Simulated sales</span><strong id="hqSales">—</strong></div><div class="hq-wall-item"><span>Competitions</span><strong id="hqComps">—</strong></div><div class="hq-wall-item"><span>Business result</span><strong id="hqResult">—</strong></div></div>
<svg class="signal" viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true"><path d="M0 25 H1000"/><path d="M0 8 C250 8 250 42 500 25 S750 8 1000 42"/></svg>
<div class="network-stage" id="networkNodes"></div>
<div class="net-core"><strong>🐾 BUSINESS DIRECTOR</strong><span>Coordinating departments</span></div>
</section>
<section class="metrics">
<div class="metric"><span>Fictional members</span><strong id="customers">—</strong></div><div class="metric"><span>Mock social followers</span><strong id="followers">—</strong></div><div class="metric"><span>Simulated sales volume</span><strong id="sales">—</strong></div><div class="metric"><span>Simulated operating result</span><strong id="result">—</strong></div>
<div class="metric"><span>Fictional website visits</span><strong id="visits">—</strong></div><div class="metric"><span>Simulated orders</span><strong id="orders">—</strong></div><div class="metric"><span>Prize reserve (demo)</span><strong id="reserve">—</strong></div><div class="metric"><span>Paw Fund allocation (demo)</span><strong id="pawfund">—</strong></div><div class="metric"><span>Payment processing fees (assumption)</span><strong id="fees">—</strong></div><div class="metric"><span>Prizes paid / fulfilled (demo)</span><strong id="prizesPaid">—</strong></div>
</section>
<section class="panel website-screen" id="website-preview" aria-label="Private Paws and Prizes website preview">
<div class="network-head"><div><div class="eyebrow">CENTRAL HQ DISPLAY · ROBOT-TO-WEBSITE SYNC</div><h2 style="margin:4px 0">Paws &amp; Prizes Website Preview</h2><div class="fine" style="margin:0">A private visual mirror of competition work created by the Demo Workforce.</div></div><span class="pill">● DEMO MIRROR</span></div>
<div class="controls" style="margin:10px 0;justify-content:flex-end"><span id="competitionCreationStatus" class="pill">Automatic proposals paused</span><button class="btn" id="toggleCompetitionCreation" type="button">Resume auto proposals</button><button class="btn" id="createExtraCompetition" type="button">Create extra draft</button></div>
<div class="site-preview-shell">
<div class="site-preview-nav"><strong>🐾 PAWS &amp; PRIZES</strong><span>HOME　 COMPETITIONS　 COMMUNITY　 ACCOUNT</span></div>
<div class="site-preview-hero"><div class="eyebrow">A LITTLE MORE JOY FOR PET LOVERS</div><h2>Something exciting for your furry best friend.</h2><p>Explore the competition ideas being prepared by your Paws &amp; Prizes team.</p><span class="site-preview-tag">PRIVATE WEBSITE PREVIEW · NOT PUBLIC</span></div>
<div class="site-preview-content"><div class="between"><div><div class="eyebrow">WHAT'S UP FOR GRABS</div><h3 style="margin:3px 0 10px">Competition preview</h3></div><span class="site-preview-tag">DEMO ONLY</span></div><div id="websitePreviewCompetitions" class="site-preview-grid"><div class="site-preview-empty">Waiting for Competition Operations to prepare its first proposal…</div></div></div>
<div style="margin-top:14px"><h3 style="font-size:14px;color:#203047">🏆 Draws &amp; fictional winners</h3><div id="winnerBoard" class="feed"><div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div></div></div>
</div>
<p class="fine">This screen reads the same fictional competition records as Mission Control and refreshes with the robot workflow. It is private and isolated: it does not add anything to the public competitions page, live customer records or real sales.</p>
</section>

<div class="cols app-more-screen"><section class="panel workforce-detail-panel"><h2>🤖 Your ${ROBOTS.length}-robot workforce</h2><div id="robots"></div></section><section class="panel" id="business-controls"><h2>Business controls &amp; scenarios</h2><p class="fine" id="scenario-controls-panel">Business conditions and simulation speed are now available at the top of your main HQ screen.</p><div id="paw-fund-panel"><h2 id="paw-fund" style="margin-top:20px">Mission Paw Fund · Owner contribution</h2><div class="muted" style="font-size:11px;margin-bottom:8px">Automatic demo allocation: 5% of positive operating surplus. You can add more from available simulated profit whenever you choose.</div><div class="list">Automatic + manual Paw Fund total: <b id="pawtotal">—</b></div><div class="list">Manual contributions from profit: <b id="pawmanual">—</b></div><div class="controls"><label for="pawAmount">Add from available profit (£)</label><input id="pawAmount" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="e.g. 25.00" style="width:125px;background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px;border-radius:9px"><button class="btn primary" id="addPaw">Add to Paw Fund</button></div><p class="fine">This moves fictional profit into the fictional Paw Fund pot. It does not move real money.</p></div><div id="owner-approval-panel"><h2 id="owner-approvals" style="margin-top:20px">Owner approval queue</h2><div id="approvals" class="muted">No pending demo approvals.</div><p class="fine">The robots can research, calculate, draft, monitor and coordinate. High-impact actions remain approval-gated. No real-world action is available here.</p></div></section></div>
<section class="panel app-more-screen" id="competition-performance-screen" style="margin-top:12px"><div class="network-head"><div><div class="eyebrow">LIVE DEMO SALES · SHARED TICKET RECORDS</div><h2 style="margin:4px 0">🏆 Competition, winners &amp; withdrawals</h2><div class="fine">Sales and ticket totals from the same fictional entries used by the demo storefront.</div></div><span class="pill">● LIVE DEMO DATA</span></div><div id="competitionPerformance"><div class="site-preview-empty">Loading competition results…</div></div><h3 style="margin:18px 0 8px">Recent simulated customer orders</h3><div id="demoOrders" class="feed"><div class="site-preview-empty">Waiting for the first pretend sale…</div></div><div class="withdrawal-desk" style="margin-top:18px;padding-top:14px;border-top:1px solid #285274"><div class="between"><div><h3 style="margin:0">💷 Winner withdrawal desk</h3><div class="fine">Fictional winner requests. Requests over £1,000 always require your manual approval before they can be marked paid.</div></div><button class="btn primary" id="createTestWithdrawal">Create £1,250 test request</button></div><div id="withdrawalDesk" class="feed" style="margin-top:10px"><div class="site-preview-empty">No withdrawal requests yet.</div></div><p class="fine">The £1,250 test request is a separate training scenario, not a real customer, competition win or payment. Approved/paid withdrawals are mirrored into Manual Admin finance as demo-only figures, never into your real ledger.</p></div></section>
<section class="panel app-more-screen" id="social-studio-screen" style="margin-top:12px"><h2>📣 Social Media Studio · Competition-to-campaign pipeline</h2><p class="fine">DEMO ONLY · The Competition robot creates a proposal, Marketing passes the facts to Social Media, Compliance checks the content, and you approve the mock campaign. No real account, post or advert is connected.</p><div id="campaignPipeline" class="feed">Waiting for the first competition proposal…</div><div id="socialStudio" class="cols" style="margin-top:10px"></div></section>
<section class="panel app-more-screen" id="activity-screen" style="margin-top:12px"><h2>Live robot activity &amp; hand-offs</h2><div id="feed" class="feed"><div class="event">Connecting to the isolated demo engine…</div></div></section>
<section class="panel app-more-screen" id="tasks-screen" style="margin-top:12px"><h2>Robot task board</h2><div id="tasks"></div></section>
<p class="fine app-more-screen">Figures are generated by deterministic simulation rules and fictional personas. A background scheduler updates the business; if it misses a run, the dashboard shows the last successful update. This is a learning rehearsal, not a revenue forecast or proof of real-world demand.</p>
</main><nav class="mobile-bottom-nav app-tabs" aria-label="Admin app navigation"><button type="button" data-app-view="home" class="active"><span>⌂</span>HQ</button><button type="button" data-app-view="team"><span>🤖</span>Team</button><button type="button" data-app-view="competitions"><span>🏆</span>Comps</button><button type="button" data-app-view="performance"><span>📊</span>Performance</button><button type="button" data-app-view="alerts"><span>🔔</span>Alerts</button><button type="button" data-app-view="more"><span>☰</span>More</button></nav>

<div class="modal-shade" id="robotModal" role="dialog" aria-modal="true" aria-labelledby="robotModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">ROBOT WORKSTATION</div><h2 id="robotModalTitle">Robot activity</h2></div><button class="modal-close" type="button" data-close-modal="robotModal">Close ✕</button></div><div id="robotModalBody"></div></div></div>
<div class="modal-shade" id="approvalModal" role="dialog" aria-modal="true" aria-labelledby="approvalModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">OWNER DECISION REQUIRED · DEMO ONLY</div><h2 id="approvalModalTitle">Approval request</h2></div><button class="modal-close" type="button" data-close-modal="approvalModal">Later ✕</button></div><div id="approvalModalBody"></div><div class="modal-actions" id="approvalModalActions"></div></div></div>
<script>
const $=id=>document.getElementById(id),money=n=>"£"+Number(n||0).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2}),num=n=>Number(n||0).toLocaleString("en-GB");
const roundPrizeDown=value=>{const n=Math.max(0,Number(value)||0),step=n>=10000?1000:n>=1000?500:n>=100?50:5;return Math.floor(n/step)*step;};
const ROBOT_AVATARS={"director":"/assets/robot-avatars/IMG_4724.webp","competition":"/assets/robot-avatars/IMG_4725.webp","finance":"/assets/robot-avatars/IMG_4726.webp","marketing":"/assets/robot-avatars/IMG_4727.webp","social":"/assets/robot-avatars/IMG_4728.webp","support":"/assets/robot-avatars/IMG_4729.webp","website":"/assets/robot-avatars/IMG_4730.webp","security":"/assets/robot-avatars/IMG_4731.webp","growth":"/assets/robot-avatars/IMG_4732.webp","compliance":"/assets/robot-avatars/IMG_4733.webp","pawfund":"/assets/robot-avatars/IMG_4734.webp","retention":"/assets/robot-avatars/IMG_4735.webp","prize_sourcing":"/assets/robot-avatars/IMG_4736.webp","competition_quality":"/assets/robot-avatars/IMG_4737.webp","ticket_engine":"/assets/robot-avatars/IMG_4738.webp","instant_wins":"/assets/robot-avatars/IMG_4739.webp","draw_integrity":"/assets/robot-avatars/IMG_4740.webp","member_onboarding":"/assets/robot-avatars/IMG_4741.webp","pet_profiles":"/assets/robot-avatars/IMG_4742.webp","community":"/assets/robot-avatars/IMG_4743.webp","seo_content":"/assets/robot-avatars/IMG_4744.webp","email_content":"/assets/robot-avatars/IMG_4745.webp","analytics":"/assets/robot-avatars/IMG_4746.webp","partnerships":"/assets/robot-avatars/IMG_4747.webp","prize_fulfilment":"/assets/robot-avatars/IMG_4748.webp","payment_reconciliation":"/assets/robot-avatars/IMG_4749.webp","refunds_disputes":"/assets/robot-avatars/IMG_4750.webp","privacy":"/assets/robot-avatars/IMG_4751.webp","accessibility":"/assets/robot-avatars/IMG_4752.webp","reporting":"/assets/robot-avatars/IMG_4753.webp"};const robotAvatar=id=>ROBOT_AVATARS[id]||"";
async function api(path,body){const r=await fetch(path,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"Demo service unavailable");return d;}

let soundEnabled=false,audioContext=null,lastSeenEventId=null,lastSeenApprovalId=null,currentDemoData=null,activeApprovalId=null,lastProfitValue=null,lastCompletedTaskIds=null;
try{soundEnabled=localStorage.getItem("pp_robot_sounds")==="on";}catch(e){}
function syncSoundButton(){const b=$("soundToggle");if(!b)return;b.textContent=soundEnabled?"🔔 Sound on":"🔇 Sounds off";b.setAttribute("aria-pressed",soundEnabled?"true":"false");}
function tone(freq,start,duration,wave="sine",volume=.045){if(!audioContext)return;const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq,audioContext.currentTime+start);gain.gain.setValueAtTime(.0001,audioContext.currentTime+start);gain.gain.exponentialRampToValueAtTime(volume,audioContext.currentTime+start+.012);gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+start+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(audioContext.currentTime+start);osc.stop(audioContext.currentTime+start+duration+.02);}
function playRobotSound(kind){if(!soundEnabled||!audioContext||audioContext.state!=="running")return;
 if(kind==="tick"){tone(1450,0,.035,"square",.009);}
 else if(kind==="handoff"){tone(1250,0,.055,"sine",.035);tone(1750,.065,.045,"sine",.025);tone(980,.14,.055,"triangle",.018);tone(1280,.205,.065,"triangle",.018);}
 else if(kind==="good"||kind==="complete"){tone(660,0,.10,"sine",.03);tone(830,.10,.12,"sine",.035);tone(1045,.22,.17,"sine",.04);}
 else if(kind==="giggle"){tone(920,0,.075,"triangle",.035);tone(1180,.075,.07,"triangle",.035);tone(980,.15,.08,"triangle",.03);tone(1390,.23,.14,"sine",.035);}
 else if(kind==="milestone"){tone(523,0,.13,"sine",.04);tone(659,.13,.13,"sine",.04);tone(784,.26,.13,"sine",.045);tone(1047,.39,.28,"sine",.05);}
 else if(kind==="attention"){tone(740,0,.12,"sine",.03);tone(740,.17,.12,"sine",.03);tone(988,.34,.16,"triangle",.035);}
}
$("soundToggle").addEventListener("click",async()=>{try{if(!audioContext){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)throw Error("Audio is not supported by this browser.");audioContext=new AudioCtx();}if(soundEnabled){soundEnabled=false;try{localStorage.setItem("pp_robot_sounds","off");}catch(e){}syncSoundButton();return;}await audioContext.resume();soundEnabled=true;try{localStorage.setItem("pp_robot_sounds","on");}catch(e){}syncSoundButton();playRobotSound("good");}catch(e){soundEnabled=false;syncSoundButton();alert("Your browser could not enable sound. Please check your iPhone silent mode and browser settings.");}});
syncSoundButton();
function noticeNewEvents(events){if(!Array.isArray(events)||!events.length)return;const newest=Math.max(...events.map(e=>Number(e.id)||0));if(lastSeenEventId===null){lastSeenEventId=newest;return;}const fresh=events.filter(e=>Number(e.id)>lastSeenEventId);lastSeenEventId=Math.max(lastSeenEventId,newest);if(!fresh.length)return;const types=fresh.map(e=>e.event_type);if(types.includes("approval_requested")||types.includes("approval_created"))playRobotSound("attention");else if(types.includes("demo_winner_drawn"))playRobotSound("giggle");else if(types.includes("owner_approval")||types.includes("robot_review")||types.includes("social_published")||types.includes("ad_campaign_started")||types.includes("demo_prize_fulfilment"))playRobotSound("good");else if(types.includes("robot_handoff"))playRobotSound("handoff");else if(types.includes("business_tick"))playRobotSound("tick");}
function noticeTaskCompletions(tasks){const completed=new Set((tasks||[]).filter(t=>t.status==="completed").map(t=>String(t.id)));if(lastCompletedTaskIds===null){lastCompletedTaskIds=completed;return;}const count=[...completed].filter(id=>!lastCompletedTaskIds.has(id)).length;lastCompletedTaskIds=completed;if(count)playRobotSound(count>2?"giggle":"complete");}
function noticeProfitMilestone(value){const profit=Number(value||0);if(lastProfitValue===null){lastProfitValue=profit;return;}const marks=[10,25,50,100,250,500,1000,2500,5000,10000];const reached=marks.find(mark=>lastProfitValue<mark&&profit>=mark);lastProfitValue=profit;if(reached)playRobotSound("milestone");}
function render(d){currentDemoData=d;const s=d.state;$("competitionCreationStatus").textContent=s.competitionCreationPaused?"● AUTO PROPOSALS PAUSED":"● AUTO PROPOSALS ON";$("toggleCompetitionCreation").textContent=s.competitionCreationPaused?"Resume auto proposals":"Pause auto proposals";noticeTaskCompletions(d.tasks||[]);noticeProfitMilestone(s.operatingResult);const backlog=Math.max(0,Number(s.pendingCatchupHours||0));$("runStatus").textContent=s.status==="running"?(backlog?"● DEMO CATCHING UP":"● DEMO RUNNING"):"● DEMO "+s.status.toUpperCase();const simButton=$("simulationToggle");if(simButton){const running=s.status==="running";simButton.textContent=running?"Ⅱ Pause":(s.ownerStarted?"▶ Resume demo":"▶ Start demo");simButton.setAttribute("aria-pressed",running?"true":"false");simButton.classList.toggle("primary",!running);} $("clock").textContent=s.ownerStarted?"Simulated business day "+s.day+" · Last engine update "+(s.lastTickAt?new Date(s.lastTickAt).toLocaleString():"Waiting for first cycle"):"Demo not started · your data is waiting safely";$("trial").textContent=s.ownerStarted&&s.trialEndsAt?"Trial ends "+new Date(s.trialEndsAt).toLocaleString()+" · "+Math.max(0,Math.ceil((Date.parse(s.trialEndsAt)-Date.now())/86400000))+" days remaining · "+s.speed+"× speed"+(backlog?" · "+backlog+" simulated hours queued for catch-up":""):"The 30-day trial starts only when you press Start demo.";
for(const [id,v] of Object.entries({customers:num(s.customers),followers:num(s.followers),sales:money(s.sales),result:money(s.operatingResult),visits:num(s.visits),orders:num(s.orders),reserve:money(s.prizeReserve),pawfund:money(s.pawFund),fees:money(s.paymentFees),prizesPaid:money(s.prizesPaid),pawtotal:money(s.pawFund),pawmanual:money(s.manualPawFund)}))$(id).textContent=v;
$("phoneVisitors").textContent=num(s.visits);$("phoneSales").textContent=money(s.sales);$("phoneCompetitions").textContent=num((d.competitions||[]).length);$("phoneProfit").textContent=money(s.operatingResult);
const phonePending=(d.approvals||[]).filter(a=>a.status==="pending");
$("phoneAlertTitle").textContent=phonePending.length?(phonePending.length+" approval request"+(phonePending.length===1?"":"s")+" waiting"):"No new approval requests";
$("phoneAlertDetail").textContent=phonePending.length?(phonePending[0].title+" · "+phonePending.length+" need your attention"):"Your team will flag anything needing your attention.";

$("robots").innerHTML=d.robots.map(r=>{const p=r.role||{};const list=(title,items)=>items&&items.length?'<h4>'+title+'</h4><ul>'+items.map(x=>'<li>'+safe(x)+'</li>').join("")+'</ul>':"";return '<div class="robot"><div class="avatar">'+(robotAvatar(r.id)?'<img src="'+robotAvatar(r.id)+'" alt="'+safe(r.name)+'" loading="lazy">' : safe(r.emoji))+'</div><div class="info"><b>'+safe(r.name)+'</b><small>'+safe(r.job)+'</small><small class="net-task">Now: '+safe(r.currentTask||"Waiting for task")+'</small><details class="role-details"><summary>View full duties &amp; boundaries</summary><div>'+safe(p.purpose||"")+list("Core duties",p.duties)+list("Information it uses",p.inputs)+list("What it produces",p.outputs)+'<div class="role-tier"><strong>GREEN · Can do independently</strong>'+(p.green||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>AMBER · Owner approval required</strong>'+(p.amber||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>RED · Never permitted</strong>'+(p.red||[]).map(safe).join(" · ")+'</div>'+list("Must escalate",p.escalate)+list("Works with",p.partners)+list("Working rhythm",p.cadence?[p.cadence]:[])+list("Completion checks",p.checks)+'</div></details></div><span class="status">'+safe(r.status.toUpperCase())+'</span></div>';}).join("");
$("hqVisits").textContent=num(s.visits);$("hqSales").textContent=money(s.sales);$("hqComps").textContent=String((d.competitions||[]).length);$("hqResult").textContent=money(s.operatingResult);
const botPalette=["#f7c96b","#79d7ce","#f59ca8","#91bdf6","#c2a0f5","#f2a66f","#8bd39b","#f2d46c","#83c5e8","#ed9bcf","#a9c7f2","#d3b28b"];$("networkNodes").innerHTML=d.robots.map((r,i)=>'<button type="button" class="net-node robot-'+safe(r.id||i)+' '+safe(r.status)+'" data-bot-id="'+safe(r.id)+'" style="--bot-accent:'+botPalette[i%botPalette.length]+';--bot-delay:'+(i*.12)+'s" aria-label="'+safe(r.name)+' workstation"><span class="net-avatar"><img src="'+(robotAvatar(r.id)||"")+'" alt="'+safe(r.name)+'" loading="lazy"></span><b>'+safe(r.name.replace(" Robot",""))+'</b><small class="net-status">● '+safe(r.status.toUpperCase())+'</small><small class="net-task">'+safe(r.currentTask||"Waiting for next task")+'</small></button>').join("");
for(const id of ["customers","followers","sales","result","visits","orders","reserve","pawfund"]){const el=$(id);el.classList.remove("updated");void el.offsetWidth;el.classList.add("updated");}
$("networkNodes").querySelectorAll("[data-bot-id]").forEach(b=>{b.onclick=()=>openRobot(b.dataset.botId);});noticeNewEvents(d.events);noticeNewApprovals(d.approvals);$("feed").innerHTML=d.events.map(e=>'<div class="event"><b>'+safe(e.actor)+' → '+safe(e.target||"Business")+'</b>'+safe(e.message)+'<div class="fine">'+new Date(e.created_at).toLocaleString()+'</div></div>').join("")||"No activity yet.";
$("tasks").innerHTML=d.tasks.map(t=>'<div class="list"><b>'+safe(t.robot)+'</b> · '+safe(t.title)+' · '+safe(t.status)+'<div class="fine">'+safe(t.details||"")+'</div></div>').join("")||"No tasks yet.";
$("approvals").innerHTML=d.approvals.length?d.approvals.map(a=>'<div class="list"><b>'+safe(a.title)+'</b> · '+safe(a.status)+'<div class="fine">'+safe(a.details)+'</div>'+(a.status==="pending"?(a.category==="competition_proposal"?'<div class="controls"><button class="btn primary" data-review-approval="'+Number(a.id)+'">Review competition proposal</button></div>':'<div class="controls"><button class="btn primary" data-approval-id="'+Number(a.id)+'" data-decision="approved">Approve demo only</button><button class="btn" data-approval-id="'+Number(a.id)+'" data-decision="rejected">Reject</button></div>'):'<div class="fine">Decision recorded · '+safe(a.status)+'</div>')+'</div>').join(""):"No pending demo approvals.";
$("approvals").querySelectorAll("[data-approval-id]").forEach(button=>button.addEventListener("click",()=>control("approval",{id:Number(button.dataset.approvalId),decision:button.dataset.decision})));
$("approvals").querySelectorAll("[data-review-approval]").forEach(button=>button.addEventListener("click",()=>{const a=(currentDemoData?.approvals||[]).find(x=>Number(x.id)===Number(button.dataset.reviewApproval));if(a)showApprovalPopup(a);}));
const previewRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","owner_approved_demo","open_demo","completed_demo"].includes(c.status));
$("websitePreviewCompetitions").innerHTML=previewRows.length?previewRows.map(c=>{const approved=["owner_approved_demo","open_demo","completed_demo"].includes(c.status);const state=approved?"Published demo competition":"Awaiting your approval";const cls=approved?"approved":"";const cf=(d.competitionFinance||[]).find(x=>x.competition_key===c.competition_key);const wins=(cf?.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:2px;padding:4px 5px;border-radius:6px;border:1px solid '+(w.status==="won"?'#aaa':'#c99b27')+';background:'+(w.status==="won"?'#ddd':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:8px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(c.ticket_limit||0).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="site-comp-card"><div class="site-comp-art">'+(c.image_url?'<img src="'+safe(c.image_url)+'" alt="'+safe(c.title)+'" style="width:100%;height:100%;object-fit:cover;border-radius:12px">':'🐾')+'</div><div class="site-comp-body"><strong>'+safe(c.title)+'</strong><p>'+safe(c.prize)+'</p><div class="site-comp-meta"><span class="site-preview-price">£'+Number(c.ticket_price||0).toFixed(2)+' demo entry</span><span class="site-comp-state '+cls+'">'+state+'</span></div><div class="site-preview-foot">Main prize value '+money(c.prize_value)+' · '+num(c.tickets_sold)+' / '+num(c.ticket_limit)+' tickets sold · Fictional</div>'+(wins?'<div style="margin-top:8px"><b style="font-size:9px">INSTANT-WIN TICKETS</b><div>'+wins+'</div></div>':'')+'</div></article>';}).join(""):'<div class="site-preview-empty">No competition proposals are currently waiting in the website preview. Competition Operations will place its next proposal here.</div>';
const financeRows=d.competitionFinance||[];
const liveRows=financeRows.filter(c=>["owner_approved_demo","open_demo","completed_demo"].includes(c.status));
const pendingRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","rejected_financial","rejected"].includes(c.status));
const totals=d.liveFinanceTotals||{competitions:0,ticketsSold:0,revenue:0,fees:0,prizeReserve:0,marketing:0,operating:0,pawFund:0,profit:0};
const liveCards=liveRows.map(c=>{const cap=Number(c.ticket_limit||0),sold=Number(c.tickets_sold||0),pct=cap?Math.min(100,sold/cap*100):0;const wins=(c.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:3px;padding:5px 7px;border-radius:7px;border:1px solid '+(w.status==="won"?'#777':'#c99b27')+';background:'+(w.status==="won"?'#d9d9d9':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:9px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(cap).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="list" style="margin:9px 0;padding:12px;border:1px solid #294f6d;border-radius:12px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Published: '+(c.published_at?new Date(c.published_at).toLocaleString():"Date not recorded")+'</div><div class="between" style="margin:7px 0"><strong style="font-size:20px;color:#8df0c5">'+num(sold)+' sold</strong><span class="muted">'+Math.max(0,cap-sold)+' left / '+cap+'</span></div><div style="height:8px;background:#203a52;border-radius:9px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,#d6a82c,#f6dc78);border-radius:9px"></div></div><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:9px 0"><div class="metric"><span>Ticket revenue</span><strong>'+money(c.revenue)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(c.prize_reserve)+'</strong></div><div class="metric"><span>Est. net result</span><strong>'+money(c.profit_estimate)+'</strong></div></div><div class="fine">Fees '+money(c.fees)+' · Prize payouts '+money(c.prize_paid)+' · Marketing '+money(c.marketing_spend)+' · Allocated operating cost share '+money(c.operating_cost_estimate)+' · Paw Fund estimate '+money(c.paw_fund_estimate)+'</div><div style="margin-top:8px"><b style="font-size:10px">Instant-win ticket register</b><div>'+wins+'</div></div></article>';}).join("");
const pendingCards=pendingRows.map(c=>{let f={};try{f=JSON.parse(c.financial_json||"{}")}catch{}return '<div class="list" style="margin:7px 0;padding:10px;border:1px solid #6d5a34;border-radius:10px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Not published · Excluded from live sales and finance totals</div><div class="fine">Viability: '+safe(f.viability||"Not checked")+' · Ticket cap '+num(c.ticket_limit)+' · Maximum gross '+money(f.maximumGross)+'</div><div class="fine">Instant-win numbers are prepared before approval; this proposal has no live sales.</div></div>';}).join("");
$("competitionPerformance").innerHTML='<h3 style="margin:12px 0 7px">🟡 Published competitions · included in live demo finance</h3><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:8px 0"><div class="metric"><span>Live competitions</span><strong>'+num(totals.competitions)+'</strong></div><div class="metric"><span>Tickets sold</span><strong>'+num(totals.ticketsSold)+'</strong></div><div class="metric"><span>Ticket revenue</span><strong>'+money(totals.revenue)+'</strong></div><div class="metric"><span>Fees</span><strong>'+money(totals.fees)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(totals.prizeReserve)+'</strong></div><div class="metric"><span>Net estimate</span><strong>'+money(totals.profit)+'</strong></div></div>'+(liveCards||'<div class="site-preview-empty">No published demo competitions yet. Unpublished proposals are deliberately excluded from live finance.</div>')+'<h3 style="margin:18px 0 7px">⏳ Unpublished competitions · awaiting owner review</h3>'+(pendingCards||'<div class="site-preview-empty">No unpublished competition proposals waiting for review.</div>')+'<p class="fine">Only approved/published competitions contribute to the live demo totals. Figures are fictional estimates, not real money or verified accounting.</p>';
$("demoOrders").innerHTML=(d.orders||[]).map(o=>'<div class="event"><b>'+safe(o.customer_name)+' · '+money(o.amount)+'</b>'+safe(o.competition_title||"Demo competition")+' · '+num(o.ticket_quantity)+' ticket(s)<div class="fine">'+safe(o.order_key)+' · '+safe(o.status.replaceAll("_"," "))+' · '+new Date(o.created_at).toLocaleString()+'</div></div>').join("")||'<div class="site-preview-empty">No pretend sales yet. The simulation engine will turn fictional visitors into customers and orders.</div>';
$("withdrawalDesk").innerHTML='<div class="event"><b>Withdrawal totals · demo only</b>Requests '+num(d.withdrawalTotals?.requests||0)+' · Manual review '+money(d.withdrawalTotals?.manualReview||0)+' · Approved '+money(d.withdrawalTotals?.approved||0)+' · Paid '+money(d.withdrawalTotals?.paid||0)+'</div>'+((d.withdrawals||[]).length?d.withdrawals.map(w=>'<div class="event"><b>💷 '+safe(w.customer_name)+' · '+money(w.amount)+'</b>'+safe(w.prize_label)+'<div class="fine">'+safe(w.customer_email)+' · '+safe(w.status.replaceAll("_"," "))+' · '+safe(w.source.replaceAll("_"," "))+' · '+new Date(w.requested_at).toLocaleString()+'</div>'+(w.status==="manual_review"||w.status==="auto_queue"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="approved">Approve</button><button class="btn" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="rejected">Reject</button></div>':w.status==="approved"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="paid">Mark as paid (demo)</button></div>':'<div class="fine">Closed · '+safe(w.status)+'</div>')+'</div>').join(""):'<div class="site-preview-empty">No withdrawal requests yet. Use the test request to try the £1,000 manual approval rule.</div>');
$("withdrawalDesk").querySelectorAll("[data-withdrawal-id]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_decision",{id:Number(button.dataset.withdrawalId),decision:button.dataset.withdrawalDecision})));
$("winnerBoard").innerHTML=(d.winners||[]).map(w=>{const hasRequest=(d.withdrawals||[]).some(x=>Number(x.winner_id)===Number(w.id));const cash=/cash/i.test(w.prize||"");return '<div class="event"><b>🏆 '+safe(w.customer_name)+' · ticket #'+num(w.ticket_number)+'</b>'+safe(w.prize)+' · '+safe(w.fulfilment_status.replaceAll("_"," "))+'<div class="fine">'+safe(w.customer_email)+' · Mock draw only — no real notification or prize.</div>'+(cash?(hasRequest?'<div class="fine">A simulated cash withdrawal request has already been recorded.</div>':'<div class="controls"><button class="btn" data-winner-withdrawal="'+Number(w.id)+'">Request cash withdrawal (demo)</button></div>'):"")+'</div>';}).join("")||'<div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div>';
$("winnerBoard").querySelectorAll("[data-winner-withdrawal]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_request",{winner_id:Number(button.dataset.winnerWithdrawal)})));
const latestCompetition=d.competitions?.[0];
const latestCampaign=d.campaigns?.[0];
$("campaignPipeline").innerHTML=latestCompetition?'<div class="event"><b>🏆 Competition Operations</b>'+safe(latestCompetition.title)+' · '+safe(latestCompetition.prize)+' · '+money(latestCompetition.prize_value)+' assumed value · '+safe(latestCompetition.status)+'</div><div class="event"><b>📣 Marketing &amp; Campaigns</b>'+(latestCampaign?safe(latestCampaign.name)+' · '+safe(latestCampaign.status)+' · fictional daily budget '+money(latestCampaign.daily_budget)+' · simulated spend to date '+money(latestCampaign.spent_total):"Waiting for owner approval before preparing promotion.")+'</div><div class="event"><b>📱 Social Media Studio</b>'+(latestCampaign?((d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).length+" platform drafts · "+(d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).map(p=>safe(p.platform)+": "+safe(p.status)).join(" · ")):"Will create Facebook, Instagram, TikTok and YouTube drafts after competition approval.")+'</div>':'The Competition robot will prepare its first proposal during the next simulation cycle.';
$("socialStudio").innerHTML=(d.posts||[]).slice(0,8).map(p=>'<div class="list"><b>'+safe(p.platform)+' · '+safe(p.status)+'</b><div class="fine">'+safe(p.caption)+'</div><div class="fine">'+safe(p.creative_brief)+'</div><div class="fine">Mock reach '+num(p.reach)+' · clicks '+num(p.clicks)+'</div></div>').join("")||'<div class="muted">No social drafts yet. The social robot receives its brief when a competition proposal is approved.</div>';
if(s.scenario)$("scenario").value=s.scenario;$("speed").value=String(s.speed||1);
}
function noticeNewApprovals(approvals){if(!Array.isArray(approvals))return;const pending=approvals.filter(a=>a.status==="pending").sort((a,b)=>Number(a.id)-Number(b.id));const newest=pending.reduce((m,a)=>Math.max(m,Number(a.id)||0),0);if(lastSeenApprovalId===null){lastSeenApprovalId=newest;if(pending.length)showApprovalPopup(pending.find(a=>a.category==="competition_proposal")||pending[0]);return;}if(newest>lastSeenApprovalId){playRobotSound("attention");const fresh=pending.find(a=>Number(a.id)>lastSeenApprovalId);showApprovalPopup((fresh?.category==="competition_proposal"?fresh:null)||pending.find(a=>a.category==="competition_proposal"&&Number(a.id)>lastSeenApprovalId)||fresh||pending.find(a=>a.category==="competition_proposal")||pending[0]);}lastSeenApprovalId=Math.max(lastSeenApprovalId,newest);}

function closeModal(id){$(id).classList.remove("open");}
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.closeModal)));
const phoneAlertView=$("phoneAlert")?.querySelector("a");if(phoneAlertView)phoneAlertView.addEventListener("click",async event=>{
 event.preventDefault();
 phoneAlertView.setAttribute("aria-busy","true");
 try{
  // Always load a fresh server snapshot: the alert can outlive the data it was rendered from.
  const fresh=await api("/api/admin/demo/state");
  render(fresh);
  const pending=(fresh.approvals||[]).filter(a=>a.status==="pending").sort((a,b)=>Number(b.id)-Number(a.id));
  const proposal=pending.find(a=>a.category==="competition_proposal")||pending[0];
  if(proposal){showApprovalPopup(proposal);return;}
  $("approvalModalTitle").textContent="No pending approval found";
  $("approvalModalBody").textContent="The latest server check did not return a pending approval. Refresh the HQ in a moment. If you expected a competition proposal, the demo has not saved one yet.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeNoApproval">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeNoApproval").onclick=()=>closeModal("approvalModal");
 }catch(error){
  $("approvalModalTitle").textContent="Could not load approvals";
  $("approvalModalBody").textContent=error?.message||"The approval list could not be refreshed. Check your connection and try again.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeApprovalError">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeApprovalError").onclick=()=>closeModal("approvalModal");
 }finally{phoneAlertView.removeAttribute("aria-busy");}
});
function openRobot(id){const r=currentDemoData?.robots?.find(x=>x.id===id);if(!r)return;const tasks=(currentDemoData.tasks||[]).filter(t=>t.robot===id);const events=(currentDemoData.events||[]).filter(e=>[e.actor,e.target].some(v=>String(v||"").toLowerCase().includes(String(r.name||"").replace(/ robot$/i,"").toLowerCase())||String(v||"").toLowerCase().includes(String(id).toLowerCase())));const paused=r.status==="paused";$("robotModalTitle").textContent=r.name;$("robotModalBody").innerHTML='<div class="modal-section"><h3>WHAT IT IS DOING NOW</h3><p>'+safe(r.currentTask||"Waiting for its next task")+'</p><p>Status: <b>'+safe(String(r.status).toUpperCase())+'</b></p></div><div class="modal-section"><h3>MANUAL ROBOT CONTROLS</h3><p>Pause this robot without stopping the rest of the simulated business.</p><div class="controls">'+(paused?'<button class="btn primary" data-robot-mode="resume">▶ Resume robot</button>':'<button class="btn" data-robot-mode="pause_1m">Ⅱ Pause for 1 minute</button><button class="btn" data-robot-mode="pause">Ⅱ Pause until I resume</button>')+'</div><p class="fine">These controls affect only this robot in the fictional simulation. No live business actions are enabled.</p></div><div class="modal-section"><h3>TASK HISTORY</h3>'+(tasks.length?tasks.slice(0,12).map(t=>'<p><b>'+safe(t.title)+'</b> · '+safe(t.status)+'<br>'+safe(t.details||"")+'</p>').join(""):'<p>No recorded tasks for this robot yet. Its work appears here as tasks are assigned.</p>')+'</div><div class="modal-section"><h3>RECENT HAND-OVERS & ACTIVITY</h3>'+(events.length?events.slice(0,12).map(e=>'<p><b>'+safe(e.actor)+' → '+safe(e.target)+'</b><br>'+safe(e.message)+'<br><small>'+new Date(e.created_at).toLocaleString()+'</small></p>').join(""):'<p>No direct hand-offs recorded yet.</p>')+'</div>';$("robotModal").classList.add("open");$("robotModalBody").querySelectorAll("[data-robot-mode]").forEach(button=>button.addEventListener("click",async()=>{const mode=button.dataset.robotMode;button.disabled=true;await control("robot_control",{robot_id:id,mode});if(currentDemoData)openRobot(id);}));}
function showApprovalPopup(a){
 if(!a||a.status!=="pending")return;
 activeApprovalId=Number(a.id);
 const key=String(a.approval_key||"");
 if(key.startsWith("competition:")){
  const competitionKey=key.slice("competition:".length).trim();
  const comp=(currentDemoData?.competitions||[]).find(x=>String(x.competition_key||"").trim()===competitionKey);
  if(!comp){$("approvalModalTitle").textContent="Competition proposal needs refreshing";$("approvalModalBody").textContent="This approval is still safely pending, but its competition details were not included in the latest dashboard snapshot. Refresh the proposal details and try again; nothing has been approved or rejected.";$("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="refreshMissingProposal">Refresh proposal</button>';$("approvalModal").classList.add("open");$("refreshMissingProposal").onclick=async()=>{try{const data=await api("/api/admin/demo/state");render(data);const refreshed=(data.approvals||[]).find(x=>Number(x.id)===Number(a.id));if(refreshed)showApprovalPopup(refreshed);}catch(e){alert(e.message)}};return;}
  const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
  const compFinance=(currentDemoData?.competitionFinance||[]).find(x=>x.competition_key===comp.competition_key);
  const instantWins=compFinance?.instant_wins||[];
  const gross=Number(plan.maximumGross||Number(comp.ticket_price||0)*Number(comp.ticket_limit||0)),feeEstimate=gross*.015+Number(comp.ticket_limit||0)/2*.20,marketingEstimate=84,opsEstimate=84,surplusEstimate=gross-Number(comp.prize_value||0)-Number(plan.instantPrizeCost||0)-feeEstimate-marketingEstimate-opsEstimate,pawEstimate=Math.max(0,surplusEstimate)*.05,afterPrize=surplusEstimate-pawEstimate;
  $("approvalModalTitle").textContent="Competition Approval Desk";
  $("approvalModalBody").innerHTML='<div class="modal-section"><h3>YOUR REVIEW · NOT PUBLISHED</h3><p>The bots have prepared the proposal. Check the prize, ticket economics, wording and dates. Add your own photo, save, then approve it yourself. Nothing appears on the demo shop until you approve.</p></div><div class="modal-section"><label>Competition title</label><input id="proposalTitle" value="'+safe(comp.title)+'"><label>Prize / prize package</label><input id="proposalPrize" value="'+safe(comp.prize)+'"><label>Prize value (£)</label><input id="proposalPrizeValue" type="number" min="1" step="1" value="'+Math.floor(Number(comp.prize_value||0))+'"><label>Ticket price (£)</label><input id="proposalTicketPrice" type="number" min="0.01" step="0.01" value="'+Number(comp.ticket_price||0)+'"><label>Maximum tickets</label><input id="proposalTicketLimit" type="number" min="1" step="1" value="'+Number(comp.ticket_limit||0)+'"><label>Description</label><textarea id="proposalDescription" rows="3">'+safe(comp.description||"")+'</textarea><label>Proposed closing date (optional)</label><input id="proposalClosingDate" type="date" value="'+safe(comp.closing_date||"")+'"><label>Competition rules / notes</label><textarea id="proposalRules" rows="3">'+safe(comp.rules||"")+'</textarea><div class="proposal-photo"><label>Your competition photo</label><div class="fine">Create artwork with ChatGPT or upload a photo from your phone. The photo is saved to this fictional proposal and is not published until you approve.</div><label class="fine" for="proposalArtPrompt">Image description</label><textarea id="proposalArtPrompt" rows="2" style="width:100%;margin:6px 0;padding:10px;border-radius:9px" placeholder="Describe the pet, prize and style you want…">Create premium, photorealistic pet prize competition artwork for '+safe(comp.title)+'. No text, logos or watermarks.</textarea><button type="button" class="btn" id="createProposalArt">✦ Create with ChatGPT</button><label class="btn" style="display:inline-block;margin:8px 0">＋ Upload from phone<input id="proposalPhoto" type="file" accept="image/jpeg,image/png,image/webp" style="display:none"></label><div class="fine">Choose a JPG, PNG or WebP image under 8 MB.</div><img id="proposalPhotoPreview" alt="Competition photo preview" style="display:'+(comp.image_url?'block':'none')+';width:100%;max-height:180px;object-fit:cover;border-radius:10px;margin-top:8px" src="'+(comp.image_url||"")+'"><div id="proposalPhotoStatus" class="fine">'+(comp.image_url?'Photo attached':'Photo required before approval')+'</div></div></div><div class="modal-section"><h3>COMP PREVIEW · INSTANT-WIN REGISTER</h3><p>These winning ticket numbers were randomly allocated from this competition&#39;s own ticket pool before publication. You can change the animal emoji on each available prize tile; the ticket number and prize value stay locked.</p><div class="event" style="margin:10px 0;padding:12px"><b>GROWING COMPETITION · SUGGESTED PRIZE BUDGET</b><div class="form-grid"><label>Prize budget (% of maximum ticket turnover)<input id="proposalPrizeBudgetPercent" type="number" min="1" max="80" step="1" value="30"></label><label>Suggested total prize pot (£)<input id="proposalSuggestedPrizePot" type="text" readonly value="£0.00"></label></div><p class="fine">The suggested prize pot grows automatically as you increase ticket quantity or ticket price. This is a planning guide, not a guaranteed profit figure. You remain in control of the final prizes.</p><button type="button" class="btn" id="applySuggestedPrizePot">Apply suggested prize package</button></div><div class="form-grid" style="margin:10px 0"><label>Main prize value (£)<input id="proposalPrizeValueMirror" type="number" min="1" step="1" value="'+Number(comp.prize_value||0)+'" disabled></label><label>Instant-win prize total (£)<input id="proposalInstantTotal" type="text" readonly value="'+money(instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label><label>Total prize commitment (£)<input id="proposalTotalPrize" type="text" readonly value="'+money(Number(comp.prize_value||0)+instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label></div><div id="proposalPrizeEditor" class="list">'+instantWins.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.prize_label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.prize_value||0)+'"></label><div class="fine">Current random ticket #'+String(w.ticket_number).padStart(String(comp.ticket_limit||0).length,"0")+' · icon '+safe(w.emoji||"🐾")+'</div><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("")+'</div><button type="button" class="btn" id="addInstantPrize">＋ Add another prize</button><p class="fine">Change prize descriptions and values, add or remove winners, and the total prize commitment and forecasts will update. Saving changes regenerates the random winning ticket numbers before publication. Gold = available; won tickets turn grey after a simulated win.</p></div><div class="modal-section"><h3>FINANCIAL CHECK · 50% / 70% / 100% SELL-THROUGH</h3><p><b>Viability at 70% (80% target profit margin):</b> '+safe(plan.viability||"Not checked")+'</p><p><b>Maximum ticket turnover:</b> '+money(gross)+'</p><p><b>Main prize cost:</b> '+money(comp.prize_value)+'</p><p><b>Instant-win prize commitment:</b> '+money(plan.instantPrizeCost||0)+'</p><p><b>Break-even estimate:</b> '+num(plan.breakEvenTickets)+' tickets</p>'+(plan.forecasts||[]).map(f=>'<p><b>'+Math.round(Number(f.sellThrough)*100)+'% sold:</b> '+money(f.revenue)+' revenue · '+money(f.profit)+' estimated profit</p>').join("")+'<p class="fine">Planning assumptions include 1.5% + £0.20/order payment fees, £84 marketing, £84 operating costs and 5% of positive surplus to Paw Fund. This is a fictional model, not actual supplier quotes, confirmed VAT treatment, legal approval or guaranteed profit.</p></div>';
  const financeInputs='<div class="modal-section"><h3>EDITABLE BUSINESS COST ASSUMPTIONS</h3><div class="form-grid"><label>Marketing (£)<input id="proposalMarketing" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.marketing??84)+'"></label><label>Operating costs (£)<input id="proposalOperating" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.operating??84)+'"></label><label>Payment fee (%)<input id="proposalFeePercent" type="number" min="0" max="100" step=".01" value="'+Number(plan.assumptions?.paymentFeePercent??1.5)+'"></label><label>Fee per order (£)<input id="proposalOrderFee" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.perOrderFee??.20)+'"></label><label>Average tickets per order<input id="proposalTicketsOrder" type="number" min="1" step="1" value="'+Number(plan.assumptions?.averageTicketsPerOrder??2)+'"></label><label>Paw Fund (%)<input id="proposalPawPercent" type="number" min="0" max="100" step=".1" value="'+Number(plan.assumptions?.pawFundPercent??5)+'"></label></div><div id="proposalLiveForecast" class="fine" style="margin-top:10px"></div></div>';
  $("approvalModalBody").insertAdjacentHTML("beforeend",financeInputs);
  const readProposalPrizes=()=>Array.from($("proposalPrizeEditor")?.querySelectorAll(".proposal-prize-row")||[]).map(row=>({label:row.querySelector("[data-prize-label]")?.value.trim()||"",value:roundPrizeDown(row.querySelector("[data-prize-value]")?.value||0),emoji:"🐾"}));
  const renderProposalPrizeEditor=(items)=>{$("proposalPrizeEditor").innerHTML=items.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.value||0)+'"></label><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("");};
  const suggestedPrizePot=()=>roundPrizeDown(Math.max(0,Number($("proposalTicketLimit").value)||0)*Math.max(0,Number($("proposalTicketPrice").value)||0)*Math.min(80,Math.max(1,Number($("proposalPrizeBudgetPercent").value)||30))/100);
  const updateProposalPrizeTotals=()=>{const rows=readProposalPrizes(),extra=rows.reduce((n,w)=>n+(Number.isFinite(w.value)?roundPrizeDown(w.value):0),0),main=roundPrizeDown($("proposalPrizeValue").value);$("proposalInstantTotal").value=money(extra);$("proposalTotalPrize").value=money(main+extra);$("proposalSuggestedPrizePot").value=money(suggestedPrizePot());};
  $("applySuggestedPrizePot").onclick=()=>{const pot=suggestedPrizePot(),main=roundPrizeDown(pot*.6),instant=Math.max(0,pot-main),q=Math.max(1,Math.floor(Number($("proposalTicketLimit").value)||1)),count=Math.max(1,Math.min(100,Math.ceil(q/500),instant||1)),each=roundPrizeDown(instant/count);$("proposalPrizeValue").value=main.toFixed(2);$("proposalPrizeValueMirror").value=main.toFixed(2);const rows=Array.from({length:count},(_,i)=>({label:"Instant-win cash prize "+(i+1),value:each,emoji:"🐾"}));renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("addInstantPrize").onclick=()=>{const rows=readProposalPrizes();rows.push({label:"New instant-win prize",value:10});renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("proposalPrizeEditor").addEventListener("click",event=>{const button=event.target.closest("[data-remove-prize]");if(!button)return;const rows=readProposalPrizes();rows.splice(Number(button.dataset.removePrize),1);renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();});
  $("proposalPrizeEditor").addEventListener("input",()=>{updateProposalPrizeTotals();updateProposalForecast();});
  const updateProposalForecast=()=>{
    const q=Math.max(0,Math.floor(Number($("proposalTicketLimit").value)||0)),p=Math.max(0,Number($("proposalTicketPrice").value)||0),main=roundPrizeDown($("proposalPrizeValue").value),extra=readProposalPrizes().reduce((n,w)=>n+roundPrizeDown(w.value),0);
    const marketing=Number($("proposalMarketing").value)||0,operating=Number($("proposalOperating").value)||0,fee=Number($("proposalFeePercent").value)||0,orderFee=Number($("proposalOrderFee").value)||0,avg=Math.max(1,Number($("proposalTicketsOrder").value)||1),pawRate=Number($("proposalPawPercent").value)||0;
    const prize=main+extra,gross=q*p;let html='<b>Live recalculation · maximum turnover '+money(gross)+'</b>';
    for(const ratio of [.5,.7,1]){const tickets=Math.floor(q*ratio),revenue=tickets*p,fees=revenue*fee/100+Math.max(1,Math.ceil(tickets/avg))*orderFee,before=revenue-prize-fees-marketing-operating,paw=Math.max(0,before)*pawRate/100,profit=before-paw;html+='<p>'+Math.round(ratio*100)+'% sold ('+tickets.toLocaleString('en-GB')+'): '+money(revenue)+' revenue · '+money(profit)+' estimated profit · '+money(paw)+' Paw Fund</p>';}
    $("proposalLiveForecast").innerHTML=html;
  };
  ["proposalPrizeValue","proposalTicketPrice","proposalTicketLimit","proposalPrizeBudgetPercent","proposalMarketing","proposalOperating","proposalFeePercent","proposalOrderFee","proposalTicketsOrder","proposalPawPercent"].forEach(id=>$(id).addEventListener("input",updateProposalForecast));
  $("proposalPrizeValue").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketPrice").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketLimit").addEventListener("input",updateProposalPrizeTotals);
  $("proposalPrizeBudgetPercent").addEventListener("input",updateProposalPrizeTotals);
  updateProposalPrizeTotals();
  updateProposalForecast();
  $("approvalModalActions").innerHTML='<button class="btn" type="button" id="saveProposal">Save edits &amp; photo</button><button class="btn primary" type="button" id="approveProposal" disabled>Approve and publish to demo shop</button><button class="btn" type="button" id="rejectProposal">Reject proposal</button>';
  let imageData=comp.image_url||"";
  let photoSaved=!!comp.image_url;
  $("createProposalArt").onclick=async()=>{const prompt=$("proposalArtPrompt").value.trim();try{window.open("https://chatgpt.com/","_blank");await navigator.clipboard.writeText(prompt);$("proposalPhotoStatus").textContent="Prompt copied. In ChatGPT, create the image, save it to your phone, then return here and tap Upload from phone.";}catch(e){$("proposalPhotoStatus").textContent="ChatGPT opened. Copy the image description above, create the image, save it to your phone, then upload it here.";}};
  const fileInput=$("proposalPhoto");
  fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){$("proposalPhotoStatus").textContent="Choose a JPG, PNG or WebP photo under 8 MB.";fileInput.value="";return;}try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});const img=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=reject;x.src=data});const canvas=document.createElement("canvas");const scale=Math.min(1,1200/img.width,900/img.height);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);imageData=canvas.toDataURL("image/jpeg",.78);$("proposalPhotoPreview").src=imageData;$("proposalPhotoPreview").style.display="block";photoSaved=false;$("proposalPhotoStatus").textContent="Photo ready — tap Save edits & photo."; $("approveProposal").disabled=true;}catch(e){$("proposalPhotoStatus").textContent="Could not read that photo. Please try another."}};
  $("approvalModalBody").querySelectorAll("[data-save-win-emoji]").forEach(button=>button.onclick=async()=>{const ticket=Number(button.dataset.saveWinEmoji),field=$("approvalModalBody").querySelector('[data-win-emoji="'+ticket+'"]');try{await api("/api/admin/demo/control",{action:"instant_win_emoji",value:{competition_key:comp.competition_key,ticket_number:ticket,emoji:field.value}});await refresh();alert("Animal icon saved. The winning ticket number and prize value have not changed.");}catch(e){alert(e.message)}});
  $("saveProposal").onclick=async()=>{try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await refresh();photoSaved=!!imageData;$("proposalPhotoStatus").textContent="Photo saved. Still waiting for your explicit approval.";$("approveProposal").disabled=!photoSaved;}catch(e){alert(e.message)}};
  $("approveProposal").disabled=!photoSaved;
  $("approveProposal").onclick=async()=>{if(!imageData||!photoSaved){alert("Add your competition photo and tap Save edits & photo before approving.");return;}try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await api("/api/admin/demo/control",{action:"approval",value:{id:activeApprovalId,decision:"approved"}});activeApprovalId=null;closeModal("approvalModal");await refresh();}catch(e){alert(e.message)}};
  $("rejectProposal").onclick=()=>decidePopupApproval("rejected");
  $("approvalModal").classList.add("open");return;
 }
 $("approvalModalTitle").textContent=a.title;
 $("approvalModalBody").innerHTML='<div class="modal-section"><h3>WHY THE ROBOTS NEED YOU</h3><p>'+safe(a.details)+'</p></div>';
 $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="popupApprove">Approve demo only</button><button class="btn" type="button" id="popupReject">Reject</button>';
 $("popupApprove").onclick=()=>decidePopupApproval("approved");$("popupReject").onclick=()=>decidePopupApproval("rejected");$("approvalModal").classList.add("open");
}
async function decidePopupApproval(decision){if(!activeApprovalId)return;const id=activeApprovalId;activeApprovalId=null;closeModal("approvalModal");await control("approval",{id,decision});}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refresh(){try{render(await api("/api/admin/demo/state"));}catch(e){$("runStatus").textContent="● CONNECTION ISSUE";$("feed").textContent=e.message;}}
$("simulationToggle").addEventListener("click",async()=>{const running=currentDemoData?.state?.status==="running";const button=$("simulationToggle");button.disabled=true;try{await control(running?"pause":"resume");}finally{button.disabled=false;}});
async function control(action,value){const button=action==="paw_contribution"?$("addPaw"):null;if(button)button.disabled=true;const requestId=["paw_contribution","withdrawal_request"].includes(action)?(action==="paw_contribution"?"paw-":"withdrawal-")+Date.now()+"-"+Math.random().toString(36).slice(2):undefined;try{await api("/api/admin/demo/control",{action,value,requestId});await refresh();}catch(e){alert(e.message);}finally{if(button)button.disabled=false;}}
$("createTestWithdrawal").onclick=()=>{if(!confirm("Create a fictional £1,250 winner withdrawal request? This is a training scenario only."))return;control("withdrawal_request",{test:true});};
$("toggleCompetitionCreation").onclick=()=>control("competition_creation",!currentDemoData?.state?.competitionCreationPaused);$("createExtraCompetition").onclick=()=>control("create_extra_competition");
$("addPaw").onclick=()=>{const amount=Number($("pawAmount").value);if(!Number.isFinite(amount)||amount<=0){alert("Enter an amount greater than £0.");return;}control("paw_contribution",amount).then(()=>{$("pawAmount").value="";});};
$("pause").onclick=()=>control("pause");$("resume").onclick=()=>control("resume");$("advance").onclick=()=>control("advance");$("scenario").onchange=async e=>{await control("scenario",e.target.value);await control("advance");};$("speed").onchange=async e=>{await control("speed",Number(e.target.value));await control("advance");};$("reset").onclick=async()=>{if(!confirm("Reset the entire fictional demo business and its history? This cannot be undone."))return;const button=$("reset");button.disabled=true;button.textContent="Resetting…";$("runStatus").textContent="● RESETTING DEMO";try{const result=await api("/api/admin/demo/control",{action:"reset"});render(result);$("runStatus").textContent="● RESET COMPLETE";button.textContent="Reset complete";alert("Demo reset successfully. Visitors, sales, members, competitions and demo finance are back to zero. Press Start demo and your first pre-made competition will be prepared for your approval.");}catch(error){$("runStatus").textContent="● RESET FAILED";button.textContent="Try reset again";alert("The demo was NOT reset. "+(error?.message||"Please check your admin session and try again."));}finally{button.disabled=false;}};
document.addEventListener("click",event=>{const button=event.target.closest(".app-tabs button[data-app-view]");if(!button)return;event.preventDefault();event.stopPropagation();const view=button.dataset.appView;if(!["home","team","competitions","performance","alerts","more"].includes(view))return;document.body.dataset.appView=view;document.querySelectorAll(".app-tabs button[data-app-view]").forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-current",active?"page":"false");});const wrap=document.querySelector(".wrap");if(wrap)wrap.scrollTo({top:0,behavior:"auto"});});refresh();
</script></body></html>`;
}

  const revenue=Math.max(0,Number(sales)||0);
  const count=Math.max(0,Math.floor(Number(orders)||0));
  const rate=Math.max(0,Number(feePercent)||0);
  const fixed=Math.max(0,Number(perOrderFee)||0);
  return Number((revenue*rate/100+count*fixed).toFixed(2));
}
export function allocateOperatingCost(competitionRevenue,totalBusinessRevenue,totalBusinessOperatingCost){
  const revenue=Math.max(0,Number(competitionRevenue)||0);
  const totalRevenue=Math.max(0,Number(totalBusinessRevenue)||0);
  const totalOperating=Math.max(0,Number(totalBusinessOperatingCost)||0);
  if(totalRevenue<=0||revenue<=0||totalOperating<=0)return 0;
  return Number((totalOperating*revenue/totalRevenue).toFixed(2));
}
const ROBOT_AVATARS={"director":'/assets/robot-avatars/IMG_4724.webp',"competition":'/assets/robot-avatars/IMG_4725.webp',"finance":'/assets/robot-avatars/IMG_4726.webp',"marketing":'/assets/robot-avatars/IMG_4727.webp',"social":'/assets/robot-avatars/IMG_4728.webp',"support":'/assets/robot-avatars/IMG_4729.webp',"website":'/assets/robot-avatars/IMG_4730.webp',"security":'/assets/robot-avatars/IMG_4731.webp',"growth":'/assets/robot-avatars/IMG_4732.webp',"compliance":'/assets/robot-avatars/IMG_4733.webp',"pawfund":'/assets/robot-avatars/IMG_4734.webp',"retention":'/assets/robot-avatars/IMG_4735.webp',"prize_sourcing":'/assets/robot-avatars/IMG_4736.webp',"competition_quality":'/assets/robot-avatars/IMG_4737.webp',"ticket_engine":'/assets/robot-avatars/IMG_4738.webp',"instant_wins":'/assets/robot-avatars/IMG_4739.webp',"draw_integrity":'/assets/robot-avatars/IMG_4740.webp',"member_onboarding":'/assets/robot-avatars/IMG_4741.webp',"pet_profiles":'/assets/robot-avatars/IMG_4742.webp',"community":'/assets/robot-avatars/IMG_4743.webp',"seo_content":'/assets/robot-avatars/IMG_4744.webp',"email_content":'/assets/robot-avatars/IMG_4745.webp',"analytics":'/assets/robot-avatars/IMG_4746.webp',"partnerships":'/assets/robot-avatars/IMG_4747.webp',"prize_fulfilment":'/assets/robot-avatars/IMG_4748.webp',"payment_reconciliation":'/assets/robot-avatars/IMG_4749.webp',"refunds_disputes":'/assets/robot-avatars/IMG_4750.webp',"privacy":'/assets/robot-avatars/IMG_4751.webp',"accessibility":'/assets/robot-avatars/IMG_4752.webp',"reporting":'/assets/robot-avatars/IMG_4753.webp'};
const robotAvatar=id=>ROBOT_AVATARS[id]||'';
const nowIso = () => new Date().toISOString();
const money = n => Math.round(Number(n)||0);
const roundPrizeDown = value => { const n=Math.max(0,Number(value)||0); const step=n>=10000?1000:n>=1000?500:n>=100?50:5; return Math.floor(n/step)*step; };
// Share demo schema setup across requests handled by the same Worker isolate.
// The previous implementation reissued every CREATE/ALTER/INDEX statement whenever
// getState() ran, including every simulator tick and Robot HQ refresh.
const demoSchemaPromises = new WeakMap();

function schema(db) {
  const ready = demoSchemaPromises.get(db);
  if (ready) return ready;
  const pending = initializeDemoSchema(db).catch(error => {
    demoSchemaPromises.delete(db);
    throw error;
  });
  demoSchemaPromises.set(db, pending);
  return pending;
}

async function initializeDemoSchema(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_state (id INTEGER PRIMARY KEY CHECK(id=1), state_json TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT NOT NULL UNIQUE, event_type TEXT NOT NULL, actor TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, task_key TEXT NOT NULL UNIQUE, robot TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal', details TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, approval_key TEXT NOT NULL UNIQUE, category TEXT NOT NULL, title TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, decided_at TEXT)`).run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_competitions (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, prize TEXT NOT NULL, prize_value REAL NOT NULL, ticket_price REAL NOT NULL, ticket_limit INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', closing_date TEXT NOT NULL DEFAULT '', rules TEXT NOT NULL DEFAULT '')").run();
  for(const [col,def] of [["published_at","TEXT"],["financial_json","TEXT NOT NULL DEFAULT '{}'"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_instant_wins (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, prize_label TEXT NOT NULL, prize_value REAL NOT NULL DEFAULT 0, emoji TEXT NOT NULL DEFAULT '🐾', status TEXT NOT NULL DEFAULT 'available', winner_name TEXT, winner_email TEXT, won_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', won_sim_hours REAL NOT NULL DEFAULT 0, UNIQUE(competition_key,ticket_number))").run();
  for(const [col,def] of [["fulfilment_status","TEXT NOT NULL DEFAULT 'winner_selected'"],["won_sim_hours","REAL NOT NULL DEFAULT 0"]]){try{await db.prepare("ALTER TABLE pp_demo_instant_wins ADD COLUMN "+col+" "+def).run();}catch{}}
  for(const [col,def] of [["description","TEXT NOT NULL DEFAULT ''"],["image_url","TEXT NOT NULL DEFAULT ''"],["closing_date","TEXT NOT NULL DEFAULT ''"],["rules","TEXT NOT NULL DEFAULT ''"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_customers (customer_key TEXT PRIMARY KEY, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, order_count INTEGER NOT NULL DEFAULT 0, ticket_count INTEGER NOT NULL DEFAULT 0, total_spend REAL NOT NULL DEFAULT 0)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_orders (order_key TEXT PRIMARY KEY, customer_key TEXT NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, competition_key TEXT NOT NULL, ticket_quantity INTEGER NOT NULL, amount REAL NOT NULL, status TEXT NOT NULL DEFAULT 'paid_demo', created_at TEXT NOT NULL)").run();
  try { await db.prepare("ALTER TABLE pp_demo_entries ADD COLUMN order_key TEXT NOT NULL DEFAULT ''").run(); } catch {}
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS pp_demo_ticket_unique ON pp_demo_entries(competition_key,ticket_number)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_entries_order_idx ON pp_demo_entries(order_key)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_winners (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize TEXT NOT NULL, status TEXT NOT NULL, drawn_at TEXT NOT NULL, notified_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', drawn_sim_hours REAL NOT NULL DEFAULT 0)").run();
  try { await db.prepare("ALTER TABLE pp_demo_winners ADD COLUMN drawn_sim_hours REAL NOT NULL DEFAULT 0").run(); } catch {}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, name TEXT NOT NULL, daily_budget REAL NOT NULL, status TEXT NOT NULL, spend_day INTEGER NOT NULL DEFAULT 0, spent_today REAL NOT NULL DEFAULT 0, spent_total REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, post_key TEXT NOT NULL UNIQUE, campaign_key TEXT NOT NULL, platform TEXT NOT NULL, caption TEXT NOT NULL, creative_brief TEXT NOT NULL, status TEXT NOT NULL, reach INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_robot_controls (robot_id TEXT PRIMARY KEY, is_paused INTEGER NOT NULL DEFAULT 0, paused_until TEXT, note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, request_key TEXT NOT NULL UNIQUE, winner_id INTEGER, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize_label TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>0), status TEXT NOT NULL CHECK(status IN ('auto_queue','manual_review','approved','paid','rejected')), source TEXT NOT NULL DEFAULT 'winner', requested_at TEXT NOT NULL, reviewed_at TEXT, paid_at TEXT, admin_notes TEXT NOT NULL DEFAULT '')").run();
  // Create indexes only after every table exists; this also supports clean first-time installs.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_comp_idx ON pp_demo_instant_wins(competition_key,status,prize_value DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_competitions_status_id_idx ON pp_demo_competitions(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_status_id_idx ON pp_demo_campaigns(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_competition_idx ON pp_demo_campaigns(competition_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_posts_campaign_status_id_idx ON pp_demo_posts(campaign_key,status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_competition_idx ON pp_demo_orders(competition_key)").run();
  // The simulator's recent-orders panel sorts by creation time; this lets D1 stop after the newest 30.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_created_idx ON pp_demo_orders(created_at DESC,order_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_robot_status_idx ON pp_demo_tasks(robot,status)").run();
  // The hourly workflow filters outstanding tasks and undelivered prizes by status.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_status_robot_idx ON pp_demo_tasks(status,robot)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_winners_fulfilment_idx ON pp_demo_winners(fulfilment_status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_fulfilment_idx ON pp_demo_instant_wins(status,fulfilment_status,id)").run();
}
async function event(db,key,type,actor,target,message,payload={}) {
  await db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) VALUES(?,?,?,?,?,?,?)")
    .bind(key,type,actor,target,message,JSON.stringify(payload),nowIso()).run();
}

const COMPETITION_IDEAS=[
  {title:"The Cosy Companion Bundle",prize:"Luxury pet hamper",value:250,ticketPrice:1.99,ticketLimit:500},
  {title:"Paws & Play Garden Pack",prize:"Pet-friendly garden play bundle",value:400,ticketPrice:2.49,ticketLimit:600},
  {title:"The Pampered Paws Treat",prize:"Pet grooming and care package",value:300,ticketPrice:1.99,ticketLimit:500},
  {title:"Adventure Buddy Bundle",prize:"Outdoor pet adventure bundle",value:350,ticketPrice:2.49,ticketLimit:600},
  {title:"The Big Paws Cash Prize",prize:"£500 cash prize",value:500,ticketPrice:2.99,ticketLimit:1000}
];
async function createCompetitionDraft(db,state,cycleKey,options={}){
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const competitionKey=options.competitionKey||"demo-competition-cycle-"+cycle;
  const existing=options.existingCompetitionKeys
    ? (options.existingCompetitionKeys.has(competitionKey) ? {id:true} : null)
    : await db.prepare("SELECT id FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(existing)return null;
  const ideaIndex=Number.isInteger(options.ideaIndex)?options.ideaIndex%COMPETITION_IDEAS.length:(state.day-1)%COMPETITION_IDEAS.length;
  const idea=COMPETITION_IDEAS[ideaIndex];
  const createdAt=nowIso();
  const ticketPrice=Number(idea.ticketPrice),ticketLimit=Number(idea.ticketLimit),grossPotential=Number((ticketPrice*ticketLimit).toFixed(2));
  const prizeSets=[
    [...Array.from({length:10},()=>({label:"Pet Treat Voucher",value:5,emoji:"🐶"})),...Array.from({length:5},()=>({label:"Pet Shop Voucher",value:10,emoji:"🐱"}))],
    [...Array.from({length:5},()=>({label:"Treat Bundle",value:5,emoji:"🐰"})),...Array.from({length:5},()=>({label:"Grooming Voucher",value:10,emoji:"🐩"})),...Array.from({length:2},()=>({label:"Pet Store Bundle",value:25,emoji:"🐾"}))],
    Array.from({length:15},(_,i)=>({label:i<5?"Grooming Treat":i<10?"Pet Toy Treat":"Healthy Snack Pack",value:5,emoji:["🐹","🐶","🐱"][i%3]})),
    [...Array.from({length:5},()=>({label:"Adventure Pet Voucher",value:10,emoji:"🐕"})),...Array.from({length:2},()=>({label:"Adventure Accessories Pack",value:25,emoji:"🦮"}))],
    [...Array.from({length:10},()=>({label:"Paws Cash Bonus",value:5,emoji:"🐾"})),...Array.from({length:5},()=>({label:"Big Paws Cash Bonus",value:10,emoji:"🐶"}))]
  ];
  const instantPrizes=prizeSets[ideaIndex];
  const instantPrizeCost=instantPrizes.reduce((sum,p)=>sum+p.value,0);
  const totalPrizeCost=Number((Number(idea.value)+instantPrizeCost).toFixed(2));
  const expected=[];
  for(const sellThrough of [0.5,0.7,1]){
    const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
    const estimatedOrders=Math.max(1,Math.ceil(tickets/2));
    const fees=Number((revenue*.015+estimatedOrders*.20).toFixed(2));
    const marketing=84,operating=84;
    const beforePaw=Number((revenue-totalPrizeCost-fees-marketing-operating).toFixed(2));
    const paw=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    const profit=Number((beforePaw-paw).toFixed(2));
    expected.push({sellThrough,tickets,revenue,fees,marketing,operating,totalPrizeCost,pawFund:paw,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0});
  }
  const target=expected[1],targetProfitMarginPercent=80;
  const viability=target.profit<=0?"RED":target.margin>=targetProfitMarginPercent?"GREEN":"AMBER";
  const financial={maximumGross:grossPotential,mainPrizeCost:Number(idea.value),instantPrizeCost,totalPrizeCost,targetProfitMarginPercent,assumptions:{paymentFeePercent:1.5,perOrderFee:0.20,averageTicketsPerOrder:2,marketing:84,operating:84,pawFundPercent:5},forecasts:expected,breakEvenTickets:Math.min(ticketLimit,Math.ceil((totalPrizeCost+84+84)/(ticketPrice*(1-.015)-.10))),viability,checkedAt:createdAt};
  const status=viability==="RED"?"rejected_financial":"awaiting_owner_review";
  await db.prepare("INSERT OR IGNORE INTO pp_demo_competitions(competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json) VALUES(?,?,?,?,?,?,?,?,?)").bind(competitionKey,idea.title,idea.prize,idea.value,ticketPrice,ticketLimit,status,createdAt,JSON.stringify(financial)).run();
  const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
  for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
  const statements=instantPrizes.map((prize,i)=>db.prepare("INSERT OR IGNORE INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(competitionKey,pool[i],prize.label,prize.value,prize.emoji));
  if(statements.length)await db.batch(statements);
  const financialPlan="COMPETITION FINANCIAL CHECK · "+viability+" at the 70% planning case against the 80% target profit margin. Main prize £"+Number(idea.value).toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Maximum gross turnover £"+grossPotential.toFixed(2)+". Forecasts: 50% sold £"+expected[0].revenue.toFixed(2)+" revenue / £"+expected[0].profit.toFixed(2)+" estimated profit; 70% sold £"+expected[1].revenue.toFixed(2)+" revenue / £"+expected[1].profit.toFixed(2)+" estimated profit; sell-out £"+expected[2].revenue.toFixed(2)+" revenue / £"+expected[2].profit.toFixed(2)+" estimated profit. Estimated break-even: "+financial.breakEvenTickets+" tickets. Assumptions: 1.5% plus £0.20 per order, 7-day marketing £84, operating cost £84, Paw Fund 5% of positive surplus. These are fictional planning assumptions, not actual quotes, guaranteed results, VAT advice or legal approval.";
  if(viability==="RED"){
    await event(db,cycleKey+":competition-rejected-finance","competition_rejected_finance","Finance & Reconciliation","Competition Operations","A fictional competition failed the 70% sell-through viability check and was automatically rejected before owner approval.",{competitionKey,financial,demoOnly:true});
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-red","finance","Reject financially unviable competition","completed","urgent",financialPlan,createdAt,createdAt).run();
    return competitionKey;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition:"+competitionKey,"competition_proposal","Approve demo competition: "+idea.title,financialPlan+" Instant-win numbers are generated and stored before approval. Proposal remains unpublished until you approve it. DEMO ONLY.","pending",createdAt).run();
  await event(db,cycleKey+":competition-created","approval_requested","Competition Operations","Owner","A financially checked fictional competition proposal is ready for your review. It will not publish until you approve it.",{competitionKey,viability,financial,demoOnly:true,approvalRequired:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-proposal","competition","Prepare and financially check competition proposal","working",viability==="AMBER"?"high":"normal",idea.title+" · Main prize £"+idea.value+" · Instant wins £"+instantPrizeCost+" · Ticket £"+ticketPrice.toFixed(2)+" · Cap "+ticketLimit+" · Viability "+viability+". Routed to owner approval; no public competition is created.",createdAt,createdAt).run();
  return competitionKey;
}
async function createSocialPack(db,competitionKey,createdAt){
  const competition=await db.prepare("SELECT * FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(!competition)throw new Error("The demo competition could not be found.");
  const campaignKey="demo-campaign-"+competitionKey;
  const existing=await db.prepare("SELECT id,status FROM pp_demo_campaigns WHERE campaign_key=?").bind(campaignKey).first();
  if(existing && existing.status!=="compliance_blocked")return;
  if(existing){
    await db.prepare("UPDATE pp_demo_campaigns SET status=? WHERE campaign_key=?").bind("awaiting_content_approval",campaignKey).run();
    await db.prepare("UPDATE pp_demo_tasks SET status=?,details=?,updated_at=? WHERE task_key=?").bind("completed","Previous false-positive compliance block cleared after correcting demo-label matching. Content is being rechecked; owner approval is still required.",createdAt, "compliance-block:"+campaignKey).run();
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_campaigns(campaign_key,competition_key,name,daily_budget,status,created_at) VALUES(?,?,?,?,?,?)").bind(campaignKey,competitionKey,"Launch awareness · "+competition.title,12,"awaiting_content_approval",createdAt).run();
  const posts=[
    ["Facebook","🐾 Meet our latest fictional prize idea: "+competition.title+"! The demo prize is "+competition.prize+". Explore the mock competition in our private practice shop. DEMO ONLY — no real entries or prizes.","Friendly community update with the prize details and a clear demo-only label."],
    ["Instagram","A little something for your furry best friend 🐾 "+competition.title+" features a fictional "+competition.prize+". Tap through our private demo shop to see how the competition journey could look. DEMO ONLY.","Square feed creative: pet-focused hero image, prize title, concise caption and visible demo label."],
    ["TikTok","POV: your pet spots the "+competition.title+" 🐶🐱 A fictional "+competition.prize+" is being tested in our private demo shop. No real competition is live. #PawsAndPrizes #PetCommunity #DemoOnly","Short vertical video storyboard showing prize reveal, pet reactions and an on-screen DEMO ONLY notice."],
    ["YouTube","DEMO ONLY · Paws & Prizes Preview: "+competition.title+" | A look at the fictional "+competition.prize+". This is a private simulation only; no real entries or prizes are available.","Short-form video title, description and thumbnail brief. Keep the fictional status explicit."]
  ];
  const flagged=posts.filter(([,caption])=>!/demo[\s_-]*only/i.test(caption)||/guaranteed win|guaranteed prize|risk[- ]free|100% chance|buy now or lose/i.test(caption));
  await event(db,"social-compliance:"+campaignKey,"robot_review","Safety & Compliance","Social Media Studio","First-pass demo content check: "+(flagged.length?flagged.map(p=>p[0]).join(", ")+" need revision.":"all four posts contain a clear demo label and no configured high-risk promotional claims."),{campaignKey,flagged:flagged.map(p=>p[0]),demoOnly:true});
  if(flagged.length){
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-block:"+campaignKey,"compliance","Revise flagged social content","blocked","high","Posts requiring revision: "+flagged.map(p=>p[0]).join(", ")+". No owner approval or mock publishing is available until revised.",createdAt,createdAt).run();
    await db.prepare("UPDATE pp_demo_campaigns SET status='compliance_blocked' WHERE campaign_key=?").bind(campaignKey).run();
    return;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("marketing-task:"+campaignKey,"marketing","Prepare campaign brief and demo ad budget","completed","normal","Campaign facts checked against the approved fictional competition. Daily demo budget: £12; no real spend is possible.",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-task:"+campaignKey,"compliance","Complete first-pass social content review","completed","high","Four posts checked for clear demo labelling and configured high-risk claims. This is an automated demo check, not legal or platform approval.",createdAt,createdAt).run();
  for(const [platform,caption,brief] of posts) await db.prepare("INSERT OR IGNORE INTO pp_demo_posts(post_key,campaign_key,platform,caption,creative_brief,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(campaignKey+":"+platform.toLowerCase(),campaignKey,platform,caption,brief,"awaiting_owner_approval",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("social:"+campaignKey,"social_content_pack","Review social campaign: "+competition.title,"Marketing handed the approved demo competition facts to Social Media Studio. Four platform-specific posts are drafted and waiting for your approval. The proposed £12/day budget is fictional; nothing will be published or spent.","pending",createdAt).run();
  await db.prepare("UPDATE pp_demo_campaigns SET status='awaiting_content_approval' WHERE campaign_key=?").bind(campaignKey).run();
  await event(db,"social-pack:"+campaignKey,"approval_requested","Social Media Studio","Owner","Four platform-specific social drafts are ready for your approval. Nothing has been published or spent.",{campaignKey,competitionKey,platforms:posts.map(p=>p[0]),demoOnly:true,approvalRequired:true});
  await event(db,"social-drafts:"+campaignKey,"robot_handoff","Social Media Studio","Safety & Compliance","Four platform-specific draft posts have passed the first-pass demo claims and labelling check and are ready for owner review.",{campaignKey,demoOnly:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("social-task:"+campaignKey,"social","Create four platform-specific competition posts","working","high","Facebook, Instagram, TikTok and YouTube drafts created. Awaiting owner approval; mock feed only.",createdAt,createdAt).run();
}
async function ensureNextCompetitionDraft(db,state,manual=false){
  if(!manual && state.competitionCreationPaused) return null;
  // Keep the proposal-to-publication journey strictly one competition at a
  // time. Existing published competitions may continue selling while the
  // next proposal is prepared, reviewed and given its final artwork approval.
  // Manual "extra draft" requests obey the same queue rule as robot automation.
  const inFlight=await db.prepare(
    "SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1"
  ).first();
  if(inFlight) {
    // Recover a partially-created proposal. Competition rows and instant-win
    // tickets are written before the approval row; if D1 interrupted that
    // sequence, the existing in-flight competition must not block its own
    // approval forever.
    const proposal=await db.prepare("SELECT competition_key,title,financial_json,status FROM pp_demo_competitions WHERE id=?").bind(inFlight.id).first();
    if(proposal) {
      const approvalKey="competition:"+proposal.competition_key;
      const existingApproval=await db.prepare("SELECT id FROM pp_demo_approvals WHERE approval_key=?").bind(approvalKey).first();
      if(!existingApproval) {
        let financial={};
        try { financial=JSON.parse(proposal.financial_json||"{}"); } catch {}
        const details="RECOVERED COMPETITION PROPOSAL · "+String(financial.viability||"Not checked")+
          " at the 70% planning case against the 80% target profit margin. Main prize "+
          Number(financial.mainPrizeCost||0).toFixed(2)+"; instant-win prizes "+
          Number(financial.instantPrizeCost||0).toFixed(2)+"; total prize commitment "+
          Number(financial.totalPrizeCost||0).toFixed(2)+". Maximum gross turnover "+
          Number(financial.maximumGross||0).toFixed(2)+". The competition and its pre-allocated instant-win tickets already exist. "+
          "This recovery creates the missing owner approval request only; it does not publish or approve the competition. DEMO ONLY.";
        await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)")
          .bind(approvalKey,"competition_proposal","Approve demo competition: "+proposal.title,details,"pending",nowIso()).run();
        await event(db,"approval-recovered:"+proposal.competition_key,"approval_requested","Demo recovery","Owner",
          "Recovered the missing owner approval request for an existing unpublished competition. No publication or approval was performed.",
          {competitionKey:proposal.competition_key,demoOnly:true,recovered:true});
      }
    }
    return null;
  }
  const pendingApproval=await db.prepare(
    "SELECT id FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork') LIMIT 1"
  ).first();
  if(pendingApproval) return null;
  const counts=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_competitions").first();
  const sequence=Number(counts?.total||0)+1;
  // The cycle key makes snapshot refreshes idempotent and prevents duplicates.
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const key=manual?"demo-competition-manual-"+Date.now():"demo-competition-cycle-"+cycle;
  const created=await createCompetitionDraft(db,state,key,{
    competitionKey:key,
    ideaIndex:(sequence-1)%COMPETITION_IDEAS.length
  });
  return created?key:null;
}
async function getState(db, initialRow=null) {
  await schema(db);
  let row=initialRow||await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  if(!row) {
    const s={...SEED};
    await db.prepare("INSERT OR IGNORE INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?)").bind(JSON.stringify(s),nowIso()).run();
    row=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    await event(db,"seed:welcome","system","Business Director","All departments","Demo business initialised. All data is fictional and isolated.",{demo:true});
    for(const [id,emoji,name,desc] of ROBOTS) {
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?)")
        .bind("welcome:"+id,id,"Complete initial department check","queued",desc,nowIso(),nowIso()).run();
    }
  }
  try {
    const saved=JSON.parse(row.state_json);
    if(typeof saved.competitionCreationPaused!=="boolean") saved.competitionCreationPaused=true;
    if(typeof saved.ownerStarted!=="boolean") {
      // Legacy demos may have been initialised merely by opening HQ. Preserve every
      // record and counter, but pause them until the owner explicitly starts the trial.
      saved.ownerStarted=false;saved.status="paused";saved.startedAt=null;saved.lastTickAt=null;saved.trialEndsAt=null;
      await saveState(db,saved);
    }
    // Existing simulation data is never auto-cleared by a migration. Only the explicit owner reset action may reset it.
    return saved;
  } catch { return {...SEED,status:"paused"}; }
}
async function saveState(db,s) {
  await db.prepare("INSERT INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json,updated_at=excluded.updated_at")
    .bind(JSON.stringify(s),nowIso()).run();
}
function roll(key) {
  let h=2166136261; for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)/4294967295;
}
export function scheduledTickPlan(lastTickAt,pendingCatchupHours,now,remainingHours=Number.POSITIVE_INFINITY) {
  const scheduleSlot=new Date(now).toISOString().slice(0,13);
  const lastScheduleSlot=lastTickAt?new Date(lastTickAt).toISOString().slice(0,13):"";
  if(scheduleSlot===lastScheduleSlot) return {scheduleSlot,duplicate:true,hours:0,pendingCatchupHours:Math.max(0,Number(pendingCatchupHours||0))};
  const lastTickMs=Date.parse(lastTickAt||"");
  const elapsedHours=Number.isFinite(lastTickMs)?Math.max(1,Math.floor((now-lastTickMs)/3600000)):1;
  const availableHours=elapsedHours+Math.max(0,Number(pendingCatchupHours||0));
  const remaining=Math.max(0,Number(remainingHours)||0);
  const hours=Math.min(6,availableHours,remaining);
  const pending=hours>=remaining?0:Math.max(0,availableHours-hours);
  return {scheduleSlot,duplicate:false,hours,pendingCatchupHours:pending};
}

export async function demoTick(db, source="scheduled", initialState=null) {
  let s=initialState||await getState(db);
  const now=Date.now();
  const trialExpired=!!s.trialEndsAt && now>=Date.parse(s.trialEndsAt);
  if(!s.ownerStarted || s.status!=="running" || trialExpired) {
    if(s.ownerStarted && trialExpired){s.status="expired";await saveState(db,s);}
    return s;
  }
  // A one-minute owner pause expires automatically. Clear its control and re-queue
  // the robot's paused tasks; indefinite pauses have paused_until=NULL and remain.
  const expiredRobotPauses=await db.prepare(
    "SELECT robot_id,paused_until FROM pp_demo_robot_controls WHERE is_paused=1 AND paused_until IS NOT NULL AND paused_until<=?"
  ).bind(nowIso()).all();
  for(const control of expiredRobotPauses.results||[]) {
    await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=? AND is_paused=1 AND paused_until=?")
      .bind(control.robot_id,control.paused_until).run();
    await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Timed owner pause expired; robot re-queued.',updated_at=? WHERE robot=? AND status='paused'")
      .bind(nowIso(),control.robot_id).run();
    await event(db,"robot-control-expired:"+control.robot_id+":"+control.paused_until,"robot_pause_expired","System",control.robot_id,"The one-minute owner pause expired and the robot was returned to the queue.",{robotId:control.robot_id,pausedUntil:control.paused_until,demoOnly:true});
  }
  const remainingHours=Number.POSITIVE_INFINITY;
  const plan=scheduledTickPlan(s.lastTickAt,s.pendingCatchupHours,now,remainingHours);
  const scheduleSlot=plan.scheduleSlot;
  if(source==="scheduled" && plan.duplicate) return s;
  let hours=Number(s.speed||1);
  if(source==="scheduled") {
    hours=plan.hours;
    s.pendingCatchupHours=plan.pendingCatchupHours;
  }
  hours=Math.min(hours,remainingHours);
  const key=source==="scheduled"?"tick:"+scheduleSlot:"manual:"+now;
  const scenario=s.scenario||"balanced";
  const r=roll((source==="manual"?key:scheduleSlot)+scenario);
  const visitorRate=scenario==="quiet"?.55:scenario==="surge"?8:1;
  // Scheduled ticks normally advance one simulated business hour; delayed ticks catch up in bounded batches. The simulation remains capped at 720 hours. Traffic rates below are per simulated hour.
  // Traffic targets represent a busy online competition business, not a hard ceiling.
  // Campaign clicks are added on top of the organic/direct visitor baseline below.
  const visitsPerHour=scenario==="quiet"?300:scenario==="surge"?3000:1200;
  const expectedVisits=visitsPerHour*hours;
  let visits=Math.floor(expectedVisits)+(roll(key+":traffic-fraction")<expectedVisits%1?1:0);
  let socialClicks=0,socialSpend=0;
  const campaignHours=Math.min(24,hours);
  // One LEFT JOIN loads active campaigns and their eligible posts together.
  // LEFT JOIN preserves campaigns with no approved posts, so budget/status updates still run.
  const campaignRows=await db.prepare("SELECT c.*,p.id AS post_id,p.post_key,p.platform,p.status AS post_status,p.reach AS post_reach,p.clicks AS post_clicks FROM pp_demo_campaigns c LEFT JOIN pp_demo_posts p ON p.campaign_key=c.campaign_key AND p.status IN ('approved_demo','published_demo') WHERE c.status IN ('scheduled_demo','active') ORDER BY c.id,p.id").all();
  const activeCampaigns=[],postsByCampaign=new Map(),campaignsSeen=new Set();
  for(const row of campaignRows.results||[]){
    if(!campaignsSeen.has(row.id)){
      campaignsSeen.add(row.id);
      activeCampaigns.push(row);
    }
    if(row.post_id!==null && row.post_id!==undefined){
      if(!postsByCampaign.has(row.campaign_key))postsByCampaign.set(row.campaign_key,[]);
      postsByCampaign.get(row.campaign_key).push({id:row.post_id,post_key:row.post_key,platform:row.platform,status:row.post_status,reach:row.post_reach,clicks:row.post_clicks});
    }
  }
  for(const campaign of activeCampaigns){
    const campaignPosts=postsByCampaign.get(campaign.campaign_key)||[];
    const spendDay=Number(campaign.spend_day||0)===s.day?Number(campaign.spent_today||0):0;
    const spend=Math.min(Math.max(0,Number(campaign.daily_budget||0)-spendDay),Number(campaign.daily_budget||0)*campaignHours/24);
    socialSpend+=spend;
    for(const post of campaignPosts){
      const postRoll=roll(key+":"+post.post_key);
      const reach=Math.max(1,Math.round((22+postRoll*68)*campaignHours));
      const clicks=Math.max(0,Math.round(reach*(.012+postRoll*.035)));
      socialClicks+=clicks;
      await db.prepare("UPDATE pp_demo_posts SET status='published_demo',reach=reach+?,clicks=clicks+?,updated_at=? WHERE id=?").bind(reach,clicks,nowIso(),post.id).run();
    }
    await db.prepare("UPDATE pp_demo_campaigns SET status='active',spend_day=?,spent_today=?,spent_total=spent_total+? WHERE id=?").bind(s.day,spendDay+spend,spend,campaign.id).run();
    if(campaign.status==="scheduled_demo"){
      await event(db,"social-published:"+campaign.campaign_key,"social_published","Social Media Studio","Mock Social Feed","Approved posts are now appearing in the fictional social feed across the selected demo platforms. No real platform was contacted.",{campaignKey:campaign.campaign_key,platforms:campaignPosts.map(p=>p.platform),demoOnly:true});
      await event(db,"ads-started:"+campaign.campaign_key,"ad_campaign_started","Marketing & Campaigns","Demo Advertising Simulator","The fictional campaign has started within its £"+Number(campaign.daily_budget||0).toFixed(2)+" daily demo budget. No real ad spend occurred.",{campaignKey:campaign.campaign_key,dailyBudget:campaign.daily_budget,demoOnly:true});
    }
  }
  visits+=socialClicks;
  // Fictional audience growth follows simulated reach; it is not connected to real social accounts.
  const followerExpected=visits*(.012+r*.018)*(scenario==="quiet"?.7:scenario==="surge"?1.5:1)+Number(s.followerRemainder||0);
  const newFollowers=Math.floor(followerExpected);
  s.followerRemainder=Number((followerExpected-newFollowers).toFixed(6));
  const openComps=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo') ORDER BY id").all();
  // Higher but variable demo conversion; no pretend sales without an approved demo competition.
  const conversionRate=scenario==="quiet"?.025:scenario==="surge"?.06:.05;
  let orders=0,ticketCount=0;
  const fakeNames=["Sophie Bennett","Oliver Hayes","Amelia Clarke","Noah Wilson","Isla Thompson","Jack Morgan","Mia Robinson","George Walker","Lily Cooper","Charlie Edwards","Freya Hall","Oscar Wright","Poppy Green","Harry Scott","Evie Turner","Theo Baker"];
  const buyerBaskets=[];
  if((openComps.results||[]).length){
    for(let v=0;v<visits;v++) if(roll(key+":buyer:"+v)<conversionRate){
      // Baskets vary from single tickets to larger 10, 20 and occasional 25-ticket purchases.
      const basketRoll=roll(key+":basket:"+v);
      const quantity=basketRoll<.38?1:basketRoll<.66?2:basketRoll<.83?3:basketRoll<.93?5:basketRoll<.98?10:basketRoll<.995?20:25;
      const person=fakeNames[Math.floor(roll(key+":customer:"+v)*fakeNames.length)];
      buyerBaskets.push({visitor:v,name:person,email:"member"+String(Math.floor(roll(key+":email:"+v)*899999)+100000)+"@example.test",quantity});
      orders++;ticketCount+=quantity;
    }
  }
  const ads=Number((socialSpend+(scenario==="ad_spike"?hours*2:0)).toFixed(2));
  const ops=Number((hours*(.45+Math.floor(r*6)/100)).toFixed(2));
  s.simulatedHours=Number(s.simulatedHours||0)+hours;
  s.day=Math.max(1,Math.floor(s.simulatedHours/24)+1);
  s.lastTickAt=new Date(now).toISOString();
  // Load instant-win inventory and occupied ticket numbers together for all open
  // competitions. Both result sets remain complete and are separated by row kind.
  const inventoryRows=buyerBaskets.length&&(openComps.results||[]).length
    ? await db.prepare(`
        SELECT 'instant' AS kind,w.id,w.competition_key,w.ticket_number,w.prize_label,w.prize_value,w.status,
          SUM(w.prize_value) OVER (PARTITION BY w.competition_key) AS total_prize_value
        FROM pp_demo_instant_wins w INNER JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        UNION ALL
        SELECT 'entry' AS kind,NULL AS id,e.competition_key,e.ticket_number,NULL AS prize_label,NULL AS prize_value,
          NULL AS status,NULL AS total_prize_value
        FROM pp_demo_entries e INNER JOIN pp_demo_competitions c ON c.competition_key=e.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        ORDER BY 3,4
      `).all()
    : {results:[]};
  const instantWinsByTicket=new Map(),instantPrizeTotalsByCompetition=new Map(),occupiedTicketsByCompetition=new Map();
  for(const row of inventoryRows.results||[]){
    if(row.kind==="instant"){
      instantPrizeTotalsByCompetition.set(row.competition_key,Number(row.total_prize_value||0));
      if(row.status==="available")instantWinsByTicket.set(row.competition_key+":"+row.ticket_number,row);
    } else {
      if(!occupiedTicketsByCompetition.has(row.competition_key))occupiedTicketsByCompetition.set(row.competition_key,[]);
      occupiedTicketsByCompetition.get(row.competition_key).push(row);
    }
  }
  let actualTickets=0,cycleTicketRevenue=0,cyclePrizeAccrual=0,actualOrders=0;
  const activeCompetitions=openComps.results||[];
  for(let compIndex=0;compIndex<activeCompetitions.length;compIndex++){
    const comp=activeCompetitions[compIndex];
    const occupiedTickets=occupiedTicketsByCompetition.get(comp.competition_key)||[];
    const sold=occupiedTickets.length,cap=Math.max(0,Number(comp.ticket_limit)-sold);
    if(!cap)continue;
    const used=new Set(occupiedTickets.map(x=>Number(x.ticket_number)));
    const available=[];
    for(let n=1;n<=Number(comp.ticket_limit);n++)if(!used.has(n))available.push(n);
    // Shuffle available ticket numbers so every fictional order receives random, unique allocations.
    for(let i=available.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[available[i],available[j]]=[available[j],available[i]];}
    let cursor=0;
    const compStartTickets=actualTickets,compStartOrders=actualOrders;
    const totalPrizeCommitment=Number(comp.prize_value||0)+Number(instantPrizeTotalsByCompetition.get(comp.competition_key)||0);
    // Spread each cycle's fictional customer baskets across every approved
    // competition instead of exhausting the first competition before the next.
    const competitionBaskets=buyerBaskets.filter((_,index)=>index%activeCompetitions.length===compIndex);
    for(const basket of competitionBaskets){
      if(cursor>=available.length)break;
      const quantity=Math.min(basket.quantity,available.length-cursor);
      if(quantity<1)continue;
      const orderKey="demo-order-"+key.replace(/[^a-z0-9]/gi,"")+"-"+basket.visitor+"-"+comp.competition_key;
      const customerKey="demo-customer-"+basket.email.split("@")[0];
      const amount=Number((quantity*Number(comp.ticket_price||0)).toFixed(2));
      await db.prepare("INSERT OR IGNORE INTO pp_demo_customers(customer_key,customer_name,customer_email,created_at) VALUES(?,?,?,?)").bind(customerKey,basket.name,basket.email,nowIso()).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_orders(order_key,customer_key,customer_name,customer_email,competition_key,ticket_quantity,amount,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(orderKey,customerKey,basket.name,basket.email,comp.competition_key,quantity,amount,"paid_demo",nowIso()).run();
      for(let j=0;j<quantity;j++){
        const ticket=available[cursor++];
        await db.prepare("INSERT OR IGNORE INTO pp_demo_entries(entry_key,competition_key,ticket_number,customer_name,customer_email,created_at,order_key) VALUES(?,?,?,?,?,?,?)").bind(comp.competition_key+":"+ticket,comp.competition_key,ticket,basket.name,basket.email,nowIso(),orderKey).run();
        const instantWinKey=comp.competition_key+":"+ticket;
        const instantWin=instantWinsByTicket.get(instantWinKey);
        if(instantWin){
          instantWinsByTicket.delete(instantWinKey);
          await db.prepare("UPDATE pp_demo_instant_wins SET status='won',winner_name=?,winner_email=?,won_at=?,fulfilment_status='winner_selected',won_sim_hours=? WHERE id=? AND status='available'").bind(basket.name,basket.email,nowIso(),Number(s.simulatedHours||0),instantWin.id).run();
          await event(db,"instant-win:"+comp.competition_key+":"+ticket,"instant_win_won","Competition Operations","Customer Support","A fictional customer won "+instantWin.prize_label+" on ticket #"+ticket+" in "+comp.title+".",{competitionKey:comp.competition_key,ticketNumber:ticket,customerName:basket.name,prize:instantWin.prize_label,prizeValue:Number(instantWin.prize_value),demoOnly:true});
        }
      }
      await db.prepare("UPDATE pp_demo_customers SET order_count=order_count+1,ticket_count=ticket_count+?,total_spend=total_spend+? WHERE customer_key=?").bind(quantity,amount,customerKey).run();
      actualOrders++;actualTickets+=quantity;cycleTicketRevenue+=amount;
      cyclePrizeAccrual+=quantity*(totalPrizeCommitment/Math.max(1,Number(comp.ticket_limit||1)));
    }
    const soldNow=sold+(actualTickets-compStartTickets);
    if(soldNow>=Number(comp.ticket_limit)){
      const eligible=await db.prepare("SELECT e.ticket_number,e.customer_name,e.customer_email FROM pp_demo_entries e WHERE e.competition_key=? AND NOT EXISTS (SELECT 1 FROM pp_demo_instant_wins w WHERE w.competition_key=e.competition_key AND w.ticket_number=e.ticket_number) ORDER BY e.id").bind(comp.competition_key).all();
      const pool=eligible.results||[];
      const picked=pool[Math.floor(roll(key+comp.competition_key+":winner")*pool.length)];
      if(picked){
        await db.prepare("INSERT OR IGNORE INTO pp_demo_winners(competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,fulfilment_status,drawn_sim_hours) VALUES(?,?,?,?,?,?,?,?,?)").bind(comp.competition_key,picked.ticket_number,picked.customer_name,picked.customer_email,comp.prize,"winner_selected",nowIso(),"winner_selected",Number(s.simulatedHours||0)).run();
        await db.prepare("UPDATE pp_demo_competitions SET status='completed_demo' WHERE competition_key=?").bind(comp.competition_key).run();
        await event(db,"winner-drawn:"+comp.competition_key,"demo_winner_drawn","Competition Operations","Customer Support & Prize Fulfilment","A fictional winner was selected for "+comp.title+": "+picked.customer_name+" (ticket #"+picked.ticket_number+"), prize "+comp.prize+" (£"+Number(comp.prize_value||0).toFixed(2)+").",{competitionKey:comp.competition_key,ticketNumber:picked.ticket_number,customerName:picked.customer_name,prize:comp.prize,prizeValue:Number(comp.prize_value||0),demoOnly:true});
      }
    }
  }
  orders=actualOrders;
  ticketCount=actualTickets;
  // Reconcile revenue and prize liability only from the tickets actually allocated this cycle.
  const sales=Number(cycleTicketRevenue.toFixed(2));
  const prizes=Number(cyclePrizeAccrual.toFixed(2));
  if(actualTickets===0) orders=0;
  const registrations=orders;
  let feePercent=1.5,perOrderFee=0.20;
  try{
    const settings=await db.prepare("SELECT setting_key,setting_value FROM owner_settings WHERE setting_key IN ('default_comp_fee_rate','default_comp_order_fee')").all();
    const configured=Object.fromEntries((settings.results||[]).map(row=>[row.setting_key,Number(row.setting_value)]));
    if(Number.isFinite(configured.default_comp_fee_rate)&&configured.default_comp_fee_rate>=0&&configured.default_comp_fee_rate<100)feePercent=configured.default_comp_fee_rate;
    if(Number.isFinite(configured.default_comp_order_fee)&&configured.default_comp_order_fee>=0)perOrderFee=configured.default_comp_order_fee;
  }catch(error){if(!/no such table/i.test(error?.message||String(error)))throw error;}
  const fees=calculateDemoPaymentFees(sales,orders,feePercent,perOrderFee);
  s.visits+=visits;s.customers+=registrations;s.followers+=newFollowers;s.orders+=orders;s.ticketEntries+=actualTickets;
  s.sales=Number((Number(s.sales||0)+sales).toFixed(2));s.paymentFees=Number((Number(s.paymentFees||0)+fees).toFixed(2));s.adSpend=Number((Number(s.adSpend||0)+ads).toFixed(2));s.prizeReserve=Number((Number(s.prizeReserve||0)+prizes).toFixed(2));s.operatingCosts=Number((Number(s.operatingCosts||0)+ops).toFixed(2));
  const periodSurplus=sales-fees-ads-ops-prizes;
  const paw=Math.max(0,periodSurplus)*.05;
  s.pawFund=Math.round((Number(s.pawFund||0)+paw)*100)/100;
  s.operatingResult=Math.round((Number(s.operatingResult||0)+periodSurplus-paw)*100)/100;
  await saveState(db,s);
  await event(db,key,"business_tick","Simulation Engine","All departments",`Trading update: ${visits} fictional visits, ${registrations} customers, ${newFollowers} mock followers, ${orders} orders and ${actualTickets} allocated tickets. Ticket revenue £${sales.toFixed(2)}; payment fees £${fees.toFixed(2)}; prize reserve added £${prizes.toFixed(2)}; demo advertising £${ads.toFixed(2)}; operating costs £${ops.toFixed(2)}. Scenario: ${scenario}.`,{visits,socialClicks,socialSpend,registrations,newFollowers,orders,tickets:actualTickets,sales,fees,ads,prizes,ops,paw,source});
  // Reconcile both main and instant prize fulfilment from one combined read.
  const pendingPrizeRows=await db.prepare(`
    SELECT 'winner' AS kind,w.id,w.competition_key,w.ticket_number,w.customer_name,w.prize,
      w.drawn_sim_hours,w.fulfilment_status,c.prize_value AS prize_value,NULL AS won_sim_hours,
      NULL AS winner_name,NULL AS prize_label
    FROM pp_demo_winners w LEFT JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
    WHERE w.fulfilment_status!='mock_delivered'
    UNION ALL
    SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,
      NULL AS drawn_sim_hours,fulfilment_status,prize_value,won_sim_hours,winner_name,prize_label
    FROM pp_demo_instant_wins WHERE status='won' AND fulfilment_status!='mock_delivered'
  `).all();
  const pendingWinners=(pendingPrizeRows.results||[]).filter(row=>row.kind==="winner");
  const pendingInstantWins=(pendingPrizeRows.results||[]).filter(row=>row.kind==="instant");
  let prizePaymentsChanged=false;
  for(const winner of pendingWinners){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(winner.drawn_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==winner.fulfilment_status){
      let paidAmount=0;
      await db.prepare("UPDATE pp_demo_winners SET status='winner_notified_demo',notified_at=COALESCE(notified_at,?),fulfilment_status=? WHERE id=?").bind(nowIso(),next,winner.id).run();
      if(next==="mock_delivered"){
        paidAmount=Number(winner.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paidAmount).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paidAmount).toFixed(2));
        prizePaymentsChanged=true;
      }
      await event(db,"winner-fulfilment:"+winner.competition_key+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock winner workflow update for "+winner.customer_name+": "+next.replace("mock_","")+" for "+winner.prize+(paidAmount?". £"+paidAmount.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:winner.competition_key,customerName:winner.customer_name,fulfilmentStatus:next,prizePaid:paidAmount,demoOnly:true});
    }
  }
  if(prizePaymentsChanged) await saveState(db,s);
  for(const win of pendingInstantWins){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(win.won_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==win.fulfilment_status){
      let paid=0;
      await db.prepare("UPDATE pp_demo_instant_wins SET fulfilment_status=? WHERE id=?").bind(next,win.id).run();
      if(next==="mock_delivered"){
        paid=Number(win.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paid).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paid).toFixed(2));
        await saveState(db,s);
      }
      await event(db,"instant-win-fulfilment:"+win.id+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock instant-win fulfilment update for "+win.winner_name+": "+next.replace("mock_","")+" for "+win.prize_label+(paid?". £"+paid.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:win.competition_key,ticketNumber:win.ticket_number,winnerName:win.winner_name,prize:win.prize_label,fulfilmentStatus:next,prizePaid:paid,demoOnly:true});
    }
  }
  const conversion=visits?((orders/visits)*100).toFixed(1):"0.0";
  const adReturn=ads>0?(sales/ads).toFixed(2):"not applicable";
  const autoPaw=paw.toFixed(2);
  const manualPaw=Number(s.manualPawFund||0).toFixed(2);
  const handoffs=[
    ["Business Director","Finance & Reconciliation","Please reconcile this cycle's sales, advertising, operating costs and prize reserve."],
    ["Finance & Reconciliation","Competition Operations","Reserve summary is ready; check proposal downside against covered costs."],
    ["Competition Operations","Safety & Compliance","The fictional competition checklist needs a policy review; no public launch is authorised."],
    ["Marketing & Campaigns","Social Media Studio","Prepare channel-specific draft concepts from the fictional campaign brief."],
    ["Social Media Studio","Safety & Compliance","Mock-platform drafts are ready for a claims and safeguarding check."],
    ["Customer Support","Website Operations","A recurring fictional checkout question has been sent for journey review."],
    ["Website Operations","Security & Reliability","Synthetic journey status and any exceptions have been sent for monitoring."],
    ["Growth & Competitor Research","Marketing & Campaigns","Funnel findings and channel hypotheses are ready for campaign planning."],
    ["Paw Fund & Partnerships","Finance & Reconciliation","Automatic and manual Paw Fund movements are ready for reconciliation."],
    ["Customer Retention","Customer Support","Common support themes have been supplied for service-improvement ideas."],
    ["Safety & Compliance","Business Director","Policy checklist flags and owner-approval requirements are summarised."]
  ];
  for(let i=0;i<handoffs.length;i++){
    const [actor,target,msg]=handoffs[i];
    await event(db,key+":handoff:"+i,"robot_handoff",actor,target,msg,{demo:true,cycle:key});
  }
  await db.prepare("UPDATE pp_demo_tasks SET status='completed',updated_at=? WHERE status IN ('working','queued') AND robot NOT IN (SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?))").bind(nowIso(),nowIso()).run();
  const work = [
    ["director","Set priorities and coordinate department hand-offs","working","high",visits+" new fictional visits and "+orders+" pretend orders recorded; coordinating finance, competition, marketing and safety reviews."],
    ["competition","Review prize-reserve cover and downside assumptions","completed","high","Simulated reserve movement this cycle: £"+prizes.toFixed(2)+". Check proposed prize costs against conservative sales assumptions; no competition is launched."],
    ["finance","Reconcile this cycle's simulated trading figures","working","high","Sales £"+sales.toFixed(2)+"; payment fees £"+fees.toFixed(2)+"; advertising £"+ads.toFixed(2)+"; operating costs £"+ops.toFixed(2)+"; prize reserve added £"+prizes.toFixed(2)+"; automatic Paw Fund allocation £"+autoPaw+"; cumulative simulated prizes paid £"+Number(s.prizesPaid||0).toFixed(2)+". Manual top-ups to date £"+manualPaw+"."],
    ["marketing","Review campaign efficiency and conversion","completed","normal","This cycle's simulated sales-to-ad-spend ratio is "+adReturn+"; visitor-to-order conversion is "+conversion+"%. Recommend review only; no budget or campaign changes are made."],
    ["social","Publish approved mock posts and report campaign results","completed","normal",socialClicks+" simulated clicks and £"+socialSpend.toFixed(2)+" fictional ad spend recorded. Approved posts appear only in the private mock feed; no social account or advertising platform is connected."],
    ["support","Triage fictional member questions and complaints","completed","normal","Review sample questions about entries, pet profiles and checkout. Sensitive, payment or safeguarding cases must be escalated; no real messages are sent."],
    ["website","Check registration, pet-profile and checkout journeys","working","high","Review synthetic demo journeys and report broken steps. Payment success is never inferred from a browser screen; no live checkout is contacted."],
    ["security","Review access, demo isolation and service health","completed","high","Check available demo health signals and confirm this cycle did not call live integrations. This is a simulation check, not a security certification."],
    ["growth","Analyse funnel performance and public-market research","completed","normal","Visitor-to-order conversion: "+conversion+"%. Prepare sourced competitor research separately from simulated first-party figures; no estimate is presented as verified fact."],
    ["compliance","Check competition, advertising and safer-participation controls","completed","high","Review demo drafts against the configured policy checklist. Missing professional/legal evidence remains unverified; this robot cannot certify legal compliance."],
    ["pawfund","Reconcile automatic and owner-added Paw Fund contributions","completed","normal","Automatic allocation this cycle: £"+autoPaw+". Owner-added contributions to date: £"+manualPaw+". Keep the two sources separately identifiable; no donation or partner commitment is made."],
    ["retention","Review consent and suppression before retention drafts","queued","normal","Prepare fictional welcome and community-message ideas only. Any real send requires valid permissions, suppression checks and owner approval."],
    ["prize_sourcing","Research prize options and evidence-backed costs","completed","normal","Compare public prize options, supplier prices and availability; record source/date and mark unverified estimates."],
    ["competition_quality","Run proposal completeness and arithmetic checks","completed","high","Check prize, ticket price/cap, closing date, rules, photo, gross revenue and finance gate before owner review."],
    ["ticket_engine","Reconcile unique ticket allocation and remaining inventory","working","high","Check each fictional order against unique in-range ticket numbers; report duplicates, gaps and sold/remaining mismatches."],
    ["instant_wins","Reconcile preallocated instant-win ticket register","working","high","Verify unique pre-publication winning numbers, animal prize markers, won status and prize commitment totals."],
    ["draw_integrity","Check demo draw readiness and audit trail","completed","high","Verify the fictional eligible pool, excluded instant-win tickets, entry count and immutable draw evidence."],
    ["member_onboarding","Review synthetic registration and welcome journey","completed","normal","Check fictional registration steps, age-gate messaging, privacy notice and welcome drafts; no external messages are sent."],
    ["pet_profiles","Check companion profile persistence and controls","completed","normal","Review synthetic add/edit/hide/delete companion journeys and independent ON/OFF preferences."],
    ["community","Prepare safe pet-community activity ideas","queued","normal","Draft fictional community prompts and moderation scenarios; sensitive reports are routed to Support and Compliance."],
    ["seo_content","Audit pet-content metadata and internal links","completed","normal","Prepare original search-friendly content briefs and check headings, metadata and internal links."],
    ["email_content","Prepare consent-aware message drafts","queued","normal","Draft fictional transactional and marketing messages separately; no message is sent and suppression checks remain mandatory."],
    ["analytics","Reconcile visits, registrations, orders and conversion","completed","high","Check the cycle's synthetic funnel metrics and confirm demo labels, date range and metric definitions."],
    ["partnerships","Research future pet-friendly partnership prospects","completed","normal","Prepare a non-binding prospect brief for pet shops, cafes, vets and welfare services; no contact or commitment is made."],
    ["prize_fulfilment","Update fictional winner fulfilment checklist","queued","normal","Review mock winner verification, contact and delivery stages; no real winner is contacted and no item is ordered."],
    ["payment_reconciliation","Match simulated orders, tickets and fee assumptions","completed","high","Reconcile order values against ticket quantities and assumed payment fees; flag mismatches without editing source records."],
    ["refunds_disputes","Triage fictional refund and dispute scenarios","queued","normal","Prepare evidence checklists for synthetic cases; no payment reversal, refund or customer decision is made."],
    ["privacy","Review data minimisation and retention controls","completed","high","Check documented demo/live boundaries, profile data minimisation and privacy escalation requirements."],
    ["accessibility","Check mobile layout and accessible controls","completed","normal","Review mobile-first layouts, readable content, labels, keyboard access and tap-target issues."],
    ["reporting","Prepare owner business summary and action list","working","normal","Summarise reconciled demo results, published-only competition performance, pending approvals and open exceptions."]
  ];
  const pausedRobotsResult=await db.prepare("SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?)").bind(nowIso()).all();
  const pausedRobotIds=new Set((pausedRobotsResult.results||[]).map(row=>row.robot_id));
  // Preserve each robot's own task record and pause control while batching independent D1 writes.
  const taskTime=nowIso();
  const taskWrites=work.filter(([robot])=>!pausedRobotIds.has(robot)).map(([robot,title,status,priority,details])=>
    db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)")
      .bind(key+":task:"+robot,robot,title,status,priority,details,taskTime,taskTime)
  );
  if(taskWrites.length) await db.batch(taskWrites);
  // Finance actively flags a cumulative loss and gives the owner a practical recovery plan.
  if(Number(s.operatingResult||0)<0){
    const loss=Math.abs(Number(s.operatingResult||0)).toFixed(2);
    const financeAdvice="URGENT: Demo trading is £"+loss+" below break-even. Recovery plan: (1) increase qualified visits using approved organic pet-community content; (2) improve the visit-to-order conversion by checking the competition page, prize clarity and checkout journey; (3) direct attention to approved competitions with the strongest ticket sales; (4) compare each campaign's attributed clicks and ticket revenue, then recommend pausing any inefficient fictional campaign; (5) review operating cost assumptions and prize reserve before proposing new comps. Break-even requires additional contribution after prize reserve and costs. No prices, budgets, prizes or live settings are changed automatically; owner approval remains required.";
    await db.prepare("INSERT INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(task_key) DO UPDATE SET status='working',priority='urgent',details=excluded.details,updated_at=excluded.updated_at")
      .bind("finance-loss-recovery","finance","URGENT: Find a route back to profit","working","urgent",financeAdvice,nowIso(),nowIso()).run();
    await event(db,"finance-loss-alert-day-"+s.day,"finance_alert","Finance & Reconciliation","Business Director","Negative simulated operating result detected: -£"+loss+". Finance has opened a recovery plan focused on more qualified visits, better conversion, competition sales performance and cost control.",{operatingResult:Number(s.operatingResult||0),loss:Number(loss),recommendations:["increase qualified organic traffic","improve visit-to-order conversion","prioritise best-selling approved competitions","review campaign efficiency","review operating costs and prize reserve"],demoOnly:true});
  } else {
    await db.prepare("UPDATE pp_demo_tasks SET status='completed',details='Trading is currently at or above simulated break-even. Continue monitoring sales conversion, campaign efficiency and operating costs.',updated_at=? WHERE task_key='finance-loss-recovery'").bind(nowIso()).run();
  }
  return s;
}
export async function demoScheduledTick(db) {
  // Do not create the full demo schema on every hourly wake-up while the demo is idle.
  let existing;
  try {
    existing = await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  } catch (error) {
    if (/no such table/i.test(error?.message || String(error))) return null;
    throw error;
  }
  if (!existing) return null; // The owner starts the trial by opening Demo HQ.
  const state=await getState(db,existing);
  return await demoTick(db,"scheduled",state);
}

export async function demoPublicCompetitions(db) {
  await schema(db);
  // Restrict public-facing reads to competitions that are actually visible.
  const result=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo') ORDER BY id DESC").all();
  const prizeRows=await db.prepare(`
    SELECT 'winner' AS kind,id AS record_id,competition_key,ticket_number,customer_name,prize,drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_winners
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'instant' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      prize_label,prize_value,emoji,status,winner_name,won_at
    FROM pp_demo_instant_wins
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'entry' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_entries
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    ORDER BY competition_key,ticket_number
  `).all();
  const winners=new Map(),instantWins=new Map(),entriesByCompetition=new Map();
  for(const row of prizeRows.results||[]){
    if(row.kind==="winner"){
      const current=winners.get(row.competition_key);
      if(!current||Number(row.record_id)>Number(current.record_id))winners.set(row.competition_key,{record_id:Number(row.record_id),competition_key:row.competition_key,ticket_number:row.ticket_number,customer_name:row.customer_name,prize:row.prize,drawn_at:row.drawn_at});
    } else if(row.kind==="instant"){
      if(!instantWins.has(row.competition_key))instantWins.set(row.competition_key,[]);
      instantWins.get(row.competition_key).push({competition_key:row.competition_key,ticket_number:row.ticket_number,prize_label:row.prize_label,prize_value:Number(row.prize_value||0),emoji:row.emoji,status:row.status,winner_name:row.winner_name,won_at:row.won_at});
    } else {
      if(!entriesByCompetition.has(row.competition_key))entriesByCompetition.set(row.competition_key,[]);
      entriesByCompetition.get(row.competition_key).push(Number(row.ticket_number));
    }
  }
  for(const rows of instantWins.values())rows.sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number));
  for(const winner of winners.values())delete winner.record_id;
  return (result.results||[]).map(c=>({
    ticket_statuses:{
      sold:entriesByCompetition.get(c.competition_key)||[],
      instant_won:(instantWins.get(c.competition_key)||[]).filter(w=>w.status==="won").map(w=>Number(w.ticket_number)),
      winning:winners.get(c.competition_key)?[Number(winners.get(c.competition_key).ticket_number)]:[]
    },
    competition_key:c.competition_key,title:c.title,prize:c.prize,prize_value:Number(c.prize_value||0),
    description:c.description||"",image_url:c.image_url||"",closing_date:c.closing_date||"",rules:c.rules||"",
    ticket_price:Number(c.ticket_price||0),ticket_limit:Number(c.ticket_limit||0),tickets_sold:(entriesByCompetition.get(c.competition_key)||[]).length,
    tickets_remaining:Math.max(0,Number(c.ticket_limit||0)-(entriesByCompetition.get(c.competition_key)||[]).length),status:c.status,
    published_at:c.published_at||c.created_at,winner:winners.get(c.competition_key)||null,
    instant_wins:instantWins.get(c.competition_key)||[],financial:JSON.parse(c.financial_json||"{}"),demo_only:true
  }));
}

export async function demoSnapshot(db, stateOverride=null) {
  const s=stateOverride||await getState(db);
  // Maintain an independent proposal pipeline: new drafts may be created every six
  // simulated hours while automatic creation is enabled. Pending approvals never block
  // other proposals, and the owner can pause automation without stopping existing comps.
  if(s.ownerStarted && s.status==="running") await ensureNextCompetitionDraft(db,s,false);
  // Recover approved demo competitions whose campaign was left blocked by an earlier
  // false-positive compliance result. The original approval is already final, so
  // this repair belongs in the snapshot/reconciliation path, not the approval handler.
  const blockedCampaigns=await db.prepare("SELECT c.competition_key FROM pp_demo_competitions c JOIN pp_demo_campaigns m ON m.competition_key=c.competition_key WHERE c.status='owner_approved_demo' AND m.status='compliance_blocked' ORDER BY c.id").all();
  for(const row of blockedCampaigns.results||[]) await createSocialPack(db,row.competition_key,nowIso());
  const [activityRows,competitionRows,marketingRows,winnerRows,orders,withdrawals,withdrawalTotalsResult,robotControls]=await Promise.all([
    db.prepare(`
      SELECT 'event' AS kind,id,event_type,actor,target,message,NULL AS robot,NULL AS title,NULL AS status,NULL AS priority,NULL AS details,NULL AS approval_key,NULL AS category,created_at,NULL AS updated_at
      FROM (SELECT id,event_type,actor,target,message,created_at FROM pp_demo_events ORDER BY id DESC LIMIT 25)
      UNION ALL
      SELECT 'task' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,robot,title,status,priority,details,NULL AS approval_key,NULL AS category,NULL AS created_at,updated_at
      FROM (SELECT id,robot,title,status,priority,details,updated_at FROM pp_demo_tasks ORDER BY id DESC LIMIT 90)
      UNION ALL
      SELECT 'approval' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,NULL AS robot,title,status,NULL AS priority,details,approval_key,category,created_at,NULL AS updated_at
      FROM (SELECT id,approval_key,category,title,details,status,created_at FROM pp_demo_approvals ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare("WITH recent AS (SELECT * FROM pp_demo_competitions WHERE competition_key IN (SELECT substr(approval_key,13) FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork')) UNION SELECT * FROM (SELECT * FROM pp_demo_competitions ORDER BY id DESC LIMIT 50)), entry_totals AS (SELECT competition_key,COUNT(*) AS tickets_sold FROM pp_demo_entries WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), order_totals AS (SELECT competition_key,COALESCE(SUM(amount),0) AS revenue,COUNT(*) AS order_count FROM pp_demo_orders WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), campaign_totals AS (SELECT competition_key,COALESCE(SUM(spent_total),0) AS marketing_spend FROM pp_demo_campaigns WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), instant_totals AS (SELECT competition_key,COALESCE(SUM(prize_value),0) AS instant_prize_cost,COALESCE(SUM(CASE WHEN fulfilment_status='mock_delivered' THEN prize_value ELSE 0 END),0) AS instant_prizes_paid FROM pp_demo_instant_wins WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), winner_totals AS (SELECT competition_key,MAX(CASE WHEN fulfilment_status='mock_delivered' THEN 1 ELSE 0 END) AS main_prize_delivered FROM pp_demo_winners WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key) SELECT c.*,COALESCE(e.tickets_sold,0) AS tickets_sold,COALESCE(o.revenue,0) AS revenue,COALESCE(o.order_count,0) AS order_count,COALESCE(m.marketing_spend,0) AS marketing_spend,COALESCE(i.instant_prize_cost,0) AS instant_prize_cost,COALESCE(i.instant_prizes_paid,0) AS instant_prizes_paid,CASE WHEN COALESCE(w.main_prize_delivered,0)=1 THEN c.prize_value ELSE 0 END AS main_prize_paid FROM recent c LEFT JOIN entry_totals e ON e.competition_key=c.competition_key LEFT JOIN order_totals o ON o.competition_key=c.competition_key LEFT JOIN campaign_totals m ON m.competition_key=c.competition_key LEFT JOIN instant_totals i ON i.competition_key=c.competition_key LEFT JOIN winner_totals w ON w.competition_key=c.competition_key ORDER BY c.id DESC").all(),
    db.prepare(`
      SELECT 'campaign' AS kind,id,campaign_key,competition_key,name,daily_budget,status,spend_day,spent_today,spent_total,created_at,
        NULL AS post_key,NULL AS platform,NULL AS caption,NULL AS creative_brief,NULL AS reach,NULL AS clicks,NULL AS updated_at
      FROM (SELECT * FROM pp_demo_campaigns ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'post' AS kind,id,campaign_key,NULL AS competition_key,NULL AS name,NULL AS daily_budget,status,NULL AS spend_day,NULL AS spent_today,NULL AS spent_total,created_at,
        post_key,platform,caption,creative_brief,reach,clicks,updated_at
      FROM (SELECT * FROM pp_demo_posts ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare(`
      SELECT 'winner' AS kind,id,competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,notified_at,fulfilment_status,drawn_sim_hours,
        NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS winner_name,NULL AS winner_email,NULL AS won_at
      FROM (SELECT * FROM pp_demo_winners ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS customer_email,NULL AS prize,status,NULL AS drawn_at,NULL AS notified_at,fulfilment_status,won_sim_hours,
        prize_label,prize_value,emoji,winner_name,winner_email,won_at
      FROM pp_demo_instant_wins
    `).all(),
    db.prepare("SELECT o.*,c.title AS competition_title FROM pp_demo_orders o LEFT JOIN pp_demo_competitions c ON c.competition_key=o.competition_key ORDER BY o.created_at DESC LIMIT 30").all(),
    db.prepare("SELECT * FROM pp_demo_withdrawals ORDER BY id DESC LIMIT 50").all(),
    db.prepare("SELECT COUNT(*) AS requests,COALESCE(SUM(CASE WHEN status='manual_review' THEN amount ELSE 0 END),0) AS manual_review,COALESCE(SUM(CASE WHEN status='approved' THEN amount ELSE 0 END),0) AS approved,COALESCE(SUM(CASE WHEN status='paid' THEN amount ELSE 0 END),0) AS paid,SUM(CASE WHEN status IN ('auto_queue','manual_review','approved') THEN 1 ELSE 0 END) AS pending_count FROM pp_demo_withdrawals").first(),
    db.prepare("SELECT robot_id,is_paused,paused_until,note FROM pp_demo_robot_controls").all()
  ]);
  const activity=activityRows.results||[];
  const events={results:activity.filter(row=>row.kind==="event").map(row=>({id:row.id,event_type:row.event_type,actor:row.actor,target:row.target,message:row.message,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const tasks={results:activity.filter(row=>row.kind==="task").map(row=>({id:row.id,robot:row.robot,title:row.title,status:row.status,priority:row.priority,details:row.details,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const approvals={results:activity.filter(row=>row.kind==="approval").map(row=>({id:row.id,approval_key:row.approval_key,category:row.category,title:row.title,details:row.details,status:row.status,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const financeRows=competitionRows;
  const pendingCompetitionKeys=new Set(approvals.results.filter(a=>a.status==='pending'&&['competition_proposal','competition_artwork'].includes(a.category)).map(a=>String(a.approval_key||'').replace(/^competition-artwork:/,'').replace(/^competition:/,'')));const competitionList=competitionRows.results||[];const competitions={results:[...competitionList.filter(c=>pendingCompetitionKeys.has(c.competition_key)),...competitionList.filter(c=>!pendingCompetitionKeys.has(c.competition_key)).slice(0,20)]};
  const marketing=marketingRows.results||[];
  const campaigns={results:marketing.filter(row=>row.kind==="campaign").map(row=>({id:row.id,campaign_key:row.campaign_key,competition_key:row.competition_key,name:row.name,daily_budget:row.daily_budget,status:row.status,spend_day:row.spend_day,spent_today:row.spent_today,spent_total:row.spent_total,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const posts={results:marketing.filter(row=>row.kind==="post").map(row=>({id:row.id,post_key:row.post_key,campaign_key:row.campaign_key,platform:row.platform,caption:row.caption,creative_brief:row.creative_brief,status:row.status,reach:row.reach,clicks:row.clicks,created_at:row.created_at,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const prizeActivity=winnerRows.results||[];
  const winners={results:prizeActivity.filter(row=>row.kind==="winner").map(({kind,prize_label,prize_value,emoji,winner_name,winner_email,won_at,...row})=>row).sort((a,b)=>b.id-a.id)};
  const instantWins={results:prizeActivity.filter(row=>row.kind==="instant").map(({kind,customer_name,customer_email,prize,drawn_at,notified_at,drawn_sim_hours,...row})=>row).sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number))};
  const instantWinsByCompetition=new Map();
  for(const row of instantWins.results){if(!instantWinsByCompetition.has(row.competition_key))instantWinsByCompetition.set(row.competition_key,[]);instantWinsByCompetition.get(row.competition_key).push(row);}
  const competitionFinance=(financeRows.results||[]).map(row=>{
    const sold=Number(row.tickets_sold||0),revenue=Number(row.revenue||0),ordersCount=Number(row.order_count||0),fees=Number((revenue*.015+ordersCount*.20).toFixed(2));
    const totalPrize=Number(row.prize_value||0)+Number(row.instant_prize_cost||0),prizeCostRecognized=Number((Math.max(0,sold)/Math.max(1,Number(row.ticket_limit||1))*totalPrize).toFixed(2)),prizePaid=Number(row.instant_prizes_paid||0)+Number(row.main_prize_paid||0),reserve=Math.max(0,Number((prizeCostRecognized-prizePaid).toFixed(2)));
    const marketing=Number(row.marketing_spend||0),operating=allocateOperatingCost(revenue,s.sales,s.operatingCosts);
    const beforePaw=Number((revenue-fees-marketing-operating-prizeCostRecognized).toFixed(2)),pawFund=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    return {...row,tickets_sold:sold,revenue,fees,total_prize_commitment:totalPrize,prize_cost_recognized:prizeCostRecognized,prize_paid:prizePaid,prize_reserve:reserve,marketing_spend:marketing,operating_cost_estimate:operating,paw_fund_estimate:pawFund,profit_estimate:Number((beforePaw-pawFund).toFixed(2)),instant_wins:instantWinsByCompetition.get(row.competition_key)||[]};
  });
  const liveFinance=competitionFinance.filter(row=>["owner_approved_demo","open_demo","completed_demo"].includes(row.status));
  const withdrawalRows=withdrawals.results||[];
  // Keep the on-screen request list deliberately recent, but calculate headline
  // totals across the complete ledger so older requests never disappear from
  // lifetime finance figures when the list grows beyond its 50-row display.
  const withdrawalTotalsRow=withdrawalTotalsResult||{};
  const withdrawalTotals={requests:Number(withdrawalTotalsRow.requests||0),manualReview:Number(withdrawalTotalsRow.manual_review||0),approved:Number(withdrawalTotalsRow.approved||0),paid:Number(withdrawalTotalsRow.paid||0),pendingCount:Number(withdrawalTotalsRow.pending_count||0)};
  const liveFinanceTotals={competitions:liveFinance.length,ticketsSold:Number(s.ticketEntries||0),revenue:Number(Number(s.sales||0).toFixed(2)),fees:Number(Number(s.paymentFees||0).toFixed(2)),prizeReserve:Number(Number(s.prizeReserve||0).toFixed(2)),marketing:Number(Number(s.adSpend||0).toFixed(2)),operating:Number(Number(s.operatingCosts||0).toFixed(2)),pawFund:Number(Number(s.pawFund||0).toFixed(2)),profit:Number(Number(s.operatingResult||0).toFixed(2)),withdrawalsRequested:withdrawalRows.reduce((n,x)=>n+Number(x.amount||0),0),withdrawalsManualReview:withdrawalTotals.manualReview,withdrawalsApproved:withdrawalTotals.approved,withdrawalsPaid:withdrawalTotals.paid,withdrawalsPendingCount:withdrawalTotals.pendingCount};
  const latestByRobot=new Map();
  for(const task of tasks.results||[]) if(!latestByRobot.has(task.robot)) latestByRobot.set(task.robot,task);
  const controlsByRobot=new Map((robotControls.results||[]).map(x=>[x.robot_id,x]));
  return {demo:true,label:"DEMO — FICTIONAL DATA",state:s,robots:ROBOTS.map(([id,emoji,name,job])=>{const task=latestByRobot.get(id),control=controlsByRobot.get(id),isPaused=!!control?.is_paused&&(!control.paused_until||Date.parse(control.paused_until)>Date.now());return {id,emoji,name,job,role:ROBOT_ROLES.find(r=>r.id===id),status:isPaused?"paused":s.status==="running"?(task?.status==="paused"?"waiting":task?.status||"waiting"):s.status,currentTask:isPaused?"Paused by owner"+(control.paused_until?" until "+new Date(control.paused_until).toLocaleTimeString():" until resumed"):task?.status==="paused"?"Ready for next task":task?.title||"Awaiting first simulation cycle",pausedUntil:isPaused?control.paused_until:null};}),events:events.results||[],tasks:tasks.results||[],approvals:approvals.results||[],competitions:competitions.results||[],competitionFinance,winners:winners.results||[],withdrawals:withdrawalRows,withdrawalTotals,campaigns:campaigns.results||[],posts:posts.results||[],orders:orders.results||[],liveFinanceTotals,serverTime:nowIso()};
}
export async function demoControl(db,action,value,requestId) {
  let s=await getState(db);
  if(action==="pause") s.status="paused";
  else if(action==="resume") {
    if(!s.ownerStarted) {
      s.ownerStarted=true;s.status="running";s.competitionCreationPaused=false;s.startedAt=nowIso();s.lastTickAt=nowIso();s.trialEndsAt=new Date(Date.now()+30*86400000).toISOString();
      await event(db,"demo-owner-start:"+s.startedAt,"demo_started","Owner","All departments","Owner explicitly started the 30-day demo trial. The simulation may now run automatically until paused or the trial ends.",{demoOnly:true,ownerStarted:true});
      // Persist the started state before proposal creation. If Cloudflare/D1 is
      // temporarily throttled, the next dashboard refresh can safely retry.
      await saveState(db,s);
      // Prepare the first pre-made competition immediately; it remains unpublished.
      const firstProposal=await ensureNextCompetitionDraft(db,s,false);
      if(!firstProposal){
        const pending=await db.prepare("SELECT id FROM pp_demo_approvals WHERE status='pending' AND category='competition_proposal' LIMIT 1").first();
        const inFlight=await db.prepare("SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1").first();
        if(!pending&&!inFlight) throw new Error("The demo started, but its first competition could not be saved. Please retry once; if this repeats, check the Cloudflare D1 usage limit.");
      }
    } else if(s.trialEndsAt && Date.now()<Date.parse(s.trialEndsAt)) s.status="running";
    else throw new Error("This 30-day demo trial has expired. Use the owner reset control only if you intend to start a fresh trial.");
  }
  else if(action==="robot_control") {
    const robotId=String(value?.robot_id||""),mode=String(value?.mode||"");
    if(!ROBOTS.some(row=>row[0]===robotId)) throw new Error("Choose a valid robot.");
    if(!["pause_1m","pause","resume"].includes(mode)) throw new Error("Choose pause for one minute, pause until resumed, or resume.");
    const until=mode==="pause_1m"?new Date(Date.now()+60000).toISOString():null;
    if(mode==="resume"){
      await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=?").bind(robotId).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Owner resumed this robot.',updated_at=? WHERE robot=? AND status='paused'").bind(nowIso(),robotId).run();
    } else {
      await db.prepare("INSERT INTO pp_demo_robot_controls(robot_id,is_paused,paused_until,note,updated_at) VALUES(?,1,?,?,?) ON CONFLICT(robot_id) DO UPDATE SET is_paused=1,paused_until=excluded.paused_until,note=excluded.note,updated_at=excluded.updated_at")
        .bind(robotId,until,mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until manually resumed.",nowIso()).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='paused',details=details||' · Paused manually by owner.',updated_at=? WHERE robot=? AND status IN ('working','queued')").bind(nowIso(),robotId).run();
    }
    const robot=ROBOTS.find(row=>row[0]===robotId);
    await event(db,"robot-control:"+robotId+":"+mode+":"+Date.now(),"robot_manual_control","Owner",robot[2],mode==="resume"?"Owner resumed this robot.":mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until resumed.",{robotId,mode,pausedUntil:until,demoOnly:true});
  }
  else if(action==="withdrawal_request") {
    const winnerId=Number(value?.winner_id||0),isTest=value?.test===true;
    if(!winnerId&&!isTest) throw new Error("Choose a winner or create the clearly marked test withdrawal.");
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the withdrawal request.");
    let customerName,customerEmail,prizeLabel,amount,source,winner=null;
    if(isTest){
      customerName="Amelia Clarke · Test Winner";customerEmail="amelia.test@example.test";prizeLabel="£1,250 cash prize · test scenario";amount=1250;source="test_scenario";
    } else {
      winner=await db.prepare("SELECT w.id,w.customer_name,w.customer_email,w.prize,c.prize_value FROM pp_demo_winners w JOIN pp_demo_competitions c ON c.competition_key=w.competition_key WHERE w.id=?").bind(winnerId).first();
      if(!winner||!/cash/i.test(winner.prize||"")) throw new Error("Only a fictional cash-prize winner can request a cash withdrawal.");
      customerName=winner.customer_name;customerEmail=winner.customer_email;prizeLabel=winner.prize;amount=Number(winner.prize_value||0);source="competition_winner";
    }
    const status=amount>1000?"manual_review":"auto_queue",key="withdrawal:"+requestId;
    await db.prepare("INSERT OR IGNORE INTO pp_demo_withdrawals(request_key,winner_id,customer_name,customer_email,prize_label,amount,status,source,requested_at,admin_notes) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .bind(key,winner?winner.id:null,customerName,customerEmail,prizeLabel,amount,status,source,nowIso(),isTest?"Test-only workflow; no customer or payment exists.":"Fictional winner request; no payment provider is connected.").run();
    await event(db,key,"demo_withdrawal_requested","Winner","Owner","A fictional winner requested £"+amount.toFixed(2)+" for "+prizeLabel+". "+(status==="manual_review"?"This exceeds £1,000 and is waiting for your manual approval.":"This request is in the simulated standard queue."),{amount,status,source,winnerId:winner?.id||null,demoOnly:true});
  }
  else if(action==="withdrawal_decision") {
    const id=Number(value?.id),decision=String(value?.decision||"");
    if(!Number.isInteger(id)||id<1||!["approved","rejected","paid"].includes(decision)) throw new Error("Choose a valid withdrawal and decision.");
    const row=await db.prepare("SELECT * FROM pp_demo_withdrawals WHERE id=?").bind(id).first();
    if(!row) throw new Error("Withdrawal request not found.");
    if(row.status==="paid"||row.status==="rejected") throw new Error("This withdrawal has already been closed.");
    if(Number(row.amount)>1000&&row.status==="manual_review"&&!["approved","rejected"].includes(decision)) throw new Error("Withdrawals over £1,000 must be manually approved first.");
    if(decision==="paid"&&row.status!=="approved") throw new Error("Approve the withdrawal before recording it as paid.");
    if(decision==="approved"&&row.status!=="manual_review"&&row.status!=="auto_queue") throw new Error("Only a queued withdrawal can be approved.");
    await db.prepare("UPDATE pp_demo_withdrawals SET status=?,reviewed_at=CASE WHEN ? IN ('approved','rejected') THEN ? ELSE reviewed_at END,paid_at=CASE WHEN ?='paid' THEN ? ELSE paid_at END,admin_notes=admin_notes||? WHERE id=?")
      .bind(decision,decision,nowIso(),decision,nowIso()," · Owner action: "+decision+".",id).run();
    await event(db,"withdrawal-decision:"+id+":"+decision,"demo_withdrawal_"+decision,"Owner","Finance & Reconciliation","Owner "+decision+" the fictional £"+Number(row.amount).toFixed(2)+" withdrawal for "+row.customer_name+". This is demo bookkeeping only; no payment was sent.",{withdrawalId:id,amount:Number(row.amount),decision,source:row.source,demoOnly:true});
  }
  else if(action==="competition_creation") {
    if(typeof value!=="boolean") throw new Error("Choose whether competition creation is paused.");
    s.competitionCreationPaused=value;
    await event(db,"competition-creation:"+value+":"+Date.now(),"owner_control","Owner","Competition Operations",value?"Owner paused automatic competition creation. Other departments will continue working.":"Owner resumed automatic competition creation.",{paused:value,demoOnly:true});
  }
  else if(action==="scenario" && ["balanced","quiet","surge","ad_spike"].includes(value)) s.scenario=value;
  else if(action==="speed" && [1,2,4,8].includes(Number(value))) s.speed=Number(value);
  else if(action==="competition_edit") {
    const id=Number(value?.id),title=String(value?.title||"").trim(),prize=String(value?.prize||"").trim(),description=String(value?.description||"").trim(),rules=String(value?.rules||"").trim(),imageUrl=String(value?.image_url||"").trim(),closingDate=String(value?.closing_date||"").trim();
    const prizeValue=roundPrizeDown(value?.prize_value),ticketPrice=Number(value?.ticket_price),ticketLimit=Math.floor(Number(value?.ticket_limit));
    const comp=await db.prepare("SELECT competition_key,ticket_price,ticket_limit,prize_value,financial_json,status FROM pp_demo_competitions WHERE id=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(id).first();
    if(!comp)throw new Error("This proposal is no longer awaiting owner review.");
    if(!title||!prize||!Number.isFinite(prizeValue)||prizeValue<=0||!Number.isFinite(ticketPrice)||ticketPrice<=0||!Number.isInteger(ticketLimit)||ticketLimit<1)throw new Error("Complete the title, prize, prize value, ticket price and ticket limit.");
    if(ticketLimit>1000000)throw new Error("Ticket quantity cannot exceed 1,000,000.");
    const entries=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_entries WHERE competition_key=?").bind(comp.competition_key).first();
    if(Number(entries?.total||0)>0&&(ticketPrice!==Number(comp.ticket_price)||ticketLimit!==Number(comp.ticket_limit)||prizeValue!==Number(comp.prize_value)))throw new Error("Ticket and prize figures can only be changed before simulated sales begin.");
    if(imageUrl&&!/^data:image\/(jpeg|png|webp);base64,/i.test(imageUrl)&&!/^https:\/\//i.test(imageUrl))throw new Error("Use an uploaded photo or a secure https image URL.");
    const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
    const winsResult=await db.prepare("SELECT prize_label,prize_value,emoji FROM pp_demo_instant_wins WHERE competition_key=? ORDER BY id").bind(comp.competition_key).all();
    const existingWins=winsResult.results||[];
    const suppliedWins=Array.isArray(value?.instant_prizes)?value.instant_prizes:null;
    const wins=suppliedWins===null?existingWins:suppliedWins.map((w)=>({prize_label:String(w?.label||"").trim(),prize_value:roundPrizeDown(w?.value),emoji:String(w?.emoji||"🐾")}));
    if(wins.length>250)throw new Error("A competition can have up to 250 instant-win prizes in this builder.");
    if(wins.some(w=>!w.prize_label||w.prize_label.length>120||!Number.isFinite(Number(w.prize_value))||Number(w.prize_value)<=0||Number(w.prize_value)>1000000))throw new Error("Every instant-win prize needs a description and a value greater than £0.");
    const instantPrizeCost=wins.reduce((sum,w)=>sum+roundPrizeDown(w.prize_value||0),0);
    const totalPrizeCost=Number((prizeValue+instantPrizeCost).toFixed(2));
    const assumptions={paymentFeePercent:Number(value?.payment_fee_percent??1.5),perOrderFee:Number(value?.per_order_fee??0.20),averageTicketsPerOrder:Number(value?.average_tickets_per_order??2),marketing:Number(value?.marketing_cost??84),operating:Number(value?.operating_cost??84),pawFundPercent:Number(value?.paw_fund_percent??5)};
    if(Object.values(assumptions).some(n=>!Number.isFinite(n)||n<0)||assumptions.averageTicketsPerOrder<1||assumptions.pawFundPercent>100||assumptions.paymentFeePercent>100)throw new Error("Check the editable fee, cost and Paw Fund assumptions.");
    const forecasts=[0.5,0.7,1].map(sellThrough=>{
      const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
      const orders=Math.max(1,Math.ceil(tickets/assumptions.averageTicketsPerOrder));
      const fees=Number((revenue*assumptions.paymentFeePercent/100+orders*assumptions.perOrderFee).toFixed(2));
      const beforePaw=Number((revenue-totalPrizeCost-fees-assumptions.marketing-assumptions.operating).toFixed(2));
      const pawFund=Number((Math.max(0,beforePaw)*assumptions.pawFundPercent/100).toFixed(2));
      const profit=Number((beforePaw-pawFund).toFixed(2));
      return {sellThrough,tickets,revenue,fees,marketing:assumptions.marketing,operating:assumptions.operating,totalPrizeCost,pawFund,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0};
    });
    const maximumGross=Number((ticketLimit*ticketPrice).toFixed(2));
    const viability=forecasts[1].profit<=0?"RED":forecasts[1].margin>=80?"GREEN":"AMBER";
    const breakEvenTickets=Math.min(ticketLimit,Math.ceil((totalPrizeCost+168)/(ticketPrice*(1-assumptions.paymentFeePercent/100)-assumptions.perOrderFee/assumptions.averageTicketsPerOrder)));
    Object.assign(plan,{maximumGross,mainPrizeCost:prizeValue,instantPrizeCost,totalPrizeCost,assumptions,forecasts,breakEvenTickets,viability,checkedAt:nowIso()});
    const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
    for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
    await db.prepare("DELETE FROM pp_demo_instant_wins WHERE competition_key=?").bind(comp.competition_key).run();
    const winStatements=wins.map((w,i)=>db.prepare("INSERT INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(comp.competition_key,pool[i],w.prize_label,Number(w.prize_value||0),w.emoji||"🐾"));
    if(winStatements.length)await db.batch(winStatements);
    await db.prepare("UPDATE pp_demo_competitions SET title=?,prize=?,prize_value=?,ticket_price=?,ticket_limit=?,description=?,image_url=?,closing_date=?,rules=?,financial_json=? WHERE id=?").bind(title,prize,prizeValue,ticketPrice,ticketLimit,description,imageUrl,closingDate,rules,JSON.stringify(plan),id).run();
    const detail="EDITED COMPETITION FINANCIAL CHECK · "+viability+" at 70% against the 80% target margin. Main prize £"+prizeValue.toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Ticket £"+ticketPrice.toFixed(2)+"; cap "+ticketLimit+"; maximum gross £"+maximumGross.toFixed(2)+". "+forecasts.map(f=>Math.round(f.sellThrough*100)+"% sold ("+f.tickets+") £"+f.revenue.toFixed(2)+" revenue / £"+f.profit.toFixed(2)+" estimated profit / £"+f.pawFund.toFixed(2)+" Paw Fund").join("; ")+". Break-even "+breakEvenTickets+" tickets. Ticket allocation and forecasts recalculated. "+(closingDate?"Proposed closing date: "+closingDate+". ":"")+"Owner must approve. Demo only.";
    const approvalKey=comp.status==="artwork_pending"?"competition-artwork:"+comp.competition_key:"competition:"+comp.competition_key;
    await db.prepare("UPDATE pp_demo_approvals SET title=?,details=? WHERE approval_key=? AND status='pending'").bind(comp.status==="artwork_pending"?"Final artwork approval: "+title:"Approve demo competition proposal: "+title,detail,approvalKey).run();
    await event(db,"competition-edited:"+comp.competition_key+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner edited the proposal and saved its photo and financial details. It remains unpublished pending explicit approval.",{competitionKey:comp.competition_key,demoOnly:true});
  }
  else if(action==="instant_win_emoji") {
    const competitionKey=String(value?.competition_key||""),ticketNumber=Number(value?.ticket_number),emoji=String(value?.emoji||"").trim();
    if(!competitionKey||!Number.isInteger(ticketNumber)||ticketNumber<1||!emoji||emoji.length>12)throw new Error("Enter a valid ticket number and one animal-related emoji.");
    const comp=await db.prepare("SELECT status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
    if(!comp||comp.status!=="awaiting_owner_review")throw new Error("Prize icons can only be edited before a competition is published.");
    const result=await db.prepare("UPDATE pp_demo_instant_wins SET emoji=? WHERE competition_key=? AND ticket_number=? AND status='available'").bind(emoji,competitionKey,ticketNumber).run();
    if(result.meta?.changes!==1)throw new Error("That instant-win ticket could not be updated.");
    await event(db,"instant-win-icon:"+competitionKey+":"+ticketNumber+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner changed the animal icon for instant-win ticket #"+ticketNumber+".",{competitionKey,ticketNumber,emoji,demoOnly:true});
  }
  else if(action==="approval") {
    const id=Number(value?.id);
    const decision=value?.decision;
    if(!Number.isInteger(id)||id<=0||!["approved","rejected"].includes(decision)) throw new Error("Choose a valid approval decision.");
    const existing=await db.prepare("SELECT id,approval_key,category,title,status FROM pp_demo_approvals WHERE id=?").bind(id).first();
    if(!existing) throw new Error("That approval could not be found.");
    if(existing.status!=="pending") throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const proposal=await db.prepare("SELECT title,prize,prize_value,ticket_price,ticket_limit,image_url,status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
      if(!proposal||proposal.status!=="artwork_pending") throw new Error("This competition is not waiting for final artwork approval.");
      if(!proposal.image_url) throw new Error("Creative Studio must add and save the competition artwork before final approval.");
      if(!proposal.title||!proposal.prize||Number(proposal.prize_value)<=0||Number(proposal.ticket_price)<=0||Number(proposal.ticket_limit)<=0) throw new Error("Complete all competition details before final approval.");
    }
    const decidedAt=nowIso();
    const eventKey="approval:"+id+":"+decision;
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_approvals SET status=?,decided_at=? WHERE id=? AND status='pending'").bind(decision,decidedAt,id),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_approvals WHERE id=? AND status=? AND decided_at=?")
        .bind(eventKey,"owner_approval","Owner",existing.category,"Owner "+decision+" the demo-only request: "+existing.title,JSON.stringify({approvalId:id,decision,demoOnly:true}),decidedAt,id,decision,decidedAt)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_proposal"){
      const competitionKey=existing.approval_key.slice("competition:".length);
      const proposal=await db.prepare("SELECT title FROM pp_demo_competitions WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).first();
      if(!proposal) throw new Error("This competition proposal is no longer awaiting review.");
      await db.prepare("UPDATE pp_demo_competitions SET status='artwork_pending',published_at=NULL WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition-artwork:"+competitionKey,"competition_artwork","Final artwork approval: "+proposal.title,"The proposal has passed its initial review. Prepare the final image and customer-facing presentation in Creative Studio, save it, preview the finished competition, then give final approval. It remains hidden from the public website and excluded from sales and finance until this second approval. DEMO ONLY.","pending",decidedAt).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("creative-studio:"+competitionKey,"website","Prepare competition artwork and mobile preview","queued","high",proposal.title+" · Waiting for owner artwork preparation and final approval. Not published.",decidedAt,decidedAt).run();
      await event(db,"competition-artwork-stage:"+competitionKey,"owner_approval","Owner","Creative Studio","Initial proposal accepted. The competition has moved to artwork preparation and remains unpublished until final owner approval.",{competitionKey,demoOnly:true,approvalRequired:true});
    } else if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const result=await db.prepare("UPDATE pp_demo_competitions SET status='owner_approved_demo',published_at=? WHERE competition_key=? AND status='artwork_pending'").bind(decidedAt,competitionKey).run();
      if(result.meta?.changes!==1) throw new Error("This competition has already moved on or is no longer awaiting final approval.");
      await createSocialPack(db,competitionKey,decidedAt);
      await db.prepare("UPDATE pp_demo_tasks SET status='completed',details=details||' · Owner gave final approval and the demo competition was published.',updated_at=? WHERE task_key=?").bind(decidedAt,"creative-studio:"+competitionKey).run();
      await event(db,"competition-published:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner gave final approval after artwork preparation. The fictional competition is now published in the demo storefront.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='scheduled_demo' WHERE campaign_key=? AND status='awaiting_content_approval'").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='approved_demo',updated_at=? WHERE campaign_key=? AND status='awaiting_owner_approval'").bind(decidedAt,campaignKey).run();
      await event(db,"social-approved:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner approved the exact demo content pack. Posts are queued for the mock feed; no external platform will be contacted.",{campaignKey,demoOnly:true});
    } else if(decision==="rejected"&&(existing.category==="competition_proposal"||existing.category==="competition_artwork")){
      const prefix=existing.category==="competition_artwork"?"competition-artwork:":"competition:";
      const competitionKey=existing.approval_key.slice(prefix.length);
      await db.prepare("UPDATE pp_demo_competitions SET status='rejected',published_at=NULL WHERE competition_key=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(competitionKey).run();
      await db.prepare("UPDATE pp_demo_approvals SET status='rejected',decided_at=? WHERE approval_key=? AND status='pending'").bind(decidedAt,existing.category==="competition_artwork"?"competition:"+competitionKey:"competition-artwork:"+competitionKey).run();
      await event(db,"competition-rejected:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner rejected the fictional competition at its current approval stage. It was not published.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='rejected' WHERE campaign_key=?").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='rejected',updated_at=? WHERE campaign_key=?").bind(decidedAt,campaignKey).run();
      await event(db,"social-rejected:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner rejected the demo content pack. Nothing was published in the mock feed.",{campaignKey,demoOnly:true});
    }
    return s;
  }
  else if(action==="paw_contribution") {
    const amount=Number(value);
    if(!Number.isFinite(amount)||amount<=0) throw new Error("Enter a contribution greater than £0.");
    const rounded=Math.round(amount*100)/100;
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the Paw Fund contribution.");
    const eventKey="manual-paw-fund:"+requestId;
    const alreadyRecorded=await db.prepare("SELECT id FROM pp_demo_events WHERE event_key=?").bind(eventKey).first();
    if(alreadyRecorded) return s;
    const current=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    const expectedState=current?.state_json;
    if(expectedState!==JSON.stringify(s)) throw new Error("The demo figures changed. Refresh the dashboard and try again.");
    const available=Math.max(0,Math.round(Number(s.operatingResult||0)*100)/100);
    if(rounded>available) throw new Error("That is more than the available simulated profit. You can contribute up to "+available.toFixed(2)+".");
    s.operatingResult=Math.round((available-rounded)*100)/100;
    s.pawFund=Math.round((Number(s.pawFund||0)+rounded)*100)/100;
    s.manualPawFund=Math.round((Number(s.manualPawFund||0)+rounded)*100)/100;
    s.lastPawContributionRequestId=requestId;
    const recordedAt=nowIso();
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_state SET state_json=?,updated_at=? WHERE id=1 AND state_json=?").bind(JSON.stringify(s),recordedAt,expectedState),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_state WHERE id=1 AND json_extract(state_json,'$.lastPawContributionRequestId')=?")
        .bind(eventKey,"paw_fund_contribution","Owner","Mission Paw Fund","Owner added £"+rounded.toFixed(2)+" from simulated operating profit to Mission Paw Fund.",JSON.stringify({amount:rounded,source:"manual_profit_contribution",demoOnly:true}),recordedAt,requestId)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("The demo figures changed before the contribution was recorded. Refresh and try again.");
    return s;
  }
  else if(action==="create_extra_competition") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start the demo before creating an extra competition draft.");
    const created=await ensureNextCompetitionDraft(db,s,true);
    if(!created) throw new Error("An extra competition draft could not be created. Check the competition queue.");
    await event(db,"owner-extra-competition:"+created,"owner_control","Owner","Competition Operations","Owner requested one additional competition draft.",{competitionKey:created,demoOnly:true});
  }
  else if(action==="visit") s.lastVisitAt=nowIso();
  else if(action==="advance") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start or resume the demo before advancing simulated time.");
    return await demoTick(db,"manual");
  }
  else if(action==="reset") {
    await db.prepare("DELETE FROM pp_demo_withdrawals").run();await db.prepare("DELETE FROM pp_demo_robot_controls").run();await db.prepare("DELETE FROM pp_demo_events").run();await db.prepare("DELETE FROM pp_demo_tasks").run();await db.prepare("DELETE FROM pp_demo_approvals").run();await db.prepare("DELETE FROM pp_demo_winners").run();await db.prepare("DELETE FROM pp_demo_orders").run();await db.prepare("DELETE FROM pp_demo_customers").run();await db.prepare("DELETE FROM pp_demo_entries").run();await db.prepare("DELETE FROM pp_demo_posts").run();await db.prepare("DELETE FROM pp_demo_campaigns").run();await db.prepare("DELETE FROM pp_demo_instant_wins").run();await db.prepare("DELETE FROM pp_demo_competitions").run();await db.prepare("DELETE FROM pp_demo_state").run();
    const fresh=await getState(db);
    fresh.competitionCreationPaused=true;fresh.ownerStarted=false;fresh.status="paused";fresh.startedAt=null;fresh.lastTickAt=null;fresh.trialEndsAt=null;
    await saveState(db,fresh);
    await event(db,"seed:zero-start:"+Date.now(),"system","Business Director","All departments","The demo has been reset to zero. Press Start demo to prepare your first pre-made competition for owner approval.",{demo:true,zeroStart:true,competitionCreationPaused:true});
    return fresh;
  } else throw new Error("Unsupported demo control.");
  await saveState(db,s);
  await event(db,"control:"+action+":"+Date.now(),"owner_control","Owner","Demo Business","Owner changed demo setting: "+action,{value});
  return s;
}
export function demoBusinessPage() {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#173F38"><title>Paws &amp; Prizes | Demo Business HQ</title>
<style>
:root{color-scheme:dark;--bg:#12342F;--panel:#173F38;--line:#315F56;--blue:#70B7AA;--cyan:#B9DCD1;--gold:#D6B15C;--text:#FFF9EC;--muted:#D2DFD5;--green:#8bd5ad;--amber:#f2d18b}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -15%,#123c67 0,#173F38 48%,#040b15 100%);color:var(--text);font:14px/1.5 system-ui,-apple-system,Segoe UI,Arial}.wrap{max-width:1450px;margin:auto;padding:16px}.top,.between,.controls,.robot{display:flex;align-items:center;justify-content:space-between;gap:10px}.top{margin-bottom:15px}.brand{font-weight:900;letter-spacing:1px}.brand small{display:block;color:var(--gold);font-size:10px}.pill{border:1px solid #267b5d;background:#09271f;color:#8df0c5;border-radius:99px;padding:7px 11px;font-size:10px;font-weight:900}.warning{border:1px solid #8c692d;background:#2b2418;color:#ffe2a4;padding:12px;border-radius:12px;margin-bottom:13px;font-size:12px}.hero,.panel,.metric{border:1px solid var(--line);background:linear-gradient(145deg,#0d2038,#091729);border-radius:15px;padding:15px}.hero{background:linear-gradient(115deg,#102d4b,#0a1a30 62%,#102943);margin-bottom:13px}.eyebrow{color:var(--cyan);font-size:10px;font-weight:800;letter-spacing:2px}h1{font-size:clamp(24px,4vw,36px);margin:4px 0}.muted,small{color:var(--muted)}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}.metric span{font-size:10px;color:var(--muted);text-transform:uppercase}.metric strong{display:block;font-size:clamp(20px,3vw,28px);margin:5px 0}.cols{display:grid;grid-template-columns:1.05fr .95fr;gap:12px}.panel h2{font-size:16px;margin:0 0 10px}.robot{justify-content:flex-start;padding:10px 0;border-top:1px solid #1a3550}.robot:first-of-type{border:0}.avatar{width:38px;height:38px;border-radius:12px;background:#153654;display:grid;place-items:center;font-size:20px;flex-shrink:0;overflow:hidden}.avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block}.robot .info{flex:1;min-width:0}.robot b{font-size:12px}.robot small{display:block;font-size:10px}.role-details{margin-top:5px;font-size:10px;color:#b9cde2}.role-details summary{cursor:pointer;color:#78d8ff;font-weight:700;padding:3px 0}.role-details h4{font-size:10px;color:#f4d38b;margin:9px 0 3px}.role-details ul{margin:3px 0 5px;padding-left:17px}.role-details li{margin:3px 0}.role-tier{padding:7px 8px;border:1px solid #254663;border-radius:8px;margin:5px 0;background:#091a2d}.role-tier strong{display:block;margin-bottom:3px}.status{font-size:9px;color:#8df0c5;background:#103b31;padding:4px 7px;border-radius:99px}.feed{display:grid;gap:8px}.event{padding:9px 10px;border:1px solid #1a3b5b;background:#0a1b30;border-radius:10px;font-size:11px;color:#b6cce0}.event b{display:block;color:#eff7ff}.btn,select{background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px 11px;border-radius:9px;font-weight:700}.btn.primary{background:linear-gradient(135deg,#f7d98e,#b98534);color:#17202b;border-color:var(--gold)}.btn:disabled{opacity:.5}.controls{justify-content:flex-start;flex-wrap:wrap;margin-top:12px}
.fine{font-size:10px;color:#829bb4;margin-top:12px}
@keyframes robotFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes corePulse{0%,100%{box-shadow:0 0 0 0 #70B7AA33,0 0 18px #70B7AA22}50%{box-shadow:0 0 0 12px #70B7AA00,0 0 30px #70B7AA77}}
@keyframes signalTravel{0%{stroke-dashoffset:100;opacity:.2}50%{opacity:1}100%{stroke-dashoffset:0;opacity:.2}}
@keyframes nodeBlink{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes dataGlow{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 16px #B9DCD188}}
.website-screen{margin:12px 0;overflow:hidden}.site-preview-shell{border:1px solid #315879;border-radius:13px;overflow:hidden;background:#f7f5ef;color:#203047}.site-preview-nav{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 15px;background:#fff;color:#18324b;font-size:11px;font-weight:900;letter-spacing:.5px}.site-preview-nav span{font-size:8px;color:#52667b;letter-spacing:0}.site-preview-hero{padding:18px 17px;background:linear-gradient(115deg,#e8f2ec,#f7ead8);color:#203047}.site-preview-hero .eyebrow{color:#557b68}.site-preview-hero h2{font-size:clamp(19px,3vw,27px);max-width:540px;margin:6px 0}.site-preview-hero p{font-size:11px;color:#536477;margin:0 0 10px}.site-preview-tag{display:inline-block;border:1px solid #b5c6bb;background:#e8f1e9;color:#315d48;border-radius:99px;padding:5px 8px;font-size:8px;font-weight:900;letter-spacing:.5px}.site-preview-content{padding:14px}.site-preview-content h3{font-size:16px;color:#203047}.site-preview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.site-comp-card{background:#fff;border:1px solid #e0e5e2;border-radius:11px;overflow:hidden;color:#203047;min-width:0}.site-comp-art{height:74px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#fff8e9,#dcebe3);font-size:34px}.site-comp-body{padding:10px}.site-comp-body strong{display:block;font-size:12px;line-height:1.3}.site-comp-body p{font-size:10px;color:#637184;margin:5px 0}.site-comp-meta{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:8px;padding-top:7px;border-top:1px solid #edf0ed;font-size:9px;color:#536477}.site-comp-state{display:inline-block;border-radius:99px;padding:4px 6px;background:#fff0d8;color:#80551b;font-size:8px;font-weight:900}.site-comp-state.approved{background:#e2f3e9;color:#286345}.site-comp-state.rejected{background:#fbe7e7;color:#963d3d}.site-preview-empty{grid-column:1/-1;padding:18px;text-align:center;border:1px dashed #c7d3cb;border-radius:9px;color:#637184;font-size:11px}.site-preview-price{font-weight:900;color:#244c3d}.site-preview-foot{font-size:8px;color:#7a8793;margin-top:7px}@media(max-width:480px){.site-preview-nav span{display:none} .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.site-preview-hero{padding:15px}.site-comp-art{height:58px}}.network{position:relative;overflow:hidden;min-height:240px;background:radial-gradient(ellipse at center,#123455 0,#091a2d 60%,#071526 100%);border:1px solid #315F56;border-radius:15px;padding:15px;margin:12px 0}
.network:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#28527422 1px,transparent 1px),linear-gradient(90deg,#28527422 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(to bottom,black,transparent)}
.network-head{position:relative;z-index:1;display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:14px}
.network-stage{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:stretch;padding:12px 8px 20px;background:linear-gradient(180deg,#0a1c2d55 0%,#0b2036aa 72%,#071321dd 100%);border:1px solid #28527488;border-radius:14px;box-shadow:inset 0 -22px 35px #020b16aa}
.net-node{--bot-accent:#53c8f2;position:relative;min-width:0;min-height:150px;text-align:center;border:1px solid color-mix(in srgb,var(--bot-accent) 60%,#17334a);background:linear-gradient(155deg,#142e48f2,#081727f5);border-radius:14px 14px 9px 9px;padding:10px 9px 12px;box-shadow:inset 0 1px #ffffff12,0 12px 22px #0005;animation:nodeBlink 3.2s ease-in-out infinite;transition:border-color .25s,transform .25s,box-shadow .25s;overflow:hidden}
.net-node:before{content:"";position:absolute;left:10%;right:10%;bottom:5px;height:5px;border-radius:5px;background:linear-gradient(90deg,#183d58,var(--bot-accent),#183d58);box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 65%,transparent)}
.net-node:after{content:"";display:block;height:34px;margin:8px 2px 0;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#275778);border-radius:6px;background:linear-gradient(90deg,#071a2b,#102f49 48%,#071a2b);box-shadow:inset 0 0 16px color-mix(in srgb,var(--bot-accent) 25%,transparent),0 0 10px #020b16}
.net-node.working{transform:translateY(-3px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 38%,transparent),inset 0 1px #ffffff22}
.net-node:nth-child(2n){animation-delay:.7s}.net-node:nth-child(3n){animation-delay:1.3s}
.net-avatar{width:48px;height:48px;margin:0 auto 5px;display:flex;align-items:center;justify-content:center;font-size:30px;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#24415a);border-radius:15px 15px 11px 11px;background:radial-gradient(circle at 50% 20%,color-mix(in srgb,var(--bot-accent) 30%,#17334a),#081827 76%);animation:robotFloat 2.8s ease-in-out infinite;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--bot-accent) 50%,transparent))}
.net-node b{display:block;width:100%;font-size:10px;line-height:1.25;color:#f1f8ff;white-space:normal;overflow-wrap:anywhere;margin:2px auto 3px;padding:4px 3px;border:1px solid color-mix(in srgb,var(--bot-accent) 50%,#24415a);border-radius:5px;background:#061625;box-shadow:inset 0 0 10px color-mix(in srgb,var(--bot-accent) 12%,transparent)}
.net-node small{display:block;font-size:8px;color:#79dfbd}.net-node.working{border-color:var(--bot-accent);box-shadow:0 0 18px color-mix(in srgb,var(--bot-accent) 32%,transparent)}.net-node.queued{border-style:dashed;opacity:.88}.net-node.completed{border-color:#55b98a}.net-task{color:#d0e4f4!important;white-space:normal;overflow-wrap:anywhere;line-height:1.3;margin-top:4px!important}.net-duty{display:block;color:#80a9c6!important;font-size:7px!important;text-transform:uppercase;letter-spacing:.5px;margin-top:3px}
.net-node:nth-child(1){--bot-accent:#9a8cff}.net-node:nth-child(2){--bot-accent:#ffbf69}.net-node:nth-child(3){--bot-accent:#70d6b2}.net-node:nth-child(4){--bot-accent:#ff8f9b}.net-node:nth-child(5){--bot-accent:#8bc8ff}.net-node:nth-child(6){--bot-accent:#f3a7e8}.net-node:nth-child(7){--bot-accent:#75dfdf}.net-node:nth-child(8){--bot-accent:#f2d16d}.net-node:nth-child(9){--bot-accent:#a6db83}.net-node:nth-child(10){--bot-accent:#ffad7a}.net-node:nth-child(11){--bot-accent:#8fbcff}.net-node:nth-child(12){--bot-accent:#d3a5ff}
.net-core{position:relative;z-index:2;width:116px;margin:12px auto 0;border:1px solid #3d9ad0;border-radius:15px;background:#102f4c;padding:10px;text-align:center;animation:corePulse 2.4s infinite}
.net-core strong{display:block;font-size:10px}.net-core span{font-size:8px;color:#8ddcff}
.signal{position:absolute;left:7%;right:7%;top:54%;width:86%;height:40px;z-index:0;overflow:visible}
.signal path{fill:none;stroke:#4acbff;stroke-width:2;stroke-dasharray:7 12;animation:signalTravel 2.8s linear infinite}
.metric strong.updated{animation:dataGlow .9s ease}

/* Mission-control room treatment */
.network{min-height:500px;padding:16px;background:radial-gradient(ellipse at 50% 0%,#1d5276 0,#102d49 38%,#071727 100%);box-shadow:inset 0 0 65px #020b16aa,0 14px 32px #0004}
.network:before{background-image:linear-gradient(#5eb8e622 1px,transparent 1px),linear-gradient(90deg,#5eb8e622 1px,transparent 1px);background-size:34px 34px;opacity:.55}
.network:after{content:"";position:absolute;left:0;right:0;bottom:0;height:23%;background:linear-gradient(180deg,#0a2030aa,#06111eee);border-top:1px solid #2c6684;transform:perspective(220px) rotateX(8deg);transform-origin:bottom;pointer-events:none}
.network-head{padding:11px 13px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(110deg,#0b263eeF,#174765eF);box-shadow:0 0 24px #29b9ff20}
.network-head b{font-size:14px;letter-spacing:.3px;color:#e7f8ff}
.network-stage{gap:14px;perspective:900px}
.net-node{z-index:1;min-height:142px;padding:12px 10px 10px;background:linear-gradient(155deg,#17415fee 0%,#0b2239f5 68%,#071a2cf5 100%);border:1px solid #39789a;border-radius:14px;box-shadow:inset 0 1px #ffffff18,0 12px 20px #0005;overflow:hidden}
.net-node:after{height:34px;margin-top:12px;border:1px solid #3b8db3;border-radius:6px;background:repeating-linear-gradient(90deg,transparent 0 13px,#2aa9dc22 14px 15px),linear-gradient(90deg,#061522,#174765 48%,#061522);box-shadow:inset 0 0 16px #23baff44,0 0 12px #1fa9e522}
.net-node:before{bottom:5px;width:35px;height:4px;background:#5eb6d8;box-shadow:0 0 8px #3bc6ff88}
.net-node.working{border-color:#69d8ff;box-shadow:0 0 25px #20bfff55,inset 0 1px #ffffff22}
.net-avatar{font-size:31px;margin-right:7px;filter:drop-shadow(0 0 9px #72dcff88)}
.net-node b{font-size:11px;color:#f0faff}
.net-node small{font-size:9px}
.net-task{display:block;margin-top:4px;max-width:100%}
.net-core{width:min(250px,80%);padding:13px 18px;margin:18px auto 2px;border-color:#62cfff;background:linear-gradient(120deg,#123b59,#0b233a);box-shadow:0 0 30px #21baff35}
.hq-wall{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0 14px;padding:10px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(120deg,#061522ee,#123653ee);box-shadow:inset 0 0 20px #1e9bd522,0 8px 18px #0004}
.hq-wall-item{min-width:0;padding:7px 8px;border:1px solid #245474;border-radius:8px;background:#0b2136;color:#91b9d1}
.hq-wall-item span{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.7px}
.hq-wall-item strong{display:block;margin-top:4px;font-size:13px;color:#dff7ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:600px){.network{min-height:0;padding:10px}.network-head{align-items:flex-start}.network-head b{font-size:12px}.network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.net-node{min-height:132px;padding:9px 8px}.net-avatar{font-size:27px}.hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px}.hq-wall-item strong{font-size:12px}.net-core{margin-top:14px}}
@media(min-width:1100px){.network{padding:22px}.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.net-node{min-height:156px;padding:14px}.net-avatar{font-size:36px}.net-node b{font-size:12px}.hq-wall{gap:12px;padding:14px}.hq-wall-item{padding:10px 12px}.hq-wall-item span{font-size:9px}.hq-wall-item strong{font-size:16px}}

.robot .avatar{animation:robotFloat 3s ease-in-out infinite}
@media(max-width:760px){.network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.network{padding:11px}.net-node{min-height:105px;padding:8px 7px}.net-avatar{font-size:21px}.net-node b{font-size:9px;max-width:calc(100% - 32px)}.signal{top:60%}}@media(max-width:390px){.network-stage{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.net-node,.net-avatar,.net-core,.signal path,.robot .avatar,.metric strong.updated{animation:none!important;transition:none!important}}.list{font-size:11px;color:#bdd1e5;padding:8px 0;border-top:1px solid #1a3550}.list:first-of-type{border:0}@media(max-width:760px){.metrics{grid-template-columns:repeat(2,1fr)}.cols{grid-template-columns:1fr}.wrap{padding:12px}.top{align-items:flex-start}.top .controls{margin:0}}

/* Paws & Prizes responsive mission-control shell: portrait phone / panoramic desktop */
body{background:radial-gradient(ellipse at 50% -10%,#194d78 0,#07182d 48%,#030914 100%)}
.wrap{max-width:1600px;padding:18px 22px 34px}
.top{position:sticky;top:0;z-index:20;padding:12px 18px;margin:0 -22px 16px;background:linear-gradient(100deg,#07172beF,#102e4eef);border-bottom:1px solid #347eae;box-shadow:0 8px 28px #0007;backdrop-filter:blur(16px)}
.brand{font-size:20px;letter-spacing:.2px}.brand small{font-size:10px;color:#8edfff;letter-spacing:1.5px}
.top:after{content:"HQ   ◈   COMPETITIONS   ◈   ANALYTICS   ◈   TEAM   ◈   PAW FUND   ◈   SETTINGS";color:#c4eaff;font-size:10px;font-weight:900;letter-spacing:1px;margin:auto}
.top .controls{margin-left:auto}
.hero{position:relative;overflow:hidden;border-color:#3389c5;background:linear-gradient(115deg,#0d3156,#10284a 56%,#251e50);box-shadow:0 0 28px #168dff35,inset 0 1px #ffffff22;padding:20px 22px}
.hero:after{content:"🐾";position:absolute;right:24px;top:4px;font-size:68px;color:#55d8ff;opacity:.15;text-shadow:0 0 25px #28aaff}
.hero h1{font-size:clamp(24px,3vw,34px)}
.metrics{gap:10px}.metric{border-color:#2d6e9a;background:linear-gradient(145deg,#102e4d,#081b31);box-shadow:inset 0 1px #ffffff15,0 8px 20px #0003}.metric strong{color:#e9faff}
.network{border:1px solid #3988b5;box-shadow:inset 0 0 80px #061020aa,0 14px 32px #0005}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.net-node{min-height:170px;border-radius:17px 17px 9px 9px;background:linear-gradient(155deg,#19466a,#0a1d34 75%);box-shadow:0 12px 25px #0008,inset 0 1px #ffffff25}
.net-avatar{width:66px;height:66px;font-size:42px;border-radius:22px 22px 15px 15px;background:radial-gradient(circle at 50% 20%,#4f91bd,#102e4b 76%)}
.net-node b{font-size:12px;padding:6px 4px;border-radius:7px;box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 30%,transparent)}
.net-node:after{height:42px;background:repeating-linear-gradient(90deg,transparent 0 18px,#35c8ff22 19px 20px),linear-gradient(90deg,#061522,#1a5276 48%,#061522);box-shadow:inset 0 0 20px #23baff55,0 0 15px #1fa9e544}
.hq-wall{padding:15px;gap:12px;background:linear-gradient(110deg,#06182bea,#123d5eee);box-shadow:0 0 25px #26baff25}
.hq-wall-item{padding:12px;border-color:#347ca6;background:#061a2c}.hq-wall-item strong{font-size:18px;color:#5de2ff}
.panel{border-color:#285f86;box-shadow:0 10px 25px #0003,inset 0 1px #ffffff12}
.site-preview-shell{box-shadow:0 8px 25px #0004}
.mobile-bottom-nav{display:none}
.desktop-alert-strip{display:none}
@media(min-width:1100px){
 .wrap{padding-left:28px;padding-right:28px}
 .top:after{display:block;text-align:center}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
 .network{min-height:680px;padding:22px}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;padding:22px 18px 30px}
 .net-node{min-height:185px}
 .net-avatar{width:76px;height:76px;font-size:48px}
 .cols{grid-template-columns:1.1fr .9fr}
}
@media(max-width:760px){
 body{padding-bottom:76px}
 .wrap{padding:0 12px 24px}
 .top{margin:0 -12px 12px;padding:13px 14px}
 .top:after{display:none}
 .brand{font-size:16px}.brand small{font-size:8px}
 .top .controls .btn{display:none}
 .warning{font-size:10px;padding:9px;margin-bottom:9px}
 .hero{padding:15px;border-radius:16px;margin-bottom:10px}
 .hero h1{font-size:22px}
 .hero:after{font-size:48px;right:12px}
 .hero .controls{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}.hero .controls .btn{display:block!important;width:100%;min-width:0}.hero .controls #reset{grid-column:1/-1;background:linear-gradient(135deg,#7b2534,#4d1722);border:1px solid #e28b9a;color:#fff;font-weight:900;min-height:44px}
 .metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}
 .metric{padding:10px;border-radius:12px}
 .metric span{font-size:8px;letter-spacing:.3px}
 .metric strong{font-size:19px;margin:3px 0}
 .network{padding:11px;margin:10px 0;border-radius:17px;min-height:0}
 .network-head{margin-bottom:9px;padding:9px}
 .network-head b{font-size:11px}
 .network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:9px 7px 14px}
 .net-node{min-height:142px;padding:9px 7px}
 .net-avatar{width:54px;height:54px;font-size:34px}
 .net-node b{font-size:10px}
 .net-node small{font-size:8px}
 .hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px;margin:8px 0}
 .hq-wall-item{padding:8px}.hq-wall-item span{font-size:7px}.hq-wall-item strong{font-size:14px}
 .net-core{margin-top:10px}
 .cols{grid-template-columns:1fr;gap:9px}
 .panel{padding:12px;border-radius:14px}
 .website-screen{margin:9px 0}
 .site-preview-nav{padding:9px}.site-preview-hero{padding:13px}
 .site-preview-content{padding:10px}
 .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .mobile-bottom-nav{position:fixed;z-index:50;display:grid;grid-template-columns:repeat(4,1fr);left:0;right:0;bottom:0;padding:8px 5px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#0b2341f5,#061329f8);border-top:1px solid #3286b5;box-shadow:0 -8px 28px #0008;backdrop-filter:blur(16px)}
 .mobile-bottom-nav a{color:#b8d8f1;text-decoration:none;text-align:center;font-size:9px;font-weight:800;padding:5px 2px}
 .mobile-bottom-nav a span{display:block;font-size:19px;line-height:1.3;color:#63d9ff}
 .mobile-bottom-nav a:active{color:#fff}
}
@media(max-width:390px){
 .metric strong{font-size:17px}
 .net-node{min-height:132px}
 .net-avatar{width:48px;height:48px;font-size:30px}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}

/* Phone HQ: fit the essential command view into one compact screen */
.phone-alert{display:none}
.phone-overview{display:none}
@media(max-width:760px){
 .phone-alert{display:flex;align-items:center;gap:9px;margin:8px 0;padding:9px 11px;border:1px solid #ed9ec8;border-radius:13px;background:linear-gradient(100deg,#ffe4f0,#ffd0e5);color:#26162b;box-shadow:0 4px 16px #0004}
 .phone-alert .bell{font-size:23px;flex:0 0 auto}
 .phone-alert .alert-copy{min-width:0;flex:1}
 .phone-alert strong{display:block;font-size:12px;line-height:1.2}
 .phone-alert small{display:block;color:#68445c;font-size:9px;line-height:1.2;margin-top:2px}
 .phone-alert a{background:#4c22bd;color:white;text-decoration:none;font-size:10px;font-weight:900;padding:8px 11px;border-radius:9px;white-space:nowrap}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:8px 0}
 .phone-overview article{min-width:0;text-align:center;padding:8px 3px;border:1px solid #2874a3;border-radius:10px;background:linear-gradient(145deg,#102d4b,#07182c);box-shadow:inset 0 1px #ffffff18}
 .phone-overview span{display:block;font-size:7px;color:#9bc9e5;text-transform:uppercase;letter-spacing:.2px;white-space:nowrap}
 .phone-overview strong{display:block;font-size:13px;line-height:1.25;color:#f4fbff;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .metrics{display:none}
 .hero{margin-bottom:8px;padding:11px 13px}
 .hero .eyebrow{font-size:8px;letter-spacing:1px}
 .hero h1{font-size:17px;margin:1px 0}
 .hero .muted{font-size:9px}
 .hero:after{font-size:34px;top:0;right:9px}
 .network{margin:8px 0;padding:8px 8px 10px;min-height:0}
 .network-head{margin-bottom:6px;padding:6px 8px}
 .network-head .eyebrow{font-size:7px;letter-spacing:1px}
 .network-head b{font-size:10px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:6px 5px 10px}
 .net-node{min-height:93px;padding:5px 4px 7px;border-radius:10px}
 .net-avatar{width:36px;height:36px;font-size:24px;margin-bottom:2px;border-radius:12px}
 .net-node b{font-size:8px;line-height:1.1;padding:3px 2px;margin:1px auto 2px}
 .net-node small{font-size:7px;line-height:1.15}
 .net-duty{font-size:6px!important;margin-top:1px}
 .net-task{font-size:7px!important;line-height:1.1;margin-top:2px!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{display:none}
 .net-core{display:none}
 .network .signal{display:none}
 .network-head #networkPulse{font-size:7px;padding:4px 6px}
 .mobile-bottom-nav a span{font-size:17px}
 .website-screen{margin-top:10px}
}

/* OWNER-FACING HQ REDESIGN: compact command strip and individual robot workstations. */
:root{--gold:#f6d45f;--blue:#2b9fe8}
.wrap{max-width:1600px;padding:clamp(9px,1.5vw,18px)}
.top{margin-bottom:8px}
.warning{padding:8px 11px;margin-bottom:8px;font-size:10px}
.hero{padding:11px 14px;margin-bottom:8px;border-color:#7b6a38;background:linear-gradient(105deg,#173957,#205249 65%,#3a321d)}
.hero h1{font-size:clamp(19px,2.4vw,27px);margin:2px 0}
.metrics{gap:7px;margin:8px 0}
.metric{padding:9px 11px;border-radius:12px}
.metric span{font-size:9px}.metric strong{font-size:clamp(17px,2vw,23px);margin:2px 0}
.network{min-height:0;padding:10px;margin:8px 0;background:radial-gradient(ellipse at 50% 0%,#1b5275,#0a2037 65%,#071321);border-color:#5c8ba0}
.network-head{margin-bottom:7px;padding:7px 9px}
.network-head b{font-size:13px}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:8px}
.net-node{min-height:118px;padding:7px 6px 9px;border-radius:12px}
.net-avatar{width:43px;height:43px;margin:0 auto 3px;border-radius:13px;background:linear-gradient(145deg,#d6e9f5,#739ab8 55%,#1c4567);border:2px solid var(--bot-accent);font-size:0;position:relative;filter:drop-shadow(0 3px 8px #0008)}
.net-avatar:before{content:"";position:absolute;left:9px;right:9px;top:9px;height:24px;border-radius:9px 9px 12px 12px;background:linear-gradient(145deg,#edf8ff,#9abbd1);border:1px solid #dff5ff}
.net-avatar:after{content:"•  •";position:absolute;left:0;right:0;top:12px;text-align:center;letter-spacing:3px;font-size:14px;font-weight:1000;color:#123653;text-shadow:0 8px 0 #123653}
.net-node b{font-size:9px;padding:3px 2px;margin:2px auto}
.net-node small{font-size:8px}
.net-duty{font-size:6px!important;margin-top:2px}
.net-task{font-size:8px!important;line-height:1.15}
.net-node:after{height:15px;margin-top:5px}
.net-node:before{height:3px}
.net-core{display:none}
.hq-wall{margin:7px 0;padding:6px;gap:5px}
.hq-wall-item{padding:5px 6px}.hq-wall-item strong{font-size:11px}
.cols{gap:8px}
.panel{padding:11px;border-radius:12px}
.panel h2{font-size:14px;margin-bottom:7px}
.robot{padding:7px 0}
.fine{font-size:9px;margin-top:7px}
@media(max-width:700px){
 .wrap{padding:7px 8px 84px}
 .top{gap:5px;margin-bottom:6px}
 .brand{font-size:13px}.brand small{font-size:8px}
 .top .controls{gap:5px}.top .btn{padding:7px 8px;font-size:10px}
 .warning{font-size:9px;padding:6px 8px;margin-bottom:6px}
 .hero{padding:8px 10px;margin-bottom:6px}.hero h1{font-size:18px}
 .eyebrow{font-size:8px;letter-spacing:1px}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:6px 0}
 .metric{padding:7px 6px;border-radius:9px}
 .metric span{font-size:7px;line-height:1.15;display:block}
 .metric strong{font-size:14px;margin:2px 0;white-space:nowrap}
 .network{padding:7px;margin:6px 0;border-radius:12px}
 .network-head{padding:5px 6px;margin-bottom:5px}.network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:5px}
 .net-node{min-height:96px;padding:5px 4px 7px;border-radius:9px}
 .net-avatar{width:34px;height:34px;border-radius:10px}
 .net-avatar:before{left:7px;right:7px;top:7px;height:19px;border-radius:7px 7px 9px 9px}
 .net-avatar:after{top:9px;font-size:11px;letter-spacing:2px;text-shadow:0 6px 0 #123653}
 .net-node b{font-size:8px;line-height:1.1;padding:2px 1px}
 .net-node small{font-size:7px}
 .net-duty{font-size:5px!important;letter-spacing:0}
 .net-task{font-size:7px!important;line-height:1.05;margin-top:2px!important}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:4px;margin:5px 0}
 .hq-wall-item{padding:4px}.hq-wall-item span{font-size:6px;letter-spacing:0}.hq-wall-item strong{font-size:9px}
 .cols{grid-template-columns:1fr;gap:7px}
 .panel{padding:9px;margin:7px 0}
 .panel h2{font-size:12px}
 .mobile-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;justify-content:space-around;gap:3px;padding:7px 4px calc(7px + env(safe-area-inset-bottom));background:#173F38f2;border-top:1px solid #34516c;backdrop-filter:blur(12px)}
 .mobile-bottom-nav a{font-size:9px;display:flex;flex-direction:column;align-items:center;gap:2px}
}
@media(max-width:370px){.net-node{min-height:91px}.net-task{display:none}.metric strong{font-size:12px}}

/* Owner-facing robot room: the team is the main attraction, not another long report. */
.net-avatar{width:60px;height:65px;margin:0 auto 4px;background:transparent;border:0;box-shadow:none;filter:drop-shadow(0 4px 6px #0008)}
.net-avatar:before,.net-avatar:after{display:none}
.net-avatar svg,.net-avatar img{width:100%;height:100%;overflow:visible;object-fit:contain;border-radius:inherit;display:block;animation:botBob 2.8s ease-in-out infinite}
.net-node:nth-child(2n) .net-avatar svg{animation-delay:-1.2s}
@keyframes botBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.net-node{display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
.net-node b{margin:2px auto 3px}
.net-node .net-status{font-weight:800;color:var(--bot-accent);font-size:8px}
.net-node .net-task{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;min-height:2.2em}
@media(max-width:700px){
 .wrap{padding:5px 7px 80px}
 .top{padding:7px 9px;margin:0 -7px 5px}
 .brand{font-size:12px}.brand small{font-size:7px}
 .warning{padding:5px 7px;margin-bottom:5px;font-size:8px}
 .hero{padding:6px 9px;margin-bottom:5px}
 .hero h1{font-size:15px;margin:0 0 2px}
 .hero .eyebrow{font-size:7px}
 .hero .muted,.hero .fine{font-size:8px;margin:1px 0}
 .hero .controls{display:none}
 .phone-alert{margin:5px 0;padding:6px 8px;min-height:38px}
 .phone-alert .alert-copy strong{font-size:10px}
 .phone-alert .alert-copy small{font-size:8px}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 .phone-overview article{padding:5px 4px;border-radius:8px}
 .phone-overview article span{font-size:7px}
 .phone-overview article strong{font-size:11px}
 .metrics,.website-screen,.workforce-detail-panel{display:none!important}
 .network{padding:6px;margin:5px 0 8px;border-radius:11px}
 .network-head{margin:0 0 4px;padding:3px 5px}
 .network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .hq-wall,.signal,.net-core{display:none}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 .net-node{min-height:0;height:103px;padding:3px 3px 5px;border-radius:9px}
 .net-avatar{width:43px;height:49px;margin:0 auto 1px}
 .net-node b{font-size:8px;line-height:1.05;padding:1px;margin:1px auto 2px;white-space:normal}
 .net-node .net-status{font-size:6px;line-height:1}
 .net-node .net-task{font-size:6px!important;line-height:1.05;margin-top:2px!important;min-height:2.1em}
 .net-node:after{height:5px;margin:2px 2px 0}
 .net-node:before{height:2px}
 .cols{grid-template-columns:1fr;gap:6px}
}
@media(max-width:380px){.net-node{height:96px}.net-avatar{width:38px;height:43px}.net-node .net-task{font-size:5.5px!important}}

.sound-toggle{border:1px solid #6485a1;background:#102b46;color:#f7d96c;border-radius:999px;padding:7px 11px;font-weight:800;cursor:pointer;white-space:nowrap}
.sound-toggle[aria-pressed="true"]{background:#254c3d;border-color:#73c69b;color:#c7ffdc}
@media(max-width:700px){
 .top .controls{display:flex;align-items:center;gap:5px;flex-wrap:nowrap}
 .sound-toggle{font-size:9px;padding:6px 8px;min-height:32px}.top #simulationToggle{font-size:9px;padding:6px 8px;min-height:32px;white-space:nowrap}
 .top .btn[href="/admin/classic"]{font-size:9px;padding:6px 7px;white-space:nowrap}
}

@media(max-width:700px){.top #runStatus{display:none}}

/* App-style iPhone navigation: each tab is a screen, not an anchor that scrolls a long page. */
@media(max-width:700px){
 body{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
 .app-tabs{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:6px 5px calc(6px + env(safe-area-inset-bottom))}
 .app-tabs button{appearance:none;position:relative;z-index:1;pointer-events:auto;touch-action:manipulation;border:0;background:transparent;color:#a9c3d9;border-radius:10px;padding:5px 1px 4px;font:800 9px/1.15 system-ui;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
 .app-tabs button span{font-size:18px;line-height:1.15}
 .app-tabs button.active{background:linear-gradient(180deg,#244d70,#102943);color:#ffe17a;box-shadow:inset 0 0 0 1px #e4bd4c66}
 body[data-app-view="home"] .metrics,body[data-app-view="home"] .website-screen,body[data-app-view="home"] .app-more-screen,body[data-app-view="home"] .app-more-screen:not(.workforce-detail-panel),body[data-app-view="home"] .cols{display:none!important}
 body[data-app-view="home"] .network{display:block!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
 body[data-app-view="home"] .net-node{height:88px;min-height:88px;padding:3px 2px}
 body[data-app-view="home"] .net-avatar{width:36px;height:39px}
 body[data-app-view="home"] .net-node b{font-size:7px}
 body[data-app-view="home"] .net-node .net-task{font-size:6px!important}
 body[data-app-view="home"] .hero{padding:6px 9px}
 body[data-app-view="home"] .hero h1{font-size:14px}
 body[data-app-view="home"] .warning{font-size:7px;padding:4px 6px}
 body[data-app-view="home"] .phone-alert{margin:4px 0;min-height:34px}
 body[data-app-view="home"] .phone-overview{margin:4px 0}
 body[data-app-view="team"] .hero,body[data-app-view="team"] .warning,body[data-app-view="team"] .phone-alert,body[data-app-view="team"] .phone-overview,body[data-app-view="team"] .website-screen,body[data-app-view="team"] .metrics,body[data-app-view="team"] #business-controls,body[data-app-view="team"] #social-studio-screen,body[data-app-view="team"] #activity-screen,body[data-app-view="team"] #tasks-screen{display:none!important}
 body[data-app-view="team"] .network{display:block!important}
 body[data-app-view="team"] .workforce-detail-panel{display:block!important}
 body[data-app-view="competitions"] .hero,body[data-app-view="competitions"] .warning,body[data-app-view="competitions"] .phone-alert,body[data-app-view="competitions"] .phone-overview,body[data-app-view="competitions"] .network,body[data-app-view="competitions"] .metrics,body[data-app-view="competitions"] .cols,body[data-app-view="competitions"] #social-studio-screen,body[data-app-view="competitions"] #activity-screen,body[data-app-view="competitions"] #tasks-screen{display:none!important}
 body[data-app-view="competitions"] .website-screen{display:block!important}
 body[data-app-view="performance"] .hero,body[data-app-view="performance"] .warning,body[data-app-view="performance"] .phone-alert,body[data-app-view="performance"] .phone-overview,body[data-app-view="performance"] .network,body[data-app-view="performance"] .metrics,body[data-app-view="performance"] .website-screen,body[data-app-view="performance"] .cols,body[data-app-view="performance"] #social-studio-screen,body[data-app-view="performance"] #activity-screen,body[data-app-view="performance"] #tasks-screen{display:none!important}
 body[data-app-view="performance"] #competition-performance-screen{display:block!important}
 body[data-app-view="alerts"] .hero,body[data-app-view="alerts"] .warning,body[data-app-view="alerts"] .phone-overview,body[data-app-view="alerts"] .network,body[data-app-view="alerts"] .metrics,body[data-app-view="alerts"] .website-screen,body[data-app-view="alerts"] #scenario-controls-panel,body[data-app-view="alerts"] #paw-fund-panel,body[data-app-view="alerts"] #social-studio-screen,body[data-app-view="alerts"] #activity-screen,body[data-app-view="alerts"] #tasks-screen{display:none!important}
 body[data-app-view="alerts"] .cols{display:grid!important}
 body[data-app-view="alerts"] .workforce-detail-panel{display:none!important}
 body[data-app-view="alerts"] #owner-approval-panel{display:block!important}
 body[data-app-view="more"] .hero,body[data-app-view="more"] .warning,body[data-app-view="more"] .phone-alert,body[data-app-view="more"] .phone-overview,body[data-app-view="more"] .network,body[data-app-view="more"] .metrics,body[data-app-view="more"] .website-screen{display:none!important}
 body[data-app-view="more"] .cols{display:grid!important}
 body[data-app-view="more"] .workforce-detail-panel{display:none!important}
 body[data-app-view="more"] #business-controls,body[data-app-view="more"] #paw-fund-panel,body[data-app-view="more"] #social-studio-screen,body[data-app-view="more"] #activity-screen,body[data-app-view="more"] #tasks-screen{display:block!important}
}

/* Reference-led HQ room: individual seated characters, real desks and compact app dashboard. */
.net-node{height:176px;min-height:176px;padding:7px 5px 8px;border-radius:13px;background:linear-gradient(160deg,#1a3857,#081a2e 72%);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22;animation:stationGlow 3.4s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:before,.net-node:after{display:none!important}
.net-avatar{display:block;width:100%;height:116px;margin:0 auto 2px;border:0;border-radius:0;background:transparent;filter:drop-shadow(0 3px 4px #02091699);animation:none}
.net-avatar svg{width:100%;height:100%;overflow:visible;animation:botBob 2.8s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:nth-child(3n) .net-avatar svg{animation-delay:-1.1s}
.net-node b{font-size:10px;padding:4px 2px;margin:1px auto 2px;border-radius:6px;background:linear-gradient(180deg,#193c5d,#081a2e);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);white-space:nowrap}
.net-node .net-status{font-size:7px;color:#7ff0b8;line-height:1.1}
.net-node .net-task{font-size:7px!important;line-height:1.15;min-height:0;margin-top:2px!important;color:#d7e8f7!important}
@keyframes stationGlow{0%,100%{box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22}50%{box-shadow:0 8px 20px color-mix(in srgb,var(--bot-accent) 20%,#020916),inset 0 1px #ffffff33}}
.network{background:radial-gradient(ellipse at 50% 0%,#1d4b70 0,#0a2038 55%,#061426 100%);border-color:#3d77a0}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:10px;background:linear-gradient(180deg,#102d49aa,#061426ee);border-color:#416d91}
@media(max-width:700px){
 body{background:#061426}
 .wrap{padding:5px 7px calc(76px + env(safe-area-inset-bottom));max-width:100%;height:100dvh;overflow-y:auto;overscroll-behavior:contain}
 .top{position:sticky;top:0;z-index:20;padding:7px 9px;margin:0 -7px 5px;background:#081a30f5;backdrop-filter:blur(14px);border-bottom:1px solid #345875}
 .brand{font-size:13px}.brand small{font-size:7px}
 body[data-app-view="home"] .warning{display:none!important}
 body[data-app-view="home"] .hero{padding:8px 10px;margin:4px 0 6px;border-radius:11px;background:linear-gradient(110deg,#18365b,#10233e);border:1px solid #e6c85d}
 body[data-app-view="home"] .hero h1{font-size:14px;margin:0}
 body[data-app-view="home"] .hero .eyebrow{font-size:7px}
 body[data-app-view="home"] .hero .muted,body[data-app-view="home"] .hero .fine{display:none}
 body[data-app-view="home"] .phone-alert{margin:5px 0;padding:7px 9px;min-height:42px;border-radius:10px}
 body[data-app-view="home"] .phone-overview{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 body[data-app-view="home"] .phone-overview article{padding:7px 3px;border-radius:9px;background:linear-gradient(155deg,#173b5b,#0a1e34);border:1px solid #3b7397}
 body[data-app-view="home"] .network{padding:6px;margin:5px 0 8px;border-radius:12px}
 body[data-app-view="home"] .network-head{margin:0 0 5px;padding:3px 4px}
 body[data-app-view="home"] .network-head b{font-size:10px}
 body[data-app-view="home"] .network-head .eyebrow{font-size:7px}
 body[data-app-view="home"] .network-head #networkPulse{font-size:7px}
 body[data-app-view="home"] .hq-wall,body[data-app-view="home"] .signal,body[data-app-view="home"] .net-core{display:none!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 body[data-app-view="home"] .net-node{height:108px;min-height:108px;padding:3px 2px;border-radius:9px}
 body[data-app-view="home"] .net-avatar{height:72px;width:100%;margin:0}
 body[data-app-view="home"] .net-node b{font-size:7px;line-height:1.05;padding:2px 1px}
 body[data-app-view="home"] .net-node .net-status{font-size:6px}
 body[data-app-view="home"] .net-node .net-task{font-size:5.5px!important;line-height:1.05;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
 .app-tabs{position:fixed;left:0;right:0;bottom:0;z-index:9999;pointer-events:auto;touch-action:manipulation;background:#07172bf5;border-top:1px solid #42627d;backdrop-filter:blur(16px)}
}

/* OWNER-APPROVED ROBOT OFFICE: room first, not a grid of dashboard cards */
.network{
 min-height:0!important;padding:15px!important;margin:10px 0 14px!important;
 border:1px solid #4c91b8!important;border-radius:20px!important;overflow:hidden!important;
 background:
  radial-gradient(ellipse at 50% 0%,#70d9ff55 0,transparent 24%),
  radial-gradient(ellipse at 12% 34%,#1b78a955 0,transparent 28%),
  radial-gradient(ellipse at 88% 34%,#6b59a344 0,transparent 27%),
  linear-gradient(180deg,#163d5d 0%,#0b2945 44%,#0a2037 73%,#071526 100%)!important;
 box-shadow:inset 0 0 65px #020b16bb,0 15px 34px #0008!important;
}
.network:before{
 content:"";position:absolute;inset:0;pointer-events:none;opacity:1;
 background:
  radial-gradient(ellipse at 50% -9%,#b9f1ff55 0 2%,transparent 2.5%),
  linear-gradient(180deg,transparent 0 8%,#8cdfff16 8.2% 8.8%,transparent 9%),
  repeating-linear-gradient(90deg,transparent 0 11%,#8edfff12 11.2% 11.5%,transparent 11.7% 22%),
  linear-gradient(180deg,#081a2a00 0 49%,#020b1840 50% 100%);
}
.network:after{
 height:20%!important;opacity:.95;
 background:repeating-linear-gradient(90deg,#193c55 0 2px,transparent 2px 76px),linear-gradient(180deg,#244a63,#071321 72%)!important;
 border-top:2px solid #5aa9c8!important;
 transform:perspective(300px) rotateX(13deg)!important;
}
.network-head{position:relative;z-index:3;padding:10px 13px!important;margin-bottom:9px!important;border:1px solid #69b8d8!important;background:linear-gradient(100deg,#071a2bee,#174b6bee)!important;box-shadow:0 0 25px #25bfff33!important}
.network-head b{font-size:13px!important;color:#effaff!important}
.hq-wall{position:relative;z-index:3;margin:8px 0 12px!important;padding:8px!important;background:linear-gradient(110deg,#061522ed,#174565ed)!important;border:1px solid #61b6dc!important;box-shadow:0 0 26px #20baff35!important}
.hq-wall-item{background:linear-gradient(145deg,#0d2e49,#071a2d)!important;border-color:#3984a9!important}
.hq-wall-item strong{color:#80eaff!important}
.network-stage{
 position:relative;z-index:2;gap:11px!important;padding:12px 10px 25px!important;
 border:1px solid #397fa2!important;border-radius:15px!important;
 background:
  radial-gradient(ellipse at 50% 0%,#5cb6dc22,transparent 52%),
  linear-gradient(180deg,#102f49aa 0%,#0a2036bb 60%,#071523ee 100%)!important;
 box-shadow:inset 0 -30px 38px #020a15bb,0 10px 22px #0005!important;
}
.net-node{
 min-height:145px!important;padding:5px 7px 9px!important;
 border:1px solid color-mix(in srgb,var(--bot-accent) 66%,#8edcff)!important;
 border-radius:15px 15px 9px 9px!important;
 background:linear-gradient(180deg,#1b4565aa 0%,#0a2037cc 100%)!important;
 box-shadow:0 9px 18px #0008,inset 0 1px #ffffff2b!important;
}
.net-node:after{
 height:10px!important;margin:4px 7px 0!important;border:1px solid #79c8e8!important;
 background:linear-gradient(180deg,#6e9bb2,#244967 55%,#0b2034)!important;
 box-shadow:0 4px 0 #061321,0 7px 12px #0008!important;
}
.net-node:before{bottom:2px!important;height:3px!important}
.net-avatar{
 display:flex!important;width:100%!important;height:91px!important;margin:0 auto 1px!important;
 border:0!important;border-radius:0!important;background:transparent!important;
 filter:drop-shadow(0 5px 5px #0008)!important;animation:robotFloat 3s ease-in-out infinite!important;
}
.net-avatar svg{width:100%!important;height:100%!important;overflow:visible}
.net-node b{font-size:10px!important;padding:3px 2px!important;margin:1px auto 2px!important;background:#071b2beF!important;border-color:color-mix(in srgb,var(--bot-accent) 75%,#fff)!important}
.net-node .net-status{font-size:8px!important}
.net-node .net-task{font-size:7px!important;line-height:1.15!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.net-node.working{transform:translateY(-2px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 45%,transparent),0 10px 20px #0008!important}
.net-core{position:relative;z-index:3}
.top{position:sticky;top:0}
@media(max-width:700px){
 .wrap{padding:8px 9px 76px!important}
 .top{min-height:64px!important;padding:8px 10px!important;margin:0 -9px 8px!important;align-items:center!important}
 .top:after{display:none!important}
 .brand{font-size:17px!important;line-height:1.1;padding-right:100px}
 .brand small{font-size:8px!important;letter-spacing:1.2px}
 .top .controls{position:absolute!important;right:9px!important;top:50%!important;transform:translateY(-50%)!important;display:flex!important;gap:0!important;margin:0!important}
 .top .controls .sound-toggle{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:36px!important;padding:7px 9px!important;font-size:10px!important;border-radius:999px!important;background:#173b56!important;border:1px solid #f2d16d!important;color:#ffe58a!important;box-shadow:0 0 14px #f2d16d33!important}
 .top .controls .btn[href="/admin/classic"],.top .controls #runStatus{display:none!important}
 .network{padding:8px!important;margin:7px 0 10px!important;border-radius:15px!important}
 .network-head{padding:7px 8px!important;margin-bottom:6px!important}
 .network-head b{font-size:10px!important}
 .network-head .eyebrow{font-size:7px!important}
 .network-head #networkPulse{font-size:7px!important}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:4px!important;padding:5px!important;margin:5px 0 7px!important}
 .hq-wall-item{padding:5px 3px!important}
 .hq-wall-item span{font-size:6px!important}
 .hq-wall-item strong{font-size:10px!important}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;padding:7px 5px 15px!important}
 .net-node{height:132px!important;min-height:132px!important;padding:4px 3px 7px!important;border-radius:11px!important}
 .net-avatar{height:80px!important;width:100%!important}
 .net-node b{font-size:7px!important;line-height:1.05!important}
 .net-node .net-status{font-size:6px!important}
 .net-node .net-task{font-size:6px!important;line-height:1.05!important}
 .phone-overview{margin:5px 0!important}
}
@media(max-width:380px){
 .net-node{height:124px!important;min-height:124px!important}
 .net-avatar{height:73px!important}
 .net-node .net-task{font-size:5.5px!important}
}
@media(min-width:1000px){
 .network{padding:22px!important}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:18px!important;padding:20px!important}
 .net-node{min-height:190px!important;padding:8px 10px 12px!important}
 .net-avatar{height:125px!important}
 .net-node b{font-size:12px!important}
}

 
/* Tap-to-inspect robot workstations and owner approval pop-ups */
.modal-shade{position:fixed;inset:0;z-index:200;background:#020914dd;backdrop-filter:blur(7px);display:none;align-items:center;justify-content:center;padding:14px}.modal-shade.open{display:flex}.modal-card{width:min(620px,100%);max-height:86dvh;overflow:auto;background:linear-gradient(145deg,#153653,#08182b);border:1px solid #68c8ed;border-radius:18px;padding:17px;box-shadow:0 20px 70px #000b}.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.modal-head h2{font-size:18px;margin:0}.modal-close{border:1px solid #52738e;background:#102a43;color:#fff;border-radius:9px;padding:7px 11px}.modal-section{margin-top:13px;padding:11px;border:1px solid #294f6d;border-radius:11px;background:#081b2e}.modal-section h3{font-size:12px;color:#ffe18a;margin:0 0 7px}.modal-section p,.modal-section li{font-size:11px;color:#c4d8e9}.modal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:13px}.net-node{cursor:pointer}.net-node:focus-visible{outline:3px solid #fff;outline-offset:3px}
.hero-sim-controls{margin-top:13px;padding:12px;border:1px solid #28618c;border-radius:12px;background:rgba(4,15,29,.48)}.hero-sim-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px}.hero-sim-grid label{display:grid;gap:5px;color:#b9cde2;font-size:11px;font-weight:800}.hero-sim-grid select{width:100%;min-width:0;background:#0d2a47;border:1px solid #3476a7;color:#FFF9EC;padding:10px;border-radius:9px;font:inherit;font-size:12px}@media(max-width:520px){.hero-sim-grid{grid-template-columns:1fr 1fr}.hero-sim-grid select{font-size:11px;padding:9px}}</style></head><body data-app-view="home"><main class="wrap">
<header class="top"><div class="brand">🐾 PAWS &amp; PRIZES<small>PRIVATE AI BUSINESS HEADQUARTERS</small></div><div class="controls"><button class="btn sound-toggle" id="soundToggle" type="button" aria-pressed="false">🔇 Sounds</button><button class="btn" id="simulationToggle" type="button" aria-pressed="false">▶ Start</button><a class="btn" href="/admin/classic">← Manual Admin</a><div class="pill" id="runStatus">● DEMO STARTING</div></div></header>
<div class="warning"><b>DEMO MODE — FICTIONAL BUSINESS ONLY.</b> No real money, customers, payments, competitions, draws, emails or social accounts are connected. Play-money figures are not redeemable and are not forecasts.</div>
<section class="hero"><div class="eyebrow">YOUR VIRTUAL BUSINESS · 30-DAY OWNER TRIAL</div><h1>Your demo is ready when you are.</h1><div class="muted" id="clock">Loading the simulation clock…</div><div class="fine" id="trial">Loading trial details…</div><div class="controls"><button class="btn" id="pause">Pause demo</button><button class="btn" id="resume">Start / resume demo</button><button class="btn primary" id="advance">Run a pretend hour</button><button class="btn" id="reset">Reset demo</button></div><div class="hero-sim-controls"><div class="eyebrow">CHANGE THE PRETEND BUSINESS</div><div class="hero-sim-grid"><label>Business conditions<select id="scenario"><option value="balanced">Balanced trading</option><option value="quiet">Quiet sales period</option><option value="surge">Sudden demand surge</option><option value="ad_spike">Advertising cost spike</option></select></label><label>Simulation speed<select id="speed"><option value="1">Normal</option><option value="2">2× faster</option><option value="4">4× faster</option><option value="8">8× faster</option></select></label></div><div class="fine">Changes apply to fictional activity only. Use “Run a pretend hour” to test the team immediately.</div></div></section>
<section class="phone-alert" id="phoneAlert" aria-live="polite"><span class="bell">🔔</span><div class="alert-copy"><strong id="phoneAlertTitle">No new approval requests</strong><small id="phoneAlertDetail">Your team will flag anything needing your attention.</small></div><a href="#owner-approvals">VIEW</a></section>
<section class="phone-overview" aria-label="Business live overview"><article><span>Visitors</span><strong id="phoneVisitors">—</strong></article><article><span>Sales</span><strong id="phoneSales">—</strong></article><article><span>Competitions</span><strong id="phoneCompetitions">—</strong></article><article><span>Profit est.</span><strong id="phoneProfit">—</strong></article></section>
<section class="network" id="hq-floor" aria-label="Animated robot communications network">
<div class="network-head"><div><div class="eyebrow">MISSION CONTROL · HQ FLOOR</div><b>${ROBOTS.length} robot stations · live operations room</b></div><span class="pill" id="networkPulse">● SIGNALS ACTIVE</span></div>
<div class="hq-wall" aria-label="Central mission control display"><div class="hq-wall-item"><span>Website visitors</span><strong id="hqVisits">—</strong></div><div class="hq-wall-item"><span>Simulated sales</span><strong id="hqSales">—</strong></div><div class="hq-wall-item"><span>Competitions</span><strong id="hqComps">—</strong></div><div class="hq-wall-item"><span>Business result</span><strong id="hqResult">—</strong></div></div>
<svg class="signal" viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true"><path d="M0 25 H1000"/><path d="M0 8 C250 8 250 42 500 25 S750 8 1000 42"/></svg>
<div class="network-stage" id="networkNodes"></div>
<div class="net-core"><strong>🐾 BUSINESS DIRECTOR</strong><span>Coordinating departments</span></div>
</section>
<section class="metrics">
<div class="metric"><span>Fictional members</span><strong id="customers">—</strong></div><div class="metric"><span>Mock social followers</span><strong id="followers">—</strong></div><div class="metric"><span>Simulated sales volume</span><strong id="sales">—</strong></div><div class="metric"><span>Simulated operating result</span><strong id="result">—</strong></div>
<div class="metric"><span>Fictional website visits</span><strong id="visits">—</strong></div><div class="metric"><span>Simulated orders</span><strong id="orders">—</strong></div><div class="metric"><span>Prize reserve (demo)</span><strong id="reserve">—</strong></div><div class="metric"><span>Paw Fund allocation (demo)</span><strong id="pawfund">—</strong></div><div class="metric"><span>Payment processing fees (assumption)</span><strong id="fees">—</strong></div><div class="metric"><span>Prizes paid / fulfilled (demo)</span><strong id="prizesPaid">—</strong></div>
</section>
<section class="panel website-screen" id="website-preview" aria-label="Private Paws and Prizes website preview">
<div class="network-head"><div><div class="eyebrow">CENTRAL HQ DISPLAY · ROBOT-TO-WEBSITE SYNC</div><h2 style="margin:4px 0">Paws &amp; Prizes Website Preview</h2><div class="fine" style="margin:0">A private visual mirror of competition work created by the Demo Workforce.</div></div><span class="pill">● DEMO MIRROR</span></div>
<div class="controls" style="margin:10px 0;justify-content:flex-end"><span id="competitionCreationStatus" class="pill">Automatic proposals paused</span><button class="btn" id="toggleCompetitionCreation" type="button">Resume auto proposals</button><button class="btn" id="createExtraCompetition" type="button">Create extra draft</button></div>
<div class="site-preview-shell">
<div class="site-preview-nav"><strong>🐾 PAWS &amp; PRIZES</strong><span>HOME　 COMPETITIONS　 COMMUNITY　 ACCOUNT</span></div>
<div class="site-preview-hero"><div class="eyebrow">A LITTLE MORE JOY FOR PET LOVERS</div><h2>Something exciting for your furry best friend.</h2><p>Explore the competition ideas being prepared by your Paws &amp; Prizes team.</p><span class="site-preview-tag">PRIVATE WEBSITE PREVIEW · NOT PUBLIC</span></div>
<div class="site-preview-content"><div class="between"><div><div class="eyebrow">WHAT'S UP FOR GRABS</div><h3 style="margin:3px 0 10px">Competition preview</h3></div><span class="site-preview-tag">DEMO ONLY</span></div><div id="websitePreviewCompetitions" class="site-preview-grid"><div class="site-preview-empty">Waiting for Competition Operations to prepare its first proposal…</div></div></div>
<div style="margin-top:14px"><h3 style="font-size:14px;color:#203047">🏆 Draws &amp; fictional winners</h3><div id="winnerBoard" class="feed"><div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div></div></div>
</div>
<p class="fine">This screen reads the same fictional competition records as Mission Control and refreshes with the robot workflow. It is private and isolated: it does not add anything to the public competitions page, live customer records or real sales.</p>
</section>

<div class="cols app-more-screen"><section class="panel workforce-detail-panel"><h2>🤖 Your ${ROBOTS.length}-robot workforce</h2><div id="robots"></div></section><section class="panel" id="business-controls"><h2>Business controls &amp; scenarios</h2><p class="fine" id="scenario-controls-panel">Business conditions and simulation speed are now available at the top of your main HQ screen.</p><div id="paw-fund-panel"><h2 id="paw-fund" style="margin-top:20px">Mission Paw Fund · Owner contribution</h2><div class="muted" style="font-size:11px;margin-bottom:8px">Automatic demo allocation: 5% of positive operating surplus. You can add more from available simulated profit whenever you choose.</div><div class="list">Automatic + manual Paw Fund total: <b id="pawtotal">—</b></div><div class="list">Manual contributions from profit: <b id="pawmanual">—</b></div><div class="controls"><label for="pawAmount">Add from available profit (£)</label><input id="pawAmount" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="e.g. 25.00" style="width:125px;background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px;border-radius:9px"><button class="btn primary" id="addPaw">Add to Paw Fund</button></div><p class="fine">This moves fictional profit into the fictional Paw Fund pot. It does not move real money.</p></div><div id="owner-approval-panel"><h2 id="owner-approvals" style="margin-top:20px">Owner approval queue</h2><div id="approvals" class="muted">No pending demo approvals.</div><p class="fine">The robots can research, calculate, draft, monitor and coordinate. High-impact actions remain approval-gated. No real-world action is available here.</p></div></section></div>
<section class="panel app-more-screen" id="competition-performance-screen" style="margin-top:12px"><div class="network-head"><div><div class="eyebrow">LIVE DEMO SALES · SHARED TICKET RECORDS</div><h2 style="margin:4px 0">🏆 Competition, winners &amp; withdrawals</h2><div class="fine">Sales and ticket totals from the same fictional entries used by the demo storefront.</div></div><span class="pill">● LIVE DEMO DATA</span></div><div id="competitionPerformance"><div class="site-preview-empty">Loading competition results…</div></div><h3 style="margin:18px 0 8px">Recent simulated customer orders</h3><div id="demoOrders" class="feed"><div class="site-preview-empty">Waiting for the first pretend sale…</div></div><div class="withdrawal-desk" style="margin-top:18px;padding-top:14px;border-top:1px solid #285274"><div class="between"><div><h3 style="margin:0">💷 Winner withdrawal desk</h3><div class="fine">Fictional winner requests. Requests over £1,000 always require your manual approval before they can be marked paid.</div></div><button class="btn primary" id="createTestWithdrawal">Create £1,250 test request</button></div><div id="withdrawalDesk" class="feed" style="margin-top:10px"><div class="site-preview-empty">No withdrawal requests yet.</div></div><p class="fine">The £1,250 test request is a separate training scenario, not a real customer, competition win or payment. Approved/paid withdrawals are mirrored into Manual Admin finance as demo-only figures, never into your real ledger.</p></div></section>
<section class="panel app-more-screen" id="social-studio-screen" style="margin-top:12px"><h2>📣 Social Media Studio · Competition-to-campaign pipeline</h2><p class="fine">DEMO ONLY · The Competition robot creates a proposal, Marketing passes the facts to Social Media, Compliance checks the content, and you approve the mock campaign. No real account, post or advert is connected.</p><div id="campaignPipeline" class="feed">Waiting for the first competition proposal…</div><div id="socialStudio" class="cols" style="margin-top:10px"></div></section>
<section class="panel app-more-screen" id="activity-screen" style="margin-top:12px"><h2>Live robot activity &amp; hand-offs</h2><div id="feed" class="feed"><div class="event">Connecting to the isolated demo engine…</div></div></section>
<section class="panel app-more-screen" id="tasks-screen" style="margin-top:12px"><h2>Robot task board</h2><div id="tasks"></div></section>
<p class="fine app-more-screen">Figures are generated by deterministic simulation rules and fictional personas. A background scheduler updates the business; if it misses a run, the dashboard shows the last successful update. This is a learning rehearsal, not a revenue forecast or proof of real-world demand.</p>
</main><nav class="mobile-bottom-nav app-tabs" aria-label="Admin app navigation"><button type="button" data-app-view="home" class="active"><span>⌂</span>HQ</button><button type="button" data-app-view="team"><span>🤖</span>Team</button><button type="button" data-app-view="competitions"><span>🏆</span>Comps</button><button type="button" data-app-view="performance"><span>📊</span>Performance</button><button type="button" data-app-view="alerts"><span>🔔</span>Alerts</button><button type="button" data-app-view="more"><span>☰</span>More</button></nav>

<div class="modal-shade" id="robotModal" role="dialog" aria-modal="true" aria-labelledby="robotModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">ROBOT WORKSTATION</div><h2 id="robotModalTitle">Robot activity</h2></div><button class="modal-close" type="button" data-close-modal="robotModal">Close ✕</button></div><div id="robotModalBody"></div></div></div>
<div class="modal-shade" id="approvalModal" role="dialog" aria-modal="true" aria-labelledby="approvalModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">OWNER DECISION REQUIRED · DEMO ONLY</div><h2 id="approvalModalTitle">Approval request</h2></div><button class="modal-close" type="button" data-close-modal="approvalModal">Later ✕</button></div><div id="approvalModalBody"></div><div class="modal-actions" id="approvalModalActions"></div></div></div>
<script>
const $=id=>document.getElementById(id),money=n=>"£"+Number(n||0).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2}),num=n=>Number(n||0).toLocaleString("en-GB");
const roundPrizeDown=value=>{const n=Math.max(0,Number(value)||0),step=n>=10000?1000:n>=1000?500:n>=100?50:5;return Math.floor(n/step)*step;};
const ROBOT_AVATARS={"director":"/assets/robot-avatars/IMG_4724.webp","competition":"/assets/robot-avatars/IMG_4725.webp","finance":"/assets/robot-avatars/IMG_4726.webp","marketing":"/assets/robot-avatars/IMG_4727.webp","social":"/assets/robot-avatars/IMG_4728.webp","support":"/assets/robot-avatars/IMG_4729.webp","website":"/assets/robot-avatars/IMG_4730.webp","security":"/assets/robot-avatars/IMG_4731.webp","growth":"/assets/robot-avatars/IMG_4732.webp","compliance":"/assets/robot-avatars/IMG_4733.webp","pawfund":"/assets/robot-avatars/IMG_4734.webp","retention":"/assets/robot-avatars/IMG_4735.webp","prize_sourcing":"/assets/robot-avatars/IMG_4736.webp","competition_quality":"/assets/robot-avatars/IMG_4737.webp","ticket_engine":"/assets/robot-avatars/IMG_4738.webp","instant_wins":"/assets/robot-avatars/IMG_4739.webp","draw_integrity":"/assets/robot-avatars/IMG_4740.webp","member_onboarding":"/assets/robot-avatars/IMG_4741.webp","pet_profiles":"/assets/robot-avatars/IMG_4742.webp","community":"/assets/robot-avatars/IMG_4743.webp","seo_content":"/assets/robot-avatars/IMG_4744.webp","email_content":"/assets/robot-avatars/IMG_4745.webp","analytics":"/assets/robot-avatars/IMG_4746.webp","partnerships":"/assets/robot-avatars/IMG_4747.webp","prize_fulfilment":"/assets/robot-avatars/IMG_4748.webp","payment_reconciliation":"/assets/robot-avatars/IMG_4749.webp","refunds_disputes":"/assets/robot-avatars/IMG_4750.webp","privacy":"/assets/robot-avatars/IMG_4751.webp","accessibility":"/assets/robot-avatars/IMG_4752.webp","reporting":"/assets/robot-avatars/IMG_4753.webp"};const robotAvatar=id=>ROBOT_AVATARS[id]||"";
async function api(path,body){const r=await fetch(path,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"Demo service unavailable");return d;}

let soundEnabled=false,audioContext=null,lastSeenEventId=null,lastSeenApprovalId=null,currentDemoData=null,activeApprovalId=null,lastProfitValue=null,lastCompletedTaskIds=null;
try{soundEnabled=localStorage.getItem("pp_robot_sounds")==="on";}catch(e){}
function syncSoundButton(){const b=$("soundToggle");if(!b)return;b.textContent=soundEnabled?"🔔 Sound on":"🔇 Sounds off";b.setAttribute("aria-pressed",soundEnabled?"true":"false");}
function tone(freq,start,duration,wave="sine",volume=.045){if(!audioContext)return;const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq,audioContext.currentTime+start);gain.gain.setValueAtTime(.0001,audioContext.currentTime+start);gain.gain.exponentialRampToValueAtTime(volume,audioContext.currentTime+start+.012);gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+start+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(audioContext.currentTime+start);osc.stop(audioContext.currentTime+start+duration+.02);}
function playRobotSound(kind){if(!soundEnabled||!audioContext||audioContext.state!=="running")return;
 if(kind==="tick"){tone(1450,0,.035,"square",.009);}
 else if(kind==="handoff"){tone(1250,0,.055,"sine",.035);tone(1750,.065,.045,"sine",.025);tone(980,.14,.055,"triangle",.018);tone(1280,.205,.065,"triangle",.018);}
 else if(kind==="good"||kind==="complete"){tone(660,0,.10,"sine",.03);tone(830,.10,.12,"sine",.035);tone(1045,.22,.17,"sine",.04);}
 else if(kind==="giggle"){tone(920,0,.075,"triangle",.035);tone(1180,.075,.07,"triangle",.035);tone(980,.15,.08,"triangle",.03);tone(1390,.23,.14,"sine",.035);}
 else if(kind==="milestone"){tone(523,0,.13,"sine",.04);tone(659,.13,.13,"sine",.04);tone(784,.26,.13,"sine",.045);tone(1047,.39,.28,"sine",.05);}
 else if(kind==="attention"){tone(740,0,.12,"sine",.03);tone(740,.17,.12,"sine",.03);tone(988,.34,.16,"triangle",.035);}
}
$("soundToggle").addEventListener("click",async()=>{try{if(!audioContext){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)throw Error("Audio is not supported by this browser.");audioContext=new AudioCtx();}if(soundEnabled){soundEnabled=false;try{localStorage.setItem("pp_robot_sounds","off");}catch(e){}syncSoundButton();return;}await audioContext.resume();soundEnabled=true;try{localStorage.setItem("pp_robot_sounds","on");}catch(e){}syncSoundButton();playRobotSound("good");}catch(e){soundEnabled=false;syncSoundButton();alert("Your browser could not enable sound. Please check your iPhone silent mode and browser settings.");}});
syncSoundButton();
function noticeNewEvents(events){if(!Array.isArray(events)||!events.length)return;const newest=Math.max(...events.map(e=>Number(e.id)||0));if(lastSeenEventId===null){lastSeenEventId=newest;return;}const fresh=events.filter(e=>Number(e.id)>lastSeenEventId);lastSeenEventId=Math.max(lastSeenEventId,newest);if(!fresh.length)return;const types=fresh.map(e=>e.event_type);if(types.includes("approval_requested")||types.includes("approval_created"))playRobotSound("attention");else if(types.includes("demo_winner_drawn"))playRobotSound("giggle");else if(types.includes("owner_approval")||types.includes("robot_review")||types.includes("social_published")||types.includes("ad_campaign_started")||types.includes("demo_prize_fulfilment"))playRobotSound("good");else if(types.includes("robot_handoff"))playRobotSound("handoff");else if(types.includes("business_tick"))playRobotSound("tick");}
function noticeTaskCompletions(tasks){const completed=new Set((tasks||[]).filter(t=>t.status==="completed").map(t=>String(t.id)));if(lastCompletedTaskIds===null){lastCompletedTaskIds=completed;return;}const count=[...completed].filter(id=>!lastCompletedTaskIds.has(id)).length;lastCompletedTaskIds=completed;if(count)playRobotSound(count>2?"giggle":"complete");}
function noticeProfitMilestone(value){const profit=Number(value||0);if(lastProfitValue===null){lastProfitValue=profit;return;}const marks=[10,25,50,100,250,500,1000,2500,5000,10000];const reached=marks.find(mark=>lastProfitValue<mark&&profit>=mark);lastProfitValue=profit;if(reached)playRobotSound("milestone");}
function render(d){currentDemoData=d;const s=d.state;$("competitionCreationStatus").textContent=s.competitionCreationPaused?"● AUTO PROPOSALS PAUSED":"● AUTO PROPOSALS ON";$("toggleCompetitionCreation").textContent=s.competitionCreationPaused?"Resume auto proposals":"Pause auto proposals";noticeTaskCompletions(d.tasks||[]);noticeProfitMilestone(s.operatingResult);const backlog=Math.max(0,Number(s.pendingCatchupHours||0));$("runStatus").textContent=s.status==="running"?(backlog?"● DEMO CATCHING UP":"● DEMO RUNNING"):"● DEMO "+s.status.toUpperCase();const simButton=$("simulationToggle");if(simButton){const running=s.status==="running";simButton.textContent=running?"Ⅱ Pause":(s.ownerStarted?"▶ Resume demo":"▶ Start demo");simButton.setAttribute("aria-pressed",running?"true":"false");simButton.classList.toggle("primary",!running);} $("clock").textContent=s.ownerStarted?"Simulated business day "+s.day+" · Last engine update "+(s.lastTickAt?new Date(s.lastTickAt).toLocaleString():"Waiting for first cycle"):"Demo not started · your data is waiting safely";$("trial").textContent=s.ownerStarted&&s.trialEndsAt?"Trial ends "+new Date(s.trialEndsAt).toLocaleString()+" · "+Math.max(0,Math.ceil((Date.parse(s.trialEndsAt)-Date.now())/86400000))+" days remaining · "+s.speed+"× speed"+(backlog?" · "+backlog+" simulated hours queued for catch-up":""):"The 30-day trial starts only when you press Start demo.";
for(const [id,v] of Object.entries({customers:num(s.customers),followers:num(s.followers),sales:money(s.sales),result:money(s.operatingResult),visits:num(s.visits),orders:num(s.orders),reserve:money(s.prizeReserve),pawfund:money(s.pawFund),fees:money(s.paymentFees),prizesPaid:money(s.prizesPaid),pawtotal:money(s.pawFund),pawmanual:money(s.manualPawFund)}))$(id).textContent=v;
$("phoneVisitors").textContent=num(s.visits);$("phoneSales").textContent=money(s.sales);$("phoneCompetitions").textContent=num((d.competitions||[]).length);$("phoneProfit").textContent=money(s.operatingResult);
const phonePending=(d.approvals||[]).filter(a=>a.status==="pending");
$("phoneAlertTitle").textContent=phonePending.length?(phonePending.length+" approval request"+(phonePending.length===1?"":"s")+" waiting"):"No new approval requests";
$("phoneAlertDetail").textContent=phonePending.length?(phonePending[0].title+" · "+phonePending.length+" need your attention"):"Your team will flag anything needing your attention.";

$("robots").innerHTML=d.robots.map(r=>{const p=r.role||{};const list=(title,items)=>items&&items.length?'<h4>'+title+'</h4><ul>'+items.map(x=>'<li>'+safe(x)+'</li>').join("")+'</ul>':"";return '<div class="robot"><div class="avatar">'+(robotAvatar(r.id)?'<img src="'+robotAvatar(r.id)+'" alt="'+safe(r.name)+'" loading="lazy">' : safe(r.emoji))+'</div><div class="info"><b>'+safe(r.name)+'</b><small>'+safe(r.job)+'</small><small class="net-task">Now: '+safe(r.currentTask||"Waiting for task")+'</small><details class="role-details"><summary>View full duties &amp; boundaries</summary><div>'+safe(p.purpose||"")+list("Core duties",p.duties)+list("Information it uses",p.inputs)+list("What it produces",p.outputs)+'<div class="role-tier"><strong>GREEN · Can do independently</strong>'+(p.green||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>AMBER · Owner approval required</strong>'+(p.amber||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>RED · Never permitted</strong>'+(p.red||[]).map(safe).join(" · ")+'</div>'+list("Must escalate",p.escalate)+list("Works with",p.partners)+list("Working rhythm",p.cadence?[p.cadence]:[])+list("Completion checks",p.checks)+'</div></details></div><span class="status">'+safe(r.status.toUpperCase())+'</span></div>';}).join("");
$("hqVisits").textContent=num(s.visits);$("hqSales").textContent=money(s.sales);$("hqComps").textContent=String((d.competitions||[]).length);$("hqResult").textContent=money(s.operatingResult);
const botPalette=["#f7c96b","#79d7ce","#f59ca8","#91bdf6","#c2a0f5","#f2a66f","#8bd39b","#f2d46c","#83c5e8","#ed9bcf","#a9c7f2","#d3b28b"];$("networkNodes").innerHTML=d.robots.map((r,i)=>'<button type="button" class="net-node robot-'+safe(r.id||i)+' '+safe(r.status)+'" data-bot-id="'+safe(r.id)+'" style="--bot-accent:'+botPalette[i%botPalette.length]+';--bot-delay:'+(i*.12)+'s" aria-label="'+safe(r.name)+' workstation"><span class="net-avatar"><img src="'+(robotAvatar(r.id)||"")+'" alt="'+safe(r.name)+'" loading="lazy"></span><b>'+safe(r.name.replace(" Robot",""))+'</b><small class="net-status">● '+safe(r.status.toUpperCase())+'</small><small class="net-task">'+safe(r.currentTask||"Waiting for next task")+'</small></button>').join("");
for(const id of ["customers","followers","sales","result","visits","orders","reserve","pawfund"]){const el=$(id);el.classList.remove("updated");void el.offsetWidth;el.classList.add("updated");}
$("networkNodes").querySelectorAll("[data-bot-id]").forEach(b=>{b.onclick=()=>openRobot(b.dataset.botId);});noticeNewEvents(d.events);noticeNewApprovals(d.approvals);$("feed").innerHTML=d.events.map(e=>'<div class="event"><b>'+safe(e.actor)+' → '+safe(e.target||"Business")+'</b>'+safe(e.message)+'<div class="fine">'+new Date(e.created_at).toLocaleString()+'</div></div>').join("")||"No activity yet.";
$("tasks").innerHTML=d.tasks.map(t=>'<div class="list"><b>'+safe(t.robot)+'</b> · '+safe(t.title)+' · '+safe(t.status)+'<div class="fine">'+safe(t.details||"")+'</div></div>').join("")||"No tasks yet.";
$("approvals").innerHTML=d.approvals.length?d.approvals.map(a=>'<div class="list"><b>'+safe(a.title)+'</b> · '+safe(a.status)+'<div class="fine">'+safe(a.details)+'</div>'+(a.status==="pending"?(a.category==="competition_proposal"?'<div class="controls"><button class="btn primary" data-review-approval="'+Number(a.id)+'">Review competition proposal</button></div>':'<div class="controls"><button class="btn primary" data-approval-id="'+Number(a.id)+'" data-decision="approved">Approve demo only</button><button class="btn" data-approval-id="'+Number(a.id)+'" data-decision="rejected">Reject</button></div>'):'<div class="fine">Decision recorded · '+safe(a.status)+'</div>')+'</div>').join(""):"No pending demo approvals.";
$("approvals").querySelectorAll("[data-approval-id]").forEach(button=>button.addEventListener("click",()=>control("approval",{id:Number(button.dataset.approvalId),decision:button.dataset.decision})));
$("approvals").querySelectorAll("[data-review-approval]").forEach(button=>button.addEventListener("click",()=>{const a=(currentDemoData?.approvals||[]).find(x=>Number(x.id)===Number(button.dataset.reviewApproval));if(a)showApprovalPopup(a);}));
const previewRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","owner_approved_demo","open_demo","completed_demo"].includes(c.status));
$("websitePreviewCompetitions").innerHTML=previewRows.length?previewRows.map(c=>{const approved=["owner_approved_demo","open_demo","completed_demo"].includes(c.status);const state=approved?"Published demo competition":"Awaiting your approval";const cls=approved?"approved":"";const cf=(d.competitionFinance||[]).find(x=>x.competition_key===c.competition_key);const wins=(cf?.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:2px;padding:4px 5px;border-radius:6px;border:1px solid '+(w.status==="won"?'#aaa':'#c99b27')+';background:'+(w.status==="won"?'#ddd':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:8px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(c.ticket_limit||0).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="site-comp-card"><div class="site-comp-art">'+(c.image_url?'<img src="'+safe(c.image_url)+'" alt="'+safe(c.title)+'" style="width:100%;height:100%;object-fit:cover;border-radius:12px">':'🐾')+'</div><div class="site-comp-body"><strong>'+safe(c.title)+'</strong><p>'+safe(c.prize)+'</p><div class="site-comp-meta"><span class="site-preview-price">£'+Number(c.ticket_price||0).toFixed(2)+' demo entry</span><span class="site-comp-state '+cls+'">'+state+'</span></div><div class="site-preview-foot">Main prize value '+money(c.prize_value)+' · '+num(c.tickets_sold)+' / '+num(c.ticket_limit)+' tickets sold · Fictional</div>'+(wins?'<div style="margin-top:8px"><b style="font-size:9px">INSTANT-WIN TICKETS</b><div>'+wins+'</div></div>':'')+'</div></article>';}).join(""):'<div class="site-preview-empty">No competition proposals are currently waiting in the website preview. Competition Operations will place its next proposal here.</div>';
const financeRows=d.competitionFinance||[];
const liveRows=financeRows.filter(c=>["owner_approved_demo","open_demo","completed_demo"].includes(c.status));
const pendingRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","rejected_financial","rejected"].includes(c.status));
const totals=d.liveFinanceTotals||{competitions:0,ticketsSold:0,revenue:0,fees:0,prizeReserve:0,marketing:0,operating:0,pawFund:0,profit:0};
const liveCards=liveRows.map(c=>{const cap=Number(c.ticket_limit||0),sold=Number(c.tickets_sold||0),pct=cap?Math.min(100,sold/cap*100):0;const wins=(c.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:3px;padding:5px 7px;border-radius:7px;border:1px solid '+(w.status==="won"?'#777':'#c99b27')+';background:'+(w.status==="won"?'#d9d9d9':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:9px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(cap).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="list" style="margin:9px 0;padding:12px;border:1px solid #294f6d;border-radius:12px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Published: '+(c.published_at?new Date(c.published_at).toLocaleString():"Date not recorded")+'</div><div class="between" style="margin:7px 0"><strong style="font-size:20px;color:#8df0c5">'+num(sold)+' sold</strong><span class="muted">'+Math.max(0,cap-sold)+' left / '+cap+'</span></div><div style="height:8px;background:#203a52;border-radius:9px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,#d6a82c,#f6dc78);border-radius:9px"></div></div><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:9px 0"><div class="metric"><span>Ticket revenue</span><strong>'+money(c.revenue)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(c.prize_reserve)+'</strong></div><div class="metric"><span>Est. net result</span><strong>'+money(c.profit_estimate)+'</strong></div></div><div class="fine">Fees '+money(c.fees)+' · Prize payouts '+money(c.prize_paid)+' · Marketing '+money(c.marketing_spend)+' · Allocated operating cost share '+money(c.operating_cost_estimate)+' · Paw Fund estimate '+money(c.paw_fund_estimate)+'</div><div style="margin-top:8px"><b style="font-size:10px">Instant-win ticket register</b><div>'+wins+'</div></div></article>';}).join("");
const pendingCards=pendingRows.map(c=>{let f={};try{f=JSON.parse(c.financial_json||"{}")}catch{}return '<div class="list" style="margin:7px 0;padding:10px;border:1px solid #6d5a34;border-radius:10px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Not published · Excluded from live sales and finance totals</div><div class="fine">Viability: '+safe(f.viability||"Not checked")+' · Ticket cap '+num(c.ticket_limit)+' · Maximum gross '+money(f.maximumGross)+'</div><div class="fine">Instant-win numbers are prepared before approval; this proposal has no live sales.</div></div>';}).join("");
$("competitionPerformance").innerHTML='<h3 style="margin:12px 0 7px">🟡 Published competitions · included in live demo finance</h3><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:8px 0"><div class="metric"><span>Live competitions</span><strong>'+num(totals.competitions)+'</strong></div><div class="metric"><span>Tickets sold</span><strong>'+num(totals.ticketsSold)+'</strong></div><div class="metric"><span>Ticket revenue</span><strong>'+money(totals.revenue)+'</strong></div><div class="metric"><span>Fees</span><strong>'+money(totals.fees)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(totals.prizeReserve)+'</strong></div><div class="metric"><span>Net estimate</span><strong>'+money(totals.profit)+'</strong></div></div>'+(liveCards||'<div class="site-preview-empty">No published demo competitions yet. Unpublished proposals are deliberately excluded from live finance.</div>')+'<h3 style="margin:18px 0 7px">⏳ Unpublished competitions · awaiting owner review</h3>'+(pendingCards||'<div class="site-preview-empty">No unpublished competition proposals waiting for review.</div>')+'<p class="fine">Only approved/published competitions contribute to the live demo totals. Figures are fictional estimates, not real money or verified accounting.</p>';
$("demoOrders").innerHTML=(d.orders||[]).map(o=>'<div class="event"><b>'+safe(o.customer_name)+' · '+money(o.amount)+'</b>'+safe(o.competition_title||"Demo competition")+' · '+num(o.ticket_quantity)+' ticket(s)<div class="fine">'+safe(o.order_key)+' · '+safe(o.status.replaceAll("_"," "))+' · '+new Date(o.created_at).toLocaleString()+'</div></div>').join("")||'<div class="site-preview-empty">No pretend sales yet. The simulation engine will turn fictional visitors into customers and orders.</div>';
$("withdrawalDesk").innerHTML='<div class="event"><b>Withdrawal totals · demo only</b>Requests '+num(d.withdrawalTotals?.requests||0)+' · Manual review '+money(d.withdrawalTotals?.manualReview||0)+' · Approved '+money(d.withdrawalTotals?.approved||0)+' · Paid '+money(d.withdrawalTotals?.paid||0)+'</div>'+((d.withdrawals||[]).length?d.withdrawals.map(w=>'<div class="event"><b>💷 '+safe(w.customer_name)+' · '+money(w.amount)+'</b>'+safe(w.prize_label)+'<div class="fine">'+safe(w.customer_email)+' · '+safe(w.status.replaceAll("_"," "))+' · '+safe(w.source.replaceAll("_"," "))+' · '+new Date(w.requested_at).toLocaleString()+'</div>'+(w.status==="manual_review"||w.status==="auto_queue"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="approved">Approve</button><button class="btn" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="rejected">Reject</button></div>':w.status==="approved"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="paid">Mark as paid (demo)</button></div>':'<div class="fine">Closed · '+safe(w.status)+'</div>')+'</div>').join(""):'<div class="site-preview-empty">No withdrawal requests yet. Use the test request to try the £1,000 manual approval rule.</div>');
$("withdrawalDesk").querySelectorAll("[data-withdrawal-id]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_decision",{id:Number(button.dataset.withdrawalId),decision:button.dataset.withdrawalDecision})));
$("winnerBoard").innerHTML=(d.winners||[]).map(w=>{const hasRequest=(d.withdrawals||[]).some(x=>Number(x.winner_id)===Number(w.id));const cash=/cash/i.test(w.prize||"");return '<div class="event"><b>🏆 '+safe(w.customer_name)+' · ticket #'+num(w.ticket_number)+'</b>'+safe(w.prize)+' · '+safe(w.fulfilment_status.replaceAll("_"," "))+'<div class="fine">'+safe(w.customer_email)+' · Mock draw only — no real notification or prize.</div>'+(cash?(hasRequest?'<div class="fine">A simulated cash withdrawal request has already been recorded.</div>':'<div class="controls"><button class="btn" data-winner-withdrawal="'+Number(w.id)+'">Request cash withdrawal (demo)</button></div>'):"")+'</div>';}).join("")||'<div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div>';
$("winnerBoard").querySelectorAll("[data-winner-withdrawal]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_request",{winner_id:Number(button.dataset.winnerWithdrawal)})));
const latestCompetition=d.competitions?.[0];
const latestCampaign=d.campaigns?.[0];
$("campaignPipeline").innerHTML=latestCompetition?'<div class="event"><b>🏆 Competition Operations</b>'+safe(latestCompetition.title)+' · '+safe(latestCompetition.prize)+' · '+money(latestCompetition.prize_value)+' assumed value · '+safe(latestCompetition.status)+'</div><div class="event"><b>📣 Marketing &amp; Campaigns</b>'+(latestCampaign?safe(latestCampaign.name)+' · '+safe(latestCampaign.status)+' · fictional daily budget '+money(latestCampaign.daily_budget)+' · simulated spend to date '+money(latestCampaign.spent_total):"Waiting for owner approval before preparing promotion.")+'</div><div class="event"><b>📱 Social Media Studio</b>'+(latestCampaign?((d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).length+" platform drafts · "+(d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).map(p=>safe(p.platform)+": "+safe(p.status)).join(" · ")):"Will create Facebook, Instagram, TikTok and YouTube drafts after competition approval.")+'</div>':'The Competition robot will prepare its first proposal during the next simulation cycle.';
$("socialStudio").innerHTML=(d.posts||[]).slice(0,8).map(p=>'<div class="list"><b>'+safe(p.platform)+' · '+safe(p.status)+'</b><div class="fine">'+safe(p.caption)+'</div><div class="fine">'+safe(p.creative_brief)+'</div><div class="fine">Mock reach '+num(p.reach)+' · clicks '+num(p.clicks)+'</div></div>').join("")||'<div class="muted">No social drafts yet. The social robot receives its brief when a competition proposal is approved.</div>';
if(s.scenario)$("scenario").value=s.scenario;$("speed").value=String(s.speed||1);
}
function noticeNewApprovals(approvals){if(!Array.isArray(approvals))return;const pending=approvals.filter(a=>a.status==="pending").sort((a,b)=>Number(a.id)-Number(b.id));const newest=pending.reduce((m,a)=>Math.max(m,Number(a.id)||0),0);if(lastSeenApprovalId===null){lastSeenApprovalId=newest;if(pending.length)showApprovalPopup(pending.find(a=>a.category==="competition_proposal")||pending[0]);return;}if(newest>lastSeenApprovalId){playRobotSound("attention");const fresh=pending.find(a=>Number(a.id)>lastSeenApprovalId);showApprovalPopup((fresh?.category==="competition_proposal"?fresh:null)||pending.find(a=>a.category==="competition_proposal"&&Number(a.id)>lastSeenApprovalId)||fresh||pending.find(a=>a.category==="competition_proposal")||pending[0]);}lastSeenApprovalId=Math.max(lastSeenApprovalId,newest);}

function closeModal(id){$(id).classList.remove("open");}
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.closeModal)));
const phoneAlertView=$("phoneAlert")?.querySelector("a");if(phoneAlertView)phoneAlertView.addEventListener("click",async event=>{
 event.preventDefault();
 phoneAlertView.setAttribute("aria-busy","true");
 try{
  // Always load a fresh server snapshot: the alert can outlive the data it was rendered from.
  const fresh=await api("/api/admin/demo/state");
  render(fresh);
  const pending=(fresh.approvals||[]).filter(a=>a.status==="pending").sort((a,b)=>Number(b.id)-Number(a.id));
  const proposal=pending.find(a=>a.category==="competition_proposal")||pending[0];
  if(proposal){showApprovalPopup(proposal);return;}
  $("approvalModalTitle").textContent="No pending approval found";
  $("approvalModalBody").textContent="The latest server check did not return a pending approval. Refresh the HQ in a moment. If you expected a competition proposal, the demo has not saved one yet.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeNoApproval">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeNoApproval").onclick=()=>closeModal("approvalModal");
 }catch(error){
  $("approvalModalTitle").textContent="Could not load approvals";
  $("approvalModalBody").textContent=error?.message||"The approval list could not be refreshed. Check your connection and try again.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeApprovalError">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeApprovalError").onclick=()=>closeModal("approvalModal");
 }finally{phoneAlertView.removeAttribute("aria-busy");}
});
function openRobot(id){const r=currentDemoData?.robots?.find(x=>x.id===id);if(!r)return;const tasks=(currentDemoData.tasks||[]).filter(t=>t.robot===id);const events=(currentDemoData.events||[]).filter(e=>[e.actor,e.target].some(v=>String(v||"").toLowerCase().includes(String(r.name||"").replace(/ robot$/i,"").toLowerCase())||String(v||"").toLowerCase().includes(String(id).toLowerCase())));const paused=r.status==="paused";$("robotModalTitle").textContent=r.name;$("robotModalBody").innerHTML='<div class="modal-section"><h3>WHAT IT IS DOING NOW</h3><p>'+safe(r.currentTask||"Waiting for its next task")+'</p><p>Status: <b>'+safe(String(r.status).toUpperCase())+'</b></p></div><div class="modal-section"><h3>MANUAL ROBOT CONTROLS</h3><p>Pause this robot without stopping the rest of the simulated business.</p><div class="controls">'+(paused?'<button class="btn primary" data-robot-mode="resume">▶ Resume robot</button>':'<button class="btn" data-robot-mode="pause_1m">Ⅱ Pause for 1 minute</button><button class="btn" data-robot-mode="pause">Ⅱ Pause until I resume</button>')+'</div><p class="fine">These controls affect only this robot in the fictional simulation. No live business actions are enabled.</p></div><div class="modal-section"><h3>TASK HISTORY</h3>'+(tasks.length?tasks.slice(0,12).map(t=>'<p><b>'+safe(t.title)+'</b> · '+safe(t.status)+'<br>'+safe(t.details||"")+'</p>').join(""):'<p>No recorded tasks for this robot yet. Its work appears here as tasks are assigned.</p>')+'</div><div class="modal-section"><h3>RECENT HAND-OVERS & ACTIVITY</h3>'+(events.length?events.slice(0,12).map(e=>'<p><b>'+safe(e.actor)+' → '+safe(e.target)+'</b><br>'+safe(e.message)+'<br><small>'+new Date(e.created_at).toLocaleString()+'</small></p>').join(""):'<p>No direct hand-offs recorded yet.</p>')+'</div>';$("robotModal").classList.add("open");$("robotModalBody").querySelectorAll("[data-robot-mode]").forEach(button=>button.addEventListener("click",async()=>{const mode=button.dataset.robotMode;button.disabled=true;await control("robot_control",{robot_id:id,mode});if(currentDemoData)openRobot(id);}));}
function showApprovalPopup(a){
 if(!a||a.status!=="pending")return;
 activeApprovalId=Number(a.id);
 const key=String(a.approval_key||"");
 if(key.startsWith("competition:")){
  const competitionKey=key.slice("competition:".length).trim();
  const comp=(currentDemoData?.competitions||[]).find(x=>String(x.competition_key||"").trim()===competitionKey);
  if(!comp){$("approvalModalTitle").textContent="Competition proposal needs refreshing";$("approvalModalBody").textContent="This approval is still safely pending, but its competition details were not included in the latest dashboard snapshot. Refresh the proposal details and try again; nothing has been approved or rejected.";$("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="refreshMissingProposal">Refresh proposal</button>';$("approvalModal").classList.add("open");$("refreshMissingProposal").onclick=async()=>{try{const data=await api("/api/admin/demo/state");render(data);const refreshed=(data.approvals||[]).find(x=>Number(x.id)===Number(a.id));if(refreshed)showApprovalPopup(refreshed);}catch(e){alert(e.message)}};return;}
  const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
  const compFinance=(currentDemoData?.competitionFinance||[]).find(x=>x.competition_key===comp.competition_key);
  const instantWins=compFinance?.instant_wins||[];
  const gross=Number(plan.maximumGross||Number(comp.ticket_price||0)*Number(comp.ticket_limit||0)),feeEstimate=gross*.015+Number(comp.ticket_limit||0)/2*.20,marketingEstimate=84,opsEstimate=84,surplusEstimate=gross-Number(comp.prize_value||0)-Number(plan.instantPrizeCost||0)-feeEstimate-marketingEstimate-opsEstimate,pawEstimate=Math.max(0,surplusEstimate)*.05,afterPrize=surplusEstimate-pawEstimate;
  $("approvalModalTitle").textContent="Competition Approval Desk";
  $("approvalModalBody").innerHTML='<div class="modal-section"><h3>YOUR REVIEW · NOT PUBLISHED</h3><p>The bots have prepared the proposal. Check the prize, ticket economics, wording and dates. Add your own photo, save, then approve it yourself. Nothing appears on the demo shop until you approve.</p></div><div class="modal-section"><label>Competition title</label><input id="proposalTitle" value="'+safe(comp.title)+'"><label>Prize / prize package</label><input id="proposalPrize" value="'+safe(comp.prize)+'"><label>Prize value (£)</label><input id="proposalPrizeValue" type="number" min="1" step="1" value="'+Math.floor(Number(comp.prize_value||0))+'"><label>Ticket price (£)</label><input id="proposalTicketPrice" type="number" min="0.01" step="0.01" value="'+Number(comp.ticket_price||0)+'"><label>Maximum tickets</label><input id="proposalTicketLimit" type="number" min="1" step="1" value="'+Number(comp.ticket_limit||0)+'"><label>Description</label><textarea id="proposalDescription" rows="3">'+safe(comp.description||"")+'</textarea><label>Proposed closing date (optional)</label><input id="proposalClosingDate" type="date" value="'+safe(comp.closing_date||"")+'"><label>Competition rules / notes</label><textarea id="proposalRules" rows="3">'+safe(comp.rules||"")+'</textarea><div class="proposal-photo"><label>Your competition photo</label><div class="fine">Create artwork with ChatGPT or upload a photo from your phone. The photo is saved to this fictional proposal and is not published until you approve.</div><label class="fine" for="proposalArtPrompt">Image description</label><textarea id="proposalArtPrompt" rows="2" style="width:100%;margin:6px 0;padding:10px;border-radius:9px" placeholder="Describe the pet, prize and style you want…">Create premium, photorealistic pet prize competition artwork for '+safe(comp.title)+'. No text, logos or watermarks.</textarea><button type="button" class="btn" id="createProposalArt">✦ Create with ChatGPT</button><label class="btn" style="display:inline-block;margin:8px 0">＋ Upload from phone<input id="proposalPhoto" type="file" accept="image/jpeg,image/png,image/webp" style="display:none"></label><div class="fine">Choose a JPG, PNG or WebP image under 8 MB.</div><img id="proposalPhotoPreview" alt="Competition photo preview" style="display:'+(comp.image_url?'block':'none')+';width:100%;max-height:180px;object-fit:cover;border-radius:10px;margin-top:8px" src="'+(comp.image_url||"")+'"><div id="proposalPhotoStatus" class="fine">'+(comp.image_url?'Photo attached':'Photo required before approval')+'</div></div></div><div class="modal-section"><h3>COMP PREVIEW · INSTANT-WIN REGISTER</h3><p>These winning ticket numbers were randomly allocated from this competition&#39;s own ticket pool before publication. You can change the animal emoji on each available prize tile; the ticket number and prize value stay locked.</p><div class="event" style="margin:10px 0;padding:12px"><b>GROWING COMPETITION · SUGGESTED PRIZE BUDGET</b><div class="form-grid"><label>Prize budget (% of maximum ticket turnover)<input id="proposalPrizeBudgetPercent" type="number" min="1" max="80" step="1" value="30"></label><label>Suggested total prize pot (£)<input id="proposalSuggestedPrizePot" type="text" readonly value="£0.00"></label></div><p class="fine">The suggested prize pot grows automatically as you increase ticket quantity or ticket price. This is a planning guide, not a guaranteed profit figure. You remain in control of the final prizes.</p><button type="button" class="btn" id="applySuggestedPrizePot">Apply suggested prize package</button></div><div class="form-grid" style="margin:10px 0"><label>Main prize value (£)<input id="proposalPrizeValueMirror" type="number" min="1" step="1" value="'+Number(comp.prize_value||0)+'" disabled></label><label>Instant-win prize total (£)<input id="proposalInstantTotal" type="text" readonly value="'+money(instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label><label>Total prize commitment (£)<input id="proposalTotalPrize" type="text" readonly value="'+money(Number(comp.prize_value||0)+instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label></div><div id="proposalPrizeEditor" class="list">'+instantWins.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.prize_label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.prize_value||0)+'"></label><div class="fine">Current random ticket #'+String(w.ticket_number).padStart(String(comp.ticket_limit||0).length,"0")+' · icon '+safe(w.emoji||"🐾")+'</div><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("")+'</div><button type="button" class="btn" id="addInstantPrize">＋ Add another prize</button><p class="fine">Change prize descriptions and values, add or remove winners, and the total prize commitment and forecasts will update. Saving changes regenerates the random winning ticket numbers before publication. Gold = available; won tickets turn grey after a simulated win.</p></div><div class="modal-section"><h3>FINANCIAL CHECK · 50% / 70% / 100% SELL-THROUGH</h3><p><b>Viability at 70% (80% target profit margin):</b> '+safe(plan.viability||"Not checked")+'</p><p><b>Maximum ticket turnover:</b> '+money(gross)+'</p><p><b>Main prize cost:</b> '+money(comp.prize_value)+'</p><p><b>Instant-win prize commitment:</b> '+money(plan.instantPrizeCost||0)+'</p><p><b>Break-even estimate:</b> '+num(plan.breakEvenTickets)+' tickets</p>'+(plan.forecasts||[]).map(f=>'<p><b>'+Math.round(Number(f.sellThrough)*100)+'% sold:</b> '+money(f.revenue)+' revenue · '+money(f.profit)+' estimated profit</p>').join("")+'<p class="fine">Planning assumptions include 1.5% + £0.20/order payment fees, £84 marketing, £84 operating costs and 5% of positive surplus to Paw Fund. This is a fictional model, not actual supplier quotes, confirmed VAT treatment, legal approval or guaranteed profit.</p></div>';
  const financeInputs='<div class="modal-section"><h3>EDITABLE BUSINESS COST ASSUMPTIONS</h3><div class="form-grid"><label>Marketing (£)<input id="proposalMarketing" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.marketing??84)+'"></label><label>Operating costs (£)<input id="proposalOperating" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.operating??84)+'"></label><label>Payment fee (%)<input id="proposalFeePercent" type="number" min="0" max="100" step=".01" value="'+Number(plan.assumptions?.paymentFeePercent??1.5)+'"></label><label>Fee per order (£)<input id="proposalOrderFee" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.perOrderFee??.20)+'"></label><label>Average tickets per order<input id="proposalTicketsOrder" type="number" min="1" step="1" value="'+Number(plan.assumptions?.averageTicketsPerOrder??2)+'"></label><label>Paw Fund (%)<input id="proposalPawPercent" type="number" min="0" max="100" step=".1" value="'+Number(plan.assumptions?.pawFundPercent??5)+'"></label></div><div id="proposalLiveForecast" class="fine" style="margin-top:10px"></div></div>';
  $("approvalModalBody").insertAdjacentHTML("beforeend",financeInputs);
  const readProposalPrizes=()=>Array.from($("proposalPrizeEditor")?.querySelectorAll(".proposal-prize-row")||[]).map(row=>({label:row.querySelector("[data-prize-label]")?.value.trim()||"",value:roundPrizeDown(row.querySelector("[data-prize-value]")?.value||0),emoji:"🐾"}));
  const renderProposalPrizeEditor=(items)=>{$("proposalPrizeEditor").innerHTML=items.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.value||0)+'"></label><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("");};
  const suggestedPrizePot=()=>roundPrizeDown(Math.max(0,Number($("proposalTicketLimit").value)||0)*Math.max(0,Number($("proposalTicketPrice").value)||0)*Math.min(80,Math.max(1,Number($("proposalPrizeBudgetPercent").value)||30))/100);
  const updateProposalPrizeTotals=()=>{const rows=readProposalPrizes(),extra=rows.reduce((n,w)=>n+(Number.isFinite(w.value)?roundPrizeDown(w.value):0),0),main=roundPrizeDown($("proposalPrizeValue").value);$("proposalInstantTotal").value=money(extra);$("proposalTotalPrize").value=money(main+extra);$("proposalSuggestedPrizePot").value=money(suggestedPrizePot());};
  $("applySuggestedPrizePot").onclick=()=>{const pot=suggestedPrizePot(),main=roundPrizeDown(pot*.6),instant=Math.max(0,pot-main),q=Math.max(1,Math.floor(Number($("proposalTicketLimit").value)||1)),count=Math.max(1,Math.min(100,Math.ceil(q/500),instant||1)),each=roundPrizeDown(instant/count);$("proposalPrizeValue").value=main.toFixed(2);$("proposalPrizeValueMirror").value=main.toFixed(2);const rows=Array.from({length:count},(_,i)=>({label:"Instant-win cash prize "+(i+1),value:each,emoji:"🐾"}));renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("addInstantPrize").onclick=()=>{const rows=readProposalPrizes();rows.push({label:"New instant-win prize",value:10});renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("proposalPrizeEditor").addEventListener("click",event=>{const button=event.target.closest("[data-remove-prize]");if(!button)return;const rows=readProposalPrizes();rows.splice(Number(button.dataset.removePrize),1);renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();});
  $("proposalPrizeEditor").addEventListener("input",()=>{updateProposalPrizeTotals();updateProposalForecast();});
  const updateProposalForecast=()=>{
    const q=Math.max(0,Math.floor(Number($("proposalTicketLimit").value)||0)),p=Math.max(0,Number($("proposalTicketPrice").value)||0),main=roundPrizeDown($("proposalPrizeValue").value),extra=readProposalPrizes().reduce((n,w)=>n+roundPrizeDown(w.value),0);
    const marketing=Number($("proposalMarketing").value)||0,operating=Number($("proposalOperating").value)||0,fee=Number($("proposalFeePercent").value)||0,orderFee=Number($("proposalOrderFee").value)||0,avg=Math.max(1,Number($("proposalTicketsOrder").value)||1),pawRate=Number($("proposalPawPercent").value)||0;
    const prize=main+extra,gross=q*p;let html='<b>Live recalculation · maximum turnover '+money(gross)+'</b>';
    for(const ratio of [.5,.7,1]){const tickets=Math.floor(q*ratio),revenue=tickets*p,fees=revenue*fee/100+Math.max(1,Math.ceil(tickets/avg))*orderFee,before=revenue-prize-fees-marketing-operating,paw=Math.max(0,before)*pawRate/100,profit=before-paw;html+='<p>'+Math.round(ratio*100)+'% sold ('+tickets.toLocaleString('en-GB')+'): '+money(revenue)+' revenue · '+money(profit)+' estimated profit · '+money(paw)+' Paw Fund</p>';}
    $("proposalLiveForecast").innerHTML=html;
  };
  ["proposalPrizeValue","proposalTicketPrice","proposalTicketLimit","proposalPrizeBudgetPercent","proposalMarketing","proposalOperating","proposalFeePercent","proposalOrderFee","proposalTicketsOrder","proposalPawPercent"].forEach(id=>$(id).addEventListener("input",updateProposalForecast));
  $("proposalPrizeValue").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketPrice").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketLimit").addEventListener("input",updateProposalPrizeTotals);
  $("proposalPrizeBudgetPercent").addEventListener("input",updateProposalPrizeTotals);
  updateProposalPrizeTotals();
  updateProposalForecast();
  $("approvalModalActions").innerHTML='<button class="btn" type="button" id="saveProposal">Save edits &amp; photo</button><button class="btn primary" type="button" id="approveProposal" disabled>Approve and publish to demo shop</button><button class="btn" type="button" id="rejectProposal">Reject proposal</button>';
  let imageData=comp.image_url||"";
  let photoSaved=!!comp.image_url;
  $("createProposalArt").onclick=async()=>{const prompt=$("proposalArtPrompt").value.trim();try{window.open("https://chatgpt.com/","_blank");await navigator.clipboard.writeText(prompt);$("proposalPhotoStatus").textContent="Prompt copied. In ChatGPT, create the image, save it to your phone, then return here and tap Upload from phone.";}catch(e){$("proposalPhotoStatus").textContent="ChatGPT opened. Copy the image description above, create the image, save it to your phone, then upload it here.";}};
  const fileInput=$("proposalPhoto");
  fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){$("proposalPhotoStatus").textContent="Choose a JPG, PNG or WebP photo under 8 MB.";fileInput.value="";return;}try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});const img=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=reject;x.src=data});const canvas=document.createElement("canvas");const scale=Math.min(1,1200/img.width,900/img.height);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);imageData=canvas.toDataURL("image/jpeg",.78);$("proposalPhotoPreview").src=imageData;$("proposalPhotoPreview").style.display="block";photoSaved=false;$("proposalPhotoStatus").textContent="Photo ready — tap Save edits & photo."; $("approveProposal").disabled=true;}catch(e){$("proposalPhotoStatus").textContent="Could not read that photo. Please try another."}};
  $("approvalModalBody").querySelectorAll("[data-save-win-emoji]").forEach(button=>button.onclick=async()=>{const ticket=Number(button.dataset.saveWinEmoji),field=$("approvalModalBody").querySelector('[data-win-emoji="'+ticket+'"]');try{await api("/api/admin/demo/control",{action:"instant_win_emoji",value:{competition_key:comp.competition_key,ticket_number:ticket,emoji:field.value}});await refresh();alert("Animal icon saved. The winning ticket number and prize value have not changed.");}catch(e){alert(e.message)}});
  $("saveProposal").onclick=async()=>{try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await refresh();photoSaved=!!imageData;$("proposalPhotoStatus").textContent="Photo saved. Still waiting for your explicit approval.";$("approveProposal").disabled=!photoSaved;}catch(e){alert(e.message)}};
  $("approveProposal").disabled=!photoSaved;
  $("approveProposal").onclick=async()=>{if(!imageData||!photoSaved){alert("Add your competition photo and tap Save edits & photo before approving.");return;}try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await api("/api/admin/demo/control",{action:"approval",value:{id:activeApprovalId,decision:"approved"}});activeApprovalId=null;closeModal("approvalModal");await refresh();}catch(e){alert(e.message)}};
  $("rejectProposal").onclick=()=>decidePopupApproval("rejected");
  $("approvalModal").classList.add("open");return;
 }
 $("approvalModalTitle").textContent=a.title;
 $("approvalModalBody").innerHTML='<div class="modal-section"><h3>WHY THE ROBOTS NEED YOU</h3><p>'+safe(a.details)+'</p></div>';
 $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="popupApprove">Approve demo only</button><button class="btn" type="button" id="popupReject">Reject</button>';
 $("popupApprove").onclick=()=>decidePopupApproval("approved");$("popupReject").onclick=()=>decidePopupApproval("rejected");$("approvalModal").classList.add("open");
}
async function decidePopupApproval(decision){if(!activeApprovalId)return;const id=activeApprovalId;activeApprovalId=null;closeModal("approvalModal");await control("approval",{id,decision});}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refresh(){try{render(await api("/api/admin/demo/state"));}catch(e){$("runStatus").textContent="● CONNECTION ISSUE";$("feed").textContent=e.message;}}
$("simulationToggle").addEventListener("click",async()=>{const running=currentDemoData?.state?.status==="running";const button=$("simulationToggle");button.disabled=true;try{await control(running?"pause":"resume");}finally{button.disabled=false;}});
async function control(action,value){const button=action==="paw_contribution"?$("addPaw"):null;if(button)button.disabled=true;const requestId=["paw_contribution","withdrawal_request"].includes(action)?(action==="paw_contribution"?"paw-":"withdrawal-")+Date.now()+"-"+Math.random().toString(36).slice(2):undefined;try{await api("/api/admin/demo/control",{action,value,requestId});await refresh();}catch(e){alert(e.message);}finally{if(button)button.disabled=false;}}
$("createTestWithdrawal").onclick=()=>{if(!confirm("Create a fictional £1,250 winner withdrawal request? This is a training scenario only."))return;control("withdrawal_request",{test:true});};
$("toggleCompetitionCreation").onclick=()=>control("competition_creation",!currentDemoData?.state?.competitionCreationPaused);$("createExtraCompetition").onclick=()=>control("create_extra_competition");
$("addPaw").onclick=()=>{const amount=Number($("pawAmount").value);if(!Number.isFinite(amount)||amount<=0){alert("Enter an amount greater than £0.");return;}control("paw_contribution",amount).then(()=>{$("pawAmount").value="";});};
$("pause").onclick=()=>control("pause");$("resume").onclick=()=>control("resume");$("advance").onclick=()=>control("advance");$("scenario").onchange=async e=>{await control("scenario",e.target.value);await control("advance");};$("speed").onchange=async e=>{await control("speed",Number(e.target.value));await control("advance");};$("reset").onclick=async()=>{if(!confirm("Reset the entire fictional demo business and its history? This cannot be undone."))return;const button=$("reset");button.disabled=true;button.textContent="Resetting…";$("runStatus").textContent="● RESETTING DEMO";try{const result=await api("/api/admin/demo/control",{action:"reset"});render(result);$("runStatus").textContent="● RESET COMPLETE";button.textContent="Reset complete";alert("Demo reset successfully. Visitors, sales, members, competitions and demo finance are back to zero. Press Start demo and your first pre-made competition will be prepared for your approval.");}catch(error){$("runStatus").textContent="● RESET FAILED";button.textContent="Try reset again";alert("The demo was NOT reset. "+(error?.message||"Please check your admin session and try again."));}finally{button.disabled=false;}};
document.addEventListener("click",event=>{const button=event.target.closest(".app-tabs button[data-app-view]");if(!button)return;event.preventDefault();event.stopPropagation();const view=button.dataset.appView;if(!["home","team","competitions","performance","alerts","more"].includes(view))return;document.body.dataset.appView=view;document.querySelectorAll(".app-tabs button[data-app-view]").forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-current",active?"page":"false");});const wrap=document.querySelector(".wrap");if(wrap)wrap.scrollTo({top:0,behavior:"auto"});});refresh();
</script></body></html>`;
}

  const revenue=Math.max(0,Number(competitionRevenue)||0);
  const totalRevenue=Math.max(0,Number(totalBusinessRevenue)||0);
  const totalOperating=Math.max(0,Number(totalBusinessOperatingCost)||0);
  if(totalRevenue<=0||revenue<=0||totalOperating<=0)return 0;
  return Number((totalOperating*revenue/totalRevenue).toFixed(2));
}
const ROBOT_AVATARS={"director":'/assets/robot-avatars/IMG_4724.webp',"competition":'/assets/robot-avatars/IMG_4725.webp',"finance":'/assets/robot-avatars/IMG_4726.webp',"marketing":'/assets/robot-avatars/IMG_4727.webp',"social":'/assets/robot-avatars/IMG_4728.webp',"support":'/assets/robot-avatars/IMG_4729.webp',"website":'/assets/robot-avatars/IMG_4730.webp',"security":'/assets/robot-avatars/IMG_4731.webp',"growth":'/assets/robot-avatars/IMG_4732.webp',"compliance":'/assets/robot-avatars/IMG_4733.webp',"pawfund":'/assets/robot-avatars/IMG_4734.webp',"retention":'/assets/robot-avatars/IMG_4735.webp',"prize_sourcing":'/assets/robot-avatars/IMG_4736.webp',"competition_quality":'/assets/robot-avatars/IMG_4737.webp',"ticket_engine":'/assets/robot-avatars/IMG_4738.webp',"instant_wins":'/assets/robot-avatars/IMG_4739.webp',"draw_integrity":'/assets/robot-avatars/IMG_4740.webp',"member_onboarding":'/assets/robot-avatars/IMG_4741.webp',"pet_profiles":'/assets/robot-avatars/IMG_4742.webp',"community":'/assets/robot-avatars/IMG_4743.webp',"seo_content":'/assets/robot-avatars/IMG_4744.webp',"email_content":'/assets/robot-avatars/IMG_4745.webp',"analytics":'/assets/robot-avatars/IMG_4746.webp',"partnerships":'/assets/robot-avatars/IMG_4747.webp',"prize_fulfilment":'/assets/robot-avatars/IMG_4748.webp',"payment_reconciliation":'/assets/robot-avatars/IMG_4749.webp',"refunds_disputes":'/assets/robot-avatars/IMG_4750.webp',"privacy":'/assets/robot-avatars/IMG_4751.webp',"accessibility":'/assets/robot-avatars/IMG_4752.webp',"reporting":'/assets/robot-avatars/IMG_4753.webp'};
const robotAvatar=id=>ROBOT_AVATARS[id]||'';
const nowIso = () => new Date().toISOString();
const money = n => Math.round(Number(n)||0);
const roundPrizeDown = value => { const n=Math.max(0,Number(value)||0); const step=n>=10000?1000:n>=1000?500:n>=100?50:5; return Math.floor(n/step)*step; };
// Share demo schema setup across requests handled by the same Worker isolate.
// The previous implementation reissued every CREATE/ALTER/INDEX statement whenever
// getState() ran, including every simulator tick and Robot HQ refresh.
const demoSchemaPromises = new WeakMap();

function schema(db) {
  const ready = demoSchemaPromises.get(db);
  if (ready) return ready;
  const pending = initializeDemoSchema(db).catch(error => {
    demoSchemaPromises.delete(db);
    throw error;
  });
  demoSchemaPromises.set(db, pending);
  return pending;
}

async function initializeDemoSchema(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_state (id INTEGER PRIMARY KEY CHECK(id=1), state_json TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT NOT NULL UNIQUE, event_type TEXT NOT NULL, actor TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, task_key TEXT NOT NULL UNIQUE, robot TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal', details TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS pp_demo_approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, approval_key TEXT NOT NULL UNIQUE, category TEXT NOT NULL, title TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, decided_at TEXT)`).run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_competitions (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, prize TEXT NOT NULL, prize_value REAL NOT NULL, ticket_price REAL NOT NULL, ticket_limit INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '', closing_date TEXT NOT NULL DEFAULT '', rules TEXT NOT NULL DEFAULT '')").run();
  for(const [col,def] of [["published_at","TEXT"],["financial_json","TEXT NOT NULL DEFAULT '{}'"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_instant_wins (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, prize_label TEXT NOT NULL, prize_value REAL NOT NULL DEFAULT 0, emoji TEXT NOT NULL DEFAULT '🐾', status TEXT NOT NULL DEFAULT 'available', winner_name TEXT, winner_email TEXT, won_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', won_sim_hours REAL NOT NULL DEFAULT 0, UNIQUE(competition_key,ticket_number))").run();
  for(const [col,def] of [["fulfilment_status","TEXT NOT NULL DEFAULT 'winner_selected'"],["won_sim_hours","REAL NOT NULL DEFAULT 0"]]){try{await db.prepare("ALTER TABLE pp_demo_instant_wins ADD COLUMN "+col+" "+def).run();}catch{}}
  for(const [col,def] of [["description","TEXT NOT NULL DEFAULT ''"],["image_url","TEXT NOT NULL DEFAULT ''"],["closing_date","TEXT NOT NULL DEFAULT ''"],["rules","TEXT NOT NULL DEFAULT ''"]]){try{await db.prepare("ALTER TABLE pp_demo_competitions ADD COLUMN "+col+" "+def).run();}catch{}}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_customers (customer_key TEXT PRIMARY KEY, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, order_count INTEGER NOT NULL DEFAULT 0, ticket_count INTEGER NOT NULL DEFAULT 0, total_spend REAL NOT NULL DEFAULT 0)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_orders (order_key TEXT PRIMARY KEY, customer_key TEXT NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, competition_key TEXT NOT NULL, ticket_quantity INTEGER NOT NULL, amount REAL NOT NULL, status TEXT NOT NULL DEFAULT 'paid_demo', created_at TEXT NOT NULL)").run();
  try { await db.prepare("ALTER TABLE pp_demo_entries ADD COLUMN order_key TEXT NOT NULL DEFAULT ''").run(); } catch {}
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS pp_demo_ticket_unique ON pp_demo_entries(competition_key,ticket_number)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_entries_order_idx ON pp_demo_entries(order_key)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_winners (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_key TEXT NOT NULL UNIQUE, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize TEXT NOT NULL, status TEXT NOT NULL, drawn_at TEXT NOT NULL, notified_at TEXT, fulfilment_status TEXT NOT NULL DEFAULT 'winner_selected', drawn_sim_hours REAL NOT NULL DEFAULT 0)").run();
  try { await db.prepare("ALTER TABLE pp_demo_winners ADD COLUMN drawn_sim_hours REAL NOT NULL DEFAULT 0").run(); } catch {}
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_key TEXT NOT NULL UNIQUE, competition_key TEXT NOT NULL, name TEXT NOT NULL, daily_budget REAL NOT NULL, status TEXT NOT NULL, spend_day INTEGER NOT NULL DEFAULT 0, spent_today REAL NOT NULL DEFAULT 0, spent_total REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, post_key TEXT NOT NULL UNIQUE, campaign_key TEXT NOT NULL, platform TEXT NOT NULL, caption TEXT NOT NULL, creative_brief TEXT NOT NULL, status TEXT NOT NULL, reach INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_robot_controls (robot_id TEXT PRIMARY KEY, is_paused INTEGER NOT NULL DEFAULT 0, paused_until TEXT, note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS pp_demo_withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, request_key TEXT NOT NULL UNIQUE, winner_id INTEGER, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, prize_label TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>0), status TEXT NOT NULL CHECK(status IN ('auto_queue','manual_review','approved','paid','rejected')), source TEXT NOT NULL DEFAULT 'winner', requested_at TEXT NOT NULL, reviewed_at TEXT, paid_at TEXT, admin_notes TEXT NOT NULL DEFAULT '')").run();
  // Create indexes only after every table exists; this also supports clean first-time installs.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_comp_idx ON pp_demo_instant_wins(competition_key,status,prize_value DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_competitions_status_id_idx ON pp_demo_competitions(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_status_id_idx ON pp_demo_campaigns(status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_campaigns_competition_idx ON pp_demo_campaigns(competition_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_posts_campaign_status_id_idx ON pp_demo_posts(campaign_key,status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_competition_idx ON pp_demo_orders(competition_key)").run();
  // The simulator's recent-orders panel sorts by creation time; this lets D1 stop after the newest 30.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_orders_created_idx ON pp_demo_orders(created_at DESC,order_key)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_robot_status_idx ON pp_demo_tasks(robot,status)").run();
  // The hourly workflow filters outstanding tasks and undelivered prizes by status.
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_tasks_status_robot_idx ON pp_demo_tasks(status,robot)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_winners_fulfilment_idx ON pp_demo_winners(fulfilment_status,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_instant_wins_fulfilment_idx ON pp_demo_instant_wins(status,fulfilment_status,id)").run();
}
async function event(db,key,type,actor,target,message,payload={}) {
  await db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) VALUES(?,?,?,?,?,?,?)")
    .bind(key,type,actor,target,message,JSON.stringify(payload),nowIso()).run();
}

const COMPETITION_IDEAS=[
  {title:"The Cosy Companion Bundle",prize:"Luxury pet hamper",value:250,ticketPrice:1.99,ticketLimit:500},
  {title:"Paws & Play Garden Pack",prize:"Pet-friendly garden play bundle",value:400,ticketPrice:2.49,ticketLimit:600},
  {title:"The Pampered Paws Treat",prize:"Pet grooming and care package",value:300,ticketPrice:1.99,ticketLimit:500},
  {title:"Adventure Buddy Bundle",prize:"Outdoor pet adventure bundle",value:350,ticketPrice:2.49,ticketLimit:600},
  {title:"The Big Paws Cash Prize",prize:"£500 cash prize",value:500,ticketPrice:2.99,ticketLimit:1000}
];
async function createCompetitionDraft(db,state,cycleKey,options={}){
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const competitionKey=options.competitionKey||"demo-competition-cycle-"+cycle;
  const existing=options.existingCompetitionKeys
    ? (options.existingCompetitionKeys.has(competitionKey) ? {id:true} : null)
    : await db.prepare("SELECT id FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(existing)return null;
  const ideaIndex=Number.isInteger(options.ideaIndex)?options.ideaIndex%COMPETITION_IDEAS.length:(state.day-1)%COMPETITION_IDEAS.length;
  const idea=COMPETITION_IDEAS[ideaIndex];
  const createdAt=nowIso();
  const ticketPrice=Number(idea.ticketPrice),ticketLimit=Number(idea.ticketLimit),grossPotential=Number((ticketPrice*ticketLimit).toFixed(2));
  const prizeSets=[
    [...Array.from({length:10},()=>({label:"Pet Treat Voucher",value:5,emoji:"🐶"})),...Array.from({length:5},()=>({label:"Pet Shop Voucher",value:10,emoji:"🐱"}))],
    [...Array.from({length:5},()=>({label:"Treat Bundle",value:5,emoji:"🐰"})),...Array.from({length:5},()=>({label:"Grooming Voucher",value:10,emoji:"🐩"})),...Array.from({length:2},()=>({label:"Pet Store Bundle",value:25,emoji:"🐾"}))],
    Array.from({length:15},(_,i)=>({label:i<5?"Grooming Treat":i<10?"Pet Toy Treat":"Healthy Snack Pack",value:5,emoji:["🐹","🐶","🐱"][i%3]})),
    [...Array.from({length:5},()=>({label:"Adventure Pet Voucher",value:10,emoji:"🐕"})),...Array.from({length:2},()=>({label:"Adventure Accessories Pack",value:25,emoji:"🦮"}))],
    [...Array.from({length:10},()=>({label:"Paws Cash Bonus",value:5,emoji:"🐾"})),...Array.from({length:5},()=>({label:"Big Paws Cash Bonus",value:10,emoji:"🐶"}))]
  ];
  const instantPrizes=prizeSets[ideaIndex];
  const instantPrizeCost=instantPrizes.reduce((sum,p)=>sum+p.value,0);
  const totalPrizeCost=Number((Number(idea.value)+instantPrizeCost).toFixed(2));
  const expected=[];
  for(const sellThrough of [0.5,0.7,1]){
    const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
    const estimatedOrders=Math.max(1,Math.ceil(tickets/2));
    const fees=Number((revenue*.015+estimatedOrders*.20).toFixed(2));
    const marketing=84,operating=84;
    const beforePaw=Number((revenue-totalPrizeCost-fees-marketing-operating).toFixed(2));
    const paw=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    const profit=Number((beforePaw-paw).toFixed(2));
    expected.push({sellThrough,tickets,revenue,fees,marketing,operating,totalPrizeCost,pawFund:paw,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0});
  }
  const target=expected[1],targetProfitMarginPercent=80;
  const viability=target.profit<=0?"RED":target.margin>=targetProfitMarginPercent?"GREEN":"AMBER";
  const financial={maximumGross:grossPotential,mainPrizeCost:Number(idea.value),instantPrizeCost,totalPrizeCost,targetProfitMarginPercent,assumptions:{paymentFeePercent:1.5,perOrderFee:0.20,averageTicketsPerOrder:2,marketing:84,operating:84,pawFundPercent:5},forecasts:expected,breakEvenTickets:Math.min(ticketLimit,Math.ceil((totalPrizeCost+84+84)/(ticketPrice*(1-.015)-.10))),viability,checkedAt:createdAt};
  const status=viability==="RED"?"rejected_financial":"awaiting_owner_review";
  await db.prepare("INSERT OR IGNORE INTO pp_demo_competitions(competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json) VALUES(?,?,?,?,?,?,?,?,?)").bind(competitionKey,idea.title,idea.prize,idea.value,ticketPrice,ticketLimit,status,createdAt,JSON.stringify(financial)).run();
  const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
  for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
  const statements=instantPrizes.map((prize,i)=>db.prepare("INSERT OR IGNORE INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(competitionKey,pool[i],prize.label,prize.value,prize.emoji));
  if(statements.length)await db.batch(statements);
  const financialPlan="COMPETITION FINANCIAL CHECK · "+viability+" at the 70% planning case against the 80% target profit margin. Main prize £"+Number(idea.value).toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Maximum gross turnover £"+grossPotential.toFixed(2)+". Forecasts: 50% sold £"+expected[0].revenue.toFixed(2)+" revenue / £"+expected[0].profit.toFixed(2)+" estimated profit; 70% sold £"+expected[1].revenue.toFixed(2)+" revenue / £"+expected[1].profit.toFixed(2)+" estimated profit; sell-out £"+expected[2].revenue.toFixed(2)+" revenue / £"+expected[2].profit.toFixed(2)+" estimated profit. Estimated break-even: "+financial.breakEvenTickets+" tickets. Assumptions: 1.5% plus £0.20 per order, 7-day marketing £84, operating cost £84, Paw Fund 5% of positive surplus. These are fictional planning assumptions, not actual quotes, guaranteed results, VAT advice or legal approval.";
  if(viability==="RED"){
    await event(db,cycleKey+":competition-rejected-finance","competition_rejected_finance","Finance & Reconciliation","Competition Operations","A fictional competition failed the 70% sell-through viability check and was automatically rejected before owner approval.",{competitionKey,financial,demoOnly:true});
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-red","finance","Reject financially unviable competition","completed","urgent",financialPlan,createdAt,createdAt).run();
    return competitionKey;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition:"+competitionKey,"competition_proposal","Approve demo competition: "+idea.title,financialPlan+" Instant-win numbers are generated and stored before approval. Proposal remains unpublished until you approve it. DEMO ONLY.","pending",createdAt).run();
  await event(db,cycleKey+":competition-created","approval_requested","Competition Operations","Owner","A financially checked fictional competition proposal is ready for your review. It will not publish until you approve it.",{competitionKey,viability,financial,demoOnly:true,approvalRequired:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(cycleKey+":competition-proposal","competition","Prepare and financially check competition proposal","working",viability==="AMBER"?"high":"normal",idea.title+" · Main prize £"+idea.value+" · Instant wins £"+instantPrizeCost+" · Ticket £"+ticketPrice.toFixed(2)+" · Cap "+ticketLimit+" · Viability "+viability+". Routed to owner approval; no public competition is created.",createdAt,createdAt).run();
  return competitionKey;
}
async function createSocialPack(db,competitionKey,createdAt){
  const competition=await db.prepare("SELECT * FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
  if(!competition)throw new Error("The demo competition could not be found.");
  const campaignKey="demo-campaign-"+competitionKey;
  const existing=await db.prepare("SELECT id,status FROM pp_demo_campaigns WHERE campaign_key=?").bind(campaignKey).first();
  if(existing && existing.status!=="compliance_blocked")return;
  if(existing){
    await db.prepare("UPDATE pp_demo_campaigns SET status=? WHERE campaign_key=?").bind("awaiting_content_approval",campaignKey).run();
    await db.prepare("UPDATE pp_demo_tasks SET status=?,details=?,updated_at=? WHERE task_key=?").bind("completed","Previous false-positive compliance block cleared after correcting demo-label matching. Content is being rechecked; owner approval is still required.",createdAt, "compliance-block:"+campaignKey).run();
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_campaigns(campaign_key,competition_key,name,daily_budget,status,created_at) VALUES(?,?,?,?,?,?)").bind(campaignKey,competitionKey,"Launch awareness · "+competition.title,12,"awaiting_content_approval",createdAt).run();
  const posts=[
    ["Facebook","🐾 Meet our latest fictional prize idea: "+competition.title+"! The demo prize is "+competition.prize+". Explore the mock competition in our private practice shop. DEMO ONLY — no real entries or prizes.","Friendly community update with the prize details and a clear demo-only label."],
    ["Instagram","A little something for your furry best friend 🐾 "+competition.title+" features a fictional "+competition.prize+". Tap through our private demo shop to see how the competition journey could look. DEMO ONLY.","Square feed creative: pet-focused hero image, prize title, concise caption and visible demo label."],
    ["TikTok","POV: your pet spots the "+competition.title+" 🐶🐱 A fictional "+competition.prize+" is being tested in our private demo shop. No real competition is live. #PawsAndPrizes #PetCommunity #DemoOnly","Short vertical video storyboard showing prize reveal, pet reactions and an on-screen DEMO ONLY notice."],
    ["YouTube","DEMO ONLY · Paws & Prizes Preview: "+competition.title+" | A look at the fictional "+competition.prize+". This is a private simulation only; no real entries or prizes are available.","Short-form video title, description and thumbnail brief. Keep the fictional status explicit."]
  ];
  const flagged=posts.filter(([,caption])=>!/demo[\s_-]*only/i.test(caption)||/guaranteed win|guaranteed prize|risk[- ]free|100% chance|buy now or lose/i.test(caption));
  await event(db,"social-compliance:"+campaignKey,"robot_review","Safety & Compliance","Social Media Studio","First-pass demo content check: "+(flagged.length?flagged.map(p=>p[0]).join(", ")+" need revision.":"all four posts contain a clear demo label and no configured high-risk promotional claims."),{campaignKey,flagged:flagged.map(p=>p[0]),demoOnly:true});
  if(flagged.length){
    await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-block:"+campaignKey,"compliance","Revise flagged social content","blocked","high","Posts requiring revision: "+flagged.map(p=>p[0]).join(", ")+". No owner approval or mock publishing is available until revised.",createdAt,createdAt).run();
    await db.prepare("UPDATE pp_demo_campaigns SET status='compliance_blocked' WHERE campaign_key=?").bind(campaignKey).run();
    return;
  }
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("marketing-task:"+campaignKey,"marketing","Prepare campaign brief and demo ad budget","completed","normal","Campaign facts checked against the approved fictional competition. Daily demo budget: £12; no real spend is possible.",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("compliance-task:"+campaignKey,"compliance","Complete first-pass social content review","completed","high","Four posts checked for clear demo labelling and configured high-risk claims. This is an automated demo check, not legal or platform approval.",createdAt,createdAt).run();
  for(const [platform,caption,brief] of posts) await db.prepare("INSERT OR IGNORE INTO pp_demo_posts(post_key,campaign_key,platform,caption,creative_brief,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind(campaignKey+":"+platform.toLowerCase(),campaignKey,platform,caption,brief,"awaiting_owner_approval",createdAt,createdAt).run();
  await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("social:"+campaignKey,"social_content_pack","Review social campaign: "+competition.title,"Marketing handed the approved demo competition facts to Social Media Studio. Four platform-specific posts are drafted and waiting for your approval. The proposed £12/day budget is fictional; nothing will be published or spent.","pending",createdAt).run();
  await db.prepare("UPDATE pp_demo_campaigns SET status='awaiting_content_approval' WHERE campaign_key=?").bind(campaignKey).run();
  await event(db,"social-pack:"+campaignKey,"approval_requested","Social Media Studio","Owner","Four platform-specific social drafts are ready for your approval. Nothing has been published or spent.",{campaignKey,competitionKey,platforms:posts.map(p=>p[0]),demoOnly:true,approvalRequired:true});
  await event(db,"social-drafts:"+campaignKey,"robot_handoff","Social Media Studio","Safety & Compliance","Four platform-specific draft posts have passed the first-pass demo claims and labelling check and are ready for owner review.",{campaignKey,demoOnly:true});
  await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("social-task:"+campaignKey,"social","Create four platform-specific competition posts","working","high","Facebook, Instagram, TikTok and YouTube drafts created. Awaiting owner approval; mock feed only.",createdAt,createdAt).run();
}
async function ensureNextCompetitionDraft(db,state,manual=false){
  if(!manual && state.competitionCreationPaused) return null;
  // Keep the proposal-to-publication journey strictly one competition at a
  // time. Existing published competitions may continue selling while the
  // next proposal is prepared, reviewed and given its final artwork approval.
  // Manual "extra draft" requests obey the same queue rule as robot automation.
  const inFlight=await db.prepare(
    "SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1"
  ).first();
  if(inFlight) {
    // Recover a partially-created proposal. Competition rows and instant-win
    // tickets are written before the approval row; if D1 interrupted that
    // sequence, the existing in-flight competition must not block its own
    // approval forever.
    const proposal=await db.prepare("SELECT competition_key,title,financial_json,status FROM pp_demo_competitions WHERE id=?").bind(inFlight.id).first();
    if(proposal) {
      const approvalKey="competition:"+proposal.competition_key;
      const existingApproval=await db.prepare("SELECT id FROM pp_demo_approvals WHERE approval_key=?").bind(approvalKey).first();
      if(!existingApproval) {
        let financial={};
        try { financial=JSON.parse(proposal.financial_json||"{}"); } catch {}
        const details="RECOVERED COMPETITION PROPOSAL · "+String(financial.viability||"Not checked")+
          " at the 70% planning case against the 80% target profit margin. Main prize "+
          Number(financial.mainPrizeCost||0).toFixed(2)+"; instant-win prizes "+
          Number(financial.instantPrizeCost||0).toFixed(2)+"; total prize commitment "+
          Number(financial.totalPrizeCost||0).toFixed(2)+". Maximum gross turnover "+
          Number(financial.maximumGross||0).toFixed(2)+". The competition and its pre-allocated instant-win tickets already exist. "+
          "This recovery creates the missing owner approval request only; it does not publish or approve the competition. DEMO ONLY.";
        await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)")
          .bind(approvalKey,"competition_proposal","Approve demo competition: "+proposal.title,details,"pending",nowIso()).run();
        await event(db,"approval-recovered:"+proposal.competition_key,"approval_requested","Demo recovery","Owner",
          "Recovered the missing owner approval request for an existing unpublished competition. No publication or approval was performed.",
          {competitionKey:proposal.competition_key,demoOnly:true,recovered:true});
      }
    }
    return null;
  }
  const pendingApproval=await db.prepare(
    "SELECT id FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork') LIMIT 1"
  ).first();
  if(pendingApproval) return null;
  const counts=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_competitions").first();
  const sequence=Number(counts?.total||0)+1;
  // The cycle key makes snapshot refreshes idempotent and prevents duplicates.
  const cycle=Math.floor(Number(state.simulatedHours||0)/6);
  const key=manual?"demo-competition-manual-"+Date.now():"demo-competition-cycle-"+cycle;
  const created=await createCompetitionDraft(db,state,key,{
    competitionKey:key,
    ideaIndex:(sequence-1)%COMPETITION_IDEAS.length
  });
  return created?key:null;
}
async function getState(db, initialRow=null) {
  await schema(db);
  let row=initialRow||await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  if(!row) {
    const s={...SEED};
    await db.prepare("INSERT OR IGNORE INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?)").bind(JSON.stringify(s),nowIso()).run();
    row=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    await event(db,"seed:welcome","system","Business Director","All departments","Demo business initialised. All data is fictional and isolated.",{demo:true});
    for(const [id,emoji,name,desc] of ROBOTS) {
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?)")
        .bind("welcome:"+id,id,"Complete initial department check","queued",desc,nowIso(),nowIso()).run();
    }
  }
  try {
    const saved=JSON.parse(row.state_json);
    if(typeof saved.competitionCreationPaused!=="boolean") saved.competitionCreationPaused=true;
    if(typeof saved.ownerStarted!=="boolean") {
      // Legacy demos may have been initialised merely by opening HQ. Preserve every
      // record and counter, but pause them until the owner explicitly starts the trial.
      saved.ownerStarted=false;saved.status="paused";saved.startedAt=null;saved.lastTickAt=null;saved.trialEndsAt=null;
      await saveState(db,saved);
    }
    // Existing simulation data is never auto-cleared by a migration. Only the explicit owner reset action may reset it.
    return saved;
  } catch { return {...SEED,status:"paused"}; }
}
async function saveState(db,s) {
  await db.prepare("INSERT INTO pp_demo_state(id,state_json,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json,updated_at=excluded.updated_at")
    .bind(JSON.stringify(s),nowIso()).run();
}
function roll(key) {
  let h=2166136261; for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)/4294967295;
}
export function scheduledTickPlan(lastTickAt,pendingCatchupHours,now,remainingHours=Number.POSITIVE_INFINITY) {
  const scheduleSlot=new Date(now).toISOString().slice(0,13);
  const lastScheduleSlot=lastTickAt?new Date(lastTickAt).toISOString().slice(0,13):"";
  if(scheduleSlot===lastScheduleSlot) return {scheduleSlot,duplicate:true,hours:0,pendingCatchupHours:Math.max(0,Number(pendingCatchupHours||0))};
  const lastTickMs=Date.parse(lastTickAt||"");
  const elapsedHours=Number.isFinite(lastTickMs)?Math.max(1,Math.floor((now-lastTickMs)/3600000)):1;
  const availableHours=elapsedHours+Math.max(0,Number(pendingCatchupHours||0));
  const remaining=Math.max(0,Number(remainingHours)||0);
  const hours=Math.min(6,availableHours,remaining);
  const pending=hours>=remaining?0:Math.max(0,availableHours-hours);
  return {scheduleSlot,duplicate:false,hours,pendingCatchupHours:pending};
}

export async function demoTick(db, source="scheduled", initialState=null) {
  let s=initialState||await getState(db);
  const now=Date.now();
  const trialExpired=!!s.trialEndsAt && now>=Date.parse(s.trialEndsAt);
  if(!s.ownerStarted || s.status!=="running" || trialExpired) {
    if(s.ownerStarted && trialExpired){s.status="expired";await saveState(db,s);}
    return s;
  }
  // A one-minute owner pause expires automatically. Clear its control and re-queue
  // the robot's paused tasks; indefinite pauses have paused_until=NULL and remain.
  const expiredRobotPauses=await db.prepare(
    "SELECT robot_id,paused_until FROM pp_demo_robot_controls WHERE is_paused=1 AND paused_until IS NOT NULL AND paused_until<=?"
  ).bind(nowIso()).all();
  for(const control of expiredRobotPauses.results||[]) {
    await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=? AND is_paused=1 AND paused_until=?")
      .bind(control.robot_id,control.paused_until).run();
    await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Timed owner pause expired; robot re-queued.',updated_at=? WHERE robot=? AND status='paused'")
      .bind(nowIso(),control.robot_id).run();
    await event(db,"robot-control-expired:"+control.robot_id+":"+control.paused_until,"robot_pause_expired","System",control.robot_id,"The one-minute owner pause expired and the robot was returned to the queue.",{robotId:control.robot_id,pausedUntil:control.paused_until,demoOnly:true});
  }
  const remainingHours=Number.POSITIVE_INFINITY;
  const plan=scheduledTickPlan(s.lastTickAt,s.pendingCatchupHours,now,remainingHours);
  const scheduleSlot=plan.scheduleSlot;
  if(source==="scheduled" && plan.duplicate) return s;
  let hours=Number(s.speed||1);
  if(source==="scheduled") {
    hours=plan.hours;
    s.pendingCatchupHours=plan.pendingCatchupHours;
  }
  hours=Math.min(hours,remainingHours);
  const key=source==="scheduled"?"tick:"+scheduleSlot:"manual:"+now;
  const scenario=s.scenario||"balanced";
  const r=roll((source==="manual"?key:scheduleSlot)+scenario);
  const visitorRate=scenario==="quiet"?.55:scenario==="surge"?8:1;
  // Scheduled ticks normally advance one simulated business hour; delayed ticks catch up in bounded batches. The simulation remains capped at 720 hours. Traffic rates below are per simulated hour.
  // Traffic targets represent a busy online competition business, not a hard ceiling.
  // Campaign clicks are added on top of the organic/direct visitor baseline below.
  const visitsPerHour=scenario==="quiet"?300:scenario==="surge"?3000:1200;
  const expectedVisits=visitsPerHour*hours;
  let visits=Math.floor(expectedVisits)+(roll(key+":traffic-fraction")<expectedVisits%1?1:0);
  let socialClicks=0,socialSpend=0;
  const campaignHours=Math.min(24,hours);
  // One LEFT JOIN loads active campaigns and their eligible posts together.
  // LEFT JOIN preserves campaigns with no approved posts, so budget/status updates still run.
  const campaignRows=await db.prepare("SELECT c.*,p.id AS post_id,p.post_key,p.platform,p.status AS post_status,p.reach AS post_reach,p.clicks AS post_clicks FROM pp_demo_campaigns c LEFT JOIN pp_demo_posts p ON p.campaign_key=c.campaign_key AND p.status IN ('approved_demo','published_demo') WHERE c.status IN ('scheduled_demo','active') ORDER BY c.id,p.id").all();
  const activeCampaigns=[],postsByCampaign=new Map(),campaignsSeen=new Set();
  for(const row of campaignRows.results||[]){
    if(!campaignsSeen.has(row.id)){
      campaignsSeen.add(row.id);
      activeCampaigns.push(row);
    }
    if(row.post_id!==null && row.post_id!==undefined){
      if(!postsByCampaign.has(row.campaign_key))postsByCampaign.set(row.campaign_key,[]);
      postsByCampaign.get(row.campaign_key).push({id:row.post_id,post_key:row.post_key,platform:row.platform,status:row.post_status,reach:row.post_reach,clicks:row.post_clicks});
    }
  }
  for(const campaign of activeCampaigns){
    const campaignPosts=postsByCampaign.get(campaign.campaign_key)||[];
    const spendDay=Number(campaign.spend_day||0)===s.day?Number(campaign.spent_today||0):0;
    const spend=Math.min(Math.max(0,Number(campaign.daily_budget||0)-spendDay),Number(campaign.daily_budget||0)*campaignHours/24);
    socialSpend+=spend;
    for(const post of campaignPosts){
      const postRoll=roll(key+":"+post.post_key);
      const reach=Math.max(1,Math.round((22+postRoll*68)*campaignHours));
      const clicks=Math.max(0,Math.round(reach*(.012+postRoll*.035)));
      socialClicks+=clicks;
      await db.prepare("UPDATE pp_demo_posts SET status='published_demo',reach=reach+?,clicks=clicks+?,updated_at=? WHERE id=?").bind(reach,clicks,nowIso(),post.id).run();
    }
    await db.prepare("UPDATE pp_demo_campaigns SET status='active',spend_day=?,spent_today=?,spent_total=spent_total+? WHERE id=?").bind(s.day,spendDay+spend,spend,campaign.id).run();
    if(campaign.status==="scheduled_demo"){
      await event(db,"social-published:"+campaign.campaign_key,"social_published","Social Media Studio","Mock Social Feed","Approved posts are now appearing in the fictional social feed across the selected demo platforms. No real platform was contacted.",{campaignKey:campaign.campaign_key,platforms:campaignPosts.map(p=>p.platform),demoOnly:true});
      await event(db,"ads-started:"+campaign.campaign_key,"ad_campaign_started","Marketing & Campaigns","Demo Advertising Simulator","The fictional campaign has started within its £"+Number(campaign.daily_budget||0).toFixed(2)+" daily demo budget. No real ad spend occurred.",{campaignKey:campaign.campaign_key,dailyBudget:campaign.daily_budget,demoOnly:true});
    }
  }
  visits+=socialClicks;
  // Fictional audience growth follows simulated reach; it is not connected to real social accounts.
  const followerExpected=visits*(.012+r*.018)*(scenario==="quiet"?.7:scenario==="surge"?1.5:1)+Number(s.followerRemainder||0);
  const newFollowers=Math.floor(followerExpected);
  s.followerRemainder=Number((followerExpected-newFollowers).toFixed(6));
  const openComps=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo') ORDER BY id").all();
  // Higher but variable demo conversion; no pretend sales without an approved demo competition.
  const conversionRate=scenario==="quiet"?.025:scenario==="surge"?.06:.05;
  let orders=0,ticketCount=0;
  const fakeNames=["Sophie Bennett","Oliver Hayes","Amelia Clarke","Noah Wilson","Isla Thompson","Jack Morgan","Mia Robinson","George Walker","Lily Cooper","Charlie Edwards","Freya Hall","Oscar Wright","Poppy Green","Harry Scott","Evie Turner","Theo Baker"];
  const buyerBaskets=[];
  if((openComps.results||[]).length){
    for(let v=0;v<visits;v++) if(roll(key+":buyer:"+v)<conversionRate){
      // Baskets vary from single tickets to larger 10, 20 and occasional 25-ticket purchases.
      const basketRoll=roll(key+":basket:"+v);
      const quantity=basketRoll<.38?1:basketRoll<.66?2:basketRoll<.83?3:basketRoll<.93?5:basketRoll<.98?10:basketRoll<.995?20:25;
      const person=fakeNames[Math.floor(roll(key+":customer:"+v)*fakeNames.length)];
      buyerBaskets.push({visitor:v,name:person,email:"member"+String(Math.floor(roll(key+":email:"+v)*899999)+100000)+"@example.test",quantity});
      orders++;ticketCount+=quantity;
    }
  }
  const ads=Number((socialSpend+(scenario==="ad_spike"?hours*2:0)).toFixed(2));
  const ops=Number((hours*(.45+Math.floor(r*6)/100)).toFixed(2));
  s.simulatedHours=Number(s.simulatedHours||0)+hours;
  s.day=Math.max(1,Math.floor(s.simulatedHours/24)+1);
  s.lastTickAt=new Date(now).toISOString();
  // Load instant-win inventory and occupied ticket numbers together for all open
  // competitions. Both result sets remain complete and are separated by row kind.
  const inventoryRows=buyerBaskets.length&&(openComps.results||[]).length
    ? await db.prepare(`
        SELECT 'instant' AS kind,w.id,w.competition_key,w.ticket_number,w.prize_label,w.prize_value,w.status,
          SUM(w.prize_value) OVER (PARTITION BY w.competition_key) AS total_prize_value
        FROM pp_demo_instant_wins w INNER JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        UNION ALL
        SELECT 'entry' AS kind,NULL AS id,e.competition_key,e.ticket_number,NULL AS prize_label,NULL AS prize_value,
          NULL AS status,NULL AS total_prize_value
        FROM pp_demo_entries e INNER JOIN pp_demo_competitions c ON c.competition_key=e.competition_key
        WHERE c.status IN ('owner_approved_demo','open_demo')
        ORDER BY 3,4
      `).all()
    : {results:[]};
  const instantWinsByTicket=new Map(),instantPrizeTotalsByCompetition=new Map(),occupiedTicketsByCompetition=new Map();
  for(const row of inventoryRows.results||[]){
    if(row.kind==="instant"){
      instantPrizeTotalsByCompetition.set(row.competition_key,Number(row.total_prize_value||0));
      if(row.status==="available")instantWinsByTicket.set(row.competition_key+":"+row.ticket_number,row);
    } else {
      if(!occupiedTicketsByCompetition.has(row.competition_key))occupiedTicketsByCompetition.set(row.competition_key,[]);
      occupiedTicketsByCompetition.get(row.competition_key).push(row);
    }
  }
  let actualTickets=0,cycleTicketRevenue=0,cyclePrizeAccrual=0,actualOrders=0;
  const activeCompetitions=openComps.results||[];
  for(let compIndex=0;compIndex<activeCompetitions.length;compIndex++){
    const comp=activeCompetitions[compIndex];
    const occupiedTickets=occupiedTicketsByCompetition.get(comp.competition_key)||[];
    const sold=occupiedTickets.length,cap=Math.max(0,Number(comp.ticket_limit)-sold);
    if(!cap)continue;
    const used=new Set(occupiedTickets.map(x=>Number(x.ticket_number)));
    const available=[];
    for(let n=1;n<=Number(comp.ticket_limit);n++)if(!used.has(n))available.push(n);
    // Shuffle available ticket numbers so every fictional order receives random, unique allocations.
    for(let i=available.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[available[i],available[j]]=[available[j],available[i]];}
    let cursor=0;
    const compStartTickets=actualTickets,compStartOrders=actualOrders;
    const totalPrizeCommitment=Number(comp.prize_value||0)+Number(instantPrizeTotalsByCompetition.get(comp.competition_key)||0);
    // Spread each cycle's fictional customer baskets across every approved
    // competition instead of exhausting the first competition before the next.
    const competitionBaskets=buyerBaskets.filter((_,index)=>index%activeCompetitions.length===compIndex);
    for(const basket of competitionBaskets){
      if(cursor>=available.length)break;
      const quantity=Math.min(basket.quantity,available.length-cursor);
      if(quantity<1)continue;
      const orderKey="demo-order-"+key.replace(/[^a-z0-9]/gi,"")+"-"+basket.visitor+"-"+comp.competition_key;
      const customerKey="demo-customer-"+basket.email.split("@")[0];
      const amount=Number((quantity*Number(comp.ticket_price||0)).toFixed(2));
      await db.prepare("INSERT OR IGNORE INTO pp_demo_customers(customer_key,customer_name,customer_email,created_at) VALUES(?,?,?,?)").bind(customerKey,basket.name,basket.email,nowIso()).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_orders(order_key,customer_key,customer_name,customer_email,competition_key,ticket_quantity,amount,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(orderKey,customerKey,basket.name,basket.email,comp.competition_key,quantity,amount,"paid_demo",nowIso()).run();
      for(let j=0;j<quantity;j++){
        const ticket=available[cursor++];
        await db.prepare("INSERT OR IGNORE INTO pp_demo_entries(entry_key,competition_key,ticket_number,customer_name,customer_email,created_at,order_key) VALUES(?,?,?,?,?,?,?)").bind(comp.competition_key+":"+ticket,comp.competition_key,ticket,basket.name,basket.email,nowIso(),orderKey).run();
        const instantWinKey=comp.competition_key+":"+ticket;
        const instantWin=instantWinsByTicket.get(instantWinKey);
        if(instantWin){
          instantWinsByTicket.delete(instantWinKey);
          await db.prepare("UPDATE pp_demo_instant_wins SET status='won',winner_name=?,winner_email=?,won_at=?,fulfilment_status='winner_selected',won_sim_hours=? WHERE id=? AND status='available'").bind(basket.name,basket.email,nowIso(),Number(s.simulatedHours||0),instantWin.id).run();
          await event(db,"instant-win:"+comp.competition_key+":"+ticket,"instant_win_won","Competition Operations","Customer Support","A fictional customer won "+instantWin.prize_label+" on ticket #"+ticket+" in "+comp.title+".",{competitionKey:comp.competition_key,ticketNumber:ticket,customerName:basket.name,prize:instantWin.prize_label,prizeValue:Number(instantWin.prize_value),demoOnly:true});
        }
      }
      await db.prepare("UPDATE pp_demo_customers SET order_count=order_count+1,ticket_count=ticket_count+?,total_spend=total_spend+? WHERE customer_key=?").bind(quantity,amount,customerKey).run();
      actualOrders++;actualTickets+=quantity;cycleTicketRevenue+=amount;
      cyclePrizeAccrual+=quantity*(totalPrizeCommitment/Math.max(1,Number(comp.ticket_limit||1)));
    }
    const soldNow=sold+(actualTickets-compStartTickets);
    if(soldNow>=Number(comp.ticket_limit)){
      const eligible=await db.prepare("SELECT e.ticket_number,e.customer_name,e.customer_email FROM pp_demo_entries e WHERE e.competition_key=? AND NOT EXISTS (SELECT 1 FROM pp_demo_instant_wins w WHERE w.competition_key=e.competition_key AND w.ticket_number=e.ticket_number) ORDER BY e.id").bind(comp.competition_key).all();
      const pool=eligible.results||[];
      const picked=pool[Math.floor(roll(key+comp.competition_key+":winner")*pool.length)];
      if(picked){
        await db.prepare("INSERT OR IGNORE INTO pp_demo_winners(competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,fulfilment_status,drawn_sim_hours) VALUES(?,?,?,?,?,?,?,?,?)").bind(comp.competition_key,picked.ticket_number,picked.customer_name,picked.customer_email,comp.prize,"winner_selected",nowIso(),"winner_selected",Number(s.simulatedHours||0)).run();
        await db.prepare("UPDATE pp_demo_competitions SET status='completed_demo' WHERE competition_key=?").bind(comp.competition_key).run();
        await event(db,"winner-drawn:"+comp.competition_key,"demo_winner_drawn","Competition Operations","Customer Support & Prize Fulfilment","A fictional winner was selected for "+comp.title+": "+picked.customer_name+" (ticket #"+picked.ticket_number+"), prize "+comp.prize+" (£"+Number(comp.prize_value||0).toFixed(2)+").",{competitionKey:comp.competition_key,ticketNumber:picked.ticket_number,customerName:picked.customer_name,prize:comp.prize,prizeValue:Number(comp.prize_value||0),demoOnly:true});
      }
    }
  }
  orders=actualOrders;
  ticketCount=actualTickets;
  // Reconcile revenue and prize liability only from the tickets actually allocated this cycle.
  const sales=Number(cycleTicketRevenue.toFixed(2));
  const prizes=Number(cyclePrizeAccrual.toFixed(2));
  if(actualTickets===0) orders=0;
  const registrations=orders;
  const fees=Number((sales*.015+orders*.20).toFixed(2));
  s.visits+=visits;s.customers+=registrations;s.followers+=newFollowers;s.orders+=orders;s.ticketEntries+=actualTickets;
  s.sales=Number((Number(s.sales||0)+sales).toFixed(2));s.paymentFees=Number((Number(s.paymentFees||0)+fees).toFixed(2));s.adSpend=Number((Number(s.adSpend||0)+ads).toFixed(2));s.prizeReserve=Number((Number(s.prizeReserve||0)+prizes).toFixed(2));s.operatingCosts=Number((Number(s.operatingCosts||0)+ops).toFixed(2));
  const periodSurplus=sales-fees-ads-ops-prizes;
  const paw=Math.max(0,periodSurplus)*.05;
  s.pawFund=Math.round((Number(s.pawFund||0)+paw)*100)/100;
  s.operatingResult=Math.round((Number(s.operatingResult||0)+periodSurplus-paw)*100)/100;
  await saveState(db,s);
  await event(db,key,"business_tick","Simulation Engine","All departments",`Trading update: ${visits} fictional visits, ${registrations} customers, ${newFollowers} mock followers, ${orders} orders and ${actualTickets} allocated tickets. Ticket revenue £${sales.toFixed(2)}; payment fees £${fees.toFixed(2)}; prize reserve added £${prizes.toFixed(2)}; demo advertising £${ads.toFixed(2)}; operating costs £${ops.toFixed(2)}. Scenario: ${scenario}.`,{visits,socialClicks,socialSpend,registrations,newFollowers,orders,tickets:actualTickets,sales,fees,ads,prizes,ops,paw,source});
  // Reconcile both main and instant prize fulfilment from one combined read.
  const pendingPrizeRows=await db.prepare(`
    SELECT 'winner' AS kind,w.id,w.competition_key,w.ticket_number,w.customer_name,w.prize,
      w.drawn_sim_hours,w.fulfilment_status,c.prize_value AS prize_value,NULL AS won_sim_hours,
      NULL AS winner_name,NULL AS prize_label
    FROM pp_demo_winners w LEFT JOIN pp_demo_competitions c ON c.competition_key=w.competition_key
    WHERE w.fulfilment_status!='mock_delivered'
    UNION ALL
    SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,
      NULL AS drawn_sim_hours,fulfilment_status,prize_value,won_sim_hours,winner_name,prize_label
    FROM pp_demo_instant_wins WHERE status='won' AND fulfilment_status!='mock_delivered'
  `).all();
  const pendingWinners=(pendingPrizeRows.results||[]).filter(row=>row.kind==="winner");
  const pendingInstantWins=(pendingPrizeRows.results||[]).filter(row=>row.kind==="instant");
  let prizePaymentsChanged=false;
  for(const winner of pendingWinners){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(winner.drawn_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==winner.fulfilment_status){
      let paidAmount=0;
      await db.prepare("UPDATE pp_demo_winners SET status='winner_notified_demo',notified_at=COALESCE(notified_at,?),fulfilment_status=? WHERE id=?").bind(nowIso(),next,winner.id).run();
      if(next==="mock_delivered"){
        paidAmount=Number(winner.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paidAmount).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paidAmount).toFixed(2));
        prizePaymentsChanged=true;
      }
      await event(db,"winner-fulfilment:"+winner.competition_key+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock winner workflow update for "+winner.customer_name+": "+next.replace("mock_","")+" for "+winner.prize+(paidAmount?". £"+paidAmount.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:winner.competition_key,customerName:winner.customer_name,fulfilmentStatus:next,prizePaid:paidAmount,demoOnly:true});
    }
  }
  if(prizePaymentsChanged) await saveState(db,s);
  for(const win of pendingInstantWins){
    const ageHours=Math.max(0,Number(s.simulatedHours||0)-Number(win.won_sim_hours||0));
    const next=ageHours>=2?"mock_delivered":ageHours>=1?"mock_dispatched":"mock_notified";
    if(next!==win.fulfilment_status){
      let paid=0;
      await db.prepare("UPDATE pp_demo_instant_wins SET fulfilment_status=? WHERE id=?").bind(next,win.id).run();
      if(next==="mock_delivered"){
        paid=Number(win.prize_value||0);
        s.prizeReserve=Math.max(0,Number((Number(s.prizeReserve||0)-paid).toFixed(2)));
        s.prizesPaid=Number((Number(s.prizesPaid||0)+paid).toFixed(2));
        await saveState(db,s);
      }
      await event(db,"instant-win-fulfilment:"+win.id+":"+next,"demo_prize_fulfilment","Customer Support","Prize Fulfilment","Mock instant-win fulfilment update for "+win.winner_name+": "+next.replace("mock_","")+" for "+win.prize_label+(paid?". £"+paid.toFixed(2)+" recorded as a simulated prize payout from the reserve":"")+". No message was sent and no physical prize was ordered or delivered.",{competitionKey:win.competition_key,ticketNumber:win.ticket_number,winnerName:win.winner_name,prize:win.prize_label,fulfilmentStatus:next,prizePaid:paid,demoOnly:true});
    }
  }
  const conversion=visits?((orders/visits)*100).toFixed(1):"0.0";
  const adReturn=ads>0?(sales/ads).toFixed(2):"not applicable";
  const autoPaw=paw.toFixed(2);
  const manualPaw=Number(s.manualPawFund||0).toFixed(2);
  const handoffs=[
    ["Business Director","Finance & Reconciliation","Please reconcile this cycle's sales, advertising, operating costs and prize reserve."],
    ["Finance & Reconciliation","Competition Operations","Reserve summary is ready; check proposal downside against covered costs."],
    ["Competition Operations","Safety & Compliance","The fictional competition checklist needs a policy review; no public launch is authorised."],
    ["Marketing & Campaigns","Social Media Studio","Prepare channel-specific draft concepts from the fictional campaign brief."],
    ["Social Media Studio","Safety & Compliance","Mock-platform drafts are ready for a claims and safeguarding check."],
    ["Customer Support","Website Operations","A recurring fictional checkout question has been sent for journey review."],
    ["Website Operations","Security & Reliability","Synthetic journey status and any exceptions have been sent for monitoring."],
    ["Growth & Competitor Research","Marketing & Campaigns","Funnel findings and channel hypotheses are ready for campaign planning."],
    ["Paw Fund & Partnerships","Finance & Reconciliation","Automatic and manual Paw Fund movements are ready for reconciliation."],
    ["Customer Retention","Customer Support","Common support themes have been supplied for service-improvement ideas."],
    ["Safety & Compliance","Business Director","Policy checklist flags and owner-approval requirements are summarised."]
  ];
  for(let i=0;i<handoffs.length;i++){
    const [actor,target,msg]=handoffs[i];
    await event(db,key+":handoff:"+i,"robot_handoff",actor,target,msg,{demo:true,cycle:key});
  }
  await db.prepare("UPDATE pp_demo_tasks SET status='completed',updated_at=? WHERE status IN ('working','queued') AND robot NOT IN (SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?))").bind(nowIso(),nowIso()).run();
  const work = [
    ["director","Set priorities and coordinate department hand-offs","working","high",visits+" new fictional visits and "+orders+" pretend orders recorded; coordinating finance, competition, marketing and safety reviews."],
    ["competition","Review prize-reserve cover and downside assumptions","completed","high","Simulated reserve movement this cycle: £"+prizes.toFixed(2)+". Check proposed prize costs against conservative sales assumptions; no competition is launched."],
    ["finance","Reconcile this cycle's simulated trading figures","working","high","Sales £"+sales.toFixed(2)+"; payment fees £"+fees.toFixed(2)+"; advertising £"+ads.toFixed(2)+"; operating costs £"+ops.toFixed(2)+"; prize reserve added £"+prizes.toFixed(2)+"; automatic Paw Fund allocation £"+autoPaw+"; cumulative simulated prizes paid £"+Number(s.prizesPaid||0).toFixed(2)+". Manual top-ups to date £"+manualPaw+"."],
    ["marketing","Review campaign efficiency and conversion","completed","normal","This cycle's simulated sales-to-ad-spend ratio is "+adReturn+"; visitor-to-order conversion is "+conversion+"%. Recommend review only; no budget or campaign changes are made."],
    ["social","Publish approved mock posts and report campaign results","completed","normal",socialClicks+" simulated clicks and £"+socialSpend.toFixed(2)+" fictional ad spend recorded. Approved posts appear only in the private mock feed; no social account or advertising platform is connected."],
    ["support","Triage fictional member questions and complaints","completed","normal","Review sample questions about entries, pet profiles and checkout. Sensitive, payment or safeguarding cases must be escalated; no real messages are sent."],
    ["website","Check registration, pet-profile and checkout journeys","working","high","Review synthetic demo journeys and report broken steps. Payment success is never inferred from a browser screen; no live checkout is contacted."],
    ["security","Review access, demo isolation and service health","completed","high","Check available demo health signals and confirm this cycle did not call live integrations. This is a simulation check, not a security certification."],
    ["growth","Analyse funnel performance and public-market research","completed","normal","Visitor-to-order conversion: "+conversion+"%. Prepare sourced competitor research separately from simulated first-party figures; no estimate is presented as verified fact."],
    ["compliance","Check competition, advertising and safer-participation controls","completed","high","Review demo drafts against the configured policy checklist. Missing professional/legal evidence remains unverified; this robot cannot certify legal compliance."],
    ["pawfund","Reconcile automatic and owner-added Paw Fund contributions","completed","normal","Automatic allocation this cycle: £"+autoPaw+". Owner-added contributions to date: £"+manualPaw+". Keep the two sources separately identifiable; no donation or partner commitment is made."],
    ["retention","Review consent and suppression before retention drafts","queued","normal","Prepare fictional welcome and community-message ideas only. Any real send requires valid permissions, suppression checks and owner approval."],
    ["prize_sourcing","Research prize options and evidence-backed costs","completed","normal","Compare public prize options, supplier prices and availability; record source/date and mark unverified estimates."],
    ["competition_quality","Run proposal completeness and arithmetic checks","completed","high","Check prize, ticket price/cap, closing date, rules, photo, gross revenue and finance gate before owner review."],
    ["ticket_engine","Reconcile unique ticket allocation and remaining inventory","working","high","Check each fictional order against unique in-range ticket numbers; report duplicates, gaps and sold/remaining mismatches."],
    ["instant_wins","Reconcile preallocated instant-win ticket register","working","high","Verify unique pre-publication winning numbers, animal prize markers, won status and prize commitment totals."],
    ["draw_integrity","Check demo draw readiness and audit trail","completed","high","Verify the fictional eligible pool, excluded instant-win tickets, entry count and immutable draw evidence."],
    ["member_onboarding","Review synthetic registration and welcome journey","completed","normal","Check fictional registration steps, age-gate messaging, privacy notice and welcome drafts; no external messages are sent."],
    ["pet_profiles","Check companion profile persistence and controls","completed","normal","Review synthetic add/edit/hide/delete companion journeys and independent ON/OFF preferences."],
    ["community","Prepare safe pet-community activity ideas","queued","normal","Draft fictional community prompts and moderation scenarios; sensitive reports are routed to Support and Compliance."],
    ["seo_content","Audit pet-content metadata and internal links","completed","normal","Prepare original search-friendly content briefs and check headings, metadata and internal links."],
    ["email_content","Prepare consent-aware message drafts","queued","normal","Draft fictional transactional and marketing messages separately; no message is sent and suppression checks remain mandatory."],
    ["analytics","Reconcile visits, registrations, orders and conversion","completed","high","Check the cycle's synthetic funnel metrics and confirm demo labels, date range and metric definitions."],
    ["partnerships","Research future pet-friendly partnership prospects","completed","normal","Prepare a non-binding prospect brief for pet shops, cafes, vets and welfare services; no contact or commitment is made."],
    ["prize_fulfilment","Update fictional winner fulfilment checklist","queued","normal","Review mock winner verification, contact and delivery stages; no real winner is contacted and no item is ordered."],
    ["payment_reconciliation","Match simulated orders, tickets and fee assumptions","completed","high","Reconcile order values against ticket quantities and assumed payment fees; flag mismatches without editing source records."],
    ["refunds_disputes","Triage fictional refund and dispute scenarios","queued","normal","Prepare evidence checklists for synthetic cases; no payment reversal, refund or customer decision is made."],
    ["privacy","Review data minimisation and retention controls","completed","high","Check documented demo/live boundaries, profile data minimisation and privacy escalation requirements."],
    ["accessibility","Check mobile layout and accessible controls","completed","normal","Review mobile-first layouts, readable content, labels, keyboard access and tap-target issues."],
    ["reporting","Prepare owner business summary and action list","working","normal","Summarise reconciled demo results, published-only competition performance, pending approvals and open exceptions."]
  ];
  const pausedRobotsResult=await db.prepare("SELECT robot_id FROM pp_demo_robot_controls WHERE is_paused=1 AND (paused_until IS NULL OR paused_until>?)").bind(nowIso()).all();
  const pausedRobotIds=new Set((pausedRobotsResult.results||[]).map(row=>row.robot_id));
  // Preserve each robot's own task record and pause control while batching independent D1 writes.
  const taskTime=nowIso();
  const taskWrites=work.filter(([robot])=>!pausedRobotIds.has(robot)).map(([robot,title,status,priority,details])=>
    db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)")
      .bind(key+":task:"+robot,robot,title,status,priority,details,taskTime,taskTime)
  );
  if(taskWrites.length) await db.batch(taskWrites);
  // Finance actively flags a cumulative loss and gives the owner a practical recovery plan.
  if(Number(s.operatingResult||0)<0){
    const loss=Math.abs(Number(s.operatingResult||0)).toFixed(2);
    const financeAdvice="URGENT: Demo trading is £"+loss+" below break-even. Recovery plan: (1) increase qualified visits using approved organic pet-community content; (2) improve the visit-to-order conversion by checking the competition page, prize clarity and checkout journey; (3) direct attention to approved competitions with the strongest ticket sales; (4) compare each campaign's attributed clicks and ticket revenue, then recommend pausing any inefficient fictional campaign; (5) review operating cost assumptions and prize reserve before proposing new comps. Break-even requires additional contribution after prize reserve and costs. No prices, budgets, prizes or live settings are changed automatically; owner approval remains required.";
    await db.prepare("INSERT INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(task_key) DO UPDATE SET status='working',priority='urgent',details=excluded.details,updated_at=excluded.updated_at")
      .bind("finance-loss-recovery","finance","URGENT: Find a route back to profit","working","urgent",financeAdvice,nowIso(),nowIso()).run();
    await event(db,"finance-loss-alert-day-"+s.day,"finance_alert","Finance & Reconciliation","Business Director","Negative simulated operating result detected: -£"+loss+". Finance has opened a recovery plan focused on more qualified visits, better conversion, competition sales performance and cost control.",{operatingResult:Number(s.operatingResult||0),loss:Number(loss),recommendations:["increase qualified organic traffic","improve visit-to-order conversion","prioritise best-selling approved competitions","review campaign efficiency","review operating costs and prize reserve"],demoOnly:true});
  } else {
    await db.prepare("UPDATE pp_demo_tasks SET status='completed',details='Trading is currently at or above simulated break-even. Continue monitoring sales conversion, campaign efficiency and operating costs.',updated_at=? WHERE task_key='finance-loss-recovery'").bind(nowIso()).run();
  }
  return s;
}
export async function demoScheduledTick(db) {
  // Do not create the full demo schema on every hourly wake-up while the demo is idle.
  let existing;
  try {
    existing = await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  } catch (error) {
    if (/no such table/i.test(error?.message || String(error))) return null;
    throw error;
  }
  if (!existing) return null; // The owner starts the trial by opening Demo HQ.
  const state=await getState(db,existing);
  return await demoTick(db,"scheduled",state);
}

export async function demoPublicCompetitions(db) {
  await schema(db);
  // Restrict public-facing reads to competitions that are actually visible.
  const result=await db.prepare("SELECT * FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo') ORDER BY id DESC").all();
  const prizeRows=await db.prepare(`
    SELECT 'winner' AS kind,id AS record_id,competition_key,ticket_number,customer_name,prize,drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_winners
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'instant' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      prize_label,prize_value,emoji,status,winner_name,won_at
    FROM pp_demo_instant_wins
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    UNION ALL
    SELECT 'entry' AS kind,id AS record_id,competition_key,ticket_number,NULL AS customer_name,NULL AS prize,NULL AS drawn_at,
      NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS status,NULL AS winner_name,NULL AS won_at
    FROM pp_demo_entries
    WHERE competition_key IN (SELECT competition_key FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo'))
    ORDER BY competition_key,ticket_number
  `).all();
  const winners=new Map(),instantWins=new Map(),entriesByCompetition=new Map();
  for(const row of prizeRows.results||[]){
    if(row.kind==="winner"){
      const current=winners.get(row.competition_key);
      if(!current||Number(row.record_id)>Number(current.record_id))winners.set(row.competition_key,{record_id:Number(row.record_id),competition_key:row.competition_key,ticket_number:row.ticket_number,customer_name:row.customer_name,prize:row.prize,drawn_at:row.drawn_at});
    } else if(row.kind==="instant"){
      if(!instantWins.has(row.competition_key))instantWins.set(row.competition_key,[]);
      instantWins.get(row.competition_key).push({competition_key:row.competition_key,ticket_number:row.ticket_number,prize_label:row.prize_label,prize_value:Number(row.prize_value||0),emoji:row.emoji,status:row.status,winner_name:row.winner_name,won_at:row.won_at});
    } else {
      if(!entriesByCompetition.has(row.competition_key))entriesByCompetition.set(row.competition_key,[]);
      entriesByCompetition.get(row.competition_key).push(Number(row.ticket_number));
    }
  }
  for(const rows of instantWins.values())rows.sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number));
  for(const winner of winners.values())delete winner.record_id;
  return (result.results||[]).map(c=>({
    ticket_statuses:{
      sold:entriesByCompetition.get(c.competition_key)||[],
      instant_won:(instantWins.get(c.competition_key)||[]).filter(w=>w.status==="won").map(w=>Number(w.ticket_number)),
      winning:winners.get(c.competition_key)?[Number(winners.get(c.competition_key).ticket_number)]:[]
    },
    competition_key:c.competition_key,title:c.title,prize:c.prize,prize_value:Number(c.prize_value||0),
    description:c.description||"",image_url:c.image_url||"",closing_date:c.closing_date||"",rules:c.rules||"",
    ticket_price:Number(c.ticket_price||0),ticket_limit:Number(c.ticket_limit||0),tickets_sold:(entriesByCompetition.get(c.competition_key)||[]).length,
    tickets_remaining:Math.max(0,Number(c.ticket_limit||0)-(entriesByCompetition.get(c.competition_key)||[]).length),status:c.status,
    published_at:c.published_at||c.created_at,winner:winners.get(c.competition_key)||null,
    instant_wins:instantWins.get(c.competition_key)||[],financial:JSON.parse(c.financial_json||"{}"),demo_only:true
  }));
}

export async function demoSnapshot(db, stateOverride=null) {
  const s=stateOverride||await getState(db);
  // Maintain an independent proposal pipeline: new drafts may be created every six
  // simulated hours while automatic creation is enabled. Pending approvals never block
  // other proposals, and the owner can pause automation without stopping existing comps.
  if(s.ownerStarted && s.status==="running") await ensureNextCompetitionDraft(db,s,false);
  // Recover approved demo competitions whose campaign was left blocked by an earlier
  // false-positive compliance result. The original approval is already final, so
  // this repair belongs in the snapshot/reconciliation path, not the approval handler.
  const blockedCampaigns=await db.prepare("SELECT c.competition_key FROM pp_demo_competitions c JOIN pp_demo_campaigns m ON m.competition_key=c.competition_key WHERE c.status='owner_approved_demo' AND m.status='compliance_blocked' ORDER BY c.id").all();
  for(const row of blockedCampaigns.results||[]) await createSocialPack(db,row.competition_key,nowIso());
  const [activityRows,competitionRows,marketingRows,winnerRows,orders,withdrawals,withdrawalTotalsResult,robotControls]=await Promise.all([
    db.prepare(`
      SELECT 'event' AS kind,id,event_type,actor,target,message,NULL AS robot,NULL AS title,NULL AS status,NULL AS priority,NULL AS details,NULL AS approval_key,NULL AS category,created_at,NULL AS updated_at
      FROM (SELECT id,event_type,actor,target,message,created_at FROM pp_demo_events ORDER BY id DESC LIMIT 25)
      UNION ALL
      SELECT 'task' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,robot,title,status,priority,details,NULL AS approval_key,NULL AS category,NULL AS created_at,updated_at
      FROM (SELECT id,robot,title,status,priority,details,updated_at FROM pp_demo_tasks ORDER BY id DESC LIMIT 90)
      UNION ALL
      SELECT 'approval' AS kind,id,NULL AS event_type,NULL AS actor,NULL AS target,NULL AS message,NULL AS robot,title,status,NULL AS priority,details,approval_key,category,created_at,NULL AS updated_at
      FROM (SELECT id,approval_key,category,title,details,status,created_at FROM pp_demo_approvals ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare("WITH recent AS (SELECT * FROM pp_demo_competitions WHERE competition_key IN (SELECT substr(approval_key,13) FROM pp_demo_approvals WHERE status='pending' AND category IN ('competition_proposal','competition_artwork')) UNION SELECT * FROM (SELECT * FROM pp_demo_competitions ORDER BY id DESC LIMIT 50)), entry_totals AS (SELECT competition_key,COUNT(*) AS tickets_sold FROM pp_demo_entries WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), order_totals AS (SELECT competition_key,COALESCE(SUM(amount),0) AS revenue,COUNT(*) AS order_count FROM pp_demo_orders WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), campaign_totals AS (SELECT competition_key,COALESCE(SUM(spent_total),0) AS marketing_spend FROM pp_demo_campaigns WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), instant_totals AS (SELECT competition_key,COALESCE(SUM(prize_value),0) AS instant_prize_cost,COALESCE(SUM(CASE WHEN fulfilment_status='mock_delivered' THEN prize_value ELSE 0 END),0) AS instant_prizes_paid FROM pp_demo_instant_wins WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key), winner_totals AS (SELECT competition_key,MAX(CASE WHEN fulfilment_status='mock_delivered' THEN 1 ELSE 0 END) AS main_prize_delivered FROM pp_demo_winners WHERE competition_key IN (SELECT competition_key FROM recent) GROUP BY competition_key) SELECT c.*,COALESCE(e.tickets_sold,0) AS tickets_sold,COALESCE(o.revenue,0) AS revenue,COALESCE(o.order_count,0) AS order_count,COALESCE(m.marketing_spend,0) AS marketing_spend,COALESCE(i.instant_prize_cost,0) AS instant_prize_cost,COALESCE(i.instant_prizes_paid,0) AS instant_prizes_paid,CASE WHEN COALESCE(w.main_prize_delivered,0)=1 THEN c.prize_value ELSE 0 END AS main_prize_paid FROM recent c LEFT JOIN entry_totals e ON e.competition_key=c.competition_key LEFT JOIN order_totals o ON o.competition_key=c.competition_key LEFT JOIN campaign_totals m ON m.competition_key=c.competition_key LEFT JOIN instant_totals i ON i.competition_key=c.competition_key LEFT JOIN winner_totals w ON w.competition_key=c.competition_key ORDER BY c.id DESC").all(),
    db.prepare(`
      SELECT 'campaign' AS kind,id,campaign_key,competition_key,name,daily_budget,status,spend_day,spent_today,spent_total,created_at,
        NULL AS post_key,NULL AS platform,NULL AS caption,NULL AS creative_brief,NULL AS reach,NULL AS clicks,NULL AS updated_at
      FROM (SELECT * FROM pp_demo_campaigns ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'post' AS kind,id,campaign_key,NULL AS competition_key,NULL AS name,NULL AS daily_budget,status,NULL AS spend_day,NULL AS spent_today,NULL AS spent_total,created_at,
        post_key,platform,caption,creative_brief,reach,clicks,updated_at
      FROM (SELECT * FROM pp_demo_posts ORDER BY id DESC LIMIT 20)
    `).all(),
    db.prepare(`
      SELECT 'winner' AS kind,id,competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at,notified_at,fulfilment_status,drawn_sim_hours,
        NULL AS prize_label,NULL AS prize_value,NULL AS emoji,NULL AS winner_name,NULL AS winner_email,NULL AS won_at
      FROM (SELECT * FROM pp_demo_winners ORDER BY id DESC LIMIT 20)
      UNION ALL
      SELECT 'instant' AS kind,id,competition_key,ticket_number,NULL AS customer_name,NULL AS customer_email,NULL AS prize,status,NULL AS drawn_at,NULL AS notified_at,fulfilment_status,won_sim_hours,
        prize_label,prize_value,emoji,winner_name,winner_email,won_at
      FROM pp_demo_instant_wins
    `).all(),
    db.prepare("SELECT o.*,c.title AS competition_title FROM pp_demo_orders o LEFT JOIN pp_demo_competitions c ON c.competition_key=o.competition_key ORDER BY o.created_at DESC LIMIT 30").all(),
    db.prepare("SELECT * FROM pp_demo_withdrawals ORDER BY id DESC LIMIT 50").all(),
    db.prepare("SELECT COUNT(*) AS requests,COALESCE(SUM(CASE WHEN status='manual_review' THEN amount ELSE 0 END),0) AS manual_review,COALESCE(SUM(CASE WHEN status='approved' THEN amount ELSE 0 END),0) AS approved,COALESCE(SUM(CASE WHEN status='paid' THEN amount ELSE 0 END),0) AS paid,SUM(CASE WHEN status IN ('auto_queue','manual_review','approved') THEN 1 ELSE 0 END) AS pending_count FROM pp_demo_withdrawals").first(),
    db.prepare("SELECT robot_id,is_paused,paused_until,note FROM pp_demo_robot_controls").all()
  ]);
  const activity=activityRows.results||[];
  const events={results:activity.filter(row=>row.kind==="event").map(row=>({id:row.id,event_type:row.event_type,actor:row.actor,target:row.target,message:row.message,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const tasks={results:activity.filter(row=>row.kind==="task").map(row=>({id:row.id,robot:row.robot,title:row.title,status:row.status,priority:row.priority,details:row.details,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const approvals={results:activity.filter(row=>row.kind==="approval").map(row=>({id:row.id,approval_key:row.approval_key,category:row.category,title:row.title,details:row.details,status:row.status,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const financeRows=competitionRows;
  const pendingCompetitionKeys=new Set(approvals.results.filter(a=>a.status==='pending'&&['competition_proposal','competition_artwork'].includes(a.category)).map(a=>String(a.approval_key||'').replace(/^competition-artwork:/,'').replace(/^competition:/,'')));const competitionList=competitionRows.results||[];const competitions={results:[...competitionList.filter(c=>pendingCompetitionKeys.has(c.competition_key)),...competitionList.filter(c=>!pendingCompetitionKeys.has(c.competition_key)).slice(0,20)]};
  const marketing=marketingRows.results||[];
  const campaigns={results:marketing.filter(row=>row.kind==="campaign").map(row=>({id:row.id,campaign_key:row.campaign_key,competition_key:row.competition_key,name:row.name,daily_budget:row.daily_budget,status:row.status,spend_day:row.spend_day,spent_today:row.spent_today,spent_total:row.spent_total,created_at:row.created_at})).sort((a,b)=>b.id-a.id)};
  const posts={results:marketing.filter(row=>row.kind==="post").map(row=>({id:row.id,post_key:row.post_key,campaign_key:row.campaign_key,platform:row.platform,caption:row.caption,creative_brief:row.creative_brief,status:row.status,reach:row.reach,clicks:row.clicks,created_at:row.created_at,updated_at:row.updated_at})).sort((a,b)=>b.id-a.id)};
  const prizeActivity=winnerRows.results||[];
  const winners={results:prizeActivity.filter(row=>row.kind==="winner").map(({kind,prize_label,prize_value,emoji,winner_name,winner_email,won_at,...row})=>row).sort((a,b)=>b.id-a.id)};
  const instantWins={results:prizeActivity.filter(row=>row.kind==="instant").map(({kind,customer_name,customer_email,prize,drawn_at,notified_at,drawn_sim_hours,...row})=>row).sort((a,b)=>Number(b.prize_value||0)-Number(a.prize_value||0)||Number(a.ticket_number)-Number(b.ticket_number))};
  const instantWinsByCompetition=new Map();
  for(const row of instantWins.results){if(!instantWinsByCompetition.has(row.competition_key))instantWinsByCompetition.set(row.competition_key,[]);instantWinsByCompetition.get(row.competition_key).push(row);}
  const competitionFinance=(financeRows.results||[]).map(row=>{
    const sold=Number(row.tickets_sold||0),revenue=Number(row.revenue||0),ordersCount=Number(row.order_count||0),fees=Number((revenue*.015+ordersCount*.20).toFixed(2));
    const totalPrize=Number(row.prize_value||0)+Number(row.instant_prize_cost||0),prizeCostRecognized=Number((Math.max(0,sold)/Math.max(1,Number(row.ticket_limit||1))*totalPrize).toFixed(2)),prizePaid=Number(row.instant_prizes_paid||0)+Number(row.main_prize_paid||0),reserve=Math.max(0,Number((prizeCostRecognized-prizePaid).toFixed(2)));
    const marketing=Number(row.marketing_spend||0),operating=allocateOperatingCost(revenue,s.sales,s.operatingCosts);
    const beforePaw=Number((revenue-fees-marketing-operating-prizeCostRecognized).toFixed(2)),pawFund=Number((Math.max(0,beforePaw)*.05).toFixed(2));
    return {...row,tickets_sold:sold,revenue,fees,total_prize_commitment:totalPrize,prize_cost_recognized:prizeCostRecognized,prize_paid:prizePaid,prize_reserve:reserve,marketing_spend:marketing,operating_cost_estimate:operating,paw_fund_estimate:pawFund,profit_estimate:Number((beforePaw-pawFund).toFixed(2)),instant_wins:instantWinsByCompetition.get(row.competition_key)||[]};
  });
  const liveFinance=competitionFinance.filter(row=>["owner_approved_demo","open_demo","completed_demo"].includes(row.status));
  const withdrawalRows=withdrawals.results||[];
  // Keep the on-screen request list deliberately recent, but calculate headline
  // totals across the complete ledger so older requests never disappear from
  // lifetime finance figures when the list grows beyond its 50-row display.
  const withdrawalTotalsRow=withdrawalTotalsResult||{};
  const withdrawalTotals={requests:Number(withdrawalTotalsRow.requests||0),manualReview:Number(withdrawalTotalsRow.manual_review||0),approved:Number(withdrawalTotalsRow.approved||0),paid:Number(withdrawalTotalsRow.paid||0),pendingCount:Number(withdrawalTotalsRow.pending_count||0)};
  const liveFinanceTotals={competitions:liveFinance.length,ticketsSold:Number(s.ticketEntries||0),revenue:Number(Number(s.sales||0).toFixed(2)),fees:Number(Number(s.paymentFees||0).toFixed(2)),prizeReserve:Number(Number(s.prizeReserve||0).toFixed(2)),marketing:Number(Number(s.adSpend||0).toFixed(2)),operating:Number(Number(s.operatingCosts||0).toFixed(2)),pawFund:Number(Number(s.pawFund||0).toFixed(2)),profit:Number(Number(s.operatingResult||0).toFixed(2)),withdrawalsRequested:withdrawalRows.reduce((n,x)=>n+Number(x.amount||0),0),withdrawalsManualReview:withdrawalTotals.manualReview,withdrawalsApproved:withdrawalTotals.approved,withdrawalsPaid:withdrawalTotals.paid,withdrawalsPendingCount:withdrawalTotals.pendingCount};
  const latestByRobot=new Map();
  for(const task of tasks.results||[]) if(!latestByRobot.has(task.robot)) latestByRobot.set(task.robot,task);
  const controlsByRobot=new Map((robotControls.results||[]).map(x=>[x.robot_id,x]));
  return {demo:true,label:"DEMO — FICTIONAL DATA",state:s,robots:ROBOTS.map(([id,emoji,name,job])=>{const task=latestByRobot.get(id),control=controlsByRobot.get(id),isPaused=!!control?.is_paused&&(!control.paused_until||Date.parse(control.paused_until)>Date.now());return {id,emoji,name,job,role:ROBOT_ROLES.find(r=>r.id===id),status:isPaused?"paused":s.status==="running"?(task?.status==="paused"?"waiting":task?.status||"waiting"):s.status,currentTask:isPaused?"Paused by owner"+(control.paused_until?" until "+new Date(control.paused_until).toLocaleTimeString():" until resumed"):task?.status==="paused"?"Ready for next task":task?.title||"Awaiting first simulation cycle",pausedUntil:isPaused?control.paused_until:null};}),events:events.results||[],tasks:tasks.results||[],approvals:approvals.results||[],competitions:competitions.results||[],competitionFinance,winners:winners.results||[],withdrawals:withdrawalRows,withdrawalTotals,campaigns:campaigns.results||[],posts:posts.results||[],orders:orders.results||[],liveFinanceTotals,serverTime:nowIso()};
}
export async function demoControl(db,action,value,requestId) {
  let s=await getState(db);
  if(action==="pause") s.status="paused";
  else if(action==="resume") {
    if(!s.ownerStarted) {
      s.ownerStarted=true;s.status="running";s.competitionCreationPaused=false;s.startedAt=nowIso();s.lastTickAt=nowIso();s.trialEndsAt=new Date(Date.now()+30*86400000).toISOString();
      await event(db,"demo-owner-start:"+s.startedAt,"demo_started","Owner","All departments","Owner explicitly started the 30-day demo trial. The simulation may now run automatically until paused or the trial ends.",{demoOnly:true,ownerStarted:true});
      // Persist the started state before proposal creation. If Cloudflare/D1 is
      // temporarily throttled, the next dashboard refresh can safely retry.
      await saveState(db,s);
      // Prepare the first pre-made competition immediately; it remains unpublished.
      const firstProposal=await ensureNextCompetitionDraft(db,s,false);
      if(!firstProposal){
        const pending=await db.prepare("SELECT id FROM pp_demo_approvals WHERE status='pending' AND category='competition_proposal' LIMIT 1").first();
        const inFlight=await db.prepare("SELECT id FROM pp_demo_competitions WHERE status IN ('awaiting_owner_review','artwork_pending') LIMIT 1").first();
        if(!pending&&!inFlight) throw new Error("The demo started, but its first competition could not be saved. Please retry once; if this repeats, check the Cloudflare D1 usage limit.");
      }
    } else if(s.trialEndsAt && Date.now()<Date.parse(s.trialEndsAt)) s.status="running";
    else throw new Error("This 30-day demo trial has expired. Use the owner reset control only if you intend to start a fresh trial.");
  }
  else if(action==="robot_control") {
    const robotId=String(value?.robot_id||""),mode=String(value?.mode||"");
    if(!ROBOTS.some(row=>row[0]===robotId)) throw new Error("Choose a valid robot.");
    if(!["pause_1m","pause","resume"].includes(mode)) throw new Error("Choose pause for one minute, pause until resumed, or resume.");
    const until=mode==="pause_1m"?new Date(Date.now()+60000).toISOString():null;
    if(mode==="resume"){
      await db.prepare("DELETE FROM pp_demo_robot_controls WHERE robot_id=?").bind(robotId).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='queued',details=details||' · Owner resumed this robot.',updated_at=? WHERE robot=? AND status='paused'").bind(nowIso(),robotId).run();
    } else {
      await db.prepare("INSERT INTO pp_demo_robot_controls(robot_id,is_paused,paused_until,note,updated_at) VALUES(?,1,?,?,?) ON CONFLICT(robot_id) DO UPDATE SET is_paused=1,paused_until=excluded.paused_until,note=excluded.note,updated_at=excluded.updated_at")
        .bind(robotId,until,mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until manually resumed.",nowIso()).run();
      await db.prepare("UPDATE pp_demo_tasks SET status='paused',details=details||' · Paused manually by owner.',updated_at=? WHERE robot=? AND status IN ('working','queued')").bind(nowIso(),robotId).run();
    }
    const robot=ROBOTS.find(row=>row[0]===robotId);
    await event(db,"robot-control:"+robotId+":"+mode+":"+Date.now(),"robot_manual_control","Owner",robot[2],mode==="resume"?"Owner resumed this robot.":mode==="pause_1m"?"Owner paused this robot for one minute.":"Owner paused this robot until resumed.",{robotId,mode,pausedUntil:until,demoOnly:true});
  }
  else if(action==="withdrawal_request") {
    const winnerId=Number(value?.winner_id||0),isTest=value?.test===true;
    if(!winnerId&&!isTest) throw new Error("Choose a winner or create the clearly marked test withdrawal.");
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the withdrawal request.");
    let customerName,customerEmail,prizeLabel,amount,source,winner=null;
    if(isTest){
      customerName="Amelia Clarke · Test Winner";customerEmail="amelia.test@example.test";prizeLabel="£1,250 cash prize · test scenario";amount=1250;source="test_scenario";
    } else {
      winner=await db.prepare("SELECT w.id,w.customer_name,w.customer_email,w.prize,c.prize_value FROM pp_demo_winners w JOIN pp_demo_competitions c ON c.competition_key=w.competition_key WHERE w.id=?").bind(winnerId).first();
      if(!winner||!/cash/i.test(winner.prize||"")) throw new Error("Only a fictional cash-prize winner can request a cash withdrawal.");
      customerName=winner.customer_name;customerEmail=winner.customer_email;prizeLabel=winner.prize;amount=Number(winner.prize_value||0);source="competition_winner";
    }
    const status=amount>1000?"manual_review":"auto_queue",key="withdrawal:"+requestId;
    await db.prepare("INSERT OR IGNORE INTO pp_demo_withdrawals(request_key,winner_id,customer_name,customer_email,prize_label,amount,status,source,requested_at,admin_notes) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .bind(key,winner?winner.id:null,customerName,customerEmail,prizeLabel,amount,status,source,nowIso(),isTest?"Test-only workflow; no customer or payment exists.":"Fictional winner request; no payment provider is connected.").run();
    await event(db,key,"demo_withdrawal_requested","Winner","Owner","A fictional winner requested £"+amount.toFixed(2)+" for "+prizeLabel+". "+(status==="manual_review"?"This exceeds £1,000 and is waiting for your manual approval.":"This request is in the simulated standard queue."),{amount,status,source,winnerId:winner?.id||null,demoOnly:true});
  }
  else if(action==="withdrawal_decision") {
    const id=Number(value?.id),decision=String(value?.decision||"");
    if(!Number.isInteger(id)||id<1||!["approved","rejected","paid"].includes(decision)) throw new Error("Choose a valid withdrawal and decision.");
    const row=await db.prepare("SELECT * FROM pp_demo_withdrawals WHERE id=?").bind(id).first();
    if(!row) throw new Error("Withdrawal request not found.");
    if(row.status==="paid"||row.status==="rejected") throw new Error("This withdrawal has already been closed.");
    if(Number(row.amount)>1000&&row.status==="manual_review"&&!["approved","rejected"].includes(decision)) throw new Error("Withdrawals over £1,000 must be manually approved first.");
    if(decision==="paid"&&row.status!=="approved") throw new Error("Approve the withdrawal before recording it as paid.");
    if(decision==="approved"&&row.status!=="manual_review"&&row.status!=="auto_queue") throw new Error("Only a queued withdrawal can be approved.");
    await db.prepare("UPDATE pp_demo_withdrawals SET status=?,reviewed_at=CASE WHEN ? IN ('approved','rejected') THEN ? ELSE reviewed_at END,paid_at=CASE WHEN ?='paid' THEN ? ELSE paid_at END,admin_notes=admin_notes||? WHERE id=?")
      .bind(decision,decision,nowIso(),decision,nowIso()," · Owner action: "+decision+".",id).run();
    await event(db,"withdrawal-decision:"+id+":"+decision,"demo_withdrawal_"+decision,"Owner","Finance & Reconciliation","Owner "+decision+" the fictional £"+Number(row.amount).toFixed(2)+" withdrawal for "+row.customer_name+". This is demo bookkeeping only; no payment was sent.",{withdrawalId:id,amount:Number(row.amount),decision,source:row.source,demoOnly:true});
  }
  else if(action==="competition_creation") {
    if(typeof value!=="boolean") throw new Error("Choose whether competition creation is paused.");
    s.competitionCreationPaused=value;
    await event(db,"competition-creation:"+value+":"+Date.now(),"owner_control","Owner","Competition Operations",value?"Owner paused automatic competition creation. Other departments will continue working.":"Owner resumed automatic competition creation.",{paused:value,demoOnly:true});
  }
  else if(action==="scenario" && ["balanced","quiet","surge","ad_spike"].includes(value)) s.scenario=value;
  else if(action==="speed" && [1,2,4,8].includes(Number(value))) s.speed=Number(value);
  else if(action==="competition_edit") {
    const id=Number(value?.id),title=String(value?.title||"").trim(),prize=String(value?.prize||"").trim(),description=String(value?.description||"").trim(),rules=String(value?.rules||"").trim(),imageUrl=String(value?.image_url||"").trim(),closingDate=String(value?.closing_date||"").trim();
    const prizeValue=roundPrizeDown(value?.prize_value),ticketPrice=Number(value?.ticket_price),ticketLimit=Math.floor(Number(value?.ticket_limit));
    const comp=await db.prepare("SELECT competition_key,ticket_price,ticket_limit,prize_value,financial_json,status FROM pp_demo_competitions WHERE id=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(id).first();
    if(!comp)throw new Error("This proposal is no longer awaiting owner review.");
    if(!title||!prize||!Number.isFinite(prizeValue)||prizeValue<=0||!Number.isFinite(ticketPrice)||ticketPrice<=0||!Number.isInteger(ticketLimit)||ticketLimit<1)throw new Error("Complete the title, prize, prize value, ticket price and ticket limit.");
    if(ticketLimit>1000000)throw new Error("Ticket quantity cannot exceed 1,000,000.");
    const entries=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_entries WHERE competition_key=?").bind(comp.competition_key).first();
    if(Number(entries?.total||0)>0&&(ticketPrice!==Number(comp.ticket_price)||ticketLimit!==Number(comp.ticket_limit)||prizeValue!==Number(comp.prize_value)))throw new Error("Ticket and prize figures can only be changed before simulated sales begin.");
    if(imageUrl&&!/^data:image\/(jpeg|png|webp);base64,/i.test(imageUrl)&&!/^https:\/\//i.test(imageUrl))throw new Error("Use an uploaded photo or a secure https image URL.");
    const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
    const winsResult=await db.prepare("SELECT prize_label,prize_value,emoji FROM pp_demo_instant_wins WHERE competition_key=? ORDER BY id").bind(comp.competition_key).all();
    const existingWins=winsResult.results||[];
    const suppliedWins=Array.isArray(value?.instant_prizes)?value.instant_prizes:null;
    const wins=suppliedWins===null?existingWins:suppliedWins.map((w)=>({prize_label:String(w?.label||"").trim(),prize_value:roundPrizeDown(w?.value),emoji:String(w?.emoji||"🐾")}));
    if(wins.length>250)throw new Error("A competition can have up to 250 instant-win prizes in this builder.");
    if(wins.some(w=>!w.prize_label||w.prize_label.length>120||!Number.isFinite(Number(w.prize_value))||Number(w.prize_value)<=0||Number(w.prize_value)>1000000))throw new Error("Every instant-win prize needs a description and a value greater than £0.");
    const instantPrizeCost=wins.reduce((sum,w)=>sum+roundPrizeDown(w.prize_value||0),0);
    const totalPrizeCost=Number((prizeValue+instantPrizeCost).toFixed(2));
    const assumptions={paymentFeePercent:Number(value?.payment_fee_percent??1.5),perOrderFee:Number(value?.per_order_fee??0.20),averageTicketsPerOrder:Number(value?.average_tickets_per_order??2),marketing:Number(value?.marketing_cost??84),operating:Number(value?.operating_cost??84),pawFundPercent:Number(value?.paw_fund_percent??5)};
    if(Object.values(assumptions).some(n=>!Number.isFinite(n)||n<0)||assumptions.averageTicketsPerOrder<1||assumptions.pawFundPercent>100||assumptions.paymentFeePercent>100)throw new Error("Check the editable fee, cost and Paw Fund assumptions.");
    const forecasts=[0.5,0.7,1].map(sellThrough=>{
      const tickets=Math.floor(ticketLimit*sellThrough),revenue=Number((tickets*ticketPrice).toFixed(2));
      const orders=Math.max(1,Math.ceil(tickets/assumptions.averageTicketsPerOrder));
      const fees=Number((revenue*assumptions.paymentFeePercent/100+orders*assumptions.perOrderFee).toFixed(2));
      const beforePaw=Number((revenue-totalPrizeCost-fees-assumptions.marketing-assumptions.operating).toFixed(2));
      const pawFund=Number((Math.max(0,beforePaw)*assumptions.pawFundPercent/100).toFixed(2));
      const profit=Number((beforePaw-pawFund).toFixed(2));
      return {sellThrough,tickets,revenue,fees,marketing:assumptions.marketing,operating:assumptions.operating,totalPrizeCost,pawFund,profit,margin:revenue?Number((profit/revenue*100).toFixed(1)):0};
    });
    const maximumGross=Number((ticketLimit*ticketPrice).toFixed(2));
    const viability=forecasts[1].profit<=0?"RED":forecasts[1].margin>=80?"GREEN":"AMBER";
    const breakEvenTickets=Math.min(ticketLimit,Math.ceil((totalPrizeCost+168)/(ticketPrice*(1-assumptions.paymentFeePercent/100)-assumptions.perOrderFee/assumptions.averageTicketsPerOrder)));
    Object.assign(plan,{maximumGross,mainPrizeCost:prizeValue,instantPrizeCost,totalPrizeCost,assumptions,forecasts,breakEvenTickets,viability,checkedAt:nowIso()});
    const pool=Array.from({length:ticketLimit},(_,i)=>i+1);
    for(let i=pool.length-1;i>0;i--){const bytes=crypto.getRandomValues(new Uint32Array(1));const j=bytes[0]%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
    await db.prepare("DELETE FROM pp_demo_instant_wins WHERE competition_key=?").bind(comp.competition_key).run();
    const winStatements=wins.map((w,i)=>db.prepare("INSERT INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,emoji,status) VALUES(?,?,?,?,?,'available')").bind(comp.competition_key,pool[i],w.prize_label,Number(w.prize_value||0),w.emoji||"🐾"));
    if(winStatements.length)await db.batch(winStatements);
    await db.prepare("UPDATE pp_demo_competitions SET title=?,prize=?,prize_value=?,ticket_price=?,ticket_limit=?,description=?,image_url=?,closing_date=?,rules=?,financial_json=? WHERE id=?").bind(title,prize,prizeValue,ticketPrice,ticketLimit,description,imageUrl,closingDate,rules,JSON.stringify(plan),id).run();
    const detail="EDITED COMPETITION FINANCIAL CHECK · "+viability+" at 70% against the 80% target margin. Main prize £"+prizeValue.toFixed(2)+"; instant-win prizes £"+instantPrizeCost.toFixed(2)+"; total prize commitment £"+totalPrizeCost.toFixed(2)+". Ticket £"+ticketPrice.toFixed(2)+"; cap "+ticketLimit+"; maximum gross £"+maximumGross.toFixed(2)+". "+forecasts.map(f=>Math.round(f.sellThrough*100)+"% sold ("+f.tickets+") £"+f.revenue.toFixed(2)+" revenue / £"+f.profit.toFixed(2)+" estimated profit / £"+f.pawFund.toFixed(2)+" Paw Fund").join("; ")+". Break-even "+breakEvenTickets+" tickets. Ticket allocation and forecasts recalculated. "+(closingDate?"Proposed closing date: "+closingDate+". ":"")+"Owner must approve. Demo only.";
    const approvalKey=comp.status==="artwork_pending"?"competition-artwork:"+comp.competition_key:"competition:"+comp.competition_key;
    await db.prepare("UPDATE pp_demo_approvals SET title=?,details=? WHERE approval_key=? AND status='pending'").bind(comp.status==="artwork_pending"?"Final artwork approval: "+title:"Approve demo competition proposal: "+title,detail,approvalKey).run();
    await event(db,"competition-edited:"+comp.competition_key+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner edited the proposal and saved its photo and financial details. It remains unpublished pending explicit approval.",{competitionKey:comp.competition_key,demoOnly:true});
  }
  else if(action==="instant_win_emoji") {
    const competitionKey=String(value?.competition_key||""),ticketNumber=Number(value?.ticket_number),emoji=String(value?.emoji||"").trim();
    if(!competitionKey||!Number.isInteger(ticketNumber)||ticketNumber<1||!emoji||emoji.length>12)throw new Error("Enter a valid ticket number and one animal-related emoji.");
    const comp=await db.prepare("SELECT status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
    if(!comp||comp.status!=="awaiting_owner_review")throw new Error("Prize icons can only be edited before a competition is published.");
    const result=await db.prepare("UPDATE pp_demo_instant_wins SET emoji=? WHERE competition_key=? AND ticket_number=? AND status='available'").bind(emoji,competitionKey,ticketNumber).run();
    if(result.meta?.changes!==1)throw new Error("That instant-win ticket could not be updated.");
    await event(db,"instant-win-icon:"+competitionKey+":"+ticketNumber+":"+Date.now(),"owner_edit","Owner","Competition Operations","Owner changed the animal icon for instant-win ticket #"+ticketNumber+".",{competitionKey,ticketNumber,emoji,demoOnly:true});
  }
  else if(action==="approval") {
    const id=Number(value?.id);
    const decision=value?.decision;
    if(!Number.isInteger(id)||id<=0||!["approved","rejected"].includes(decision)) throw new Error("Choose a valid approval decision.");
    const existing=await db.prepare("SELECT id,approval_key,category,title,status FROM pp_demo_approvals WHERE id=?").bind(id).first();
    if(!existing) throw new Error("That approval could not be found.");
    if(existing.status!=="pending") throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const proposal=await db.prepare("SELECT title,prize,prize_value,ticket_price,ticket_limit,image_url,status FROM pp_demo_competitions WHERE competition_key=?").bind(competitionKey).first();
      if(!proposal||proposal.status!=="artwork_pending") throw new Error("This competition is not waiting for final artwork approval.");
      if(!proposal.image_url) throw new Error("Creative Studio must add and save the competition artwork before final approval.");
      if(!proposal.title||!proposal.prize||Number(proposal.prize_value)<=0||Number(proposal.ticket_price)<=0||Number(proposal.ticket_limit)<=0) throw new Error("Complete all competition details before final approval.");
    }
    const decidedAt=nowIso();
    const eventKey="approval:"+id+":"+decision;
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_approvals SET status=?,decided_at=? WHERE id=? AND status='pending'").bind(decision,decidedAt,id),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_approvals WHERE id=? AND status=? AND decided_at=?")
        .bind(eventKey,"owner_approval","Owner",existing.category,"Owner "+decision+" the demo-only request: "+existing.title,JSON.stringify({approvalId:id,decision,demoOnly:true}),decidedAt,id,decision,decidedAt)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("That approval has already been decided.");
    if(decision==="approved"&&existing.category==="competition_proposal"){
      const competitionKey=existing.approval_key.slice("competition:".length);
      const proposal=await db.prepare("SELECT title FROM pp_demo_competitions WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).first();
      if(!proposal) throw new Error("This competition proposal is no longer awaiting review.");
      await db.prepare("UPDATE pp_demo_competitions SET status='artwork_pending',published_at=NULL WHERE competition_key=? AND status='awaiting_owner_review'").bind(competitionKey).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)").bind("competition-artwork:"+competitionKey,"competition_artwork","Final artwork approval: "+proposal.title,"The proposal has passed its initial review. Prepare the final image and customer-facing presentation in Creative Studio, save it, preview the finished competition, then give final approval. It remains hidden from the public website and excluded from sales and finance until this second approval. DEMO ONLY.","pending",decidedAt).run();
      await db.prepare("INSERT OR IGNORE INTO pp_demo_tasks(task_key,robot,title,status,priority,details,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").bind("creative-studio:"+competitionKey,"website","Prepare competition artwork and mobile preview","queued","high",proposal.title+" · Waiting for owner artwork preparation and final approval. Not published.",decidedAt,decidedAt).run();
      await event(db,"competition-artwork-stage:"+competitionKey,"owner_approval","Owner","Creative Studio","Initial proposal accepted. The competition has moved to artwork preparation and remains unpublished until final owner approval.",{competitionKey,demoOnly:true,approvalRequired:true});
    } else if(decision==="approved"&&existing.category==="competition_artwork"){
      const competitionKey=existing.approval_key.slice("competition-artwork:".length);
      const result=await db.prepare("UPDATE pp_demo_competitions SET status='owner_approved_demo',published_at=? WHERE competition_key=? AND status='artwork_pending'").bind(decidedAt,competitionKey).run();
      if(result.meta?.changes!==1) throw new Error("This competition has already moved on or is no longer awaiting final approval.");
      await createSocialPack(db,competitionKey,decidedAt);
      await db.prepare("UPDATE pp_demo_tasks SET status='completed',details=details||' · Owner gave final approval and the demo competition was published.',updated_at=? WHERE task_key=?").bind(decidedAt,"creative-studio:"+competitionKey).run();
      await event(db,"competition-published:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner gave final approval after artwork preparation. The fictional competition is now published in the demo storefront.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='scheduled_demo' WHERE campaign_key=? AND status='awaiting_content_approval'").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='approved_demo',updated_at=? WHERE campaign_key=? AND status='awaiting_owner_approval'").bind(decidedAt,campaignKey).run();
      await event(db,"social-approved:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner approved the exact demo content pack. Posts are queued for the mock feed; no external platform will be contacted.",{campaignKey,demoOnly:true});
    } else if(decision==="rejected"&&(existing.category==="competition_proposal"||existing.category==="competition_artwork")){
      const prefix=existing.category==="competition_artwork"?"competition-artwork:":"competition:";
      const competitionKey=existing.approval_key.slice(prefix.length);
      await db.prepare("UPDATE pp_demo_competitions SET status='rejected',published_at=NULL WHERE competition_key=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(competitionKey).run();
      await db.prepare("UPDATE pp_demo_approvals SET status='rejected',decided_at=? WHERE approval_key=? AND status='pending'").bind(decidedAt,existing.category==="competition_artwork"?"competition:"+competitionKey:"competition-artwork:"+competitionKey).run();
      await event(db,"competition-rejected:"+competitionKey,"owner_approval","Owner","Competition Operations","Owner rejected the fictional competition at its current approval stage. It was not published.",{competitionKey,demoOnly:true});
    } else if(decision==="approved"&&existing.category==="social_content_pack"){
      const campaignKey=existing.approval_key.slice("social:".length);
      await db.prepare("UPDATE pp_demo_campaigns SET status='rejected' WHERE campaign_key=?").bind(campaignKey).run();
      await db.prepare("UPDATE pp_demo_posts SET status='rejected',updated_at=? WHERE campaign_key=?").bind(decidedAt,campaignKey).run();
      await event(db,"social-rejected:"+campaignKey,"owner_approval","Owner","Social Media Studio","Owner rejected the demo content pack. Nothing was published in the mock feed.",{campaignKey,demoOnly:true});
    }
    return s;
  }
  else if(action==="paw_contribution") {
    const amount=Number(value);
    if(!Number.isFinite(amount)||amount<=0) throw new Error("Enter a contribution greater than £0.");
    const rounded=Math.round(amount*100)/100;
    if(typeof requestId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) throw new Error("Please retry the Paw Fund contribution.");
    const eventKey="manual-paw-fund:"+requestId;
    const alreadyRecorded=await db.prepare("SELECT id FROM pp_demo_events WHERE event_key=?").bind(eventKey).first();
    if(alreadyRecorded) return s;
    const current=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
    const expectedState=current?.state_json;
    if(expectedState!==JSON.stringify(s)) throw new Error("The demo figures changed. Refresh the dashboard and try again.");
    const available=Math.max(0,Math.round(Number(s.operatingResult||0)*100)/100);
    if(rounded>available) throw new Error("That is more than the available simulated profit. You can contribute up to "+available.toFixed(2)+".");
    s.operatingResult=Math.round((available-rounded)*100)/100;
    s.pawFund=Math.round((Number(s.pawFund||0)+rounded)*100)/100;
    s.manualPawFund=Math.round((Number(s.manualPawFund||0)+rounded)*100)/100;
    s.lastPawContributionRequestId=requestId;
    const recordedAt=nowIso();
    const results=await db.batch([
      db.prepare("UPDATE pp_demo_state SET state_json=?,updated_at=? WHERE id=1 AND state_json=?").bind(JSON.stringify(s),recordedAt,expectedState),
      db.prepare("INSERT OR IGNORE INTO pp_demo_events(event_key,event_type,actor,target,message,payload_json,created_at) SELECT ?,?,?,?,?,?,? FROM pp_demo_state WHERE id=1 AND json_extract(state_json,'$.lastPawContributionRequestId')=?")
        .bind(eventKey,"paw_fund_contribution","Owner","Mission Paw Fund","Owner added £"+rounded.toFixed(2)+" from simulated operating profit to Mission Paw Fund.",JSON.stringify({amount:rounded,source:"manual_profit_contribution",demoOnly:true}),recordedAt,requestId)
    ]);
    if(results[0]?.meta?.changes!==1) throw new Error("The demo figures changed before the contribution was recorded. Refresh and try again.");
    return s;
  }
  else if(action==="create_extra_competition") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start the demo before creating an extra competition draft.");
    const created=await ensureNextCompetitionDraft(db,s,true);
    if(!created) throw new Error("An extra competition draft could not be created. Check the competition queue.");
    await event(db,"owner-extra-competition:"+created,"owner_control","Owner","Competition Operations","Owner requested one additional competition draft.",{competitionKey:created,demoOnly:true});
  }
  else if(action==="visit") s.lastVisitAt=nowIso();
  else if(action==="advance") {
    if(!s.ownerStarted || s.status!=="running") throw new Error("Start or resume the demo before advancing simulated time.");
    return await demoTick(db,"manual");
  }
  else if(action==="reset") {
    await db.prepare("DELETE FROM pp_demo_withdrawals").run();await db.prepare("DELETE FROM pp_demo_robot_controls").run();await db.prepare("DELETE FROM pp_demo_events").run();await db.prepare("DELETE FROM pp_demo_tasks").run();await db.prepare("DELETE FROM pp_demo_approvals").run();await db.prepare("DELETE FROM pp_demo_winners").run();await db.prepare("DELETE FROM pp_demo_orders").run();await db.prepare("DELETE FROM pp_demo_customers").run();await db.prepare("DELETE FROM pp_demo_entries").run();await db.prepare("DELETE FROM pp_demo_posts").run();await db.prepare("DELETE FROM pp_demo_campaigns").run();await db.prepare("DELETE FROM pp_demo_instant_wins").run();await db.prepare("DELETE FROM pp_demo_competitions").run();await db.prepare("DELETE FROM pp_demo_state").run();
    const fresh=await getState(db);
    fresh.competitionCreationPaused=true;fresh.ownerStarted=false;fresh.status="paused";fresh.startedAt=null;fresh.lastTickAt=null;fresh.trialEndsAt=null;
    await saveState(db,fresh);
    await event(db,"seed:zero-start:"+Date.now(),"system","Business Director","All departments","The demo has been reset to zero. Press Start demo to prepare your first pre-made competition for owner approval.",{demo:true,zeroStart:true,competitionCreationPaused:true});
    return fresh;
  } else throw new Error("Unsupported demo control.");
  await saveState(db,s);
  await event(db,"control:"+action+":"+Date.now(),"owner_control","Owner","Demo Business","Owner changed demo setting: "+action,{value});
  return s;
}
export function demoBusinessPage() {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#173F38"><title>Paws &amp; Prizes | Demo Business HQ</title>
<style>
:root{color-scheme:dark;--bg:#12342F;--panel:#173F38;--line:#315F56;--blue:#70B7AA;--cyan:#B9DCD1;--gold:#D6B15C;--text:#FFF9EC;--muted:#D2DFD5;--green:#8bd5ad;--amber:#f2d18b}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -15%,#123c67 0,#173F38 48%,#040b15 100%);color:var(--text);font:14px/1.5 system-ui,-apple-system,Segoe UI,Arial}.wrap{max-width:1450px;margin:auto;padding:16px}.top,.between,.controls,.robot{display:flex;align-items:center;justify-content:space-between;gap:10px}.top{margin-bottom:15px}.brand{font-weight:900;letter-spacing:1px}.brand small{display:block;color:var(--gold);font-size:10px}.pill{border:1px solid #267b5d;background:#09271f;color:#8df0c5;border-radius:99px;padding:7px 11px;font-size:10px;font-weight:900}.warning{border:1px solid #8c692d;background:#2b2418;color:#ffe2a4;padding:12px;border-radius:12px;margin-bottom:13px;font-size:12px}.hero,.panel,.metric{border:1px solid var(--line);background:linear-gradient(145deg,#0d2038,#091729);border-radius:15px;padding:15px}.hero{background:linear-gradient(115deg,#102d4b,#0a1a30 62%,#102943);margin-bottom:13px}.eyebrow{color:var(--cyan);font-size:10px;font-weight:800;letter-spacing:2px}h1{font-size:clamp(24px,4vw,36px);margin:4px 0}.muted,small{color:var(--muted)}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}.metric span{font-size:10px;color:var(--muted);text-transform:uppercase}.metric strong{display:block;font-size:clamp(20px,3vw,28px);margin:5px 0}.cols{display:grid;grid-template-columns:1.05fr .95fr;gap:12px}.panel h2{font-size:16px;margin:0 0 10px}.robot{justify-content:flex-start;padding:10px 0;border-top:1px solid #1a3550}.robot:first-of-type{border:0}.avatar{width:38px;height:38px;border-radius:12px;background:#153654;display:grid;place-items:center;font-size:20px;flex-shrink:0;overflow:hidden}.avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block}.robot .info{flex:1;min-width:0}.robot b{font-size:12px}.robot small{display:block;font-size:10px}.role-details{margin-top:5px;font-size:10px;color:#b9cde2}.role-details summary{cursor:pointer;color:#78d8ff;font-weight:700;padding:3px 0}.role-details h4{font-size:10px;color:#f4d38b;margin:9px 0 3px}.role-details ul{margin:3px 0 5px;padding-left:17px}.role-details li{margin:3px 0}.role-tier{padding:7px 8px;border:1px solid #254663;border-radius:8px;margin:5px 0;background:#091a2d}.role-tier strong{display:block;margin-bottom:3px}.status{font-size:9px;color:#8df0c5;background:#103b31;padding:4px 7px;border-radius:99px}.feed{display:grid;gap:8px}.event{padding:9px 10px;border:1px solid #1a3b5b;background:#0a1b30;border-radius:10px;font-size:11px;color:#b6cce0}.event b{display:block;color:#eff7ff}.btn,select{background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px 11px;border-radius:9px;font-weight:700}.btn.primary{background:linear-gradient(135deg,#f7d98e,#b98534);color:#17202b;border-color:var(--gold)}.btn:disabled{opacity:.5}.controls{justify-content:flex-start;flex-wrap:wrap;margin-top:12px}
.fine{font-size:10px;color:#829bb4;margin-top:12px}
@keyframes robotFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes corePulse{0%,100%{box-shadow:0 0 0 0 #70B7AA33,0 0 18px #70B7AA22}50%{box-shadow:0 0 0 12px #70B7AA00,0 0 30px #70B7AA77}}
@keyframes signalTravel{0%{stroke-dashoffset:100;opacity:.2}50%{opacity:1}100%{stroke-dashoffset:0;opacity:.2}}
@keyframes nodeBlink{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes dataGlow{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 16px #B9DCD188}}
.website-screen{margin:12px 0;overflow:hidden}.site-preview-shell{border:1px solid #315879;border-radius:13px;overflow:hidden;background:#f7f5ef;color:#203047}.site-preview-nav{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 15px;background:#fff;color:#18324b;font-size:11px;font-weight:900;letter-spacing:.5px}.site-preview-nav span{font-size:8px;color:#52667b;letter-spacing:0}.site-preview-hero{padding:18px 17px;background:linear-gradient(115deg,#e8f2ec,#f7ead8);color:#203047}.site-preview-hero .eyebrow{color:#557b68}.site-preview-hero h2{font-size:clamp(19px,3vw,27px);max-width:540px;margin:6px 0}.site-preview-hero p{font-size:11px;color:#536477;margin:0 0 10px}.site-preview-tag{display:inline-block;border:1px solid #b5c6bb;background:#e8f1e9;color:#315d48;border-radius:99px;padding:5px 8px;font-size:8px;font-weight:900;letter-spacing:.5px}.site-preview-content{padding:14px}.site-preview-content h3{font-size:16px;color:#203047}.site-preview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.site-comp-card{background:#fff;border:1px solid #e0e5e2;border-radius:11px;overflow:hidden;color:#203047;min-width:0}.site-comp-art{height:74px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#fff8e9,#dcebe3);font-size:34px}.site-comp-body{padding:10px}.site-comp-body strong{display:block;font-size:12px;line-height:1.3}.site-comp-body p{font-size:10px;color:#637184;margin:5px 0}.site-comp-meta{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:8px;padding-top:7px;border-top:1px solid #edf0ed;font-size:9px;color:#536477}.site-comp-state{display:inline-block;border-radius:99px;padding:4px 6px;background:#fff0d8;color:#80551b;font-size:8px;font-weight:900}.site-comp-state.approved{background:#e2f3e9;color:#286345}.site-comp-state.rejected{background:#fbe7e7;color:#963d3d}.site-preview-empty{grid-column:1/-1;padding:18px;text-align:center;border:1px dashed #c7d3cb;border-radius:9px;color:#637184;font-size:11px}.site-preview-price{font-weight:900;color:#244c3d}.site-preview-foot{font-size:8px;color:#7a8793;margin-top:7px}@media(max-width:480px){.site-preview-nav span{display:none} .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.site-preview-hero{padding:15px}.site-comp-art{height:58px}}.network{position:relative;overflow:hidden;min-height:240px;background:radial-gradient(ellipse at center,#123455 0,#091a2d 60%,#071526 100%);border:1px solid #315F56;border-radius:15px;padding:15px;margin:12px 0}
.network:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#28527422 1px,transparent 1px),linear-gradient(90deg,#28527422 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(to bottom,black,transparent)}
.network-head{position:relative;z-index:1;display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:14px}
.network-stage{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:stretch;padding:12px 8px 20px;background:linear-gradient(180deg,#0a1c2d55 0%,#0b2036aa 72%,#071321dd 100%);border:1px solid #28527488;border-radius:14px;box-shadow:inset 0 -22px 35px #020b16aa}
.net-node{--bot-accent:#53c8f2;position:relative;min-width:0;min-height:150px;text-align:center;border:1px solid color-mix(in srgb,var(--bot-accent) 60%,#17334a);background:linear-gradient(155deg,#142e48f2,#081727f5);border-radius:14px 14px 9px 9px;padding:10px 9px 12px;box-shadow:inset 0 1px #ffffff12,0 12px 22px #0005;animation:nodeBlink 3.2s ease-in-out infinite;transition:border-color .25s,transform .25s,box-shadow .25s;overflow:hidden}
.net-node:before{content:"";position:absolute;left:10%;right:10%;bottom:5px;height:5px;border-radius:5px;background:linear-gradient(90deg,#183d58,var(--bot-accent),#183d58);box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 65%,transparent)}
.net-node:after{content:"";display:block;height:34px;margin:8px 2px 0;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#275778);border-radius:6px;background:linear-gradient(90deg,#071a2b,#102f49 48%,#071a2b);box-shadow:inset 0 0 16px color-mix(in srgb,var(--bot-accent) 25%,transparent),0 0 10px #020b16}
.net-node.working{transform:translateY(-3px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 38%,transparent),inset 0 1px #ffffff22}
.net-node:nth-child(2n){animation-delay:.7s}.net-node:nth-child(3n){animation-delay:1.3s}
.net-avatar{width:48px;height:48px;margin:0 auto 5px;display:flex;align-items:center;justify-content:center;font-size:30px;border:1px solid color-mix(in srgb,var(--bot-accent) 55%,#24415a);border-radius:15px 15px 11px 11px;background:radial-gradient(circle at 50% 20%,color-mix(in srgb,var(--bot-accent) 30%,#17334a),#081827 76%);animation:robotFloat 2.8s ease-in-out infinite;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--bot-accent) 50%,transparent))}
.net-node b{display:block;width:100%;font-size:10px;line-height:1.25;color:#f1f8ff;white-space:normal;overflow-wrap:anywhere;margin:2px auto 3px;padding:4px 3px;border:1px solid color-mix(in srgb,var(--bot-accent) 50%,#24415a);border-radius:5px;background:#061625;box-shadow:inset 0 0 10px color-mix(in srgb,var(--bot-accent) 12%,transparent)}
.net-node small{display:block;font-size:8px;color:#79dfbd}.net-node.working{border-color:var(--bot-accent);box-shadow:0 0 18px color-mix(in srgb,var(--bot-accent) 32%,transparent)}.net-node.queued{border-style:dashed;opacity:.88}.net-node.completed{border-color:#55b98a}.net-task{color:#d0e4f4!important;white-space:normal;overflow-wrap:anywhere;line-height:1.3;margin-top:4px!important}.net-duty{display:block;color:#80a9c6!important;font-size:7px!important;text-transform:uppercase;letter-spacing:.5px;margin-top:3px}
.net-node:nth-child(1){--bot-accent:#9a8cff}.net-node:nth-child(2){--bot-accent:#ffbf69}.net-node:nth-child(3){--bot-accent:#70d6b2}.net-node:nth-child(4){--bot-accent:#ff8f9b}.net-node:nth-child(5){--bot-accent:#8bc8ff}.net-node:nth-child(6){--bot-accent:#f3a7e8}.net-node:nth-child(7){--bot-accent:#75dfdf}.net-node:nth-child(8){--bot-accent:#f2d16d}.net-node:nth-child(9){--bot-accent:#a6db83}.net-node:nth-child(10){--bot-accent:#ffad7a}.net-node:nth-child(11){--bot-accent:#8fbcff}.net-node:nth-child(12){--bot-accent:#d3a5ff}
.net-core{position:relative;z-index:2;width:116px;margin:12px auto 0;border:1px solid #3d9ad0;border-radius:15px;background:#102f4c;padding:10px;text-align:center;animation:corePulse 2.4s infinite}
.net-core strong{display:block;font-size:10px}.net-core span{font-size:8px;color:#8ddcff}
.signal{position:absolute;left:7%;right:7%;top:54%;width:86%;height:40px;z-index:0;overflow:visible}
.signal path{fill:none;stroke:#4acbff;stroke-width:2;stroke-dasharray:7 12;animation:signalTravel 2.8s linear infinite}
.metric strong.updated{animation:dataGlow .9s ease}

/* Mission-control room treatment */
.network{min-height:500px;padding:16px;background:radial-gradient(ellipse at 50% 0%,#1d5276 0,#102d49 38%,#071727 100%);box-shadow:inset 0 0 65px #020b16aa,0 14px 32px #0004}
.network:before{background-image:linear-gradient(#5eb8e622 1px,transparent 1px),linear-gradient(90deg,#5eb8e622 1px,transparent 1px);background-size:34px 34px;opacity:.55}
.network:after{content:"";position:absolute;left:0;right:0;bottom:0;height:23%;background:linear-gradient(180deg,#0a2030aa,#06111eee);border-top:1px solid #2c6684;transform:perspective(220px) rotateX(8deg);transform-origin:bottom;pointer-events:none}
.network-head{padding:11px 13px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(110deg,#0b263eeF,#174765eF);box-shadow:0 0 24px #29b9ff20}
.network-head b{font-size:14px;letter-spacing:.3px;color:#e7f8ff}
.network-stage{gap:14px;perspective:900px}
.net-node{z-index:1;min-height:142px;padding:12px 10px 10px;background:linear-gradient(155deg,#17415fee 0%,#0b2239f5 68%,#071a2cf5 100%);border:1px solid #39789a;border-radius:14px;box-shadow:inset 0 1px #ffffff18,0 12px 20px #0005;overflow:hidden}
.net-node:after{height:34px;margin-top:12px;border:1px solid #3b8db3;border-radius:6px;background:repeating-linear-gradient(90deg,transparent 0 13px,#2aa9dc22 14px 15px),linear-gradient(90deg,#061522,#174765 48%,#061522);box-shadow:inset 0 0 16px #23baff44,0 0 12px #1fa9e522}
.net-node:before{bottom:5px;width:35px;height:4px;background:#5eb6d8;box-shadow:0 0 8px #3bc6ff88}
.net-node.working{border-color:#69d8ff;box-shadow:0 0 25px #20bfff55,inset 0 1px #ffffff22}
.net-avatar{font-size:31px;margin-right:7px;filter:drop-shadow(0 0 9px #72dcff88)}
.net-node b{font-size:11px;color:#f0faff}
.net-node small{font-size:9px}
.net-task{display:block;margin-top:4px;max-width:100%}
.net-core{width:min(250px,80%);padding:13px 18px;margin:18px auto 2px;border-color:#62cfff;background:linear-gradient(120deg,#123b59,#0b233a);box-shadow:0 0 30px #21baff35}
.hq-wall{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0 14px;padding:10px;border:1px solid #39789a;border-radius:12px;background:linear-gradient(120deg,#061522ee,#123653ee);box-shadow:inset 0 0 20px #1e9bd522,0 8px 18px #0004}
.hq-wall-item{min-width:0;padding:7px 8px;border:1px solid #245474;border-radius:8px;background:#0b2136;color:#91b9d1}
.hq-wall-item span{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.7px}
.hq-wall-item strong{display:block;margin-top:4px;font-size:13px;color:#dff7ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:600px){.network{min-height:0;padding:10px}.network-head{align-items:flex-start}.network-head b{font-size:12px}.network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.net-node{min-height:132px;padding:9px 8px}.net-avatar{font-size:27px}.hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px}.hq-wall-item strong{font-size:12px}.net-core{margin-top:14px}}
@media(min-width:1100px){.network{padding:22px}.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.net-node{min-height:156px;padding:14px}.net-avatar{font-size:36px}.net-node b{font-size:12px}.hq-wall{gap:12px;padding:14px}.hq-wall-item{padding:10px 12px}.hq-wall-item span{font-size:9px}.hq-wall-item strong{font-size:16px}}

.robot .avatar{animation:robotFloat 3s ease-in-out infinite}
@media(max-width:760px){.network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.network{padding:11px}.net-node{min-height:105px;padding:8px 7px}.net-avatar{font-size:21px}.net-node b{font-size:9px;max-width:calc(100% - 32px)}.signal{top:60%}}@media(max-width:390px){.network-stage{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.net-node,.net-avatar,.net-core,.signal path,.robot .avatar,.metric strong.updated{animation:none!important;transition:none!important}}.list{font-size:11px;color:#bdd1e5;padding:8px 0;border-top:1px solid #1a3550}.list:first-of-type{border:0}@media(max-width:760px){.metrics{grid-template-columns:repeat(2,1fr)}.cols{grid-template-columns:1fr}.wrap{padding:12px}.top{align-items:flex-start}.top .controls{margin:0}}

/* Paws & Prizes responsive mission-control shell: portrait phone / panoramic desktop */
body{background:radial-gradient(ellipse at 50% -10%,#194d78 0,#07182d 48%,#030914 100%)}
.wrap{max-width:1600px;padding:18px 22px 34px}
.top{position:sticky;top:0;z-index:20;padding:12px 18px;margin:0 -22px 16px;background:linear-gradient(100deg,#07172beF,#102e4eef);border-bottom:1px solid #347eae;box-shadow:0 8px 28px #0007;backdrop-filter:blur(16px)}
.brand{font-size:20px;letter-spacing:.2px}.brand small{font-size:10px;color:#8edfff;letter-spacing:1.5px}
.top:after{content:"HQ   ◈   COMPETITIONS   ◈   ANALYTICS   ◈   TEAM   ◈   PAW FUND   ◈   SETTINGS";color:#c4eaff;font-size:10px;font-weight:900;letter-spacing:1px;margin:auto}
.top .controls{margin-left:auto}
.hero{position:relative;overflow:hidden;border-color:#3389c5;background:linear-gradient(115deg,#0d3156,#10284a 56%,#251e50);box-shadow:0 0 28px #168dff35,inset 0 1px #ffffff22;padding:20px 22px}
.hero:after{content:"🐾";position:absolute;right:24px;top:4px;font-size:68px;color:#55d8ff;opacity:.15;text-shadow:0 0 25px #28aaff}
.hero h1{font-size:clamp(24px,3vw,34px)}
.metrics{gap:10px}.metric{border-color:#2d6e9a;background:linear-gradient(145deg,#102e4d,#081b31);box-shadow:inset 0 1px #ffffff15,0 8px 20px #0003}.metric strong{color:#e9faff}
.network{border:1px solid #3988b5;box-shadow:inset 0 0 80px #061020aa,0 14px 32px #0005}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.net-node{min-height:170px;border-radius:17px 17px 9px 9px;background:linear-gradient(155deg,#19466a,#0a1d34 75%);box-shadow:0 12px 25px #0008,inset 0 1px #ffffff25}
.net-avatar{width:66px;height:66px;font-size:42px;border-radius:22px 22px 15px 15px;background:radial-gradient(circle at 50% 20%,#4f91bd,#102e4b 76%)}
.net-node b{font-size:12px;padding:6px 4px;border-radius:7px;box-shadow:0 0 12px color-mix(in srgb,var(--bot-accent) 30%,transparent)}
.net-node:after{height:42px;background:repeating-linear-gradient(90deg,transparent 0 18px,#35c8ff22 19px 20px),linear-gradient(90deg,#061522,#1a5276 48%,#061522);box-shadow:inset 0 0 20px #23baff55,0 0 15px #1fa9e544}
.hq-wall{padding:15px;gap:12px;background:linear-gradient(110deg,#06182bea,#123d5eee);box-shadow:0 0 25px #26baff25}
.hq-wall-item{padding:12px;border-color:#347ca6;background:#061a2c}.hq-wall-item strong{font-size:18px;color:#5de2ff}
.panel{border-color:#285f86;box-shadow:0 10px 25px #0003,inset 0 1px #ffffff12}
.site-preview-shell{box-shadow:0 8px 25px #0004}
.mobile-bottom-nav{display:none}
.desktop-alert-strip{display:none}
@media(min-width:1100px){
 .wrap{padding-left:28px;padding-right:28px}
 .top:after{display:block;text-align:center}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
 .network{min-height:680px;padding:22px}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;padding:22px 18px 30px}
 .net-node{min-height:185px}
 .net-avatar{width:76px;height:76px;font-size:48px}
 .cols{grid-template-columns:1.1fr .9fr}
}
@media(max-width:760px){
 body{padding-bottom:76px}
 .wrap{padding:0 12px 24px}
 .top{margin:0 -12px 12px;padding:13px 14px}
 .top:after{display:none}
 .brand{font-size:16px}.brand small{font-size:8px}
 .top .controls .btn{display:none}
 .warning{font-size:10px;padding:9px;margin-bottom:9px}
 .hero{padding:15px;border-radius:16px;margin-bottom:10px}
 .hero h1{font-size:22px}
 .hero:after{font-size:48px;right:12px}
 .hero .controls{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}.hero .controls .btn{display:block!important;width:100%;min-width:0}.hero .controls #reset{grid-column:1/-1;background:linear-gradient(135deg,#7b2534,#4d1722);border:1px solid #e28b9a;color:#fff;font-weight:900;min-height:44px}
 .metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}
 .metric{padding:10px;border-radius:12px}
 .metric span{font-size:8px;letter-spacing:.3px}
 .metric strong{font-size:19px;margin:3px 0}
 .network{padding:11px;margin:10px 0;border-radius:17px;min-height:0}
 .network-head{margin-bottom:9px;padding:9px}
 .network-head b{font-size:11px}
 .network-stage{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:9px 7px 14px}
 .net-node{min-height:142px;padding:9px 7px}
 .net-avatar{width:54px;height:54px;font-size:34px}
 .net-node b{font-size:10px}
 .net-node small{font-size:8px}
 .hq-wall{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px;margin:8px 0}
 .hq-wall-item{padding:8px}.hq-wall-item span{font-size:7px}.hq-wall-item strong{font-size:14px}
 .net-core{margin-top:10px}
 .cols{grid-template-columns:1fr;gap:9px}
 .panel{padding:12px;border-radius:14px}
 .website-screen{margin:9px 0}
 .site-preview-nav{padding:9px}.site-preview-hero{padding:13px}
 .site-preview-content{padding:10px}
 .site-preview-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .mobile-bottom-nav{position:fixed;z-index:50;display:grid;grid-template-columns:repeat(4,1fr);left:0;right:0;bottom:0;padding:8px 5px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#0b2341f5,#061329f8);border-top:1px solid #3286b5;box-shadow:0 -8px 28px #0008;backdrop-filter:blur(16px)}
 .mobile-bottom-nav a{color:#b8d8f1;text-decoration:none;text-align:center;font-size:9px;font-weight:800;padding:5px 2px}
 .mobile-bottom-nav a span{display:block;font-size:19px;line-height:1.3;color:#63d9ff}
 .mobile-bottom-nav a:active{color:#fff}
}
@media(max-width:390px){
 .metric strong{font-size:17px}
 .net-node{min-height:132px}
 .net-avatar{width:48px;height:48px;font-size:30px}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}

/* Phone HQ: fit the essential command view into one compact screen */
.phone-alert{display:none}
.phone-overview{display:none}
@media(max-width:760px){
 .phone-alert{display:flex;align-items:center;gap:9px;margin:8px 0;padding:9px 11px;border:1px solid #ed9ec8;border-radius:13px;background:linear-gradient(100deg,#ffe4f0,#ffd0e5);color:#26162b;box-shadow:0 4px 16px #0004}
 .phone-alert .bell{font-size:23px;flex:0 0 auto}
 .phone-alert .alert-copy{min-width:0;flex:1}
 .phone-alert strong{display:block;font-size:12px;line-height:1.2}
 .phone-alert small{display:block;color:#68445c;font-size:9px;line-height:1.2;margin-top:2px}
 .phone-alert a{background:#4c22bd;color:white;text-decoration:none;font-size:10px;font-weight:900;padding:8px 11px;border-radius:9px;white-space:nowrap}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:8px 0}
 .phone-overview article{min-width:0;text-align:center;padding:8px 3px;border:1px solid #2874a3;border-radius:10px;background:linear-gradient(145deg,#102d4b,#07182c);box-shadow:inset 0 1px #ffffff18}
 .phone-overview span{display:block;font-size:7px;color:#9bc9e5;text-transform:uppercase;letter-spacing:.2px;white-space:nowrap}
 .phone-overview strong{display:block;font-size:13px;line-height:1.25;color:#f4fbff;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .metrics{display:none}
 .hero{margin-bottom:8px;padding:11px 13px}
 .hero .eyebrow{font-size:8px;letter-spacing:1px}
 .hero h1{font-size:17px;margin:1px 0}
 .hero .muted{font-size:9px}
 .hero:after{font-size:34px;top:0;right:9px}
 .network{margin:8px 0;padding:8px 8px 10px;min-height:0}
 .network-head{margin-bottom:6px;padding:6px 8px}
 .network-head .eyebrow{font-size:7px;letter-spacing:1px}
 .network-head b{font-size:10px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:6px 5px 10px}
 .net-node{min-height:93px;padding:5px 4px 7px;border-radius:10px}
 .net-avatar{width:36px;height:36px;font-size:24px;margin-bottom:2px;border-radius:12px}
 .net-node b{font-size:8px;line-height:1.1;padding:3px 2px;margin:1px auto 2px}
 .net-node small{font-size:7px;line-height:1.15}
 .net-duty{font-size:6px!important;margin-top:1px}
 .net-task{font-size:7px!important;line-height:1.1;margin-top:2px!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{display:none}
 .net-core{display:none}
 .network .signal{display:none}
 .network-head #networkPulse{font-size:7px;padding:4px 6px}
 .mobile-bottom-nav a span{font-size:17px}
 .website-screen{margin-top:10px}
}

/* OWNER-FACING HQ REDESIGN: compact command strip and individual robot workstations. */
:root{--gold:#f6d45f;--blue:#2b9fe8}
.wrap{max-width:1600px;padding:clamp(9px,1.5vw,18px)}
.top{margin-bottom:8px}
.warning{padding:8px 11px;margin-bottom:8px;font-size:10px}
.hero{padding:11px 14px;margin-bottom:8px;border-color:#7b6a38;background:linear-gradient(105deg,#173957,#205249 65%,#3a321d)}
.hero h1{font-size:clamp(19px,2.4vw,27px);margin:2px 0}
.metrics{gap:7px;margin:8px 0}
.metric{padding:9px 11px;border-radius:12px}
.metric span{font-size:9px}.metric strong{font-size:clamp(17px,2vw,23px);margin:2px 0}
.network{min-height:0;padding:10px;margin:8px 0;background:radial-gradient(ellipse at 50% 0%,#1b5275,#0a2037 65%,#071321);border-color:#5c8ba0}
.network-head{margin-bottom:7px;padding:7px 9px}
.network-head b{font-size:13px}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:8px}
.net-node{min-height:118px;padding:7px 6px 9px;border-radius:12px}
.net-avatar{width:43px;height:43px;margin:0 auto 3px;border-radius:13px;background:linear-gradient(145deg,#d6e9f5,#739ab8 55%,#1c4567);border:2px solid var(--bot-accent);font-size:0;position:relative;filter:drop-shadow(0 3px 8px #0008)}
.net-avatar:before{content:"";position:absolute;left:9px;right:9px;top:9px;height:24px;border-radius:9px 9px 12px 12px;background:linear-gradient(145deg,#edf8ff,#9abbd1);border:1px solid #dff5ff}
.net-avatar:after{content:"•  •";position:absolute;left:0;right:0;top:12px;text-align:center;letter-spacing:3px;font-size:14px;font-weight:1000;color:#123653;text-shadow:0 8px 0 #123653}
.net-node b{font-size:9px;padding:3px 2px;margin:2px auto}
.net-node small{font-size:8px}
.net-duty{font-size:6px!important;margin-top:2px}
.net-task{font-size:8px!important;line-height:1.15}
.net-node:after{height:15px;margin-top:5px}
.net-node:before{height:3px}
.net-core{display:none}
.hq-wall{margin:7px 0;padding:6px;gap:5px}
.hq-wall-item{padding:5px 6px}.hq-wall-item strong{font-size:11px}
.cols{gap:8px}
.panel{padding:11px;border-radius:12px}
.panel h2{font-size:14px;margin-bottom:7px}
.robot{padding:7px 0}
.fine{font-size:9px;margin-top:7px}
@media(max-width:700px){
 .wrap{padding:7px 8px 84px}
 .top{gap:5px;margin-bottom:6px}
 .brand{font-size:13px}.brand small{font-size:8px}
 .top .controls{gap:5px}.top .btn{padding:7px 8px;font-size:10px}
 .warning{font-size:9px;padding:6px 8px;margin-bottom:6px}
 .hero{padding:8px 10px;margin-bottom:6px}.hero h1{font-size:18px}
 .eyebrow{font-size:8px;letter-spacing:1px}
 .metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:6px 0}
 .metric{padding:7px 6px;border-radius:9px}
 .metric span{font-size:7px;line-height:1.15;display:block}
 .metric strong{font-size:14px;margin:2px 0;white-space:nowrap}
 .network{padding:7px;margin:6px 0;border-radius:12px}
 .network-head{padding:5px 6px;margin-bottom:5px}.network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:5px}
 .net-node{min-height:96px;padding:5px 4px 7px;border-radius:9px}
 .net-avatar{width:34px;height:34px;border-radius:10px}
 .net-avatar:before{left:7px;right:7px;top:7px;height:19px;border-radius:7px 7px 9px 9px}
 .net-avatar:after{top:9px;font-size:11px;letter-spacing:2px;text-shadow:0 6px 0 #123653}
 .net-node b{font-size:8px;line-height:1.1;padding:2px 1px}
 .net-node small{font-size:7px}
 .net-duty{font-size:5px!important;letter-spacing:0}
 .net-task{font-size:7px!important;line-height:1.05;margin-top:2px!important}
 .net-node:after{height:9px;margin-top:3px}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:4px;margin:5px 0}
 .hq-wall-item{padding:4px}.hq-wall-item span{font-size:6px;letter-spacing:0}.hq-wall-item strong{font-size:9px}
 .cols{grid-template-columns:1fr;gap:7px}
 .panel{padding:9px;margin:7px 0}
 .panel h2{font-size:12px}
 .mobile-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;justify-content:space-around;gap:3px;padding:7px 4px calc(7px + env(safe-area-inset-bottom));background:#173F38f2;border-top:1px solid #34516c;backdrop-filter:blur(12px)}
 .mobile-bottom-nav a{font-size:9px;display:flex;flex-direction:column;align-items:center;gap:2px}
}
@media(max-width:370px){.net-node{min-height:91px}.net-task{display:none}.metric strong{font-size:12px}}

/* Owner-facing robot room: the team is the main attraction, not another long report. */
.net-avatar{width:60px;height:65px;margin:0 auto 4px;background:transparent;border:0;box-shadow:none;filter:drop-shadow(0 4px 6px #0008)}
.net-avatar:before,.net-avatar:after{display:none}
.net-avatar svg,.net-avatar img{width:100%;height:100%;overflow:visible;object-fit:contain;border-radius:inherit;display:block;animation:botBob 2.8s ease-in-out infinite}
.net-node:nth-child(2n) .net-avatar svg{animation-delay:-1.2s}
@keyframes botBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.net-node{display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
.net-node b{margin:2px auto 3px}
.net-node .net-status{font-weight:800;color:var(--bot-accent);font-size:8px}
.net-node .net-task{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;min-height:2.2em}
@media(max-width:700px){
 .wrap{padding:5px 7px 80px}
 .top{padding:7px 9px;margin:0 -7px 5px}
 .brand{font-size:12px}.brand small{font-size:7px}
 .warning{padding:5px 7px;margin-bottom:5px;font-size:8px}
 .hero{padding:6px 9px;margin-bottom:5px}
 .hero h1{font-size:15px;margin:0 0 2px}
 .hero .eyebrow{font-size:7px}
 .hero .muted,.hero .fine{font-size:8px;margin:1px 0}
 .hero .controls{display:none}
 .phone-alert{margin:5px 0;padding:6px 8px;min-height:38px}
 .phone-alert .alert-copy strong{font-size:10px}
 .phone-alert .alert-copy small{font-size:8px}
 .phone-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 .phone-overview article{padding:5px 4px;border-radius:8px}
 .phone-overview article span{font-size:7px}
 .phone-overview article strong{font-size:11px}
 .metrics,.website-screen,.workforce-detail-panel{display:none!important}
 .network{padding:6px;margin:5px 0 8px;border-radius:11px}
 .network-head{margin:0 0 4px;padding:3px 5px}
 .network-head b{font-size:10px}
 .network-head .eyebrow{font-size:7px}
 .network-head #networkPulse{font-size:7px;padding:3px 5px}
 .hq-wall,.signal,.net-core{display:none}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 .net-node{min-height:0;height:103px;padding:3px 3px 5px;border-radius:9px}
 .net-avatar{width:43px;height:49px;margin:0 auto 1px}
 .net-node b{font-size:8px;line-height:1.05;padding:1px;margin:1px auto 2px;white-space:normal}
 .net-node .net-status{font-size:6px;line-height:1}
 .net-node .net-task{font-size:6px!important;line-height:1.05;margin-top:2px!important;min-height:2.1em}
 .net-node:after{height:5px;margin:2px 2px 0}
 .net-node:before{height:2px}
 .cols{grid-template-columns:1fr;gap:6px}
}
@media(max-width:380px){.net-node{height:96px}.net-avatar{width:38px;height:43px}.net-node .net-task{font-size:5.5px!important}}

.sound-toggle{border:1px solid #6485a1;background:#102b46;color:#f7d96c;border-radius:999px;padding:7px 11px;font-weight:800;cursor:pointer;white-space:nowrap}
.sound-toggle[aria-pressed="true"]{background:#254c3d;border-color:#73c69b;color:#c7ffdc}
@media(max-width:700px){
 .top .controls{display:flex;align-items:center;gap:5px;flex-wrap:nowrap}
 .sound-toggle{font-size:9px;padding:6px 8px;min-height:32px}.top #simulationToggle{font-size:9px;padding:6px 8px;min-height:32px;white-space:nowrap}
 .top .btn[href="/admin/classic"]{font-size:9px;padding:6px 7px;white-space:nowrap}
}

@media(max-width:700px){.top #runStatus{display:none}}

/* App-style iPhone navigation: each tab is a screen, not an anchor that scrolls a long page. */
@media(max-width:700px){
 body{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
 .app-tabs{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:6px 5px calc(6px + env(safe-area-inset-bottom))}
 .app-tabs button{appearance:none;position:relative;z-index:1;pointer-events:auto;touch-action:manipulation;border:0;background:transparent;color:#a9c3d9;border-radius:10px;padding:5px 1px 4px;font:800 9px/1.15 system-ui;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
 .app-tabs button span{font-size:18px;line-height:1.15}
 .app-tabs button.active{background:linear-gradient(180deg,#244d70,#102943);color:#ffe17a;box-shadow:inset 0 0 0 1px #e4bd4c66}
 body[data-app-view="home"] .metrics,body[data-app-view="home"] .website-screen,body[data-app-view="home"] .app-more-screen,body[data-app-view="home"] .app-more-screen:not(.workforce-detail-panel),body[data-app-view="home"] .cols{display:none!important}
 body[data-app-view="home"] .network{display:block!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
 body[data-app-view="home"] .net-node{height:88px;min-height:88px;padding:3px 2px}
 body[data-app-view="home"] .net-avatar{width:36px;height:39px}
 body[data-app-view="home"] .net-node b{font-size:7px}
 body[data-app-view="home"] .net-node .net-task{font-size:6px!important}
 body[data-app-view="home"] .hero{padding:6px 9px}
 body[data-app-view="home"] .hero h1{font-size:14px}
 body[data-app-view="home"] .warning{font-size:7px;padding:4px 6px}
 body[data-app-view="home"] .phone-alert{margin:4px 0;min-height:34px}
 body[data-app-view="home"] .phone-overview{margin:4px 0}
 body[data-app-view="team"] .hero,body[data-app-view="team"] .warning,body[data-app-view="team"] .phone-alert,body[data-app-view="team"] .phone-overview,body[data-app-view="team"] .website-screen,body[data-app-view="team"] .metrics,body[data-app-view="team"] #business-controls,body[data-app-view="team"] #social-studio-screen,body[data-app-view="team"] #activity-screen,body[data-app-view="team"] #tasks-screen{display:none!important}
 body[data-app-view="team"] .network{display:block!important}
 body[data-app-view="team"] .workforce-detail-panel{display:block!important}
 body[data-app-view="competitions"] .hero,body[data-app-view="competitions"] .warning,body[data-app-view="competitions"] .phone-alert,body[data-app-view="competitions"] .phone-overview,body[data-app-view="competitions"] .network,body[data-app-view="competitions"] .metrics,body[data-app-view="competitions"] .cols,body[data-app-view="competitions"] #social-studio-screen,body[data-app-view="competitions"] #activity-screen,body[data-app-view="competitions"] #tasks-screen{display:none!important}
 body[data-app-view="competitions"] .website-screen{display:block!important}
 body[data-app-view="performance"] .hero,body[data-app-view="performance"] .warning,body[data-app-view="performance"] .phone-alert,body[data-app-view="performance"] .phone-overview,body[data-app-view="performance"] .network,body[data-app-view="performance"] .metrics,body[data-app-view="performance"] .website-screen,body[data-app-view="performance"] .cols,body[data-app-view="performance"] #social-studio-screen,body[data-app-view="performance"] #activity-screen,body[data-app-view="performance"] #tasks-screen{display:none!important}
 body[data-app-view="performance"] #competition-performance-screen{display:block!important}
 body[data-app-view="alerts"] .hero,body[data-app-view="alerts"] .warning,body[data-app-view="alerts"] .phone-overview,body[data-app-view="alerts"] .network,body[data-app-view="alerts"] .metrics,body[data-app-view="alerts"] .website-screen,body[data-app-view="alerts"] #scenario-controls-panel,body[data-app-view="alerts"] #paw-fund-panel,body[data-app-view="alerts"] #social-studio-screen,body[data-app-view="alerts"] #activity-screen,body[data-app-view="alerts"] #tasks-screen{display:none!important}
 body[data-app-view="alerts"] .cols{display:grid!important}
 body[data-app-view="alerts"] .workforce-detail-panel{display:none!important}
 body[data-app-view="alerts"] #owner-approval-panel{display:block!important}
 body[data-app-view="more"] .hero,body[data-app-view="more"] .warning,body[data-app-view="more"] .phone-alert,body[data-app-view="more"] .phone-overview,body[data-app-view="more"] .network,body[data-app-view="more"] .metrics,body[data-app-view="more"] .website-screen{display:none!important}
 body[data-app-view="more"] .cols{display:grid!important}
 body[data-app-view="more"] .workforce-detail-panel{display:none!important}
 body[data-app-view="more"] #business-controls,body[data-app-view="more"] #paw-fund-panel,body[data-app-view="more"] #social-studio-screen,body[data-app-view="more"] #activity-screen,body[data-app-view="more"] #tasks-screen{display:block!important}
}

/* Reference-led HQ room: individual seated characters, real desks and compact app dashboard. */
.net-node{height:176px;min-height:176px;padding:7px 5px 8px;border-radius:13px;background:linear-gradient(160deg,#1a3857,#081a2e 72%);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22;animation:stationGlow 3.4s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:before,.net-node:after{display:none!important}
.net-avatar{display:block;width:100%;height:116px;margin:0 auto 2px;border:0;border-radius:0;background:transparent;filter:drop-shadow(0 3px 4px #02091699);animation:none}
.net-avatar svg{width:100%;height:100%;overflow:visible;animation:botBob 2.8s ease-in-out infinite;animation-delay:var(--bot-delay)}
.net-node:nth-child(3n) .net-avatar svg{animation-delay:-1.1s}
.net-node b{font-size:10px;padding:4px 2px;margin:1px auto 2px;border-radius:6px;background:linear-gradient(180deg,#193c5d,#081a2e);border:1px solid color-mix(in srgb,var(--bot-accent) 65%,#35536e);white-space:nowrap}
.net-node .net-status{font-size:7px;color:#7ff0b8;line-height:1.1}
.net-node .net-task{font-size:7px!important;line-height:1.15;min-height:0;margin-top:2px!important;color:#d7e8f7!important}
@keyframes stationGlow{0%,100%{box-shadow:0 7px 15px #02091699,inset 0 1px #ffffff22}50%{box-shadow:0 8px 20px color-mix(in srgb,var(--bot-accent) 20%,#020916),inset 0 1px #ffffff33}}
.network{background:radial-gradient(ellipse at 50% 0%,#1d4b70 0,#0a2038 55%,#061426 100%);border-color:#3d77a0}
.network-stage{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:10px;background:linear-gradient(180deg,#102d49aa,#061426ee);border-color:#416d91}
@media(max-width:700px){
 body{background:#061426}
 .wrap{padding:5px 7px calc(76px + env(safe-area-inset-bottom));max-width:100%;height:100dvh;overflow-y:auto;overscroll-behavior:contain}
 .top{position:sticky;top:0;z-index:20;padding:7px 9px;margin:0 -7px 5px;background:#081a30f5;backdrop-filter:blur(14px);border-bottom:1px solid #345875}
 .brand{font-size:13px}.brand small{font-size:7px}
 body[data-app-view="home"] .warning{display:none!important}
 body[data-app-view="home"] .hero{padding:8px 10px;margin:4px 0 6px;border-radius:11px;background:linear-gradient(110deg,#18365b,#10233e);border:1px solid #e6c85d}
 body[data-app-view="home"] .hero h1{font-size:14px;margin:0}
 body[data-app-view="home"] .hero .eyebrow{font-size:7px}
 body[data-app-view="home"] .hero .muted,body[data-app-view="home"] .hero .fine{display:none}
 body[data-app-view="home"] .phone-alert{margin:5px 0;padding:7px 9px;min-height:42px;border-radius:10px}
 body[data-app-view="home"] .phone-overview{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0}
 body[data-app-view="home"] .phone-overview article{padding:7px 3px;border-radius:9px;background:linear-gradient(155deg,#173b5b,#0a1e34);border:1px solid #3b7397}
 body[data-app-view="home"] .network{padding:6px;margin:5px 0 8px;border-radius:12px}
 body[data-app-view="home"] .network-head{margin:0 0 5px;padding:3px 4px}
 body[data-app-view="home"] .network-head b{font-size:10px}
 body[data-app-view="home"] .network-head .eyebrow{font-size:7px}
 body[data-app-view="home"] .network-head #networkPulse{font-size:7px}
 body[data-app-view="home"] .hq-wall,body[data-app-view="home"] .signal,body[data-app-view="home"] .net-core{display:none!important}
 body[data-app-view="home"] .network-stage{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:4px}
 body[data-app-view="home"] .net-node{height:108px;min-height:108px;padding:3px 2px;border-radius:9px}
 body[data-app-view="home"] .net-avatar{height:72px;width:100%;margin:0}
 body[data-app-view="home"] .net-node b{font-size:7px;line-height:1.05;padding:2px 1px}
 body[data-app-view="home"] .net-node .net-status{font-size:6px}
 body[data-app-view="home"] .net-node .net-task{font-size:5.5px!important;line-height:1.05;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
 .app-tabs{position:fixed;left:0;right:0;bottom:0;z-index:9999;pointer-events:auto;touch-action:manipulation;background:#07172bf5;border-top:1px solid #42627d;backdrop-filter:blur(16px)}
}

/* OWNER-APPROVED ROBOT OFFICE: room first, not a grid of dashboard cards */
.network{
 min-height:0!important;padding:15px!important;margin:10px 0 14px!important;
 border:1px solid #4c91b8!important;border-radius:20px!important;overflow:hidden!important;
 background:
  radial-gradient(ellipse at 50% 0%,#70d9ff55 0,transparent 24%),
  radial-gradient(ellipse at 12% 34%,#1b78a955 0,transparent 28%),
  radial-gradient(ellipse at 88% 34%,#6b59a344 0,transparent 27%),
  linear-gradient(180deg,#163d5d 0%,#0b2945 44%,#0a2037 73%,#071526 100%)!important;
 box-shadow:inset 0 0 65px #020b16bb,0 15px 34px #0008!important;
}
.network:before{
 content:"";position:absolute;inset:0;pointer-events:none;opacity:1;
 background:
  radial-gradient(ellipse at 50% -9%,#b9f1ff55 0 2%,transparent 2.5%),
  linear-gradient(180deg,transparent 0 8%,#8cdfff16 8.2% 8.8%,transparent 9%),
  repeating-linear-gradient(90deg,transparent 0 11%,#8edfff12 11.2% 11.5%,transparent 11.7% 22%),
  linear-gradient(180deg,#081a2a00 0 49%,#020b1840 50% 100%);
}
.network:after{
 height:20%!important;opacity:.95;
 background:repeating-linear-gradient(90deg,#193c55 0 2px,transparent 2px 76px),linear-gradient(180deg,#244a63,#071321 72%)!important;
 border-top:2px solid #5aa9c8!important;
 transform:perspective(300px) rotateX(13deg)!important;
}
.network-head{position:relative;z-index:3;padding:10px 13px!important;margin-bottom:9px!important;border:1px solid #69b8d8!important;background:linear-gradient(100deg,#071a2bee,#174b6bee)!important;box-shadow:0 0 25px #25bfff33!important}
.network-head b{font-size:13px!important;color:#effaff!important}
.hq-wall{position:relative;z-index:3;margin:8px 0 12px!important;padding:8px!important;background:linear-gradient(110deg,#061522ed,#174565ed)!important;border:1px solid #61b6dc!important;box-shadow:0 0 26px #20baff35!important}
.hq-wall-item{background:linear-gradient(145deg,#0d2e49,#071a2d)!important;border-color:#3984a9!important}
.hq-wall-item strong{color:#80eaff!important}
.network-stage{
 position:relative;z-index:2;gap:11px!important;padding:12px 10px 25px!important;
 border:1px solid #397fa2!important;border-radius:15px!important;
 background:
  radial-gradient(ellipse at 50% 0%,#5cb6dc22,transparent 52%),
  linear-gradient(180deg,#102f49aa 0%,#0a2036bb 60%,#071523ee 100%)!important;
 box-shadow:inset 0 -30px 38px #020a15bb,0 10px 22px #0005!important;
}
.net-node{
 min-height:145px!important;padding:5px 7px 9px!important;
 border:1px solid color-mix(in srgb,var(--bot-accent) 66%,#8edcff)!important;
 border-radius:15px 15px 9px 9px!important;
 background:linear-gradient(180deg,#1b4565aa 0%,#0a2037cc 100%)!important;
 box-shadow:0 9px 18px #0008,inset 0 1px #ffffff2b!important;
}
.net-node:after{
 height:10px!important;margin:4px 7px 0!important;border:1px solid #79c8e8!important;
 background:linear-gradient(180deg,#6e9bb2,#244967 55%,#0b2034)!important;
 box-shadow:0 4px 0 #061321,0 7px 12px #0008!important;
}
.net-node:before{bottom:2px!important;height:3px!important}
.net-avatar{
 display:flex!important;width:100%!important;height:91px!important;margin:0 auto 1px!important;
 border:0!important;border-radius:0!important;background:transparent!important;
 filter:drop-shadow(0 5px 5px #0008)!important;animation:robotFloat 3s ease-in-out infinite!important;
}
.net-avatar svg{width:100%!important;height:100%!important;overflow:visible}
.net-node b{font-size:10px!important;padding:3px 2px!important;margin:1px auto 2px!important;background:#071b2beF!important;border-color:color-mix(in srgb,var(--bot-accent) 75%,#fff)!important}
.net-node .net-status{font-size:8px!important}
.net-node .net-task{font-size:7px!important;line-height:1.15!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.net-node.working{transform:translateY(-2px);box-shadow:0 0 24px color-mix(in srgb,var(--bot-accent) 45%,transparent),0 10px 20px #0008!important}
.net-core{position:relative;z-index:3}
.top{position:sticky;top:0}
@media(max-width:700px){
 .wrap{padding:8px 9px 76px!important}
 .top{min-height:64px!important;padding:8px 10px!important;margin:0 -9px 8px!important;align-items:center!important}
 .top:after{display:none!important}
 .brand{font-size:17px!important;line-height:1.1;padding-right:100px}
 .brand small{font-size:8px!important;letter-spacing:1.2px}
 .top .controls{position:absolute!important;right:9px!important;top:50%!important;transform:translateY(-50%)!important;display:flex!important;gap:0!important;margin:0!important}
 .top .controls .sound-toggle{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:36px!important;padding:7px 9px!important;font-size:10px!important;border-radius:999px!important;background:#173b56!important;border:1px solid #f2d16d!important;color:#ffe58a!important;box-shadow:0 0 14px #f2d16d33!important}
 .top .controls .btn[href="/admin/classic"],.top .controls #runStatus{display:none!important}
 .network{padding:8px!important;margin:7px 0 10px!important;border-radius:15px!important}
 .network-head{padding:7px 8px!important;margin-bottom:6px!important}
 .network-head b{font-size:10px!important}
 .network-head .eyebrow{font-size:7px!important}
 .network-head #networkPulse{font-size:7px!important}
 .hq-wall{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:4px!important;padding:5px!important;margin:5px 0 7px!important}
 .hq-wall-item{padding:5px 3px!important}
 .hq-wall-item span{font-size:6px!important}
 .hq-wall-item strong{font-size:10px!important}
 .network-stage{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;padding:7px 5px 15px!important}
 .net-node{height:132px!important;min-height:132px!important;padding:4px 3px 7px!important;border-radius:11px!important}
 .net-avatar{height:80px!important;width:100%!important}
 .net-node b{font-size:7px!important;line-height:1.05!important}
 .net-node .net-status{font-size:6px!important}
 .net-node .net-task{font-size:6px!important;line-height:1.05!important}
 .phone-overview{margin:5px 0!important}
}
@media(max-width:380px){
 .net-node{height:124px!important;min-height:124px!important}
 .net-avatar{height:73px!important}
 .net-node .net-task{font-size:5.5px!important}
}
@media(min-width:1000px){
 .network{padding:22px!important}
 .network-stage{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:18px!important;padding:20px!important}
 .net-node{min-height:190px!important;padding:8px 10px 12px!important}
 .net-avatar{height:125px!important}
 .net-node b{font-size:12px!important}
}

 
/* Tap-to-inspect robot workstations and owner approval pop-ups */
.modal-shade{position:fixed;inset:0;z-index:200;background:#020914dd;backdrop-filter:blur(7px);display:none;align-items:center;justify-content:center;padding:14px}.modal-shade.open{display:flex}.modal-card{width:min(620px,100%);max-height:86dvh;overflow:auto;background:linear-gradient(145deg,#153653,#08182b);border:1px solid #68c8ed;border-radius:18px;padding:17px;box-shadow:0 20px 70px #000b}.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.modal-head h2{font-size:18px;margin:0}.modal-close{border:1px solid #52738e;background:#102a43;color:#fff;border-radius:9px;padding:7px 11px}.modal-section{margin-top:13px;padding:11px;border:1px solid #294f6d;border-radius:11px;background:#081b2e}.modal-section h3{font-size:12px;color:#ffe18a;margin:0 0 7px}.modal-section p,.modal-section li{font-size:11px;color:#c4d8e9}.modal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:13px}.net-node{cursor:pointer}.net-node:focus-visible{outline:3px solid #fff;outline-offset:3px}
.hero-sim-controls{margin-top:13px;padding:12px;border:1px solid #28618c;border-radius:12px;background:rgba(4,15,29,.48)}.hero-sim-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px}.hero-sim-grid label{display:grid;gap:5px;color:#b9cde2;font-size:11px;font-weight:800}.hero-sim-grid select{width:100%;min-width:0;background:#0d2a47;border:1px solid #3476a7;color:#FFF9EC;padding:10px;border-radius:9px;font:inherit;font-size:12px}@media(max-width:520px){.hero-sim-grid{grid-template-columns:1fr 1fr}.hero-sim-grid select{font-size:11px;padding:9px}}</style></head><body data-app-view="home"><main class="wrap">
<header class="top"><div class="brand">🐾 PAWS &amp; PRIZES<small>PRIVATE AI BUSINESS HEADQUARTERS</small></div><div class="controls"><button class="btn sound-toggle" id="soundToggle" type="button" aria-pressed="false">🔇 Sounds</button><button class="btn" id="simulationToggle" type="button" aria-pressed="false">▶ Start</button><a class="btn" href="/admin/classic">← Manual Admin</a><div class="pill" id="runStatus">● DEMO STARTING</div></div></header>
<div class="warning"><b>DEMO MODE — FICTIONAL BUSINESS ONLY.</b> No real money, customers, payments, competitions, draws, emails or social accounts are connected. Play-money figures are not redeemable and are not forecasts.</div>
<section class="hero"><div class="eyebrow">YOUR VIRTUAL BUSINESS · 30-DAY OWNER TRIAL</div><h1>Your demo is ready when you are.</h1><div class="muted" id="clock">Loading the simulation clock…</div><div class="fine" id="trial">Loading trial details…</div><div class="controls"><button class="btn" id="pause">Pause demo</button><button class="btn" id="resume">Start / resume demo</button><button class="btn primary" id="advance">Run a pretend hour</button><button class="btn" id="reset">Reset demo</button></div><div class="hero-sim-controls"><div class="eyebrow">CHANGE THE PRETEND BUSINESS</div><div class="hero-sim-grid"><label>Business conditions<select id="scenario"><option value="balanced">Balanced trading</option><option value="quiet">Quiet sales period</option><option value="surge">Sudden demand surge</option><option value="ad_spike">Advertising cost spike</option></select></label><label>Simulation speed<select id="speed"><option value="1">Normal</option><option value="2">2× faster</option><option value="4">4× faster</option><option value="8">8× faster</option></select></label></div><div class="fine">Changes apply to fictional activity only. Use “Run a pretend hour” to test the team immediately.</div></div></section>
<section class="phone-alert" id="phoneAlert" aria-live="polite"><span class="bell">🔔</span><div class="alert-copy"><strong id="phoneAlertTitle">No new approval requests</strong><small id="phoneAlertDetail">Your team will flag anything needing your attention.</small></div><a href="#owner-approvals">VIEW</a></section>
<section class="phone-overview" aria-label="Business live overview"><article><span>Visitors</span><strong id="phoneVisitors">—</strong></article><article><span>Sales</span><strong id="phoneSales">—</strong></article><article><span>Competitions</span><strong id="phoneCompetitions">—</strong></article><article><span>Profit est.</span><strong id="phoneProfit">—</strong></article></section>
<section class="network" id="hq-floor" aria-label="Animated robot communications network">
<div class="network-head"><div><div class="eyebrow">MISSION CONTROL · HQ FLOOR</div><b>${ROBOTS.length} robot stations · live operations room</b></div><span class="pill" id="networkPulse">● SIGNALS ACTIVE</span></div>
<div class="hq-wall" aria-label="Central mission control display"><div class="hq-wall-item"><span>Website visitors</span><strong id="hqVisits">—</strong></div><div class="hq-wall-item"><span>Simulated sales</span><strong id="hqSales">—</strong></div><div class="hq-wall-item"><span>Competitions</span><strong id="hqComps">—</strong></div><div class="hq-wall-item"><span>Business result</span><strong id="hqResult">—</strong></div></div>
<svg class="signal" viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true"><path d="M0 25 H1000"/><path d="M0 8 C250 8 250 42 500 25 S750 8 1000 42"/></svg>
<div class="network-stage" id="networkNodes"></div>
<div class="net-core"><strong>🐾 BUSINESS DIRECTOR</strong><span>Coordinating departments</span></div>
</section>
<section class="metrics">
<div class="metric"><span>Fictional members</span><strong id="customers">—</strong></div><div class="metric"><span>Mock social followers</span><strong id="followers">—</strong></div><div class="metric"><span>Simulated sales volume</span><strong id="sales">—</strong></div><div class="metric"><span>Simulated operating result</span><strong id="result">—</strong></div>
<div class="metric"><span>Fictional website visits</span><strong id="visits">—</strong></div><div class="metric"><span>Simulated orders</span><strong id="orders">—</strong></div><div class="metric"><span>Prize reserve (demo)</span><strong id="reserve">—</strong></div><div class="metric"><span>Paw Fund allocation (demo)</span><strong id="pawfund">—</strong></div><div class="metric"><span>Payment processing fees (assumption)</span><strong id="fees">—</strong></div><div class="metric"><span>Prizes paid / fulfilled (demo)</span><strong id="prizesPaid">—</strong></div>
</section>
<section class="panel website-screen" id="website-preview" aria-label="Private Paws and Prizes website preview">
<div class="network-head"><div><div class="eyebrow">CENTRAL HQ DISPLAY · ROBOT-TO-WEBSITE SYNC</div><h2 style="margin:4px 0">Paws &amp; Prizes Website Preview</h2><div class="fine" style="margin:0">A private visual mirror of competition work created by the Demo Workforce.</div></div><span class="pill">● DEMO MIRROR</span></div>
<div class="controls" style="margin:10px 0;justify-content:flex-end"><span id="competitionCreationStatus" class="pill">Automatic proposals paused</span><button class="btn" id="toggleCompetitionCreation" type="button">Resume auto proposals</button><button class="btn" id="createExtraCompetition" type="button">Create extra draft</button></div>
<div class="site-preview-shell">
<div class="site-preview-nav"><strong>🐾 PAWS &amp; PRIZES</strong><span>HOME　 COMPETITIONS　 COMMUNITY　 ACCOUNT</span></div>
<div class="site-preview-hero"><div class="eyebrow">A LITTLE MORE JOY FOR PET LOVERS</div><h2>Something exciting for your furry best friend.</h2><p>Explore the competition ideas being prepared by your Paws &amp; Prizes team.</p><span class="site-preview-tag">PRIVATE WEBSITE PREVIEW · NOT PUBLIC</span></div>
<div class="site-preview-content"><div class="between"><div><div class="eyebrow">WHAT'S UP FOR GRABS</div><h3 style="margin:3px 0 10px">Competition preview</h3></div><span class="site-preview-tag">DEMO ONLY</span></div><div id="websitePreviewCompetitions" class="site-preview-grid"><div class="site-preview-empty">Waiting for Competition Operations to prepare its first proposal…</div></div></div>
<div style="margin-top:14px"><h3 style="font-size:14px;color:#203047">🏆 Draws &amp; fictional winners</h3><div id="winnerBoard" class="feed"><div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div></div></div>
</div>
<p class="fine">This screen reads the same fictional competition records as Mission Control and refreshes with the robot workflow. It is private and isolated: it does not add anything to the public competitions page, live customer records or real sales.</p>
</section>

<div class="cols app-more-screen"><section class="panel workforce-detail-panel"><h2>🤖 Your ${ROBOTS.length}-robot workforce</h2><div id="robots"></div></section><section class="panel" id="business-controls"><h2>Business controls &amp; scenarios</h2><p class="fine" id="scenario-controls-panel">Business conditions and simulation speed are now available at the top of your main HQ screen.</p><div id="paw-fund-panel"><h2 id="paw-fund" style="margin-top:20px">Mission Paw Fund · Owner contribution</h2><div class="muted" style="font-size:11px;margin-bottom:8px">Automatic demo allocation: 5% of positive operating surplus. You can add more from available simulated profit whenever you choose.</div><div class="list">Automatic + manual Paw Fund total: <b id="pawtotal">—</b></div><div class="list">Manual contributions from profit: <b id="pawmanual">—</b></div><div class="controls"><label for="pawAmount">Add from available profit (£)</label><input id="pawAmount" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="e.g. 25.00" style="width:125px;background:#0d2a47;border:1px solid #28618c;color:#FFF9EC;padding:9px;border-radius:9px"><button class="btn primary" id="addPaw">Add to Paw Fund</button></div><p class="fine">This moves fictional profit into the fictional Paw Fund pot. It does not move real money.</p></div><div id="owner-approval-panel"><h2 id="owner-approvals" style="margin-top:20px">Owner approval queue</h2><div id="approvals" class="muted">No pending demo approvals.</div><p class="fine">The robots can research, calculate, draft, monitor and coordinate. High-impact actions remain approval-gated. No real-world action is available here.</p></div></section></div>
<section class="panel app-more-screen" id="competition-performance-screen" style="margin-top:12px"><div class="network-head"><div><div class="eyebrow">LIVE DEMO SALES · SHARED TICKET RECORDS</div><h2 style="margin:4px 0">🏆 Competition, winners &amp; withdrawals</h2><div class="fine">Sales and ticket totals from the same fictional entries used by the demo storefront.</div></div><span class="pill">● LIVE DEMO DATA</span></div><div id="competitionPerformance"><div class="site-preview-empty">Loading competition results…</div></div><h3 style="margin:18px 0 8px">Recent simulated customer orders</h3><div id="demoOrders" class="feed"><div class="site-preview-empty">Waiting for the first pretend sale…</div></div><div class="withdrawal-desk" style="margin-top:18px;padding-top:14px;border-top:1px solid #285274"><div class="between"><div><h3 style="margin:0">💷 Winner withdrawal desk</h3><div class="fine">Fictional winner requests. Requests over £1,000 always require your manual approval before they can be marked paid.</div></div><button class="btn primary" id="createTestWithdrawal">Create £1,250 test request</button></div><div id="withdrawalDesk" class="feed" style="margin-top:10px"><div class="site-preview-empty">No withdrawal requests yet.</div></div><p class="fine">The £1,250 test request is a separate training scenario, not a real customer, competition win or payment. Approved/paid withdrawals are mirrored into Manual Admin finance as demo-only figures, never into your real ledger.</p></div></section>
<section class="panel app-more-screen" id="social-studio-screen" style="margin-top:12px"><h2>📣 Social Media Studio · Competition-to-campaign pipeline</h2><p class="fine">DEMO ONLY · The Competition robot creates a proposal, Marketing passes the facts to Social Media, Compliance checks the content, and you approve the mock campaign. No real account, post or advert is connected.</p><div id="campaignPipeline" class="feed">Waiting for the first competition proposal…</div><div id="socialStudio" class="cols" style="margin-top:10px"></div></section>
<section class="panel app-more-screen" id="activity-screen" style="margin-top:12px"><h2>Live robot activity &amp; hand-offs</h2><div id="feed" class="feed"><div class="event">Connecting to the isolated demo engine…</div></div></section>
<section class="panel app-more-screen" id="tasks-screen" style="margin-top:12px"><h2>Robot task board</h2><div id="tasks"></div></section>
<p class="fine app-more-screen">Figures are generated by deterministic simulation rules and fictional personas. A background scheduler updates the business; if it misses a run, the dashboard shows the last successful update. This is a learning rehearsal, not a revenue forecast or proof of real-world demand.</p>
</main><nav class="mobile-bottom-nav app-tabs" aria-label="Admin app navigation"><button type="button" data-app-view="home" class="active"><span>⌂</span>HQ</button><button type="button" data-app-view="team"><span>🤖</span>Team</button><button type="button" data-app-view="competitions"><span>🏆</span>Comps</button><button type="button" data-app-view="performance"><span>📊</span>Performance</button><button type="button" data-app-view="alerts"><span>🔔</span>Alerts</button><button type="button" data-app-view="more"><span>☰</span>More</button></nav>

<div class="modal-shade" id="robotModal" role="dialog" aria-modal="true" aria-labelledby="robotModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">ROBOT WORKSTATION</div><h2 id="robotModalTitle">Robot activity</h2></div><button class="modal-close" type="button" data-close-modal="robotModal">Close ✕</button></div><div id="robotModalBody"></div></div></div>
<div class="modal-shade" id="approvalModal" role="dialog" aria-modal="true" aria-labelledby="approvalModalTitle"><div class="modal-card"><div class="modal-head"><div><div class="eyebrow">OWNER DECISION REQUIRED · DEMO ONLY</div><h2 id="approvalModalTitle">Approval request</h2></div><button class="modal-close" type="button" data-close-modal="approvalModal">Later ✕</button></div><div id="approvalModalBody"></div><div class="modal-actions" id="approvalModalActions"></div></div></div>
<script>
const $=id=>document.getElementById(id),money=n=>"£"+Number(n||0).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2}),num=n=>Number(n||0).toLocaleString("en-GB");
const roundPrizeDown=value=>{const n=Math.max(0,Number(value)||0),step=n>=10000?1000:n>=1000?500:n>=100?50:5;return Math.floor(n/step)*step;};
const ROBOT_AVATARS={"director":"/assets/robot-avatars/IMG_4724.webp","competition":"/assets/robot-avatars/IMG_4725.webp","finance":"/assets/robot-avatars/IMG_4726.webp","marketing":"/assets/robot-avatars/IMG_4727.webp","social":"/assets/robot-avatars/IMG_4728.webp","support":"/assets/robot-avatars/IMG_4729.webp","website":"/assets/robot-avatars/IMG_4730.webp","security":"/assets/robot-avatars/IMG_4731.webp","growth":"/assets/robot-avatars/IMG_4732.webp","compliance":"/assets/robot-avatars/IMG_4733.webp","pawfund":"/assets/robot-avatars/IMG_4734.webp","retention":"/assets/robot-avatars/IMG_4735.webp","prize_sourcing":"/assets/robot-avatars/IMG_4736.webp","competition_quality":"/assets/robot-avatars/IMG_4737.webp","ticket_engine":"/assets/robot-avatars/IMG_4738.webp","instant_wins":"/assets/robot-avatars/IMG_4739.webp","draw_integrity":"/assets/robot-avatars/IMG_4740.webp","member_onboarding":"/assets/robot-avatars/IMG_4741.webp","pet_profiles":"/assets/robot-avatars/IMG_4742.webp","community":"/assets/robot-avatars/IMG_4743.webp","seo_content":"/assets/robot-avatars/IMG_4744.webp","email_content":"/assets/robot-avatars/IMG_4745.webp","analytics":"/assets/robot-avatars/IMG_4746.webp","partnerships":"/assets/robot-avatars/IMG_4747.webp","prize_fulfilment":"/assets/robot-avatars/IMG_4748.webp","payment_reconciliation":"/assets/robot-avatars/IMG_4749.webp","refunds_disputes":"/assets/robot-avatars/IMG_4750.webp","privacy":"/assets/robot-avatars/IMG_4751.webp","accessibility":"/assets/robot-avatars/IMG_4752.webp","reporting":"/assets/robot-avatars/IMG_4753.webp"};const robotAvatar=id=>ROBOT_AVATARS[id]||"";
async function api(path,body){const r=await fetch(path,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"Demo service unavailable");return d;}

let soundEnabled=false,audioContext=null,lastSeenEventId=null,lastSeenApprovalId=null,currentDemoData=null,activeApprovalId=null,lastProfitValue=null,lastCompletedTaskIds=null;
try{soundEnabled=localStorage.getItem("pp_robot_sounds")==="on";}catch(e){}
function syncSoundButton(){const b=$("soundToggle");if(!b)return;b.textContent=soundEnabled?"🔔 Sound on":"🔇 Sounds off";b.setAttribute("aria-pressed",soundEnabled?"true":"false");}
function tone(freq,start,duration,wave="sine",volume=.045){if(!audioContext)return;const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq,audioContext.currentTime+start);gain.gain.setValueAtTime(.0001,audioContext.currentTime+start);gain.gain.exponentialRampToValueAtTime(volume,audioContext.currentTime+start+.012);gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+start+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(audioContext.currentTime+start);osc.stop(audioContext.currentTime+start+duration+.02);}
function playRobotSound(kind){if(!soundEnabled||!audioContext||audioContext.state!=="running")return;
 if(kind==="tick"){tone(1450,0,.035,"square",.009);}
 else if(kind==="handoff"){tone(1250,0,.055,"sine",.035);tone(1750,.065,.045,"sine",.025);tone(980,.14,.055,"triangle",.018);tone(1280,.205,.065,"triangle",.018);}
 else if(kind==="good"||kind==="complete"){tone(660,0,.10,"sine",.03);tone(830,.10,.12,"sine",.035);tone(1045,.22,.17,"sine",.04);}
 else if(kind==="giggle"){tone(920,0,.075,"triangle",.035);tone(1180,.075,.07,"triangle",.035);tone(980,.15,.08,"triangle",.03);tone(1390,.23,.14,"sine",.035);}
 else if(kind==="milestone"){tone(523,0,.13,"sine",.04);tone(659,.13,.13,"sine",.04);tone(784,.26,.13,"sine",.045);tone(1047,.39,.28,"sine",.05);}
 else if(kind==="attention"){tone(740,0,.12,"sine",.03);tone(740,.17,.12,"sine",.03);tone(988,.34,.16,"triangle",.035);}
}
$("soundToggle").addEventListener("click",async()=>{try{if(!audioContext){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)throw Error("Audio is not supported by this browser.");audioContext=new AudioCtx();}if(soundEnabled){soundEnabled=false;try{localStorage.setItem("pp_robot_sounds","off");}catch(e){}syncSoundButton();return;}await audioContext.resume();soundEnabled=true;try{localStorage.setItem("pp_robot_sounds","on");}catch(e){}syncSoundButton();playRobotSound("good");}catch(e){soundEnabled=false;syncSoundButton();alert("Your browser could not enable sound. Please check your iPhone silent mode and browser settings.");}});
syncSoundButton();
function noticeNewEvents(events){if(!Array.isArray(events)||!events.length)return;const newest=Math.max(...events.map(e=>Number(e.id)||0));if(lastSeenEventId===null){lastSeenEventId=newest;return;}const fresh=events.filter(e=>Number(e.id)>lastSeenEventId);lastSeenEventId=Math.max(lastSeenEventId,newest);if(!fresh.length)return;const types=fresh.map(e=>e.event_type);if(types.includes("approval_requested")||types.includes("approval_created"))playRobotSound("attention");else if(types.includes("demo_winner_drawn"))playRobotSound("giggle");else if(types.includes("owner_approval")||types.includes("robot_review")||types.includes("social_published")||types.includes("ad_campaign_started")||types.includes("demo_prize_fulfilment"))playRobotSound("good");else if(types.includes("robot_handoff"))playRobotSound("handoff");else if(types.includes("business_tick"))playRobotSound("tick");}
function noticeTaskCompletions(tasks){const completed=new Set((tasks||[]).filter(t=>t.status==="completed").map(t=>String(t.id)));if(lastCompletedTaskIds===null){lastCompletedTaskIds=completed;return;}const count=[...completed].filter(id=>!lastCompletedTaskIds.has(id)).length;lastCompletedTaskIds=completed;if(count)playRobotSound(count>2?"giggle":"complete");}
function noticeProfitMilestone(value){const profit=Number(value||0);if(lastProfitValue===null){lastProfitValue=profit;return;}const marks=[10,25,50,100,250,500,1000,2500,5000,10000];const reached=marks.find(mark=>lastProfitValue<mark&&profit>=mark);lastProfitValue=profit;if(reached)playRobotSound("milestone");}
function render(d){currentDemoData=d;const s=d.state;$("competitionCreationStatus").textContent=s.competitionCreationPaused?"● AUTO PROPOSALS PAUSED":"● AUTO PROPOSALS ON";$("toggleCompetitionCreation").textContent=s.competitionCreationPaused?"Resume auto proposals":"Pause auto proposals";noticeTaskCompletions(d.tasks||[]);noticeProfitMilestone(s.operatingResult);const backlog=Math.max(0,Number(s.pendingCatchupHours||0));$("runStatus").textContent=s.status==="running"?(backlog?"● DEMO CATCHING UP":"● DEMO RUNNING"):"● DEMO "+s.status.toUpperCase();const simButton=$("simulationToggle");if(simButton){const running=s.status==="running";simButton.textContent=running?"Ⅱ Pause":(s.ownerStarted?"▶ Resume demo":"▶ Start demo");simButton.setAttribute("aria-pressed",running?"true":"false");simButton.classList.toggle("primary",!running);} $("clock").textContent=s.ownerStarted?"Simulated business day "+s.day+" · Last engine update "+(s.lastTickAt?new Date(s.lastTickAt).toLocaleString():"Waiting for first cycle"):"Demo not started · your data is waiting safely";$("trial").textContent=s.ownerStarted&&s.trialEndsAt?"Trial ends "+new Date(s.trialEndsAt).toLocaleString()+" · "+Math.max(0,Math.ceil((Date.parse(s.trialEndsAt)-Date.now())/86400000))+" days remaining · "+s.speed+"× speed"+(backlog?" · "+backlog+" simulated hours queued for catch-up":""):"The 30-day trial starts only when you press Start demo.";
for(const [id,v] of Object.entries({customers:num(s.customers),followers:num(s.followers),sales:money(s.sales),result:money(s.operatingResult),visits:num(s.visits),orders:num(s.orders),reserve:money(s.prizeReserve),pawfund:money(s.pawFund),fees:money(s.paymentFees),prizesPaid:money(s.prizesPaid),pawtotal:money(s.pawFund),pawmanual:money(s.manualPawFund)}))$(id).textContent=v;
$("phoneVisitors").textContent=num(s.visits);$("phoneSales").textContent=money(s.sales);$("phoneCompetitions").textContent=num((d.competitions||[]).length);$("phoneProfit").textContent=money(s.operatingResult);
const phonePending=(d.approvals||[]).filter(a=>a.status==="pending");
$("phoneAlertTitle").textContent=phonePending.length?(phonePending.length+" approval request"+(phonePending.length===1?"":"s")+" waiting"):"No new approval requests";
$("phoneAlertDetail").textContent=phonePending.length?(phonePending[0].title+" · "+phonePending.length+" need your attention"):"Your team will flag anything needing your attention.";

$("robots").innerHTML=d.robots.map(r=>{const p=r.role||{};const list=(title,items)=>items&&items.length?'<h4>'+title+'</h4><ul>'+items.map(x=>'<li>'+safe(x)+'</li>').join("")+'</ul>':"";return '<div class="robot"><div class="avatar">'+(robotAvatar(r.id)?'<img src="'+robotAvatar(r.id)+'" alt="'+safe(r.name)+'" loading="lazy">' : safe(r.emoji))+'</div><div class="info"><b>'+safe(r.name)+'</b><small>'+safe(r.job)+'</small><small class="net-task">Now: '+safe(r.currentTask||"Waiting for task")+'</small><details class="role-details"><summary>View full duties &amp; boundaries</summary><div>'+safe(p.purpose||"")+list("Core duties",p.duties)+list("Information it uses",p.inputs)+list("What it produces",p.outputs)+'<div class="role-tier"><strong>GREEN · Can do independently</strong>'+(p.green||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>AMBER · Owner approval required</strong>'+(p.amber||[]).map(safe).join(" · ")+'</div><div class="role-tier"><strong>RED · Never permitted</strong>'+(p.red||[]).map(safe).join(" · ")+'</div>'+list("Must escalate",p.escalate)+list("Works with",p.partners)+list("Working rhythm",p.cadence?[p.cadence]:[])+list("Completion checks",p.checks)+'</div></details></div><span class="status">'+safe(r.status.toUpperCase())+'</span></div>';}).join("");
$("hqVisits").textContent=num(s.visits);$("hqSales").textContent=money(s.sales);$("hqComps").textContent=String((d.competitions||[]).length);$("hqResult").textContent=money(s.operatingResult);
const botPalette=["#f7c96b","#79d7ce","#f59ca8","#91bdf6","#c2a0f5","#f2a66f","#8bd39b","#f2d46c","#83c5e8","#ed9bcf","#a9c7f2","#d3b28b"];$("networkNodes").innerHTML=d.robots.map((r,i)=>'<button type="button" class="net-node robot-'+safe(r.id||i)+' '+safe(r.status)+'" data-bot-id="'+safe(r.id)+'" style="--bot-accent:'+botPalette[i%botPalette.length]+';--bot-delay:'+(i*.12)+'s" aria-label="'+safe(r.name)+' workstation"><span class="net-avatar"><img src="'+(robotAvatar(r.id)||"")+'" alt="'+safe(r.name)+'" loading="lazy"></span><b>'+safe(r.name.replace(" Robot",""))+'</b><small class="net-status">● '+safe(r.status.toUpperCase())+'</small><small class="net-task">'+safe(r.currentTask||"Waiting for next task")+'</small></button>').join("");
for(const id of ["customers","followers","sales","result","visits","orders","reserve","pawfund"]){const el=$(id);el.classList.remove("updated");void el.offsetWidth;el.classList.add("updated");}
$("networkNodes").querySelectorAll("[data-bot-id]").forEach(b=>{b.onclick=()=>openRobot(b.dataset.botId);});noticeNewEvents(d.events);noticeNewApprovals(d.approvals);$("feed").innerHTML=d.events.map(e=>'<div class="event"><b>'+safe(e.actor)+' → '+safe(e.target||"Business")+'</b>'+safe(e.message)+'<div class="fine">'+new Date(e.created_at).toLocaleString()+'</div></div>').join("")||"No activity yet.";
$("tasks").innerHTML=d.tasks.map(t=>'<div class="list"><b>'+safe(t.robot)+'</b> · '+safe(t.title)+' · '+safe(t.status)+'<div class="fine">'+safe(t.details||"")+'</div></div>').join("")||"No tasks yet.";
$("approvals").innerHTML=d.approvals.length?d.approvals.map(a=>'<div class="list"><b>'+safe(a.title)+'</b> · '+safe(a.status)+'<div class="fine">'+safe(a.details)+'</div>'+(a.status==="pending"?(a.category==="competition_proposal"?'<div class="controls"><button class="btn primary" data-review-approval="'+Number(a.id)+'">Review competition proposal</button></div>':'<div class="controls"><button class="btn primary" data-approval-id="'+Number(a.id)+'" data-decision="approved">Approve demo only</button><button class="btn" data-approval-id="'+Number(a.id)+'" data-decision="rejected">Reject</button></div>'):'<div class="fine">Decision recorded · '+safe(a.status)+'</div>')+'</div>').join(""):"No pending demo approvals.";
$("approvals").querySelectorAll("[data-approval-id]").forEach(button=>button.addEventListener("click",()=>control("approval",{id:Number(button.dataset.approvalId),decision:button.dataset.decision})));
$("approvals").querySelectorAll("[data-review-approval]").forEach(button=>button.addEventListener("click",()=>{const a=(currentDemoData?.approvals||[]).find(x=>Number(x.id)===Number(button.dataset.reviewApproval));if(a)showApprovalPopup(a);}));
const previewRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","owner_approved_demo","open_demo","completed_demo"].includes(c.status));
$("websitePreviewCompetitions").innerHTML=previewRows.length?previewRows.map(c=>{const approved=["owner_approved_demo","open_demo","completed_demo"].includes(c.status);const state=approved?"Published demo competition":"Awaiting your approval";const cls=approved?"approved":"";const cf=(d.competitionFinance||[]).find(x=>x.competition_key===c.competition_key);const wins=(cf?.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:2px;padding:4px 5px;border-radius:6px;border:1px solid '+(w.status==="won"?'#aaa':'#c99b27')+';background:'+(w.status==="won"?'#ddd':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:8px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(c.ticket_limit||0).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="site-comp-card"><div class="site-comp-art">'+(c.image_url?'<img src="'+safe(c.image_url)+'" alt="'+safe(c.title)+'" style="width:100%;height:100%;object-fit:cover;border-radius:12px">':'🐾')+'</div><div class="site-comp-body"><strong>'+safe(c.title)+'</strong><p>'+safe(c.prize)+'</p><div class="site-comp-meta"><span class="site-preview-price">£'+Number(c.ticket_price||0).toFixed(2)+' demo entry</span><span class="site-comp-state '+cls+'">'+state+'</span></div><div class="site-preview-foot">Main prize value '+money(c.prize_value)+' · '+num(c.tickets_sold)+' / '+num(c.ticket_limit)+' tickets sold · Fictional</div>'+(wins?'<div style="margin-top:8px"><b style="font-size:9px">INSTANT-WIN TICKETS</b><div>'+wins+'</div></div>':'')+'</div></article>';}).join(""):'<div class="site-preview-empty">No competition proposals are currently waiting in the website preview. Competition Operations will place its next proposal here.</div>';
const financeRows=d.competitionFinance||[];
const liveRows=financeRows.filter(c=>["owner_approved_demo","open_demo","completed_demo"].includes(c.status));
const pendingRows=(d.competitions||[]).filter(c=>["awaiting_owner_review","rejected_financial","rejected"].includes(c.status));
const totals=d.liveFinanceTotals||{competitions:0,ticketsSold:0,revenue:0,fees:0,prizeReserve:0,marketing:0,operating:0,pawFund:0,profit:0};
const liveCards=liveRows.map(c=>{const cap=Number(c.ticket_limit||0),sold=Number(c.tickets_sold||0),pct=cap?Math.min(100,sold/cap*100):0;const wins=(c.instant_wins||[]).map(w=>'<span style="display:inline-block;margin:3px;padding:5px 7px;border-radius:7px;border:1px solid '+(w.status==="won"?'#777':'#c99b27')+';background:'+(w.status==="won"?'#d9d9d9':'#f5d15d')+';color:'+(w.status==="won"?'#666':'#503900')+';font-size:9px;font-weight:900;text-decoration:'+(w.status==="won"?'line-through':'none')+'">'+safe(w.emoji||"🐾")+' #'+String(w.ticket_number).padStart(String(cap).length,"0")+' · '+(w.status==="won"?"WON":money(w.prize_value))+'</span>').join("");return '<article class="list" style="margin:9px 0;padding:12px;border:1px solid #294f6d;border-radius:12px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Published: '+(c.published_at?new Date(c.published_at).toLocaleString():"Date not recorded")+'</div><div class="between" style="margin:7px 0"><strong style="font-size:20px;color:#8df0c5">'+num(sold)+' sold</strong><span class="muted">'+Math.max(0,cap-sold)+' left / '+cap+'</span></div><div style="height:8px;background:#203a52;border-radius:9px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,#d6a82c,#f6dc78);border-radius:9px"></div></div><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:9px 0"><div class="metric"><span>Ticket revenue</span><strong>'+money(c.revenue)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(c.prize_reserve)+'</strong></div><div class="metric"><span>Est. net result</span><strong>'+money(c.profit_estimate)+'</strong></div></div><div class="fine">Fees '+money(c.fees)+' · Prize payouts '+money(c.prize_paid)+' · Marketing '+money(c.marketing_spend)+' · Allocated operating cost share '+money(c.operating_cost_estimate)+' · Paw Fund estimate '+money(c.paw_fund_estimate)+'</div><div style="margin-top:8px"><b style="font-size:10px">Instant-win ticket register</b><div>'+wins+'</div></div></article>';}).join("");
const pendingCards=pendingRows.map(c=>{let f={};try{f=JSON.parse(c.financial_json||"{}")}catch{}return '<div class="list" style="margin:7px 0;padding:10px;border:1px solid #6d5a34;border-radius:10px"><div class="between"><b>'+safe(c.title)+'</b><span class="status">'+safe(c.status.replaceAll("_"," "))+'</span></div><div class="fine">Not published · Excluded from live sales and finance totals</div><div class="fine">Viability: '+safe(f.viability||"Not checked")+' · Ticket cap '+num(c.ticket_limit)+' · Maximum gross '+money(f.maximumGross)+'</div><div class="fine">Instant-win numbers are prepared before approval; this proposal has no live sales.</div></div>';}).join("");
$("competitionPerformance").innerHTML='<h3 style="margin:12px 0 7px">🟡 Published competitions · included in live demo finance</h3><div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:8px 0"><div class="metric"><span>Live competitions</span><strong>'+num(totals.competitions)+'</strong></div><div class="metric"><span>Tickets sold</span><strong>'+num(totals.ticketsSold)+'</strong></div><div class="metric"><span>Ticket revenue</span><strong>'+money(totals.revenue)+'</strong></div><div class="metric"><span>Fees</span><strong>'+money(totals.fees)+'</strong></div><div class="metric"><span>Prize reserve</span><strong>'+money(totals.prizeReserve)+'</strong></div><div class="metric"><span>Net estimate</span><strong>'+money(totals.profit)+'</strong></div></div>'+(liveCards||'<div class="site-preview-empty">No published demo competitions yet. Unpublished proposals are deliberately excluded from live finance.</div>')+'<h3 style="margin:18px 0 7px">⏳ Unpublished competitions · awaiting owner review</h3>'+(pendingCards||'<div class="site-preview-empty">No unpublished competition proposals waiting for review.</div>')+'<p class="fine">Only approved/published competitions contribute to the live demo totals. Figures are fictional estimates, not real money or verified accounting.</p>';
$("demoOrders").innerHTML=(d.orders||[]).map(o=>'<div class="event"><b>'+safe(o.customer_name)+' · '+money(o.amount)+'</b>'+safe(o.competition_title||"Demo competition")+' · '+num(o.ticket_quantity)+' ticket(s)<div class="fine">'+safe(o.order_key)+' · '+safe(o.status.replaceAll("_"," "))+' · '+new Date(o.created_at).toLocaleString()+'</div></div>').join("")||'<div class="site-preview-empty">No pretend sales yet. The simulation engine will turn fictional visitors into customers and orders.</div>';
$("withdrawalDesk").innerHTML='<div class="event"><b>Withdrawal totals · demo only</b>Requests '+num(d.withdrawalTotals?.requests||0)+' · Manual review '+money(d.withdrawalTotals?.manualReview||0)+' · Approved '+money(d.withdrawalTotals?.approved||0)+' · Paid '+money(d.withdrawalTotals?.paid||0)+'</div>'+((d.withdrawals||[]).length?d.withdrawals.map(w=>'<div class="event"><b>💷 '+safe(w.customer_name)+' · '+money(w.amount)+'</b>'+safe(w.prize_label)+'<div class="fine">'+safe(w.customer_email)+' · '+safe(w.status.replaceAll("_"," "))+' · '+safe(w.source.replaceAll("_"," "))+' · '+new Date(w.requested_at).toLocaleString()+'</div>'+(w.status==="manual_review"||w.status==="auto_queue"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="approved">Approve</button><button class="btn" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="rejected">Reject</button></div>':w.status==="approved"?'<div class="controls"><button class="btn primary" data-withdrawal-id="'+Number(w.id)+'" data-withdrawal-decision="paid">Mark as paid (demo)</button></div>':'<div class="fine">Closed · '+safe(w.status)+'</div>')+'</div>').join(""):'<div class="site-preview-empty">No withdrawal requests yet. Use the test request to try the £1,000 manual approval rule.</div>');
$("withdrawalDesk").querySelectorAll("[data-withdrawal-id]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_decision",{id:Number(button.dataset.withdrawalId),decision:button.dataset.withdrawalDecision})));
$("winnerBoard").innerHTML=(d.winners||[]).map(w=>{const hasRequest=(d.withdrawals||[]).some(x=>Number(x.winner_id)===Number(w.id));const cash=/cash/i.test(w.prize||"");return '<div class="event"><b>🏆 '+safe(w.customer_name)+' · ticket #'+num(w.ticket_number)+'</b>'+safe(w.prize)+' · '+safe(w.fulfilment_status.replaceAll("_"," "))+'<div class="fine">'+safe(w.customer_email)+' · Mock draw only — no real notification or prize.</div>'+(cash?(hasRequest?'<div class="fine">A simulated cash withdrawal request has already been recorded.</div>':'<div class="controls"><button class="btn" data-winner-withdrawal="'+Number(w.id)+'">Request cash withdrawal (demo)</button></div>'):"")+'</div>';}).join("")||'<div class="site-preview-empty">No winners drawn yet. The competition team will run the mock draw when a competition sells out.</div>';
$("winnerBoard").querySelectorAll("[data-winner-withdrawal]").forEach(button=>button.addEventListener("click",()=>control("withdrawal_request",{winner_id:Number(button.dataset.winnerWithdrawal)})));
const latestCompetition=d.competitions?.[0];
const latestCampaign=d.campaigns?.[0];
$("campaignPipeline").innerHTML=latestCompetition?'<div class="event"><b>🏆 Competition Operations</b>'+safe(latestCompetition.title)+' · '+safe(latestCompetition.prize)+' · '+money(latestCompetition.prize_value)+' assumed value · '+safe(latestCompetition.status)+'</div><div class="event"><b>📣 Marketing &amp; Campaigns</b>'+(latestCampaign?safe(latestCampaign.name)+' · '+safe(latestCampaign.status)+' · fictional daily budget '+money(latestCampaign.daily_budget)+' · simulated spend to date '+money(latestCampaign.spent_total):"Waiting for owner approval before preparing promotion.")+'</div><div class="event"><b>📱 Social Media Studio</b>'+(latestCampaign?((d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).length+" platform drafts · "+(d.posts||[]).filter(p=>p.campaign_key===latestCampaign.campaign_key).map(p=>safe(p.platform)+": "+safe(p.status)).join(" · ")):"Will create Facebook, Instagram, TikTok and YouTube drafts after competition approval.")+'</div>':'The Competition robot will prepare its first proposal during the next simulation cycle.';
$("socialStudio").innerHTML=(d.posts||[]).slice(0,8).map(p=>'<div class="list"><b>'+safe(p.platform)+' · '+safe(p.status)+'</b><div class="fine">'+safe(p.caption)+'</div><div class="fine">'+safe(p.creative_brief)+'</div><div class="fine">Mock reach '+num(p.reach)+' · clicks '+num(p.clicks)+'</div></div>').join("")||'<div class="muted">No social drafts yet. The social robot receives its brief when a competition proposal is approved.</div>';
if(s.scenario)$("scenario").value=s.scenario;$("speed").value=String(s.speed||1);
}
function noticeNewApprovals(approvals){if(!Array.isArray(approvals))return;const pending=approvals.filter(a=>a.status==="pending").sort((a,b)=>Number(a.id)-Number(b.id));const newest=pending.reduce((m,a)=>Math.max(m,Number(a.id)||0),0);if(lastSeenApprovalId===null){lastSeenApprovalId=newest;if(pending.length)showApprovalPopup(pending.find(a=>a.category==="competition_proposal")||pending[0]);return;}if(newest>lastSeenApprovalId){playRobotSound("attention");const fresh=pending.find(a=>Number(a.id)>lastSeenApprovalId);showApprovalPopup((fresh?.category==="competition_proposal"?fresh:null)||pending.find(a=>a.category==="competition_proposal"&&Number(a.id)>lastSeenApprovalId)||fresh||pending.find(a=>a.category==="competition_proposal")||pending[0]);}lastSeenApprovalId=Math.max(lastSeenApprovalId,newest);}

function closeModal(id){$(id).classList.remove("open");}
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.closeModal)));
const phoneAlertView=$("phoneAlert")?.querySelector("a");if(phoneAlertView)phoneAlertView.addEventListener("click",async event=>{
 event.preventDefault();
 phoneAlertView.setAttribute("aria-busy","true");
 try{
  // Always load a fresh server snapshot: the alert can outlive the data it was rendered from.
  const fresh=await api("/api/admin/demo/state");
  render(fresh);
  const pending=(fresh.approvals||[]).filter(a=>a.status==="pending").sort((a,b)=>Number(b.id)-Number(a.id));
  const proposal=pending.find(a=>a.category==="competition_proposal")||pending[0];
  if(proposal){showApprovalPopup(proposal);return;}
  $("approvalModalTitle").textContent="No pending approval found";
  $("approvalModalBody").textContent="The latest server check did not return a pending approval. Refresh the HQ in a moment. If you expected a competition proposal, the demo has not saved one yet.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeNoApproval">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeNoApproval").onclick=()=>closeModal("approvalModal");
 }catch(error){
  $("approvalModalTitle").textContent="Could not load approvals";
  $("approvalModalBody").textContent=error?.message||"The approval list could not be refreshed. Check your connection and try again.";
  $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="closeApprovalError">Close</button>';
  $("approvalModal").classList.add("open");
  $("closeApprovalError").onclick=()=>closeModal("approvalModal");
 }finally{phoneAlertView.removeAttribute("aria-busy");}
});
function openRobot(id){const r=currentDemoData?.robots?.find(x=>x.id===id);if(!r)return;const tasks=(currentDemoData.tasks||[]).filter(t=>t.robot===id);const events=(currentDemoData.events||[]).filter(e=>[e.actor,e.target].some(v=>String(v||"").toLowerCase().includes(String(r.name||"").replace(/ robot$/i,"").toLowerCase())||String(v||"").toLowerCase().includes(String(id).toLowerCase())));const paused=r.status==="paused";$("robotModalTitle").textContent=r.name;$("robotModalBody").innerHTML='<div class="modal-section"><h3>WHAT IT IS DOING NOW</h3><p>'+safe(r.currentTask||"Waiting for its next task")+'</p><p>Status: <b>'+safe(String(r.status).toUpperCase())+'</b></p></div><div class="modal-section"><h3>MANUAL ROBOT CONTROLS</h3><p>Pause this robot without stopping the rest of the simulated business.</p><div class="controls">'+(paused?'<button class="btn primary" data-robot-mode="resume">▶ Resume robot</button>':'<button class="btn" data-robot-mode="pause_1m">Ⅱ Pause for 1 minute</button><button class="btn" data-robot-mode="pause">Ⅱ Pause until I resume</button>')+'</div><p class="fine">These controls affect only this robot in the fictional simulation. No live business actions are enabled.</p></div><div class="modal-section"><h3>TASK HISTORY</h3>'+(tasks.length?tasks.slice(0,12).map(t=>'<p><b>'+safe(t.title)+'</b> · '+safe(t.status)+'<br>'+safe(t.details||"")+'</p>').join(""):'<p>No recorded tasks for this robot yet. Its work appears here as tasks are assigned.</p>')+'</div><div class="modal-section"><h3>RECENT HAND-OVERS & ACTIVITY</h3>'+(events.length?events.slice(0,12).map(e=>'<p><b>'+safe(e.actor)+' → '+safe(e.target)+'</b><br>'+safe(e.message)+'<br><small>'+new Date(e.created_at).toLocaleString()+'</small></p>').join(""):'<p>No direct hand-offs recorded yet.</p>')+'</div>';$("robotModal").classList.add("open");$("robotModalBody").querySelectorAll("[data-robot-mode]").forEach(button=>button.addEventListener("click",async()=>{const mode=button.dataset.robotMode;button.disabled=true;await control("robot_control",{robot_id:id,mode});if(currentDemoData)openRobot(id);}));}
function showApprovalPopup(a){
 if(!a||a.status!=="pending")return;
 activeApprovalId=Number(a.id);
 const key=String(a.approval_key||"");
 if(key.startsWith("competition:")){
  const competitionKey=key.slice("competition:".length).trim();
  const comp=(currentDemoData?.competitions||[]).find(x=>String(x.competition_key||"").trim()===competitionKey);
  if(!comp){$("approvalModalTitle").textContent="Competition proposal needs refreshing";$("approvalModalBody").textContent="This approval is still safely pending, but its competition details were not included in the latest dashboard snapshot. Refresh the proposal details and try again; nothing has been approved or rejected.";$("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="refreshMissingProposal">Refresh proposal</button>';$("approvalModal").classList.add("open");$("refreshMissingProposal").onclick=async()=>{try{const data=await api("/api/admin/demo/state");render(data);const refreshed=(data.approvals||[]).find(x=>Number(x.id)===Number(a.id));if(refreshed)showApprovalPopup(refreshed);}catch(e){alert(e.message)}};return;}
  const plan=(()=>{try{return JSON.parse(comp.financial_json||"{}")}catch{return {}}})();
  const compFinance=(currentDemoData?.competitionFinance||[]).find(x=>x.competition_key===comp.competition_key);
  const instantWins=compFinance?.instant_wins||[];
  const gross=Number(plan.maximumGross||Number(comp.ticket_price||0)*Number(comp.ticket_limit||0)),feeEstimate=gross*.015+Number(comp.ticket_limit||0)/2*.20,marketingEstimate=84,opsEstimate=84,surplusEstimate=gross-Number(comp.prize_value||0)-Number(plan.instantPrizeCost||0)-feeEstimate-marketingEstimate-opsEstimate,pawEstimate=Math.max(0,surplusEstimate)*.05,afterPrize=surplusEstimate-pawEstimate;
  $("approvalModalTitle").textContent="Competition Approval Desk";
  $("approvalModalBody").innerHTML='<div class="modal-section"><h3>YOUR REVIEW · NOT PUBLISHED</h3><p>The bots have prepared the proposal. Check the prize, ticket economics, wording and dates. Add your own photo, save, then approve it yourself. Nothing appears on the demo shop until you approve.</p></div><div class="modal-section"><label>Competition title</label><input id="proposalTitle" value="'+safe(comp.title)+'"><label>Prize / prize package</label><input id="proposalPrize" value="'+safe(comp.prize)+'"><label>Prize value (£)</label><input id="proposalPrizeValue" type="number" min="1" step="1" value="'+Math.floor(Number(comp.prize_value||0))+'"><label>Ticket price (£)</label><input id="proposalTicketPrice" type="number" min="0.01" step="0.01" value="'+Number(comp.ticket_price||0)+'"><label>Maximum tickets</label><input id="proposalTicketLimit" type="number" min="1" step="1" value="'+Number(comp.ticket_limit||0)+'"><label>Description</label><textarea id="proposalDescription" rows="3">'+safe(comp.description||"")+'</textarea><label>Proposed closing date (optional)</label><input id="proposalClosingDate" type="date" value="'+safe(comp.closing_date||"")+'"><label>Competition rules / notes</label><textarea id="proposalRules" rows="3">'+safe(comp.rules||"")+'</textarea><div class="proposal-photo"><label>Your competition photo</label><div class="fine">Create artwork with ChatGPT or upload a photo from your phone. The photo is saved to this fictional proposal and is not published until you approve.</div><label class="fine" for="proposalArtPrompt">Image description</label><textarea id="proposalArtPrompt" rows="2" style="width:100%;margin:6px 0;padding:10px;border-radius:9px" placeholder="Describe the pet, prize and style you want…">Create premium, photorealistic pet prize competition artwork for '+safe(comp.title)+'. No text, logos or watermarks.</textarea><button type="button" class="btn" id="createProposalArt">✦ Create with ChatGPT</button><label class="btn" style="display:inline-block;margin:8px 0">＋ Upload from phone<input id="proposalPhoto" type="file" accept="image/jpeg,image/png,image/webp" style="display:none"></label><div class="fine">Choose a JPG, PNG or WebP image under 8 MB.</div><img id="proposalPhotoPreview" alt="Competition photo preview" style="display:'+(comp.image_url?'block':'none')+';width:100%;max-height:180px;object-fit:cover;border-radius:10px;margin-top:8px" src="'+(comp.image_url||"")+'"><div id="proposalPhotoStatus" class="fine">'+(comp.image_url?'Photo attached':'Photo required before approval')+'</div></div></div><div class="modal-section"><h3>COMP PREVIEW · INSTANT-WIN REGISTER</h3><p>These winning ticket numbers were randomly allocated from this competition&#39;s own ticket pool before publication. You can change the animal emoji on each available prize tile; the ticket number and prize value stay locked.</p><div class="event" style="margin:10px 0;padding:12px"><b>GROWING COMPETITION · SUGGESTED PRIZE BUDGET</b><div class="form-grid"><label>Prize budget (% of maximum ticket turnover)<input id="proposalPrizeBudgetPercent" type="number" min="1" max="80" step="1" value="30"></label><label>Suggested total prize pot (£)<input id="proposalSuggestedPrizePot" type="text" readonly value="£0.00"></label></div><p class="fine">The suggested prize pot grows automatically as you increase ticket quantity or ticket price. This is a planning guide, not a guaranteed profit figure. You remain in control of the final prizes.</p><button type="button" class="btn" id="applySuggestedPrizePot">Apply suggested prize package</button></div><div class="form-grid" style="margin:10px 0"><label>Main prize value (£)<input id="proposalPrizeValueMirror" type="number" min="1" step="1" value="'+Number(comp.prize_value||0)+'" disabled></label><label>Instant-win prize total (£)<input id="proposalInstantTotal" type="text" readonly value="'+money(instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label><label>Total prize commitment (£)<input id="proposalTotalPrize" type="text" readonly value="'+money(Number(comp.prize_value||0)+instantWins.reduce((n,w)=>n+Number(w.prize_value||0),0))+'"></label></div><div id="proposalPrizeEditor" class="list">'+instantWins.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.prize_label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.prize_value||0)+'"></label><div class="fine">Current random ticket #'+String(w.ticket_number).padStart(String(comp.ticket_limit||0).length,"0")+' · icon '+safe(w.emoji||"🐾")+'</div><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("")+'</div><button type="button" class="btn" id="addInstantPrize">＋ Add another prize</button><p class="fine">Change prize descriptions and values, add or remove winners, and the total prize commitment and forecasts will update. Saving changes regenerates the random winning ticket numbers before publication. Gold = available; won tickets turn grey after a simulated win.</p></div><div class="modal-section"><h3>FINANCIAL CHECK · 50% / 70% / 100% SELL-THROUGH</h3><p><b>Viability at 70% (80% target profit margin):</b> '+safe(plan.viability||"Not checked")+'</p><p><b>Maximum ticket turnover:</b> '+money(gross)+'</p><p><b>Main prize cost:</b> '+money(comp.prize_value)+'</p><p><b>Instant-win prize commitment:</b> '+money(plan.instantPrizeCost||0)+'</p><p><b>Break-even estimate:</b> '+num(plan.breakEvenTickets)+' tickets</p>'+(plan.forecasts||[]).map(f=>'<p><b>'+Math.round(Number(f.sellThrough)*100)+'% sold:</b> '+money(f.revenue)+' revenue · '+money(f.profit)+' estimated profit</p>').join("")+'<p class="fine">Planning assumptions include 1.5% + £0.20/order payment fees, £84 marketing, £84 operating costs and 5% of positive surplus to Paw Fund. This is a fictional model, not actual supplier quotes, confirmed VAT treatment, legal approval or guaranteed profit.</p></div>';
  const financeInputs='<div class="modal-section"><h3>EDITABLE BUSINESS COST ASSUMPTIONS</h3><div class="form-grid"><label>Marketing (£)<input id="proposalMarketing" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.marketing??84)+'"></label><label>Operating costs (£)<input id="proposalOperating" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.operating??84)+'"></label><label>Payment fee (%)<input id="proposalFeePercent" type="number" min="0" max="100" step=".01" value="'+Number(plan.assumptions?.paymentFeePercent??1.5)+'"></label><label>Fee per order (£)<input id="proposalOrderFee" type="number" min="0" step=".01" value="'+Number(plan.assumptions?.perOrderFee??.20)+'"></label><label>Average tickets per order<input id="proposalTicketsOrder" type="number" min="1" step="1" value="'+Number(plan.assumptions?.averageTicketsPerOrder??2)+'"></label><label>Paw Fund (%)<input id="proposalPawPercent" type="number" min="0" max="100" step=".1" value="'+Number(plan.assumptions?.pawFundPercent??5)+'"></label></div><div id="proposalLiveForecast" class="fine" style="margin-top:10px"></div></div>';
  $("approvalModalBody").insertAdjacentHTML("beforeend",financeInputs);
  const readProposalPrizes=()=>Array.from($("proposalPrizeEditor")?.querySelectorAll(".proposal-prize-row")||[]).map(row=>({label:row.querySelector("[data-prize-label]")?.value.trim()||"",value:roundPrizeDown(row.querySelector("[data-prize-value]")?.value||0),emoji:"🐾"}));
  const renderProposalPrizeEditor=(items)=>{$("proposalPrizeEditor").innerHTML=items.map((w,i)=>'<div class="event proposal-prize-row" data-prize-row="'+i+'"><label>Prize description<input data-prize-label value="'+safe(w.label)+'" maxlength="120"></label><label>Prize value (£)<input data-prize-value type="number" min="1" step="1" value="'+roundPrizeDown(w.value||0)+'"></label><button type="button" class="btn" data-remove-prize="'+i+'">Remove prize</button></div>').join("");};
  const suggestedPrizePot=()=>roundPrizeDown(Math.max(0,Number($("proposalTicketLimit").value)||0)*Math.max(0,Number($("proposalTicketPrice").value)||0)*Math.min(80,Math.max(1,Number($("proposalPrizeBudgetPercent").value)||30))/100);
  const updateProposalPrizeTotals=()=>{const rows=readProposalPrizes(),extra=rows.reduce((n,w)=>n+(Number.isFinite(w.value)?roundPrizeDown(w.value):0),0),main=roundPrizeDown($("proposalPrizeValue").value);$("proposalInstantTotal").value=money(extra);$("proposalTotalPrize").value=money(main+extra);$("proposalSuggestedPrizePot").value=money(suggestedPrizePot());};
  $("applySuggestedPrizePot").onclick=()=>{const pot=suggestedPrizePot(),main=roundPrizeDown(pot*.6),instant=Math.max(0,pot-main),q=Math.max(1,Math.floor(Number($("proposalTicketLimit").value)||1)),count=Math.max(1,Math.min(100,Math.ceil(q/500),instant||1)),each=roundPrizeDown(instant/count);$("proposalPrizeValue").value=main.toFixed(2);$("proposalPrizeValueMirror").value=main.toFixed(2);const rows=Array.from({length:count},(_,i)=>({label:"Instant-win cash prize "+(i+1),value:each,emoji:"🐾"}));renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("addInstantPrize").onclick=()=>{const rows=readProposalPrizes();rows.push({label:"New instant-win prize",value:10});renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();};
  $("proposalPrizeEditor").addEventListener("click",event=>{const button=event.target.closest("[data-remove-prize]");if(!button)return;const rows=readProposalPrizes();rows.splice(Number(button.dataset.removePrize),1);renderProposalPrizeEditor(rows);updateProposalPrizeTotals();updateProposalForecast();});
  $("proposalPrizeEditor").addEventListener("input",()=>{updateProposalPrizeTotals();updateProposalForecast();});
  const updateProposalForecast=()=>{
    const q=Math.max(0,Math.floor(Number($("proposalTicketLimit").value)||0)),p=Math.max(0,Number($("proposalTicketPrice").value)||0),main=roundPrizeDown($("proposalPrizeValue").value),extra=readProposalPrizes().reduce((n,w)=>n+roundPrizeDown(w.value),0);
    const marketing=Number($("proposalMarketing").value)||0,operating=Number($("proposalOperating").value)||0,fee=Number($("proposalFeePercent").value)||0,orderFee=Number($("proposalOrderFee").value)||0,avg=Math.max(1,Number($("proposalTicketsOrder").value)||1),pawRate=Number($("proposalPawPercent").value)||0;
    const prize=main+extra,gross=q*p;let html='<b>Live recalculation · maximum turnover '+money(gross)+'</b>';
    for(const ratio of [.5,.7,1]){const tickets=Math.floor(q*ratio),revenue=tickets*p,fees=revenue*fee/100+Math.max(1,Math.ceil(tickets/avg))*orderFee,before=revenue-prize-fees-marketing-operating,paw=Math.max(0,before)*pawRate/100,profit=before-paw;html+='<p>'+Math.round(ratio*100)+'% sold ('+tickets.toLocaleString('en-GB')+'): '+money(revenue)+' revenue · '+money(profit)+' estimated profit · '+money(paw)+' Paw Fund</p>';}
    $("proposalLiveForecast").innerHTML=html;
  };
  ["proposalPrizeValue","proposalTicketPrice","proposalTicketLimit","proposalPrizeBudgetPercent","proposalMarketing","proposalOperating","proposalFeePercent","proposalOrderFee","proposalTicketsOrder","proposalPawPercent"].forEach(id=>$(id).addEventListener("input",updateProposalForecast));
  $("proposalPrizeValue").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketPrice").addEventListener("input",updateProposalPrizeTotals);
  $("proposalTicketLimit").addEventListener("input",updateProposalPrizeTotals);
  $("proposalPrizeBudgetPercent").addEventListener("input",updateProposalPrizeTotals);
  updateProposalPrizeTotals();
  updateProposalForecast();
  $("approvalModalActions").innerHTML='<button class="btn" type="button" id="saveProposal">Save edits &amp; photo</button><button class="btn primary" type="button" id="approveProposal" disabled>Approve and publish to demo shop</button><button class="btn" type="button" id="rejectProposal">Reject proposal</button>';
  let imageData=comp.image_url||"";
  let photoSaved=!!comp.image_url;
  $("createProposalArt").onclick=async()=>{const prompt=$("proposalArtPrompt").value.trim();try{window.open("https://chatgpt.com/","_blank");await navigator.clipboard.writeText(prompt);$("proposalPhotoStatus").textContent="Prompt copied. In ChatGPT, create the image, save it to your phone, then return here and tap Upload from phone.";}catch(e){$("proposalPhotoStatus").textContent="ChatGPT opened. Copy the image description above, create the image, save it to your phone, then upload it here.";}};
  const fileInput=$("proposalPhoto");
  fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){$("proposalPhotoStatus").textContent="Choose a JPG, PNG or WebP photo under 8 MB.";fileInput.value="";return;}try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});const img=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=reject;x.src=data});const canvas=document.createElement("canvas");const scale=Math.min(1,1200/img.width,900/img.height);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);imageData=canvas.toDataURL("image/jpeg",.78);$("proposalPhotoPreview").src=imageData;$("proposalPhotoPreview").style.display="block";photoSaved=false;$("proposalPhotoStatus").textContent="Photo ready — tap Save edits & photo."; $("approveProposal").disabled=true;}catch(e){$("proposalPhotoStatus").textContent="Could not read that photo. Please try another."}};
  $("approvalModalBody").querySelectorAll("[data-save-win-emoji]").forEach(button=>button.onclick=async()=>{const ticket=Number(button.dataset.saveWinEmoji),field=$("approvalModalBody").querySelector('[data-win-emoji="'+ticket+'"]');try{await api("/api/admin/demo/control",{action:"instant_win_emoji",value:{competition_key:comp.competition_key,ticket_number:ticket,emoji:field.value}});await refresh();alert("Animal icon saved. The winning ticket number and prize value have not changed.");}catch(e){alert(e.message)}});
  $("saveProposal").onclick=async()=>{try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await refresh();photoSaved=!!imageData;$("proposalPhotoStatus").textContent="Photo saved. Still waiting for your explicit approval.";$("approveProposal").disabled=!photoSaved;}catch(e){alert(e.message)}};
  $("approveProposal").disabled=!photoSaved;
  $("approveProposal").onclick=async()=>{if(!imageData||!photoSaved){alert("Add your competition photo and tap Save edits & photo before approving.");return;}try{await api("/api/admin/demo/control",{action:"competition_edit",value:{id:comp.id,title:$("proposalTitle").value,prize:$("proposalPrize").value,prize_value:$("proposalPrizeValue").value,ticket_price:$("proposalTicketPrice").value,ticket_limit:$("proposalTicketLimit").value,description:$("proposalDescription").value,closing_date:$("proposalClosingDate").value,rules:$("proposalRules").value,image_url:imageData,instant_prizes:readProposalPrizes(),marketing_cost:$("proposalMarketing").value,operating_cost:$("proposalOperating").value,payment_fee_percent:$("proposalFeePercent").value,per_order_fee:$("proposalOrderFee").value,average_tickets_per_order:$("proposalTicketsOrder").value,paw_fund_percent:$("proposalPawPercent").value}});await api("/api/admin/demo/control",{action:"approval",value:{id:activeApprovalId,decision:"approved"}});activeApprovalId=null;closeModal("approvalModal");await refresh();}catch(e){alert(e.message)}};
  $("rejectProposal").onclick=()=>decidePopupApproval("rejected");
  $("approvalModal").classList.add("open");return;
 }
 $("approvalModalTitle").textContent=a.title;
 $("approvalModalBody").innerHTML='<div class="modal-section"><h3>WHY THE ROBOTS NEED YOU</h3><p>'+safe(a.details)+'</p></div>';
 $("approvalModalActions").innerHTML='<button class="btn primary" type="button" id="popupApprove">Approve demo only</button><button class="btn" type="button" id="popupReject">Reject</button>';
 $("popupApprove").onclick=()=>decidePopupApproval("approved");$("popupReject").onclick=()=>decidePopupApproval("rejected");$("approvalModal").classList.add("open");
}
async function decidePopupApproval(decision){if(!activeApprovalId)return;const id=activeApprovalId;activeApprovalId=null;closeModal("approvalModal");await control("approval",{id,decision});}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refresh(){try{render(await api("/api/admin/demo/state"));}catch(e){$("runStatus").textContent="● CONNECTION ISSUE";$("feed").textContent=e.message;}}
$("simulationToggle").addEventListener("click",async()=>{const running=currentDemoData?.state?.status==="running";const button=$("simulationToggle");button.disabled=true;try{await control(running?"pause":"resume");}finally{button.disabled=false;}});
async function control(action,value){const button=action==="paw_contribution"?$("addPaw"):null;if(button)button.disabled=true;const requestId=["paw_contribution","withdrawal_request"].includes(action)?(action==="paw_contribution"?"paw-":"withdrawal-")+Date.now()+"-"+Math.random().toString(36).slice(2):undefined;try{await api("/api/admin/demo/control",{action,value,requestId});await refresh();}catch(e){alert(e.message);}finally{if(button)button.disabled=false;}}
$("createTestWithdrawal").onclick=()=>{if(!confirm("Create a fictional £1,250 winner withdrawal request? This is a training scenario only."))return;control("withdrawal_request",{test:true});};
$("toggleCompetitionCreation").onclick=()=>control("competition_creation",!currentDemoData?.state?.competitionCreationPaused);$("createExtraCompetition").onclick=()=>control("create_extra_competition");
$("addPaw").onclick=()=>{const amount=Number($("pawAmount").value);if(!Number.isFinite(amount)||amount<=0){alert("Enter an amount greater than £0.");return;}control("paw_contribution",amount).then(()=>{$("pawAmount").value="";});};
$("pause").onclick=()=>control("pause");$("resume").onclick=()=>control("resume");$("advance").onclick=()=>control("advance");$("scenario").onchange=async e=>{await control("scenario",e.target.value);await control("advance");};$("speed").onchange=async e=>{await control("speed",Number(e.target.value));await control("advance");};$("reset").onclick=async()=>{if(!confirm("Reset the entire fictional demo business and its history? This cannot be undone."))return;const button=$("reset");button.disabled=true;button.textContent="Resetting…";$("runStatus").textContent="● RESETTING DEMO";try{const result=await api("/api/admin/demo/control",{action:"reset"});render(result);$("runStatus").textContent="● RESET COMPLETE";button.textContent="Reset complete";alert("Demo reset successfully. Visitors, sales, members, competitions and demo finance are back to zero. Press Start demo and your first pre-made competition will be prepared for your approval.");}catch(error){$("runStatus").textContent="● RESET FAILED";button.textContent="Try reset again";alert("The demo was NOT reset. "+(error?.message||"Please check your admin session and try again."));}finally{button.disabled=false;}};
document.addEventListener("click",event=>{const button=event.target.closest(".app-tabs button[data-app-view]");if(!button)return;event.preventDefault();event.stopPropagation();const view=button.dataset.appView;if(!["home","team","competitions","performance","alerts","more"].includes(view))return;document.body.dataset.appView=view;document.querySelectorAll(".app-tabs button[data-app-view]").forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-current",active?"page":"false");});const wrap=document.querySelector(".wrap");if(wrap)wrap.scrollTo({top:0,behavior:"auto"});});refresh();
</script></body></html>`;
}
