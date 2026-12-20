import assert from "node:assert/strict";
import { getDemoFinanceReport, postDemoFinanceEntry, syncDemoPawFundAllocation } from "../src/demo-finance.js";

class FakeStatement {
  constructor(db,sql){this.db=db;this.sql=sql;this.values=[];}
  bind(...values){this.values=values;return this;}
  async run(){
    if(this.sql.includes("INSERT OR IGNORE INTO pp_demo_finance_ledger")){
      const [entry_key,competition_key,entry_type,category,amount,description,source_key,created_at]=this.values;
      if(this.db.entries.has(entry_key))return {meta:{changes:0}};
      this.db.entries.set(entry_key,{id:++this.db.nextId,entry_key,competition_key,entry_type,category,amount,description,source_key,created_at});
      return {meta:{changes:1}};
    }
    return {meta:{changes:0}};
  }
  async first(){
    if(this.sql.includes("FROM pp_demo_finance_ledger WHERE competition_key='__business__'")){
      const expenses=[...this.db.entries.values()].filter(x=>x.competition_key==="__business__"&&x.entry_type==="expense").reduce((n,x)=>n+x.amount,0);
      return {expenses};
    }
    return null;
  }
  async all(){
    const entries=[...this.db.entries.values()];
    if(this.sql.includes("GROUP BY competition_key,entry_type,category")){
      const grouped=new Map();
      for(const row of entries){
        const key=[row.competition_key,row.entry_type,row.category].join("|");
        const item=grouped.get(key)||{competition_key:row.competition_key,entry_type:row.entry_type,category:row.category,amount:0,entries:0};
        item.amount+=row.amount;item.entries++;grouped.set(key,item);
      }
      return {results:[...grouped.values()]};
    }
    if(this.sql.includes("GROUP BY competition_key")){
      const grouped=new Map();
      for(const row of entries.filter(x=>x.competition_key!=="__business__")){
        const item=grouped.get(row.competition_key)||{competition_key:row.competition_key,income:0,expenses:0,allocated:0,last_id:0};
        if(row.entry_type==="income")item.income+=row.amount;
        if(row.entry_type==="expense")item.expenses+=row.amount;
        if(row.category==="paw_fund"&&row.entry_type==="allocation")item.allocated+=row.amount;
        if(row.category==="paw_fund"&&row.entry_type==="allocation_reversal")item.allocated-=row.amount;
        item.last_id=Math.max(item.last_id,row.id);grouped.set(row.competition_key,item);
      }
      return {results:[...grouped.values()]};
    }
    if(this.sql.includes("FROM pp_demo_competitions")){
      return {results:this.db.competitions};
    }
    return {results:[]};
  }
}
class FakeD1 {
  constructor(){this.entries=new Map();this.nextId=0;this.competitions=[
    {competition_key:"comp-a",title:"Competition A",status:"archived_demo"},
    {competition_key:"comp-b",title:"Competition B",status:"completed_demo"}
  ];}
  prepare(sql){return new FakeStatement(this,sql);}
}
const db=new FakeD1();
const add=(key,comp,type,category,amount)=>postDemoFinanceEntry(db,{
  entryKey:key,competitionKey:comp,entryType:type,category,amount,
  description:key,sourceKey:key,createdAt:"2026-12-20T00:00:00.000Z"
});

await add("a-sale","comp-a","income","ticket_sales",1000);
await add("a-fees","comp-a","expense","payment_fees",20);
await add("a-marketing","comp-a","expense","marketing",30);
await add("a-ops","comp-a","expense","operating_costs",40);
await add("a-prize-cost","comp-a","expense","prize_cost",200);
await add("a-refund","comp-a","expense","refunds",10);
await add("a-prize-paid","comp-a","settlement","prize_settlement",50);

await add("b-sale","comp-b","income","ticket_sales",500);
await add("b-fees","comp-b","expense","payment_fees",40);
await add("b-marketing","comp-b","expense","marketing",30);
await add("b-ops","comp-b","expense","operating_costs",30);
await add("b-prize-cost","comp-b","expense","prize_cost",500);

await add("business-overhead","__business__","expense","operating_costs",50);
await syncDemoPawFundAllocation(db,"__business__");

await add("manual-paw-fund","__business__","allocation","paw_fund",10);
await add("reinvestment","__business__","allocation","business_reinvestment",100);
await add("equipment","__business__","settlement","equipment_purchase",40);
await add("equipment-extra","__business__","settlement","equipment_purchase",70);

const report=await getDemoFinanceReport(db);
const a=report.competitions.find(x=>x.competition_key==="comp-a");
const b=report.competitions.find(x=>x.competition_key==="comp-b");
assert.equal(a.pre_allocation_profit,700);
assert.equal(b.pre_allocation_profit,-100);
assert.equal(a.paw_fund,27.5);
assert.equal(b.paw_fund,0,"A loss-making competition must not receive a Paw Fund allocation.");
assert.equal(report.totals.income,1500);
assert.equal(report.totals.expenses,950);
assert.equal(report.totals.pre_allocation_profit,550);
assert.equal(report.totals.paw_fund,37.5,"The 5% automatic contribution plus the separate owner top-up must reconcile.");
assert.equal(report.totals.retained_profit,512.5);
assert.equal(report.totals.prizes_paid,50);
assert.equal(report.totals.prize_reserve,650);
assert.equal(report.totals.reinvestment_allocated,100);
assert.equal(report.totals.reinvestment_reserve,0,"Equipment purchases beyond the earmarked reinvestment reserve must use additional available cash.");
assert.equal(report.totals.equipment_spend,110);
assert.equal(report.totals.unallocated_retained_profit,412.5);
assert.equal(report.totals.cash_available,402.5);
assert.equal(report.competitions.length,2,"Archived and completed competitions must remain in the lifetime finance report.");
console.log("Demo finance reconciliation passed: competition losses, business overhead, Paw Fund, prize settlements, reserves, reinvestment and lifetime totals.");
