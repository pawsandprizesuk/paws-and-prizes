import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { demoControl, demoPublicCompetitions } from "../src/demo-business.js";
import { getDemoFinanceReport, postDemoFinanceEntry, syncDemoPawFundAllocation } from "../src/demo-finance.js";
import worker from "../src/index.js";

// SQLite-backed D1 adapter.
// Runs only against an in-memory database; no Cloudflare credentials or production data. This exercises the real schema and business functions
// against an isolated SQL database without connecting to Cloudflare or production.
class SQLiteD1Statement {
  constructor(db, sql) { this.db=db; this.sql=sql; this.values=[]; }
  bind(...values) { this.values=values; return this; }
  run() {
    const result=this.db.sqlite.prepare(this.sql).run(...this.values);
    return {meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid||0)}};
  }
  all() { return {results:this.db.sqlite.prepare(this.sql).all(...this.values)}; }
  first(column) {
    const row=this.db.sqlite.prepare(this.sql).get(...this.values)||null;
    return column&&row?row[column]:row;
  }
}
class SQLiteD1 {
  constructor() { this.sqlite=new DatabaseSync(":memory:"); }
  prepare(sql) { return new SQLiteD1Statement(this,sql); }
  batch(statements) {
    this.sqlite.exec("BEGIN");
    try {
      const results=statements.map(statement=>statement.run());
      this.sqlite.exec("COMMIT");
      return results;
    } catch(error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }
  close() { this.sqlite.close(); }
}
const db=new SQLiteD1();
const createdAt="2026-12-20T12:00:00.000Z";
const financialA={totalPrizeCost:250,mainPrizeCost:200,instantPrizeCost:50,instantWinCount:1,noInstantWinCount:99};
const financialB={totalPrizeCost:100,mainPrizeCost:100,instantPrizeCost:0,instantWinCount:0,noInstantWinCount:100};

async function createAndPublish({key,title,prize,value,price,limit,financial}) {
  await db.prepare("INSERT INTO pp_demo_competitions(competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json) VALUES(?,?,?,?,?,?,?,?,?)")
    .bind(key,title,prize,value,price,limit,"awaiting_owner_review",createdAt,JSON.stringify(financial)).run();
  await db.prepare("INSERT INTO pp_demo_approvals(approval_key,category,title,details,status,created_at) VALUES(?,?,?,?,?,?)")
    .bind("competition:"+key,"competition_proposal","Approve "+title,"Test proposal","pending",createdAt).run();
  const row=await db.prepare("SELECT id FROM pp_demo_approvals WHERE approval_key=?").bind("competition:"+key).first();
  await demoControl(db,"approval",{id:row.id,decision:"approved"});
  const comp=await db.prepare("SELECT id FROM pp_demo_competitions WHERE competition_key=?").bind(key).first();
  await demoControl(db,"competition_edit",{id:comp.id,title,prize,prize_value:value,ticket_price:price,ticket_limit:limit,description:"Isolated runtime test competition",rules:"Demo rules",image_url:"https://example.test/prize.jpg",closing_date:"2027-01-31T18:00:00.000Z"});
  const artwork=await db.prepare("SELECT id FROM pp_demo_approvals WHERE approval_key=?").bind("competition-artwork:"+key).first();
  await demoControl(db,"approval",{id:artwork.id,decision:"approved"});
  const published=await db.prepare("SELECT status FROM pp_demo_competitions WHERE competition_key=?").bind(key).first();
  assert.equal(published.status,"owner_approved_demo","Final owner approval must publish the competition.");
}

try {
  // Initialise the complete demo schema through the real business function.
  await demoControl(db,"visit",null);
  await createAndPublish({key:"runtime-comp-a",title:"Runtime Competition A",prize:"Pet hamper",value:200,price:2,limit:100,financial:financialA});
  await createAndPublish({key:"runtime-comp-b",title:"Runtime Competition B",prize:"Pet bundle",value:100,price:1,limit:100,financial:financialB});

  // Record fictional ticket entries and an instant-win result against real tables.
  await db.prepare("INSERT INTO pp_demo_entries(entry_key,competition_key,ticket_number,customer_name,customer_email,created_at) VALUES(?,?,?,?,?,?)")
    .bind("entry-a-1","runtime-comp-a",1,"Private Test Customer","private@example.test",createdAt).run();
  await db.prepare("INSERT INTO pp_demo_instant_wins(competition_key,ticket_number,prize_label,prize_value,status,winner_name,winner_email,won_at) VALUES(?,?,?,?,?,?,?,?)")
    .bind("runtime-comp-a",2,"Treat bundle",50,"won","Private Instant Winner","instant@example.test",createdAt).run();
  await db.prepare("INSERT INTO pp_demo_winners(competition_key,ticket_number,customer_name,customer_email,prize,status,drawn_at) VALUES(?,?,?,?,?,?,?)")
    .bind("runtime-comp-a",1,"Private Main Winner","winner@example.test","Pet hamper","winner_selected",createdAt).run();

  // Exercise the actual append-only ledger and consolidated allocation logic.
  const add=async(entryKey,competitionKey,entryType,category,amount)=>postDemoFinanceEntry(db,{
    entryKey,competitionKey,entryType,category,amount,description:entryKey,sourceKey:entryKey,createdAt
  });
  await add("a-sales","runtime-comp-a","income","ticket_sales",1000);
  await add("a-fees","runtime-comp-a","expense","payment_fees",30);
  await add("a-marketing","runtime-comp-a","expense","marketing",50);
  await add("a-ops","runtime-comp-a","expense","operating_costs",40);
  await add("b-sales","runtime-comp-b","income","ticket_sales",50);
  await add("b-fees","runtime-comp-b","expense","payment_fees",5);
  await add("b-marketing","runtime-comp-b","expense","marketing",10);
  await add("b-ops","runtime-comp-b","expense","operating_costs",20);
  await add("business-overhead","__business__","expense","operating_costs",20);
  await syncDemoPawFundAllocation(db,"__business__",createdAt);

  const report=await getDemoFinanceReport(db);
  const a=report.competitions.find(x=>x.competition_key==="runtime-comp-a");
  const b=report.competitions.find(x=>x.competition_key==="runtime-comp-b");
  assert.equal(a.pre_allocation_profit,630);
  assert.equal(b.pre_allocation_profit,-85,"Loss-making competition must remain visible as a loss.");
  assert.equal(report.totals.income,1050);
  assert.equal(report.totals.expenses,525);
  assert.equal(report.totals.pre_allocation_profit,525);
  assert.equal(report.totals.paw_fund,26.25);
  assert.equal(report.totals.retained_profit,498.75);
  assert.equal(report.totals.prize_reserve,350);
  assert.equal(report.competitions.length,2);

  // Verify the real Worker public route strips customer identities and finance data.
  const response=await worker.fetch(new Request("https://demo.example.test/api/public-demo-competitions"),{DB:db});
  assert.equal(response.status,200);
  const publicRows=await response.json();
  const publicA=publicRows.find(x=>x.competition_key==="runtime-comp-a");
  assert.ok(publicA,"Owner-approved competition must appear in the public feed.");
  assert.equal(publicA.tickets_sold,1);
  assert.equal(publicA.winner.ticket_number,1);
  assert.equal("customer_name" in publicA.winner,false);
  assert.equal("financial" in publicA,false);
  assert.equal("customer_email" in publicA,false);
  assert.equal("winner_name" in publicA.instant_wins[0],false);
  assert.equal(JSON.stringify(publicRows).includes("private@example.test"),false);
  assert.equal(JSON.stringify(publicRows).includes("winner@example.test"),false);

  // Archive removes a finished competition from the shop but never its finance history.
  await db.prepare("UPDATE pp_demo_competitions SET status='completed_demo' WHERE competition_key='runtime-comp-a'").run();
  await demoControl(db,"competition_archive",{competition_key:"runtime-comp-a"});
  const afterArchive=await getDemoFinanceReport(db);
  assert.ok(afterArchive.competitions.some(x=>x.competition_key==="runtime-comp-a"&&x.status==="archived_demo"));
  const afterFeed=await demoPublicCompetitions(db);
  assert.equal(afterFeed.some(x=>x.competition_key==="runtime-comp-a"),false);
  assert.ok(afterFeed.some(x=>x.competition_key==="runtime-comp-b"));

  // Exercise the autonomous trading cycle with persistent customer identities.
  // One pre-existing customer is seeded so returning purchases can be observed
  // independently from newly registered fictional customers.
  await db.prepare("INSERT INTO pp_demo_customers(customer_key,customer_name,customer_email,created_at,order_count,ticket_count,total_spend) VALUES(?,?,?,?,?,?,?)")
    .bind("demo-customer-returning-seed","Alex Morgan","returning@example.test","2026-12-19T12:00:00.000Z",1,2,2).run();
  await db.prepare("INSERT INTO pp_demo_competitions(competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json) VALUES(?,?,?,?,?,?,?,?,?)")
    .bind("runtime-customer-journey","Customer Journey Test","Pet bundle",100,1,10000,"open_demo",createdAt,JSON.stringify(financialB)).run();
  await demoControl(db,"resume");
  await demoControl(db,"scenario","surge");
  for(let i=0;i<12;i++) await demoControl(db,"advance");
  const repeatCustomer=await db.prepare("SELECT customer_key,order_count,ticket_count,total_spend FROM pp_demo_customers WHERE order_count>1 ORDER BY order_count DESC LIMIT 1").first();
  assert.ok(repeatCustomer,"At least one fictional customer should return and place another recorded order.");
  const customerState=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  const customerStats=JSON.parse(customerState.state_json);
  assert.ok(Number(customerStats.newCustomers)>0,"New fictional customers should be counted separately.");
  assert.ok(Number(customerStats.returningOrders)>0,"Returning customer orders should be counted separately.");
  const repeatedOrderCount=await db.prepare("SELECT COUNT(*) AS count FROM pp_demo_orders WHERE customer_key=?").bind(repeatCustomer.customer_key).first();
  assert.ok(Number(repeatedOrderCount.count)>1,"Repeat purchases must be separate order records linked to the same customer.");
  const duplicateTickets=await db.prepare("SELECT COUNT(*) AS duplicates FROM (SELECT competition_key,ticket_number,COUNT(*) AS n FROM pp_demo_entries GROUP BY competition_key,ticket_number HAVING n>1)").first();
  assert.equal(Number(duplicateTickets.duplicates),0,"Random ticket allocation must never duplicate a ticket within a competition.");

  console.log("Demo runtime integration passed: real SQL schema, two-stage owner approval, finance reconciliation, random unique ticket records, persistent repeat-customer orders, public privacy projection, archive and retained finance history.");
} finally {
  db.close();
}
