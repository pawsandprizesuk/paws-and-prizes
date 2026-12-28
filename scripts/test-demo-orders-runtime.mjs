import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { demoControl, demoTick } from "../src/demo-business.js";

// An isolated in-memory SQLite adapter for the subset of D1 used by demo-business.
// No Cloudflare credentials, remote database, production records or payments are used.
class SQLiteStatement {
  constructor(db, sql) { this.db=db; this.sql=sql; this.values=[]; }
  bind(...values) { this.values=values; return this; }
  async run() {
    const result=this.db.sqlite.prepare(this.sql).run(...this.values);
    return {meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid||0)}};
  }
  async all() { return {results:this.db.sqlite.prepare(this.sql).all(...this.values)}; }
  async first(column) {
    const row=this.db.sqlite.prepare(this.sql).get(...this.values)||null;
    return column&&row?row[column]:row;
  }
}
class SQLiteD1 {
  constructor() { this.sqlite=new DatabaseSync(":memory:"); }
  prepare(sql) { return new SQLiteStatement(this,sql); }
  async batch(statements) {
    this.sqlite.exec("BEGIN");
    try {
      const results=[];
      for (const statement of statements) results.push(await statement.run());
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
const originalNow=Date.now;
const fixedNow=Date.parse("2026-12-28T12:00:00.000Z");
Date.now=()=>fixedNow;
try {
  // Calling the real control path creates the complete demo schema and seed state.
  const state=await demoControl(db,"pause",null);
  await db.prepare(`INSERT INTO pp_demo_competitions
    (competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json)
    VALUES(?,?,?,?,?,?,?,?,?)`)
    .bind("order-runtime-comp","Test cash prize","£10 cash",10,1,1000,"owner_approved_demo",
      "2026-12-28T11:00:00.000Z",JSON.stringify({totalPrizeCost:10})).run();

  state.ownerStarted=true;
  state.status="running";
  state.competitionCreationPaused=true;
  state.startedAt="2026-12-28T11:00:00.000Z";
  state.trialEndsAt="2027-01-27T11:00:00.000Z";
  state.lastTickAt=null;
  state.speed=1;
  state.scenario="balanced";

  // First run creates fictional customers, orders and ticket allocations.
  await demoTick(db,"manual",state);
  const first=await db.prepare(`SELECT
    (SELECT COUNT(*) FROM pp_demo_orders WHERE competition_key='order-runtime-comp') AS orders,
    (SELECT COUNT(*) FROM pp_demo_entries WHERE competition_key='order-runtime-comp') AS entries,
    (SELECT COALESCE(SUM(amount),0) FROM pp_demo_orders WHERE competition_key='order-runtime-comp') AS order_revenue,
    (SELECT COALESCE(SUM(ticket_quantity),0) FROM pp_demo_orders WHERE competition_key='order-runtime-comp') AS ordered_tickets`).first();

  assert.ok(first.orders>0,"The simulated trading cycle should create at least one fictional order.");
  assert.ok(first.entries>0,"The simulated trading cycle should allocate fictional tickets.");
  assert.equal(first.entries,first.ordered_tickets,"Persisted ticket entries must reconcile to the stored order quantities.");
  assert.equal(first.entries,new Set((await db.prepare("SELECT ticket_number FROM pp_demo_entries WHERE competition_key='order-runtime-comp'").all()).results.map(x=>x.ticket_number)).size,
    "A competition must never allocate the same ticket number twice.");
  assert.equal(first.order_revenue,Number((first.ordered_tickets*1).toFixed(2)),
    "Order revenue must match successfully allocated tickets at the configured ticket price.");

  // Repeat the exact same tick key. INSERT OR IGNORE must prevent duplicate orders
  // from inflating persisted orders, ticket entries, customer counters or sales totals.
  const stateAfterFirst=await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first();
  const secondState=JSON.parse(stateAfterFirst.state_json);
  await demoTick(db,"manual",secondState);
  const second=await db.prepare(`SELECT
    (SELECT COUNT(*) FROM pp_demo_orders WHERE competition_key='order-runtime-comp') AS orders,
    (SELECT COUNT(*) FROM pp_demo_entries WHERE competition_key='order-runtime-comp') AS entries,
    (SELECT COALESCE(SUM(amount),0) FROM pp_demo_orders WHERE competition_key='order-runtime-comp') AS order_revenue,
    (SELECT COALESCE(SUM(ticket_quantity),0) FROM pp_demo_orders WHERE competition_key='order-runtime-comp') AS ordered_tickets`).first();
  assert.deepEqual(second,first,"Replaying an identical tick must not duplicate persisted orders, tickets or revenue.");

  const customerTotals=await db.prepare(`SELECT
    COALESCE(SUM(order_count),0) AS orders,
    COALESCE(SUM(ticket_count),0) AS tickets,
    COALESCE(SUM(total_spend),0) AS spend
    FROM pp_demo_customers`).first();
  assert.equal(customerTotals.orders,first.orders,"Customer order counters must reconcile to successful orders.");
  assert.equal(customerTotals.tickets,first.entries,"Customer ticket counters must reconcile to successful ticket allocations.");
  assert.equal(customerTotals.spend,first.order_revenue,"Customer spend must reconcile to successful order revenue.");

  // A sold-out competition must close and wait. It must not select a main-draw
  // winner until the explicit owner control is used.
  await db.prepare(`INSERT INTO pp_demo_competitions
    (competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json)
    VALUES(?,?,?,?,?,?,?,?,?)`)
    .bind("soldout-test-comp","Owner draw approval test","£5 cash",5,1,1,"owner_approved_demo",
      "2026-12-28T11:00:00.000Z",JSON.stringify({totalPrizeCost:5})).run();
  const beforeSoldout=JSON.parse((await db.prepare("SELECT state_json FROM pp_demo_state WHERE id=1").first()).state_json);
  Date.now=()=>fixedNow+3600000;
  await demoTick(db,"manual",beforeSoldout);
  const soldout=await db.prepare("SELECT status,ticket_limit,(SELECT COUNT(*) FROM pp_demo_entries WHERE competition_key=?) AS sold FROM pp_demo_competitions WHERE competition_key=?")
    .bind("soldout-test-comp","soldout-test-comp").first();
  assert.equal(soldout.sold,1,"The tiny test competition should sell out during the synthetic cycle.");
  assert.equal(soldout.status,"closed_awaiting_draw","A sold-out competition must close and wait for owner approval.");
  assert.equal(await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_winners WHERE competition_key='soldout-test-comp'").first().then(x=>x.total),0,
    "The simulator must never draw a main winner automatically on sell-out.");

  await demoControl(db,"draw_winner",{competition_key:"soldout-test-comp"});
  const completed=await db.prepare("SELECT status FROM pp_demo_competitions WHERE competition_key='soldout-test-comp'").first();
  const winnerCount=await db.prepare("SELECT COUNT(*) AS total FROM pp_demo_winners WHERE competition_key='soldout-test-comp'").first();
  assert.equal(completed.status,"completed_demo","Owner-authorised draw should complete the competition.");
  assert.equal(winnerCount.total,1,"Owner-authorised draw should record exactly one main winner.");
  await assert.rejects(
    () => demoControl(db,"draw_winner",{competition_key:"soldout-test-comp"}),
    /not waiting for an owner-authorised draw/,
    "A completed competition must not be drawn twice."
  );

  console.log("Demo runtime integration passed: order/ticket reconciliation, unique tickets, duplicate-tick idempotency, sold-out closure, no automatic draw, explicit owner draw and duplicate-draw protection.");
} finally {
  Date.now=originalNow;
  db.close();
}
