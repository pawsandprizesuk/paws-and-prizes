import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { demoControl } from "../src/demo-business.js";

// Exercise the real Worker routes against a private in-memory SQLite database.
// This never connects to Cloudflare, sends payments or touches live data.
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
      for(const statement of statements) results.push(await statement.run());
      this.sqlite.exec("COMMIT");
      return results;
    } catch(error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }
  close() { this.sqlite.close(); }
}
function b64(bytes) {
  let binary="";
  for(const byte of bytes) binary+=String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
async function hashToken(token) {
  return b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))));
}
async function adminCookie(secret) {
  const payload=b64(new TextEncoder().encode(JSON.stringify({admin:true,expires:Math.floor(Date.now()/1000)+8*60*60,nonce:"integration-test"})));
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
  return "pp_admin_session="+payload+"."+b64(new Uint8Array(signature));
}
async function call(env,path,{method="GET",cookie="",body}={}) {
  const headers={};
  if(cookie) headers.Cookie=cookie;
  if(body!==undefined) headers["Content-Type"]="application/json";
  return worker.fetch(new Request("https://pawsandprizes.test"+path,{
    method,headers,body:body===undefined?undefined:JSON.stringify(body)
  }),env);
}

const db=new SQLiteD1(), env={DB:db,SESSION_SECRET:"integration-test-session-secret",PP_TEST_INVITE_CODE:"legacy-invite-code-that-should-not-work"};
try {
  // Initialisation plus authentication boundary.
  const denied=await call(env,"/api/test/shop");
  assert.equal(denied.status,401,"Private shop API must reject signed-out visitors");

  await demoControl(db,"pause",null);
  await db.prepare(`INSERT INTO pp_demo_competitions
    (competition_key,title,prize,prize_value,ticket_price,ticket_limit,status,created_at,financial_json)
    VALUES(?,?,?,?,?,?,?,?,?)`)
    .bind("private-checkout-test","Private checkout test","£10 cash",10,1,10,
      "owner_approved_demo","2026-12-28T11:00:00.000Z",JSON.stringify({totalPrizeCost:10})).run();

  const member=await db.prepare(`INSERT INTO test_members
    (email,display_name,password_hash,password_salt,status,age_confirmed_at)
    VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)`)
    .bind("tester@example.test","Test Member","not-used","not-used","active").run();
  const memberId=Number(member.meta.last_row_id);
  await db.prepare("INSERT INTO test_wallet_accounts(member_id,balance_pence) VALUES(?,10000)").bind(memberId).run();
  await db.prepare(`INSERT INTO test_wallet_transactions
    (member_id,transaction_type,amount_pence,balance_after_pence,description,reference_key)
    VALUES(?,'demo_credit',10000,10000,'Welcome test credits','test-welcome')`).bind(memberId).run();

  const token=b64(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare("INSERT INTO test_sessions(token_hash,member_id,expires_at) VALUES(?,?,?)")
    .bind(await hashToken(token),memberId,Math.floor(Date.now()/1000)+3600).run();
  const cookie="pp_test_session="+token;

  const shop=await call(env,"/api/test/shop",{cookie});
  assert.equal(shop.status,200,"Signed-in tester should see the private shop");
  const shopData=await shop.json();
  assert.equal(shopData.competitions.length,1,"Only the approved demo competition should be listed");
  assert.equal(shopData.competitions[0].tickets_remaining,10);

  const checkout=await call(env,"/api/test/checkout",{
    method:"POST",cookie,body:{competition_key:"private-checkout-test",quantity:3}
  });
  assert.equal(checkout.status,201,"Valid fictional-credit checkout should succeed");
  const order=await checkout.json();
  assert.equal(order.quantity,3);
  assert.equal(order.ticket_numbers.length,3);
  assert.equal(new Set(order.ticket_numbers).size,3,"Tickets in one order must be unique");
  assert.equal(order.amount_pence,300);
  assert.equal(order.balance_after_pence,9700);

  const balance=await db.prepare("SELECT balance_pence FROM test_wallet_accounts WHERE member_id=?").bind(memberId).first();
  assert.equal(balance.balance_pence,9700,"Wallet must be debited by the exact fictional amount");
  const ledger=await db.prepare("SELECT COUNT(*) AS n FROM test_wallet_transactions WHERE member_id=?").bind(memberId).first();
  assert.equal(ledger.n,2,"Successful checkout must add one debit ledger entry");
  const entryCount=await db.prepare("SELECT COUNT(*) AS n FROM test_demo_entries WHERE competition_key=?").bind("private-checkout-test").first();
  assert.equal(entryCount.n,3,"Only successfully purchased tester tickets should be stored");

  const badQuantity=await call(env,"/api/test/checkout",{
    method:"POST",cookie,body:{competition_key:"private-checkout-test",quantity:21}
  });
  assert.equal(badQuantity.status,400,"Checkout must enforce the per-order ticket limit");

  await db.prepare("UPDATE test_wallet_accounts SET balance_pence=50 WHERE member_id=?").bind(memberId).run();
  const poorWallet=await call(env,"/api/test/checkout",{
    method:"POST",cookie,body:{competition_key:"private-checkout-test",quantity:1}
  });
  assert.equal(poorWallet.status,409,"Checkout must reject insufficient fictional credit");
  const unchanged=await db.prepare("SELECT balance_pence FROM test_wallet_accounts WHERE member_id=?").bind(memberId).first();
  assert.equal(unchanged.balance_pence,50,"A rejected checkout must not debit the wallet");

  const history=await call(env,"/api/test/orders",{cookie});
  assert.equal(history.status,200);
  const historyData=await history.json();
  assert.equal(historyData.orders.length,1,"Tester order history should show the completed demo order");
  assert.equal(historyData.orders[0].ticket_numbers.length,3);

  const adminDenied=await call(env,"/api/admin/private-test/activity",{cookie});
  assert.equal(adminDenied.status,401,"Tester credentials must not grant owner dashboard access");

  const inviteUnauthorised=await call(env,"/api/admin/private-test/invites");
  assert.equal(inviteUnauthorised.status,401,"Invite management must reject non-owner requests");
  const ownerCookie=await adminCookie(env.SESSION_SECRET);
  const suspendUnauthorised=await call(env,"/api/admin/private-test/members/"+memberId+"/status",{method:"PATCH",body:{status:"disabled"}});
  assert.equal(suspendUnauthorised.status,401,"Tester access controls must reject non-owner requests");
  const suspend=await call(env,"/api/admin/private-test/members/"+memberId+"/status",{method:"PATCH",cookie:ownerCookie,body:{status:"disabled"}});
  assert.equal(suspend.status,200,"Owner should be able to suspend a tester");
  const suspendedShop=await call(env,"/api/test/shop",{cookie});
  assert.equal(suspendedShop.status,401,"Suspended tester must lose access to the private shop");
  const suspendedLogin=await call(env,"/api/test/login",{method:"POST",body:{email:"tester@example.test",password:"not-used"}});
  assert.equal(suspendedLogin.status,401,"Suspended tester must not be able to sign in");
  const reactivate=await call(env,"/api/admin/private-test/members/"+memberId+"/status",{method:"PATCH",cookie:ownerCookie,body:{status:"active"}});
  assert.equal(reactivate.status,200,"Owner should be able to reactivate a tester");
  const activityWithMembers=await call(env,"/api/admin/private-test/activity",{cookie:ownerCookie});
  assert.equal(activityWithMembers.status,200);
  const activityData=await activityWithMembers.json();
  assert.equal(activityData.members[0].status,"active","Owner activity view should list tester account status");
  const inviteCreate=await call(env,"/api/admin/private-test/invites",{method:"POST",cookie:ownerCookie,body:{label:"Integration family tester",valid_days:7}});
  assert.equal(inviteCreate.status,201,"Owner should be able to create a private invitation");
  const inviteData=await inviteCreate.json();
  const registrationUrl=new URL(inviteData.invite.registration_url,"https://pawsandprizes.test");
  const inviteCode=registrationUrl.searchParams.get("invite");
  assert.ok(inviteCode&&inviteCode.length>=24,"Invite link must contain a random registration token");
  const registerPage=await call(env,registrationUrl.pathname+registrationUrl.search);
  assert.equal(registerPage.status,200,"Invitation should open the private registration page");
  const register=await call(env,"/api/test/register",{method:"POST",body:{name:"Invited Tester",email:"invited@example.test",password:"A-long-test-password-123",age_confirmed:true,invite_code:inviteCode}});
  assert.equal(register.status,201,"Valid one-use invite should register a tester");
  const registrationCookie=(register.headers.get("set-cookie")||"").split(";")[0];
  assert.match(registrationCookie,/^pp_test_session=.+/,"Successful registration should sign the tester in");
  const registeredMe=await call(env,"/api/test/me",{cookie:registrationCookie});
  assert.equal(registeredMe.status,200,"Newly registered tester should have an active session");
  const registeredShop=await call(env,"/api/test/shop",{cookie:registrationCookie});
  assert.equal(registeredShop.status,200,"Newly registered tester should be able to open the private shop");
  const logout=await call(env,"/api/test/logout",{method:"POST",cookie:registrationCookie});
  assert.equal(logout.status,200,"Tester should be able to sign out");
  const afterLogout=await call(env,"/api/test/me",{cookie:registrationCookie});
  assert.equal(afterLogout.status,401,"Signing out must revoke the tester session");
  const login=await call(env,"/api/test/login",{method:"POST",body:{email:"invited@example.test",password:"A-long-test-password-123"}});
  assert.equal(login.status,200,"An active invited tester should be able to sign in");
  const loginCookie=(login.headers.get("set-cookie")||"").split(";")[0];
  assert.match(loginCookie,/^pp_test_session=.+/,"Successful login should issue a private tester session");
  const loggedInMe=await call(env,"/api/test/me",{cookie:loginCookie});
  assert.equal(loggedInMe.status,200,"The sign-in session should authenticate the tester");
  const replay=await call(env,"/api/test/register",{method:"POST",body:{name:"Second Tester",email:"second@example.test",password:"A-long-test-password-456",age_confirmed:true,invite_code:inviteCode}});
  assert.equal(replay.status,403,"A used one-time invite must not register another account");
  const memberCount=await db.prepare("SELECT COUNT(*) AS n FROM test_members").first();
  assert.equal(memberCount.n,2,"Only the original test member and one invited member should exist");
  const legacyInvite=await call(env,"/api/test/register",{method:"POST",body:{name:"Legacy Code Tester",email:"legacy@example.test",password:"A-long-test-password-999",age_confirmed:true,invite_code:env.PP_TEST_INVITE_CODE}});
  assert.equal(legacyInvite.status,403,"A legacy shared invite code must not bypass owner-issued one-use invitations");
  const inviteList=await call(env,"/api/admin/private-test/invites",{cookie:ownerCookie});
  assert.equal(inviteList.status,200,"Owner should be able to view invitation status");
  const inviteRows=await inviteList.json();
  assert.equal(inviteRows.invites[0].uses,1,"Invitation usage should be recorded");
  const secondInvite=await call(env,"/api/admin/private-test/invites",{method:"POST",cookie:ownerCookie,body:{label:"Revocation test",valid_days:14}});
  const secondInviteData=await secondInvite.json();
  const revoke=await call(env,"/api/admin/private-test/invites/"+secondInviteData.invite.id+"/revoke",{method:"POST",cookie:ownerCookie});
  assert.equal(revoke.status,200,"Owner should be able to revoke an unused invitation");
  const revokedRegistration=await call(env,"/api/test/register",{method:"POST",body:{name:"Revoked Tester",email:"revoked@example.test",password:"A-long-test-password-789",age_confirmed:true,invite_code:new URL(secondInviteData.invite.registration_url,"https://pawsandprizes.test").searchParams.get("invite")}});
  assert.equal(revokedRegistration.status,403,"A revoked invitation must not register a tester");

  console.log("Private tester integration passed: checkout, isolated wallet and order ledger, registration page, owner-only invitation management, one-use invite enforcement and invite status.");
} finally {
  db.close();
}
