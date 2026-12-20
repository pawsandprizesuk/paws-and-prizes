const money = value => Number((Number(value || 0)).toFixed(2));
const demoFinanceSchemaPromises = new WeakMap();

export async function ensureDemoFinanceLedger(db) {
  const ready = demoFinanceSchemaPromises.get(db);
  if (ready) return ready;
  const pending = (async () => {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS pp_demo_finance_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_key TEXT NOT NULL UNIQUE,
      competition_key TEXT NOT NULL,
      entry_type TEXT NOT NULL CHECK(entry_type IN ('income','expense','allocation','allocation_reversal','settlement')),
      category TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount >= 0),
      description TEXT NOT NULL,
      source_key TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_finance_comp_date_idx ON pp_demo_finance_ledger(competition_key,created_at,id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pp_demo_finance_type_category_idx ON pp_demo_finance_ledger(entry_type,category)").run();
  })().catch(error => {
    demoFinanceSchemaPromises.delete(db);
    throw error;
  });
  demoFinanceSchemaPromises.set(db,pending);
  return pending;
}

export async function postDemoFinanceEntry(db, entry) {
  await ensureDemoFinanceLedger(db);
  const amount = money(entry.amount);
  if (!entry.entryKey || !entry.competitionKey || !entry.category || !entry.description ||
      !['income','expense','allocation','allocation_reversal','settlement'].includes(entry.entryType) ||
      !Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid demo finance ledger entry.");
  }
  if (amount === 0) return false;
  const result = await db.prepare(
    "INSERT OR IGNORE INTO pp_demo_finance_ledger(entry_key,competition_key,entry_type,category,amount,description,source_key,created_at) VALUES(?,?,?,?,?,?,?,?)"
  ).bind(entry.entryKey,entry.competitionKey,entry.entryType,entry.category,amount,
    entry.description,entry.sourceKey || "",entry.createdAt || new Date().toISOString()).run();
  return Number(result.meta?.changes || 0) > 0;
}

export async function syncDemoPawFundAllocation(db, _competitionKey, createdAt = new Date().toISOString()) {
  await ensureDemoFinanceLedger(db);
  const [rows,business] = await Promise.all([
    db.prepare(`
      SELECT competition_key,
        COALESCE(SUM(CASE WHEN entry_type='income' THEN amount ELSE 0 END),0) AS income,
        COALESCE(SUM(CASE WHEN entry_type='expense' THEN amount ELSE 0 END),0) AS expenses,
        COALESCE(SUM(CASE WHEN entry_type='allocation' AND category='paw_fund' THEN amount ELSE 0 END),0) -
        COALESCE(SUM(CASE WHEN entry_type='allocation_reversal' AND category='paw_fund' THEN amount ELSE 0 END),0) AS allocated,
        COALESCE(MAX(id),0) AS last_id
      FROM pp_demo_finance_ledger
      WHERE competition_key!='__business__'
      GROUP BY competition_key
      ORDER BY competition_key
    `).all(),
    db.prepare("SELECT COALESCE(SUM(amount),0) AS expenses FROM pp_demo_finance_ledger WHERE competition_key='__business__' AND entry_type='expense'").first()
  ]);
  const competitions=rows.results||[];
  const totalBeforeAllocation=money(competitions.reduce((sum,row)=>sum+Number(row.income||0)-Number(row.expenses||0),0)-Number(business?.expenses||0));
  const positiveCompetitionResults=competitions.reduce((sum,row)=>sum+Math.max(0,Number(row.income||0)-Number(row.expenses||0)),0);
  const target=money(Math.max(0,totalBeforeAllocation)*0.05);
  const eligible=competitions.filter(row=>Number(row.income||0)-Number(row.expenses||0)>0);
  const lastEligibleKey=eligible.length?eligible[eligible.length-1].competition_key:null;
  let allocated=0;
  for(let i=0;i<competitions.length;i++){
    const row=competitions[i];
    const positiveResult=Math.max(0,Number(row.income||0)-Number(row.expenses||0));
    const share=positiveResult<=0||positiveCompetitionResults<=0?0:row.competition_key===lastEligibleKey?money(target-allocated):money(target*positiveResult/positiveCompetitionResults);
    allocated=money(allocated+share);
    const current=money(row.allocated||0),delta=money(share-current);
    if(delta>0){
      await postDemoFinanceEntry(db,{
        entryKey:"paw-fund-adjustment:"+row.competition_key+":"+(Number(row.last_id||0)+1),
        competitionKey:row.competition_key,entryType:"allocation",category:"paw_fund",amount:delta,
        description:"Pro-rata share of the 5% business-wide demo Mission Paw Fund allocation from positive consolidated profit.",
        sourceKey:row.competition_key,createdAt
      });
    }else if(delta<0){
      await postDemoFinanceEntry(db,{
        entryKey:"paw-fund-adjustment:"+row.competition_key+":"+(Number(row.last_id||0)+1),
        competitionKey:row.competition_key,entryType:"allocation_reversal",category:"paw_fund",amount:Math.abs(delta),
        description:"Adjustment to the competition's share of the 5% business-wide demo Mission Paw Fund allocation after business-wide profit changed.",
        sourceKey:row.competition_key,createdAt
      });
    }
  }
}
export async function getDemoFinanceReport(db) {
  await ensureDemoFinanceLedger(db);
  const [rows,competitionRows] = await Promise.all([
    db.prepare(`
      SELECT competition_key,entry_type,category,
        COALESCE(SUM(amount),0) AS amount,COUNT(*) AS entries
      FROM pp_demo_finance_ledger
      GROUP BY competition_key,entry_type,category
      ORDER BY competition_key,entry_type,category
    `).all(),
    db.prepare("SELECT competition_key,title,status FROM pp_demo_competitions WHERE status IN ('owner_approved_demo','open_demo','completed_demo','archived_demo') ORDER BY id").all()
  ]);
  const byCompetition = new Map((competitionRows.results || []).map(row=>[row.competition_key,{
    competition_key:row.competition_key,title:row.title,status:row.status,income:0,expenses:0,paw_fund:0,prizes_paid:0,
    revenue_by_category:{},expenses_by_category:{},ledger_entries:0
  }]));
  const businessAdjustments = {paw_fund:0,expenses:0,expenses_by_category:{},reinvestment_allocated:0,equipment_spend:0,ledger_entries:0};
  for (const row of rows.results || []) {
    if (row.competition_key === "__business__") {
      businessAdjustments.ledger_entries += Number(row.entries || 0);
      if (row.entry_type === "expense") {
        businessAdjustments.expenses = money(businessAdjustments.expenses + Number(row.amount || 0));
        businessAdjustments.expenses_by_category[row.category] = money((businessAdjustments.expenses_by_category[row.category]||0)+Number(row.amount||0));
      }
      if (row.category === "business_reinvestment" && row.entry_type === "allocation") businessAdjustments.reinvestment_allocated = money(businessAdjustments.reinvestment_allocated + Number(row.amount||0));
      if (row.category === "business_reinvestment" && row.entry_type === "allocation_reversal") businessAdjustments.reinvestment_allocated = money(businessAdjustments.reinvestment_allocated - Number(row.amount||0));
      if (row.category === "equipment_purchase" && row.entry_type === "settlement") businessAdjustments.equipment_spend = money(businessAdjustments.equipment_spend + Number(row.amount||0));
      if (row.category === "paw_fund" && row.entry_type === "allocation") businessAdjustments.paw_fund = money(businessAdjustments.paw_fund + Number(row.amount || 0));
      if (row.category === "paw_fund" && row.entry_type === "allocation_reversal") businessAdjustments.paw_fund = money(businessAdjustments.paw_fund - Number(row.amount || 0));
      continue;
    }
    if (!byCompetition.has(row.competition_key)) byCompetition.set(row.competition_key, {
      competition_key: row.competition_key, title:row.competition_key, status:"historical_record", income: 0, expenses: 0, paw_fund: 0, prizes_paid:0,
      revenue_by_category: {}, expenses_by_category: {}, ledger_entries: 0
    });
    const item = byCompetition.get(row.competition_key);
    const amount = money(row.amount);
    item.ledger_entries += Number(row.entries || 0);
    if (row.entry_type === "income") {
      item.income = money(item.income + amount);
      item.revenue_by_category[row.category] = amount;
    } else if (row.entry_type === "expense") {
      item.expenses = money(item.expenses + amount);
      item.expenses_by_category[row.category] = amount;
    } else if (row.entry_type === "settlement" && row.category === "prize_settlement") {
      item.prizes_paid = money(item.prizes_paid + amount);
    } else if (row.category === "paw_fund") {
      item.paw_fund = money(item.paw_fund + (row.entry_type === "allocation" ? amount : -amount));
    }
  }
  const competitions = [...byCompetition.values()].map(item => ({
    ...item,
    prize_reserve: money(Math.max(0,Number(item.expenses_by_category.prize_cost||0)-item.prizes_paid)),
    pre_allocation_profit: money(item.income - item.expenses),
    retained_profit: money(item.income - item.expenses - item.paw_fund),
    cash_received: money(item.income),
    cash_spent: money(Number(item.expenses_by_category.payment_fees||0)+Number(item.expenses_by_category.marketing||0)+Number(item.expenses_by_category.operating_costs||0)+item.prizes_paid+item.paw_fund),
    cash_available: money(item.income-Number(item.expenses_by_category.payment_fees||0)-Number(item.expenses_by_category.marketing||0)-Number(item.expenses_by_category.operating_costs||0)-item.prizes_paid-Math.max(0,Number(item.expenses_by_category.prize_cost||0)-item.prizes_paid)-item.paw_fund)
  }));
  const totals = competitions.reduce((sum, item) => ({
    competitions: sum.competitions + 1,
    income: money(sum.income + item.income),
    expenses: money(sum.expenses + item.expenses),
    paw_fund: money(sum.paw_fund + item.paw_fund),
    pre_allocation_profit: money(sum.pre_allocation_profit + item.pre_allocation_profit),
    retained_profit: money(sum.retained_profit + item.retained_profit),
    prizes_paid: money(sum.prizes_paid + item.prizes_paid),
    prize_reserve: money(sum.prize_reserve + item.prize_reserve),
    cash_received: money(sum.cash_received + item.cash_received),
    cash_spent: money(sum.cash_spent + item.cash_spent),
    cash_available: money(sum.cash_available + item.cash_available),
    ledger_entries: sum.ledger_entries + item.ledger_entries
  }), {competitions:0,income:0,expenses:0,paw_fund:0,pre_allocation_profit:0,retained_profit:0,prizes_paid:0,prize_reserve:0,cash_received:0,cash_spent:0,cash_available:0,ledger_entries:0});
  totals.expenses = money(totals.expenses + businessAdjustments.expenses);
  totals.pre_allocation_profit = money(totals.pre_allocation_profit - businessAdjustments.expenses);
  totals.paw_fund = money(totals.paw_fund + businessAdjustments.paw_fund);
  totals.retained_profit = money(totals.retained_profit - businessAdjustments.expenses - businessAdjustments.paw_fund);
  totals.reinvestment_allocated = businessAdjustments.reinvestment_allocated;
  totals.reinvestment_reserve = money(Math.max(0,businessAdjustments.reinvestment_allocated-businessAdjustments.equipment_spend));
  totals.equipment_spend = businessAdjustments.equipment_spend;
  totals.unallocated_retained_profit = money(totals.retained_profit-businessAdjustments.reinvestment_allocated);
  totals.cash_spent = money(totals.cash_spent + businessAdjustments.expenses + businessAdjustments.paw_fund + businessAdjustments.equipment_spend);
  totals.cash_available = money(totals.cash_available - businessAdjustments.expenses - businessAdjustments.paw_fund - businessAdjustments.reinvestment_allocated);
  totals.ledger_entries += businessAdjustments.ledger_entries;
  return {demo_only:true,accounting_basis:"simulated_event_ledger",totals,competitions,business_adjustments:businessAdjustments};
}
