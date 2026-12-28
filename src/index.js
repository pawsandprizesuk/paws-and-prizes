import { workforceDemoPage } from "./workforce-demo.js";
import { demoBusinessPage, demoSnapshot, demoControl, demoPublicCompetitions, demoScheduledTick } from "./demo-business.js";
import { creativeStudioPage } from "./creative-studio.js";
import { buildCompetitionCompliancePack } from "./competition-compliance.js";
import { handleCustomerAuth } from "./customer-auth.js";
import { allocateRandomTicketNumber, isOldEnough } from "./entry-operations.js";
const COOKIE = "pp_admin_session";
const SESSION_SECONDS = 8 * 60 * 60;
// Private Launch HQ target: 3–4 weeks, subject to external approvals and end-to-end checks.
// Keep this false until customer accounts, approved payments, email, safeguards and tests are complete.
const PLATFORM_LAUNCH_READY = false;

const FIELDS = [
  "title", "theme", "description", "prize", "prize_value",
  "ticket_quantity", "ticket_price", "start_date", "closing_date",
  "status", "tickets_sold", "image_url", "gallery_images", "rules", "prize_icons",
  "extra_prize_cost", "operating_cost", "payment_fee_percent", "order_fee", "average_tickets_per_order", "paw_fund_percent", "draw_date", "minimum_age", "eligible_territories", "free_entry_method", "free_entry_instructions", "draw_method", "entry_limit_per_person", "planning_sales_percent", "target_surplus_percent", "prize_budget_override", "prize_generation_mode"
];

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...HEADERS, ...extra }
  });
}

function page(content, status = 200) {
  return new Response(content, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin"
    }
  });
}

// Admin has its own installable home-screen shortcut. The public service worker
// never caches /admin or its APIs, and this manifest launches at the login-protected HQ.
function adminPage(content, status = 200) {
  const head = `
<link rel="manifest" href="/admin-manifest.webmanifest">
<meta name="theme-color" content="#D6B15C">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="P&P Admin">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="apple-touch-icon" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAIAAACyr5FlAAAFoklEQVR4nO2dTXLbMAxGlU53nSxzjNynB8ixcsMsc4EuOONRY0PWDwF8BN9bZVqbooAnkKJ+/PLn/e8C8Ihf2R0AXZADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTH5ndyCfr8/vh//+9vEa3BM15pXDcuL+A9NaMqMcT7V4+PkJFZluznHUjOtfHJeJKsf17M5WQmapHB2P+3lKyBRydE/nJH7UH1acEvn1+e0xvkidV9eXYwg0z6tfaj9I7V3/r6fqXA9jFKk85wiYGVzchPh5dWU5xMkSaz9l5Qg7oTi3oS7d897HmnIEn2qeW49P2fQhasqhzECLLsgRit+ii0ezBeVIWb7cs1HXjnk0XlAO6AVyBKG/6HJPNTkSL4nVuxpXTQ5NxBddLJADTJDDHfEVuQ1KyZE+6qd3oC+l5IC+IIcvsitye0AOMEEOMEEOMEm+wfjh6FjmqaHc5drrYcyRYztqPMEsQrQchw6m2R4/VCNOjot3WqNIPEET0l4PMUMkEXL0yit+BOMuR9+MbreWPvSkd6AvvnJ4HOvUjzAc5fDLIn7EwAopmHjJ4X1wS73HIn3TTrjIEVP2GVy8YVhxZPQy1l+OyANa57pdvTFloXLABsgBJp3liJ8kKowsG5sbeowr+zbBt4/XGFNlZxvXD5uycszMxlFx6P6HynOOgGN6zyYES8vX5/eestpTjqxVqY3tuiZGMOuHeJqvypVDB1mNtv2oL4dTYmTzfZQNP+rLsTgk8kSDyjJZfkwhx9I1N8ppPs1DP2aRY1mWt4/Xi3m92MJwVk0kR+N0hrqkVtmP++IxnRzL8QJwveT8aK1XU97Mu0J6S1L8TWVhS/tH+fGE7bxy3Mi6Nqbpx5oZhxUR9MeXnnJk7a1+lC0Ee76uZ1SOZHJnx9sw55AgcXa8wexynJgVpl/pDXgmqHWjsxzxk/BDqXL6ZTXBqUMX6leO4N+yqCRKTTlEflhjdFH6n61ERuR+WztvgItBqjMnKFI5lHMw7ssRXdY5YqLQtjLQ0TlQVxtei2DefrTTorFi3Rio26OukI4SX4shFHGUY7ghNh5xRXwrB37sQdYP92EFP/ag6UfEnAM/9rB/iAmY7Lc/giak+LETqRISd7YSeSPC0Oj4EX0qiyJ7eOqH683Pt79z1jmaItYeYs+iUT+Sr6089EAhLgp0+SmuK8itkGLGmuBXj/xoU0sOzLgnMSZCcmCGRcxdx/etqciBGdukxEdCDszYg+sbVx+2IyEHXOG6H1YL+XJQNvbjMfnY+G6+HNCFc35sfytZDsrGUTqufDz9/Muf97+HWuwIZpxmO6+9Ls0UeTQB1tzuy7f+ayfIUZbrZzFpcw7GlCvERI+zFTDJkYOycZ2AGFI5wAQ5wAQ5wCRBDiYcvfCOJJUDTJADTJADTJADTJADTJADTJADTJADTJADTJADTJADTBLk4PUbvfCOJJUDTJADTJADTNLeCZay3UoExJDKASZpclA8rhATPSoHmCAHmGTKwchyjrC4JVcO/DhKZMQYVsAkXw6Kx36CY5UvB8giIQfFYw/xUZKQY8GPZ6TER0WOBT9ssiIjJMeCH49IjImWHAt+/A8/xvMT/Gikx0FRjkUgLukoREBUjkUjOlmI7LuuHItMjILR2WtpORalSMUgtb8DvN56403elZDSoqFeOW4Ixq4jmns3jByLagSvI7tfAwwra4oNMbJaNAaTo1FAEXEtGkPK0RhUkSG0aAwsR2MgRQbSojG8HI1b3AUtGc6JG0XkuCFVSMbVolFNjsY6K8GijC7EmppyrAkQpZIQa+rLseY+iyd0qarCPXPJcc88mT7BSMvnEAxygAlygAlygAlygAlygAlygAlygAlygAlygAlygAlygMk/MOoPLqwvyvQAAAAASUVORK5CYII=" sizes="180x180">
<script>
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
</script>`;
  return page(content.replace("</head>", head + "</head>"), status);
}

function b64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function unb64(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

async function signingKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function createSession(secret) {
  const payload = b64(new TextEncoder().encode(JSON.stringify({
    admin: true,
    expires: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
    nonce: crypto.randomUUID()
  })));

  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    new TextEncoder().encode(payload)
  );

  return payload + "." + b64(new Uint8Array(signature));
}

async function validSession(request, secret) {
  try {
    const header = request.headers.get("Cookie") || "";
    const item = header.split(";").map(x => x.trim())
      .find(x => x.startsWith(COOKIE + "="));

    if (!item) return false;

    const parts = item.slice(COOKIE.length + 1).split(".");
    if (parts.length !== 2) return false;

    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      unb64(parts[1]),
      new TextEncoder().encode(parts[0])
    );

    if (!valid) return false;

    const session = JSON.parse(
      new TextDecoder().decode(unb64(parts[0]))
    );

    return session.admin === true &&
      Number.isFinite(session.expires) &&
      session.expires > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function cookie(value, age = SESSION_SECONDS) {
  return COOKIE + "=" + value +
    "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + age;
}

async function body(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// D1 schema setup is process-local and shared by concurrent requests. Without this
// guard every API request reruns CREATE IF NOT EXISTS and PRAGMA checks, adding
// avoidable D1 operations to normal customer, admin and simulator traffic.
let tablesReadyPromise = null;

function ensureTables(env) {
  if (!tablesReadyPromise) {
    tablesReadyPromise = initializeTables(env).catch(error => {
      // Permit a later request to retry if the first initialization failed.
      tablesReadyPromise = null;
      throw error;
    });
  }
  return tablesReadyPromise;
}

async function initializeTables(env) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS finance_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('income','expense')),
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount >= 0),
      transaction_date TEXT NOT NULL,
      competition_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS site_content (
      content_key TEXT PRIMARY KEY,
      content_value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS fund_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      applicant_name TEXT NOT NULL,
      contact_email TEXT,
      animal_details TEXT,
      application_details TEXT,
      requested_amount REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'new',
      admin_notes TEXT,
      award_amount REAL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS owner_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  await env.DB.prepare("INSERT OR IGNORE INTO owner_settings (setting_key,setting_value) VALUES ('site_mode','setup'),('launch_checklist','{}'),('paw_fund_open','false')").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS paw_fund_submission_limits (request_hash TEXT PRIMARY KEY,last_submitted_at INTEGER NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS social_post_queue (id INTEGER PRIMARY KEY AUTOINCREMENT,competition_id INTEGER NOT NULL,platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram')),caption TEXT NOT NULL,scheduled_for TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved_waiting_connection','published','failed','cancelled')),owner_approved_at TEXT,external_post_id TEXT NOT NULL DEFAULT '',last_error TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_social_post_queue_status ON social_post_queue(status,scheduled_for)").run();
  await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_social_post_active_comp_platform ON social_post_queue(competition_id,platform) WHERE status!='cancelled'").run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS site_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_path TEXT NOT NULL,
      traffic_source TEXT NOT NULL DEFAULT 'direct',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    CREATE INDEX IF NOT EXISTS idx_site_metrics_created ON site_metrics(created_at)
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  // Persist calculator assumptions per competition so edits restore every input.
  for (const column of [
    "extra_prize_cost REAL NOT NULL DEFAULT 0",
    "operating_cost REAL NOT NULL DEFAULT 84",
    "payment_fee_percent REAL NOT NULL DEFAULT 1.5",
    "order_fee REAL NOT NULL DEFAULT 0.20",
    "average_tickets_per_order REAL NOT NULL DEFAULT 3.25",
    "paw_fund_percent REAL NOT NULL DEFAULT 5",
    "planning_sales_percent REAL NOT NULL DEFAULT 50",
    "target_surplus_percent REAL NOT NULL DEFAULT 15",
    "prize_budget_override REAL NOT NULL DEFAULT 0",
    "prize_generation_mode TEXT NOT NULL DEFAULT 'manual'"
  ]) {
    try { await env.DB.prepare("ALTER TABLE competitions ADD COLUMN " + column).run(); } catch {}
  }

  for (const column of [
    "draw_date TEXT NOT NULL DEFAULT ''",
    "minimum_age INTEGER NOT NULL DEFAULT 18",
    "eligible_territories TEXT NOT NULL DEFAULT ''",
    "free_entry_method TEXT NOT NULL DEFAULT ''",
    "free_entry_instructions TEXT NOT NULL DEFAULT ''",
    "draw_method TEXT NOT NULL DEFAULT ''",
    "entry_limit_per_person INTEGER NOT NULL DEFAULT 10",
    "legal_pack_snapshot TEXT NOT NULL DEFAULT ''",
    "legal_pack_version TEXT NOT NULL DEFAULT ''",
    "legal_pack_published_at TEXT"
  ]) {
    try { await env.DB.prepare("ALTER TABLE competitions ADD COLUMN " + column).run(); } catch {}
  }

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS finance_pot_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pot_key TEXT NOT NULL,
      movement_type TEXT NOT NULL CHECK(movement_type IN ('allocate','withdraw')),
      amount REAL NOT NULL CHECK(amount > 0),
      movement_date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount > 0), requested_date TEXT NOT NULL, payout_method TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('auto_queue','manual_review','approved','processing','paid','rejected')),
      payment_reference TEXT NOT NULL DEFAULT '', admin_notes TEXT NOT NULL DEFAULT '',
      reviewed_at TEXT, paid_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS paw_fund_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      payment_date TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount > 0),
      payment_reference TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare("CREATE TABLE IF NOT EXISTS competition_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_id INTEGER NOT NULL, ticket_number INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, order_reference TEXT NOT NULL DEFAULT '', payment_reference TEXT NOT NULL DEFAULT '', entry_status TEXT NOT NULL DEFAULT 'eligible' CHECK(entry_status IN ('eligible','void','refunded')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(competition_id,ticket_number))").run();
  for (const column of ["entry_source TEXT NOT NULL DEFAULT 'paid'","postal_entry_id INTEGER"]) {
    try { await env.DB.prepare("ALTER TABLE competition_entries ADD COLUMN " + column).run(); } catch {}
  }
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_competition_entries_person ON competition_entries(competition_id,customer_email,entry_status)").run();
  await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_competition_entries_postal_id ON competition_entries(postal_entry_id) WHERE postal_entry_id IS NOT NULL").run();
  await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS trg_competition_entry_person_limit BEFORE INSERT ON competition_entries WHEN (SELECT COUNT(*) FROM competition_entries WHERE competition_id=NEW.competition_id AND lower(customer_email)=lower(NEW.customer_email) AND entry_status='eligible') >= COALESCE((SELECT entry_limit_per_person FROM competitions WHERE id=NEW.competition_id),10) BEGIN SELECT RAISE(ABORT,'ENTRY_LIMIT_REACHED'); END").run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS postal_entry_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competition_id INTEGER NOT NULL,
      competition_name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      postal_address TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      ticket_number INTEGER,
      reviewed_at TEXT,
      rejection_reason TEXT NOT NULL DEFAULT '',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_postal_entries_queue ON postal_entry_submissions(status,received_at,id)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_postal_entries_comp_email ON postal_entry_submissions(competition_id,email,status)").run();

  await env.DB.prepare("CREATE TABLE IF NOT EXISTS competition_draws (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_id INTEGER NOT NULL UNIQUE, draw_date TEXT NOT NULL, entries_count INTEGER NOT NULL, entries_hash TEXT NOT NULL, results_json TEXT NOT NULL, random_method TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS competition_draw_locks (competition_id INTEGER PRIMARY KEY, locked_at TEXT NOT NULL, lock_token TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS trg_competition_entries_draw_lock_v2 BEFORE INSERT ON competition_entries WHEN EXISTS(SELECT 1 FROM competition_draws WHERE competition_id=NEW.competition_id) OR EXISTS(SELECT 1 FROM competition_draw_locks WHERE competition_id=NEW.competition_id) BEGIN SELECT RAISE(ABORT,'DRAW_LOCKED'); END").run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS competition_winners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competition_id INTEGER NOT NULL,
      winner_name TEXT NOT NULL,
      winner_email TEXT NOT NULL DEFAULT '',
      draw_date TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','verified','issue')),
      contact_status TEXT NOT NULL DEFAULT 'not_contacted' CHECK(contact_status IN ('not_contacted','contacted','responded')),
      prize_status TEXT NOT NULL DEFAULT 'not_started' CHECK(prize_status IN ('not_started','purchasing','ready','dispatched','delivered','collected','issue')),
      dispatch_reference TEXT NOT NULL DEFAULT '',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS staff_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, role_title TEXT NOT NULL DEFAULT '',
      worker_type TEXT NOT NULL CHECK(worker_type IN ('employee','contractor')),
      pay_basis TEXT NOT NULL CHECK(pay_basis IN ('hourly','monthly','annual','per_shift','fixed')),
      rate_amount REAL NOT NULL DEFAULT 0 CHECK(rate_amount >= 0), start_date TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS payroll_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id INTEGER NOT NULL, pay_period TEXT NOT NULL,
      payment_date TEXT NOT NULL, gross_amount REAL NOT NULL DEFAULT 0 CHECK(gross_amount >= 0),
      employer_cost REAL NOT NULL DEFAULT 0 CHECK(employer_cost >= 0),
      pension_amount REAL NOT NULL DEFAULT 0 CHECK(pension_amount >= 0),
      status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','paid')),
      notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_reference TEXT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      competition_id INTEGER,
      amount REAL NOT NULL DEFAULT 0 CHECK(amount >= 0),
      status TEXT NOT NULL DEFAULT 'awaiting_payment',
      payment_reference TEXT,
      admin_notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  for (const column of [
    "amount_pence INTEGER NOT NULL DEFAULT 0",
    "currency TEXT NOT NULL DEFAULT 'GBP'",
    "ticket_quantity INTEGER NOT NULL DEFAULT 0",
    "idempotency_key TEXT NOT NULL DEFAULT ''",
    "payment_status TEXT NOT NULL DEFAULT 'created'",
    "paid_at TEXT"
  ]) {
    try { await env.DB.prepare("ALTER TABLE customer_orders ADD COLUMN " + column).run(); } catch {}
  }
  // Live customer identity storage is separate from test_members and admin_users.
  // Customer auth is implemented behind owner-controlled release gates; registration remains disabled until policies, email delivery and end-to-end tests are approved.
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_normalized TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_email' CHECK(status IN ('pending_email','active','suspended','closed')),
      email_verified_at TEXT,
      age_confirmed_at TEXT,
      age_statement_version TEXT NOT NULL DEFAULT '',
      terms_version TEXT NOT NULL DEFAULT '',
      privacy_version TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT
    )
  `).run();
  // Existing manually recorded orders stay unlinked. Only trusted checkout finalisation may set customer_id.
  try {
    await env.DB.prepare("ALTER TABLE customer_orders ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE RESTRICT").run();
  } catch {}
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customer_orders_customer_created ON customer_orders(customer_id,created_at DESC,id DESC)").run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_sessions (
      token_hash TEXT PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_used_at TEXT,
      revoked_at TEXT,
      revoke_reason TEXT NOT NULL DEFAULT ''
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_email_tokens (
      token_hash TEXT PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_at TEXT,
      revoked_at TEXT
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_at TEXT,
      revoked_at TEXT
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_privacy_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      request_type TEXT NOT NULL CHECK(request_type IN ('access','rectification','erasure','restriction','portability','objection')),
      status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','in_review','awaiting_customer','completed','declined')),
      customer_message TEXT NOT NULL DEFAULT '',
      admin_response TEXT NOT NULL DEFAULT '',
      received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at TEXT,
      restricted_staff_notes TEXT NOT NULL DEFAULT ''
    )
  `).run();
  const privacyRequestColumns = await env.DB.prepare("PRAGMA table_info(customer_privacy_requests)").all();
  const privacyRequestColumnNames = new Set((privacyRequestColumns.results || []).map(column => column.name));
  for (const [name, definition] of [
    ["customer_message", "customer_message TEXT NOT NULL DEFAULT ''"],
    ["admin_response", "admin_response TEXT NOT NULL DEFAULT ''"],
    ["updated_at", "updated_at TEXT NOT NULL DEFAULT ''"]
  ]) {
    if (!privacyRequestColumnNames.has(name)) {
      await env.DB.prepare("ALTER TABLE customer_privacy_requests ADD COLUMN " + definition).run();
    }
  }
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS customer_auth_rate_limits (
      bucket_hash TEXT PRIMARY KEY,
      window_start INTEGER NOT NULL,
      request_count INTEGER NOT NULL DEFAULT 0
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer_expiry ON customer_sessions(customer_id,expires_at)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customer_email_tokens_customer_expiry ON customer_email_tokens(customer_id,expires_at)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customer_reset_tokens_customer_expiry ON customer_password_reset_tokens(customer_id,expires_at)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_customer_privacy_requests_customer_created ON customer_privacy_requests(customer_id,received_at DESC,id DESC)").run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS payment_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      provider TEXT NOT NULL,
      idempotency_key TEXT NOT NULL UNIQUE,
      provider_session_id TEXT NOT NULL DEFAULT '',
      provider_payment_id TEXT NOT NULL DEFAULT '',
      amount_pence INTEGER NOT NULL CHECK(amount_pence > 0),
      currency TEXT NOT NULL DEFAULT 'GBP' CHECK(currency='GBP'),
      status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created','pending','succeeded','failed','cancelled','refunded','disputed')),
      failure_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_payment_attempts_order ON payment_attempts(order_id,id DESC)").run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS payment_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      provider_event_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      processing_status TEXT NOT NULL DEFAULT 'received' CHECK(processing_status IN ('received','processed','ignored','failed')),
      failure_reason TEXT NOT NULL DEFAULT '',
      received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      processed_at TEXT,
      UNIQUE(provider,provider_event_id)
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_payment_webhook_status ON payment_webhook_events(processing_status,received_at)").run();

  const winnerColumns = await env.DB.prepare("PRAGMA table_info(competition_winners)").all();
  const winnerColumnNames = new Set((winnerColumns.results || []).map(column => column.name));
  if (winnerColumnNames.size && !winnerColumnNames.has("ticket_number")) await env.DB.prepare("ALTER TABLE competition_winners ADD COLUMN ticket_number INTEGER").run();
  const competitionColumns = await env.DB.prepare("PRAGMA table_info(competitions)").all();
  const competitionColumnNames = new Set((competitionColumns.results || []).map(column => column.name));
  if (competitionColumnNames.size && !competitionColumnNames.has("prize_icons")) {
    await env.DB.prepare("ALTER TABLE competitions ADD COLUMN prize_icons TEXT NOT NULL DEFAULT '[]'").run();
  }

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled')),
      age_confirmed_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      used_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_test_invites_email_expiry ON test_invites(email,expires_at)").run();

  // Separate named admin identities and least-privilege roles. These tables are
  // deliberately only the storage foundation: no team login is enabled until
  // every admin page/API is protected by the same role-aware authorization.
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner','competition_manager','support')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled')),
      created_by INTEGER REFERENCES admin_users(id),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS admin_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('competition_manager','support')),
      token_hash TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      used_at TEXT,
      revoked_at TEXT,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      admin_user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_admin_user_id INTEGER REFERENCES admin_users(id),
      actor_label TEXT NOT NULL DEFAULT 'owner',
      action TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT '',
      target_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_admin_users_status_role ON admin_users(status,role,email)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_admin_invites_email_expiry ON admin_invites(email,expires_at)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_expiry ON admin_sessions(admin_user_id,expires_at)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created ON admin_audit_log(created_at DESC,id DESC)").run();

  const testMemberColumns = await env.DB.prepare("PRAGMA table_info(test_members)").all();
  const testMemberColumnNames = new Set((testMemberColumns.results || []).map(column => column.name));
  if (testMemberColumnNames.size && !testMemberColumnNames.has("age_confirmed_at")) {
    await env.DB.prepare("ALTER TABLE test_members ADD COLUMN age_confirmed_at TEXT").run();
  }

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_pets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES test_members(id) ON DELETE CASCADE,
      pet_type TEXT NOT NULL,
      pet_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(member_id, pet_type)
    )
  `).run();
  const testPetColumns = await env.DB.prepare("PRAGMA table_info(test_pets)").all();
  const testPetColumnNames = new Set((testPetColumns.results || []).map(column => column.name));
  if (testPetColumnNames.size && !testPetColumnNames.has("is_active")) {
    await env.DB.prepare("ALTER TABLE test_pets ADD COLUMN is_active INTEGER NOT NULL DEFAULT 0").run();
  }

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_pet_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES test_members(id) ON DELETE CASCADE,
      pet_type TEXT NOT NULL,
      pet_name TEXT NOT NULL DEFAULT '',
      breed TEXT NOT NULL DEFAULT '',
      coat_color TEXT NOT NULL DEFAULT '',
      markings TEXT NOT NULL DEFAULT '',
      eye_color TEXT NOT NULL DEFAULT '',
      photo_data TEXT NOT NULL DEFAULT '',
      appearance_json TEXT NOT NULL DEFAULT '{}',
      is_active INTEGER NOT NULL DEFAULT 0,
      show_on_wins INTEGER NOT NULL DEFAULT 1,
      show_name_on_wins INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    INSERT INTO test_pet_profiles(member_id,pet_type,pet_name,is_active)
    SELECT old.member_id,old.pet_type,old.pet_name,old.is_active
    FROM test_pets old
    WHERE NOT EXISTS (
      SELECT 1 FROM test_pet_profiles current
      WHERE current.member_id=old.member_id
        AND current.pet_type=old.pet_type
        AND current.pet_name=old.pet_name
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_sessions (
      token_hash TEXT PRIMARY KEY,
      member_id INTEGER NOT NULL REFERENCES test_members(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  // Fictional customer wallet, isolated from live and business finance records.
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_wallet_accounts (
      member_id INTEGER PRIMARY KEY REFERENCES test_members(id) ON DELETE CASCADE,
      balance_pence INTEGER NOT NULL DEFAULT 0 CHECK(balance_pence >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_wallet_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES test_members(id) ON DELETE CASCADE,
      amount_pence INTEGER NOT NULL,
      balance_after_pence INTEGER NOT NULL CHECK(balance_after_pence >= 0),
      entry_type TEXT NOT NULL CHECK(entry_type IN ('demo_credit','demo_purchase','demo_refund','demo_prize','owner_adjustment')),
      description TEXT NOT NULL,
      reference_key TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  // Private practice shop order ledger. These records are deliberately separate
  // from live competition_entries, orders, finance_transactions and payment tables.
  // Unique ticket ownership and idempotency keys protect against duplicate checkout.
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_key TEXT NOT NULL UNIQUE,
      member_id INTEGER NOT NULL REFERENCES test_members(id),
      idempotency_key TEXT NOT NULL UNIQUE,
      currency TEXT NOT NULL DEFAULT 'GBP' CHECK(currency='GBP'),
      subtotal_pence INTEGER NOT NULL CHECK(subtotal_pence >= 0),
      status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('pending','completed','refunded','cancelled')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at TEXT
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES test_orders(id) ON DELETE CASCADE,
      competition_key TEXT NOT NULL,
      competition_title TEXT NOT NULL,
      ticket_price_pence INTEGER NOT NULL CHECK(ticket_price_pence >= 0),
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      line_total_pence INTEGER NOT NULL CHECK(line_total_pence >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS test_order_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES test_orders(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES test_order_items(id) ON DELETE CASCADE,
      competition_key TEXT NOT NULL,
      ticket_number INTEGER NOT NULL CHECK(ticket_number > 0),
      member_id INTEGER NOT NULL REFERENCES test_members(id),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(competition_key,ticket_number)
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_test_orders_member_created ON test_orders(member_id,created_at DESC,id DESC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_test_order_items_order ON test_order_items(order_id,id)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_test_order_tickets_member ON test_order_tickets(member_id,created_at DESC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_test_order_tickets_competition ON test_order_tickets(competition_key,ticket_number)").run();

  // Supporting indexes for the busiest ordered and eligibility-filtered dashboard reads.
  // Keep them after table creation so a fresh database can initialise safely.
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_finance_transactions_date_id ON finance_transactions(transaction_date DESC,id DESC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_finance_pot_movements_date_id ON finance_pot_movements(movement_date DESC,id DESC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_finance_pot_movements_pot_key ON finance_pot_movements(pot_key)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_payroll_entries_date_id ON payroll_entries(payment_date DESC,id DESC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_paw_fund_payments_date_id ON paw_fund_payments(payment_date DESC,id DESC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_staff_members_status_name ON staff_members(status ASC,full_name COLLATE NOCASE)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_competition_entries_status_comp_ticket ON competition_entries(entry_status,competition_id,ticket_number)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_test_pet_profiles_member_id ON test_pet_profiles(member_id,id)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_paw_fund_payments_application_id ON paw_fund_payments(application_id)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_competition_entries_admin_order ON competition_entries(competition_id DESC,ticket_number ASC)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_competition_winners_draw_date_id ON competition_winners(draw_date DESC,id DESC)").run();

}


const TEST_COOKIE = "pp_test_session";
const TEST_SESSION_SECONDS = 60 * 60 * 24 * 7;
async function passwordDigest(password, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},material,256);
  return b64(new Uint8Array(bits));
}
async function testTokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return b64(new Uint8Array(digest));
}
function testCookie(token, age=TEST_SESSION_SECONDS) {
  return TEST_COOKIE+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+age;
}
async function testMember(request, env) {
  const raw=request.headers.get("Cookie")||"";
  const part=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(TEST_COOKIE+"="));
  if(!part||!env.DB)return null;
  const token=part.slice(TEST_COOKIE.length+1);
  if(!/^[A-Za-z0-9_-]{40,100}$/.test(token))return null;
  const row=await env.DB.prepare("SELECT m.id,m.email,m.display_name,m.status,s.expires_at FROM test_sessions s JOIN test_members m ON m.id=s.member_id WHERE s.token_hash=?").bind(await testTokenHash(token)).first();
  if(!row||row.status!=="active"||Number(row.expires_at)<=Math.floor(Date.now()/1000))return null;
  return row;
}
async function newTestSession(env, memberId) {
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const token=b64(bytes);
  const expires=Math.floor(Date.now()/1000)+TEST_SESSION_SECONDS;
  await env.DB.prepare("INSERT INTO test_sessions(token_hash,member_id,expires_at) VALUES(?,?,?)").bind(await testTokenHash(token),memberId,expires).run();
  return token;
}

async function logActivity(env, action, details = "") {
  await env.DB.prepare("INSERT INTO activity_log (action, details) VALUES (?, ?)")
    .bind(String(action).slice(0,100), String(details).slice(0,500)).run();
}

async function createFollowOnCompetitionDraft(env, source) {
  if (!source || !Number.isInteger(Number(source.id))) return null;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS competition_followups (
    source_competition_id INTEGER PRIMARY KEY,
    draft_competition_id INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO competition_followups (source_competition_id) VALUES (?)"
  ).bind(Number(source.id)).run();
  if (!claim.meta?.changes) {
    const existing = await env.DB.prepare(
      "SELECT draft_competition_id FROM competition_followups WHERE source_competition_id=?"
    ).bind(Number(source.id)).first();
    return Number(existing?.draft_competition_id) || null;
  }
  const title = ("Next draft after #" + source.id + ": " + String(source.title || "Cash competition")).slice(0,200);
  const draft = {
    title,
    theme: source.theme || "",
    description: "BOT-PREPARED FOLLOW-ON DRAFT. Based on competition #" + source.id + ". Review and edit every section, including the prize breakdown, ticket quantity, ticket price, costs, dates, artwork and rules, before approval. This draft is not published automatically.",
    prize: source.prize || "",
    prize_value: Number(source.prize_value || 0),
    ticket_quantity: Number(source.ticket_quantity || 1000),
    ticket_price: Number(source.ticket_price || 0),
    start_date: "",
    closing_date: "",
    status: "draft",
    image_url: source.image_url || "",
    gallery_images: source.gallery_images || "",
    rules: source.rules || "",
    prize_icons: source.prize_icons || "[]",
    extra_prize_cost: Number(source.extra_prize_cost || 0),
    operating_cost: Number(source.operating_cost ?? 84),
    payment_fee_percent: Number(source.payment_fee_percent ?? 1.5),
    order_fee: Number(source.order_fee ?? 0.20),
    average_tickets_per_order: Number(source.average_tickets_per_order || 3.25),
    paw_fund_percent: Number(source.paw_fund_percent ?? 5),
    planning_sales_percent: Number(source.planning_sales_percent ?? 50),
    target_surplus_percent: Number(source.target_surplus_percent ?? 15),
    prize_budget_override: Number(source.prize_budget_override ?? 0),
    prize_generation_mode: source.prize_generation_mode === "auto" ? "auto" : "manual"
  };
  const fields = FIELDS.filter(field => field in draft);
  const saved = await env.DB.prepare(
    "INSERT INTO competitions (" + fields.join(",") + ") VALUES (" + fields.map(() => "?").join(",") + ")"
  ).bind(...fields.map(field => draft[field])).run();
  const draftId = Number(saved.meta?.last_row_id);
  if (!draftId) throw new Error("The follow-on draft could not be created.");
  await env.DB.prepare(
    "UPDATE competition_followups SET draft_competition_id=? WHERE source_competition_id=?"
  ).bind(draftId, Number(source.id)).run();
  await logActivity(env, "Competition generator prepared next draft", "Draft #" + draftId + " created after competition #" + source.id + " went live. Owner approval required.");
  return draftId;
}

function competitionFinancialPublicationBlock(competition){
 const quantity=Math.floor(Number(competition.ticket_quantity||0)),price=Number(competition.ticket_price||0);
 const sales=Math.min(1,Math.max(.01,Number(competition.planning_sales_percent??50)/100));
 const target=Math.min(.90,Math.max(0,Number(competition.target_surplus_percent??15)/100));
 const sold=Math.floor(quantity*sales),revenue=sold*price;
 const average=Math.max(1,Number(competition.average_tickets_per_order??3.25));
 const fees=revenue*Math.max(0,Number(competition.payment_fee_percent??1.5))/100+Math.ceil(sold/average)*Math.max(0,Number(competition.order_fee??.2));
 const prizeCost=Math.max(0,Number(competition.prize_value||0))+Math.max(0,Number(competition.extra_prize_cost||0));
 const beforePaw=revenue-fees-prizeCost-Math.max(0,Number(competition.operating_cost??84));
 const paw=Math.max(0,beforePaw)*Math.max(0,Number(competition.paw_fund_percent??5))/100;
 const surplus=beforePaw-paw,required=revenue*target;
 if(quantity<1||price<=0)return "A live competition needs a valid ticket quantity and ticket price.";
 if(surplus<required)return "The prize package is not affordable at the chosen "+Math.round(sales*100)+"% planning sales level. Estimated surplus is £"+surplus.toFixed(2)+"; your target is £"+required.toFixed(2)+". Reduce the prize budget, change the ticket figures or adjust your planning assumptions before publishing.";
 return "";
}
function cleanCompetition(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  const out = {};
  for (const field of FIELDS) {
    if (Object.prototype.hasOwnProperty.call(input, field)) {
      out[field] = input[field];
    }
  }

  if (typeof out.title !== "string" ||
      !out.title.trim() || out.title.length > 200) return null;

  for (const field of ["theme", "description", "prize", "rules",
                       "image_url", "gallery_images", "prize_icons", "draw_date",
                       "eligible_territories", "free_entry_method", "free_entry_instructions", "draw_method", "prize_generation_mode"]) {
    if (field in out && out[field] != null &&
        typeof out[field] !== "string") return null;
  }

  if (typeof out.image_url === "string") {
    if (out.image_url.length > 850000) return null;
    if (out.image_url.startsWith("data:") && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(out.image_url)) return null;
  }
  if ("prize_icons" in out) {
    if (out.prize_icons.length > 6000) return null;
    let markers;
    try { markers = JSON.parse(out.prize_icons || "[]"); } catch { return null; }
    if (!Array.isArray(markers) || markers.length > 10) return null;
    const ranks = new Set();
    for (const marker of markers) {
      if (!marker || !Number.isInteger(Number(marker.rank)) || Number(marker.rank) < 1 || Number(marker.rank) > 100000 || ranks.has(Number(marker.rank)) || typeof marker.emoji !== "string" || !marker.emoji.trim() || marker.emoji.length > 12 || typeof marker.label !== "string" || marker.label.length > 80) return null;
      ranks.add(Number(marker.rank));
    }
    out.prize_icons = JSON.stringify(markers.map(marker => ({rank:Number(marker.rank),emoji:marker.emoji.trim(),label:marker.label.trim()})).sort((a,b)=>a.rank-b.rank));
  }
  for (const field of ["ticket_price", "ticket_quantity", "tickets_sold",
                       "prize_value", "extra_prize_cost", "operating_cost",
                       "payment_fee_percent", "order_fee", "average_tickets_per_order",
                       "paw_fund_percent", "minimum_age", "entry_limit_per_person", "planning_sales_percent", "target_surplus_percent", "prize_budget_override"]) {
    if (!(field in out)) continue;
    if (out[field] === "" || out[field] == null) {
      out[field] = 0;
      continue;
    }

    const n = Number(out[field]);
    if (!Number.isFinite(n) || n < 0) return null;

    if ((field === "ticket_quantity" || field === "tickets_sold" || field === "minimum_age" || field === "entry_limit_per_person") &&
        !Number.isInteger(n)) return null;
    if (field === "minimum_age" && n < 18) return null;
    if (field === "entry_limit_per_person" && n < 1) return null;

    out[field] = n;
  }

  if ("status" in out &&
      !["draft", "scheduled", "live", "closed"].includes(out.status)) {
    return null;
  }

  if (("payment_fee_percent" in out && out.payment_fee_percent > 100) ||
      ("paw_fund_percent" in out && out.paw_fund_percent > 100) ||
      ("average_tickets_per_order" in out && out.average_tickets_per_order < 1) ||
      ("planning_sales_percent" in out && (out.planning_sales_percent < 1 || out.planning_sales_percent > 100)) ||
      ("target_surplus_percent" in out && out.target_surplus_percent > 90) ||
      ("prize_generation_mode" in out && !["auto","manual"].includes(out.prize_generation_mode))) return null;

  for (const field of ["start_date", "closing_date", "draw_date"]) {
    if (field in out && out[field] != null &&
        typeof out[field] !== "string") return null;
  }

  return out;
}

async function loadCompetitionComplianceContext(db) {
  const rows = await db.prepare("SELECT setting_key,setting_value FROM owner_settings").all();
  const settings = Object.fromEntries((rows.results || []).map(row => [row.setting_key,row.setting_value]));
  return {
    operator: {
      legal_name:settings.legal_operator_name||"",
      contact_email:settings.support_email||"",
      contact_address:settings.legal_contact_address||"",
      winner_terms:settings.winner_terms||"",
      refund_policy:settings.refund_policy||"",
      cancellation_policy:settings.cancellation_policy||"",
      complaints_process:settings.complaints_process||"",
      privacy_policy_url:settings.privacy_policy_url||""
    },
    approvals: {
      legal_review_approved:settings.legal_review_approved==="true",
      legal_template_version:settings.legal_template_version||"",
      legal_review_reference:settings.legal_review_reference||"",
      payment_provider_approved:settings.payment_provider_approved==="true",
      payment_provider_name:settings.payment_provider_name||"",
      payment_provider_reference:settings.payment_provider_reference||"",
      free_route_equal_chance:settings.free_route_equal_chance==="true",
      privacy_notice_ready:settings.privacy_notice_ready==="true",
      complaints_process_ready:settings.complaints_process_ready==="true",
      player_protection_ready:settings.player_protection_ready==="true",
      prize_funding_confirmed:settings.prize_funding_confirmed==="true"
    },
    settings
  };
}

async function publicCompetitionComplianceReport(env, competition) {
  const mode = await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
  if (mode?.setting_value !== "live") return null;
  const context = await loadCompetitionComplianceContext(env.DB);
  const report = buildCompetitionCompliancePack(competition,context.operator,context.approvals);
  report.template_version = context.approvals.legal_template_version || "unversioned";
  return report;
}

function pawFundApplicationPage(isOpen,eligibility){
 const shell='<style>*{box-sizing:border-box}body{margin:0;background:#fbf8ef;color:#171b18;font:16px/1.55 system-ui,Arial,sans-serif;padding:20px}.wrap{max-width:760px;margin:30px auto;background:#fffefa;border:1px solid #e9e2d2;border-radius:22px;padding:clamp(20px,5vw,40px)}h1{line-height:1.1}p{color:#687168}.field{margin:15px 0}.field label{display:block;font-weight:700;margin-bottom:6px}input,textarea,select{width:100%;padding:12px;border:1px solid #d7d1c4;border-radius:9px;font:inherit}textarea{min-height:120px}button,.button{display:inline-block;border:0;border-radius:999px;background:#f4c84b;color:#171b18;padding:13px 20px;font-weight:850;cursor:pointer}button:disabled{opacity:.6}.notice{background:#fff2c2;border-radius:12px;padding:14px;color:#65521c}.muted{font-size:13px;color:#687168}.honeypot{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}#message{margin-top:15px;font-weight:700}</style><main class="wrap"><p>🐾 PAWS &amp; PRIZES · MISSION PAW FUND</p>';
 const safeEligibility=String(eligibility||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
 if(!isOpen)return shell+'<h1>Applications are currently closed</h1><p>Thank you for thinking of the Paw Fund. We are not accepting applications at the moment. Please check back here for updates.</p><a class="button" href="/paw-fund.html">Back to the Paw Fund</a></main>';
 return shell+'<h1>Apply for Paw Fund support</h1><p>Tell us about your pet and the help you are requesting. Every application is reviewed by the owner; submitting this form does not guarantee support.</p><div class="notice"><strong>Eligibility and assessment rules</strong><p>'+safeEligibility+'</p></div><div class="notice">If you are dealing with an emergency, contact your veterinary practice directly. This form is not an emergency service and may not be reviewed immediately.</div><form id="pawApply"><div class="field"><label for="name">Your full name *</label><input id="name" name="name" maxlength="120" autocomplete="name" required></div><div class="field"><label for="email">Email address *</label><input id="email" name="email" type="email" maxlength="200" autocomplete="email" required></div><div class="field"><label for="phone">Your phone number *</label><input id="phone" name="phone" type="tel" maxlength="40" autocomplete="tel" required></div><div class="field"><label for="pet">Pet name *</label><input id="pet" name="pet" maxlength="80" required></div><div class="field"><label for="species">Animal type / species *</label><input id="species" name="species" maxlength="80" placeholder="For example, dog, cat, rabbit" required></div><div class="field"><label for="age">Pet age (if known)</label><input id="age" name="age" maxlength="40"></div><div class="field"><label for="vet">Veterinary practice name *</label><input id="vet" name="vet" maxlength="180" required></div><div class="field"><label for="vetphone">Veterinary practice phone number *</label><input id="vetphone" name="vetphone" type="tel" maxlength="40" required></div><div class="field"><label for="vetemail">Veterinary practice email (if known)</label><input id="vetemail" name="vetemail" type="email" maxlength="200"></div><div class="field"><label for="amount">Amount of help requested (£) *</label><input id="amount" name="amount" type="number" min="1" max="100000" step=".01" required></div><div class="field"><label for="reason">What help does your pet need, and why? *</label><textarea id="reason" name="reason" maxlength="5000" required></textarea></div><div class="field"><label><input id="vetConsent" type="checkbox" required style="width:auto"> I give Paws &amp; Prizes permission to contact the veterinary practice named above to verify the estimate and discuss direct payment if my application is approved.</label></div><div class="field"><label><input id="privacy" type="checkbox" required style="width:auto"> I have read the <a href="/privacy.html">Privacy Notice</a> and understand my information will be used to assess this application.</label></div><div class="honeypot"><label for="website">Leave this field empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div><p class="muted">Please do not enter bank card details, passwords or unnecessary sensitive medical information. We may ask for a written veterinary estimate separately. Your information is private and is not displayed publicly.</p><button id="submit" type="submit">Submit application</button><div id="message" role="status" aria-live="polite"></div></form><p><a href="/paw-fund.html">← Back to the Paw Fund</a></p></main><script>(function(){var form=document.getElementById("pawApply");if(!form)return;form.addEventListener("submit",async function(e){e.preventDefault();var button=document.getElementById("submit"),msg=document.getElementById("message");button.disabled=true;msg.textContent="Sending your application…";var data={name:form.elements.name.value,email:form.elements.email.value,phone:form.elements.phone.value,pet:form.elements.pet.value,species:form.elements.species.value,age:form.elements.age.value,vet:form.elements.vet.value,vetphone:form.elements.vetphone.value,vetemail:form.elements.vetemail.value,amount:form.elements.amount.value,reason:form.elements.reason.value,vet_consent:document.getElementById("vetConsent").checked,privacy_consent:document.getElementById("privacy").checked,website:form.elements.website.value};try{var response=await fetch("/api/paw-fund/apply",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});var result=await response.json();if(!response.ok)throw new Error(result.error||"Your application could not be sent.");form.reset();msg.textContent="Thank you. Your application has been received. Reference: "+result.reference;}catch(err){msg.textContent=err.message||"Please try again later.";}finally{button.disabled=false;}});})();</script>';
}function testerRegisterPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paws &amp; Prizes | Private Tester Registration</title>
  <style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#fffdf6;color:#292929;font:16px/1.5 Arial,sans-serif}main{width:100%;max-width:460px;background:#fff;border:1px solid #ead99f;border-radius:20px;padding:30px;box-shadow:0 12px 35px #3327000c}.logo{font-size:25px;font-weight:800}.paw{color:#b58a19}p{color:#666}label{display:block;margin:14px 0 6px;font-weight:600}input{width:100%;padding:12px;border:1px solid #ddd;border-radius:8px;font-size:16px}button{width:100%;margin-top:20px;padding:14px;background:#f2cf58;border:0;border-radius:8px;font-weight:800;font-size:16px;cursor:pointer}button:disabled{opacity:.6}#message{overflow-wrap:anywhere;color:#a12727}.demo{padding:10px;background:#fff8dd;border-radius:8px;font-size:13px}</style></head><body><main>
  <div class="logo"><span class="paw">🐾</span> PAWS &amp; PRIZES</div><h1>Join our private practice</h1><p>This is a private pre-launch testing account. It uses fictional demo credit only and cannot take real payments.</p>
  <div class="demo">DEMO ONLY · You must be 18 or over. Your personal invitation is single-use and linked to your email address.</div>
  <form id="register"><label for="name">Your name</label><input id="name" maxlength="100" autocomplete="name" required>
  <label for="email">Invited email address</label><input id="email" type="email" maxlength="200" autocomplete="email" required>
  <label for="password">Create a password (at least 12 characters)</label><input id="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required>
  <label style="display:flex;gap:9px;align-items:flex-start;font-weight:400"><input id="age" type="checkbox" style="width:auto;margin-top:4px" required> I confirm I am 18 or over.</label>
  <button id="submit">Create my practice account</button><p id="message" role="alert"></p></form></main>
  <script>
  const invite=new URLSearchParams(location.search).get("invite")||"";
  document.getElementById("register").addEventListener("submit",async function(e){
    e.preventDefault();const button=document.getElementById("submit"),message=document.getElementById("message");if(!invite){message.textContent="A personal invitation link is required.";return;}button.disabled=true;message.textContent="Creating your private account…";
    try{const response=await fetch("/api/test/register",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:document.getElementById("name").value,email:document.getElementById("email").value,password:document.getElementById("password").value,age_confirmed:document.getElementById("age").checked,invite_token:invite})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Registration failed.");location.replace("/account.html");}
    catch(error){message.textContent=error.message||"Unable to create your account."}finally{button.disabled=false}
  });
  </script></body></html>`;
}

function loginPage(returnTo = "/admin") {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paws &amp; Prizes | Admin Login</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;
place-items:center;background:#fffdf6;color:#252525;font-family:Arial,sans-serif;padding:20px}
main{width:100%;max-width:410px;padding:32px;border:1px solid #e8d89b;
border-radius:18px;background:#fff;box-shadow:0 12px 35px #3327000c}
.logo{font-size:28px;font-weight:800}.paw{color:#b58a19}
p{line-height:1.5;color:#696969}label{display:block;margin:18px 0 7px;font-weight:600}
input{width:100%;padding:13px;border:1px solid #ddd;border-radius:8px;font-size:16px}
button{width:100%;margin-top:22px;padding:14px;background:#f2cf58;border:0;
border-radius:8px;font-weight:800;font-size:16px;cursor:pointer}
#message{color:#a12727;overflow-wrap:anywhere}
</style>
</head>
<body><main>
<div class="logo"><span class="paw">🐾</span> PAWS &amp; PRIZES</div>
<p>Private administration. Sign in to manage your business.</p>
<form id="login">
<label for="email">Admin email</label>
<input id="email" type="email" autocomplete="username" required>
<label for="password">Password</label>
<input id="password" type="password" autocomplete="current-password" required>
<button>Sign in to dashboard</button>
<p id="message" role="alert"></p>
</form></main>
<script>
document.getElementById("login").addEventListener("submit",async function(e){
 e.preventDefault();
 const button=this.querySelector("button");
 const message=document.getElementById("message");
 button.disabled=true;message.textContent="Signing in...";
 try{
  const r=await fetch("/api/admin/login",{method:"POST",credentials:"same-origin",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({email:document.getElementById("email").value,
   password:document.getElementById("password").value})});
  const data=await r.json();
  if(!r.ok)throw new Error(data.error||"Sign in failed.");
  location.replace(${JSON.stringify(returnTo)});
 }catch(err){message.textContent=err.message||"Unable to sign in."}
 finally{button.disabled=false}
});
</script>
<script>
(function(){
  function openAdminSection(name){
    if(!name) return false;
    var target=document.getElementById("view-"+name);
    if(!target) return false;
    var sections=document.querySelectorAll("main section[id^='view-']");
    for(var i=0;i<sections.length;i++) sections[i].classList.add("hidden");
    target.classList.remove("hidden");
    var nav=document.querySelectorAll(".nav[data-view]");
    for(var j=0;j<nav.length;j++){
      var active=nav[j].getAttribute("data-view")===name;
      nav[j].classList.toggle("active",active);
      nav[j].setAttribute("aria-current",active?"page":"false");
    }
    try{history.replaceState(null,"","#"+encodeURIComponent(name));}catch(e){}
    return true;
  }
  document.addEventListener("click",function(event){
    var button=event.target && event.target.closest ? event.target.closest(".nav[data-view], [data-goto]") : null;
    if(!button) return;
    var name=button.getAttribute("data-view") || button.getAttribute("data-goto");
    if(openAdminSection(name)){
      event.preventDefault();
      event.stopImmediatePropagation();
      window.scrollTo({top:0,left:0,behavior:"smooth"});
      if(button.scrollIntoView) button.scrollIntoView({block:"nearest",inline:"center",behavior:"smooth"});
    }
  },true);
  var initial=decodeURIComponent((location.hash||"").slice(1));
  if(initial) openAdminSection(initial);
})();
</script></body></html>`;
}

function maintenancePage() {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paws &amp; Prizes — Coming Soon</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#fffdf6;color:#292929;font:16px/1.5 Arial,sans-serif;text-align:center}main{max-width:520px;background:#fff;border:1px solid #ead99f;border-radius:22px;padding:38px;box-shadow:0 12px 35px #3327000c}h1{margin:10px 0}p{color:#68604d}.paw{font-size:42px}</style></head><body><main><div class="paw" aria-hidden="true"><svg viewBox="0 0 64 64" width="32" height="32"><path d="M32 34c-9 0-19 8-19 16 0 5 4 7 9 6 4-1 7-2 10-2s6 1 10 2c5 1 9-1 9-6 0-8-10-16-19-16Z" fill="currentColor"/><ellipse cx="13" cy="24" rx="6" ry="9" fill="currentColor"/><ellipse cx="27" cy="14" rx="6" ry="9" fill="currentColor"/><ellipse cx="42" cy="15" rx="6" ry="9" fill="currentColor"/><ellipse cx="54" cy="25" rx="6" ry="9" fill="currentColor"/></svg></div><h1>Something exciting is coming!</h1><p>Paws &amp; Prizes is getting everything ready. Our competitions will be opening soon, so please check back.</p></main></body></html>';
}

function adminHubPage() { return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#07182d"><title>Paws &amp; Prizes | Owner Home</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 50% -15%,#1b5275 0,#07182d 48%,#030914 100%);color:#eef8ff;font:15px/1.5 Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif;padding:clamp(12px,3vw,28px)}
a{color:inherit;text-decoration:none}button{font:inherit;cursor:pointer}.wrap{max-width:1050px;margin:0 auto}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border:1px solid #347eae;border-radius:18px;background:linear-gradient(100deg,#07172b,#102e4e);box-shadow:0 8px 28px #0007}.brand{display:flex;align-items:center;gap:11px;font-weight:900;letter-spacing:.7px}.paw{width:43px;height:43px;border-radius:13px;display:grid;place-items:center;background:#123d5e;border:1px solid #55c8f2;font-size:23px}.brand small{display:block;color:#72d8ff;font-size:10px;letter-spacing:1.4px}.out,.secondary{border:1px solid #397fa8;background:#102e4d;color:#eaf8ff;border-radius:10px;padding:10px 13px;font-weight:750}.hero{padding:25px 4px 18px}.eyebrow{color:#72d8ff;font-size:10px;font-weight:900;letter-spacing:1.8px}.hero h1{font-size:clamp(30px,5vw,45px);line-height:1.08;letter-spacing:-1px;margin:8px 0}.hero p{color:#a9c2da;max-width:690px;margin:0}.safety{display:flex;gap:11px;align-items:flex-start;padding:13px 15px;margin:4px 0 18px;border:1px solid #397fa8;border-radius:13px;background:#102b46;color:#c9e8f7;font-size:13px}.safety b{display:block;color:#f0faff;margin-bottom:2px}.actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.action{display:flex;flex-direction:column;min-height:220px;padding:19px;border:1px solid #285f86;border-radius:17px;background:linear-gradient(145deg,#102e4d,#081b31);box-shadow:0 12px 30px #0004}.action.primary{border-color:#55c8f2;background:linear-gradient(145deg,#123d5e,#0b2038)}.action .symbol{width:43px;height:43px;display:grid;place-items:center;border-radius:12px;background:#17466a;border:1px solid #397fa8;font-size:22px}.action h2{font-size:21px;margin:13px 0 5px}.action p{color:#a9c2da;font-size:13px;margin:0 0 17px}.go{display:block;text-align:center;margin-top:auto;padding:11px 13px;border-radius:10px;background:linear-gradient(100deg,#247eaa,#145278);color:#fff;font-weight:850;border:1px solid #55c8f2}.primary .go{background:linear-gradient(100deg,#e8c979,#c49a42);border-color:#d6b15c;color:#14243a}.section{margin-top:22px}.section h2{font-size:17px;margin:0 0 10px}.quick{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.quick a{padding:13px;border:1px solid #285f86;border-radius:12px;background:#091b30;font-weight:750;font-size:13px}.quick span{display:block;color:#a9c2da;font-size:11px;font-weight:400;margin-top:3px}.foot{margin:18px 0 4px;color:#8da9c2;font-size:11px}
@media(max-width:700px){body{padding:11px}.top{padding:10px 12px}.actions{grid-template-columns:1fr}.action{min-height:0;padding:16px}.action p{margin-bottom:13px}.quick{grid-template-columns:1fr 1fr}.hero{padding-top:21px}.hero h1{font-size:34px}}
</style></head><body><div class="wrap">
<header class="top"><div class="brand"><div class="paw">🐾</div><div>PAWS &amp; PRIZES<small>PRIVATE OWNER CONTROL CENTRE</small></div></div><button class="out" id="logout" type="button">Sign out</button></header>
<section class="hero"><div class="eyebrow">YOUR BUSINESS · YOUR CONTROL</div><h1>Let's get things moving.</h1><p>Three simple actions for running Paws &amp; Prizes. Your robots prepare the routine work; you review the important decisions.</p></section>
<div class="safety"><span aria-hidden="true">🛡️</span><div><b>Pre-launch protection is still switched on</b>Real-money checkout and public publishing remain unavailable until payment, legal, customer-protection and end-to-end checks are completed. You can practise the workflow safely in the simulator.</div></div>
<section class="actions" aria-label="Main business actions">
<article class="action primary"><div class="symbol" aria-hidden="true">🏆</div><h2>Create</h2><p>Start a competition. The system helps prepare the prize package, calculations, listing and checks.</p><a class="go" href="/admin/classic#view-competitions">Create a competition →</a></article>
<article class="action"><div class="symbol" aria-hidden="true">✓</div><h2>Review &amp; publish</h2><p>Review saved competitions, check the figures and see what is ready for your approval.</p><a class="go" href="/admin/classic#view-competitions">Review competitions →</a></article>
<article class="action"><div class="symbol" aria-hidden="true">📣</div><h2>Post</h2><p>Prepare promotional content and review your social channels. Live posting needs an authorised connection and your approval.</p><a class="go" href="/admin/classic#view-social-growth">Open marketing →</a></article>
</section>
<section class="section"><h2>Your everyday shortcuts</h2><div class="quick">
<a href="/admin/classic#view-overview">Daily overview<span>What needs your attention</span></a>
<a href="/admin/workforce">Robot HQ<span>Workforce and task activity</span></a>
<a href="/admin/demo">Business simulator<span>Practise with fictional money</span></a>
<a href="/admin/classic#view-finances">Finance<span>Income, costs and reserves</span></a>
<a href="/admin/classic#view-orders">Customers &amp; orders<span>Customer and order records</span></a>
<a href="/admin/classic#view-pawfund">Mission Paw Fund<span>Applications and assistance</span></a>
</div></section>
<p class="foot">Paws &amp; Prizes · Owner-only control centre · The simulator is separate from real customer and payment records.</p>
</div><script>document.getElementById("logout").addEventListener("click",async()=>{try{await fetch("/api/admin/logout",{method:"POST",credentials:"same-origin"})}finally{location.href="/admin/login"}});</script></body></html>`; }

function workforcePage() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#171b18"><title>Paws &amp; Prizes | Bot Workforce HQ</title>
<style>
:root{color-scheme:dark;--bg:#12342F;--panel:#173F38;--panel2:#245B50;--line:#315F56;--gold:#D6B15C;--gold2:#A98235;--text:#FFF9EC;--muted:#D2DFD5;--green:#8bd5ad;--amber:#f2d18b;--red:#ff9999}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -20%,#245b50 0,#173f38 48%,#102d29 100%);color:var(--text);font:14px/1.5 Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif}button,a{font:inherit}a{color:inherit;text-decoration:none}.wrap{max-width:1440px;margin:auto;padding:18px}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}.brand{font-weight:900;letter-spacing:.5px}.brand small{display:block;color:var(--gold);font-size:10px;letter-spacing:1.5px}.btn{border:1px solid #75612c;background:#292819;color:#fff4cc;padding:10px 13px;border-radius:10px;font-weight:750}.btn.gold{background:linear-gradient(135deg,#ffe28b,#c39320);color:#211b0c;border-color:#D6B15C}.banner{border:1px solid #8a6b25;background:#302817;color:#ffe9a9;padding:12px 14px;border-radius:13px;margin-bottom:15px}.banner b{display:block}.banner small{color:#d9c99c}.hero{padding:20px;border:1px solid #6e5b2c;border-radius:18px;background:linear-gradient(115deg,#39301b,#20251a 70%,#282b1d)}h1{font-size:clamp(23px,4vw,34px);margin:3px 0}.hero p{color:var(--muted);margin:5px 0 0}.eyebrow{font-size:10px;color:var(--gold);font-weight:900;letter-spacing:1.7px}.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.business-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.business-stat{background:linear-gradient(145deg,#123653,#0b2036);border:1px solid #28749a;border-radius:14px;padding:11px;text-align:center;min-width:0;box-shadow:0 6px 18px #0003}.business-stat small{display:block;color:#9eddf4;font-size:10px;text-transform:uppercase;letter-spacing:.8px}.business-stat strong{display:block;color:#f1f9ff;font-size:clamp(17px,4vw,25px);margin-top:4px;overflow-wrap:anywhere}.stat,.panel,.agent,.detail{background:linear-gradient(145deg,#242a20,#1a2018);border:1px solid var(--line);border-radius:14px;padding:14px;min-width:0}.stat small{color:var(--muted);font-size:10px;text-transform:uppercase;letter-spacing:.8px}.stat strong{display:block;font-size:26px;margin-top:4px}.stat em{font-style:normal;color:#aaa991;font-size:10px}.section{display:flex;justify-content:space-between;align-items:end;gap:12px;margin:23px 0 12px}.section h2{font-size:19px;margin:0}.section p{font-size:11px;color:var(--muted);margin:3px 0 0}.tools{display:flex;gap:8px;flex-wrap:wrap}.tools input,.tools select{background:#151a13;color:var(--text);border:1px solid #596044;border-radius:9px;padding:9px;min-width:0}.agents{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.agent{display:flex;gap:10px;align-items:flex-start;text-align:left;color:var(--text);width:100%;cursor:pointer;transition:.15s}.agent:hover,.agent:focus{border-color:var(--gold);transform:translateY(-1px)}.avatar{width:42px;height:42px;flex:0 0 42px;border-radius:13px;background:#3a3521;display:grid;place-items:center;font-size:23px}.avatar img{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit}.agent-main{min-width:0;flex:1}.agent h3{font-size:12px;margin:0 0 4px}.agent p{font-size:10px;color:var(--muted);margin:4px 0 0;overflow-wrap:anywhere}.pill{display:inline-block;border-radius:99px;padding:3px 7px;font-size:9px;font-weight:850;text-transform:uppercase;letter-spacing:.5px;background:#333a2a;color:#d7d8bc}.pill.working,.pill.completed{background:#203d2b;color:#a7e8b2}.pill.waiting,.pill.pending{background:#493a1d;color:#ffdc88}.pill.blocked,.pill.failed{background:#482723;color:#ffb4a9}.task{font-size:10px;color:#e9dfb9;margin-top:7px;padding-top:7px;border-top:1px solid #3a4030}.lower{display:grid;grid-template-columns:1.2fr .8fr;gap:12px;margin-top:13px}.panel h2{font-size:15px;margin:0 0 10px}.feed{display:grid;gap:8px}.event{padding:9px 10px;border-radius:9px;background:#171d15;border:1px solid #363e2c;font-size:10px;color:var(--muted)}.event b{display:block;color:#fff1c5;margin-bottom:2px}.detail{margin-top:14px;display:none}.detail.open{display:block}.detail-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.detail h2{margin:0}.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.detail-block{background:#171d15;border:1px solid #39402e;border-radius:10px;padding:11px}.detail-block h3{font-size:10px;color:var(--gold);text-transform:uppercase;letter-spacing:.8px;margin:0 0 6px}.detail-block p,.detail-block li{font-size:11px;color:#d2d0bd}.detail-block ul{padding-left:17px;margin:0}.empty{color:var(--muted);font-size:11px;padding:15px}.foot{font-size:10px;color:#9c9b88;margin-top:14px;line-height:1.5}
@media(max-width:900px){.agents{grid-template-columns:repeat(2,minmax(0,1fr))}.lower{grid-template-columns:1fr}}
@media(max-width:560px){.wrap{padding:11px}.top{align-items:flex-start}.stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stat{padding:11px}.stat strong{font-size:23px}.agents{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.agent{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;padding:9px 5px;gap:6px;min-height:116px}.avatar{width:34px;height:34px;flex:0 0 34px;border-radius:10px;font-size:19px}.agent-main{width:100%}.agent h3{font-size:10px;line-height:1.25;overflow-wrap:anywhere}.agent p{font-size:9px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.task{font-size:9px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:5px;padding-top:5px}.pill{font-size:8px;padding:2px 5px}.section{align-items:flex-start;flex-direction:column}.tools{width:100%}.tools input{flex:1}.detail-grid{grid-template-columns:1fr}.hero{padding:15px}}
 
:root{color-scheme:dark;--bg:#12342F;--panel:#173F38;--panel2:#34203f;--line:#315F56;--gold:#D6B15C;--gold2:#A98235;--text:#FFF9EC;--muted:#D2DFD5}
body{background:radial-gradient(ellipse at 50% -20%,#563366 0,#21132b 44%,#100a16 100%);color:#FFF9EC}
.btn{border-color:#397D72;background:#382342;color:#FFF9EC}
.btn.gold{background:linear-gradient(135deg,#E8D29A,#A98235);color:#173F38;border-color:#D6B15C}
.banner{border-color:#4F9487;background:#35203f;color:#E4F0E9}
.hero{border-color:#397D72;background:linear-gradient(115deg,#245B50,#251630 70%,#28645A)}
.stat,.panel,.agent,.detail{background:linear-gradient(145deg,#35203f,#21132b);border-color:#315F56}
.business-stat{background:linear-gradient(145deg,#493055,#2b1937);border-color:#4F9487}
.tools input,.tools select{background:#1d1228;border-color:#397D72;color:#FFF9EC}
.avatar{background:#493055}
.event,.detail-block{background:#24152f;border-color:#315F56}
.event b{color:#FFF9EC}
.pill{background:#493055;color:#E4F0E9}

/* Ink-black and sunshine-gold workforce theme; status colours remain functional indicators. */
:root{color-scheme:dark;--bg:#171b18;--panel:#252c26;--panel2:#30352d;--line:#514b39;--gold:#f4c84b;--gold2:#d5a91e;--text:#fffefa;--muted:#d6d1c3;--green:#8bd5ad;--amber:#f2d18b;--red:#ff9999}
body{background:radial-gradient(ellipse at 50% -20%,#30352d 0,#171b18 52%,#0e100f 100%)!important;color:#fffefa!important}
.hero{border-color:#d5a91e!important;background:linear-gradient(115deg,#30352d,#171b18 70%,#252c26)!important}
.banner{border-color:#d5a91e!important;background:#252116!important;color:#ffe9a9!important}
.stat,.panel,.agent,.detail{background:linear-gradient(145deg,#252c26,#171b18)!important;border-color:#514b39!important}
.business-stat{background:linear-gradient(145deg,#252c26,#171b18)!important;border-color:#a98235!important}
.avatar{background:#171b18!important;border:1px solid #a98235!important}
.btn{border-color:#75612c!important;background:#252116!important;color:#fff4cc!important}
.btn.gold{background:linear-gradient(135deg,#ffe28b,#c39320)!important;color:#211b0c!important;border-color:#f4c84b!important}
.tools input,.tools select{background:#171b18!important;border-color:#75612c!important;color:#fffefa!important}
.agent:hover,.agent:focus{border-color:#f4c84b!important}
.detail-block,.event{background:#171b18!important;border-color:#514b39!important}
.detail-block h3,.eyebrow,.brand small{color:#f4c84b!important}

/* Unified midnight-blue technology theme; retain gold only as a restrained brand accent. */
:root{--bg:#07182d!important;--panel:#102e4d!important;--panel2:#17466a!important;--line:#285f86!important;--gold:#72d8ff!important;--gold2:#397fa8!important;--text:#f0faff!important;--muted:#a9c2da!important}
body{background:radial-gradient(ellipse at 50% -15%,#1b5275 0,#07182d 48%,#030914 100%)!important;color:#eef8ff!important}
.top{background:linear-gradient(100deg,#07172b,#102e4e)!important;border-bottom:1px solid #347eae!important;box-shadow:0 8px 28px #0007!important}
.brand small,.eyebrow,.detail-block h3{color:#72d8ff!important}
.btn{border:1px solid #397fa8!important;background:linear-gradient(120deg,#123d5e,#0b2742)!important;color:#eaf8ff!important}
.btn.gold{background:linear-gradient(120deg,#247eaa,#145278)!important;border-color:#55c8f2!important;color:#fff!important}
.banner{border-color:#397fa8!important;background:linear-gradient(110deg,#102e4d,#0a2038)!important;color:#dff7ff!important}
.banner small{color:#a9c2da!important}
.hero{border-color:#347eae!important;background:linear-gradient(115deg,#0d3156,#10284a 56%,#17466a)!important;box-shadow:0 0 28px #168dff25!important}
.stat,.panel,.agent,.detail{background:linear-gradient(145deg,#102e4d,#081b31)!important;border-color:#285f86!important;color:#eef8ff!important}
.business-stat{background:linear-gradient(145deg,#123d5e,#0b2038)!important;border-color:#397fa8!important}
.tools input,.tools select{background:#07182d!important;border-color:#397fa8!important;color:#eef8ff!important}
.avatar{background:#123d5e!important;border:1px solid #397fa8!important}
.event,.detail-block{background:#091b30!important;border-color:#285f86!important}
.event b{color:#f0faff!important}
.pill{background:#173b5a!important;color:#c9efff!important}
.agent:hover,.agent:focus{border-color:#64d9ff!important;box-shadow:0 0 18px #168dff25!important}
</style></style></head><body><div class="wrap">
<header class="top"><div class="brand">🐾 PAWS &amp; PRIZES<small>BOT WORKFORCE HQ</small></div><div class="tools"><a class="btn" href="/admin">← Command Centre</a><a class="btn gold" href="/admin/demo">◈ Business Simulator</a><button class="btn" id="refresh">↻ Refresh</button></div></header>
<div class="banner"><b>DEMO MODE — FICTIONAL ACTIVITY ONLY</b><small>This dashboard reports recorded simulator tasks and events. A bot is not shown as working unless a task record supports that status. It does not operate real-money systems or contact customers.</small></div>
<section class="hero"><div class="eyebrow">YOUR VIRTUAL BUSINESS · OWNER CONTROL ROOM</div><h1>The business is running.</h1><p>Live simulator overview. These are fictional demo figures, kept separate from real sales and finance.</p></section>
<section class="business-stats" aria-label="Simulated business performance"><article class="business-stat"><small>Visitors</small><strong id="businessVisitors">—</strong></article><article class="business-stat"><small>Sales</small><strong id="businessSales">—</strong></article><article class="business-stat"><small>Competitions</small><strong id="businessCompetitions">—</strong></article><article class="business-stat"><small>Profit est.</small><strong id="businessProfit">—</strong></article></section>
<section class="panel" style="margin:12px 0;border-color:#8a6b25;background:linear-gradient(120deg,#302817,#1b2018)"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h2 style="margin:0 0 4px">Competition creation</h2><div id="competitionCreationStatus" class="foot" style="margin:0">Checking creation setting…</div></div><button class="btn gold" id="toggleCompetitionCreation" type="button">Loading…</button></div><p class="foot" style="margin-bottom:0">This only pauses or resumes new competition proposals. Existing competitions stay on sale and robots continue monitoring ticket sales, remaining tickets, closing dates and performance.</p></section>
<section class="stats">
<div class="stat"><small>Registered bots</small><strong id="total">30</strong><em>Role contracts in workforce registry</em></div>
<div class="stat"><small>Working tasks</small><strong id="working">—</strong><em>Recorded as working</em></div>
<div class="stat"><small>Waiting / queued</small><strong id="waiting">—</strong><em>Recorded waiting or pending</em></div>
<div class="stat"><small>Blocked / failed</small><strong id="blocked">—</strong><em>Needs owner or system attention</em></div>
</section>
<div class="section"><div><h2>All bots</h2><p id="updated">Loading live simulator records…</p></div><div class="tools"><input id="search" placeholder="Find a bot or task…" aria-label="Find a bot or task"><select id="filter" aria-label="Filter bots"><option value="all">All statuses</option><option value="working">Working</option><option value="waiting">Waiting</option><option value="blocked">Blocked</option><option value="completed">Completed</option></select></div></div>
<section class="agents" id="agents"><div class="empty">Loading the 30 workforce records…</div></section>
<section class="detail" id="detail" aria-live="polite"></section>
<div class="lower"><section class="panel"><h2>Workforce activity feed</h2><div class="feed" id="feed"><div class="empty">Loading recorded events…</div></div></section><section class="panel"><h2>How to read bot status</h2><p class="foot"><b>Working:</b> latest recorded task is marked working.<br><b>Waiting:</b> no active task is recorded or the task is queued.<br><b>Completed:</b> latest recorded task is complete.<br><b>Blocked / failed:</b> a task needs attention.<br><br>These are simulator task states, not proof of autonomous AI execution. All real-world actions remain disabled in demo mode.</p><p class="foot">Refreshes when you open this page or tap Refresh. Source: the same authenticated demo records used by Bot HQ.</p></section></div>
<p class="foot">Paws &amp; Prizes · Owner-only workforce view · Demo data is isolated from real customer and payment records.</p>
</div>
<script>
(function(){
const $=id=>document.getElementById(id);let snapshot=null,selected=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const list=a=>Array.isArray(a)?a:[];
const robotAvatarPaths={"director":"/assets/robot-avatars/IMG_4724.webp","competition":"/assets/robot-avatars/IMG_4725.webp","finance":"/assets/robot-avatars/IMG_4726.webp","marketing":"/assets/robot-avatars/IMG_4727.webp","social":"/assets/robot-avatars/IMG_4728.webp","support":"/assets/robot-avatars/IMG_4729.webp","website":"/assets/robot-avatars/IMG_4730.webp","security":"/assets/robot-avatars/IMG_4731.webp","growth":"/assets/robot-avatars/IMG_4732.webp","compliance":"/assets/robot-avatars/IMG_4733.webp","pawfund":"/assets/robot-avatars/IMG_4734.webp","retention":"/assets/robot-avatars/IMG_4735.webp","prize_sourcing":"/assets/robot-avatars/IMG_4736.webp","competition_quality":"/assets/robot-avatars/IMG_4737.webp","ticket_engine":"/assets/robot-avatars/IMG_4738.webp","instant_wins":"/assets/robot-avatars/IMG_4739.webp","draw_integrity":"/assets/robot-avatars/IMG_4740.webp","member_onboarding":"/assets/robot-avatars/IMG_4741.webp","pet_profiles":"/assets/robot-avatars/IMG_4742.webp","community":"/assets/robot-avatars/IMG_4743.webp","seo_content":"/assets/robot-avatars/IMG_4744.webp","email_content":"/assets/robot-avatars/IMG_4745.webp","analytics":"/assets/robot-avatars/IMG_4746.webp","partnerships":"/assets/robot-avatars/IMG_4747.webp","prize_fulfilment":"/assets/robot-avatars/IMG_4748.webp","payment_reconciliation":"/assets/robot-avatars/IMG_4749.webp","refunds_disputes":"/assets/robot-avatars/IMG_4750.webp","privacy":"/assets/robot-avatars/IMG_4751.webp","accessibility":"/assets/robot-avatars/IMG_4752.webp","reporting":"/assets/robot-avatars/IMG_4753.webp"};
const avatarFor=id=>robotAvatarPaths[id]||"";
function statusOf(r){const s=String(r.status||"waiting").toLowerCase();if(["blocked","failed","error"].includes(s))return "blocked";if(["completed","done"].includes(s))return "completed";if(["working","in_progress","running"].includes(s))return "working";return "waiting"}
function taskFor(r){return list(snapshot?.tasks).find(t=>t.robot===r.id)||null}
function render(){
 if(!snapshot)return;
 const robots=list(snapshot.robots),tasks=list(snapshot.tasks),counts={working:0,waiting:0,blocked:0,completed:0};
 const business=snapshot.state||{},published=list(snapshot.competitions).filter(c=>["owner_approved_demo","open_demo","completed_demo"].includes(c.status));
 const creationPaused=business.competitionCreationPaused===true;
 $("competitionCreationStatus").textContent=creationPaused?"PAUSED · Existing competitions are still being monitored.":"ON · Robots may prepare new competition proposals.";
 $("toggleCompetitionCreation").textContent=creationPaused?"▶ Resume new competitions":"Ⅱ Pause new competitions";
 $("toggleCompetitionCreation").classList.toggle("gold",creationPaused);
 $("businessVisitors").textContent=Number(business.visits||0).toLocaleString("en-GB");
 $("businessSales").textContent=new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(business.sales||0));
 $("businessCompetitions").textContent=String(published.length);
 $("businessProfit").textContent=new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(business.operatingResult||0));
 robots.forEach(r=>counts[statusOf(r)]++);
 $("total").textContent=robots.length;$("working").textContent=counts.working;$("waiting").textContent=counts.waiting;$("blocked").textContent=counts.blocked;
 $("updated").textContent="Last refreshed "+new Date(snapshot.serverTime||Date.now()).toLocaleTimeString("en-GB")+" · "+robots.length+" registered roles";
 const q=$("search").value.trim().toLowerCase(),filter=$("filter").value;
 const visible=robots.filter(r=>{const t=taskFor(r),s=statusOf(r),hay=[r.name,r.job,r.currentTask,t?.title,t?.details].join(" ").toLowerCase();return (!q||hay.includes(q))&&(filter==="all"||s===filter)});
 $("agents").innerHTML=visible.length?visible.map(r=>{const s=statusOf(r),t=taskFor(r);return '<button class="agent" data-robot="'+esc(r.id)+'"><span class="avatar">'+(avatarFor(r.id)?'<img src="'+avatarFor(r.id)+'" alt="'+esc(r.name)+'" loading="lazy">':esc(r.emoji))+'</span><span class="agent-main"><h3>'+esc(r.name)+'</h3><span class="pill '+s+'">'+s+'</span><p>'+esc(r.job)+'</p><span class="task">'+esc(t?.title||r.currentTask||"No task recorded")+'</span></span></button>'}).join(""):'<div class="empty">No bots match this search.</div>';
 $("agents").querySelectorAll("[data-robot]").forEach(el=>el.addEventListener("click",()=>showRobot(el.dataset.robot)));
 $("feed").innerHTML=list(snapshot.events).slice(0,15).map(e=>'<div class="event"><b>'+esc(e.actor)+' → '+esc(e.target||"Workforce")+'</b>'+esc(e.message)+'<br><span>'+esc(new Date(e.created_at).toLocaleString("en-GB"))+'</span></div>').join("")||'<div class="empty">No workforce events have been recorded yet.</div>';
 if(selected&&robots.some(r=>r.id===selected))showRobot(selected);
}
function showRobot(id){
 const r=list(snapshot?.robots).find(x=>x.id===id);if(!r)return;selected=id;
 const t=list(snapshot.tasks).filter(x=>x.robot===id).slice(0,8),role=r.role||{};
 const block=(title,body)=>'<div class="detail-block"><h3>'+title+'</h3>'+body+'</div>';
 const bullets=a=>'<ul>'+list(a).map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul>';
 const history=t.length?t.map(x=>'<div class="event"><b>'+esc(x.title)+' · '+esc(x.status)+'</b>'+esc(x.details)+'<br>'+esc(new Date(x.updated_at).toLocaleString("en-GB"))+'</div>').join(""):'<p>No task history has been recorded for this bot yet.</p>';
 $("detail").className="detail open";
 $("detail").innerHTML='<div class="detail-head"><div><div class="eyebrow">'+esc(r.id)+' · BOT PROFILE</div><h2>'+(avatarFor(r.id)?'<img src="'+avatarFor(r.id)+'" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:12px;vertical-align:middle;margin-right:9px">':esc(r.emoji)+' ')+esc(r.name)+'</h2><p class="foot">'+esc(r.job)+'</p></div><button class="btn" id="closeDetail">Close</button></div><div class="detail-grid">'+
 block("Current recorded task",'<p><b>'+esc(r.currentTask||"No active task")+'</b><br>Status: '+esc(statusOf(r))+'</p>')+
 block("Purpose",'<p>'+esc(role.purpose||r.job)+'</p>')+
 block("Responsibilities",bullets(role.duties))+
 block("Inputs",bullets(role.inputs))+
 block("Outputs",bullets(role.outputs))+
 block("Allowed actions",bullets(role.green))+
 block("Owner approval required",bullets(role.amber))+
 block("Prohibited actions",bullets(role.red))+
 block("Escalation triggers",bullets(role.escalate))+
 block("Working cadence",'<p>'+esc(role.cadence||"Event-driven; no separate live schedule is currently recorded.")+'</p>')+
 block("Recent task history",history)+'</div>';
 $("closeDetail").addEventListener("click",()=>{$("detail").className="detail";selected=null});
 $("detail").scrollIntoView({behavior:"smooth",block:"start"});
}
async function load(){try{const r=await fetch("/api/admin/demo/state",{credentials:"same-origin",cache:"no-store"});if(!r.ok)throw new Error(r.status===401?"Your admin session has expired. Please sign in again.":"Workforce records could not be loaded ("+r.status+").");snapshot=await r.json();render()}catch(e){$("updated").textContent=e.message;$("agents").innerHTML='<div class="empty">'+esc(e.message)+'</div>'}}
async function toggleCompetitionCreation(){const button=$("toggleCompetitionCreation");button.disabled=true;try{const paused=snapshot?.state?.competitionCreationPaused===true;const response=await fetch("/api/admin/demo/control",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"competition_creation",value:!paused,requestId:"owner-competition-creation-"+(!paused?"paused":"resumed")+"-"+Date.now()})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not update competition creation.");snapshot=data;render()}catch(e){$("competitionCreationStatus").textContent=e.message}finally{button.disabled=false}}
$("toggleCompetitionCreation").addEventListener("click",toggleCompetitionCreation);
$("refresh").addEventListener("click",load);$("search").addEventListener("input",render);$("filter").addEventListener("change",render);
load(); // Refresh only on page open or when the owner taps Refresh; avoid repeated D1 reads.
})();
</script></body></html>`;
}

function dashboardPage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paws &amp; Prizes | Admin Dashboard</title>
<style>
:root{--gold:#D6B15C;--gold-dark:#245B50;--ink:#173F38;--muted:#66766F;
--line:#DCE7DD;--bg:#FBF7ED;--white:#fff}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Arial,sans-serif}
button,input,select,textarea{font:inherit}
button{cursor:pointer}
header{height:72px;background:#fff;border-bottom:1px solid var(--line);
display:flex;align-items:center;justify-content:space-between;padding:0 24px;
position:sticky;top:0;z-index:5}
.brand{font-weight:900;font-size:21px;letter-spacing:.3px}
.brand span{color:var(--gold-dark)}
.header-right{display:flex;gap:10px;align-items:center}
.layout{display:grid;grid-template-columns:230px minmax(0,1fr);min-height:calc(100vh - 72px)}
aside{padding:20px 12px;background:#fff;border-right:1px solid var(--line)}
.nav-label{padding:10px 12px;color:#929292;font-size:11px;font-weight:800;letter-spacing:1px}
.nav{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:12px;
border:0;border-radius:9px;background:transparent;color:#555;margin:2px 0;text-decoration:none}
main:has(section:target) section:not(:target){display:none!important}
main section:target{display:block!important}
.nav:hover,.nav.active{background:#fff5d1;color:#272727;font-weight:700}
main{padding:28px;min-width:0;max-width:1500px;width:100%;margin:auto}
h1{font-size:28px;line-height:1.2;margin:0 0 8px}
h2{font-size:19px;margin:0 0 14px}
h3{font-size:16px;margin:0 0 10px}
.sub{color:var(--muted);margin:0 0 24px}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:20px 0}
.card{background:#fff;border:1px solid var(--line);border-radius:13px;padding:18px;min-width:0}
.metric-label{font-size:13px;color:var(--muted)}
.metric{font-size:27px;font-weight:800;margin:8px 0 3px;overflow-wrap:anywhere}
.small{font-size:12px;color:var(--muted)}
.panel{background:#fff;border:1px solid var(--line);border-radius:13px;padding:20px;margin:18px 0}
.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.btn{border:1px solid #e4d7a7;background:#fff;padding:10px 14px;border-radius:8px;font-weight:700}
.btn.primary{background:var(--gold);border-color:var(--gold)}
.btn.danger{color:#a12727;border-color:#eccaca}
.btn:disabled{opacity:.55;cursor:not-allowed}
input,select,textarea{width:100%;padding:10px 11px;border:1px solid #ddd8ca;border-radius:7px;
background:#fff;color:#222;min-width:0}
textarea{min-height:90px;resize:vertical}
label{display:block;font-size:13px;font-weight:700;margin:0 0 6px}
.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.field.full{grid-column:1/-1}
.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:12px 10px;border-bottom:1px solid #f0ece2;vertical-align:top}
th{font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#777;background:#fffdf8}
td{overflow-wrap:anywhere}
.pill{display:inline-block;border-radius:99px;padding:4px 8px;background:#f4f0e5;font-size:11px;font-weight:800}
.pill.live,.pill.approved,.pill.paid{background:#e6f5e9;color:#216b35}
.pill.draft,.pill.new{background:#fff3c9;color:#765800}
.pill.closed,.pill.declined{background:#eee;color:#555}
.notice{padding:14px;border-radius:9px;background:#fff5d5;border:1px solid #efdfa7;margin:14px 0}
.notice p{margin:4px 0}
.empty{padding:24px;text-align:center;color:#777}
.progress{height:8px;background:#eee9dc;border-radius:99px;overflow:hidden;margin:8px 0}
.progress span{display:block;height:100%;background:var(--gold)}
.hidden{display:none!important}
.error{color:#a12727;white-space:pre-wrap}
.good{color:#216b35}
.section-title{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
footer{color:#888;font-size:12px;padding:22px 0}
.admin-welcome{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(190px,.75fr);gap:18px;align-items:center;overflow:hidden;position:relative;background:linear-gradient(115deg,#fff2c4 0%,#fff9e8 55%,#f5e8d4 100%);border:1px solid #ead99f;border-radius:20px;padding:22px 24px;margin:4px 0 24px;box-shadow:0 8px 24px rgba(119,91,16,.06)}
.welcome-copy{position:relative;z-index:1}.welcome-kicker{font-size:11px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;color:#96700d;margin-bottom:7px}.admin-welcome h1{font-size:25px;margin:0 0 7px}.admin-welcome p{margin:0;color:#685b37;max-width:520px}.welcome-photo{height:150px;width:100%;object-fit:cover;border-radius:15px;box-shadow:0 8px 20px rgba(55,37,8,.14)}
.pet-gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0 24px}.pet-tile{position:relative;min-height:118px;border-radius:15px;overflow:hidden;background:#f4e8c8}.pet-tile img{display:block;width:100%;height:118px;object-fit:cover;transition:transform .25s}.pet-tile span{position:absolute;left:9px;bottom:8px;padding:5px 9px;border-radius:20px;background:rgba(255,255,255,.92);font-size:11px;font-weight:800;color:#493b1c}
.card,.panel{box-shadow:0 3px 14px rgba(62,48,14,.035)}.card{border-radius:15px}.panel{border-radius:16px}.nav.active{box-shadow:inset 3px 0 #e4bd39}
.site-photo-preview-wrap{margin-top:9px;max-width:360px}.site-photo-preview{display:block;width:100%;max-height:190px;object-fit:cover;border:1px solid var(--line);border-radius:12px;background:#f8f3e7}.site-photo-preview[hidden]{display:none}
@media(max-width:560px){.admin-welcome{grid-template-columns:1fr 112px;gap:10px;padding:15px;margin-bottom:18px;border-radius:16px}.admin-welcome h1{font-size:19px}.admin-welcome p{font-size:12px;line-height:1.4}.welcome-photo{height:112px;border-radius:12px}.welcome-kicker{font-size:9px}.pet-gallery{gap:7px;margin:14px 0 18px}.pet-tile,.pet-tile img{height:94px;min-height:94px}.pet-tile span{left:5px;bottom:5px;padding:4px 6px;font-size:9px}}
@media(max-width:900px){.layout{grid-template-columns:1fr}aside{border-right:0;border-bottom:1px solid var(--line);
display:flex;gap:4px;overflow-x:auto;padding:8px;scrollbar-width:thin;overscroll-behavior-x:contain}
aside>div{display:flex;align-items:center;gap:5px;min-width:max-content}.nav-label{display:none}
.nav{white-space:nowrap;width:auto;min-height:44px;flex:0 0 auto}
main{padding:18px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){header{height:60px;padding:0 12px;gap:8px}.brand{font-size:15px;white-space:nowrap}
.header-right{gap:6px}.header-right .small{display:none}.header-right .btn{min-height:40px;padding:8px 10px;font-size:12px}
aside{position:sticky;top:60px;z-index:4;background:#fff;padding:7px 9px;box-shadow:0 3px 8px rgba(0,0,0,.05)}
aside>div{gap:5px}.nav{min-height:44px;padding:10px 12px;font-size:13px;border:1px solid #eee8d9;border-radius:9px}
.nav.active{border-color:var(--gold);background:#fff5d1}
main{padding:14px 12px}.grid{gap:9px}.card{padding:13px}.metric{font-size:22px}
.form-grid,.two{grid-template-columns:1fr}.field.full{grid-column:auto}
h1{font-size:23px}h2{font-size:18px}.panel{padding:14px;margin:13px 0}
.btn{min-height:42px;padding:10px 12px}.actions{gap:8px}.actions .btn{flex:1 1 auto}
input,select,textarea{min-height:44px;font-size:16px}textarea{min-height:110px}
.table-wrap{max-width:100%;-webkit-overflow-scrolling:touch}
table{min-width:640px}footer{padding-bottom:32px}}
/* Device-aware manual workspace: desktop sidebar, tablet rail, phone bottom dock. */
@media(min-width:901px){
 .layout{grid-template-columns:238px minmax(0,1fr)}
 aside{position:sticky;top:72px;height:calc(100vh - 72px);overflow-y:auto;align-self:start}
 main{max-width:1680px;padding:30px clamp(24px,3vw,48px)}
}
@media(max-width:700px){
 body{padding-bottom:calc(76px + env(safe-area-inset-bottom))}
 header{position:sticky;top:0;z-index:12}
 .header-right{gap:5px}
 .header-right .workspace-home,.header-right .workspace-robot{font-size:0;min-width:42px;padding:8px 10px;display:inline-flex;align-items:center;justify-content:center}
 .header-right .workspace-home:after{content:"⌂";font-size:19px}
 .header-right .workspace-robot:after{content:"🤖";font-size:17px}
 aside{position:fixed;left:0;right:0;bottom:0;top:auto;z-index:20;border:0;border-top:1px solid #e7dfcb;padding:7px 8px calc(7px + env(safe-area-inset-bottom));background:rgba(255,255,255,.97);backdrop-filter:blur(14px);box-shadow:0 -5px 20px rgba(45,35,12,.10);overflow:hidden}
 aside>div{display:flex;align-items:center;gap:6px;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}
 aside>div::-webkit-scrollbar{display:none}
 .nav{flex:0 0 auto;min-height:48px;padding:9px 12px;border:1px solid #eee8d9;border-radius:12px;font-size:12px}
 .nav.active{background:#fff5d1;border-color:#e4bd39}
 main{padding:14px 12px 22px}
 .admin-welcome{grid-template-columns:minmax(0,1fr) 88px}
 .welcome-photo{height:88px}
 .pet-gallery{grid-template-columns:repeat(3,minmax(0,1fr))}
 .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .metric{font-size:21px}
 .panel{padding:13px}
}
@media(max-width:390px){
 .brand{font-size:13px}
 .header-right .btn{min-height:38px;padding:7px 8px}
 .nav{padding:8px 10px;font-size:11px}
 .admin-welcome{grid-template-columns:minmax(0,1fr) 76px}
 .welcome-photo{height:76px}
}

/* Brand balance: keep the midnight HQ, but let Paws & Prizes sunshine yellow shine through. */
:root{--gold:#f6d45f;--gold-dark:#e4b92f}
.brand span{color:#f6d45f;text-shadow:0 0 14px #f6d45f55}
.welcome-kicker{color:#f6d45f}
.admin-welcome{background:linear-gradient(112deg,#26334a 0%,#142b45 58%,#3a321d 100%);border-color:#8b7438;box-shadow:0 0 28px #f6d45f12,inset 0 1px #fff2b522}
.nav:hover,.nav.active{background:linear-gradient(90deg,#3a321d 0%,#172e47 76%);border-color:#a88a35;box-shadow:inset 3px 0 #f6d45f,0 0 14px #f6d45f12}
.btn.primary{background:linear-gradient(135deg,#ffe98b 0%,#f6d45f 55%,#e9b93e 100%);border-color:#ffe98b;color:#1d2632;box-shadow:0 3px 14px #f6d45f24}
.btn:hover{border-color:#f6d45f;box-shadow:0 0 15px #f6d45f22}
th{background:#2b2a21;color:#f6d45f;border-bottom-color:#75612b}
.pill.draft,.pill.new{background:#3b321b;color:#ffe98b;border:1px solid #8b7438}
.notice{background:linear-gradient(110deg,#3a321d,#202b35);border-color:#a88a35;color:#ffe98b}
.progress span{background:linear-gradient(90deg,#f6d45f,#ffe98b,#64d9ff)}
@media(max-width:700px){.nav.active{background:linear-gradient(90deg,#3a321d,#172e47);border-color:#a88a35;box-shadow:inset 0 2px #f6d45f}}
/* Shared Paws & Prizes HQ visual language — aligned with Robot HQ. */
:root{color-scheme:dark;--gold:#f4c86a;--gold-dark:#d5ad58;--ink:#FFF9EC;--muted:#91a9c3;--line:#1c4267;--bg:#12342F;--white:#0b1b31}
body{background:radial-gradient(ellipse at 50% -15%,#123c67 0,#173F38 48%,#040b15 100%);color:var(--ink);font-family:Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif}
header{background:rgba(4,13,25,.96);border-bottom:1px solid #183b60;color:var(--ink);box-shadow:0 8px 25px #0003}
.brand span{color:var(--gold)}
header .small,.small,.metric-label,.sub,footer{color:var(--muted)}
.layout{background:transparent}
aside{background:rgba(4,13,25,.94);border-right:1px solid #183b60}
.nav-label{color:#6f89a6}
.nav{color:#a9bed3}
.nav:hover,.nav.active{background:linear-gradient(90deg,#12385c,#10253d);color:#fff;border:1px solid #1e5a88;box-shadow:inset 3px 0 #64d9ff}
main{color:var(--ink)}
h1,h2,h3{color:#FFF9EC}
.card,.panel{background:linear-gradient(145deg,#0d2038,#091729);border:1px solid #1c4267;color:#FFF9EC;box-shadow:0 8px 24px #0003}
.admin-welcome{background:linear-gradient(115deg,#102d4b,#0a1a30 62%,#102943);border:1px solid #23618f;box-shadow:0 0 32px #0b9ff022,inset 0 1px #a4dfff18}
.admin-welcome h1{color:#fff}.admin-welcome p{color:#a9c2da}.welcome-kicker{color:#64d9ff}
.welcome-photo{border:1px solid #2a6288}
.pet-tile{background:#0d2038;border:1px solid #1c4267}
.pet-tile span{background:rgba(5,16,31,.88);color:#FFF9EC}
.btn{background:#0c2844;color:#eaf7ff;border:1px solid #23608b;border-radius:10px}
.btn:hover{border-color:#64d9ff;box-shadow:0 0 15px #20a9ff22}
.btn.primary{background:linear-gradient(135deg,#f7d98e,#b98534);border-color:#f4c86a;color:#1c2230}
.btn.danger{color:#ffb6b6;border-color:#854c57;background:#321c2a}
input,select,textarea{background:#081b30;color:#FFF9EC;border:1px solid #294966;border-radius:9px}
input::placeholder,textarea::placeholder{color:#7892ad}
input:focus,select:focus,textarea:focus{outline:2px solid #20a9ff55;border-color:#64d9ff}
label{color:#d8e9f8}
th,td{border-bottom:1px solid #19344e;color:#c8d9e8}
th{background:#10243d;color:#91a9c3}
.pill{background:#18324d;color:#c7d9e9}
.pill.live,.pill.approved,.pill.paid{background:#09271f;color:#8df0c5}
.pill.draft,.pill.new{background:#2b2418;color:#ffe2a4}
.pill.closed,.pill.declined{background:#252d38;color:#c5ced8}
.notice{background:#2b2418;border:1px solid #8c692d;color:#ffe2a4}
.empty{color:#91a9c3}
.progress{background:#1a3550}.progress span{background:linear-gradient(90deg,#f4c86a,#64d9ff)}
.error{color:#ff9d9d}.good{color:#8df0c5}
.site-photo-preview{border-color:#294966;background:#081b30}
@media(max-width:900px){aside{background:rgba(4,13,25,.96);border-bottom:1px solid #183b60}}
@media(max-width:700px){aside{background:rgba(4,13,25,.96);border-top:1px solid #183b60;box-shadow:0 -5px 20px #0006}.nav{background:#0b1b31;border-color:#1c4267;color:#a9bed3}.nav.active{background:linear-gradient(90deg,#12385c,#10253d);border-color:#1e5a88;color:#fff}}

/* Owner-first manual workspace: keep the business at a glance and controls thumb-friendly. */
.wrap{max-width:1680px}
.admin-welcome{padding:13px 16px;margin:0 0 12px;min-height:105px}
.admin-welcome h1{font-size:22px}
.admin-welcome p{font-size:12px}
.welcome-photo{height:94px}
.pet-gallery{display:none}
#view-overview>h1{font-size:22px;margin:5px 0}
#view-overview>.sub{margin-bottom:10px;font-size:12px}
#view-overview .grid{gap:8px;margin:10px 0}
#view-overview .card{padding:11px;border-radius:12px}
#view-overview .metric{font-size:22px}
#view-overview .panel{padding:12px;margin:10px 0}
#view-overview .notice{padding:9px 11px;font-size:11px}
.nav{font-size:12px}
@media(max-width:700px){
 header{height:54px}
 .brand{font-size:13px}
 .layout{min-height:calc(100vh - 54px)}
 main{padding:8px 9px 18px}
 .admin-welcome{grid-template-columns:minmax(0,1fr) 68px;padding:9px 10px;gap:8px;min-height:76px;margin-bottom:8px}
 .admin-welcome h1{font-size:16px;margin:0 0 3px}
 .admin-welcome p{font-size:10px;line-height:1.25}
 .welcome-kicker{font-size:7px;letter-spacing:.8px;margin-bottom:3px}
 .welcome-photo{height:66px}
 #view-overview>h1{font-size:17px;margin:2px 0}
 #view-overview>.sub{font-size:10px;margin-bottom:5px}
 #view-overview .grid{gap:5px;margin:6px 0}
 #view-overview .card{padding:8px}
 #view-overview .metric{font-size:17px;margin:3px 0}
 #view-overview .metric-label{font-size:9px;line-height:1.2}
 #view-overview .small{font-size:9px;line-height:1.2}
 #view-overview .panel{padding:9px;margin:7px 0}
 #view-overview .notice{padding:7px 9px;margin:7px 0;font-size:10px}
 aside{padding:5px 6px calc(5px + env(safe-area-inset-bottom))}
 aside>div{gap:4px}
 .nav{min-height:42px;padding:7px 9px;font-size:10px;border-radius:9px}
 .header-right .workspace-home,.header-right .workspace-robot{min-width:35px;min-height:35px}
 .header-right .btn{min-height:35px;padding:6px 7px;font-size:10px}
}
</style>
</head>
<body>
<header>
 <div class="brand"><span>🐾</span> PAWS &amp; PRIZES</div>
 <div class="header-right"><span class="small">Owner dashboard</span>
 <a class="btn workspace-home" href="/admin">⌂ Admin HQ</a><a class="btn workspace-robot" href="/admin/workforce">🤖 Robot HQ</a><button class="btn" id="refresh">Refresh</button><button class="btn" id="logout">Sign out</button></div>
</header>
<div class="layout">
<aside>
 <div>
 <div class="nav-label">BUSINESS</div>
 <a class="nav active" href="#view-overview" data-view="overview">▦ &nbsp; Overview</a>
 <a class="nav" href="#view-approvals" data-view="approvals">✓ &nbsp; Owner approvals &amp; tasks</a>
 <a class="nav" href="#view-business-plan" data-view="business-plan">📋 &nbsp; Business plan &amp; launch HQ</a>
 <a class="nav" href="#view-pawsome-pal" data-view="pawsome-pal">🐾 &nbsp; My Pawsome Pal</a>
 <a class="nav" href="#view-competitions" data-view="competitions">🏆 &nbsp; Competitions</a>
 <a class="nav" href="/admin/creative-studio">🎨 &nbsp; Creative Studio</a>
 <a class="nav" href="#view-growth-planner" data-view="growth-planner">📈 &nbsp; Competition Growth Planner</a>
 <a class="nav" href="#view-social-growth" data-view="social-growth">📱 &nbsp; Social media growth</a>
 <a class="nav" href="#view-integrations" data-view="integrations">🔌 &nbsp; Connections &amp; automation</a>
 <a class="nav" href="#view-business-intelligence" data-view="business-intelligence">📊 &nbsp; Business Intelligence Centre</a>
 <a class="nav" href="#view-orders" data-view="orders">👥 &nbsp; Customers &amp; orders</a>
 <a class="nav" href="#view-payouts" data-view="payouts">💷 &nbsp; Customer payouts</a>
 <a class="nav" href="#view-people" data-view="people">🧑‍💼 &nbsp; People &amp; payroll</a>
 <a class="nav" href="#view-finances" data-view="finances">£ &nbsp; Finances</a>
 <a class="nav" href="#view-tickets" data-view="tickets">🎟 &nbsp; Tickets &amp; winners</a>
 <a class="nav" href="#view-pawfund" data-view="pawfund">🐾 &nbsp; Paw Fund</a>
 <a class="nav" href="#view-website" data-view="website">🖥 &nbsp; Website editor</a>
 <div class="nav-label">MANAGEMENT</div>
 <a class="nav" href="#view-health" data-view="health">✓ &nbsp; Business health check</a>
 <a class="nav" href="#view-activity" data-view="activity">🕘 &nbsp; Activity log</a>
 <a class="nav" href="#view-reports" data-view="reports">▤ &nbsp; Reports</a>
 <a class="nav" href="#view-settings" data-view="settings">⚙ &nbsp; Settings</a>
 </div>
</aside>
<main>
<div class="admin-welcome"><div class="welcome-copy"><div class="welcome-kicker">A little more wag, a little less admin</div><h1>Welcome to Paws &amp; Prizes</h1><p>Your friendly control centre for competitions, customers and our mission to help pets.</p></div><img class="welcome-photo" src="/assets/brand/IMG_4766.jpeg" alt="Golden retriever from the approved Paws &amp; Prizes design" loading="eager"></div>
<section id="view-overview">
 <div class="pet-gallery" aria-label="Paws and Prizes pets"><div class="pet-tile"><img src="/assets/brand/IMG_4766.jpeg" alt="Golden retriever" loading="lazy"><span>For the dogs</span></div><div class="pet-tile"><img src="/assets/brand/IMG_4760.jpeg" alt="Tabby cat" loading="lazy"><span>For the cats</span></div><div class="pet-tile"><img src="/assets/brand/IMG_4762.jpeg" alt="Border Collie" loading="lazy"><span>For every paw</span></div><div class="pet-tile"><img src="/assets/brand/IMG_4763.jpeg" alt="Rabbit" loading="lazy"><span>Small paws</span></div><div class="pet-tile"><img src="/assets/brand/IMG_4765.jpeg" alt="Hamster" loading="lazy"><span>Tiny companions</span></div><div class="pet-tile"><img src="/assets/brand/IMG_4759.jpeg" alt="Gecko" loading="lazy"><span>Every kind of pet</span></div></div>
 <h1>Business overview</h1><p class="sub">Your Paws &amp; Prizes control center.</p>
 <div id="loadMessage" class="notice">Loading your business records…</div>
 <div class="grid">
  <div class="card"><div class="metric-label">Estimated ticket turnover</div><div class="metric" id="mTurnover">£0.00</div><div class="small">Ticket price × recorded tickets sold</div></div>
  <div class="card"><div class="metric-label">Recorded income</div><div class="metric" id="mIncome">£0.00</div><div class="small">Finance ledger entries</div></div>
  <div class="card"><div class="metric-label">Recorded expenses</div><div class="metric" id="mExpenses">£0.00</div><div class="small">Includes costs entered by you</div></div>
  <div class="card"><div class="metric-label">Ledger profit estimate</div><div class="metric" id="mProfit">£0.00</div><div class="small">Recorded income minus expenses</div></div>
  <div class="card"><div class="metric-label">Tickets recorded sold</div><div class="metric" id="mTickets">0</div><div class="small">Across all competitions</div></div>
  <div class="card"><div class="metric-label">Competitions live</div><div class="metric" id="mLive">0</div><div class="small">Status marked live</div></div>
  <div class="card"><div class="metric-label">Prize value recorded</div><div class="metric" id="mPrize">£0.00</div><div class="small">Prize values entered</div></div>
  <div class="card"><div class="metric-label">Potential Paw Fund allocation</div><div class="metric" id="mFund">£0.00</div><div class="small">Estimate only; not a transfer</div></div>
 </div>
 <div class="panel"><h2>Your simple daily owner check</h2><p class="small">Start here when you open Admin. You do not need to do every job yourself — check the robots' work and handle the decisions only you can make.</p><div class="grid">
  <div class="card"><div class="metric-label">1 · Check what needs you</div><h3>Owner approvals &amp; tasks</h3><p class="small">Review competition drafts, Paw Fund requests, high-value payouts and customer privacy requests.</p><button class="btn" data-goto="approvals">Open approvals →</button></div>
  <div class="card"><div class="metric-label">2 · Check the workforce</div><h3>Robot HQ</h3><p class="small">See which robots are working, what they completed and anything they have flagged.</p><a class="btn" href="/admin/workforce">Open Robot HQ →</a></div>
  <div class="card"><div class="metric-label">3 · Check competitions</div><h3>Sales and prize status</h3><p class="small">Check live competition progress, closing dates, ticket records and draw readiness.</p><button class="btn" data-goto="competitions">Open competitions →</button></div>
  <div class="card"><div class="metric-label">4 · Check the money</div><h3>Finance and Paw Fund</h3><p class="small">Compare recorded income and costs with provider and bank statements. Check the Paw Fund allocation before recording a transfer.</p><button class="btn" data-goto="finances">Open finances →</button></div>
  <div class="card"><div class="metric-label">5 · Check the mission</div><h3>Mission Paw Fund</h3><p class="small">Read applications and decide manually whether support can be offered from available funds.</p><button class="btn" data-goto="pawfund">Open Paw Fund →</button></div>
  <div class="card"><div class="metric-label">6 · Promote</div><h3>Social media</h3><p class="small">Review campaign drafts. Automatic publishing stays off until Facebook and Instagram are securely connected.</p><button class="btn" data-goto="social-growth">Open promotion →</button></div>
 </div></div>
 <div class="panel"><div class="panel-head"><h2>Competition performance</h2><button class="btn" data-goto="competitions">Manage competitions</button></div>
 <div id="overviewComps" class="table-wrap"></div></div>
 <div class="panel"><h2>Important reminders</h2>
 <div class="notice"><p><strong>Payment records</strong></p><p>Ticket turnover is an estimate based on the tickets recorded in your competition records. It is not proof of received payments.</p></div>
 <div class="notice"><p><strong>Profit and Paw Fund</strong></p><p>Profit depends on complete income and cost records. The 5% figure is a planning estimate and does not move money automatically.</p></div>
 </div>
</section>

<section id="view-competitions" class="hidden">
 <div class="section-title"><div><h1>Competition manager</h1><p class="sub">Create and manage the competitions stored in your database.</p></div>
 <button class="btn primary" type="button" id="newComp">+ New competition</button></div>
 <div id="compFormPanel" class="panel hidden">
 <h2 id="compFormTitle">Create competition</h2>
 <form id="compForm">
 <input type="hidden" id="compId">
 <div class="form-grid">
  <div class="field"><label for="cTitle">Competition title *</label><input id="cTitle" required maxlength="200"></div>
  <div class="field"><label for="cTheme">Theme</label><input id="cTheme" placeholder="Pets, cars, tech…"></div>
  <div class="field full"><label for="cDescription">Description</label><textarea id="cDescription"></textarea></div>
  <div class="field"><label for="cPrize">Prize name</label><input id="cPrize"></div>
  <div class="field"><label for="cPrizeValue">Total cash prize budget (£)</label><input id="cPrizeValue" type="number" min="0" step=".01" value="0" readonly><p class="small">Calculated automatically from the cash prize tiers below.</p></div>
  <div class="field full"><label for="cCashTiers">Cash prize tiers</label><textarea id="cCashTiers" rows="5" placeholder="3 x £750&#10;3 x £500&#10;5 x £250&#10;25 x £100"></textarea><p class="small">One tier per line: number of winners x cash amount. Cash prizes only. Change any line and the total updates automatically.</p><p class="small" id="cashTierSummary">No cash prize tiers added yet.</p></div>
  <div class="field"><label for="cExtraPrizeCost">Additional cash prizes (£)</label><input id="cExtraPrizeCost" type="number" min="0" step=".01" value="0"><p class="small">Use this only for any extra cash awards not listed in the tiers above.</p></div>
  <div class="field"><label for="cQuantity">Ticket quantity</label><input id="cQuantity" type="number" min="0" step="1" value="1000"></div>
  <div class="field"><label for="cPrice">Ticket price (£)</label><input id="cPrice" type="number" min="0" step=".01" value="1.99"></div>
  <input id="cMarketing" type="hidden" value="0"><div class="field full"><p class="small">Paid advertising is included from your saved business defaults. Change it in Owner Settings only if you choose to pay for adverts; organic robot-led promotion remains £0.</p></div>
  <div class="field"><label for="cOperating">Other operating costs (£)</label><input id="cOperating" type="number" min="0" step=".01" value="0"><p class="small">Include real hosting, software, API and subscription costs.</p></div>
  <div class="field"><label for="cFeeRate">Payment fee (%)</label><input id="cFeeRate" type="number" min="0" max="100" step=".01" value="1.5"></div>
  <div class="field"><label for="cOrderFee">Fee per order (£)</label><input id="cOrderFee" type="number" min="0" step=".01" value=".20"></div>
  <div class="field"><label for="cAverageOrder">Average tickets per order</label><input id="cAverageOrder" type="number" min="1" step="0.25" value="3.25"></div>
  <div class="field"><label for="cPawRate">Paw Fund contribution (%)</label><input id="cPawRate" type="number" min="0" max="100" step=".1" value="5"></div>
  <div class="field"><label for="cTargetSales">Planning sales target (%)</label><input id="cTargetSales" type="number" min="1" max="100" step="1" value="50"><p class="small">Choose the sales level used to test whether this competition is affordable.</p></div>
  <div class="field"><label for="cTargetSurplus">Desired net surplus (%)</label><input id="cTargetSurplus" type="number" min="0" max="90" step=".5" value="15"><p class="small">Your target after prizes, fees, operating costs and Paw Fund.</p></div>
  <div class="field"><label for="cPrizeBudget">Prize budget override (£)</label><input id="cPrizeBudget" type="number" min="0" step="1" value="0"><p class="small">Leave at £0 to calculate the affordable prize budget automatically.</p></div>
  <div class="field full"><button class="btn" type="button" id="generateCashPrizes">Suggest attractive cash prizes</button><span class="small">Automatically builds a headline cash prize and supporting prizes. Change the figures to refresh the suggestion; edit a prize tier to take manual control.</span></div>
  <div class="field full"><div class="notice" id="competitionPricingAdvice"><strong>Live financial forecast</strong><p>As you change ticket numbers, ticket price, cash prize tiers or costs, this forecast recalculates automatically. Nothing is saved or published until you choose to save and approve the competition.</p></div></div>
  <div class="field"><label for="cStart">Start date</label><input id="cStart" type="datetime-local"></div>
  <div class="field"><label for="cClosing">Closing date</label><input id="cClosing" type="datetime-local"></div>
  <div class="field"><label for="cDrawDate">Planned draw date &amp; time</label><input id="cDrawDate" type="datetime-local"></div>
  <div class="field"><label for="cMinimumAge">Minimum age</label><input id="cMinimumAge" type="number" min="18" step="1" value="18"></div>
  <div class="field"><label for="cTerritories">Eligible territories</label><input id="cTerritories" maxlength="300" placeholder="Specify eligible countries / regions"></div>
  <div class="field"><label for="cFreeMethod">Free-entry method</label><input id="cFreeMethod" maxlength="120" placeholder="Approved free-entry route"></div>
  <div class="field full"><label for="cFreeInstructions">Free-entry instructions</label><textarea id="cFreeInstructions" maxlength="2000" placeholder="Enter the actual approved steps, address and deadline. Do not use a placeholder."></textarea></div>
  <div class="field"><label for="cEntryLimit">Maximum entries per person</label><input id="cEntryLimit" type="number" min="1" step="1" value="10"></div>
  <div class="field full"><label for="cDrawMethod">Draw method</label><textarea id="cDrawMethod" maxlength="1000" placeholder="Describe the actual approved, auditable draw process. Do not claim technical features that are not built and tested."></textarea></div>
  <div class="field"><label for="cStatus">Status</label><select id="cStatus"><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="live">Live</option><option value="closed">Closed</option></select></div>
  <div class="field"><label>Tickets sold</label><input value="Calculated from the ticket register" disabled></div>
  <div class="field full"><label for="cImage">Main competition image URL or created artwork</label><input id="cImage" type="text" maxlength="850000" placeholder="Paste an https:// image URL or create artwork below"></div>
  <div class="field full"><label for="cPhotoFile">Use your own photo (optional)</label><input id="cPhotoFile" type="file" accept="image/jpeg,image/png,image/webp"><p class="small">Choose a prize or product photo. It will be cropped into branded competition artwork in your browser.</p></div>
  <div class="field full"><button class="btn" type="button" id="createArtwork">Create competition artwork</button> <span id="artworkMessage" class="small" role="status"></span></div>
  <div class="field full"><label for="cPrizeIcons">Special prize icons — one per line</label><textarea id="cPrizeIcons" rows="4" placeholder="1 | 🐾 | Grand prize&#10;2 | 🦴 | Runner-up&#10;3 | 🐾 | Bonus prize"></textarea><p class="small">Format: prize rank | emoji | prize label. Add up to 10 markers. Example: 🐾 for the top prize and 🦴 for the next prize.</p></div>
  <div class="field full"><label for="cGallery">Gallery image URLs (comma separated)</label><textarea id="cGallery"></textarea></div>
  <div class="field full"><label for="cRules">Competition rules</label><textarea id="cRules"></textarea></div>
  <div class="field full"><div class="notice"><strong>Legal pack and publication checks</strong><p>Prepare a completeness report using the operator details and approval evidence in Owner Settings. This is not a legal certificate.</p><button class="btn" type="button" id="checkCompetitionCompliance">Check legal pack readiness</button><div id="competitionComplianceResult" class="small" role="status"></div></div></div>
 </div>
 <div class="notice">New competitions start as <strong>Draft</strong>. Preview them first. Artwork is created locally from your chosen photo and competition details; it is not AI-generated. Prize icons label special prize ranks only — they do not allocate or randomise ticket numbers or run a draw.</div>
 <div class="actions"><button class="btn" type="button" id="previewComp">Preview competition</button><button class="btn primary" type="submit">Save competition</button><button class="btn" type="button" id="cancelComp">Cancel</button></div>
 <div id="compPreview" class="panel hidden"><h2>Customer-facing preview</h2><div id="compPreviewContent"></div></div>
 <p id="compMessage" role="status"></p>
 </form></div>
 <div class="panel" id="demoApprovalPanel"><div class="panel-head"><div><h2>Robot-created competitions · approval queue</h2><span class="small">DEMO ONLY · Fictional proposals, separate from real competitions and finance.</span></div><button class="btn" type="button" id="refreshDemoApprovals">Refresh</button></div><div id="demoApprovalQueue"><div class="empty">Loading demo approval queue…</div></div></div>
 <div class="panel"><div class="panel-head"><h2>All competitions</h2><span class="small" id="compCount">0 competitions</span></div><div id="allComps" class="table-wrap"></div></div>
</section>

<section id="view-growth-planner" class="hidden">
 <h1>Competition Growth Planner</h1>
 <p class="sub">Your mostly automatic competition builder. It learns from recorded results, prepares the next draft and checks prize funding before you consider publishing.</p>
 <div class="notice"><strong>Private planning tool — safe mode.</strong> Generated competitions are always saved as drafts. This planner never publishes, takes payments, allocates entries or runs draws. Recorded finance figures must be reconciled against real bank and payment-provider records.</div>
 <div class="grid">
  <div class="card"><div class="metric-label">Recommended growth stage</div><div class="metric" id="gpStage">Stage 1</div><div class="small" id="gpStageReason">Starting out — no completed competition history recorded yet.</div></div>
  <div class="card"><div class="metric-label">Recorded ticket-sales income</div><div class="metric" id="gpSales">£0.00</div><div class="small">Manual finance ledger entries categorised as Ticket sales</div></div>
  <div class="card"><div class="metric-label">Prize reserve recorded</div><div class="metric" id="gpPrizePot">£0.00</div><div class="small">Money movements recorded in the Prize reserve pot</div></div>
  <div class="card"><div class="metric-label">Available after commitments</div><div class="metric" id="gpAvailable">£0.00</div><div class="small">Recorded reserve less outstanding non-demo prize commitments</div></div>
 </div>
 <div class="panel">
  <div class="panel-head"><div><h2>Your next recommended competition</h2><p class="small">The suggested size increases only as recorded results and completed draws build up.</p></div><span class="pill draft" id="gpStagePill">STARTER STAGE</span></div>
  <div class="grid">
   <div class="card"><div class="metric-label">Ticket price</div><div class="metric" id="gpPrice">49p</div></div>
   <div class="card"><div class="metric-label">Ticket allocation</div><div class="metric" id="gpQuantity">1,000</div></div>
   <div class="card"><div class="metric-label">Suggested total prize fund</div><div class="metric" id="gpPrize">£200.00</div></div>
   <div class="card"><div class="metric-label">Maximum gross ticket sales</div><div class="metric" id="gpGross">£490.00</div></div>
   <div class="card"><div class="metric-label">Estimated amount after prize</div><div class="metric" id="gpAfterPrize">£290.00</div><div class="small">Before fees, tax/VAT, marketing and other costs</div></div>
  </div>
  <div id="gpFundingMessage" class="notice">This is a demonstration draft recommendation, not permission to run a real competition.</div>
  <div class="actions"><button class="btn primary" id="buildGrowthDraft" type="button">✨ Build my next competition draft</button><button class="btn" id="refreshGrowthPlanner" type="button">Refresh calculations</button></div>
  <p id="gpBuildMessage" role="status"></p>
 </div>
 <div class="panel"><h2>How the planner grows</h2>
  <div class="table-wrap"><table><thead><tr><th>Stage</th><th>Ticket price</th><th>Tickets</th><th>Prize fund</th><th>Maximum gross sales</th><th>Progression guide</th></tr></thead><tbody>
   <tr><td>1 · Starter</td><td>49p</td><td>1,000</td><td>£200</td><td>£490</td><td>Starting point</td></tr>
   <tr><td>2 · Building</td><td>49p</td><td>2,500</td><td>£500</td><td>£1,225</td><td>At least 1 recorded completed draw and £500 ticket-sales income</td></tr>
   <tr><td>3 · Growing</td><td>99p</td><td>5,000</td><td>£1,500</td><td>£4,950</td><td>At least 3 completed draws and £2,500 ticket-sales income</td></tr>
   <tr><td>4 · Established</td><td>99p</td><td>10,000</td><td>£3,000</td><td>£9,900</td><td>At least 5 completed draws and £7,500 ticket-sales income</td></tr>
   <tr><td>5 · Headline</td><td>£1.99</td><td>25,000</td><td>£5,000</td><td>£49,750</td><td>At least 10 completed draws and £20,000 ticket-sales income</td></tr>
   <tr><td>6 · Flagship</td><td>£1.99</td><td>50,000</td><td>£13,000</td><td>£99,500</td><td>At least 20 completed draws and £50,000 ticket-sales income</td></tr>
  </tbody></table></div>
  <p class="small">These are cautious example planning stages, not sales forecasts or guarantees. Ticket-sales income is manually recorded at present and is not automatically verified. A higher stage is only a recommendation; it does not prove demand or affordability.</p>
 </div>
 <div class="panel"><h2>How prize protection works</h2>
  <ul><li>Before a real competition can be approved, its full advertised prize fund must already be secured.</li><li>The planner compares the recorded Prize reserve with outstanding prize commitments.</li><li>If funding is insufficient, it will clearly flag the shortfall and keep the generated competition as a draft.</li><li>It never delays a draw, changes odds, withholds a winner or reduces an advertised prize because sales are low.</li></ul>
  <p class="small">This is an internal planning check, not a bank balance, legal approval, tax calculation or substitute for professional review.</p>
 </div>
</section>

<section id="view-social-growth" class="hidden">
 <h1>Social media growth</h1>
 <p class="sub">Keep your channels together and record follower baselines while we prepare secure platform connections.</p>
 <div class="notice"><strong>Connection status: not connected yet.</strong> Follower figures entered here are manual records, not live platform data. Automatic updates and post engagement will need approved connections to each platform. Never enter your social-media passwords here.</div>
 <form id="socialMetricsForm" class="panel">
  <div class="panel-head"><div><h2>Your social channels</h2><p class="small">Add your profile link and current follower/subscriber count. Save again when the numbers change.</p></div></div>
  <div class="grid">
   <div class="card"><h3>Facebook</h3><label>Page link</label><input id="smFacebookUrl" type="url" placeholder="https://facebook.com/yourpage"><label>Followers</label><input id="smFacebookFollowers" type="number" min="0" step="1" placeholder="0"></div>
   <div class="card"><h3>Instagram</h3><label>Profile link</label><input id="smInstagramUrl" type="url" placeholder="https://instagram.com/youraccount"><label>Followers</label><input id="smInstagramFollowers" type="number" min="0" step="1" placeholder="0"></div>
   <div class="card"><h3>TikTok</h3><label>Profile link</label><input id="smTiktokUrl" type="url" placeholder="https://tiktok.com/@youraccount"><label>Followers</label><input id="smTiktokFollowers" type="number" min="0" step="1" placeholder="0"></div>
   <div class="card"><h3>YouTube</h3><label>Channel link</label><input id="smYoutubeUrl" type="url" placeholder="https://youtube.com/@yourchannel"><label>Subscribers</label><input id="smYoutubeFollowers" type="number" min="0" step="1" placeholder="0"></div>
  </div>
  <button class="btn primary" id="saveSocialMetrics" type="submit">Save social figures</button><p id="socialMetricsMessage" role="status"></p>
 </form>
 <div class="panel"><h2>Promotion post queue</h2><p class="small">Prepare Facebook and Instagram captions from a competition record. You can edit them, add a planned time and approve the wording. Approved posts stay on hold until a secure Meta connection and publishing service are configured.</p>
  <form id="socialDraftForm" class="form-grid"><div class="field"><label for="spCompetition">Competition</label><select id="spCompetition" required></select></div><div class="field"><label>Platforms</label><p class="small">A Facebook and Instagram draft will be prepared.</p></div><div class="field full"><button class="btn primary" type="submit" id="generateSocialDrafts">Prepare promotion drafts</button><span id="socialDraftMessage" role="status"></span></div></form>
  <div id="socialPostQueue" class="table-wrap"></div>
 </div>
 <div class="panel"><h2>What we'll add next</h2><ul><li>Follower growth over time, with dated snapshots.</li><li>Reach, views, likes, comments and engagement per platform.</li><li>Which posts send visitors to Paws &amp; Prizes.</li><li>Website registrations and sales attributed to each channel.</li><li>Automatic refresh after each platform connection is approved.</li></ul><p class="small">The platforms have different permissions and reporting rules. We will use official integrations where available; no guessed or fabricated figures.</p></div>
</section>
<section id="view-business-intelligence" class="hidden">
 <h1>Business Intelligence Centre</h1>
 <p class="sub">A live picture of website activity and customer growth, using recorded figures rather than guesses.</p>
 <div class="notice"><strong>Early-stage tracking:</strong> website page views begin recording after this update is deployed. They are not unique visitors and may include automated traffic. Registration figures currently show private test accounts only. Paid sales and profit forecasts will remain unavailable until verified checkout and sales data exist.</div>
 <div class="panel">
  <div class="panel-head"><h2>Competition idea studio</h2><span class="small">Ideas to review — not market-proven predictions</span></div>
  <p>Explore a mix of smaller regular draws, pet prizes, seasonal ideas and bigger headline competitions. Each idea is a starting point: confirm supplier prices, legal terms and prize funding before anything goes live.</p>
  <div class="grid">
   <div class="card"><div class="metric-label">Regular cash draw</div><h3>Little win, often</h3><p>Example: £250 cash prize · 1,000 tickets · 99p each.</p><p><strong>Maximum gross: £990</strong><p><strong>After prize: £740</strong></p></p><p class="small">Simple to understand and potentially repeatable. Check demand before choosing a prize value.</p><button class="btn" type="button" data-goto="competitions">Create a draft</button></div>
   <div class="card"><div class="metric-label">Cash prize draw</div><h3>Find the 🦴</h3><p>Example: one hidden-bone reveal linked to a clearly advertised cash prize. Set the number of tickets and cash award before approval.</p><p class="small">A simple themed reveal; the prize remains money, not a product bundle.</p><button class="btn" type="button" data-goto="competitions">Create a draft</button></div>
   <div class="card"><div class="metric-label">Headline cash draw</div><h3>Find Lucky the Dog</h3><p>Example: 25,000 tickets at £2.99, with multiple cash-prize tiers set by the owner.</p><p><strong>Maximum possible ticket sales: £74,750</strong></p><p class="small">This is the sell-out ceiling, not a sales forecast or profit figure. Test lower sales levels before approval.</p><button class="btn" type="button" data-goto="competitions">Create a draft</button></div>
   <div class="card"><div class="metric-label">Multiple cash winners</div><h3>More chances to win</h3><p>Example: a mixture of £500, £250, £100 and smaller cash awards.</p><p class="small">The prize-tier editor totals every award and winner position automatically.</p><button class="btn" type="button" data-goto="competitions">Create a draft</button></div>
   <div class="card"><div class="metric-label">Cash prize format</div><h3>Lucky Paw Cash Club</h3><p>Example: a smaller headline cash award plus several runner-up cash prizes.</p><p class="small">Choose the prize amounts and number of winners yourself; no physical goods are suggested.</p><button class="btn" type="button" data-goto="competitions">Create a draft</button></div>
   <div class="card"><div class="metric-label">Cash prize format</div><h3>Golden Bone Cash Draw</h3><p>Example: a themed hidden-bone reveal with a cash prize and clearly listed cash runner-up awards.</p><p class="small">Keep the reveal fun while making every cash prize and entry condition clear.</p><button class="btn" type="button" data-goto="competitions">Create a draft</button></div>
  </div>
  <div class="notice"><strong>Important:</strong> maximum gross is only ticket price multiplied by ticket quantity if every ticket sells. It is not profit or a sales forecast. These example figures are illustrative, not based on your current traffic or customer demand. The assistant must use actual results as they accumulate and label low-confidence ideas clearly.</div>
 </div>
 <div class="grid">
  <div class="card"><div class="small">All recorded page views</div><div class="stat" id="biViewsAll">—</div></div>
  <div class="card"><div class="small">Page views · last 7 days</div><div class="stat" id="biViews7">—</div></div>
  <div class="card"><div class="small">Page views · last 30 days</div><div class="stat" id="biViews30">—</div></div>
  <div class="card"><div class="small">Private test accounts</div><div class="stat" id="biTestAccounts">—</div></div>
 </div>
 <div class="panel"><div class="panel-head"><h2>Website traffic · last 30 days</h2><button class="btn" type="button" id="refreshBusinessIntel">Refresh figures</button></div><p class="small">Daily recorded page views. The graph will become more useful as real visitors arrive.</p><div id="biTrafficGraph" class="empty">Loading graph…</div></div>
 <div class="panel"><h2>Daily recorded profit &amp; loss</h2><p class="small">Income minus expenses dated today in your finance ledger. Updates when records are saved or figures refreshed; this is not a live bank feed.</p><div class="grid"><div class="card"><div class="metric-label">Income today</div><div class="metric" id="dailyIncome">£0.00</div></div><div class="card"><div class="metric-label">Expenses today</div><div class="metric" id="dailyExpenses">£0.00</div></div><div class="card"><div class="metric-label">Net today</div><div class="metric" id="dailyNet">£0.00</div><div class="small" id="dailyNetLabel">Break-even</div></div></div><div id="competitionProfitTable" class="table-wrap"></div></div>
 <div class="panel"><h2>Where visitors come from</h2><div id="biSources" class="empty">Loading traffic sources…</div></div>
 <div class="panel"><h2>Most viewed pages · last 30 days</h2><div id="biPages" class="empty">Loading page activity…</div></div>
 <div class="panel"><h2>What the figures mean</h2><ul><li>Page views count page loads, not individual people.</li><li>Traffic source is based on campaign tags or the referring website where available.</li><li>Test accounts are shown separately; they are not paying customers.</li><li>Sales, cash received, costs, prize commitments and profit will only be forecast from verified records.</li></ul></div>
 <p id="biMessage" role="status"></p>
</section>
<section id="view-orders" class="hidden">
 <h1>Customers &amp; orders</h1><p class="sub">Keep a manual record of customer enquiries and order details while the payment system is being selected.</p>
 <div class="notice"><strong>Manual records only:</strong> this page does not take payments, confirm transactions, allocate tickets or prove that money has arrived. Do not mark an order as paid based only on a customer message.</div>
 <div class="panel"><h2>Add an order record</h2>
  <form id="orderForm"><div class="form-grid">
   <div class="field"><label for="oName">Customer name *</label><input id="oName" maxlength="160" required></div>
   <div class="field"><label for="oEmail">Customer email *</label><input id="oEmail" type="email" maxlength="200" required></div>
   <div class="field"><label for="oCompetition">Competition ID (optional)</label><select id="oCompetition"><option value="">No competition selected</option></select></div>
   <div class="field"><label for="oAmount">Order amount (£)</label><input id="oAmount" type="number" min="0" step="0.01" value="0"></div>
   <div class="field"><label for="oReference">Your order reference (optional)</label><input id="oReference" maxlength="100"></div>
   <div class="field"><label for="oStatus">Record status</label><select id="oStatus"><option value="awaiting_payment">Awaiting payment</option><option value="manual_check">Needs manual check</option><option value="cancelled">Cancelled</option><option value="refunded_manual">Refund recorded manually</option></select></div>
   <div class="field full"><label for="oPaymentRef">Payment reference / evidence note (optional)</label><input id="oPaymentRef" maxlength="200" placeholder="Reference only — not independently verified"></div>
   <div class="field full"><label for="oNotes">Private admin notes</label><textarea id="oNotes" maxlength="3000"></textarea></div>
  </div><div class="actions"><button class="btn primary" type="submit" id="saveOrder">Save order record</button><span id="orderMessage" role="status"></span></div></form>
 </div>
 <div class="grid" id="customerSummary"></div>
 <div class="panel"><div class="panel-head"><h2>Customer directory</h2><span class="small">Customers grouped by email from saved order records</span></div><div id="customersTable" class="table-wrap"></div></div>
 <div class="panel"><div class="panel-head"><h2>Invite a private tester</h2><span class="small">Personal invitation · one use · 7 days</span></div><form id="testInviteForm"><div class="form-grid"><div class="field"><label for="testInviteEmail">Friend or family email address</label><input id="testInviteEmail" type="email" maxlength="200" required placeholder="name@example.com"></div><div class="field" style="align-self:end"><button class="btn primary" type="submit">Create personal invitation</button></div></div><p class="small">The invitation is tied to their email. You will need to copy and send the link to them yourself; it does not send an email yet.</p><div id="testInviteMessage" class="notice" role="status" hidden></div></form><div id="testInvitesTable" class="table-wrap"></div></div>
 <div class="panel"><div class="panel-head"><h2>Founding member testers</h2><span class="small" id="testMemberCount">Loading…</span></div><p class="small">Private pre-launch accounts only. Practice purchases and ticket numbers stay in a separate fictional test ledger; no real entries or money are involved.</p><div id="testMembersTable" class="table-wrap"></div></div>
 <div class="panel"><div class="panel-head"><h2>Customer privacy requests</h2><span class="small" id="privacyRequestCount">Loading…</span></div><p class="small">Review customer data-rights requests here. Keep private notes factual and only record information needed to handle the request. A deletion request may need legal or accounting retention checks before any data is removed.</p><div id="privacyRequestsTable" class="table-wrap"></div></div>
 <div class="panel"><div class="panel-head"><h2>Orders</h2><span id="orderCount" class="small">0 records</span></div><div class="form-grid" style="margin-bottom:14px"><div class="field full"><label for="orderSearch">Search orders or customers</label><input id="orderSearch" type="search" placeholder="Search name, email, order reference or competition"></div></div><div id="ordersTable" class="table-wrap"></div></div>
</section>

<section id="view-payouts" class="hidden">
 <h1>Customer cash payouts</h1><p class="sub">Cash prize withdrawal requests and payment controls.</p>
 <div class="notice"><strong>£1,000 control:</strong> requests up to and including £1,000 enter the automatic-payment queue. Requests over £1,000 are held for manual review and approval. This dashboard records and routes requests only; automatic transfers require a connected, tested payment provider and are not active yet.</div>
 <div class="panel"><h2>Record a withdrawal request</h2><form id="payoutForm"><div class="form-grid">
 <div class="field"><label for="poName">Customer name *</label><input id="poName" maxlength="160" required></div>
 <div class="field"><label for="poEmail">Customer email *</label><input id="poEmail" type="email" maxlength="200" required></div>
 <div class="field"><label for="poAmount">Cash amount (£) *</label><input id="poAmount" type="number" min="0.01" step="0.01" required></div>
 <div class="field"><label for="poDate">Request date *</label><input id="poDate" type="date" required></div>
 <div class="field"><label for="poMethod">Payout method / account reference</label><input id="poMethod" maxlength="200"></div>
 <div class="field full"><label for="poNotes">Private admin notes</label><textarea id="poNotes" maxlength="2000"></textarea></div>
 </div><div class="actions"><button class="btn primary" type="submit">Record withdrawal request</button><span id="payoutMessage" role="status"></span></div></form></div>
 <div class="panel"><h2>Withdrawal queue</h2><div id="payoutSummary" class="grid"></div><div id="payoutTable" class="table-wrap"></div></div>
</section>

<section id="view-people" class="hidden">
 <h1>People &amp; payroll</h1><p class="sub">Private register of employees and contractors, with planned and recorded pay costs.</p>
 <div class="notice"><strong>Manual records only.</strong> This is not payroll software and does not calculate PAYE, National Insurance, pension duties, holiday pay or payslips. Do not store National Insurance numbers, bank details or other highly sensitive personal data here.</div>
 <div class="panel"><h2>Add a person</h2><form id="staffForm"><div class="form-grid">
 <div class="field"><label for="staffName">Full name *</label><input id="staffName" maxlength="160" required></div>
 <div class="field"><label for="staffRole">Role / job title</label><input id="staffRole" maxlength="120"></div>
 <div class="field"><label for="staffType">Working arrangement</label><select id="staffType"><option value="employee">Employee</option><option value="contractor">Contractor</option></select></div>
 <div class="field"><label for="staffBasis">Pay basis</label><select id="staffBasis"><option value="hourly">Hourly</option><option value="monthly">Monthly</option><option value="annual">Annual</option><option value="per_shift">Per shift</option><option value="fixed">Fixed / agreed amount</option></select></div>
 <div class="field"><label for="staffRate">Rate (£)</label><input id="staffRate" type="number" min="0" step=".01" value="0" required></div>
 <div class="field"><label for="staffStart">Start date</label><input id="staffStart" type="date"></div>
 <div class="field"><label for="staffStatus">Status</label><select id="staffStatus"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
 <div class="field full"><label for="staffNotes">Private notes (no bank or NI details)</label><textarea id="staffNotes" maxlength="2000"></textarea></div>
 </div><div class="actions"><button class="btn primary" type="submit">Add to people register</button><span id="staffMessage" role="status"></span></div></form></div>
 <div class="panel"><h2>People register</h2><div id="staffTable" class="table-wrap"></div></div>
 <div class="panel"><h2>Record planned or completed pay</h2><form id="payrollForm"><div class="form-grid">
 <div class="field"><label for="payStaff">Person *</label><select id="payStaff" required><option value="">Choose a person</option></select></div>
 <div class="field"><label for="payPeriod">Pay period *</label><input id="payPeriod" maxlength="60" required placeholder="e.g. December 2026"></div>
 <div class="field"><label for="payDate">Payment date *</label><input id="payDate" type="date" required></div>
 <div class="field"><label for="payGross">Gross pay / contractor fee (£)</label><input id="payGross" type="number" min="0" step=".01" value="0" required></div>
 <div class="field"><label for="payEmployer">Employer costs (£)</label><input id="payEmployer" type="number" min="0" step=".01" value="0" required></div>
 <div class="field"><label for="payPension">Employer pension (£)</label><input id="payPension" type="number" min="0" step=".01" value="0" required></div>
 <div class="field"><label for="payStatus">Record status</label><select id="payStatus"><option value="planned">Planned</option><option value="paid">Paid</option></select></div>
 <div class="field full"><label for="payNotes">Reference / notes</label><input id="payNotes" maxlength="500"></div>
 </div><div class="actions"><button class="btn primary" type="submit">Save pay record</button><span id="payMessage" role="status"></span></div></form></div>
 <div class="grid"><div class="card"><div class="metric-label">Planned pay costs</div><div class="metric" id="payPlannedTotal">£0.00</div></div><div class="card"><div class="metric-label">Recorded paid costs</div><div class="metric" id="payPaidTotal">£0.00</div></div></div>
 <div class="panel"><h2>Pay history</h2><div id="payrollTable" class="table-wrap"></div></div>
</section>

<section id="view-finances" class="hidden">
 <h1>Finances</h1><p class="sub">Record business income and costs. These records help estimate profit.</p>
 <div class="notice"><strong>Important:</strong> these are manual ledger records for now. They are not connected to your bank or payment provider.</div>
 <div class="panel"><h2>🤖 Bot HQ finance mirror · DEMO ONLY</h2><p class="small">This panel reads the same simulated competition and order records as Bot HQ. It is kept separate from your real/manual ledger below. Fictional sales are never added to real recorded income.</p><div id="demoFinanceMirror"><div class="empty">Loading Bot HQ finance mirror…</div></div></div>
 <div class="panel"><h2>Money allocation centre</h2><p class="small">Planning view only. These are virtual pots calculated from your manual ledger and settings; no bank transfers or tax calculations happen automatically.</p><div class="grid"><div class="card"><div class="metric-label">Prize commitments outstanding</div><div class="metric" id="potPrize">£0.00</div><div class="small">Prize values less recorded prize-cost payments</div></div><div class="card"><div class="metric-label">VAT reserve estimate</div><div class="metric" id="potVat">£0.00</div><div class="small">Only if applicable; confirm VAT treatment</div></div><div class="card"><div class="metric-label">Operating reserve</div><div class="metric" id="potOps">£0.00</div><div class="small">For running costs</div></div><div class="card"><div class="metric-label">Staff &amp; payroll reserve</div><div class="metric" id="potPayroll">£0.00</div><div class="small">Wages and employer costs</div></div><div class="card"><div class="metric-label">Corporation tax estimate</div><div class="metric" id="potTax">£0.00</div><div class="small">Planning estimate only</div></div><div class="card"><div class="metric-label">Paw Fund allocation</div><div class="metric" id="potFund">£0.00</div><div class="small">5% of estimated after-tax profit</div></div><div class="card"><div class="metric-label">Remaining after allocations</div><div class="metric" id="potRemaining">£0.00</div><div class="small">Not automatically personal income</div></div></div><div class="notice">Set reserve percentages in Owner Settings. Start with zero until your accountant confirms the correct figures. Avoid counting a cost twice: a reserve is not an expense, and actual payments should be recorded separately.</div></div>
 <div class="panel"><h2>Add a transaction</h2>
 <form id="financeForm"><div class="form-grid">
 <div class="field"><label for="fType">Type</label><select id="fType"><option value="income">Income</option><option value="expense">Expense</option></select></div>
 <div class="field"><label for="fCategory">Category</label><select id="fCategory"><option>Ticket sales</option><option>Prize cost</option><option>Prize reserve</option><option>VAT collected</option><option>VAT payment</option><option>Advertising</option><option>Payment fees</option><option>Refund</option><option>Software</option><option>Insurance</option><option>Professional fees</option><option>Staff wages</option><option>Employer National Insurance</option><option>Workplace pension</option><option>Contractor costs</option><option>Corporation tax payment</option><option>Other income</option><option>Other expense</option><option>Tax provision</option><option>Paw Fund payment</option></select></div>
 <div class="field"><label for="fAmount">Amount (£)</label><input id="fAmount" type="number" min="0.01" step=".01" required></div>
 <div class="field"><label for="fDate">Date</label><input id="fDate" type="date" required></div>
 <div class="field full"><label for="fDescription">Description</label><input id="fDescription" required maxlength="300"></div>
 <div class="field"><label for="fCompetition">Competition ID (optional)</label><input id="fCompetition" type="number" min="1"></div>
 </div><div class="actions"><button class="btn primary">Record transaction</button></div><p id="financeMessage" role="status"></p></form></div>
 <div class="grid">
 <div class="card"><div class="metric-label">Recorded income</div><div class="metric" id="fIncome">£0.00</div></div>
 <div class="card"><div class="metric-label">Recorded expenses</div><div class="metric" id="fExpenses">£0.00</div></div>
 <div class="card"><div class="metric-label">Ledger profit estimate</div><div class="metric" id="fProfit">£0.00</div></div>
 <div class="card"><div class="metric-label">Estimated Paw Fund allocation</div><div class="metric" id="fFund">£0.00</div></div>
 </div>
 <div class="panel"><h2>Prize commitments by competition</h2><p class="small">Drafts are shown as planned. Scheduled, live and closed competitions count towards outstanding commitments. Record actual prize payments as expenses under “Prize cost” and link them to the competition ID.</p><div id="prizeCommitments" class="table-wrap"></div></div>
 <div class="panel"><h2>Recorded money pots</h2><p class="small">Record money you have actually moved into or out of each separate bank pot. This is a manual record only; it does not move money. A withdrawal cannot exceed the recorded pot balance.</p>
  <form id="potMovementForm"><div class="form-grid">
   <div class="field"><label for="potName">Pot</label><select id="potName"><option value="prize">Prize reserve</option><option value="vat">VAT reserve</option><option value="operating">Operating expenses</option><option value="payroll">Staff and payroll</option><option value="corporation_tax">Corporation tax</option><option value="paw_fund">Paw Fund</option><option value="retained_profit">Remaining company funds</option></select></div>
   <div class="field"><label for="potAction">Movement</label><select id="potAction"><option value="allocate">Money moved into pot</option><option value="withdraw">Money moved out of pot</option></select></div>
   <div class="field"><label for="potAmount">Amount (£)</label><input id="potAmount" type="number" min="0.01" step="0.01" required></div>
   <div class="field"><label for="potDate">Date</label><input id="potDate" type="date" required></div>
   <div class="field full"><label for="potNote">Reference / note</label><input id="potNote" maxlength="300" required placeholder="e.g. Transfer to business savings account"></div>
  </div><div class="actions"><button class="btn primary" type="submit">Record pot movement</button><span id="potMessage" role="status"></span></div></form>
  <div id="potBalances" class="grid"></div><div id="potMovementTable" class="table-wrap"></div>
 </div>
 <div class="panel"><h2>Transaction history</h2><div id="transactions" class="table-wrap"></div></div>
</section>

<section id="view-tickets" class="hidden">
 <h1>Tickets, winners &amp; prize fulfilment</h1><p class="sub">Private winner records and a clear trail from verification to delivery.</p>
 <div class="notice"><strong>Important:</strong> adding a winner here is a manual admin record. It does not run a draw, verify fairness, prove eligibility or notify the customer. Only record a winner after completing your approved draw and checks.</div>
 <div class="panel"><h2>Record a winner</h2><form id="winnerForm"><div class="form-grid">
 <div class="field"><label for="wCompetition">Competition *</label><select id="wCompetition" required><option value="">Choose a competition</option></select></div>
 <div class="field"><label for="wDrawDate">Draw date *</label><input id="wDrawDate" type="date" required></div>
 <div class="field"><label for="wName">Winner name *</label><input id="wName" maxlength="160" required></div>
 <div class="field"><label for="wEmail">Winner email</label><input id="wEmail" type="email" maxlength="200"></div>
 <div class="field"><label for="wVerification">Eligibility / identity check</label><select id="wVerification"><option value="pending">Pending</option><option value="verified">Verified</option><option value="issue">Issue to resolve</option></select></div>
 <div class="field"><label for="wContact">Contact status</label><select id="wContact"><option value="not_contacted">Not contacted</option><option value="contacted">Contacted</option><option value="responded">Responded</option></select></div>
 <div class="field"><label for="wPrizeStatus">Prize fulfilment</label><select id="wPrizeStatus"><option value="not_started">Not started</option><option value="purchasing">Purchasing</option><option value="ready">Ready</option><option value="dispatched">Dispatched</option><option value="delivered">Delivered</option><option value="collected">Collected</option><option value="issue">Issue to resolve</option></select></div>
 <div class="field"><label for="wTracking">Dispatch / collection reference</label><input id="wTracking" maxlength="200"></div>
 <div class="field full"><label for="wNotes">Private admin notes</label><textarea id="wNotes" maxlength="3000"></textarea></div>
 </div><div class="actions"><button class="btn primary" type="submit">Save winner record</button><span id="winnerMessage" role="status"></span></div></form></div>
 <div class="panel"><h2>Winner and fulfilment register</h2><div id="winnerTable" class="table-wrap"></div></div>
 <div class="panel"><h2>Record verified paid ticket entries</h2><p class="small">Use only after payment has been confirmed. Enter the ticket numbers allocated by your checkout process. This remains a manual import until a payment provider is integrated.</p><form id="ticketEntryForm"><div class="form-grid"><div class="field"><label for="teCompetition">Competition *</label><select id="teCompetition" required></select></div><div class="field"><label for="teOrder">Order reference *</label><input id="teOrder" required maxlength="100"></div><div class="field"><label for="teName">Customer name *</label><input id="teName" required maxlength="160"></div><div class="field"><label for="teEmail">Customer email *</label><input id="teEmail" type="email" required maxlength="200"></div><div class="field"><label for="tePayment">Payment reference *</label><input id="tePayment" required maxlength="200"></div><div class="field full"><label for="teNumbers">Allocated ticket numbers *</label><textarea id="teNumbers" required placeholder="17, 204, 811"></textarea></div></div><div class="actions"><button class="btn primary">Record verified tickets</button><span id="ticketEntryMessage" role="status"></span></div></form></div>
 <div class="panel"><h2>Free postal entries</h2><p class="small">Record a physical postal entry when it arrives. The system checks age and entry limits, then keeps it pending until you approve or reject it. Approval allocates a random ticket number into the same competition entry register as paid entries. This panel is disabled until the public service is approved and live.</p><form id="postalEntryForm"><div class="form-grid"><div class="field"><label for="peCompetition">Competition *</label><select id="peCompetition" required></select></div><div class="field"><label for="peName">Entrant full name *</label><input id="peName" required maxlength="160"></div><div class="field"><label for="peDob">Date of birth *</label><input id="peDob" type="date" required></div><div class="field"><label for="peEmail">Email address *</label><input id="peEmail" type="email" required maxlength="200"></div><div class="field"><label for="pePhone">Phone number</label><input id="pePhone" maxlength="40"></div><div class="field full"><label for="peAddress">Full postal address *</label><textarea id="peAddress" required maxlength="700"></textarea></div></div><div class="actions"><button class="btn primary" type="submit">Record received postcard</button><span id="postalEntryMessage" role="status"></span></div></form><h3>Postal entry review queue</h3><div id="postalEntryTable" class="table-wrap"></div></div>
 <div class="panel"><h2>Run the competition draw</h2><p class="small">Only closed competitions with a fully reconciled ticket register can be drawn. The system uses Web Crypto, selects unique winners without replacement, stores a SHA-256 entry snapshot and blocks repeat draws.</p><form id="drawForm"><div class="field"><label for="dCompetition">Closed competition *</label><select id="dCompetition" required></select></div><div class="actions"><button class="btn primary">Run secure draw</button><span id="drawMessage" role="status"></span></div></form><div id="drawResults"></div></div>
 <div class="panel"><h2>Competition ticket summary</h2><div id="ticketTable" class="table-wrap"></div></div>
</section>

<section id="view-pawfund" class="hidden">
 <h1>Paw Fund</h1><p class="sub">Support for animals and the people who care for them.</p>
 <div class="notice"><strong>Applications are CLOSED.</strong><p>There is currently no public application form. This remains closed until you choose to open the fund and have the application process ready.</p></div>
 <div class="panel"><h2>Record an award payment</h2><p class="small">Record money only after it has actually been paid. Multiple payments can be recorded against one approved award.</p><form id="fundPaymentForm"><div class="form-grid">
 <div class="field"><label for="fpApplication">Approved application *</label><select id="fpApplication" required><option value="">Choose an approved application</option></select></div>
 <div class="field"><label for="fpDate">Payment date *</label><input id="fpDate" type="date" required></div>
 <div class="field"><label for="fpAmount">Amount actually paid (£) *</label><input id="fpAmount" type="number" min="0.01" step="0.01" required></div>
 <div class="field"><label for="fpReference">Bank / payment reference</label><input id="fpReference" maxlength="200"></div>
 <div class="field full"><label for="fpNotes">Private notes</label><textarea id="fpNotes" maxlength="2000"></textarea></div>
 </div><div class="actions"><button class="btn primary" type="submit">Record payment</button><span id="fundPaymentMessage" role="status"></span></div></form></div>
 <div class="panel"><h2>Award payment position</h2><div id="fundPaymentSummary" class="grid"></div></div>
 <div class="panel"><h2>Payment history</h2><div id="fundPaymentTable" class="table-wrap"></div></div>
 <div class="grid">
 <div class="card"><div class="metric-label">Potential Paw Fund allocation</div><div class="metric" id="pPotential">£0.00</div><div class="small">Estimate from positive recorded ledger profit</div></div>
 <div class="card"><div class="metric-label">Applications recorded</div><div class="metric" id="pCount">0</div><div class="small">Applications already stored</div></div>
 <div class="card"><div class="metric-label">Awards recorded</div><div class="metric" id="pAwards">£0.00</div><div class="small">Award amounts recorded</div></div>
 <div class="card"><div class="metric-label">Paid out</div><div class="metric" id="pPaid">£0.00</div><div class="small">Payments recorded in application statuses</div></div>
 </div>
 <div class="panel"><h2>Application management</h2><p class="small">When the public form is built and opened, submissions will appear here for review. Sensitive applicant information must remain private.</p><div id="applications" class="table-wrap"></div></div>
 <div class="panel"><h2>Public application controls</h2><p>The public Paw Fund page now links to a private application form. It stays closed until you switch on <strong>Open Paw Fund applications</strong> in Owner settings. Submissions appear in Application management below for you to review manually.</p><button class="btn" type="button" data-goto="settings">Open / close applications in Owner settings →</button><p class="small">The form collects applicant contact details, pet information, the requested amount, veterinary practice contact details and permission for you to contact the vet. It does not promise an award or make a payment.</p></div>
</section>

<section id="view-pawsome-pal" class="hidden">
 <h1>My Pawsome Pal</h1><p class="sub">Design and manage the companion experience that every customer will receive with their account.</p>
 <div class="notice"><strong>Build status: prototype and specification</strong><p>Customer accounts are not live yet. This preview demonstrates the experience; it does not create or save customer pets. We will connect it to secure customer profiles before launch.</p></div>
 <div class="panel">
  <div class="panel-head"><div><h2>Companion preview</h2><p class="small">Try the welcome and winner reactions.</p></div><span class="pill draft">Design preview</span></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;align-items:center">
   <div style="background:linear-gradient(145deg,#fff5d5,#fffdf7);border:1px solid #efdfa7;border-radius:18px;padding:24px;text-align:center">
    <div id="palAvatar" style="font-size:92px;line-height:1.3" aria-live="polite">🐶</div>
    <div id="palBubble" style="display:inline-block;background:#fff;border:1px solid #eee2c3;border-radius:16px;padding:12px 16px;font-weight:800;margin:8px 0">Welcome back, best friend!</div>
    <div id="palNameDisplay" style="font-size:20px;font-weight:900">Your pet</div>
   </div>
   <div>
    <div class="field"><label for="palName">Pet name</label><input id="palName" maxlength="24" placeholder="e.g. Biscuit" value="Biscuit"></div>
    <div class="field" style="margin-top:12px"><label for="palType">Choose an animal</label><select id="palType"><option value="🐶">Dog</option><option value="🐱">Cat</option><option value="🐰">Rabbit</option><option value="🐹">Guinea pig</option></select></div>
    <div class="field" style="margin-top:12px"><label for="palPersonality">Personality</label><select id="palPersonality"><option value="cheeky">Cheeky</option><option value="cuddly">Cuddly</option><option value="playful">Playful</option><option value="sleepy">Sleepy</option></select></div>
    <div class="actions"><button class="btn primary" type="button" id="palWelcome">Preview welcome</button><button class="btn" type="button" id="palWin">Preview win celebration 🎉</button><button class="btn" type="button" id="palTreat">Give a free treat</button></div>
   </div>
  </div>
 </div>
 <div class="panel"><h2>How the finished feature will work</h2>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">
   <div class="card"><h3>🐾 Included at sign-up</h3><p class="small">Every eligible customer can choose an animal, name it and pick a personality. No extra charge.</p></div>
   <div class="card"><h3>💛 Free care</h3><p class="small">Daily treats, play and affection. Pets never become sad, ill or neglected if someone takes a break.</p></div>
   <div class="card"><h3>🏆 Verified wins</h3><p class="small">A celebration appears only after the competition result is verified and linked to that customer.</p></div>
   <div class="card"><h3>🐕 Feed a Friend</h3><p class="small">Optional paid virtual food may support Paw Fund, with clear amounts, fees and donation records. It will not affect competition entries or odds.</p></div>
  </div>
 </div>
 <div class="panel"><h2>Build sequence and launch gates</h2><ol>
  <li>Build secure adult customer registration, login, email verification, password reset and account sessions.</li>
  <li>Create customer pet profiles in D1, linked to the authenticated customer ID.</li>
  <li>Build accessible animated pet artwork, greetings, personality dialogue and free care interactions.</li>
  <li>Connect verified competition-winner events to the correct customer and show the celebration on their account.</li>
  <li>Complete privacy, security, accessibility and mobile testing.</li>
  <li>Only then assess Feed a Friend payment-provider approval, transparent Paw Fund accounting and donation transfers.</li>
 </ol><p class="small">No paid pet food, real customer pet profiles or win notifications are active in this prototype. The public website remains in setup mode until all platform launch gates are complete.</p></div>
 <script>
 (function(){
  var type=document.getElementById("palType"),name=document.getElementById("palName"),avatar=document.getElementById("palAvatar"),bubble=document.getElementById("palBubble"),display=document.getElementById("palNameDisplay"),personality=document.getElementById("palPersonality");
  if(!type||type.dataset.ready==="1")return;type.dataset.ready="1";
  function refresh(){avatar.textContent=type.value;display.textContent=name.value.trim()||"Your pet";}
  function say(message,celebrate){refresh();bubble.textContent=message;avatar.style.transform=celebrate?"translateY(-10px) rotate(-8deg) scale(1.12)":"translateY(0)";avatar.style.transition="transform .25s ease";if(celebrate){setTimeout(function(){avatar.style.transform="translateY(0) rotate(0) scale(1)"},700)}}
  name.addEventListener("input",refresh);type.addEventListener("change",refresh);
  document.getElementById("palWelcome").addEventListener("click",function(){var n=name.value.trim()||"best friend";var lines={cheeky:"About time! I saved you a spot, "+n+"!",cuddly:"Welcome back, "+n+"! Big cuddles!",playful:"You're here! Playtime, "+n+"!",sleepy:"Mmm... oh! Hello, "+n+"!"};say(lines[personality.value],false)});
  document.getElementById("palWin").addEventListener("click",function(){say("WE WON! You're amazing! 🎉🏆",true)});
  document.getElementById("palTreat").addEventListener("click",function(){say("Yum! Thank you for my treat! 💛",true)});
  refresh();
 })();
 </script>
</section>

<section id="view-approvals" class="hidden">
 <h1>Owner approvals &amp; tasks</h1>
 <p class="sub">One place to see the business records that may need your attention. Opening a section takes you to its existing controls; this page never bypasses approval checks.</p>
 <div id="ownerApprovalsGrid" class="grid"></div>
 <div class="panel"><h2>Robot work awaiting supervision</h2><p>Robot HQ contains the simulator's task queue, hand-offs, alerts and approval requests. Robot recommendations remain separate from real customer activity until the relevant live connections and launch checks are complete.</p><a class="btn" href="/admin/workforce">Open Robot HQ →</a></div>
 <div class="notice"><strong>Owner rule:</strong> customer money, public publishing, prize draws, withdrawals and Paw Fund awards must never be approved by a robot alone. The system should prepare the work and show you the evidence; you make the decision.</div>
</section>

<section id="view-integrations" class="hidden">
 <h1>Connections &amp; automation</h1>
 <p class="sub">This is where you will connect the services Paws &amp; Prizes needs. A status is only marked connected after a real authorised connection has been tested.</p>
 <div class="grid">
  <div class="card"><div class="metric-label">Facebook &amp; Instagram</div><div class="metric">Not connected</div><p class="small">Admin can prepare caption drafts from competition details. Robot-led publishing is not connected yet and will need a secure Meta business connection plus your approval.</p><a class="btn" href="#view-social-growth" data-goto="social-growth">Open social media tools →</a></div>
  <div class="card"><div class="metric-label">Payments &amp; checkout</div><div class="metric">Not connected</div><p class="small">No live card payments, verified payment webhooks, refunds or real wallet movements are enabled. Keep public checkout locked until a provider approves the exact competition model.</p><a class="btn" href="#view-business-plan" data-goto="business-plan">View launch requirements →</a></div>
  <div class="card"><div class="metric-label">Customer emails</div><div class="metric">Not configured</div><p class="small">Invitation, verification, order, winner and support emails need a verified sending domain and an approved email-service connection.</p><a class="btn" href="#view-settings" data-goto="settings">Open owner settings →</a></div>
  <div class="card"><div class="metric-label">Accounting &amp; bank records</div><div class="metric">Manual records</div><p class="small">Admin currently records transactions and money-pot movements. Reconciliation and accountant-ready exports must be tested before relying on the figures for filing.</p><a class="btn" href="#view-finances" data-goto="finances">Open finance →</a></div>
 </div>
 <div class="panel"><h2>Card payment account · prepare before connecting</h2><p>Prize competition websites may need a specialist merchant account. Do not assume a standard card processor will accept the business. Stripe lists prize contests under its gambling restrictions; PayPal says entry-fee activities with a prize require its approval. Treat both as unsuitable until the provider confirms your exact model in writing.</p><p class="small">One specialist provider currently advertising UK competition merchant accounts is eCom Pay. This is an option to assess, not an endorsement or a guarantee of acceptance. Compare the written fees, rolling reserve, settlement timing, chargeback costs, refund rules and contract before choosing.</p><h3>Documents to prepare</h3><ul><li>Registered business details and a dedicated business bank account.</li><li>Owner/director photo ID and proof of address.</li><li>Business plan, expected sales and prize-funding explanation.</li><li>Written legal opinion or relevant Gambling Commission confirmation where requested.</li><li>Competition rules, free-entry route, prize evidence and winner/draw process.</li><li>Privacy, refund, cancellation, complaints, age-check and customer-protection policies.</li><li>A private test login so the provider can inspect the customer journey without taking real payments.</li></ul><p class="small">A specialist provider's application may also ask for bank statements, tax/UTR or VAT details, domain ownership and evidence of customer-protection controls. Requirements vary by provider.</p><p><a href="https://stripe.com/gb/legal/restricted-businesses" target="_blank" rel="noopener">Stripe restricted-business policy</a> · <a href="https://www.paypal.com/uk/legalhub/paypal/acceptableuse-full" target="_blank" rel="noopener">PayPal acceptable-use policy</a> · <a href="https://ecompay.co.uk/apply/competitions/" target="_blank" rel="noopener">eCom Pay competition application</a></p></div>
 <div class="panel"><h2>What the robots may do</h2><ul><li>Prepare competition captions, images and platform-specific post drafts.</li><li>Queue content for your review and record whether you approved it.</li><li>Suggest a posting schedule and report results after a platform connection is authorised.</li><li>Never spend money, publish a material claim, message customers, change prizes or move funds without the required permission.</li></ul></div>
 <div class="notice"><strong>Security:</strong> never paste social, payment or email passwords into a normal Admin form. Connections must use provider authorisation and protected Worker secrets; access tokens must not be exposed to the customer website.</div>
</section>

<section id="view-business-plan" class="hidden">
 <h1>Business Plan &amp; Launch HQ</h1>
 <p class="sub">Your simple step-by-step guide. You do not need to know everything today — just follow the next job.</p>
 <div class="panel" style="border-left:5px solid var(--gold)">
  <h2>Your current position</h2>
  <p><strong>Already done:</strong> the Paws &amp; Prizes website foundation, private admin dashboard, competition manager foundations, finance/Paw Fund records, business roadmap, social planning area and the public My Pawsome Pal preview are in the project.</p>
  <p><strong>Not ready to trade yet:</strong> legal approval, an approved payment provider, customer accounts, secure checkout, ticket automation and full testing still need completing. Keep the site in setup mode.</p>
  <p><strong>Our provisional launch target: 1 June 2027.</strong> This is a planning date, not a promise. We will move it if a solicitor, payment provider or technical test says more time is needed.</p>
 </div>
 <div class="panel" style="border-left:5px solid var(--gold)">
  <h2>Your launch position</h2>
  <p><strong>Already built:</strong> public website foundation, private mobile Admin, competition manager and drafts, traffic graph, manual social growth tracker, growth planner, finance ledger, Paw Fund records and private test foundations.</p>
  <p><strong>Part-built or awaiting verification:</strong> end-to-end competition publishing, customer journey, financial calculations, customer protection controls and operational workflows.</p>
  <p><strong>Not approved for real trading:</strong> legal model, payment provider, full free-entry process, live payment reconciliation, complete policies, age and player-protection checks, security testing and final accountant/legal sign-off.</p>
  <p><strong>Important:</strong> the public website and paid entry must remain in setup/testing mode. A tick in this checklist is a progress record, not proof of legal compliance or automatic launch approval.</p>
 </div>
 <div class="panel">
  <h2>Our build programme</h2>
  <div class="notice"><strong>We are working in controlled stages, not promising an arbitrary launch date.</strong> First establish the lawful model and business structure; then complete customer and payment systems; then test and obtain external approvals. Anything that could put customer money, prize delivery or legal compliance at risk stays locked.</div>
  <div class="plan-group"><h3>Stage 1 · Legal and business blueprint</h3><p><strong>Prepared here:</strong> competitor feature benchmark, requirements register, draft policy inventory, operating model and questions for a specialist solicitor and accountant.</p><p><strong>External decision needed:</strong> written advice on the exact competition/free-entry model, company structure, tax and geographic eligibility.</p></div>
  <div class="plan-group"><h3>Stage 2 · Build the operating platform</h3><p>Complete customer accounts, approved payments, free-entry processing, ticket allocation, wallet accounting, refunds, draw audit records, customer support and operational alerts. No live payments until the provider approves the model in writing.</p></div>
  <div class="plan-group"><h3>Stage 3 · Policies and protections</h3><p>Prepare the complete customer policy library and internal procedures, then have legally sensitive documents reviewed before publication. Include age checks, spend limits, suspension, complaints, privacy, cookies, advertising and Paw Fund transparency.</p></div>
  <div class="plan-group"><h3>Stage 4 · Finance and owner control centre</h3><p>Connect verified payment and settlement data, actual costs, refunds, prize commitments and tax provisions. Show the difference between turnover, cash, accounting profit, retained profit and dividends that may legally be declared.</p></div>
  <div class="plan-group"><h3>Stage 5 · Test, sign off and launch</h3><p>Run full mobile tests, security checks, payment simulations, free-entry tests, draw audits and prize fulfilment rehearsals. Launch only after mandatory legal, payment, financial and technical gates have been signed off.</p></div>
 </div>
 <div class="panel"><h2>Who to contact — in this order</h2><ol><li><strong>Business adviser — first:</strong> Business Lincolnshire, <a href="mailto:businesslincolnshire@lincolnshire.gov.uk">businesslincolnshire@lincolnshire.gov.uk</a>, 01522 782067. Free start-up guidance and signposting.</li><li><strong>Solicitor — second:</strong> find one with specific prize competition/promotional law experience. Ask for a fixed-fee review of the exact model and terms.</li><li><strong>Accountant — third:</strong> a small-business accountant who explains company setup, bookkeeping, tax, VAT and cash flow in plain English.</li><li><strong>Payment provider — after legal advice:</strong> approach specialist providers and disclose the full model. Get written acceptance before integration.</li><li><strong>Prize suppliers — once the model is clear:</strong> obtain written quotes/availability and keep invoices or supply agreements.</li></ol><p><strong>What to say to the adviser:</strong> “I am starting Paws &amp; Prizes UK, an online pet-themed prize competition website. I have built an early website and admin system, but I have never run a business before. I need help understanding the right legal business structure, funding, cash-flow planning and the order I should do everything in. Can I have a start-up adviser appointment?”</p></div>
 <div class="panel"><h2>Your simple business plan</h2><p><strong>What we offer:</strong> carefully managed online prize competitions for UK adults, with clear rules and fair entry arrangements.</p><p><strong>Who it is for:</strong> adult pet lovers and people who enjoy prize competitions.</p><p><strong>Why customers may choose us:</strong> friendly pet-themed branding, clear competition information, a personal Pawsome Pal and transparent Paw Fund updates.</p><p><strong>How we earn:</strong> only through a legally approved competition model and approved payment provider. Every competition must cover its prize, fees, marketing, refunds, operating costs and tax before we assume there is profit.</p><p><strong>How we start:</strong> one affordable prize and one competition. Test the process, look after customers and grow only when the figures and systems prove reliable.</p><p><strong>Our promise:</strong> never promise a prize we cannot supply, never treat estimated sales as cleared money and never imply the Paw Fund is a registered charity unless that is legally true.</p></div>
 <div class="panel"><h2>Simple jobs to tick off</h2><p class="small">Tick a job only when it is genuinely done. Progress saves in your private admin.</p><div class="panel-head"><span class="pill draft" id="planProgressLabel">0% complete</span><span class="small">Launch preparation</span></div><div class="progress"><span id="planProgressBar" style="width:0%"></span></div><div id="planChecklist" class="plan-checklist"></div><div class="actions"><button class="btn primary" id="savePlanProgress">Save my progress</button><span id="planMessage" role="status"></span></div></div>
 <div class="panel"><h2>Policy pack — draft only</h2><p>The first working drafts are prepared for professional review. They are not live customer terms and must not be published until the missing business details are completed and a UK solicitor has reviewed them.</p><p><a href="https://github.com/pawsandprizesuk/paws-and-prizes/blob/main/internal/POLICY_PACK_REGISTER.md" target="_blank" rel="noopener">Open the policy register and approval checklist</a></p><p><a href="https://github.com/pawsandprizesuk/paws-and-prizes/blob/main/internal/POLICY_PACK_DRAFT_NOT_FOR_PUBLICATION.md" target="_blank" rel="noopener">Open the full policy drafting pack</a></p></div>
 <div class="panel"><h2>Detailed notes (for professionals)</h2><p>The detailed technical and compliance document stays available if a solicitor, accountant or developer needs it. You do not need to work through it yourself.</p><p><a href="https://github.com/pawsandprizesuk/paws-and-prizes/blob/main/BUSINESS_PLAN_AND_LAUNCH_CHECKLIST.md" target="_blank" rel="noopener">Open the detailed reference document</a></p></div>
 <div class="panel"><h2>Local business support</h2><p><a href="https://www.businesslincolnshire.com/starting-a-business/start-up-accelerator/" target="_blank" rel="noopener">Business Lincolnshire Start-Up Accelerator</a> offers one-to-one advice, workshops and practical start-up support.</p><p><a href="https://www.lincoln.gov.uk/business-licensing/business-support-advice" target="_blank" rel="noopener">City of Lincoln Council business support</a> also offers free one-to-one business guidance.</p></div>
</section>

<section id="view-health" class="hidden">
 <h1>Business health check</h1><p class="sub">A practical checklist based on the records currently in your dashboard.</p>
 <div class="notice">These are reminders, not legal, accounting or payment verification. Review each item before launch.</div>
 <div class="panel"><div class="panel-head"><h2>Items needing attention</h2><button class="btn" id="refreshHealth">Refresh check</button></div><div id="healthSummary" class="grid"></div><div id="healthItems"></div></div>
</section>

<section id="view-activity" class="hidden">
 <h1>Owner activity log</h1><p class="sub">A private timeline of important changes made in this dashboard.</p>
 <div class="notice">This records actions performed through the admin dashboard from the point this feature is deployed. It is not a record of earlier activity or a security access log.</div>
 <div class="panel"><div class="panel-head"><h2>Recent activity</h2><button class="btn" id="refreshActivity">Refresh log</button></div><div id="activityTable" class="table-wrap"><div class="empty">Loading activity…</div></div></div>
</section>

<section id="view-reports" class="hidden">
 <h1>Reports</h1><p class="sub">A summary based on the records currently stored in your database.</p>
 <div class="panel"><h2>Competition report</h2><div id="reportComps" class="table-wrap"></div></div>
 <div class="panel"><h2>Financial summary</h2><div id="reportFinance"></div><button class="btn" id="exportFinance">Export transactions as CSV</button></div>
</section>

<section id="view-website" class="hidden">
 <h1>Website editor</h1><p class="sub">Edit homepage wording and images. Save to publish the changes to the public website.</p>
 <div class="notice">Changes saved here are read by the public website automatically. Leave a field unchanged if you do not want to edit it.</div>
 <form id="websiteForm" class="panel">
  <h2>Homepage hero</h2>
  <div class="form-grid">
   <div class="field full"><label for="site_hero_eyebrow">Small heading</label><input id="site_hero_eyebrow" data-content-key="hero_eyebrow"></div>
   <div class="field full"><label for="site_hero_copy">Intro text</label><textarea id="site_hero_copy" data-content-key="hero_copy"></textarea></div>
   <div class="field"><label for="site_hero_badge_title">Photo badge heading</label><input id="site_hero_badge_title" data-content-key="hero_badge_title"></div>
   <div class="field"><label for="site_hero_badge_copy">Photo badge text</label><input id="site_hero_badge_copy" data-content-key="hero_badge_copy"></div>
   <div class="field full"><label for="site_hero_image">Main hero photo</label><input id="site_hero_image" type="url" data-content-key="hero_image" data-photo-key="hero_image" placeholder="Paste image address (https://...)"><p class="small">Google Images: open the original image, then copy its image address. Use photos you own or have permission to use.</p><div class="site-photo-preview-wrap"><img id="preview_hero_image" class="site-photo-preview" alt="Hero photo preview" hidden></div></div>
  </div>
  <hr>
  <h2>Give hope section</h2>
  <div class="form-grid">
   <div class="field full"><label for="site_hope_title">Heading</label><textarea id="site_hope_title" data-content-key="hope_title"></textarea></div>
   <div class="field full"><label for="site_hope_copy">Text</label><textarea id="site_hope_copy" data-content-key="hope_copy"></textarea></div>
   <div class="field full"><label for="site_hope_image">Purpose section photo</label><input id="site_hope_image" type="url" data-content-key="hope_image" data-photo-key="hope_image" placeholder="Paste image address (https://...)"><div class="site-photo-preview-wrap"><img id="preview_hope_image" class="site-photo-preview" alt="Purpose photo preview" hidden></div></div>
  </div>
  <hr>
  <h2>Paw Fund section</h2>
  <div class="form-grid">
   <div class="field full"><label for="site_fund_title">Heading</label><textarea id="site_fund_title" data-content-key="fund_title"></textarea></div>
   <div class="field full"><label for="site_fund_copy">Main text</label><textarea id="site_fund_copy" data-content-key="fund_copy"></textarea></div>
   <div class="field"><label for="site_fund_card_title">Card heading</label><input id="site_fund_card_title" data-content-key="fund_card_title"></div>
   <div class="field"><label for="site_fund_card_copy">Card text</label><textarea id="site_fund_card_copy" data-content-key="fund_card_copy"></textarea></div>
   <div class="field full"><label for="site_fund_image">Paw Fund veterinary / animal-care photo</label><input id="site_fund_image" type="url" data-content-key="fund_image" data-photo-key="fund_image" placeholder="Paste image address (https://...)"><div class="site-photo-preview-wrap"><img id="preview_fund_image" class="site-photo-preview" alt="Paw Fund photo preview" hidden></div></div>
  </div>
  <div class="actions"><button class="btn primary" type="submit" id="saveWebsite">Save website changes</button><span id="websiteMessage" role="status"></span></div>
 </form>
</section>

<section id="view-settings" class="hidden">
 <h1>Owner settings</h1><p class="sub">Set your business defaults and keep important owner information in one place.</p>
 <form id="settingsForm" class="panel">
  <h2>Business details &amp; defaults</h2><div class="form-grid">
   <div class="field"><label for="sBusiness">Business name</label><input id="sBusiness" maxlength="120" placeholder="Paws &amp; Prizes UK"></div>
   <div class="field"><label for="sEmail">Customer support email</label><input id="sEmail" type="email" maxlength="200" placeholder="pawsandprizesuk@gmail.com"></div>
   <div class="field"><label for="sFund">Paw Fund allocation (%) of after-tax profit</label><input id="sFund" type="number" min="0" max="100" step="0.1" value="5"></div>
   <div class="field"><label><input id="sPawFundOpen" type="checkbox" style="width:auto;margin-right:8px"> Open Paw Fund applications to the public</label><p class="small">Leave off until your eligibility rules, privacy notice and application review process are ready. You choose when to open and close applications.</p></div>
   <div class="field full"><label for="sPawFundEligibility">Paw Fund eligibility and assessment rules</label><textarea id="sPawFundEligibility" maxlength="4000" placeholder="Explain who can apply, what support may be considered, any evidence needed and how decisions are made."></textarea><p class="small">These rules are shown on the public application form. Do not open applications until they are complete and your privacy notice and complaints process are ready.</p></div>
   <div class="field"><label for="sVatReserve">VAT reserve (%) of recorded income</label><input id="sVatReserve" type="number" min="0" max="100" step="0.1" value="0"></div>
   <div class="field"><label for="sOpsReserve">Operating reserve (%) of recorded income</label><input id="sOpsReserve" type="number" min="0" max="100" step="0.1" value="0"></div>
   <div class="field"><label for="sPayrollReserve">Staff &amp; payroll reserve (%) of recorded income</label><input id="sPayrollReserve" type="number" min="0" max="100" step="0.1" value="0"></div>
   <div class="field"><label for="sCorpTaxReserve">Corporation tax planning rate (%)</label><input id="sCorpTaxReserve" type="number" min="0" max="100" step="0.1" value="0"></div>
   <div class="field"><label for="sTicketPrice">Default ticket price (£)</label><input id="sTicketPrice" type="number" min="0" step="0.01" value="1.99"></div>
   <div class="field"><label for="sTicketQuantity">Default ticket quantity</label><input id="sTicketQuantity" type="number" min="1" step="1" value="1000"></div>
  <div class="field full"><h3>Competition calculator defaults</h3><p class="small">Saved assumptions prefill new competitions. Organic robot-led promotion is budgeted at £0; enter real software, hosting and API costs when known.</p></div>
  <div class="field"><label for="sDefaultAds">Optional paid advertising (£)</label><input id="sDefaultAds" type="number" min="0" step=".01" value="0"></div>
  <div class="field"><label for="sDefaultOperating">Other operating costs (£)</label><input id="sDefaultOperating" type="number" min="0" step=".01" value="0"></div>
  <div class="field"><label for="sDefaultFeeRate">Estimated payment fee (%)</label><input id="sDefaultFeeRate" type="number" min="0" max="99.99" step=".01" value="1.5"></div>
  <div class="field"><label for="sDefaultOrderFee">Estimated fixed fee per order (£)</label><input id="sDefaultOrderFee" type="number" min="0" step=".01" value=".20"></div>
  <div class="field"><label for="sDefaultAverageOrder">Average tickets per order</label><input id="sDefaultAverageOrder" type="number" min="1" step="1" value="2"></div>
  <div class="field"><label for="sDefaultPawRate">Paw Fund contribution (%)</label><input id="sDefaultPawRate" type="number" min="0" max="100" step=".1" value="5"></div>
  <div class="field"><label for="sDefaultTargetSales">Planning sales target (%)</label><input id="sDefaultTargetSales" type="number" min="1" max="100" step="1" value="50"></div>
  <div class="field"><label for="sDefaultTargetSurplus">Target surplus (%)</label><input id="sDefaultTargetSurplus" type="number" min="0" max="90" step=".5" value="0"></div>
   <div class="field full"><label for="sNotes">Private owner notes</label><textarea id="sNotes" maxlength="5000" placeholder="Internal reminders and decisions. Never shown publicly."></textarea></div>
   <div class="field full"><h3>Legal operator details</h3><p class="small">Enter the real registered operator details. Do not use a placeholder address or business identity.</p></div>
   <div class="field"><label for="sLegalName">Legal company / operator name</label><input id="sLegalName" maxlength="200"></div>
   <div class="field"><label for="sLegalAddress">Customer-facing contact address</label><textarea id="sLegalAddress" maxlength="500"></textarea></div>
   <div class="field full"><h3>External approval evidence</h3><p class="small">Only tick these after the relevant professional or provider has genuinely approved the exact model. Saving a tick is an owner record, not independent verification.</p></div>
   <div class="field"><label><input id="sLegalApproved" type="checkbox" style="width:auto;margin-right:8px"> Qualified legal review completed</label></div>
   <div class="field"><label for="sLegalVersion">Approved legal template version</label><input id="sLegalVersion" maxlength="80"></div>
   <div class="field full"><label for="sLegalReference">Legal reviewer / written approval reference</label><input id="sLegalReference" maxlength="300"></div>
   <div class="field"><label><input id="sProviderApproved" type="checkbox" style="width:auto;margin-right:8px"> Payment provider approved the model in writing</label></div>
   <div class="field"><label for="sProviderName">Approved payment provider</label><input id="sProviderName" maxlength="120"></div>
   <div class="field full"><label for="sProviderReference">Provider approval / account reference</label><input id="sProviderReference" maxlength="300"></div>
   <div class="field full"><label><input id="sFreeParity" type="checkbox" style="width:auto;margin-right:8px"> Free and paid entries have equal chance and shared draw eligibility (reviewed)</label></div>
   <div class="field"><label><input id="sPrivacyReady" type="checkbox" style="width:auto;margin-right:8px"> Privacy information reviewed</label></div>
   <div class="field"><label><input id="sComplaintsReady" type="checkbox" style="width:auto;margin-right:8px"> Complaints process ready</label></div>
   <div class="field"><label><input id="sProtectionReady" type="checkbox" style="width:auto;margin-right:8px"> Player-protection controls ready</label></div>
   <div class="field"><label><input id="sPrizeFunding" type="checkbox" style="width:auto;margin-right:8px"> Prize funding confirmed</label></div>
   <div class="field full"><h3>Standard customer policies</h3><p class="small">These are drafts for professional review. Do not treat them as approved legal wording.</p></div>
   <div class="field full"><label for="sWinnerTerms">Winner contact, verification and prize-payment timetable</label><textarea id="sWinnerTerms" maxlength="3000"></textarea></div>
   <div class="field full"><label for="sRefundPolicy">Refund and payment-dispute policy</label><textarea id="sRefundPolicy" maxlength="3000"></textarea></div>
   <div class="field full"><label for="sCancellationPolicy">Cancellation and technical-failure policy</label><textarea id="sCancellationPolicy" maxlength="3000"></textarea></div>
   <div class="field full"><label for="sComplaintsProcess">Complaints process and contact details</label><textarea id="sComplaintsProcess" maxlength="3000"></textarea></div>
   <div class="field full"><label for="sPrivacyUrl">Approved privacy notice URL</label><input id="sPrivacyUrl" type="url" maxlength="500" placeholder="https://"></div>
  </div>
  <div class="actions"><button class="btn primary" type="submit" id="saveSettings">Save owner settings</button><span id="settingsMessage" role="status"></span></div>
 </form>
 <div class="panel" id="launchPanel">
  <div class="panel-head"><div><h2>Website launch control</h2><p class="small">The public website stays in setup mode until you deliberately launch it here.</p></div><span class="pill draft" id="launchModeBadge">SETUP MODE</span></div>
  <div id="launchStatus" class="notice">Loading launch readiness…</div>
  <h3>Before going live, confirm each item is complete</h3>
  <div class="form-grid" id="launchChecklist">
   <div class="field full"><label><input type="checkbox" data-launch-check="legal_review" style="width:auto;margin-right:8px"> Legal review completed; competition structure and rules approved.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="business_registered" style="width:auto;margin-right:8px"> Business registration, banking and required tax arrangements completed.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="payment_approval" style="width:auto;margin-right:8px"> Specialist payment provider has approved this exact business model in writing and checkout has been tested.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="email_verified" style="width:auto;margin-right:8px"> Customer email sending domain is verified and transactional emails have been tested.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="terms_privacy" style="width:auto;margin-right:8px"> Terms, privacy, cookies and free-entry route information are published and reviewed.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="age_controls" style="width:auto;margin-right:8px"> Age and eligibility checks are implemented and tested.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="customer_protection" style="width:auto;margin-right:8px"> Spend limits, customer pauses/self-exclusion and complaints handling are ready.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="draw_testing" style="width:auto;margin-right:8px"> Entry allocation, free-entry parity, draw records and winner workflow have passed end-to-end tests.</label></div>
   <div class="field full"><label><input type="checkbox" data-launch-check="security_backup" style="width:auto;margin-right:8px"> Security review, access controls and database backup/recovery checks completed.</label></div>
  </div>
  <div class="actions"><button class="btn" id="saveLaunchChecklist">Save checklist</button><button class="btn primary" id="goLiveButton" disabled>Make Website Live</button><button class="btn danger" id="maintenanceButton">Switch to maintenance mode</button></div>
  <p class="small">These boxes are your confirmation that each requirement is genuinely complete; this dashboard does not independently certify legal or provider approval. You can return the site to maintenance mode at any time.</p>
  <div id="launchMessage" role="status" class="small"></div>
 </div>
 <div class="panel"><h2>Admin access</h2><p>Your login secrets remain in Cloudflare and are not displayed here.</p><button class="btn" id="settingsLogout">Sign out securely</button></div>
 <div class="panel"><h2>Integrations still to connect</h2><p>Payment provider, verified orders and ticket allocation, customer emails, refunds, auditable draws, and automated accounting are not active yet.</p></div>
</section>
<footer>PAWS &amp; PRIZES · PRIVATE ADMINISTRATION · Keep your login details secure.</footer>
</main></div>
<script>
(function(){
  function openDashboardSection(name, updateHash){
    if(!name) return;
    var target=document.getElementById("view-"+name);
    if(!target) return;
    var sections=document.querySelectorAll("main section[id^='view-']");
    for(var i=0;i<sections.length;i++){
      sections[i].classList.toggle("hidden",sections[i]!==target);
    }
    var links=document.querySelectorAll(".nav[data-view]");
    for(var j=0;j<links.length;j++){
      var active=links[j].getAttribute("data-view")===name;
      links[j].classList.toggle("active",active);
      if(active) links[j].setAttribute("aria-current","page");
      else links[j].removeAttribute("aria-current");
    }
    if(updateHash){
      var next="#view-"+encodeURIComponent(name);
      if(location.hash!==next) history.pushState(null,"",next);
    }
    window.scrollTo(0,0);
  }
  document.addEventListener("click",function(event){
    var link=event.target&&event.target.closest
      ?event.target.closest(".nav[data-view], [data-goto]"):null;
    if(!link) return;
    var name=link.getAttribute("data-view")||link.getAttribute("data-goto");
    if(document.getElementById("view-"+name)){
      event.preventDefault();
      openDashboardSection(name,true);
    }
  });
  window.addEventListener("popstate",function(){
    var name=(location.hash||"").replace(/^#view-/,"");
    if(name) openDashboardSection(decodeURIComponent(name),false);
    else openDashboardSection("overview",false);
  });
  var initial=(location.hash||"").replace(/^#view-/,"");
  if(initial) openDashboardSection(decodeURIComponent(initial),false);
  else openDashboardSection("overview",false);
})();
</script>
<script>
/* Surface dashboard JavaScript failures so admin features can be repaired precisely. */
(function(){
  function report(message){
    var target=document.getElementById("loadMessage");
    if(target){target.textContent="Admin script error: "+message;target.className="notice error";}
    console.error("Paws & Prizes admin script error:",message);
  }
  window.addEventListener("error",function(event){
    report((event.message||"Script failed")+" ("+(event.filename||"admin")+(event.lineno?":"+event.lineno:"")+")");
  });
  window.addEventListener("unhandledrejection",function(event){
    var reason=event.reason;
    report(reason&&reason.message?reason.message:String(reason||"Unknown async error"));
  });
})();
</script>
<script>
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(n)||0);
const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = value => Number(value)||0;
let competitions=[],transactions=[],applications=[],orders=[],payouts=[],activity=[],potMovements=[],staffMembers=[],payrollEntries=[],winnerRecords=[],fundPayments=[],ticketEntries=[],postalEntries=[],drawRecords=[],testMembers=[],testInvites=[],privacyRequests=[],socialPosts=[],siteContent={},ownerSettings={paw_fund_percent:"5",default_ticket_price:"1.99",default_ticket_quantity:"1000"};
let currentView="overview";

// Cache short-lived Admin HQ reads to avoid duplicate D1-backed requests on tab changes.
// Any mutation clears the cache before and after the write; in-flight stale reads are discarded.
const adminReadCache=new Map();
const ADMIN_READ_CACHE_MS=30000;
let adminCacheEpoch=0;
let adminWritesInFlight=0;
async function api(path, options={}) {
 const method=String(options.method||"GET").toUpperCase();
 const cacheKey=path;
 if(method==="GET" && path!=="/api/admin/session" && adminWritesInFlight===0){
  const cached=adminReadCache.get(cacheKey);
  if(cached && Date.now()-cached.time<ADMIN_READ_CACHE_MS) return cached.data;
  if(cached) adminReadCache.delete(cacheKey);
 }
 const requestEpoch=adminCacheEpoch;
 if(method!=="GET"){
  adminCacheEpoch++;
  adminWritesInFlight++;
  adminReadCache.clear();
 }
 try{
  const response=await fetch(path,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
  let data;
  try{data=await response.json()}catch{data={error:"The server returned an unreadable response."}}
  if(response.status===401 && path!=="/api/admin/session"){location.replace("/admin/login");throw new Error("Please sign in again.")}
  if(!response.ok)throw new Error(data.error||"Request failed ("+response.status+").");
  if(method==="GET" && path!=="/api/admin/session" && adminWritesInFlight===0 && requestEpoch===adminCacheEpoch){
   adminReadCache.set(cacheKey,{time:Date.now(),data});
  }
  return data;
 }finally{
  if(method!=="GET"){
   adminWritesInFlight--;
   adminCacheEpoch++;
   adminReadCache.clear();
  }
 }
}
function setMessage(id,text,good=false){$(id).textContent=text;$(id).className=good?"good":"error"}
function statusPill(status){return '<span class="pill '+esc(status)+'">'+esc(status||"draft")+'</span>'}
function showView(name){
 currentView=name;
 document.querySelectorAll("main section").forEach(s=>s.classList.add("hidden"));
 $("view-"+name).classList.remove("hidden");
 document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));

function compTable(items,compact=false){
 if(!items.length)return '<div class="empty">No competitions yet. Create your first competition to get started.</div>';
 return '<table><thead><tr><th>Competition</th><th>Status</th><th>Tickets sold</th><th>Remaining</th><th>Turnover estimate</th>'+(compact?'':'<th>Closing date</th><th>Actions</th>')+'</tr></thead><tbody>'+
 items.map(c=>{
 const sold=num(c.tickets_sold),qty=num(c.ticket_quantity),remaining=Math.max(0,qty-sold);
 return '<tr><td><strong>'+esc(c.title)+'</strong><div class="small">ID '+esc(c.id)+'</div></td><td>'+statusPill(c.status)+'</td><td>'+sold.toLocaleString("en-GB")+'<div class="progress"><span style="width:'+Math.min(100,qty?sold/qty*100:0)+'%"></span></div><span class="small">'+(qty?Math.round(sold/qty*100):0)+'% sold</span></td><td>'+remaining.toLocaleString("en-GB")+'</td><td>'+money(sold*num(c.ticket_price))+'</td>'+(compact?'':'<td>'+esc(c.closing_date||"—")+'</td><td><button class="btn" data-edit="'+c.id+'">Edit</button> <button class="btn" data-duplicate="'+c.id+'">Duplicate</button> <button class="btn danger" data-delete="'+c.id+'">Delete</button></td>')+'</tr>';
 }).join("")+'</tbody></table>';
}
function transactionTable(items){
 if(!items.length)return '<div class="empty">No finance transactions recorded yet.</div>';
 return '<table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Competition</th><th>Amount</th><th></th></tr></thead><tbody>'+
 items.map(t=>'<tr><td>'+esc(t.transaction_date)+'</td><td>'+esc(t.type)+'</td><td>'+esc(t.category)+'</td><td>'+esc(t.description)+'</td><td>'+esc(t.competition_id||"—")+'</td><td>'+money(t.amount)+'</td><td><button class="btn danger" data-txdelete="'+t.id+'">Delete</button></td></tr>').join("")+'</tbody></table>';
}
function renderFundPayments(){
 const approved=applications.filter(a=>["approved","paid"].includes(a.status));
 const select=$("fpApplication"),previous=select.value;
 select.innerHTML='<option value="">Choose an approved application</option>'+approved.map(a=>'<option value="'+a.id+'">#'+a.id+' · '+esc(a.applicant_name)+' · Award '+money(a.award_amount)+'</option>').join("");select.value=previous;
 const paidByApp={};fundPayments.forEach(p=>paidByApp[p.application_id]=(paidByApp[p.application_id]||0)+num(p.amount));
 const totalAward=approved.reduce((n,a)=>n+num(a.award_amount),0),totalPaid=approved.reduce((n,a)=>n+(paidByApp[a.id]||0),0),remaining=Math.max(0,totalAward-totalPaid);
 $("fundPaymentSummary").innerHTML=[["Approved awards",totalAward],["Payments recorded",totalPaid],["Award balance remaining",remaining]].map(([label,v])=>'<div class="card"><div class="metric-label">'+label+'</div><div class="metric">'+money(v)+'</div></div>').join("");
 $("fundPaymentTable").innerHTML=fundPayments.length?'<table><thead><tr><th>Date</th><th>Applicant / application</th><th>Paid</th><th>Reference</th><th>Notes</th></tr></thead><tbody>'+fundPayments.map(p=>'<tr><td>'+esc(p.payment_date)+'</td><td>'+esc(applications.find(a=>String(a.id)===String(p.application_id))?.applicant_name||("Application #"+p.application_id))+'<div class="small">Application #'+p.application_id+'</div></td><td>'+money(p.amount)+'</td><td>'+esc(p.payment_reference||"—")+'</td><td>'+esc(p.notes||"—")+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">No award payments recorded yet.</div>';
}
function applicationTable(items){
 if(!items.length)return '<div class="empty">No applications recorded. The public form is closed until you open it in Owner settings.</div>';
 return '<table><thead><tr><th>Applicant &amp; details</th><th>Requested</th><th>Status &amp; award</th><th>Admin notes</th><th>Save</th></tr></thead><tbody>'+
 items.map(a=>'<tr><td><strong>'+esc(a.applicant_name)+'</strong><div class="small">'+esc(a.contact_email||"")+'</div><div class="small">Application #'+a.id+' · '+esc(a.created_at||"")+'</div><details style="margin-top:8px"><summary>Pet, vet and request details</summary><div class="small" style="white-space:pre-wrap;max-width:420px;margin-top:8px"><strong>Pet details</strong>\n'+esc(a.animal_details||"Not supplied")+'\n\n<strong>Request and veterinary practice</strong>\n'+esc(a.application_details||"Not supplied")+'</div></details></td><td>'+money(a.requested_amount)+'</td><td><select data-appstatus="'+a.id+'">'+["new","under_review","awaiting_information","approved","declined","paid"].map(s=>'<option value="'+s+'" '+(s===a.status?'selected':'')+'>'+s.replace("_"," ")+'</option>').join("")+'</select><label> Award amount (£)</label><input data-appaward="'+a.id+'" type="number" min="0" step=".01" value="'+num(a.award_amount)+'"></td><td><textarea data-appnotes="'+a.id+'">'+esc(a.admin_notes||"")+'</textarea></td><td><button class="btn" data-appsave="'+a.id+'">Save</button></td></tr>').join("")+'</tbody></table>';
}
function renderHealth(){
 const issues=[];
 const today=new Date();today.setHours(0,0,0,0);
 competitions.forEach(c=>{
  const label=c.title||("Competition #"+c.id);
  if(!String(c.description||"").trim())issues.push(["warning",label,"Add a clear competition description."]);
  if(!String(c.image_url||"").trim())issues.push(["warning",label,"Add a main competition image."]);
  if(!String(c.rules||"").trim())issues.push(["warning",label,"Add and review the competition rules before publishing."]);
  if(c.closing_date){const d=new Date(c.closing_date);if(!Number.isNaN(d.getTime())&&d<today&&c.status==="live")issues.push(["urgent",label,"The closing date has passed but this competition is still marked live."])}
  if(num(c.tickets_sold)>num(c.ticket_quantity))issues.push(["urgent",label,"Recorded tickets sold exceed the ticket quantity."]);
  if(c.status==="live"&&(!c.start_date||!c.closing_date))issues.push(["warning",label,"Check that start and closing dates are set."]);
 });
 const awaiting=orders.filter(o=>["awaiting_payment","manual_check"].includes(o.status));
 if(awaiting.length)issues.push(["warning","Customer orders",awaiting.length+" order record(s) still need payment review or a status update."]);
 const fundPercent=num(ownerSettings.paw_fund_percent??5);
 const income=transactions.filter(t=>t.type==="income").reduce((n,t)=>n+num(t.amount),0);
 const expenses=transactions.filter(t=>t.type==="expense").reduce((n,t)=>n+num(t.amount),0);
 const afterTax=Math.max(0,income-expenses)*(1-num(ownerSettings.corporation_tax_reserve_percent??0)/100);
 const estimated=afterTax*fundPercent/100;
 const fundPaid=transactions.filter(t=>t.type==="expense"&&String(t.category).toLowerCase()==="paw fund payment").reduce((n,t)=>n+num(t.amount),0);
 if(estimated>fundPaid)issues.push(["info","Paw Fund", "Estimated allocation is "+money(estimated)+". Recorded Paw Fund payments are "+money(fundPaid)+". Check whether a transfer is due and record it only once made."]);
 if(!transactions.length)issues.push(["warning","Finances","No finance transactions are recorded. Enter costs and income, then reconcile against actual provider and bank records."]);
 else issues.push(["info","Finance reconciliation","Check that all income, fees, refunds and expenses match your payment provider and bank statements."]);
 if(!competitions.length)issues.push(["info","Launch preparation","No competitions have been created yet."]);
 const urgent=issues.filter(x=>x[0]==="urgent").length;
 const warning=issues.filter(x=>x[0]==="warning").length;
 $("healthSummary").innerHTML='<div class="card"><div class="metric-label">Items to review</div><div class="metric">'+issues.length+'</div></div><div class="card"><div class="metric-label">Urgent</div><div class="metric">'+urgent+'</div></div><div class="card"><div class="metric-label">Warnings</div><div class="metric">'+warning+'</div></div><div class="card"><div class="metric-label">Informational</div><div class="metric">'+(issues.length-urgent-warning)+'</div></div>';
 $("healthItems").innerHTML=issues.length?'<table><thead><tr><th>Priority</th><th>Area</th><th>What to check</th></tr></thead><tbody>'+issues.map(x=>'<tr><td><strong>'+({urgent:"Urgent",warning:"Review",info:"Info"}[x[0]])+'</strong></td><td>'+esc(x[1])+'</td><td>'+esc(x[2])+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">No checklist issues detected in the records currently loaded. This is not a guarantee that the business is ready to launch.</div>';
}
function renderActivity(){
 const target=$("activityTable");
 if(!activity.length){target.innerHTML='<div class="empty">No activity has been recorded yet.</div>';return}
 target.innerHTML='<table><thead><tr><th>When</th><th>Action</th><th>Details</th></tr></thead><tbody>'+activity.map(item=>'<tr><td>'+esc(item.created_at)+'</td><td><strong>'+esc(item.action)+'</strong></td><td>'+esc(item.details||"—")+'</td></tr>').join("")+'</tbody></table>';
}
function renderTicketOperations(){
 const options=competitions.map(c=>'<option value="'+c.id+'">'+esc(c.title)+' · #'+c.id+'</option>').join("");
 const a=$("teCompetition"),av=a.value;a.innerHTML='<option value="">Choose competition</option>'+options;a.value=av;
 const pe=$("peCompetition"),pev=pe.value;pe.innerHTML='<option value="">Choose competition</option>'+competitions.filter(c=>c.status==="live").map(c=>'<option value="'+c.id+'">'+esc(c.title)+' · #'+c.id+'</option>').join("");pe.value=pev;
 const available=competitions.filter(c=>c.status==="closed"&&!drawRecords.some(d=>Number(d.competition_id)===Number(c.id)));
 const b=$("dCompetition"),bv=b.value;b.innerHTML='<option value="">Choose closed competition</option>'+available.map(c=>'<option value="'+c.id+'">'+esc(c.title)+' · #'+c.id+'</option>').join("");b.value=bv;
 const counts={};ticketEntries.forEach(e=>{if(e.entry_status==="eligible")counts[e.competition_id]=(counts[e.competition_id]||0)+1});
 $("ticketTable").innerHTML='<table><thead><tr><th>Competition</th><th>Status</th><th>Capacity</th><th>Eligible entries</th><th>Draw</th></tr></thead><tbody>'+competitions.map(c=>{const d=drawRecords.find(x=>Number(x.competition_id)===Number(c.id));return '<tr><td>'+esc(c.title)+' · #'+c.id+'</td><td>'+statusPill(c.status)+'</td><td>'+num(c.ticket_quantity)+'</td><td>'+ (counts[c.id]||0)+'</td><td>'+(d?'Draw #'+d.id:c.status==="closed"?"Ready":"Not closed")+'</td></tr>'}).join("")+'</tbody></table>';
 $("ticketTable").innerHTML+='<h3>Individual ticket register</h3>'+(ticketEntries.length?'<table><thead><tr><th>Ticket / competition</th><th>Customer</th><th>Source / order</th><th>Eligibility</th><th>Save</th></tr></thead><tbody>'+ticketEntries.map(e=>'<tr><td>#'+e.ticket_number+' · '+esc(competitions.find(c=>Number(c.id)===Number(e.competition_id))?.title||("Competition #"+e.competition_id))+'<div class="small">Entry #'+e.id+'</div></td><td>'+esc(e.customer_name)+'<div class="small">'+esc(e.customer_email)+'</div></td><td>'+(e.entry_source==="postal_free"?"Free postal":"Paid")+" · "+esc(e.order_reference||"—")+'</td><td><select data-ticketstatus="'+e.id+'">'+[['eligible','Eligible'],['void','Void'],['refunded','Refunded']].map(([v,l])=>'<option value="'+v+'" '+(e.entry_status===v?'selected':'')+'>'+l+'</option>').join("")+'</select></td><td><button class="btn" data-ticketsave="'+e.id+'">Save</button></td></tr>').join("")+'</tbody></table>':'<div class="empty">No ticket entries recorded yet.</div>');
 $("postalEntryTable").innerHTML=postalEntries.length?'<table><thead><tr><th>Submission</th><th>Entrant</th><th>Received</th><th>Status / ticket</th><th>Review</th></tr></thead><tbody>'+postalEntries.map(p=>'<tr><td>#'+p.id+' · '+esc(p.competition_name)+'</td><td><strong>'+esc(p.full_name)+'</strong><div class="small">'+esc(p.email)+'</div><div class="small">DOB: '+esc(p.date_of_birth)+'</div><div class="small">'+esc(p.postal_address)+'</div><div class="small">'+esc(p.phone||"")+'</div></td><td>'+esc(p.received_at)+'</td><td>'+statusPill(p.status)+(p.ticket_number?' · Ticket #'+p.ticket_number:'')+(p.rejection_reason?'<div class="small">'+esc(p.rejection_reason)+'</div>':'')+'</td><td>'+(p.status==="pending"?'<button class="btn" data-postal-approve="'+p.id+'">Approve &amp; allocate</button> <button class="btn danger" data-postal-reject="'+p.id+'">Reject</button>':'Reviewed '+esc(p.reviewed_at||""))+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">No postal submissions recorded.</div>';
 $("drawResults").innerHTML=drawRecords.map(d=>{let w=[];try{w=JSON.parse(d.results_json)}catch{}return '<div class="notice"><strong>Draw #'+d.id+' · '+esc(competitions.find(c=>Number(c.id)===Number(d.competition_id))?.title||"Competition")+'</strong><div class="small">'+d.entries_count+' entries · SHA-256 '+esc(d.entries_hash)+'</div>'+w.map(x=>'<p>'+esc(x.emoji)+' Rank '+x.rank+': <strong>'+esc(x.customer_name)+'</strong> · Ticket #'+x.ticket_number+' · '+esc(x.label)+'</p>').join("")+'</div>'}).join("")||'<div class="empty">No draws recorded.</div>';
}
function renderWinners(){
 const compOptions=competitions.map(c=>'<option value="'+c.id+'">'+esc(c.title)+' · #'+c.id+'</option>').join("");
 const select=$("wCompetition"),selected=select.value;
 select.innerHTML='<option value="">Choose a competition</option>'+compOptions;select.value=selected;
 $("winnerTable").innerHTML=winnerRecords.length?'<table><thead><tr><th>Winner / competition</th><th>Draw date</th><th>Verification</th><th>Contact</th><th>Prize fulfilment</th><th>Reference / notes</th><th>Save</th></tr></thead><tbody>'+winnerRecords.map(w=>'<tr><td><strong>'+esc(w.winner_name)+'</strong><div class="small">'+esc(w.winner_email||"")+'</div><div class="small">'+esc(competitions.find(c=>String(c.id)===String(w.competition_id))?.title||("Competition #"+w.competition_id))+'</div><div class="small">Winner record #'+w.id+'</div></td><td>'+esc(w.draw_date)+'</td><td><select data-wverify="'+w.id+'">'+[['pending','Pending'],['verified','Verified'],['issue','Issue to resolve']].map(([v,l])=>'<option value="'+v+'" '+(w.verification_status===v?'selected':'')+'>'+l+'</option>').join("")+'</select></td><td><select data-wcontact="'+w.id+'">'+[['not_contacted','Not contacted'],['contacted','Contacted'],['responded','Responded']].map(([v,l])=>'<option value="'+v+'" '+(w.contact_status===v?'selected':'')+'>'+l+'</option>').join("")+'</select></td><td><select data-wprize="'+w.id+'">'+[['not_started','Not started'],['purchasing','Purchasing'],['ready','Ready'],['dispatched','Dispatched'],['delivered','Delivered'],['collected','Collected'],['issue','Issue to resolve']].map(([v,l])=>'<option value="'+v+'" '+(w.prize_status===v?'selected':'')+'>'+l+'</option>').join("")+'</select></td><td><input data-wtracking="'+w.id+'" maxlength="200" value="'+esc(w.dispatch_reference||"")+'" placeholder="Tracking / collection ref"><textarea data-wnotes="'+w.id+'" maxlength="3000">'+esc(w.admin_notes||"")+'</textarea></td><td><button class="btn" data-winnersave="'+w.id+'">Save updates</button></td></tr>').join("")+'</tbody></table>':'<div class="empty">No winner records yet.</div>';
}
function renderPeople(){
 const total=e=>num(e.gross_amount)+num(e.employer_cost)+num(e.pension_amount);
 $("staffTable").innerHTML=staffMembers.length?'<table><thead><tr><th>Name</th><th>Role</th><th>Type</th><th>Pay basis / rate</th><th>Status</th><th>Notes</th></tr></thead><tbody>'+staffMembers.map(p=>'<tr><td><strong>'+esc(p.full_name)+'</strong><div class="small">#'+p.id+'</div></td><td>'+esc(p.role_title||"—")+'</td><td>'+esc(p.worker_type)+'</td><td>'+esc(p.pay_basis.replace("_"," "))+' · '+money(p.rate_amount)+'</td><td><select data-staff-status="'+p.id+'"><option value="active" '+(p.status==="active"?"selected":"")+'>Active</option><option value="inactive" '+(p.status==="inactive"?"selected":"")+'>Inactive</option></select> <button class="btn" data-staff-save="'+p.id+'">Save</button></td><td>'+esc(p.notes||"—")+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">No people added yet.</div>';
 const select=$("payStaff"),selected=select.value;
 select.innerHTML='<option value="">Choose a person</option>'+staffMembers.map(p=>'<option value="'+p.id+'">'+esc(p.full_name)+' · '+esc(p.worker_type)+'</option>').join('');select.value=selected;
 $("payPlannedTotal").textContent=money(payrollEntries.filter(e=>e.status==="planned").reduce((n,e)=>n+total(e),0));
 $("payPaidTotal").textContent=money(payrollEntries.filter(e=>e.status==="paid").reduce((n,e)=>n+total(e),0));
 $("payrollTable").innerHTML=payrollEntries.length?'<table><thead><tr><th>Person</th><th>Period</th><th>Payment date</th><th>Gross / fee</th><th>Employer costs</th><th>Pension</th><th>Total cost</th><th>Status</th><th>Notes</th></tr></thead><tbody>'+payrollEntries.map(e=>'<tr><td>'+esc(staffMembers.find(p=>String(p.id)===String(e.staff_id))?.full_name||("Person #"+e.staff_id))+'</td><td>'+esc(e.pay_period)+'</td><td>'+esc(e.payment_date)+'</td><td>'+money(e.gross_amount)+'</td><td>'+money(e.employer_cost)+'</td><td>'+money(e.pension_amount)+'</td><td><strong>'+money(total(e))+'</strong></td><td>'+statusPill(e.status)+'</td><td>'+esc(e.notes||"—")+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">No pay records yet.</div>';
}
function renderPayouts(){
 const counts={auto_queue:0,manual_review:0,approved:0,processing:0,paid:0,rejected:0};payouts.forEach(p=>{if(counts[p.status]!==undefined)counts[p.status]++});
 $("payoutSummary").innerHTML=[["Automatic queue",counts.auto_queue],["Manual review",counts.manual_review],["Approved",counts.approved],["Processing",counts.processing],["Paid",counts.paid]].map(([k,v])=>'<div class="card"><div class="metric-label">'+k+'</div><div class="metric">'+v+'</div></div>').join("");
 $("payoutTable").innerHTML=payouts.length?'<table><thead><tr><th>Customer</th><th>Amount</th><th>Route / status</th><th>Payment reference</th><th>Private notes</th><th>Update</th></tr></thead><tbody>'+payouts.map(p=>'<tr><td><strong>'+esc(p.customer_name)+'</strong><div class="small">'+esc(p.customer_email)+'</div><div class="small">Request #'+p.id+' · '+esc(p.requested_date)+'</div></td><td>'+money(p.amount)+'</td><td><strong>'+(num(p.amount)>1000?'MANUAL — over £1,000':'Automatic queue — £1,000 or less')+'</strong><div><select data-payout-status="'+p.id+'">'+[['auto_queue','Automatic queue'],['manual_review','Manual review'],['approved','Approved'],['processing','Processing'],['paid','Paid'],['rejected','Rejected']].map(([v,l])=>'<option value="'+v+'" '+(p.status===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div></td><td><input data-payout-ref="'+p.id+'" maxlength="200" value="'+esc(p.payment_reference||'')+'"></td><td><textarea data-payout-notes="'+p.id+'">'+esc(p.admin_notes||'')+'</textarea></td><td><button class="btn" data-payout-save="'+p.id+'">Save</button></td></tr>').join('')+'</tbody></table>':'<div class="empty">No cash withdrawal requests recorded yet.</div>';
}
function renderTestInvites(){
 const target=$("testInvitesTable");if(!target)return;
 target.innerHTML=testInvites.length?
  '<h3>Recent invitations</h3><table><thead><tr><th>Email</th><th>Status</th><th>Expires</th><th>Action</th></tr></thead><tbody>'+
  testInvites.map(inv=>{const status=inv.used_at?"Used":inv.revoked_at?"Revoked":Number(inv.expires_at)<=Math.floor(Date.now()/1000)?"Expired":"Awaiting registration";return '<tr><td>'+esc(inv.email)+'</td><td>'+statusPill(status)+'</td><td>'+esc(new Date(Number(inv.expires_at)*1000).toLocaleString("en-GB"))+'</td><td>'+(!inv.used_at&&!inv.revoked_at&&Number(inv.expires_at)>Math.floor(Date.now()/1000)?'<button class="btn" type="button" data-test-invite-revoke="'+inv.id+'">Revoke</button>':'—')+'</td></tr>';}).join("")+
  '</tbody></table>':'<div class="empty">No personal invitations created yet.</div>';
}
function renderPrivacyRequests(){
 const count=$("privacyRequestCount"),target=$("privacyRequestsTable");if(!count||!target)return;
 count.textContent=privacyRequests.length+" requests";
 if(!privacyRequests.length){target.innerHTML='<div class="empty">No customer privacy requests have been received.</div>';return;}
 const labels={access:"Access",rectification:"Correction",erasure:"Deletion",restriction:"Restriction",portability:"Portability",objection:"Objection"};
 const statuses=[["received","Received"],["in_review","In review"],["awaiting_customer","Awaiting customer"],["completed","Completed"],["declined","Declined"]];
 target.innerHTML='<div class="notice">Customer-facing responses are visible in the customer account. Staff notes remain private to admins.</div><table><thead><tr><th>Customer / request</th><th>Customer details</th><th>Status</th><th>Customer response</th><th>Private staff notes</th><th>Update</th></tr></thead><tbody>'+
 privacyRequests.map(r=>'<tr><td><strong>'+esc(r.display_name||"Customer")+'</strong><div class="small">'+esc(r.email_normalized||"")+'</div><div class="small">Request #'+Number(r.id)+' · '+esc(labels[r.request_type]||r.request_type)+'</div><div class="small">Received '+esc(r.received_at||"")+'</div><button class="btn" type="button" data-privacy-export="'+r.id+'">Export identity data</button></td><td style="min-width:180px;white-space:pre-wrap">'+esc(r.customer_message||"No extra details supplied.")+'</td><td><select data-privacy-status="'+r.id+'">'+statuses.map(([v,l])=>'<option value="'+v+'" '+(r.status===v?'selected':'')+'>'+l+'</option>').join("")+'</select></td><td><textarea data-privacy-response="'+r.id+'" maxlength="2000" rows="3" placeholder="Response shown to the customer">'+esc(r.admin_response||"")+'</textarea></td><td><textarea data-privacy-notes="'+r.id+'" maxlength="2000" rows="3" placeholder="Admin-only notes">'+esc(r.restricted_staff_notes||"")+'</textarea></td><td><button class="btn primary" type="button" data-privacy-save="'+r.id+'">Save update</button></td></tr>').join("")+'</tbody></table>';
}
function renderTestMembers(){
 const count=$("testMemberCount"),target=$("testMembersTable");
 if(!count||!target)return;
 count.textContent=testMembers.length+" registered";
 target.innerHTML=testMembers.length?
  '<div class="notice">Practice balances only. Top-ups and resets change fictional demo credit and never move real money.</div><table><thead><tr><th>Member</th><th>Email</th><th>Status</th><th>Demo balance</th><th>Practice activity</th><th>Owner controls</th><th>Registered / last sign-in</th></tr></thead><tbody>'+
  testMembers.map(m=>'<tr><td><strong>'+esc(m.display_name||"—")+'</strong><div class="small">Member #'+esc(m.id)+'</div></td><td>'+esc(m.email||"—")+'</td><td>'+statusPill(m.status||"active")+'</td><td><strong>'+money(Number(m.balance_pence||0)/100)+'</strong></td><td>'+Number(m.practice_orders||0)+' orders · '+Number(m.practice_tickets||0)+' tickets<div class="small">Spent: '+money(Number(m.practice_spend_pence||0)/100)+'</div></td><td><div style="display:flex;gap:6px;min-width:190px"><input data-test-wallet-amount="'+m.id+'" type="number" min="1" max="1000" step=".01" value="25" aria-label="Demo credit pounds" style="width:88px;padding:8px"><button class="btn" type="button" data-test-wallet-credit="'+m.id+'">Add £</button></div><button class="btn" type="button" data-test-wallet-reset="'+m.id+'">Reset to £0</button></td><td>'+esc(m.created_at||"—")+'<div class="small">Last sign-in: '+esc(m.last_login_at||"Not yet")+'</div></td></tr>').join("")+
  '</tbody></table>':'<div class="empty">No founding members have registered yet. Once invited testers create accounts, they will appear here.</div>';
}
function renderOrders(){
 const list=$("ordersTable"), query=String($("orderSearch")?.value||"").trim().toLowerCase();
 const byEmail=new Map();
 orders.forEach(o=>{
  const email=String(o.customer_email||"").trim().toLowerCase();
  const key=email||("order-"+o.id);
  const item=byEmail.get(key)||{name:o.customer_name||"Unknown",email:o.customer_email||"",count:0,total:0,latest:o.created_at||""};
  item.count++;item.total+=num(o.amount);
  if(String(o.created_at||"")>String(item.latest||"")){item.latest=o.created_at||"";item.name=o.customer_name||item.name}
  byEmail.set(key,item);
 });
 const customers=[...byEmail.values()].sort((a,b)=>b.count-a.count);
 $("customerSummary").innerHTML=[
  ["Customers recorded",customers.length],
  ["Order records",orders.length],
  ["Recorded order value",money(orders.reduce((n,o)=>n+num(o.amount),0))],
  ["Awaiting review",orders.filter(o=>["awaiting_payment","manual_check"].includes(o.status)).length]
 ].map(([label,value])=>'<div class="card"><div class="metric-label">'+label+'</div><div class="metric">'+value+'</div></div>').join("");
 $("customersTable").innerHTML=customers.length?
  '<table><thead><tr><th>Customer</th><th>Email</th><th>Order records</th><th>Recorded value</th><th>Latest record</th></tr></thead><tbody>'+
  customers.map(c=>'<tr><td><strong>'+esc(c.name)+'</strong></td><td>'+esc(c.email||"—")+'</td><td>'+c.count+'</td><td>'+money(c.total)+'</td><td>'+esc(c.latest||"—")+'</td></tr>').join("")+
  '</tbody></table>':'<div class="empty">No customers recorded yet. Customers appear here when an order record is saved.</div>';
 const filtered=orders.filter(o=>{
  const comp=competitions.find(c=>String(c.id)===String(o.competition_id));
  const hay=[o.customer_name,o.customer_email,o.order_reference,o.payment_reference,o.admin_notes,comp?.title,o.id].join(" ").toLowerCase();
  return !query||hay.includes(query);
 });
 $("orderCount").textContent=filtered.length+" of "+orders.length+" records";
 if(!filtered.length){list.innerHTML='<div class="empty">'+(orders.length?'No orders match that search.':'No customer or order records yet.')+'</div>';}
 else list.innerHTML='<table><thead><tr><th>Customer</th><th>Competition</th><th>Amount</th><th>Status</th><th>Reference / notes</th><th>Added</th></tr></thead><tbody>'+
 filtered.map(o=>'<tr><td><strong>'+esc(o.customer_name)+'</strong><div class="small">'+esc(o.customer_email)+'</div><div class="small">Order #'+o.id+'</div></td><td>'+esc(competitions.find(c=>String(c.id)===String(o.competition_id))?.title|| (o.competition_id?'Competition #'+o.competition_id:'—'))+'</td><td>'+money(o.amount)+'</td><td><select data-order-status="'+o.id+'">'+[['awaiting_payment','Awaiting payment'],['manual_check','Needs manual check'],['cancelled','Cancelled'],['refunded_manual','Refund recorded manually']].map(([v,l])=>'<option value="'+v+'" '+(o.status===v?'selected':'')+'>'+l+'</option>').join('')+'</select><button class="btn" data-order-save="'+o.id+'">Update</button></td><td>'+esc(o.order_reference||'—')+'<div class="small">'+esc(o.payment_reference||'')+'</div><div class="small">'+esc(o.admin_notes||'')+'</div></td><td>'+esc(o.created_at||'')+'</td></tr>').join('')+'</tbody></table>';
 const select=$("oCompetition"), current=select.value;
 select.innerHTML='<option value="">No competition selected</option>'+competitions.map(c=>'<option value="'+c.id+'">'+esc(c.title)+' (#'+c.id+')</option>').join('');
 select.value=current;
}

function prizeCommitmentData(){
 return competitions.map(c=>{
  const paid=transactions.filter(t=>t.type==="expense"&&String(t.category).toLowerCase()==="prize cost"&&String(t.competition_id)===String(c.id)).reduce((n,t)=>n+num(t.amount),0);
  const planned=num(c.prize_value),isDraft=c.status==="draft";
  return {competition:c,planned,paid,outstanding:isDraft?0:Math.max(0,planned-paid),isDraft};
 });
}
const POT_NAMES={prize:"Prize reserve",vat:"VAT reserve",operating:"Operating expenses",payroll:"Staff and payroll",corporation_tax:"Corporation tax",paw_fund:"Paw Fund",retained_profit:"Remaining company funds"};
function renderPotLedger(){
 const keys=Object.keys(POT_NAMES);
 const balances=Object.fromEntries(keys.map(k=>[k,0]));
 potMovements.forEach(m=>{if(!(m.pot_key in balances))return;balances[m.pot_key]+=m.movement_type==="allocate"?num(m.amount):-num(m.amount)});
 $("potBalances").innerHTML=keys.map(k=>'<div class="card"><div class="metric-label">'+esc(POT_NAMES[k])+'</div><div class="metric">'+money(balances[k])+'</div><div class="small">Recorded pot balance</div></div>').join("");
 if(!potMovements.length){$("potMovementTable").innerHTML='<div class="empty">No pot movements recorded yet.</div>';return}
 $("potMovementTable").innerHTML='<table><thead><tr><th>Date</th><th>Pot</th><th>Movement</th><th>Amount</th><th>Reference / note</th></tr></thead><tbody>'+potMovements.map(m=>'<tr><td>'+esc(m.movement_date)+'</td><td>'+esc(POT_NAMES[m.pot_key]||m.pot_key)+'</td><td>'+ (m.movement_type==="allocate"?"Moved in":"Moved out")+'</td><td>'+money(m.amount)+'</td><td>'+esc(m.note||"—")+'</td></tr>').join("")+'</tbody></table>';
}
function renderPrizeCommitments(){
 const rows=prizeCommitmentData(),target=$("prizeCommitments");
 if(!rows.length){target.innerHTML='<div class="empty">No competitions yet. Prize commitments will appear here when you create competitions.</div>';return}
 const unassigned=transactions.filter(t=>t.type==="expense"&&String(t.category).toLowerCase()==="prize cost"&&!t.competition_id).reduce((n,t)=>n+num(t.amount),0);
 target.innerHTML='<table><thead><tr><th>Competition</th><th>Status</th><th>Prize value</th><th>Paid and recorded</th><th>Outstanding</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><strong>'+esc(r.competition.title)+'</strong><div class="small">ID '+esc(r.competition.id)+'</div></td><td>'+statusPill(r.competition.status)+'</td><td>'+money(r.planned)+'</td><td>'+money(r.paid)+'</td><td>'+(r.isDraft?'<span class="small">Planned draft</span>':money(r.outstanding))+'</td></tr>').join('')+'</tbody></table>'+(unassigned?'<div class="notice">Unassigned prize-cost expenses: '+money(unassigned)+'. Add a competition ID so they can be matched to a prize.</div>':'');
}
function growthPlannerData(){
 const ticketSales=transactions.filter(t=>t.type==="income"&&String(t.category||"").trim().toLowerCase()==="ticket sales").reduce((n,t)=>n+num(t.amount),0);
 const completed=drawRecords.length;
 let stage=1;
 if(completed>=20&&ticketSales>=50000)stage=6;
 else if(completed>=10&&ticketSales>=20000)stage=5;
 else if(completed>=5&&ticketSales>=7500)stage=4;
 else if(completed>=3&&ticketSales>=2500)stage=3;
 else if(completed>=1&&ticketSales>=500)stage=2;
 const plans={
  1:{price:0.49,quantity:1000,prize:200,name:"Starter"},
  2:{price:0.49,quantity:2500,prize:500,name:"Building"},
  3:{price:0.99,quantity:5000,prize:1500,name:"Growing"},
  4:{price:0.99,quantity:10000,prize:3000,name:"Established"},
  5:{price:1.99,quantity:25000,prize:5000,name:"Headline"},
  6:{price:1.99,quantity:50000,prize:13000,name:"Flagship"}
 };
 const plan=plans[stage];
 const completedReason=completed+" completed draw"+(completed===1?"":"s")+" recorded";
 const salesReason=money(ticketSales)+" ticket-sales income recorded";
 let reason="Starting point — complete a real competition and record its reconciled results before moving up.";
 if(stage>1)reason=completedReason+" · "+salesReason+".";
 let reserve=potMovements.filter(m=>m.pot_key==="prize").reduce((n,m)=>n+(m.movement_type==="allocate"?num(m.amount):-num(m.amount)),0);
 const demoWords=c=>[c.title,c.theme,c.description,c.rules].join(" ").toLowerCase();
 const obligations=prizeCommitmentData().filter(r=>!/(demo|test|preview)/.test(demoWords(r.competition))).reduce((n,r)=>n+r.outstanding,0);
 return {stage,plan,ticketSales,completed,reserve,obligations,available:reserve-obligations,reason};
}
function renderGrowthPlanner(){
 const host=$("gpStage");if(!host)return;
 const g=growthPlannerData(),p=g.plan;
 $("gpStage").textContent="Stage "+g.stage+" · "+p.name;
 $("gpStageReason").textContent=g.reason;
 $("gpSales").textContent=money(g.ticketSales);
 $("gpPrizePot").textContent=money(g.reserve);
 $("gpAvailable").textContent=money(g.available);
 $("gpPrice").textContent=money(p.price);
 $("gpQuantity").textContent=p.quantity.toLocaleString("en-GB");
 $("gpPrize").textContent=money(p.prize);
 $("gpGross").textContent=money(p.price*p.quantity);
 $("gpAfterPrize").textContent=money(p.price*p.quantity-p.prize);
 $("gpStagePill").textContent=p.name.toUpperCase()+" STAGE";
 const funding=$("gpFundingMessage");
 if(g.available>=p.prize){
  funding.textContent="The recorded reserve appears to cover this example prize fund. Reconcile the money against your bank records and obtain the required legal and operational approvals before any real competition is considered.";
  funding.className="notice good";
 }else{
  funding.textContent="Demo drafts only: the recorded prize reserve is "+money(Math.max(0,g.available))+", while this example prize fund is "+money(p.prize)+". Shortfall: "+money(Math.max(0,p.prize-g.available))+". Do not publish a real competition until the full prize fund is secured.";
  funding.className="notice";
 }
}
function renderDailyProfit(){
 const today=new Date().toISOString().slice(0,10);
 const todays=transactions.filter(t=>String(t.transaction_date||"").slice(0,10)===today);
 const income=todays.filter(t=>t.type==="income").reduce((n,t)=>n+num(t.amount),0);
 const expenses=todays.filter(t=>t.type==="expense").reduce((n,t)=>n+num(t.amount),0);
 const net=income-expenses;
 $("dailyIncome").textContent=money(income);$("dailyExpenses").textContent=money(expenses);$("dailyNet").textContent=money(net);
 $("dailyNetLabel").textContent=net>0?"Profit recorded today":net<0?"Loss recorded today":"Currently breaking even";
 $("dailyNet").style.color=net>0?"#237a45":net<0?"#b42318":"";
 const rows=competitions.map(c=>{
  const sold=num(c.tickets_sold),gross=sold*num(c.ticket_price),prize=num(c.prize_value);
  const costs=transactions.filter(t=>t.type==="expense"&&String(t.competition_id)===String(c.id)).reduce((n,t)=>n+num(t.amount),0);
  return {c,sold,gross,prize,costs,net:gross-prize-costs};
 });
 $("competitionProfitTable").innerHTML='<h3>Competition-by-competition estimate</h3><table><thead><tr><th>Competition</th><th>Sold</th><th>Ticket turnover*</th><th>Prize</th><th>Recorded costs</th><th>Estimated balance</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.c.title)+'</td><td>'+r.sold.toLocaleString("en-GB")+'</td><td>'+money(r.gross)+'</td><td>'+money(r.prize)+'</td><td>'+money(r.costs)+'</td><td><strong>'+money(r.net)+'</strong></td></tr>').join("")+'</tbody></table><p class="small">*Turnover is ticket price × tickets marked sold, not verified receipts. Estimate subtracts the full prize value and recorded competition expenses, but excludes payment fees, tax/VAT and unentered overheads. Treat drafts as planning only.</p>';
}
function renderMoneyPots(){
 renderDailyProfit();
 const income=transactions.filter(t=>t.type==="income").reduce((n,t)=>n+num(t.amount),0);
 const expenses=transactions.filter(t=>t.type==="expense").reduce((n,t)=>n+num(t.amount),0);
 const rate=k=>Math.max(0,Math.min(100,num(ownerSettings[k]??0)))/100;
 const prize=prizeCommitmentData().reduce((n,r)=>n+r.outstanding,0),vat=income*rate("vat_reserve_percent"),ops=income*rate("operating_reserve_percent"),payroll=income*rate("payroll_reserve_percent");
 const taxableEstimate=Math.max(0,income-expenses);
 const tax=taxableEstimate*rate("corporation_tax_reserve_percent");
 const afterTax=Math.max(0,taxableEstimate-tax),fund=afterTax*rate("paw_fund_percent");
 const remaining=Math.max(0,afterTax-fund-prize-vat-ops-payroll);
 [["potPrize",prize],["potVat",vat],["potOps",ops],["potPayroll",payroll],["potTax",tax],["potFund",fund],["potRemaining",remaining]].forEach(([id,value])=>$(id).textContent=money(value));
}
async function loadBusinessIntelligence(){
 try{
  const d=await api("/api/admin/metrics");
  $("biViewsAll").textContent=Number(d.page_views||0).toLocaleString("en-GB");
  $("biViews7").textContent=Number(d.views_7d||0).toLocaleString("en-GB");
  $("biViews30").textContent=Number(d.views_30d||0).toLocaleString("en-GB");
  $("biTestAccounts").textContent=Number(d.private_test_accounts||0).toLocaleString("en-GB");
  const series=Array.isArray(d.daily_views)?d.daily_views:[];
  const graph=$("biTrafficGraph");
  if(graph){
   if(!series.length){graph.innerHTML='<div class="notice">No daily traffic recorded yet. The graph will start plotting once visitors browse the website.</div>';}
   else{
    const vals=series.map(x=>Number(x.views)||0),max=Math.max(1,...vals),w=640,h=190,l=34,r=12,t=12,b=30,pw=w-l-r,ph=h-t-b;
    const points=vals.map((v,i)=>{const x=l+(vals.length===1?pw/2:i*pw/(vals.length-1));const y=t+ph-(v/max)*ph;return x.toFixed(1)+","+y.toFixed(1)}).join(" ");
    const dots=vals.map((v,i)=>{const x=l+(vals.length===1?pw/2:i*pw/(vals.length-1)),y=t+ph-(v/max)*ph;return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3" fill="#bd9224"><title>'+esc(series[i].day)+': '+v+' views</title></circle>'}).join("");
    const labels=series.map((x,i)=>i===0||i===vals.length-1||i%7===0?'<text x="'+(l+(vals.length===1?pw/2:i*pw/(vals.length-1))).toFixed(1)+'" y="'+(h-8)+'" text-anchor="middle" font-size="10" fill="#777">'+esc(String(x.day).slice(5))+'</text>':"").join("");
    graph.innerHTML='<div style="width:100%;overflow:hidden"><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Daily website page views over the last 30 days" style="width:100%;height:auto;display:block"><line x1="'+l+'" y1="'+(t+ph)+'" x2="'+(w-r)+'" y2="'+(t+ph)+'" stroke="#ddd"/><polyline points="'+points+'" fill="none" stroke="#bd9224" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+dots+labels+'</svg></div><p class="small">Highest day: '+Math.max(...vals).toLocaleString("en-GB")+' page views.</p>';
   }
  }
  $("biSources").innerHTML=d.sources.length? "<table><thead><tr><th>Source</th><th>Page views · 30 days</th></tr></thead><tbody>"+d.sources.map(x=>"<tr><td>"+esc(x.traffic_source)+"</td><td>"+Number(x.views).toLocaleString("en-GB")+"</td></tr>").join("")+"</tbody></table>":"No tracked traffic yet.";
  $("biPages").innerHTML=d.top_pages.length? "<table><thead><tr><th>Page</th><th>Views · 30 days</th></tr></thead><tbody>"+d.top_pages.map(x=>"<tr><td>"+esc(x.page_path)+"</td><td>"+Number(x.views).toLocaleString("en-GB")+"</td></tr>").join("")+"</tbody></table>":"No page views recorded yet.";
  $("biMessage").textContent=d.note;
 }catch(e){$("biMessage").textContent="Could not load business figures: "+e.message;}
}
function renderSocialMetrics(){
 ["facebook","instagram","tiktok","youtube"].forEach(k=>{
  const cap=k[0].toUpperCase()+k.slice(1);
  const url=$("sm"+cap+"Url"),followers=$("sm"+cap+"Followers");
  if(url)url.value=ownerSettings["social_"+k+"_url"]||"";
  if(followers)followers.value=ownerSettings["social_"+k+"_followers"]||"";
 });
}
function renderSettingsForm(){
 $("sBusiness").value=ownerSettings.business_name||"Paws & Prizes UK";
 $("sEmail").value=ownerSettings.support_email||"pawsandprizesuk@gmail.com";
 $("sFund").value=ownerSettings.paw_fund_percent??"5";$("sPawFundOpen").checked=ownerSettings.paw_fund_open==="true";$("sPawFundEligibility").value=ownerSettings.paw_fund_eligibility||"";
$("sVatReserve").value=ownerSettings.vat_reserve_percent??"0";
 $("sOpsReserve").value=ownerSettings.operating_reserve_percent??"0";$("sPayrollReserve").value=ownerSettings.payroll_reserve_percent??"0";$("sCorpTaxReserve").value=ownerSettings.corporation_tax_reserve_percent??"0";
 $("sTicketPrice").value=ownerSettings.default_ticket_price??"1.99";
 $("sTicketQuantity").value=ownerSettings.default_ticket_quantity??"1000";
 $("sDefaultAds").value=ownerSettings.default_comp_marketing_cost??"0";$("sDefaultOperating").value=ownerSettings.default_comp_operating_cost??"0";
 $("sDefaultFeeRate").value=ownerSettings.default_comp_fee_rate??"1.5";$("sDefaultOrderFee").value=ownerSettings.default_comp_order_fee??"0.20";
 $("sDefaultAverageOrder").value=ownerSettings.default_comp_average_order??"2";$("sDefaultPawRate").value=ownerSettings.default_comp_paw_rate??"5";
 $("sDefaultTargetSales").value=ownerSettings.default_comp_target_sales??"50";$("sDefaultTargetSurplus").value=ownerSettings.default_comp_target_margin??"0";
 $("sNotes").value=ownerSettings.internal_notes||"";
 $("sLegalName").value=ownerSettings.legal_operator_name||"";
 $("sLegalAddress").value=ownerSettings.legal_contact_address||"";
 $("sLegalApproved").checked=ownerSettings.legal_review_approved==="true";
 $("sLegalVersion").value=ownerSettings.legal_template_version||"";
 $("sLegalReference").value=ownerSettings.legal_review_reference||"";
 $("sProviderApproved").checked=ownerSettings.payment_provider_approved==="true";
 $("sProviderName").value=ownerSettings.payment_provider_name||"";
 $("sProviderReference").value=ownerSettings.payment_provider_reference||"";
 $("sFreeParity").checked=ownerSettings.free_route_equal_chance==="true";
 $("sPrivacyReady").checked=ownerSettings.privacy_notice_ready==="true";
 $("sComplaintsReady").checked=ownerSettings.complaints_process_ready==="true";
 $("sProtectionReady").checked=ownerSettings.player_protection_ready==="true";
 $("sPrizeFunding").checked=ownerSettings.prize_funding_confirmed==="true";
 $("sWinnerTerms").value=ownerSettings.winner_terms||"";
 $("sRefundPolicy").value=ownerSettings.refund_policy||"";
 $("sCancellationPolicy").value=ownerSettings.cancellation_policy||"";
 $("sComplaintsProcess").value=ownerSettings.complaints_process||"";
 $("sPrivacyUrl").value=ownerSettings.privacy_policy_url||"";
}
const PLAN_GROUPS=[
 ["1. Company, ownership and money",[
  "Choose the legal business structure and confirm who owns the shares and in what percentages",
  "Confirm directors, company registration details, registered office and Companies House filings if using a limited company",
  "Open a dedicated business bank account and separate business money from personal money",
  "Agree bookkeeping, record retention, accounting year and accountant support",
  "Get written accountant advice on Corporation Tax, VAT, payroll, dividends and director duties",
  "Set up a documented process for monthly accounts, bank reconciliation and management reports"
 ]],
 ["2. Competition law and fair entry",[
  "Obtain specialist written legal advice on the exact paid-entry plus free-entry model under the Gambling Act 2005",
  "Confirm the free-entry route is genuinely free, no less convenient, equally promoted and properly recorded",
  "Confirm the free-entry route is visible before checkout and gives entries the same chance as paid entries",
  "Approve the competition rules, entry limits, eligibility, opening and closing rules and draw procedure",
  "Confirm how each prize is funded and secured before a competition opens",
  "Confirm advertised prizes, closing dates and winner selection cannot be changed unfairly due to low sales",
  "Approve the random selection method, audit evidence, independent oversight where needed and dispute process",
  "Confirm the geographic eligibility rules, including separate advice for Northern Ireland if UK-wide entry is intended"
 ]],
 ["3. Customer policies and website disclosures",[
  "Draft and obtain legal approval for the main Website Terms of Use",
  "Draft and obtain legal approval for the General Competition Terms and individual competition rules",
  "Publish clear Free Entry Policy and step-by-step free-entry instructions on every relevant competition",
  "Publish a Privacy Notice covering data collected, purposes, lawful bases, retention, rights and contact details",
  "Implement a compliant Cookie Policy and consent controls for non-essential cookies",
  "Publish Refunds, Cancellations and Payment Policy consistent with consumer law and payment-provider rules",
  "Publish Wallet, Prize Credit and Withdrawal Policy, including optional wallet use and failed-payment handling",
  "Publish Winner Selection, Verification, Prize Delivery and Cash Prize Payment Policy",
  "Publish Complaints and Disputes Policy with response times and escalation route",
  "Publish Responsible Participation, Account Suspension and Account Closure information",
  "Publish Promoter identity, registered details, postal address and customer support contact information",
  "Publish Paw Fund contribution wording that accurately explains the calculation, timing and whether it is a registered charity"
 ]],
 ["4. Player protection and responsible participation",[
  "Restrict entry to adults aged 18 or over and implement proportionate age verification",
  "Implement customer-set or operator-set spend limits across all competitions, including a zero limit",
  "Implement temporary suspension, permanent closure and marketing suppression during suspension",
  "Create monitoring and intervention procedures for signs of financial or other harm",
  "Display responsible participation guidance and appropriate support signposting",
  "Review the Government Voluntary Code of Good Practice for Prize Draw Operators and record the approach to each relevant measure",
  "Review advertising against CAP and BCAP requirements and prevent under-18 or vulnerable-person targeting",
  "Review payment methods against the voluntary code, including its credit-card restrictions"
 ]],
 ["5. Customer accounts, payments and tickets",[
  "Complete secure customer registration, email verification, login, password reset and account recovery",
  "Complete written payment-provider approval for the exact business and competition model",
  "Integrate hosted or tokenised checkout without storing card details",
  "Verify payment-provider webhooks server-side before confirming payment or allocating tickets",
  "Prove failed, pending, duplicate and reversed payments cannot create valid entries",
  "Implement optional wallet contribution at checkout with a clear full-price or wallet-plus-balance choice",
  "Implement wallet ledger, refunds, prize credits, withdrawals, reconciliation and fraud controls",
  "Implement ticket limits, duplicate-entry prevention and reliable entry confirmations",
  "Implement postal/free-entry intake, eligibility checks, timestamping and auditable allocation",
  "Implement customer email notifications for orders, entries, draw updates, wins and refunds"
 ]],
 ["6. Draws, winners and prize fulfilment",[
  "Complete a documented and tested random draw process with immutable entry snapshots",
  "Keep auditable records of draw inputs, algorithm/version, result, date, time and operator actions",
  "Create winner identity, age, eligibility and payment-account verification workflow",
  "Create prize supplier checks, invoices, proof of purchase and fulfilment tracking",
  "Create cash prize approval and payment controls, including enhanced manual checks for high-value payments",
  "Create an unclaimed prize, invalid winner and reserve-winner procedure consistent with published rules",
  "Create a complaints and technical-incident investigation trail for each competition"
 ]],
 ["7. Finance, tax and owner reporting",[
  "Connect confirmed payment, refund, chargeback and payout records to the finance ledger",
  "Reconcile payment-provider settlements against orders, fees, refunds and bank deposits",
  "Separate prize commitments, VAT where applicable, operating costs, payroll, tax and Paw Fund allocations",
  "Avoid double-counting reserves and actual expenses in profit calculations",
  "Build competition-level contribution reporting using cleared receipts and actual costs, not ticket estimates alone",
  "Build a daily business profit-and-loss view with timestamped data freshness and missing-data warnings",
  "Build an accountant-reviewed Corporation Tax provision and VAT treatment",
  "Build retained-profit and potential distributable-dividend reporting with a clear legal/accounting approval gate",
  "Create monthly management accounts and downloadable records for the accountant"
 ]],
 ["8. Privacy, security and business continuity",[
  "Map personal data, document lawful bases, retention periods, processors and data-sharing arrangements",
  "Complete an appropriate data protection impact assessment and processor agreements where required",
  "Set up privacy requests, deletion/retention handling and a personal data breach response process",
  "Review admin access, unique staff accounts, least privilege, multi-factor authentication and access logs",
  "Test backups and database restoration, and document incident response and recovery steps",
  "Run security testing for customer accounts, admin endpoints, payment callbacks and personal data",
  "Set up monitoring and alerts for site errors, failed payments, unusual activity and service outages"
 ]],
 ["9. Customer service, marketing and daily operations",[
  "Set up a monitored support inbox and customer service response process",
  "Prepare approved templates for entry queries, refunds, complaints, winners and delivery updates",
  "Create an operational calendar for competition opening, closing, draws, fulfilment and reporting",
  "Prepare a small approved competition pipeline with prize quotes, margins and artwork",
  "Set up social media links, content calendar, advertising approvals and marketing consent controls",
  "Set up supplier and partnership records, including Paw Fund partners and contribution evidence",
  "Create a weekly owner report covering sales, profit, cash, competitions, customer issues and actions"
 ]],
 ["10. Final launch approval",[
  "Complete mobile end-to-end tests for registration, free entry, checkout, wallet, refunds and account controls",
  "Complete draw and winner simulations and verify the audit trail independently",
  "Complete payment-provider, legal, accounting, privacy and security sign-offs",
  "Confirm prize funding, supplier availability, customer support cover and business insurance position",
  "Review all public policies, competition pages, disclosures and marketing claims on mobile",
  "Confirm backups, monitoring, incident contacts and rollback plan are working",
  "Record the final owner launch approval only after every mandatory gate has passed"
 ]]
];
function renderSocialPlan(){
 const fields={socialAudience:"social_audience",socialMessage:"social_message",socialPillars:"social_pillars",socialCalendar:"social_calendar",socialLaunch:"social_launch",socialBudget:"social_budget"};
 Object.entries(fields).forEach(([id,key])=>{const el=$(id);if(el)el.value=ownerSettings[key]||""});
}
function renderPlanChecklist(){
 renderSocialPlan();
 const host=$("planChecklist");if(!host)return;
 let progress={};try{progress=JSON.parse(ownerSettings.plan_progress_v3||"{}")}catch{}
 host.innerHTML=PLAN_GROUPS.map(([group,tasks],g)=>'<div class="plan-group"><h3>'+group+'</h3>'+tasks.map((task,t)=>{const key=g+"_"+t;return '<label class="plan-task"><input type="checkbox" data-plan-task="'+key+'" '+(progress[key]?'checked':'')+'> <span>'+task+'</span></label>'}).join("")+'</div>').join("");
 const boxes=host.querySelectorAll("[data-plan-task]"),done=[...boxes].filter(x=>x.checked).length,pct=boxes.length?Math.round(done/boxes.length*100):0;
 $("planProgressLabel").textContent=pct+"% complete";$("planProgressBar").style.width=pct+"%";
}
function updateSitePhotoPreview(field){
 const key=field.dataset.photoKey;
 const preview=$("preview_"+key);
 if(!preview)return;
 const url=String(field.value||"").trim();
 if(/^https:\\/\\//i.test(url)){
  preview.src=url;preview.hidden=false;
  preview.onerror=()=>{preview.hidden=true};
 }else{preview.removeAttribute("src");preview.hidden=true}
}
function renderWebsiteForm(){
 document.querySelectorAll("[data-content-key]").forEach(field=>{
  const key=field.dataset.contentKey;
  field.value=siteContent[key] || "";
  if(field.dataset.photoKey)updateSitePhotoPreview(field);
 });
}
document.querySelectorAll("[data-photo-key]").forEach(field=>field.addEventListener("input",()=>updateSitePhotoPreview(field)));
function renderDemoFinanceMirror(snapshot){
 const host=$("demoFinanceMirror");if(!host)return;
 if(!snapshot||!snapshot.liveFinanceTotals){host.innerHTML='<div class="empty">Bot HQ demo finance is currently unavailable. Your real/manual ledger remains separate and unchanged.</div>';return;}
 const t=snapshot.liveFinanceTotals,rows=(snapshot.competitionFinance||[]).filter(x=>["owner_approved_demo","open_demo","completed_demo"].includes(x.status));
 const withdrawals=snapshot.withdrawals||[];
 host.innerHTML='<div class="notice">Fictional simulation figures only · Published competitions only · Last refreshed '+esc(snapshot.serverTime||"")+'</div><div class="grid"><div class="card"><div class="metric-label">Published competitions</div><div class="metric">'+num(t.competitions)+'</div></div><div class="card"><div class="metric-label">Tickets sold</div><div class="metric">'+num(t.ticketsSold)+'</div></div><div class="card"><div class="metric-label">Demo ticket revenue</div><div class="metric">'+money(t.revenue)+'</div></div><div class="card"><div class="metric-label">Demo net estimate</div><div class="metric">'+money(t.profit)+'</div></div><div class="card"><div class="metric-label">Winner withdrawals requested</div><div class="metric">'+money(t.withdrawalsRequested||0)+'</div></div><div class="card"><div class="metric-label">Over £1,000 · manual review</div><div class="metric">'+money(t.withdrawalsManualReview||0)+'</div></div><div class="card"><div class="metric-label">Approved withdrawals</div><div class="metric">'+money(t.withdrawalsApproved||0)+'</div></div><div class="card"><div class="metric-label">Paid withdrawals · demo</div><div class="metric">'+money(t.withdrawalsPaid||0)+'</div></div></div><div class="table-wrap"><table><thead><tr><th>Published competition</th><th>Sales</th><th>Outstanding reserve</th><th>Prize payouts</th><th>Fees / marketing / ops</th><th>Net estimate</th></tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr><td><strong>'+esc(r.title)+'</strong><div class="small">Published '+esc(r.published_at||"date unavailable")+'</div></td><td>'+money(r.revenue)+'<div class="small">'+num(r.tickets_sold)+' tickets</div></td><td>'+money(r.prize_reserve)+'</td><td>'+money(r.prize_paid)+'</td><td>'+money(r.fees)+' / '+money(r.marketing_spend)+' / '+money(r.operating_cost_estimate)+'</td><td><strong>'+money(r.profit_estimate)+'</strong></td></tr>').join(""):'<tr><td colspan="6">No published demo competitions yet. Unpublished proposals are excluded.</td></tr>')+'</tbody></table></div><h3>Winner withdrawal ledger · demo only</h3><div class="table-wrap"><table><thead><tr><th>Winner</th><th>Prize</th><th>Requested</th><th>Status</th><th>Paid</th></tr></thead><tbody>'+(withdrawals.length?withdrawals.map(w=>'<tr><td>'+esc(w.customer_name)+'</td><td>'+esc(w.prize_label)+'</td><td>'+money(w.amount)+'</td><td>'+esc(w.status.replaceAll("_"," "))+'</td><td>'+(w.paid_at?esc(w.paid_at):"—")+'</td></tr>').join(""):'<tr><td colspan="5">No simulated winner withdrawals yet.</td></tr>')+'</tbody></table></div><p class="small">Withdrawals are shown separately from competition net profit because a cash prize settlement is a payment against a prize commitment, not a second prize expense. Test withdrawals are clearly fictional. This mirror does not create ledger transactions, bank movements, tax records or real income. The manual ledger below is your separate real-business record.</p>';
}
function render(){
 const turnover=competitions.reduce((s,c)=>s+num(c.ticket_price)*num(c.tickets_sold),0);
 const sold=competitions.reduce((s,c)=>s+num(c.tickets_sold),0);
 const prize=competitions.reduce((s,c)=>s+num(c.prize_value),0);
 const live=competitions.filter(c=>c.status==="live").length;
 const income=transactions.filter(t=>t.type==="income").reduce((s,t)=>s+num(t.amount),0);
 const expenses=transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+num(t.amount),0);
 const profit=income-expenses;
 const allocationRate=k=>Math.max(0,Math.min(100,num(ownerSettings[k]??0)))/100;
 const estimatedAfterTax=Math.max(0,profit)*(1-allocationRate("corporation_tax_reserve_percent"));
 const fund=estimatedAfterTax*allocationRate("paw_fund_percent");
 $("mTurnover").textContent=money(turnover);$("mIncome").textContent=money(income);
 $("mExpenses").textContent=money(expenses);$("mProfit").textContent=money(profit);
 $("mTickets").textContent=sold.toLocaleString("en-GB");$("mLive").textContent=live;
 $("mPrize").textContent=money(prize);$("mFund").textContent=money(fund);
 $("fIncome").textContent=money(income);$("fExpenses").textContent=money(expenses);
 $("fProfit").textContent=money(profit);$("fFund").textContent=money(fund);
 $("pPotential").textContent=money(fund);$("pCount").textContent=applications.length;
 $("pAwards").textContent=money(applications.reduce((s,a)=>s+num(a.award_amount),0));
 $("pPaid").textContent=money(applications.filter(a=>a.status==="paid").reduce((s,a)=>s+num(a.award_amount),0));
 $("overviewComps").innerHTML=compTable(competitions.slice(0,5),true);
 $("allComps").innerHTML=compTable(competitions);$("compCount").textContent=competitions.length+" competitions";
 $("transactions").innerHTML=transactionTable(transactions);
 renderPrizeCommitments();
 $("applications").innerHTML=applicationTable(applications);renderFundPayments();
 $("ticketTable").innerHTML=compTable(competitions);renderWinners();renderGrowthPlanner();
 $("reportComps").innerHTML=compTable(competitions);
 $("reportFinance").innerHTML="<p>Recorded income: <strong>"+money(income)+"</strong></p><p>Recorded expenses: <strong>"+money(expenses)+"</strong></p><p>Ledger profit estimate: <strong>"+money(profit)+"</strong></p><p>Potential "+esc(ownerSettings.paw_fund_percent??5)+"% Paw Fund allocation: <strong>"+money(fund)+"</strong></p>";
 $("loadMessage").textContent="Business records loaded. Figures reflect the data currently stored.";
 $("loadMessage").className="notice";
}
function renderDemoApprovalQueue(snapshot){
 const host=$("demoApprovalQueue");if(!host)return;
 if(!snapshot){host.innerHTML='<div class="empty">Robot HQ demo queue is unavailable. Your real competition records are unchanged.</div>';return;}
 const approvals=(snapshot.approvals||[]).filter(a=>a.status==="pending"&&["competition_proposal","competition_artwork"].includes(a.category));
 const comps=snapshot.competitions||[];
 if(!approvals.length){host.innerHTML='<div class="empty">No robot-created competitions are waiting for your approval.</div>';return;}
 host.innerHTML=approvals.map(a=>{
  const key=String(a.approval_key||"").replace(/^competition-artwork:/,"").replace(/^competition:/,"");
  const comp=comps.find(c=>String(c.competition_key)===key)||{};
  const artwork=a.category==="competition_artwork",hasImage=!!comp.image_url;
  return '<div class="notice" style="margin:10px 0"><div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap">'+(comp.image_url?'<img src="'+esc(comp.image_url)+'" alt="" style="width:76px;height:76px;object-fit:cover;border-radius:12px">':'')+'<div style="flex:1;min-width:180px"><strong>'+esc(comp.title||a.title)+'</strong><div class="small">'+(artwork?'Artwork preparation · final owner approval':'New robot proposal · initial owner review')+' · DEMO ONLY</div><p class="small">'+esc(a.details||"")+'</p></div></div><div style="margin-top:12px;padding:12px;border:1px solid var(--line,#345);border-radius:12px;background:rgba(4,15,29,.45)"><strong>YOUR COMPETITION PHOTO</strong><p class="small">Create artwork with ChatGPT or choose a photo from your iPhone. Preview and save it here before approval.</p><label class="small" style="display:block;margin:8px 0">Image description<textarea data-art-prompt="'+Number(comp.id)+'" rows="2" style="display:block;width:100%;margin-top:5px;padding:10px;border-radius:9px;background:#071a2d;color:inherit;border:1px solid #345571" placeholder="Describe the pet, prize and style you want…">'+esc('Create a premium, photorealistic pet prize competition image for '+(comp.title||a.title||'Paws & Prizes')+'. No text, logos or watermarks.')+'</textarea></label><div class="actions"><button class="btn" type="button" data-chatgpt-art="'+Number(comp.id)+'">✦ Create with ChatGPT</button><label class="btn" style="display:inline-block">＋ Upload from phone<input type="file" accept="image/png,image/jpeg,image/webp" data-art-file="'+Number(comp.id)+'" style="display:none"></label></div><div data-art-preview="'+Number(comp.id)+'" style="margin-top:8px">'+(comp.image_url?'<img src="'+esc(comp.image_url)+'" alt="Current competition artwork" style="max-width:100%;max-height:180px;object-fit:contain;border-radius:10px">':'<span class="small">No photo added yet.</span>')+'</div><div class="actions"><button class="btn primary" type="button" data-save-art="'+Number(comp.id)+'" disabled>Save photo to this proposal</button></div><div class="small" data-art-status="'+Number(comp.id)+'" aria-live="polite"></div></div><div class="actions" style="margin-top:10px"><button class="btn primary" type="button" data-demo-approval="'+a.id+'" data-decision="approved" '+(!hasImage?'disabled title="Add and save a photo first"':'')+'>'+(artwork?'Final approve &amp; publish demo':'Approve proposal')+'</button><button class="btn" type="button" data-demo-approval="'+a.id+'" data-decision="rejected">Reject</button></div></div>';
 }).join("");
}

// Inline artwork tools inside Competition Approval Desk.
const pendingApprovalArtwork=new Map();
document.addEventListener("change",function(event){
 const input=event.target.closest("[data-art-file]");if(!input)return;
 const id=input.getAttribute("data-art-file"),file=input.files&&input.files[0];if(!file)return;
 const status=document.querySelector('[data-art-status="'+id+'"]');
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024){if(status)status.textContent="Choose a JPG, PNG or WebP image smaller than 12 MB.";input.value="";return;}
 const reader=new FileReader();reader.onload=()=>{pendingApprovalArtwork.set(id,reader.result);const preview=document.querySelector('[data-art-preview="'+id+'"]');if(preview)preview.innerHTML='<img src="'+reader.result+'" alt="Competition artwork preview" style="max-width:100%;max-height:220px;object-fit:contain;border-radius:10px">';const save=document.querySelector('[data-save-art="'+id+'"]');if(save)save.disabled=false;if(status)status.textContent="Photo ready. Save it to this proposal.";};reader.onerror=()=>{if(status)status.textContent="Could not read that photo. Please try another.";};reader.readAsDataURL(file);
});
document.addEventListener("click",async function(event){
 const chat=event.target.closest("[data-chatgpt-art]");
 if(chat){const id=chat.getAttribute("data-chatgpt-art"),field=document.querySelector('[data-art-prompt="'+id+'"]');const prompt=(field&&field.value.trim())||"Create premium photorealistic pet prize competition artwork. No text or watermark.";window.open("https://chatgpt.com/","_blank");try{await navigator.clipboard.writeText(prompt);const status=document.querySelector('[data-art-status="'+id+'"]');if(status)status.textContent="Prompt copied. Paste it into ChatGPT, create the image, save it to your phone, then upload it here."; }catch{const status=document.querySelector('[data-art-status="'+id+'"]');if(status)status.textContent="ChatGPT opened. Copy the description above, create your image, save it to your phone and upload it here.";}return;}
 const save=event.target.closest("[data-save-art]");
 if(save){const id=save.getAttribute("data-save-art"),raw=pendingApprovalArtwork.get(id),status=document.querySelector('[data-art-status="'+id+'"]');if(!raw)return;save.disabled=true;save.textContent="Saving…";try{const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas"),scale=Math.min(1,1200/Math.max(img.width,img.height));canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/webp",.76));};img.onerror=reject;img.src=raw;});const response=await api("/api/admin/creative/save",{method:"POST",body:JSON.stringify({demo_competition_id:Number(id),image,title:"Competition artwork",prompt:(document.querySelector('[data-art-prompt="'+id+'"]')||{}).value||""})});pendingApprovalArtwork.delete(id);if(status)status.textContent="Photo saved to this fictional proposal. It is still unpublished.";await refreshDemoApprovalQueue();}catch(error){if(status)status.textContent=error.message||"Could not save photo.";save.disabled=false;}finally{save.textContent="Save photo to this proposal";}return;}
});
async function decideDemoApproval(id,decision){
 const buttons=document.querySelectorAll('[data-demo-approval="'+id+'"]');buttons.forEach(b=>b.disabled=true);
 try{const snapshot=await api("/api/admin/demo/control",{method:"POST",body:JSON.stringify({action:"approval",value:{id:Number(id),decision},requestId:"manual-admin-approval-"+id+"-"+decision})});renderDemoApprovalQueue(snapshot);}
 catch(e){setMessage("loadMessage",e.message);buttons.forEach(b=>b.disabled=false);}
}
document.addEventListener("click",function(event){
 const approval=event.target.closest("[data-demo-approval]");
 if(approval){event.preventDefault();decideDemoApproval(approval.getAttribute("data-demo-approval"),approval.getAttribute("data-decision"));return;}
 if(event.target.closest("#refreshDemoApprovals")){event.preventDefault();refreshDemoApprovalQueue();}
});
function renderOwnerApprovals(){
 const pendingCompetitions=competitions.filter(c=>String(c.status||"").toLowerCase()==="draft").length;
 const pendingApplications=applications.filter(a=>!["approved","rejected","paid","closed","completed"].includes(String(a.status||"new").toLowerCase())).length;
 const manualPayouts=payouts.filter(p=>{const status=String(p.status||"").toLowerCase();return status==="manual_review"||(Number(p.amount||0)>1000&&!["paid","rejected"].includes(status));}).length;
 const privacyItems=privacyRequests.filter(p=>!["completed","closed","rejected"].includes(String(p.status||"received").toLowerCase())).length;
 const rows=[
  {title:"Competition drafts",count:pendingCompetitions,desc:"Check prize details, ticket figures, rules and customer-facing preview.",view:"competitions",action:"Review competitions"},
  {title:"Mission Paw Fund applications",count:pendingApplications,desc:"Read requests, make your own decision and record any award.",view:"pawfund",action:"Review applications"},
  {title:"Customer payouts",count:manualPayouts,desc:"Review high-value or held withdrawal requests before any payment action.",view:"payouts",action:"Review payouts"},
  {title:"Privacy requests",count:privacyItems,desc:"Check customer data-access, correction or deletion requests.",view:"orders",action:"Open customer records"}
 ];
 const target=$("ownerApprovalsGrid");if(!target)return;
 target.innerHTML=rows.map(row=>'<div class="card"><div class="metric-label">'+esc(row.title)+'</div><div class="metric">'+row.count.toLocaleString("en-GB")+'</div><p class="small">'+esc(row.desc)+'</p><button type="button" class="btn" data-goto="'+row.view+'">'+esc(row.action)+' →</button></div>').join("");
}
function renderSocialPosts(){
 const select=$("spCompetition"),host=$("socialPostQueue");if(!select||!host)return;
 const prior=select.value;
 select.innerHTML=competitions.filter(c=>["draft","scheduled","live"].includes(String(c.status||"").toLowerCase())).map(c=>'<option value="'+c.id+'">'+esc(c.title)+' · '+esc(c.status)+'</option>').join("");
 if(prior&&competitions.some(c=>String(c.id)===prior))select.value=prior;
 if(!select.options.length)select.innerHTML='<option value="">Create a competition draft first</option>';
 if(!socialPosts.length){host.innerHTML='<div class="empty">No promotion drafts yet. Choose a competition above and prepare Facebook and Instagram captions.</div>';return;}
 host.innerHTML='<table><thead><tr><th>Platform / competition</th><th>Caption</th><th>Planned time</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+socialPosts.map(p=>'<tr><td><strong>'+esc(p.platform)+'</strong><div class="small">'+esc(p.competition_title||("Competition #"+p.competition_id))+'</div></td><td><textarea data-social-caption="'+p.id+'" maxlength="5000">'+esc(p.caption)+'</textarea></td><td><input type="datetime-local" data-social-time="'+p.id+'" value="'+esc(p.scheduled_for||"")+'"></td><td>'+esc(String(p.status||"draft").replaceAll("_"," "))+'</td><td><button class="btn" data-social-save="'+p.id+'">Save</button> <button class="btn" data-social-approve="'+p.id+'" '+(p.status==="draft"&&p.competition_status==="live"&&ownerSettings.site_mode==="live"?"":"disabled")+'>Approve draft</button> <button class="btn" data-social-cancel="'+p.id+'" '+(["cancelled","published"].includes(p.status)?"disabled":"")+'>Cancel</button></td></tr>').join("")+'</tbody></table><p class="small">Approval does not publish anything. Posts remain queued until the Meta connection and server-side publishing checks are live.</p>';
}
async function loadAll(){
 $("loadMessage").textContent="Loading your business records…";
 try{
  const results=await Promise.all([
   api("/api/admin/competitions"),api("/api/admin/transactions"),api("/api/admin/fund-applications"),api("/api/admin/site-content"),api("/api/admin/settings"),api("/api/admin/orders"),api("/api/admin/activity"),api("/api/admin/pot-movements"),api("/api/admin/staff"),api("/api/admin/payroll"),api("/api/admin/winners"),api("/api/admin/fund-payments"),api("/api/admin/payouts"),api("/api/admin/tickets"),api("/api/admin/draws"),api("/api/admin/test-members"),api("/api/admin/test-invites"),api("/api/admin/privacy-requests"),api("/api/admin/demo/state").catch(()=>null),api("/api/admin/postal-entries").catch(()=>[]),api("/api/admin/social-posts").catch(()=>[])
  ]);
  competitions=results[0];transactions=results[1];applications=results[2];siteContent=results[3];ownerSettings={...ownerSettings,...results[4]};orders=results[5];activity=results[6];potMovements=results[7];staffMembers=results[8];payrollEntries=results[9];winnerRecords=results[10];fundPayments=results[11];payouts=results[12];ticketEntries=results[13];drawRecords=results[14];postalEntries=results[19]||[];socialPosts=results[20]||[];testMembers=results[15].members||[];testInvites=results[16].invites||[];privacyRequests=results[17].requests||[];renderTestMembers();renderTestInvites();renderPrivacyRequests();renderDemoFinanceMirror(results[18]);renderDemoApprovalQueue(results[18]);render();renderMoneyPots();renderPotLedger();renderPeople();renderWebsiteForm();renderSettingsForm();renderSocialMetrics();renderPlanChecklist();renderOrders();renderPayouts();renderTicketOperations();renderActivity();renderHealth();renderOwnerApprovals();renderSocialPosts();
 }catch(e){$("loadMessage").textContent="Unable to load dashboard data: "+e.message;$("loadMessage").className="notice error"}
}
async function refreshPotMovementViews(){
 const [movements,recentActivity]=await Promise.all([
  api("/api/admin/pot-movements"),
  api("/api/admin/activity")
 ]);
 potMovements=movements;
 activity=recentActivity;
 renderPotLedger();
 renderGrowthPlanner();
 renderActivity();
}
async function refreshPeopleViews(){
 const [people,payRecords,recentActivity]=await Promise.all([
  api("/api/admin/staff"),
  api("/api/admin/payroll"),
  api("/api/admin/activity")
 ]);
 staffMembers=people;
 payrollEntries=payRecords;
 activity=recentActivity;
 renderPeople();
 renderActivity();
}
async function refreshPayoutViews(){
 const [records,recentActivity]=await Promise.all([
  api("/api/admin/payouts"),
  api("/api/admin/activity")
 ]);
 payouts=records;
 activity=recentActivity;
 renderPayouts();
 renderActivity();
}
async function refreshTicketViews(){
 const [records,recentActivity,postal]=await Promise.all([
  api("/api/admin/tickets"),
  api("/api/admin/activity"),
  api("/api/admin/postal-entries")
 ]);
 ticketEntries=records;
 postalEntries=postal||[];
 activity=recentActivity;
 renderTicketOperations();
 renderActivity();
}
function value(id){return $(id).value}
let cashPrizeManualOverride=false;
function openComp(c,duplicate=false){
 $("compForm").reset();
 $("compId").value=c&&!duplicate?c.id:"";
 $("compFormTitle").textContent=duplicate?"Duplicate competition — new draft":c?"Edit competition #"+c.id:"Create competition";
 $("cTitle").value=c?.title||"";$("cTheme").value=c?.theme||"";
 $("cDescription").value=c?.description||"";$("cPrize").value=c?.prize||"";
 const rawPrize=String(c?.prize||"");const tierMatch=rawPrize.match(/\nCash prizes:([\s\S]*)$/i);$("cPrize").value=rawPrize.replace(/\nCash prizes:[\s\S]*$/i,"");$("cCashTiers").value=tierMatch?tierMatch[1].split(";").join("\n").trim():(num(c?.prize_value)>0?"1 x £"+num(c?.prize_value):"");$("cPrizeValue").value=num(c?.prize_value);$("cQuantity").value=c?.ticket_quantity??num(ownerSettings.default_ticket_quantity??1000);
 $("cPrice").value=c?.ticket_price??num(ownerSettings.default_ticket_price??1.99);
 $("cExtraPrizeCost").value=c?.extra_prize_cost??0;$("cMarketing").value=ownerSettings.default_comp_marketing_cost??0;$("cOperating").value=c?.operating_cost??(ownerSettings.default_comp_operating_cost??0);
 $("cFeeRate").value=c?.payment_fee_percent??(ownerSettings.default_comp_fee_rate??1.5);$("cOrderFee").value=c?.order_fee??(ownerSettings.default_comp_order_fee??.20);
 $("cAverageOrder").value=c?.average_tickets_per_order??(ownerSettings.default_comp_average_order??2);$("cPawRate").value=c?.paw_fund_percent??(ownerSettings.default_comp_paw_rate??5);
 $("cTargetSales").value=c?.planning_sales_percent??(ownerSettings.default_comp_target_sales??50);$("cTargetSurplus").value=c?.target_surplus_percent??(ownerSettings.default_comp_target_margin??0);$("cPrizeBudget").value=c?.prize_budget_override??0;
 cashPrizeManualOverride=c ? (c.prize_generation_mode!=="auto") : false;
 $("cStart").value=duplicate?"":toDateInput(c?.start_date);
 $("cClosing").value=duplicate?"":toDateInput(c?.closing_date);
 $("cDrawDate").value=duplicate?"":toDateInput(c?.draw_date);
 $("cMinimumAge").value=c?.minimum_age??18;$("cTerritories").value=c?.eligible_territories||"";
 $("cFreeMethod").value=c?.free_entry_method||"Postal entry";$("cFreeInstructions").value=c?.free_entry_instructions||"";
 $("cDrawMethod").value=c?.draw_method||"Server-side Web Crypto random selection with unbiased rejection sampling; winners selected without replacement; entry register locked before draw and SHA-256 entry snapshot retained.";
 $("cEntryLimit").value=c?.entry_limit_per_person??10;
 $("cStatus").value=duplicate?"draft":c?.status||"draft";

 if(duplicate)$("cTitle").value="Copy of "+(c?.title||"Competition");$("cImage").value=c?.image_url||"";
 $("cGallery").value=c?.gallery_images||"";$("cRules").value=c?.rules||"";$("cPrizeIcons").value=prizeIconsToText(c?.prize_icons);$("cPhotoFile").value="";$("artworkMessage").textContent="";
 $("compMessage").textContent="";updateCashPrizeTierTotal();if(!cashPrizeManualOverride)generateSuggestedCashPrizes();$("compPreview").classList.add("hidden");$("compFormPanel").classList.remove("hidden");
 $("compFormPanel").scrollIntoView({behavior:"smooth",block:"start"});
}
window.openCompetitionForm = function(){ openComp(null); };
function toDateInput(value){
 if(!value)return "";
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))return String(value).slice(0,16);
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function toLondonIso(value){
 if(!value)return "";
 const match=String(value).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
 if(!match)return "";
 const parts=match.slice(1).map(Number),[year,month,day,hour,minute]=parts;
 const target=Date.UTC(year,month-1,day,hour,minute);
 const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 let instant=target;
 for(let i=0;i<3;i++){
  const values=Object.fromEntries(formatter.formatToParts(new Date(instant)).map(part=>[part.type,part.value]));
  const displayed=Date.UTC(Number(values.year),Number(values.month)-1,Number(values.day),Number(values.hour),Number(values.minute));
  instant=target-(displayed-instant);
 }
 const check=Object.fromEntries(formatter.formatToParts(new Date(instant)).map(part=>[part.type,part.value]));
 if(Number(check.year)!==year||Number(check.month)!==month||Number(check.day)!==day||Number(check.hour)!==hour||Number(check.minute)!==minute)return "";
 return new Date(instant).toISOString();
}
/* New competition button is handled by the independent delegated handler below. */
$("cancelComp").addEventListener("click",()=>$("compFormPanel").classList.add("hidden"));
function prizeIconsToText(raw){
 try{return JSON.parse(raw||"[]").map(x=>x.rank+" | "+x.emoji+" | "+(x.label||"")).join("\\n")}catch{return ""}
}
function readPrizeIcons(){
 const lines=value("cPrizeIcons").split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),items=[],ranks=new Set();
 for(const line of lines){const parts=line.split("|").map(x=>x.trim()),rank=Number(parts[0]),emoji=parts[1],label=parts.slice(2).join(" | ");
  if(parts.length<2||!Number.isInteger(rank)||rank<1||rank>100000||!emoji||emoji.length>12||label.length>80||ranks.has(rank))return {error:"Check prize icon lines: use a unique rank | emoji | label (maximum 10)."};
  ranks.add(rank);items.push({rank,emoji,label});
 }
 if(items.length>10)return {error:"You can add up to 10 prize icon markers."};
 return {items:items.sort((a,b)=>a.rank-b.rank)};
}
function competitionDraftFromForm(){
 const markers=readPrizeIcons(),cashTierCheck=readCashPrizeTiers();
 return {title:value("cTitle").trim(),theme:value("cTheme").trim(),description:value("cDescription").trim(),
 prize:value("cPrize").trim()+(cashTierCheck.tiers.length?"\\nCash prizes:"+cashTierCheck.tiers.map(t=>t.count+" x £"+t.amount).join(";"):""),prize_value:cashTierCheck.total,
 ticket_quantity:Number(value("cQuantity")||0),ticket_price:Number(value("cPrice")||0),start_date:toLondonIso(value("cStart")),closing_date:toLondonIso(value("cClosing")),draw_date:toLondonIso(value("cDrawDate")),minimum_age:Number(value("cMinimumAge")||0),eligible_territories:value("cTerritories").trim(),free_entry_method:value("cFreeMethod").trim(),free_entry_instructions:value("cFreeInstructions").trim(),draw_method:value("cDrawMethod").trim(),entry_limit_per_person:Number(value("cEntryLimit")||0),status:value("cStatus"),
 image_url:value("cImage").trim(),gallery_images:value("cGallery").trim(),rules:value("cRules").trim(),prize_icons:JSON.stringify(markers.items||[]),
 extra_prize_cost:Math.floor(Math.max(0,Number(value("cExtraPrizeCost")||0))),operating_cost:Math.max(0,Number(value("cOperating")||0)),
 payment_fee_percent:Math.max(0,Number(value("cFeeRate")||0)),order_fee:Math.max(0,Number(value("cOrderFee")||0)),
 average_tickets_per_order:Math.max(1,Number(value("cAverageOrder")||1)),paw_fund_percent:Math.max(0,Number(value("cPawRate")||0)),
 planning_sales_percent:Math.min(100,Math.max(1,Number(value("cTargetSales")||50))),target_surplus_percent:Math.min(90,Math.max(0,Number(value("cTargetSurplus")||0))),prize_budget_override:Math.max(0,Number(value("cPrizeBudget")||0)),prize_generation_mode:cashPrizeManualOverride?"manual":"auto",
 prize_icons_error:markers.error||"",cash_tier_error:cashTierCheck.error||""};
}
async function createCompetitionArtwork(){
 const message=$("artworkMessage");message.textContent="Creating artwork…";
 try{
  const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=675;const ctx=canvas.getContext("2d");
  if(!ctx)throw new Error("Your browser could not create the artwork.");
  const file=$("cPhotoFile").files?.[0];let photo=null;
  if(file){if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("Choose a JPG, PNG or WebP photo under 8 MB.");photo=await new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("That photo could not be opened."))};img.src=url})}
  const gradient=ctx.createLinearGradient(0,0,1200,675);gradient.addColorStop(0,"#25251f");gradient.addColorStop(1,"#80621b");ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,675);
  if(photo){const scale=Math.max(1200/photo.width,675/photo.height),w=photo.width*scale,h=photo.height*scale;ctx.drawImage(photo,(1200-w)/2,(675-h)/2,w,h)}
  ctx.fillStyle="rgba(20,20,18,.62)";ctx.fillRect(0,0,1200,675);
  ctx.fillStyle="#f4c542";ctx.font="bold 34px Arial";ctx.fillText("PAWS & PRIZES",70,90);
  ctx.fillStyle="#ffffff";ctx.font="bold 62px Arial";const title=(value("cTitle").trim()||"YOUR NEXT PRIZE").toUpperCase();
  const words=title.split(/\\s+/);let line="",y=250,lines=[];for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>1040&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);
  lines.slice(0,3).forEach(t=>{ctx.fillText(t,70,y);y+=76});
  ctx.fillStyle="#f4c542";ctx.font="bold 42px Arial";ctx.fillText((value("cPrize").trim()||"WIN A GREAT PRIZE").slice(0,42),70,Math.min(540,y+45));
  ctx.fillStyle="#ffffff";ctx.font="bold 25px Arial";ctx.fillText(value("cStatus")==="live"?"ENTER FOR YOUR CHANCE TO WIN":"DEMO PREVIEW ONLY · NOT OPEN FOR ENTRY",70,620);
  ctx.font="100px Arial";ctx.fillText("🐾",1010,125);
  let data=canvas.toDataURL("image/jpeg",.78);for(let q=.68;q>=.42&&data.length>800000;q-=.08)data=canvas.toDataURL("image/jpeg",q);
  if(data.length>850000)throw new Error("The artwork is too large to save. Try a smaller or simpler photo.");
  $("cImage").value=data;message.textContent="Artwork created and added as the main competition image. Save the competition to keep it.";
  $("compPreview").classList.add("hidden");
 }catch(err){message.textContent=err.message||"Could not create artwork."}
}
$("createArtwork").addEventListener("click",createCompetitionArtwork);
async function buildGrowthCompetitionDraft(){
 const button=$("buildGrowthDraft"),message=$("gpBuildMessage");
 button.disabled=true;message.textContent="Preparing your competition, prize package and artwork…";
 try{
  const g=growthPlannerData(),p=g.plan;
  openComp(null);
  $("cTitle").value=["The Little Paws Big Win","The Paws & Prizes Cash Club","The Golden Paw Giveaway","The Pawsome Prize Party","The Golden Paw Headline Draw","The Golden Paw Mega Giveaway"][g.stage-1];
  $("cTheme").value="DEMO PREVIEW · Growth Planner Stage "+g.stage;
  $("cDescription").value="DEMO PREVIEW ONLY — This competition has been prepared by the Paws & Prizes Growth Planner for private website testing. It is not open for entry. No tickets can be purchased, no payments are accepted and no real prize is being offered. Prize package: £100 grand prize, two £25 prizes and five £10 prizes in the starter example. The prize breakdown and artwork are editable in Admin.";
  const prizeLines=g.stage===1?"£100 grand prize + 2 × £25 cash prizes + 5 × £10 cash prizes (8 demo prize positions)":
   "Multiple cash prizes with a total planned prize value of "+money(p.prize)+" (demo prize package — edit the individual awards before any real promotion).";
  $("cPrize").value=prizeLines;
  $("cPrizeValue").value=p.prize;
  $("cQuantity").value=p.quantity;
  $("cPrice").value=p.price.toFixed(2);
  $("cStart").value="";$("cClosing").value="";$("cStatus").value="draft";
  $("cRules").value="PRIVATE DEMO PREVIEW ONLY. This saved draft is not an invitation to enter and is not a live prize promotion. No entries, ticket purchases, payments, prize allocation or draw are available. Before any real promotion, the full prize package, entry routes, eligibility, terms, draw arrangements, prize funding and legal compliance must be independently reviewed and approved. Never change the advertised prize or delay a draw because sales are low.";
  $("cPrizeIcons").value="1 | 🏆 | Grand prize\n2 | 🐾 | Cash prize\n4 | 🐾 | Cash prize";
  $("cGallery").value="";$("cImage").value="";$("cPhotoFile").value="";
  await createCompetitionArtwork();
  if(!$("cImage").value)throw new Error("The artwork could not be created. You can try again or add your own photo.");
  const data=competitionDraftFromForm();
  if(data.prize_icons_error)throw new Error(data.prize_icons_error);
  const saved=await api("/api/admin/competitions",{method:"POST",body:JSON.stringify({
   title:data.title,theme:data.theme,description:data.description,prize:data.prize,prize_value:data.prize_value,
   ticket_quantity:data.ticket_quantity,ticket_price:data.ticket_price,start_date:"",closing_date:"",
   status:"draft",tickets_sold:0,image_url:data.image_url,gallery_images:"",rules:data.rules,prize_icons:data.prize_icons
  })});
  await loadAll();
  $("compFormPanel").classList.add("hidden");
  message.textContent="Your Stage "+g.stage+" competition draft has been saved (ID "+saved.id+"). It has not been published. Find it under Competitions to review or edit.";
  message.className="good";
 }catch(err){
  message.textContent=err.message||"The draft could not be created.";
  message.className="error";
 }finally{button.disabled=false}
}
$("buildGrowthDraft").addEventListener("click",buildGrowthCompetitionDraft);
$("refreshGrowthPlanner").addEventListener("click",()=>{renderGrowthPlanner();$("gpBuildMessage").textContent="Growth calculations refreshed from the records currently saved in Admin.";});
function readCashPrizeTiers(){
 const lines=value("cCashTiers").split(/\r?\n/).map(x=>x.trim()).filter(Boolean),tiers=[];let total=0,winners=0;
 for(const line of lines){const m=line.match(/^(\d+)\s*[x×]\s*£?\s*(\d+(?:\.\d{1,2})?)$/i);if(!m)return {error:"Use one cash tier per line, for example 3 x £750."};const count=Number(m[1]),enteredAmount=Number(m[2]),amount=Math.floor(enteredAmount);if(!Number.isSafeInteger(count)||count<1||count>100000||!Number.isFinite(enteredAmount)||enteredAmount<=0||amount<1||enteredAmount>10000000)return {error:"Each cash prize must be at least £1 after rounding down to a whole pound. Check the amount and number of winners."};winners+=count;total+=count*amount;tiers.push({count,amount});if(winners>100000)return {error:"There are too many prize positions. Please review the tiers."};}
 return {tiers,total,winners};
}
function updateCashPrizeTierTotal(){
 const result=readCashPrizeTiers(),summary=$("cashTierSummary");
 if(result.error){summary.textContent=result.error;summary.className="small error";const panel=$("competitionPricingAdvice");if(panel)panel.innerHTML="<strong>Live financial forecast paused</strong><p>"+result.error+" Correct the cash-prize tier format to refresh the forecast.</p>";return false;}
 $("cPrizeValue").value=result.total.toFixed(2);
 summary.textContent=result.winners?result.winners+" cash-prize winners · total prize commitment "+money(result.total):"No cash prize tiers added yet.";
 summary.className="small";updateCompetitionPricingAdvice();return true;
}
function updateCompetitionPricingAdvice(){
 const quantity=Math.floor(Number(value("cQuantity")||0)),mainPrize=Number(value("cPrizeValue")||0);
 const extraPrize=Math.floor(Math.max(0,Number(value("cExtraPrizeCost")||0))),prizeCost=mainPrize+extraPrize;
 const marketing=Math.max(0,Number(value("cMarketing")||0)),operating=Math.max(0,Number(value("cOperating")||0)),feeRate=Math.max(0,Number(value("cFeeRate")||0))/100,orderFee=Math.max(0,Number(value("cOrderFee")||0)),averagePerOrder=Math.max(1,Number(value("cAverageOrder")||1)),pawRate=Math.max(0,Number(value("cPawRate")||0))/100;
 const targetSales=Math.min(1,Math.max(.01,Number(value("cTargetSales")||50)/100)),targetMargin=Math.min(.90,Math.max(0,Number(value("cTargetSurplus")||0)/100));
 const panel=$("competitionPricingAdvice");if(!panel)return;
 if(quantity<1||prizeCost<=0){panel.innerHTML="<strong>Competition safety check · estimate only</strong><p>Enter ticket figures and cash prizes to calculate affordability.</p>";return;}
 function forecast(price,ratio){
  const sold=Math.floor(quantity*ratio),revenue=Number((sold*price).toFixed(2));
  const fees=Number((revenue*feeRate+Math.ceil(sold/averagePerOrder)*orderFee).toFixed(2));
  const beforePaw=Number((revenue-prizeCost-fees-marketing-operating).toFixed(2));
  const paw=Number((Math.max(0,beforePaw)*pawRate).toFixed(2));
  return {sold,revenue,fees,paw,profit:Number((beforePaw-paw).toFixed(2))};
 }
 const soldForTarget=Math.floor(quantity*targetSales),ordersForTarget=Math.ceil(soldForTarget/averagePerOrder);
 const fixedCosts=prizeCost+marketing+operating+ordersForTarget*orderFee;
 const priceDenominator=(1-feeRate)*(1-pawRate)-targetMargin;
 const requiredRevenue=priceDenominator>0?fixedCosts*(1-pawRate)/priceDenominator:Infinity;
 const recommended=soldForTarget>0&&Number.isFinite(requiredRevenue)?Math.ceil((requiredRevenue/soldForTarget)*100)/100:0;
 const chosen=Math.max(0,Number(value("cPrice")||0)),scenarios=[{ratio:.3,label:"Conservative"},{ratio:.5,label:"Expected"},{ratio:.7,label:"Strong"},{ratio:1,label:"Sell-out"}].map(r=>({...r,...forecast(chosen,r.ratio)}));
 let low=1,high=quantity,breakEven=null;while(low<=high){const mid=Math.floor((low+high)/2),f=forecast(chosen,mid/quantity);if(f.profit>=0){breakEven=mid;high=mid-1;}else low=mid+1;}
 const fmt=n=>"£"+Number(n||0).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
 const rows=scenarios.map(x=>"<tr><td>"+Math.round(x.ratio*100)+"% ("+x.sold.toLocaleString("en-GB")+")</td><td>"+fmt(x.revenue)+"</td><td>"+fmt(x.fees)+"</td><td>"+fmt(x.paw)+"</td><td style='font-weight:700;color:"+(x.profit>=0?"#16834a":"#b42318")+"'>"+fmt(x.profit)+"</td></tr>").join("");
 const advice=recommended?"Suggested ticket price: "+fmt(recommended)+" to target "+(targetMargin*100).toFixed(1)+"% net surplus at "+Math.round(targetSales*100)+"% sales, using the costs entered.":"No suitable ticket price found under £1,000. Review the ticket quantity, prize budget or costs.";
 const risk=breakEven===null?"Even a sell-out does not cover the entered costs.":breakEven>Math.ceil(quantity*.7)?"Warning: break-even requires more than 70% of tickets to sell.":breakEven>Math.ceil(quantity*.5)?"Caution: break-even requires more than half the tickets to sell.":"Break-even is within half of the available tickets.";
 panel.innerHTML="<strong>Competition safety check · estimate only</strong><p>"+advice+"</p><p><strong>Break-even:</strong> "+(breakEven===null?"Not reached, even at sell-out":breakEven.toLocaleString("en-GB")+" tickets ("+(breakEven/quantity*100).toFixed(1)+"% sold)")+"</p><p>"+risk+"</p><p>Maximum possible ticket revenue: "+fmt(quantity*chosen)+". This is not expected income.</p><div style='overflow-x:auto'><table style='width:100%'><thead><tr><th>Sales</th><th>Revenue</th><th>Fees</th><th>Paw Fund</th><th>Surplus</th></tr></thead><tbody>"+rows+"</tbody></table></div><p class='small'>Includes cash prize commitment "+fmt(prizeCost)+", paid advertising "+fmt(marketing)+", other operating costs "+fmt(operating)+", payment fees "+(feeRate*100).toFixed(2)+"% + "+fmt(orderFee)+" per order, "+averagePerOrder+" tickets/order and "+(pawRate*100).toFixed(1)+"% Paw Fund on positive surplus. VAT, tax, refunds, chargebacks and free-entry route costs still need separate accounting. Estimates are not guaranteed profit.</p><button type='button' class='btn' id='useSuggestedPrice' "+(!recommended?"disabled":"")+">Use suggested ticket price</button>";
 const use=$("useSuggestedPrice");if(use)use.onclick=()=>{$("cPrice").value=recommended.toFixed(2);if(!cashPrizeManualOverride)generateSuggestedCashPrizes();updateCompetitionPricingAdvice();};
}
function generateSuggestedCashPrizes(){
 const quantity=Math.floor(Number(value("cQuantity")||0)),price=Number(value("cPrice")||0);
 const marketing=Math.max(0,Number(value("cMarketing")||0)),operating=Math.max(0,Number(value("cOperating")||0)),feeRate=Math.max(0,Number(value("cFeeRate")||0))/100,orderFee=Math.max(0,Number(value("cOrderFee")||0)),average=Math.max(1,Number(value("cAverageOrder")||1)),pawRate=Math.max(0,Number(value("cPawRate")||0))/100;
 const targetSales=Math.min(1,Math.max(.01,Number(value("cTargetSales")||50)/100)),targetMargin=Math.min(.90,Math.max(0,Number(value("cTargetSurplus")||0)/100));
 const sold=Math.floor(quantity*targetSales),revenue=sold*price,fees=revenue*feeRate+Math.ceil(sold/average)*orderFee;
 const extra=Math.max(0,Number(value("cExtraPrizeCost")||0)),affordable=Math.floor(Math.max(0,(revenue-fees-marketing-operating-extra)*(1-pawRate)-revenue*targetMargin));
 const requested=Math.max(0,Number(value("cPrizeBudget")||0)),budget=Math.floor(requested>0?requested:affordable),panel=$("competitionPricingAdvice");
 if(quantity<10||price<=0||budget<50){if(panel)panel.innerHTML="<strong>Prize suggestion paused</strong><p>These figures do not yet support a useful cash-prize package. Increase expected ticket revenue, reduce costs or lower the requested surplus.</p>";return false;}
 if(requested>affordable){if(panel)panel.innerHTML="<strong>Prize budget is too high</strong><p>The requested £"+requested.toLocaleString("en-GB")+" is above the estimated affordable limit of £"+affordable.toLocaleString("en-GB")+". No prize tiers have been changed.</p>";return false;}
 const top=Math.floor((budget*.5)/10)*10,second=Math.floor((budget*.2/2)/5)*5,third=Math.floor((budget*.15/3)/5)*5;
 const tiers=[];if(top>=10)tiers.push("1 x £"+top);if(second>=5)tiers.push("2 x £"+second);if(third>=5)tiers.push("3 x £"+third);
 const used=top+2*second+3*third,smallPool=Math.max(0,budget-used),smallCount=Math.min(10,Math.floor(smallPool/10));
 if(smallCount>0){const small=Math.floor((smallPool/smallCount)/5)*5;if(small>=5)tiers.push(smallCount+" x £"+small);}
 const totalWinners=tiers.reduce((n,line)=>n+Number(line.match(/^(\d+)/)[1]),0);
 if(totalWinners>quantity||!tiers.length){if(panel)panel.innerHTML="<strong>Prize suggestion paused</strong><p>There is not enough room for a safe prize structure with this ticket quantity. Increase the quantity or adjust the budget.</p>";return false;}
 $("cCashTiers").value=tiers.join("\n");updateCashPrizeTierTotal();return true;
}
$("generateCashPrizes").addEventListener("click",()=>{cashPrizeManualOverride=false;generateSuggestedCashPrizes();});
$("cCashTiers").addEventListener("input",()=>{cashPrizeManualOverride=true;updateCashPrizeTierTotal();});
["cQuantity","cPrice","cExtraPrizeCost","cMarketing","cOperating","cFeeRate","cOrderFee","cAverageOrder","cPawRate","cTargetSales","cTargetSurplus","cPrizeBudget"].forEach(id=>$(id).addEventListener("input",()=>{updateCompetitionPricingAdvice();if(!cashPrizeManualOverride)generateSuggestedCashPrizes();}));

function previewCompetition(){
 const c=competitionDraftFromForm();
 const markers=(()=>{try{return JSON.parse(c.prize_icons||"[]")}catch{return []}})();
 $("compPreviewContent").innerHTML=(c.image_url?'<img src="'+esc(c.image_url)+'" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:10px;margin-bottom:14px">':'')+
 '<h2>'+esc(c.title||"Your competition title")+'</h2>'+
 (c.theme?'<p class="small">'+esc(c.theme)+'</p>':'')+
 '<p>'+esc(c.description||"Add a description to tell customers about this competition.")+'</p>'+
 '<p><strong>Prize:</strong> '+esc(c.prize||"Not set")+(c.prize_value?' · '+money(c.prize_value):'')+'</p>'+
 '<p><strong>Ticket price:</strong> '+money(c.ticket_price)+' · <strong>Tickets:</strong> '+c.ticket_quantity.toLocaleString("en-GB")+'</p>'+
 (markers.length?'<p><strong>Special prize markers:</strong> '+markers.map(m=>esc(m.emoji)+" "+esc(m.label||("Prize rank "+m.rank))).join(" · ")+'</p>':"")+
 (c.prize_icons_error?'<p class="error">'+esc(c.prize_icons_error)+'</p>':"")+
 '<p><strong>Starts:</strong> '+esc(c.start_date||"Not set")+'<br><strong>Closes:</strong> '+esc(c.closing_date||"Not set")+'</p>'+
 '<h3>Competition rules</h3><p>'+esc(c.rules||"Rules have not been added yet.")+'</p>';
 $("compPreview").classList.remove("hidden");
 $("compPreview").scrollIntoView({behavior:"smooth",block:"nearest"});
}
$("previewComp").addEventListener("click",previewCompetition);
$("checkCompetitionCompliance").addEventListener("click",async()=>{
 const output=$("competitionComplianceResult"),button=$("checkCompetitionCompliance");
 button.disabled=true;output.textContent="Checking competition details and owner approval records…";
 try{
  const report=await api("/api/admin/competitions/compliance-preview",{method:"POST",body:JSON.stringify({competition:competitionDraftFromForm()})});
  output.innerHTML="<strong>"+(report.blockers.length?"Not ready — "+report.blockers.length+" issue(s)":"Completeness checks passed — external approval still applies")+"</strong><ul>"+report.blockers.map(item=>"<li><strong>"+esc(item.label)+":</strong> "+esc(item.detail)+"</li>").join("")+"</ul><details><summary>View generated legal-pack draft</summary><pre style=\"white-space:pre-wrap\">"+esc(report.document_text||"")+"</pre></details><p>"+esc(report.disclaimer)+"</p>";
 }catch(error){output.textContent=error.message||"Could not complete the check."}
 finally{button.disabled=false}
});
updateCompetitionPricingAdvice();
$("compForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const id=value("compId");
 const data=competitionDraftFromForm();
 if(data.cash_tier_error){setMessage("compMessage",data.cash_tier_error);return;}
 if(data.prize_value<=0){setMessage("compMessage","Add at least one cash prize tier before saving this competition.");return;}
 delete data.cash_tier_error;
 const markerCheck=readPrizeIcons();if(markerCheck.error){setMessage("compMessage",markerCheck.error);return;}
 if(data.status==="live"){
  const missing=[];
  if(!data.title)missing.push("competition title");
  if(!data.description.trim())missing.push("description");
  if(!data.prize.trim())missing.push("prize name");
  if(!(data.prize_value>0))missing.push("prize value");
  if(!data.image_url.trim())missing.push("main image");
  if(!data.rules.trim())missing.push("competition rules");
  if(!(data.ticket_quantity>0))missing.push("ticket quantity greater than zero");
  if(!(data.ticket_price>0))missing.push("ticket price greater than zero");
  const planningSales=Math.min(1,Math.max(.01,Number(value("cTargetSales")||50)/100)),targetSurplus=Math.min(.90,Math.max(0,Number(value("cTargetSurplus")||0)/100)),safetySold=Math.floor(data.ticket_quantity*planningSales),safetyRevenue=safetySold*data.ticket_price,safetyFees=safetyRevenue*(Math.max(0,Number(value("cFeeRate")||0))/100)+Math.ceil(safetySold/Math.max(1,Number(value("cAverageOrder")||1)))*Math.max(0,Number(value("cOrderFee")||0)),safetyBeforePaw=safetyRevenue-safetyFees-data.prize_value-Math.max(0,Number(value("cExtraPrizeCost")||0))-Math.max(0,Number(value("cOperating")||0)),safetyProfit=safetyBeforePaw-Math.max(0,safetyBeforePaw)*(Math.max(0,Number(value("cPawRate")||0))/100);
  if(safetyProfit<safetyRevenue*targetSurplus)missing.push("a prize budget that meets your chosen surplus at "+Math.round(planningSales*100)+"% planned sales");
  if(!data.start_date)missing.push("start date");
  if(!data.closing_date)missing.push("closing date");
  if(data.tickets_sold>data.ticket_quantity)missing.push("tickets sold not exceeding ticket quantity");
  if(data.start_date&&data.closing_date&&new Date(data.closing_date)<=new Date(data.start_date))missing.push("closing date after start date");
  if(missing.length){setMessage("compMessage","Cannot publish yet. Please add/check: "+missing.join(", ")+".");return;}
  if(!confirm("Publish this competition as LIVE? It may become visible on your public website."))return;
 }
 try{
  const result=await api(id?"/api/admin/competitions/"+id:"/api/admin/competitions",{
   method:id?"PUT":"POST",body:JSON.stringify(data)
  });
  const successMessage = result.follow_on_draft_id
   ? (id?"Competition published and next draft #":"Competition published and next draft #")+result.follow_on_draft_id+" created for your review."
   : (id?"Competition updated successfully.":"Competition created successfully.");
  setMessage("compMessage",successMessage,true);
  await loadAll();$("compFormPanel").classList.add("hidden");
  showView("competitions");
 }catch(err){setMessage("compMessage",err.message)}
});
$("testInviteForm").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.submitter,output=$("testInviteMessage");button.disabled=true;output.hidden=false;output.textContent="Creating a personal invitation…";
 try{
  const result=await api("/api/admin/test-invites",{method:"POST",body:JSON.stringify({email:value("testInviteEmail").trim()})});
  const link=location.origin+"/test/register?invite="+encodeURIComponent(result.invite.token);
  output.innerHTML='<strong>Invitation created for '+esc(result.invite.email)+'.</strong><p>Copy this private link and send it to them. It expires in 7 days and can only be used once.</p><input readonly id="testInviteLink" value="'+esc(link)+'" style="width:100%"><button class="btn" type="button" id="copyTestInviteLink">Copy invitation link</button>';
  $("testInviteEmail").value="";await loadAll();
 }catch(err){output.textContent=err.message}finally{button.disabled=false}
});
document.addEventListener("click",async e=>{
 const copy=e.target.closest("#copyTestInviteLink");
 if(copy){const input=$("testInviteLink");input.select();try{await navigator.clipboard.writeText(input.value);copy.textContent="Copied";}catch{copy.textContent="Select and copy the link above";}return;}
 const revoke=e.target.closest("[data-test-invite-revoke]");
 if(revoke){if(!confirm("Revoke this unused tester invitation?"))return;revoke.disabled=true;try{await api("/api/admin/test-invites",{method:"POST",body:JSON.stringify({action:"revoke",invite_id:Number(revoke.dataset.testInviteRevoke)})});await loadAll();}catch(err){alert(err.message)}finally{revoke.disabled=false}return;}
});
document.addEventListener("click",async e=>{
 const edit=e.target.closest("[data-edit]");
 const duplicate=e.target.closest("[data-duplicate]");
 const del=e.target.closest("[data-delete]");
 const txdel=e.target.closest("[data-txdelete]");
 const appsave=e.target.closest("[data-appsave]");
 const walletCredit=e.target.closest("[data-test-wallet-credit]");
 const walletReset=e.target.closest("[data-test-wallet-reset]");
 if(walletCredit){
  const id=Number(walletCredit.dataset.testWalletCredit),amount=Number(document.querySelector('[data-test-wallet-amount="'+id+'"]')?.value||0);
  if(!Number.isFinite(amount)||amount<1||amount>1000){alert("Enter a top-up between £1 and £1,000.");return;}
  walletCredit.disabled=true;
  try{await api("/api/admin/test-wallets",{method:"POST",body:JSON.stringify({action:"credit",member_id:id,amount_pence:Math.round(amount*100)})});await loadAll();alert("Fictional practice credit added.");}
  catch(err){alert(err.message)}finally{walletCredit.disabled=false}
  return;
 }
 if(walletReset){
  const id=Number(walletReset.dataset.testWalletReset);
  if(!confirm("Reset this tester's fictional demo balance to £0?"))return;
  walletReset.disabled=true;
  try{await api("/api/admin/test-wallets",{method:"POST",body:JSON.stringify({action:"reset",member_id:id})});await loadAll();alert("Fictional practice balance reset.");}
  catch(err){alert(err.message)}finally{walletReset.disabled=false}
  return;
 }
 const privacyExport=e.target.closest("[data-privacy-export]");
 if(privacyExport){
  const id=Number(privacyExport.dataset.privacyExport);privacyExport.disabled=true;privacyExport.textContent="Preparing…";
  try{
   const response=await fetch("/api/admin/privacy-requests/"+id+"/export",{credentials:"same-origin",cache:"no-store"});
   if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.error||"Could not create the data export.");}
   const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement("a");
   link.href=url;link.download="paws-and-prizes-customer-data-request-"+id+".json";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }catch(err){alert(err.message||"Could not create the data export.");}
  finally{privacyExport.disabled=false;privacyExport.textContent="Export identity data";}
  return;
 }
 const privacySave=e.target.closest("[data-privacy-save]");
 if(privacySave){
  const id=Number(privacySave.dataset.privacySave);
  const status=document.querySelector('[data-privacy-status="'+id+'"]')?.value||"received";
  const adminResponse=document.querySelector('[data-privacy-response="'+id+'"]')?.value||"";
  const staffNotes=document.querySelector('[data-privacy-notes="'+id+'"]')?.value||"";
  privacySave.disabled=true;privacySave.textContent="Saving…";
  try{await api("/api/admin/privacy-requests",{method:"POST",body:JSON.stringify({action:"update",request_id:id,status,admin_response:adminResponse,staff_notes:staffNotes})});await loadAll();}
  catch(err){alert(err.message||"Could not update privacy request.");}
  finally{privacySave.disabled=false;privacySave.textContent="Save update";}
  return;
 }
 if(edit){const c=competitions.find(x=>String(x.id)===edit.dataset.edit);if(c)openComp(c)}
 if(duplicate){const c=competitions.find(x=>String(x.id)===duplicate.dataset.duplicate);if(c){openComp(c,true);$("compMessage").textContent="This is a new draft. Review the details and save it when ready; the original competition will not be changed."}}
 if(del){
  const c=competitions.find(x=>String(x.id)===del.dataset.delete);
  if(c&&confirm("Delete competition '"+c.title+"'? This cannot be undone.")){
   try{await api("/api/admin/competitions/"+c.id,{method:"DELETE"});await loadAll()}
   catch(err){alert(err.message)}
  }
 }
 if(txdel&&confirm("Delete this transaction record?")){
  try{await api("/api/admin/transactions/"+txdel.dataset.txdelete,{method:"DELETE"});await loadAll()}
  catch(err){alert(err.message)}
 }
 if(appsave){
  const id=appsave.dataset.appsave;
  const status=document.querySelector('[data-appstatus="'+id+'"]').value;
  const award=Number(document.querySelector('[data-appaward="'+id+'"]').value||0);
  const notes=document.querySelector('[data-appnotes="'+id+'"]').value;
  try{await api("/api/admin/fund-applications/"+id,{method:"PATCH",body:JSON.stringify({status,award_amount:award,admin_notes:notes})});await loadAll()}
  catch(err){alert(err.message)}
 }
});
$("orderSearch").addEventListener("input",renderOrders);
$("orderForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={customer_name:value("oName").trim(),customer_email:value("oEmail").trim(),competition_id:value("oCompetition")?Number(value("oCompetition")):null,amount:value("oAmount"),order_reference:value("oReference").trim(),status:value("oStatus"),payment_reference:value("oPaymentRef").trim(),admin_notes:value("oNotes").trim()};
 const button=$("saveOrder");button.disabled=true;
 try{await api("/api/admin/orders",{method:"POST",body:JSON.stringify(data)});$("orderForm").reset();$("oAmount").value="0";setMessage("orderMessage","Order record saved. No payment or ticket has been verified or issued.",true);await loadAll()}
 catch(err){setMessage("orderMessage",err.message)}finally{button.disabled=false}
});
document.addEventListener("click",async e=>{
 const save=e.target.closest("[data-order-save]");
 if(save){const id=save.dataset.orderSave;const status=document.querySelector('[data-order-status="'+id+'"]').value;
  try{await api("/api/admin/orders/"+id,{method:"PATCH",body:JSON.stringify({status})});await loadAll()}
  catch(err){alert(err.message)}
 }
});
async function loadLaunchControl(){
 try{
  const state=await api("/api/admin/launch");
  const checks=state.checklist||{};
  document.querySelectorAll("[data-launch-check]").forEach(input=>{input.checked=checks[input.dataset.launchCheck]===true;});
  const live=state.site_mode==="live",platformReady=state.platform_ready===true;
  $("launchModeBadge").textContent=live?"WEBSITE LIVE":"SETUP MODE";
  $("launchModeBadge").className="pill "+(live?"live":"draft");
  $("launchStatus").textContent=live?"Your public website is live. Switch to maintenance mode whenever you need to pause public access.":platformReady?"Your public website is in setup mode. Complete and save every launch check before going live.":"Your public website is in setup mode. Core customer accounts, approved payments, email delivery and automated safeguards are still being built and tested, so the live switch is locked.";
  $("goLiveButton").disabled=live||!platformReady||!Array.from(document.querySelectorAll("[data-launch-check]")).every(input=>input.checked);
  $("maintenanceButton").disabled=!live;
 }catch(err){$("launchStatus").textContent="Unable to load launch settings: "+err.message;$("goLiveButton").disabled=true;}
}
$("saveLaunchChecklist").addEventListener("click",async()=>{
 const checks={};document.querySelectorAll("[data-launch-check]").forEach(input=>checks[input.dataset.launchCheck]=input.checked);
 try{await api("/api/admin/launch",{method:"POST",body:JSON.stringify({action:"save_checklist",checklist:checks})});setMessage("launchMessage","Launch checklist saved. The website remains in its current mode.",true);await loadLaunchControl();}
 catch(err){setMessage("launchMessage",err.message);}
});
$("goLiveButton").addEventListener("click",async()=>{
 const allChecked=Array.from(document.querySelectorAll("[data-launch-check]")).every(input=>input.checked);
 if(!allChecked){setMessage("launchMessage","Complete every launch check first.");return;}
 if(!confirm("Make the public Paws & Prizes website live? Only continue after every legal, registration, provider and technical requirement is genuinely complete."))return;
 try{await api("/api/admin/launch",{method:"POST",body:JSON.stringify({action:"go_live"})});setMessage("launchMessage","Website is now live.",true);await loadLaunchControl();}
 catch(err){setMessage("launchMessage",err.message);}
});
$("maintenanceButton").addEventListener("click",async()=>{
 if(!confirm("Switch the public website to maintenance mode? Your private admin will remain available."))return;
 try{await api("/api/admin/launch",{method:"POST",body:JSON.stringify({action:"maintenance"})});setMessage("launchMessage","Website switched to maintenance mode.",true);await loadLaunchControl();}
 catch(err){setMessage("launchMessage",err.message);}
});
$("refreshBusinessIntel").addEventListener("click",loadBusinessIntelligence);
$("socialMetricsForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={};
 ["facebook","instagram","tiktok","youtube"].forEach(k=>{
  const cap=k[0].toUpperCase()+k.slice(1);
  data["social_"+k+"_url"]=value("sm"+cap+"Url").trim();
  data["social_"+k+"_followers"]=value("sm"+cap+"Followers").trim();
 });
 const button=$("saveSocialMetrics");button.disabled=true;
 try{await api("/api/admin/settings",{method:"PUT",body:JSON.stringify(data)});ownerSettings={...ownerSettings,...data};setMessage("socialMetricsMessage","Social channel figures saved. These are manual figures until official connections are set up.",true)}
 catch(err){setMessage("socialMetricsMessage",err.message)}finally{button.disabled=false}
});
$("socialDraftForm").addEventListener("submit",async e=>{
 e.preventDefault();const button=$("generateSocialDrafts"),message=$("socialDraftMessage"),competitionId=Number(value("spCompetition"));
 if(!competitionId){message.textContent="Create a competition draft first.";return;}
 button.disabled=true;message.textContent="Preparing Facebook and Instagram drafts…";
 try{const result=await api("/api/admin/social-posts",{method:"POST",body:JSON.stringify({action:"generate",competition_id:competitionId})});message.textContent=result.created+" promotion drafts prepared. Edit and review them below.";await loadAll();}
 catch(err){message.textContent=err.message;}finally{button.disabled=false;}
});
document.addEventListener("click",async e=>{
 const save=e.target.closest("[data-social-save]"),approve=e.target.closest("[data-social-approve]"),cancel=e.target.closest("[data-social-cancel]");
 const target=save||approve||cancel;if(!target)return;
 const id=Number(target.dataset.socialSave||target.dataset.socialApprove||target.dataset.socialCancel);
 const action=save?"save":approve?"approve":"cancel";
 const payload=action==="save"?{action,caption:document.querySelector('[data-social-caption="'+id+'"]').value,scheduled_for:document.querySelector('[data-social-time="'+id+'"]').value}:{action};
 target.disabled=true;
 try{await api("/api/admin/social-posts/"+id,{method:"PATCH",body:JSON.stringify(payload)});await loadAll();}
 catch(err){alert(err.message);target.disabled=false;}
});
$("settingsForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={business_name:value("sBusiness").trim(),support_email:value("sEmail").trim(),paw_fund_percent:value("sFund"),paw_fund_open:String($("sPawFundOpen").checked),paw_fund_eligibility:value("sPawFundEligibility").trim(),vat_reserve_percent:value("sVatReserve"),operating_reserve_percent:value("sOpsReserve"),payroll_reserve_percent:value("sPayrollReserve"),corporation_tax_reserve_percent:value("sCorpTaxReserve"),default_ticket_price:value("sTicketPrice"),default_ticket_quantity:value("sTicketQuantity"),default_comp_marketing_cost:value("sDefaultAds"),default_comp_operating_cost:value("sDefaultOperating"),default_comp_fee_rate:value("sDefaultFeeRate"),default_comp_order_fee:value("sDefaultOrderFee"),default_comp_average_order:value("sDefaultAverageOrder"),default_comp_paw_rate:value("sDefaultPawRate"),default_comp_target_sales:value("sDefaultTargetSales"),default_comp_target_margin:value("sDefaultTargetSurplus"),internal_notes:value("sNotes"),
  legal_operator_name:value("sLegalName").trim(),legal_contact_address:value("sLegalAddress").trim(),legal_review_approved:String($("sLegalApproved").checked),legal_template_version:value("sLegalVersion").trim(),legal_review_reference:value("sLegalReference").trim(),payment_provider_approved:String($("sProviderApproved").checked),payment_provider_name:value("sProviderName").trim(),payment_provider_reference:value("sProviderReference").trim(),free_route_equal_chance:String($("sFreeParity").checked),privacy_notice_ready:String($("sPrivacyReady").checked),complaints_process_ready:String($("sComplaintsReady").checked),player_protection_ready:String($("sProtectionReady").checked),prize_funding_confirmed:String($("sPrizeFunding").checked),winner_terms:value("sWinnerTerms").trim(),refund_policy:value("sRefundPolicy").trim(),cancellation_policy:value("sCancellationPolicy").trim(),complaints_process:value("sComplaintsProcess").trim(),privacy_policy_url:value("sPrivacyUrl").trim()};
 const button=$("saveSettings");button.disabled=true;
 try{await api("/api/admin/settings",{method:"PUT",body:JSON.stringify(data)});ownerSettings={...ownerSettings,...data};render();renderMoneyPots();setMessage("settingsMessage","Owner settings saved.",true)}
 catch(err){setMessage("settingsMessage",err.message)}finally{button.disabled=false}
});
$("savePlanProgress").addEventListener("click",async()=>{
 const progress={};document.querySelectorAll("[data-plan-task]").forEach(box=>{progress[box.dataset.planTask]=box.checked});
 const data={business_name:value("sBusiness").trim(),support_email:value("sEmail").trim(),paw_fund_percent:value("sFund"),vat_reserve_percent:value("sVatReserve"),operating_reserve_percent:value("sOpsReserve"),payroll_reserve_percent:value("sPayrollReserve"),corporation_tax_reserve_percent:value("sCorpTaxReserve"),default_ticket_price:value("sTicketPrice"),default_ticket_quantity:value("sTicketQuantity"),default_comp_marketing_cost:value("sDefaultAds"),default_comp_operating_cost:value("sDefaultOperating"),default_comp_fee_rate:value("sDefaultFeeRate"),default_comp_order_fee:value("sDefaultOrderFee"),default_comp_average_order:value("sDefaultAverageOrder"),default_comp_paw_rate:value("sDefaultPawRate"),default_comp_target_sales:value("sDefaultTargetSales"),default_comp_target_margin:value("sDefaultTargetSurplus"),internal_notes:value("sNotes"),plan_progress_v3:JSON.stringify(progress)};
 const button=$("savePlanProgress");button.disabled=true;
 try{await api("/api/admin/settings",{method:"PUT",body:JSON.stringify(data)});ownerSettings={...ownerSettings,...data};renderPlanChecklist();setMessage("planMessage","Business plan progress saved.",true)}
 catch(err){setMessage("planMessage",err.message)}finally{button.disabled=false}
});
if($("socialPlanForm")) $("socialPlanForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={social_audience:value("socialAudience"),social_message:value("socialMessage"),social_pillars:value("socialPillars"),social_calendar:value("socialCalendar"),social_launch:value("socialLaunch"),social_budget:value("socialBudget")};
 const button=$("saveSocialPlan");button.disabled=true;
 try{await api("/api/admin/settings",{method:"PUT",body:JSON.stringify(data)});ownerSettings={...ownerSettings,...data};setMessage("socialPlanMessage","Marketing plan saved in your private admin.",true)}
 catch(err){setMessage("socialPlanMessage",err.message)}finally{button.disabled=false}
});
$("websiteForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={};
 document.querySelectorAll("[data-content-key]").forEach(field=>{
  data[field.dataset.contentKey]=field.value.trim();
 });
 const button=$("saveWebsite");button.disabled=true;
 try{
  await api("/api/admin/site-content",{method:"PUT",body:JSON.stringify(data)});
  siteContent={...siteContent,...data};
  setMessage("websiteMessage","Website changes saved. Refresh the public website to see them.",true);
 }catch(err){setMessage("websiteMessage",err.message)}
 finally{button.disabled=false}
});
$("payoutForm").addEventListener("submit",async e=>{
 e.preventDefault();const data={customer_name:value("poName").trim(),customer_email:value("poEmail").trim(),amount:Number(value("poAmount")),requested_date:value("poDate"),payout_method:value("poMethod").trim(),admin_notes:value("poNotes").trim()};
 try{const result=await api("/api/admin/payouts",{method:"POST",body:JSON.stringify(data)});$("payoutForm").reset();setMessage("payoutMessage",result.status==="manual_review"?"Request recorded and held for manual review (> £1,000).":"Request recorded in the automatic queue (≤ £1,000). Automatic transfers are not connected yet.",true);await refreshPayoutViews()}catch(err){setMessage("payoutMessage",err.message)}
});
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-payout-save]");if(!b)return;const id=b.dataset.payoutSave;
 const data={status:document.querySelector('[data-payout-status="'+id+'"]').value,payment_reference:document.querySelector('[data-payout-ref="'+id+'"]').value,admin_notes:document.querySelector('[data-payout-notes="'+id+'"]').value};
 try{await api("/api/admin/payouts/"+id,{method:"PATCH",body:JSON.stringify(data)});await refreshPayoutViews()}catch(err){alert(err.message)}
});
$("fundPaymentForm").addEventListener("submit",async e=>{
 e.preventDefault();const data={application_id:Number(value("fpApplication")),payment_date:value("fpDate"),amount:Number(value("fpAmount")),payment_reference:value("fpReference").trim(),notes:value("fpNotes").trim()};
 const button=e.submitter;if(button)button.disabled=true;
 try{await api("/api/admin/fund-payments",{method:"POST",body:JSON.stringify(data)});$("fundPaymentForm").reset();setMessage("fundPaymentMessage","Payment recorded. Remember to reconcile it to your bank record.",true);await loadAll()}
 catch(err){setMessage("fundPaymentMessage",err.message)}finally{if(button)button.disabled=false}
});
$("ticketEntryForm").addEventListener("submit",async e=>{
 e.preventDefault();const numbers=value("teNumbers").split(/[\\s,;]+/).filter(Boolean).map(Number);
 if(numbers.some(n=>!Number.isInteger(n))){setMessage("ticketEntryMessage","Enter whole ticket numbers separated by commas or spaces.");return;}
 const data={competition_id:Number(value("teCompetition")),order_reference:value("teOrder").trim(),customer_name:value("teName").trim(),customer_email:value("teEmail").trim(),payment_reference:value("tePayment").trim(),ticket_numbers:numbers};
 try{const r=await api("/api/admin/tickets",{method:"POST",body:JSON.stringify(data)});$("ticketEntryForm").reset();setMessage("ticketEntryMessage",r.added+" ticket entries recorded.",true);await refreshTicketViews()}catch(err){setMessage("ticketEntryMessage",err.message)}
});
$("postalEntryForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={competition_id:Number(value("peCompetition")),full_name:value("peName").trim(),date_of_birth:value("peDob"),postal_address:value("peAddress").trim(),email:value("peEmail").trim(),phone:value("pePhone").trim()};
 const button=e.submitter;if(button)button.disabled=true;
 try{const result=await api("/api/admin/postal-entries",{method:"POST",body:JSON.stringify(data)});$("postalEntryForm").reset();setMessage("postalEntryMessage","Postal submission #"+result.id+" recorded and awaiting review. No ticket has been allocated.",true);await refreshTicketViews()}
 catch(error){setMessage("postalEntryMessage",error.message)}
 finally{if(button)button.disabled=false}
});
document.addEventListener("click",async e=>{
 const approve=e.target.closest("[data-postal-approve]");
 const reject=e.target.closest("[data-postal-reject]");
 if(approve){
  const id=Number(approve.dataset.postalApprove);approve.disabled=true;
  try{const result=await api("/api/admin/postal-entries/"+id,{method:"PATCH",body:JSON.stringify({action:"approve"})});setMessage("postalEntryMessage","Postal entry approved. Random ticket #"+result.ticket_number+" allocated.",true);await refreshTicketViews()}
  catch(error){setMessage("postalEntryMessage",error.message);approve.disabled=false}
  return;
 }
 if(reject){
  const id=Number(reject.dataset.postalReject),reason=prompt("Why is this postal entry invalid? This reason will be recorded.");
  if(!reason||!reason.trim())return;
  reject.disabled=true;
  try{await api("/api/admin/postal-entries/"+id,{method:"PATCH",body:JSON.stringify({action:"reject",reason:reason.trim()})});setMessage("postalEntryMessage","Postal submission rejected with a recorded reason.",true);await refreshTicketViews()}
  catch(error){setMessage("postalEntryMessage",error.message);reject.disabled=false}
 }
});
$("drawForm").addEventListener("submit",async e=>{
 e.preventDefault();const c=competitions.find(x=>Number(x.id)===Number(value("dCompetition")));if(!c)return;
 if(!confirm("Run the final draw for "+c.title+"? This permanently records the result and blocks another draw."))return;
 try{await api("/api/admin/draws",{method:"POST",body:JSON.stringify({competition_id:Number(c.id)})});setMessage("drawMessage","Draw completed and recorded.",true);await loadAll()}catch(err){setMessage("drawMessage",err.message)}
});
$("winnerForm").addEventListener("submit",async e=>{
 e.preventDefault();const data={competition_id:Number(value("wCompetition")),winner_name:value("wName").trim(),winner_email:value("wEmail").trim(),draw_date:value("wDrawDate"),verification_status:value("wVerification"),contact_status:value("wContact"),prize_status:value("wPrizeStatus"),dispatch_reference:value("wTracking").trim(),admin_notes:value("wNotes").trim()};
 try{await api("/api/admin/winners",{method:"POST",body:JSON.stringify(data)});$("winnerForm").reset();setMessage("winnerMessage","Winner record saved.",true);await loadAll()}catch(err){setMessage("winnerMessage",err.message)}
});
document.addEventListener("click",async e=>{
 const tb=e.target.closest("[data-ticketsave]");if(tb){const id=tb.dataset.ticketsave;try{await api("/api/admin/tickets/"+id,{method:"PATCH",body:JSON.stringify({entry_status:document.querySelector('[data-ticketstatus="'+id+'"]').value})});await refreshTicketViews()}catch(err){alert(err.message)}return;}
 const b=e.target.closest("[data-winnersave]");if(!b)return;const id=b.dataset.winnersave;
 const data={verification_status:document.querySelector('[data-wverify="'+id+'"]').value,contact_status:document.querySelector('[data-wcontact="'+id+'"]').value,prize_status:document.querySelector('[data-wprize="'+id+'"]').value,dispatch_reference:document.querySelector('[data-wtracking="'+id+'"]').value,admin_notes:document.querySelector('[data-wnotes="'+id+'"]').value};
 try{await api("/api/admin/winners/"+id,{method:"PATCH",body:JSON.stringify(data)});await loadAll()}catch(err){alert(err.message)}
});
$("staffForm").addEventListener("submit",async e=>{
 e.preventDefault();const data={full_name:value("staffName").trim(),role_title:value("staffRole").trim(),worker_type:value("staffType"),pay_basis:value("staffBasis"),rate_amount:Number(value("staffRate")),start_date:value("staffStart"),status:value("staffStatus"),notes:value("staffNotes").trim()};
 try{await api("/api/admin/staff",{method:"POST",body:JSON.stringify(data)});$("staffForm").reset();$("staffRate").value="0";await refreshPeopleViews();setMessage("staffMessage","Person added.",true)}catch(err){setMessage("staffMessage",err.message)}
});
$("payrollForm").addEventListener("submit",async e=>{
 e.preventDefault();const data={staff_id:Number(value("payStaff")),pay_period:value("payPeriod").trim(),payment_date:value("payDate"),gross_amount:Number(value("payGross")),employer_cost:Number(value("payEmployer")),pension_amount:Number(value("payPension")),status:value("payStatus"),notes:value("payNotes").trim()};
 try{await api("/api/admin/payroll",{method:"POST",body:JSON.stringify(data)});$("payrollForm").reset();$("payDate").value=new Date().toISOString().slice(0,10);await refreshPeopleViews();setMessage("payMessage","Pay record saved.",true)}catch(err){setMessage("payMessage",err.message)}
});
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-staff-save]");if(!b)return;
 const id=b.dataset.staffSave,status=document.querySelector('[data-staff-status="'+id+'"]').value;
 try{await api("/api/admin/staff/"+id,{method:"PATCH",body:JSON.stringify({status})});await refreshPeopleViews()}catch(err){alert(err.message)}
});
$("potMovementForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={pot_key:value("potName"),movement_type:value("potAction"),amount:Number(value("potAmount")),movement_date:value("potDate"),note:value("potNote").trim()};
 try{await api("/api/admin/pot-movements",{method:"POST",body:JSON.stringify(data)});$("potMovementForm").reset();$("potDate").value=new Date().toISOString().slice(0,10);await refreshPotMovementViews();setMessage("potMessage","Pot movement recorded.",true)}
 catch(err){setMessage("potMessage",err.message)}
});
$("financeForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={type:value("fType"),category:value("fCategory"),
 description:value("fDescription").trim(),amount:Number(value("fAmount")),
 transaction_date:value("fDate"),competition_id:value("fCompetition")?Number(value("fCompetition")):null};
 try{
  await api("/api/admin/transactions",{method:"POST",body:JSON.stringify(data)});
  $("financeForm").reset();$("fDate").value=new Date().toISOString().slice(0,10);
  await loadAll();setMessage("financeMessage","Transaction recorded.",true);
 }catch(err){setMessage("financeMessage",err.message)}
});
async function logout(){
 try{await fetch("/api/admin/logout",{method:"POST"})}finally{location.replace("/admin/login")}
}
$("logout").addEventListener("click",logout);$("settingsLogout").addEventListener("click",logout);
$("refresh").addEventListener("click",()=>{loadAll();loadLaunchControl();loadBusinessIntelligence()});
$("refreshHealth").addEventListener("click",()=>renderHealth());
$("refreshActivity").addEventListener("click",async()=>{try{activity=await api("/api/admin/activity");renderActivity()}catch(err){$("activityTable").textContent=err.message}});
$("exportFinance").addEventListener("click",()=>{
 const rows=[["Date","Type","Category","Description","Amount","Competition ID"],
 ...transactions.map(t=>[t.transaction_date,t.type,t.category,t.description,t.amount,t.competition_id||""])];
 const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\\r\\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="paws-and-prizes-transactions.csv";a.click();URL.revokeObjectURL(url);
});
// Demo finance mirror loads with the finance view; no five-second polling to conserve D1 reads.
(async()=>{
 try{
  const response=await fetch("/api/admin/session",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok){location.replace("/admin/login");return}
  $("fDate").value=new Date().toISOString().slice(0,10);$("potDate").value=new Date().toISOString().slice(0,10);$("payDate").value=new Date().toISOString().slice(0,10);
  await loadAll();
   loadLaunchControl();
   loadBusinessIntelligence();
 }catch(e){$("loadMessage").textContent="Unable to check your session. Please sign in again."}
})();
</script>
<script>
/* Independent dashboard navigation: works even if the main dashboard script fails. */
(function(){
  function openAdminSection(name){
    if(!name) return false;
    var target=document.getElementById("view-"+name);
    if(!target) return false;
    document.querySelectorAll("main section[id^='view-']").forEach(function(section){
      section.classList.add("hidden");
    });
    target.classList.remove("hidden");
    document.querySelectorAll(".nav[data-view]").forEach(function(button){
      var active=button.getAttribute("data-view")===name;
      button.classList.toggle("active",active);
      if(active) button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    });
    try{history.replaceState(null,"","#"+encodeURIComponent(name));}catch(e){}
    return true;
  }
  document.addEventListener("click",function(event){
    var button=event.target.closest(".nav[data-view], [data-goto]");
    if(!button) return;
    var name=button.getAttribute("data-view")||button.getAttribute("data-goto");
    if(openAdminSection(name)){
      event.preventDefault();
      event.stopImmediatePropagation();
      window.scrollTo(0,0);
    }
  },true);
  document.addEventListener("click",function(event){
    var createButton=event.target&&event.target.closest?event.target.closest("#newComp"):null;
    if(!createButton) return;
    event.preventDefault();
    if(typeof window.openCompetitionForm==="function") window.openCompetitionForm();
    else alert("The competition form did not finish loading. Please refresh the admin dashboard and try again.");
  },true);
  window.addEventListener("hashchange",function(){
    var name=decodeURIComponent((location.hash||"").slice(1));
    if(name) openAdminSection(name);
  });
  var initial=decodeURIComponent((location.hash||"").slice(1));
  if(initial) openAdminSection(initial);
})();
</script></body></html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();

    try {
      const customerAuthResponse = await handleCustomerAuth(request, env, path, method, ensureTables);
      if (customerAuthResponse) return customerAuthResponse;

      if (path === "/api/test/register" && method === "POST") {
        if (!env.DB) return json({error:"Private testing registration is not configured yet."},503);
        await ensureTables(env);
        const data=await body(request);
        const email=String(data?.email||"").trim().toLowerCase();
        const name=String(data?.name||"").trim();
        const password=String(data?.password||"");
        if(data?.age_confirmed!==true) return json({error:"You must confirm that you are 18 or over to register."},403);
        const inviteToken=String(data?.invite_token||"").trim();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>200||name.length<2||name.length>100||password.length<12||password.length>128) return json({error:"Enter a valid name and email, and use a password of at least 12 characters."},400);
        const exists=await env.DB.prepare("SELECT id FROM test_members WHERE email=?").bind(email).first();
        if(exists)return json({error:"An account already exists for that email. Please sign in."},409);
        if(inviteToken){
          if(!/^[A-Za-z0-9_-]{32,100}$/.test(inviteToken)) return json({error:"That personal invitation is not valid."},403);
          const claimed=await env.DB.prepare("UPDATE test_invites SET used_at=CURRENT_TIMESTAMP WHERE token_hash=? AND email=? AND used_at IS NULL AND revoked_at IS NULL AND expires_at>?").bind(await testTokenHash(inviteToken),email,Math.floor(Date.now()/1000)).run();
          if(Number(claimed?.meta?.changes||0)!==1) return json({error:"That personal invitation has expired, been used or does not match this email address."},403);
        } else {
          return json({error:"A personal invitation from the Paws & Prizes owner is required."},403);
        }
        const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
        const hash=await passwordDigest(password,salt);
        const result=await env.DB.prepare("INSERT INTO test_members(email,display_name,password_hash,password_salt,age_confirmed_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)").bind(email,name,hash,salt).run();
        // Each private tester receives £100 in fictional practice credit.
        await env.DB.prepare("INSERT INTO test_wallet_accounts(member_id,balance_pence) VALUES(?,10000)").bind(result.meta.last_row_id).run();
        await env.DB.prepare("INSERT INTO test_wallet_ledger(member_id,amount_pence,balance_after_pence,entry_type,description,reference_key) VALUES(?,10000,10000,'demo_credit','Opening practice balance — fictional funds only',?)").bind(result.meta.last_row_id,"opening-demo-credit:"+result.meta.last_row_id).run();
        const token=await newTestSession(env,result.meta.last_row_id);
        return json({ok:true,member:{name,email},mode:"private_test"},201,{"Set-Cookie":testCookie(token)});
      }

      if (path === "/api/test/login" && method === "POST") {
        if(!env.DB)return json({error:"Testing accounts are unavailable."},503);
        await ensureTables(env);
        const data=await body(request),email=String(data?.email||"").trim().toLowerCase(),password=String(data?.password||"");
        if(!email||!password)return json({error:"Enter your email and password."},400);
        const row=await env.DB.prepare("SELECT id,email,display_name,password_hash,password_salt,status FROM test_members WHERE email=?").bind(email).first();
        if(!row||row.status!=="active"||await passwordDigest(password,row.password_salt)!==row.password_hash)return json({error:"Email or password not recognised."},401);
        const token=await newTestSession(env,row.id);
        await env.DB.prepare("UPDATE test_members SET last_login_at=CURRENT_TIMESTAMP WHERE id=?").bind(row.id).run();
        return json({ok:true,member:{name:row.display_name,email:row.email},mode:"private_test"},200,{"Set-Cookie":testCookie(token)});
      }

      if(path==="/api/test/logout"&&method==="POST"){
        const raw=request.headers.get("Cookie")||"",part=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(TEST_COOKIE+"="));
        if(part&&env.DB){await ensureTables(env);await env.DB.prepare("DELETE FROM test_sessions WHERE token_hash=?").bind(await testTokenHash(part.slice(TEST_COOKIE.length+1))).run();}
        return json({ok:true},200,{"Set-Cookie":testCookie("",0)});
      }

      if(path==="/api/test/me"&&method==="GET"){
        if(!env.DB)return json({error:"Testing accounts are unavailable."},503);
        await ensureTables(env);const member=await testMember(request,env);
        if(!member)return json({authenticated:false},401);
        const pets=await env.DB.prepare("SELECT pet_type,pet_name FROM test_pets WHERE member_id=? ORDER BY id").bind(member.id).all();
        return json({authenticated:true,mode:"private_test",member:{name:member.display_name,email:member.email},pets:pets.results||[]});
      }

      if(path==="/api/test/wallet"&&method==="GET"){
        if(!env.DB)return json({error:"Testing accounts are unavailable."},503);
        await ensureTables(env);
        const member=await testMember(request,env);
        if(!member)return json({error:"Please sign in first."},401);
        // Legacy test accounts receive a zero balance, never a repeat opening credit.
        await env.DB.prepare("INSERT OR IGNORE INTO test_wallet_accounts(member_id,balance_pence) VALUES(?,0)").bind(member.id).run();
        const account=await env.DB.prepare("SELECT balance_pence,updated_at FROM test_wallet_accounts WHERE member_id=?").bind(member.id).first();
        const ledger=await env.DB.prepare("SELECT amount_pence,balance_after_pence,entry_type,description,created_at FROM test_wallet_ledger WHERE member_id=? ORDER BY id DESC LIMIT 30").bind(member.id).all();
        return json({mode:"private_test",currency:"GBP",balance_pence:Number(account?.balance_pence||0),balance:Number(account?.balance_pence||0)/100,updated_at:account?.updated_at||null,ledger:ledger.results||[],notice:"DEMO ONLY — fictional funds have no cash value and cannot be withdrawn."});
      }

      if(path==="/api/test/competitions"&&method==="GET"){
        if(!env.DB)return json({error:"Private testing is unavailable."},503);
        await ensureTables(env);
        const member=await testMember(request,env);
        if(!member)return json({error:"Please sign in first."},401);
        const mode=await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
        if(mode?.setting_value==="live")return json({error:"Private practice checkout is disabled while the public site is live."},403);
        const rows=await env.DB.prepare("SELECT c.id,c.title,c.description,c.prize,c.prize_value,c.ticket_price,c.ticket_quantity,c.closing_date,COALESCE(t.tickets_sold,0) AS tickets_sold FROM competitions c LEFT JOIN (SELECT competition_key,COUNT(*) AS tickets_sold FROM test_order_tickets GROUP BY competition_key) t ON t.competition_key='live-comp-'||c.id WHERE c.status='live' AND c.ticket_quantity>0 AND (c.start_date IS NULL OR c.start_date='' OR date(c.start_date)<=date('now')) AND (c.closing_date IS NULL OR c.closing_date='' OR date(c.closing_date)>=date('now')) ORDER BY c.id DESC LIMIT 50").all();
        return json((rows.results||[]).map(row=>({...row,competition_key:"live-comp-"+row.id,tickets_remaining:Math.max(0,Number(row.ticket_quantity||0)-Number(row.tickets_sold||0)),test_only:true})));
      }

      if(path==="/api/test/orders"&&(method==="GET"||method==="POST")){
        if(!env.DB)return json({error:"Private testing is unavailable."},503);
        await ensureTables(env);
        const member=await testMember(request,env);
        if(!member)return json({error:"Please sign in first."},401);
        const mode=await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
        if(mode?.setting_value==="live")return json({error:"Private practice checkout is disabled while the public site is live."},403);
        if(method==="GET"){
          const rows=await env.DB.prepare("WITH recent_orders AS (SELECT * FROM test_orders WHERE member_id=? ORDER BY id DESC LIMIT 50) SELECT o.id,o.order_key,o.subtotal_pence,o.status,o.created_at,o.completed_at,i.id AS item_id,i.competition_key,i.competition_title,i.ticket_price_pence,i.quantity,i.line_total_pence,t.ticket_number FROM recent_orders o LEFT JOIN test_order_items i ON i.order_id=o.id LEFT JOIN test_order_tickets t ON t.order_id=o.id AND t.item_id=i.id ORDER BY o.id DESC,i.id,t.ticket_number").bind(member.id).all();
          const grouped=new Map();
          for(const row of rows.results||[]){
            if(!grouped.has(row.id))grouped.set(row.id,{id:row.id,order_key:row.order_key,total:Number(row.subtotal_pence||0)/100,status:row.status,created_at:row.created_at,items:[]});
            const order=grouped.get(row.id);
            if(row.item_id){
              let item=order.items.find(x=>x.item_id===row.item_id);
              if(!item){item={item_id:row.item_id,competition_key:row.competition_key,title:row.competition_title,price:Number(row.ticket_price_pence||0)/100,quantity:Number(row.quantity||0),line_total:Number(row.line_total_pence||0)/100,tickets:[]};order.items.push(item);}
              if(row.ticket_number!=null)item.tickets.push(Number(row.ticket_number));
            }
          }
          return json([...grouped.values()]);
        }
        const data=await body(request);
        const idempotencyKey=String(data?.idempotency_key||"").trim();
        if(!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey))return json({error:"A valid checkout reference is required. Please try again."},400);
        if(!Array.isArray(data?.items)||data.items.length<1||data.items.length>10)return json({error:"Choose between 1 and 10 competition lines."},400);
        const requested=[],seen=new Set();
        for(const item of data.items){
          const id=Number(item?.competition_id),quantity=Number(item?.quantity);
          if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(quantity)||quantity<1||quantity>100||seen.has(id))return json({error:"Each competition needs a valid ID and a quantity between 1 and 100."},400);
          seen.add(id);requested.push({id,quantity});
        }
        const existing=await env.DB.prepare("SELECT id,member_id,subtotal_pence,status FROM test_orders WHERE idempotency_key=?").bind(idempotencyKey).first();
        if(existing){
          if(Number(existing.member_id)!==Number(member.id))return json({error:"That checkout reference has already been used."},409);
          return json({ok:true,order_id:Number(existing.id),total:Number(existing.subtotal_pence||0)/100,status:existing.status,replayed:true});
        }
        const competitions=[];
        let totalPence=0;
        for(const item of requested){
          const comp=await env.DB.prepare("SELECT id,title,prize,ticket_price,ticket_quantity,status FROM competitions WHERE id=? AND status='live' AND (start_date IS NULL OR start_date='' OR date(start_date)<=date('now')) AND (closing_date IS NULL OR closing_date='' OR date(closing_date)>=date('now'))").bind(item.id).first();
          if(!comp)return json({error:"One of those practice competitions is no longer available."},409);
          const pricePence=Math.round(Number(comp.ticket_price||0)*100),limit=Math.floor(Number(comp.ticket_quantity||0));
          if(pricePence<1||limit<1)return json({error:"That competition cannot accept practice entries."},409);
          const competitionKey="live-comp-"+comp.id;
          const occupiedRows=await env.DB.prepare("SELECT ticket_number FROM test_order_tickets WHERE competition_key=?").bind(competitionKey).all();
          const occupied=new Set((occupiedRows.results||[]).map(row=>Number(row.ticket_number)));
          if(occupied.size+item.quantity>limit)return json({error:"There are not enough practice tickets left for "+comp.title+"."},409);
          const selected=[];
          if(occupied.size/limit>.7){
            const available=[];
            for(let n=1;n<=limit;n++)if(!occupied.has(n))available.push(n);
            for(let i=available.length-1;i>0;i--){const bound=i+1,ceiling=Math.floor(0x100000000/bound)*bound;let random;do{random=crypto.getRandomValues(new Uint32Array(1))[0]}while(random>=ceiling);const j=random%bound;[available[i],available[j]]=[available[j],available[i]];}
            selected.push(...available.slice(0,item.quantity));
          }else{
            const max=0x100000000,ceiling=Math.floor(max/limit)*limit;
            let attempts=0;
            while(selected.length<item.quantity&&attempts<item.quantity*100+1000){
              attempts++;
              const value=crypto.getRandomValues(new Uint32Array(1))[0];
              if(value>=ceiling)continue;
              const ticket=(value%limit)+1;
              if(occupied.has(ticket)||selected.includes(ticket))continue;
              selected.push(ticket);
            }
            if(selected.length!==item.quantity)return json({error:"Ticket allocation is busy. Please try checkout again."},409);
          }
          totalPence+=pricePence*item.quantity;
          competitions.push({id:comp.id,key:competitionKey,title:comp.title,pricePence,quantity:item.quantity,tickets:selected});
        }
        if(!Number.isSafeInteger(totalPence)||totalPence<1||totalPence>10000000)return json({error:"The practice basket total is outside the allowed limit."},400);
        const orderKey="test-order-"+member.id+"-"+idempotencyKey;
        const statements=[
          env.DB.prepare("INSERT INTO test_orders(order_key,member_id,idempotency_key,currency,subtotal_pence,status,completed_at) SELECT ?,?,?,'GBP',?,'completed',CURRENT_TIMESTAMP FROM test_wallet_accounts WHERE member_id=? AND balance_pence>=?").bind(orderKey,member.id,idempotencyKey,totalPence,member.id,totalPence),
          env.DB.prepare("UPDATE test_wallet_accounts SET balance_pence=balance_pence-?,updated_at=CURRENT_TIMESTAMP WHERE member_id=? AND balance_pence>=? AND EXISTS(SELECT 1 FROM test_orders WHERE order_key=?)").bind(totalPence,member.id,totalPence,orderKey),
          env.DB.prepare("INSERT INTO test_wallet_ledger(member_id,amount_pence,balance_after_pence,entry_type,description,reference_key) SELECT ?,?,balance_pence,'demo_purchase',?,? FROM test_wallet_accounts WHERE member_id=? AND EXISTS(SELECT 1 FROM test_orders WHERE order_key=?)").bind(member.id,-totalPence,"Private practice purchase — fictional funds only","test-order:"+orderKey,member.id,orderKey)
        ];
        for(const comp of competitions){
          statements.push(env.DB.prepare("INSERT INTO test_order_items(order_id,competition_key,competition_title,ticket_price_pence,quantity,line_total_pence) SELECT id,?,?,?,?,? FROM test_orders WHERE order_key=?").bind(comp.key,comp.title,comp.pricePence,comp.quantity,comp.pricePence*comp.quantity,orderKey));
          statements.push(env.DB.prepare("INSERT INTO test_order_tickets(order_id,item_id,competition_key,ticket_number,member_id) SELECT o.id,i.id,?,CAST(j.value AS INTEGER),? FROM test_orders o JOIN test_order_items i ON i.order_id=o.id AND i.competition_key=? JOIN json_each(?) j WHERE o.order_key=?").bind(comp.key,member.id,comp.key,JSON.stringify(comp.tickets),orderKey));
        }
        try{await env.DB.batch(statements);}catch(error){
          const replay=await env.DB.prepare("SELECT id,member_id,subtotal_pence,status FROM test_orders WHERE idempotency_key=?").bind(idempotencyKey).first();
          if(replay&&Number(replay.member_id)===Number(member.id))return json({ok:true,order_id:Number(replay.id),total:Number(replay.subtotal_pence||0)/100,status:replay.status,replayed:true});
          return json({error:"The practice checkout could not be completed. Your practice balance has not been charged; please refresh and try again."},409);
        }
        const order=await env.DB.prepare("SELECT id,subtotal_pence,status FROM test_orders WHERE order_key=? AND member_id=?").bind(orderKey,member.id).first();
        if(!order)return json({error:"Your practice balance is too low for this basket."},402);
        const account=await env.DB.prepare("SELECT balance_pence FROM test_wallet_accounts WHERE member_id=?").bind(member.id).first();
        return json({ok:true,order_id:Number(order.id),total:Number(order.subtotal_pence||0)/100,status:order.status,balance_pence:Number(account?.balance_pence||0)},201);
      }

      if(path==="/api/test/pets"&&(method==="GET"||method==="POST")){
        if(!env.DB)return json({error:"Testing accounts are unavailable."},503);
        await ensureTables(env);const member=await testMember(request,env);
        if(!member)return json({error:"Please sign in first."},401);
        if(method==="GET"){
          const pets=await env.DB.prepare("SELECT id,pet_type,pet_name,breed,coat_color,markings,eye_color,photo_data,appearance_json,is_active,show_on_wins,show_name_on_wins FROM test_pet_profiles WHERE member_id=? ORDER BY id").bind(member.id).all();
          return json(pets.results||[]);
        }
        const data=await body(request);
        const allowed=["dog","mainecoon","cat","rabbit","hamster","guineapig","rat","mouse","ferret","chinchilla","hedgehog","parrot","budgie","cockatiel","beardeddragon","gecko","tortoise","snake"];
        const fields=["pet_name","breed","coat_color","markings","eye_color","photo_data","appearance_json"];
        if(!data||!allowed.includes(data.pet_type))return json({error:"Choose a valid pet type."},400);
        for(const field of fields){if(data[field]!==undefined&&typeof data[field]!=="string")return json({error:"Pet details must be text."},400);}
        const petName=String(data.pet_name||"").trim().slice(0,60);
        const breed=String(data.breed||"").trim().slice(0,100);
        const coat=String(data.coat_color||"").trim().slice(0,80);
        const markings=String(data.markings||"").trim().slice(0,120);
        const eyes=String(data.eye_color||"").trim().slice(0,60);
        const photo=String(data.photo_data||"");
        if(photo.length>1400000|| (photo&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)))return json({error:"Use a JPEG, PNG or WebP pet photo smaller than 1 MB."},400);
        let appearance={};
        try{appearance=JSON.parse(data.appearance_json||"{}");if(!appearance||typeof appearance!=="object"||Array.isArray(appearance))throw new Error();}catch{return json({error:"Pet appearance settings are invalid."},400);}
        const appearanceJson=JSON.stringify(appearance).slice(0,4000);
        const active=data.is_active===true||data.is_active===1;
        const showOnWins=data.show_on_wins===false||data.show_on_wins===0?0:1;
        const showName=data.show_name_on_wins===false||data.show_name_on_wins===0?0:1;
        if(data.id){
          const result=await env.DB.prepare("UPDATE test_pet_profiles SET pet_type=?,pet_name=?,breed=?,coat_color=?,markings=?,eye_color=?,photo_data=?,appearance_json=?,is_active=?,show_on_wins=?,show_name_on_wins=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND member_id=?").bind(data.pet_type,petName,breed,coat,markings,eyes,photo,appearanceJson,active?1:0,showOnWins,showName,Number(data.id),member.id).run();
          if(!result.meta.changes)return json({error:"That pet profile could not be found."},404);
          return json({ok:true,id:Number(data.id)});
        }
        const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM test_pet_profiles WHERE member_id=?").bind(member.id).first();
        if(Number(count?.total||0)>=20)return json({error:"You can save up to 20 pet profiles."},400);
        const result=await env.DB.prepare("INSERT INTO test_pet_profiles(member_id,pet_type,pet_name,breed,coat_color,markings,eye_color,photo_data,appearance_json,is_active,show_on_wins,show_name_on_wins) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(member.id,data.pet_type,petName,breed,coat,markings,eyes,photo,appearanceJson,active?1:((Number(count?.total||0)===0)?1:0),showOnWins,showName).run();
        return json({ok:true,id:result.meta.last_row_id});
      }
      if(path.startsWith("/api/test/pets/")&&method==="DELETE"){
        if(!env.DB)return json({error:"Testing accounts are unavailable."},503);
        await ensureTables(env);const member=await testMember(request,env);
        if(!member)return json({error:"Please sign in first."},401);
        const id=Number(path.split("/").pop());
        if(!Number.isSafeInteger(id)||id<1)return json({error:"Invalid pet profile."},400);
        await env.DB.prepare("DELETE FROM test_pet_profiles WHERE id=? AND member_id=?").bind(id,member.id).run();
        return json({ok:true});
      }

      if (path === "/api/metrics" && method === "POST") {
        if (!env.DB) return json({ok:false},503);
        await ensureTables(env);
        const data=await body(request);
        const pagePath=String(data?.path||"/").slice(0,180);
        const source=String(data?.source||"direct").slice(0,100);
        if(!pagePath.startsWith("/") || pagePath.startsWith("/admin") || pagePath.startsWith("/api/")) return json({ok:false},400);
        await env.DB.prepare("INSERT INTO site_metrics(page_path,traffic_source) VALUES(?,?)").bind(pagePath,source||"direct").run();
        return json({ok:true},202,{"Cache-Control":"no-store"});
      }

      if (path === "/api/health" && method === "GET") {
        return json({ ok: true, service: "paws-and-prizes" });
      }

      if ((path === "/test/account" || path === "/test/account/") && method === "GET") {
        if(!env.DB)return json({error:"Private tester accounts are unavailable."},503);
        await ensureTables(env);
        const member=await testMember(request,env);
        return Response.redirect(new URL(member?"/account.html":"/login.html",url.origin),302);
      }

      if ((path === "/test/login" || path === "/test/login/") && method === "GET") {
        return Response.redirect(new URL("/login.html",url.origin),302);
      }

      if ((path === "/test/register" || path === "/test/register/") && method === "GET") {
        return adminPage(testerRegisterPage());
      }

      if ((path === "/admin/login" || path === "/admin/login/") &&
          method === "GET") {
        const requested = url.searchParams.get("return_to") || "/admin";
        const returnTo = ["/admin", "/admin/demo", "/admin/demo-classic", "/admin/classic"].includes(requested)
          ? requested : "/admin";
        return adminPage(loginPage(returnTo));
      }

      if (path === "/api/admin/login" && method === "POST") {
        if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
          return json({ error: "Admin login is not configured correctly." }, 503);
        }

        const data = await body(request);
        if (!data || typeof data.email !== "string" ||
            typeof data.password !== "string") {
          return json({ error: "Enter your email and password." }, 400);
        }

        const emailOK = data.email.trim().toLowerCase() ===
          env.ADMIN_EMAIL.trim().toLowerCase();
        const passwordOK = data.password === env.ADMIN_PASSWORD;

        if (!emailOK || !passwordOK) {
          return json({ error: "Incorrect email or password." }, 401);
        }

        const token = await createSession(env.SESSION_SECRET);
        return json({ ok: true }, 200, { "Set-Cookie": cookie(token) });
      }

      if (path === "/api/admin/logout" && method === "POST") {
        return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
      }

      if (path === "/api/admin/session" && method === "GET") {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        return json({ authenticated: ok }, ok ? 200 : 401);
      }

      if (path === "/admin" || path === "/admin/" ||
          path === "/admin/index.html") {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        if (!ok) return Response.redirect(new URL("/admin/login", url.origin), 302);
        return adminPage(adminHubPage());
      }

      if (path === "/admin/workforce" || path === "/admin/workforce/") {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        if (!ok) return Response.redirect(new URL("/admin/login?return_to=%2Fadmin%2Fworkforce", url.origin), 302);
        return adminPage(workforcePage());
      }

      if (path === "/admin/demo" || path === "/admin/demo/" || path === "/admin/demo-live") {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        if (!ok) return Response.redirect(new URL("/admin/login?return_to=%2Fadmin%2Fdemo", url.origin), 302);
        return adminPage(demoBusinessPage());
      }

      if (path === "/admin/demo-classic" || path === "/admin/demo-classic/") {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        if (!ok) return Response.redirect(new URL("/admin/login?return_to=%2Fadmin%2Fdemo-classic", url.origin), 302);
        return adminPage(workforceDemoPage());
      }

      if (path === "/api/admin/demo/state" && method === "GET") {
        const ok = !!env.SESSION_SECRET && await validSession(request, env.SESSION_SECRET);
        if (!ok) return json({ error: "Admin session required." }, 401);
        if (!env.DB) return json({ error: "Demo database unavailable." }, 503);
        return json(await demoSnapshot(env.DB));
      }

      if (path === "/api/admin/demo/control" && method === "POST") {
        const ok = !!env.SESSION_SECRET && await validSession(request, env.SESSION_SECRET);
        if (!ok) return json({ error: "Admin session required." }, 401);
        if (!env.DB) return json({ error: "Demo database unavailable." }, 503);
        const data = await body(request);
        if (!data || typeof data.action !== "string") return json({ error: "Choose a valid demo control." }, 400);
        try {
          const updatedState = await demoControl(env.DB, data.action, data.value, data.requestId);
          return json(await demoSnapshot(env.DB, updatedState));
        } catch (error) {
          return json({ error: error?.message || "Demo control failed." }, 400);
        }
      }


      if (path === "/admin/creative-studio" || path === "/admin/creative-studio/") {
        const ok = !!env.SESSION_SECRET && await validSession(request, env.SESSION_SECRET);
        if (!ok) return Response.redirect(new URL("/admin/login?return_to=%2Fadmin%2Fcreative-studio", url.origin), 302);
        return adminPage(creativeStudioPage(false));
      }

      if (path === "/api/admin/creative/save" && method === "POST") {
        const ok = !!env.SESSION_SECRET && await validSession(request, env.SESSION_SECRET);
        if (!ok) return json({ error: "Please sign in as admin." }, 401);
        if (!env.DB) return json({ error: "Database binding DB is missing." }, 500);
        await ensureTables(env);
        const data = await body(request);
        const competitionId = Number(data?.competition_id);
        const demoCompetitionId = Number(data?.demo_competition_id);
        const isDemo = Number.isInteger(demoCompetitionId) && demoCompetitionId > 0;
        const image = typeof data?.image === "string" ? data.image : "";
        if (isDemo === (Number.isInteger(competitionId) && competitionId > 0) ||
            !image.startsWith("data:image/webp;base64,") || image.length > 1600000) {
          return json({ error: "Choose one draft competition and a valid optimized WebP image." }, 400);
        }
        let competition;
        if (isDemo) {
          await demoSnapshot(env.DB);
          competition = await env.DB.prepare("SELECT id,title,status FROM pp_demo_competitions WHERE id=?").bind(demoCompetitionId).first();
          if (!competition) return json({ error: "Demo competition not found." }, 404);
          if (!["awaiting_owner_review","artwork_pending"].includes(competition.status)) {
            return json({ error: "This demo competition is no longer in an artwork-editable stage." }, 409);
          }
        } else {
          competition = await env.DB.prepare("SELECT id,title,status FROM competitions WHERE id=?").bind(competitionId).first();
          if (!competition) return json({ error: "Competition not found." }, 404);
          if (competition.status === "live") return json({ error: "Published competitions are protected. Create a new draft or use the normal approval process to change live artwork." }, 409);
        }
        await env.DB.prepare(`CREATE TABLE IF NOT EXISTS creative_assets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          competition_id INTEGER NOT NULL,
          title TEXT NOT NULL DEFAULT 'Competition artwork',
          prompt TEXT NOT NULL DEFAULT '',
          mime_type TEXT NOT NULL DEFAULT 'image/webp',
          image_base64 TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`).run();
        const encoded = image.slice(image.indexOf(",") + 1);
        const assetOwnerId = isDemo ? -demoCompetitionId : competitionId;
        const saved = await env.DB.prepare("INSERT INTO creative_assets(competition_id,title,prompt,image_base64) VALUES(?,?,?,?)")
          .bind(assetOwnerId, String(data.title || "Competition artwork").slice(0,120), String(data.prompt || "").slice(0,1800), encoded).run();
        const assetId = Number(saved.meta?.last_row_id);
        if (!assetId) return json({ error: "The artwork could not be saved." }, 500);
        const assetUrl = "/api/creative-assets/" + assetId;
        if (isDemo) {
          await env.DB.prepare("UPDATE pp_demo_competitions SET image_url=? WHERE id=? AND status IN ('awaiting_owner_review','artwork_pending')").bind(assetUrl, demoCompetitionId).run();
        } else {
          await env.DB.prepare("UPDATE competitions SET image_url=? WHERE id=?").bind(assetUrl, competitionId).run();
          await logActivity(env, "Competition artwork saved", "Creative Studio · " + competition.title + " · Asset #" + assetId);
        }
        return json({ ok: true, asset_url: assetUrl, competition_id: isDemo ? null : competitionId, demo_competition_id: isDemo ? demoCompetitionId : null }, 201);
      }

      const creativeAssetPath = path.startsWith("/api/creative-assets/") ? Number(path.slice("/api/creative-assets/".length)) : 0;
      if (Number.isInteger(creativeAssetPath) && creativeAssetPath > 0 && method === "GET") {
        if (!env.DB) return new Response("Not found", { status: 404 });
        const assetId = creativeAssetPath;
        await env.DB.prepare(`CREATE TABLE IF NOT EXISTS creative_assets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          competition_id INTEGER NOT NULL,
          title TEXT NOT NULL DEFAULT 'Competition artwork',
          prompt TEXT NOT NULL DEFAULT '',
          mime_type TEXT NOT NULL DEFAULT 'image/webp',
          image_base64 TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`).run();
        const asset = await env.DB.prepare("SELECT mime_type,image_base64 FROM creative_assets WHERE id=?").bind(assetId).first();
        if (!asset) return new Response("Not found", { status: 404 });
        const binary = Uint8Array.from(atob(asset.image_base64), c => c.charCodeAt(0));
        return new Response(binary, { headers: { "Content-Type": asset.mime_type || "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
      }

      if (path === "/admin/classic" || path === "/admin/classic/") {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        if (!ok) return Response.redirect(new URL("/admin/login?return_to=%2Fadmin%2Fclassic", url.origin), 302);
        return adminPage(dashboardPage());
      }

      if(path==="/paw-fund/apply"&&method==="GET"){
        if(!env.DB)return page(pawFundApplicationPage(false),503);
        await ensureTables(env);
        const rows=await env.DB.prepare("SELECT setting_key,setting_value FROM owner_settings WHERE setting_key IN ('paw_fund_open','paw_fund_eligibility')").all();
        const settings=Object.fromEntries((rows.results||[]).map(r=>[r.setting_key,r.setting_value]));
        return page(pawFundApplicationPage(settings.paw_fund_open==="true",settings.paw_fund_eligibility||""));
      }
      if(path==="/api/paw-fund/apply"&&method==="POST"){
        if(!env.DB)return json({error:"The Paw Fund application service is unavailable."},503);
        await ensureTables(env);
        const open=await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='paw_fund_open'").first();
        if(open?.setting_value!=="true")return json({error:"Paw Fund applications are currently closed."},403);
        const data=await body(request);
        if(String(data?.website||"").trim())return json({ok:true,reference:"Received"},201);
        const name=String(data?.name||"").trim(),email=String(data?.email||"").trim().toLowerCase(),phone=String(data?.phone||"").trim();
        const pet=String(data?.pet||"").trim(),species=String(data?.species||"").trim(),age=String(data?.age||"").trim();
        const vet=String(data?.vet||"").trim(),vetPhone=String(data?.vetphone||"").trim(),vetEmail=String(data?.vetemail||"").trim();
        const amount=Number(data?.amount),reason=String(data?.reason||"").trim();
        if(name.length<2||name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>200||phone.length<5||phone.length>40||pet.length<1||pet.length>80||species.length<2||species.length>80||age.length>40||vet.length<2||vet.length>180||vetPhone.length<5||vetPhone.length>40||(vetEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vetEmail))||vetEmail.length>200||!Number.isFinite(amount)||amount<=0||amount>100000||reason.length<20||reason.length>5000||data?.vet_consent!==true||data?.privacy_consent!==true)return json({error:"Please complete every required field, check the contact and consent details, and explain the help your pet needs."},400);
        const ip=request.headers.get("CF-Connecting-IP")||"";
        if(ip&&env.SESSION_SECRET){
          const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip+"|"+env.SESSION_SECRET));
          const hash=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");
          const prior=await env.DB.prepare("SELECT last_submitted_at FROM paw_fund_submission_limits WHERE request_hash=?").bind(hash).first();
          const now=Math.floor(Date.now()/1000);
          await env.DB.prepare("DELETE FROM paw_fund_submission_limits WHERE last_submitted_at<?").bind(now-86400).run();
          if(prior&&now-Number(prior.last_submitted_at)<900)return json({error:"Please wait a little before sending another application."},429);
          await env.DB.prepare("INSERT INTO paw_fund_submission_limits(request_hash,last_submitted_at) VALUES(?,?) ON CONFLICT(request_hash) DO UPDATE SET last_submitted_at=excluded.last_submitted_at").bind(hash,now).run();
        }
        const animal="Pet: "+pet+"\nAnimal type: "+species+"\nAge: "+(age||"Not supplied");
        const details="Applicant phone: "+phone+"\nVeterinary practice: "+vet+"\nVet phone: "+vetPhone+"\nVet email: "+(vetEmail||"Not supplied")+"\nRequested help: £"+amount.toFixed(2)+"\nReason: "+reason+"\nPermission to contact vet: Yes\nPrivacy notice accepted: Yes";
        const saved=await env.DB.prepare("INSERT INTO fund_applications(applicant_name,contact_email,animal_details,application_details,requested_amount,status) VALUES(?,?,?,?,?,'new')").bind(name,email,animal,details,amount).run();
        const id=Number(saved?.meta?.last_row_id||0);
        await logActivity(env,"Paw Fund application received","Application #"+id+" · "+name+" · £"+amount.toFixed(2));
        return json({ok:true,reference:"PF-"+String(id).padStart(6,"0")},201);
      }

      // Public pages stay hidden until the owner deliberately launches the website.
      if (path === "/competition.html") {
        await ensureTables(env);
        const mode = await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
        if (mode?.setting_value !== "live") return page(maintenancePage());
      }

      // Public website content is editable from the private admin dashboard.
      if (path === "/api/site-content" && method === "GET") {
        await ensureTables(env);
        const result = await env.DB.prepare(
          "SELECT content_key, content_value FROM site_content"
        ).all();
        return json(Object.fromEntries((result.results || []).map(row =>
          [row.content_key, row.content_value]
        )));
      }

      // Read-only demo storefront feed. It mirrors the exact competition and ticket
      // allocation records used by Robot HQ; it never accepts entries or payments.
      if (path === "/api/demo-competitions" && method === "GET") {
        if (!env.DB) return json({error:"Demo database is unavailable."},500);
        return json(await demoPublicCompetitions(env.DB));
      }

      // Keep a single storefront: old demo-shop links now open the original competitions page.
      if (path === "/demo-competitions" && method === "GET") {
        return Response.redirect(new URL("/competitions.html", url.origin), 302);
      }

      // Public website can only retrieve published competitions after launch.
      if (path === "/api/competitions" && method === "GET") {
        await ensureTables(env);
        const result = await env.DB.prepare(
          "SELECT c.*,COALESCE(e.tickets_sold,0) AS tickets_sold FROM competitions c CROSS JOIN (SELECT setting_value FROM owner_settings WHERE setting_key='site_mode') mode LEFT JOIN (SELECT competition_id,COUNT(*) AS tickets_sold FROM competition_entries WHERE entry_status='eligible' AND competition_id IN (SELECT id FROM competitions WHERE status='live') GROUP BY competition_id) e ON e.competition_id=c.id WHERE mode.setting_value='live' AND c.status='live' ORDER BY c.id DESC"
        ).all();
        const safeRows = (result.results || []).filter(comp => !!comp.legal_pack_snapshot && !!comp.legal_pack_version && !!comp.legal_pack_published_at).map(comp => {
          let snapshot = {};
          try { snapshot = JSON.parse(comp.legal_pack_snapshot || "{}"); } catch {}
          return {...comp,legal_pack:Array.isArray(snapshot.sections)?snapshot.sections:[],legal_disclaimer:snapshot.public_disclaimer||"Read the competition terms carefully before entering.",legal_pack_version:comp.legal_pack_version,legal_pack_published_at:comp.legal_pack_published_at};
        }).filter(comp => comp.legal_pack.length > 0);
        return json(safeRows);
      }

      // Everything below this point is private admin API.
      const adminCompetitionList = path === "/api/admin/competitions";
      const adminTransactionList = path === "/api/admin/transactions";
      const adminApplications = path === "/api/admin/fund-applications";
      const adminSiteContent = path === "/api/admin/site-content";
      const adminSettings = path === "/api/admin/settings";
      const adminOrders = path === "/api/admin/orders";
      const adminActivity = path === "/api/admin/activity";
      const adminPotMovements = path === "/api/admin/pot-movements";
      const adminStaff = path === "/api/admin/staff";
      const adminPayroll = path === "/api/admin/payroll";
      const adminWinners = path === "/api/admin/winners";
      const adminFundPayments = path === "/api/admin/fund-payments";
      const adminPayouts = path === "/api/admin/payouts";
      const adminTickets = path === "/api/admin/tickets";
      const adminDraws = path === "/api/admin/draws";
      const adminLaunch = path === "/api/admin/launch";
      const adminTestInvites = path === "/api/admin/test-invites";
      const adminTestMembers = path === "/api/admin/test-members";
      const adminPrivacyRequests = path === "/api/admin/privacy-requests";
      const adminPrivacyExportMatch = path.match(/^\/api\/admin\/privacy-requests\/(\d+)\/export$/);
      const adminTestWallets = path === "/api/admin/test-wallets";
      const adminMetrics = path === "/api/admin/metrics";
      const adminCompliancePreview = path === "/api/admin/competitions/compliance-preview";
      const adminPostalEntries = path === "/api/admin/postal-entries";
      const adminSocialPosts = path === "/api/admin/social-posts";
      const socialPostMatch = path.match(/^\/api\/admin\/social-posts\/(\d+)$/);
      const privateAPI = adminCompetitionList || adminTransactionList ||
        adminApplications || adminSiteContent || adminSettings || adminOrders || adminActivity || adminPotMovements || adminStaff || adminPayroll || adminWinners || adminFundPayments || adminPayouts || adminTickets || adminDraws || adminLaunch || adminPrivacyRequests || adminTestMembers || adminTestWallets || adminTestInvites || adminMetrics || adminCompliancePreview || adminPostalEntries || adminSocialPosts || socialPostMatch ||
        /^\/api\/admin\/tickets\/\d+$/.test(path) ||
        /^\/api\/admin\/winners\/\d+$/.test(path) ||
        /^\/api\/admin\/staff\/\d+$/.test(path) ||
        /^\/api\/admin\/orders\/\d+$/.test(path) ||
        /^\/api\/admin\/postal-entries\/\d+$/.test(path) ||
        /^\/api\/admin\/privacy-requests\/\d+\/export$/.test(path) ||
        path.startsWith("/api/admin/payouts/") ||
        /^\/api\/admin\/(competitions|transactions|fund-applications)\/\d+$/.test(path);

      if (privateAPI) {
        const ok = !!env.SESSION_SECRET &&
          await validSession(request, env.SESSION_SECRET);
        if (!ok) return json({ error: "Please sign in as admin." }, 401);

        if (!env.DB) return json({ error: "Database binding DB is missing." }, 500);
        await ensureTables(env);

        if (adminCompliancePreview) {
          if (method !== "POST") return json({error:"Method not allowed."},405,{Allow:"POST"});
          const data = await body(request);
          if (!data || !data.competition || typeof data.competition !== "object" || Array.isArray(data.competition)) return json({error:"Competition details are required."},400);
          const rows = await env.DB.prepare("SELECT setting_key,setting_value FROM owner_settings").all();
          const settings = Object.fromEntries((rows.results || []).map(row => [row.setting_key,row.setting_value]));
          const operator = {legal_name:settings.legal_operator_name||"",contact_email:settings.support_email||"",contact_address:settings.legal_contact_address||"",winner_terms:settings.winner_terms||"",refund_policy:settings.refund_policy||"",cancellation_policy:settings.cancellation_policy||"",complaints_process:settings.complaints_process||"",privacy_policy_url:settings.privacy_policy_url||""};
          const approvals = {legal_review_approved:settings.legal_review_approved==="true",legal_template_version:settings.legal_template_version||"",legal_review_reference:settings.legal_review_reference||"",payment_provider_approved:settings.payment_provider_approved==="true",payment_provider_name:settings.payment_provider_name||"",payment_provider_reference:settings.payment_provider_reference||"",free_route_equal_chance:settings.free_route_equal_chance==="true",privacy_notice_ready:settings.privacy_notice_ready==="true",complaints_process_ready:settings.complaints_process_ready==="true",player_protection_ready:settings.player_protection_ready==="true",prize_funding_confirmed:settings.prize_funding_confirmed==="true"};
          return json(buildCompetitionCompliancePack(data.competition,operator,approvals));
        }

        if (adminMetrics) {
          if(method!=="GET") return json({error:"Method not allowed."},405,{Allow:"GET"});
          const totals=await env.DB.prepare("SELECT COUNT(*) AS page_views, SUM(CASE WHEN created_at >= datetime('now','-7 days') THEN 1 ELSE 0 END) AS views_7d, SUM(CASE WHEN created_at >= datetime('now','-30 days') THEN 1 ELSE 0 END) AS views_30d, (SELECT COUNT(*) FROM test_members) AS private_test_accounts, (SELECT SUM(CASE WHEN created_at >= datetime('now','-30 days') THEN 1 ELSE 0 END) FROM test_members) AS test_accounts_30d FROM site_metrics").first();
          const breakdown=await env.DB.prepare("SELECT 'page' AS kind,page_path AS label,NULL AS day,COUNT(*) AS views FROM site_metrics WHERE created_at >= datetime('now','-30 days') GROUP BY page_path UNION ALL SELECT 'source' AS kind,traffic_source AS label,NULL AS day,COUNT(*) AS views FROM site_metrics WHERE created_at >= datetime('now','-30 days') GROUP BY traffic_source UNION ALL SELECT 'daily' AS kind,NULL AS label,date(created_at) AS day,COUNT(*) AS views FROM site_metrics WHERE created_at >= datetime('now','-29 days') GROUP BY date(created_at)").all();
          const top_pages=[],sources=[],daily_views=[];
          for(const row of breakdown.results||[]){
            if(row.kind==="page")top_pages.push({page_path:row.label,views:Number(row.views||0)});
            else if(row.kind==="source")sources.push({traffic_source:row.label,views:Number(row.views||0)});
            else if(row.kind==="daily")daily_views.push({day:row.day,views:Number(row.views||0)});
          }
          top_pages.sort((a,b)=>b.views-a.views);top_pages.splice(8);
          sources.sort((a,b)=>b.views-a.views);sources.splice(8);
          daily_views.sort((a,b)=>String(a.day).localeCompare(String(b.day)));
          return json({page_views:Number(totals?.page_views||0),views_7d:Number(totals?.views_7d||0),views_30d:Number(totals?.views_30d||0),top_pages,sources,daily_views,private_test_accounts:Number(totals?.private_test_accounts||0),test_accounts_30d:Number(totals?.test_accounts_30d||0),note:"Page views are recorded without cookies or personal identifiers. They are not unique visitors. Registrations shown here are private test accounts only."});
        }

        if (adminTestMembers) {
          if (method !== "GET") return json({error:"Method not allowed."},405,{Allow:"GET"});
          const rows=await env.DB.prepare(`SELECT m.id,m.display_name,m.email,m.status,m.created_at,m.last_login_at,COALESCE(w.balance_pence,0) AS balance_pence,COALESCE(p.practice_orders,0) AS practice_orders,COALESCE(t.practice_tickets,0) AS practice_tickets,COALESCE(p.practice_spend_pence,0) AS practice_spend_pence FROM test_members m LEFT JOIN test_wallet_accounts w ON w.member_id=m.id LEFT JOIN (SELECT member_id,COUNT(*) AS practice_orders,COALESCE(SUM(subtotal_pence),0) AS practice_spend_pence FROM test_orders WHERE status='completed' GROUP BY member_id) p ON p.member_id=m.id LEFT JOIN (SELECT o.member_id,COALESCE(SUM(i.quantity),0) AS practice_tickets FROM test_orders o JOIN test_order_items i ON i.order_id=o.id WHERE o.status='completed' GROUP BY o.member_id) t ON t.member_id=m.id ORDER BY m.id DESC LIMIT 250`).all();
          return json({members:rows.results||[],total:(rows.results||[]).length,mode:"private_test"});
        }

        if (adminPrivacyExportMatch) {
          if (method !== "GET") return json({error:"Method not allowed."},405,{Allow:"GET"});
          const requestId = Number(adminPrivacyExportMatch[1]);
          const customer = await env.DB.prepare("SELECT c.id,c.display_name,c.email_normalized,c.status,c.email_verified_at,c.age_confirmed_at,c.age_statement_version,c.terms_version,c.privacy_version,c.created_at,c.updated_at,c.last_login_at FROM customers c JOIN customer_privacy_requests r ON r.customer_id=c.id WHERE r.id=?").bind(requestId).first();
          if (!customer) return json({error:"That privacy request could not be found."},404);
          const requests = await env.DB.prepare("SELECT id,request_type,status,customer_message,admin_response,received_at,updated_at,completed_at FROM customer_privacy_requests WHERE customer_id=? ORDER BY id ASC LIMIT 100").bind(customer.id).all();
          const exportData = {export_type:"Paws & Prizes customer identity data",generated_at:new Date().toISOString(),customer,privacy_requests:requests.results||[],excluded_security_data:["Password hashes and salts","Login session tokens","Email verification tokens","Password reset tokens"],scope_limitations:["This export covers the live customer identity and privacy-request records currently linked to the customer account.","Live purchases, tickets, payment records, support messages and marketing preferences are not yet linked to this customer identity system and are not included."]};
          await logActivity(env,"Customer identity data export generated","Privacy request #"+requestId+" · Customer #"+customer.id);
          return new Response(JSON.stringify(exportData,null,2),{status:200,headers:{"Content-Type":"application/json; charset=utf-8","Content-Disposition":"attachment; filename=paws-and-prizes-customer-data-"+customer.id+".json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
        }

                if (adminPrivacyRequests) {
          if (method === "GET") {
            const rows = await env.DB.prepare("SELECT r.id,r.customer_id,c.display_name,c.email_normalized,r.request_type,r.status,r.customer_message,r.admin_response,r.restricted_staff_notes,r.received_at,r.updated_at,r.completed_at FROM customer_privacy_requests r JOIN customers c ON c.id=r.customer_id ORDER BY CASE WHEN r.status IN ('received','in_review','awaiting_customer') THEN 0 ELSE 1 END,r.received_at DESC,r.id DESC LIMIT 100").all();
            return json({ requests: rows.results || [], total: (rows.results || []).length });
          }
          if (method !== "POST") return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
          const data = await body(request);
          if (data?.action !== "update") return json({error:"Choose a valid privacy request action."},400);
          const id = Number(data.request_id);
          const status = String(data.status || "");
          const allowedStatuses = new Set(["received","in_review","awaiting_customer","completed","declined"]);
          const adminResponse = String(data.admin_response || "").trim();
          const staffNotes = String(data.staff_notes || "").trim();
          if (!Number.isSafeInteger(id) || id < 1 || !allowedStatuses.has(status) || adminResponse.length > 2000 || staffNotes.length > 2000) return json({error:"Check the privacy request update and try again."},400);
          const updated = await env.DB.prepare("UPDATE customer_privacy_requests SET status=?,admin_response=?,restricted_staff_notes=?,updated_at=CURRENT_TIMESTAMP,completed_at=CASE WHEN ?='completed' THEN COALESCE(completed_at,CURRENT_TIMESTAMP) ELSE NULL END WHERE id=?").bind(status,adminResponse,staffNotes,status,id).run();
          if (Number(updated?.meta?.changes || 0) !== 1) return json({error:"That privacy request could not be found."},404);
          await logActivity(env,"Customer privacy request updated","Request #"+id+" · "+status);
          return json({ok:true});
        }

        if (adminTestInvites) {
          if (method === "GET") {
            const rows = await env.DB.prepare("SELECT id,email,expires_at,used_at,revoked_at,created_at FROM test_invites ORDER BY id DESC LIMIT 100").all();
            return json({mode:"private_test",invites:rows.results||[]});
          }
          if (method !== "POST") return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
          const data=await body(request);
          if(data?.action==="revoke"){
            const inviteId=Number(data.invite_id);
            if(!Number.isSafeInteger(inviteId)||inviteId<1)return json({error:"Choose a valid invitation."},400);
            const result=await env.DB.prepare("UPDATE test_invites SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND used_at IS NULL AND revoked_at IS NULL").bind(inviteId).run();
            if(Number(result?.meta?.changes||0)!==1)return json({error:"That invitation has already been used, revoked or does not exist."},409);
            await logActivity(env,"Private tester invitation revoked","Invitation #"+inviteId);
            return json({ok:true});
          }
          const inviteEmail=String(data?.email||"").trim().toLowerCase();
          if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail)||inviteEmail.length>200) return json({error:"Enter a valid tester email address."},400);
          const existing=await env.DB.prepare("SELECT id FROM test_members WHERE email=?").bind(inviteEmail).first();
          if(existing) return json({error:"That email already has a tester account."},409);
          const inviteToken=b64(crypto.getRandomValues(new Uint8Array(32))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
          const expires=Math.floor(Date.now()/1000)+7*24*60*60;
          await env.DB.prepare("UPDATE test_invites SET revoked_at=CURRENT_TIMESTAMP WHERE email=? AND used_at IS NULL AND revoked_at IS NULL").bind(inviteEmail).run();
          const created=await env.DB.prepare("INSERT INTO test_invites(email,token_hash,expires_at) VALUES(?,?,?)").bind(inviteEmail,await testTokenHash(inviteToken),expires).run();
          await logActivity(env,"Private tester invitation created",inviteEmail);
          return json({ok:true,mode:"private_test",invite:{id:created.meta.last_row_id,email:inviteEmail,token:inviteToken,expires_at:expires,registration_path:"/test/register"},notice:"Single-use invitation for this email address. It expires in 7 days."},201);
        }

        if (adminTestWallets) {
          if (method === "GET") {
            const rows = await env.DB.prepare(`
              SELECT m.id,m.display_name,m.email,m.status,
                COALESCE(w.balance_pence,0) AS balance_pence,
                w.updated_at
              FROM test_members m
              LEFT JOIN test_wallet_accounts w ON w.member_id=m.id
              ORDER BY m.id DESC LIMIT 250
            `).all();
            return json({mode:"private_test",members:rows.results||[],notice:"DEMO ONLY — balances are fictional and have no cash value."});
          }
          if (method !== "POST") return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
          const data = await body(request);
          const memberId = Number(data?.member_id);
          if (!Number.isSafeInteger(memberId) || memberId < 1) return json({error:"Choose a valid tester account."},400);
          const member = await env.DB.prepare("SELECT id,display_name,status FROM test_members WHERE id=?").bind(memberId).first();
          if (!member || member.status !== "active") return json({error:"That tester account is not active."},404);
          await env.DB.prepare("INSERT OR IGNORE INTO test_wallet_accounts(member_id,balance_pence) VALUES(?,0)").bind(memberId).run();
          const reference = "owner-demo-wallet:" + crypto.randomUUID();
          if (data.action === "credit") {
            const amount = Number(data.amount_pence);
            if (!Number.isSafeInteger(amount) || amount < 100 || amount > 100000) return json({error:"Enter a top-up between £1 and £1,000."},400);
            const description = String(data.description || "Owner practice-credit top-up").trim().slice(0,160) || "Owner practice-credit top-up";
            const results = await env.DB.batch([
              env.DB.prepare(`INSERT INTO test_wallet_ledger(member_id,amount_pence,balance_after_pence,entry_type,description,reference_key)
                SELECT w.member_id,?,w.balance_pence+?,'demo_credit',?,?
                FROM test_wallet_accounts w JOIN test_members m ON m.id=w.member_id
                WHERE w.member_id=? AND m.status='active' AND w.balance_pence+? <= 100000000`)
                .bind(amount,amount,description,reference,memberId,amount),
              env.DB.prepare(`UPDATE test_wallet_accounts SET balance_pence=balance_pence+?,updated_at=CURRENT_TIMESTAMP
                WHERE member_id=? AND balance_pence+? <= 100000000
                  AND EXISTS(SELECT 1 FROM test_members WHERE id=? AND status='active')`)
                .bind(amount,memberId,amount,memberId)
            ]);
            if (Number(results?.[1]?.meta?.changes||0)!==1) return json({error:"Top-up could not be applied. Check the balance limit and try again."},409);
          } else if (data.action === "reset") {
            const results = await env.DB.batch([
              env.DB.prepare(`INSERT INTO test_wallet_ledger(member_id,amount_pence,balance_after_pence,entry_type,description,reference_key)
                SELECT member_id,-balance_pence,0,'owner_adjustment','Owner reset practice balance',?
                FROM test_wallet_accounts WHERE member_id=? AND balance_pence>0`)
                .bind(reference,memberId),
              env.DB.prepare("UPDATE test_wallet_accounts SET balance_pence=0,updated_at=CURRENT_TIMESTAMP WHERE member_id=?")
                .bind(memberId)
            ]);
            if (Number(results?.[1]?.meta?.changes||0)!==1) return json({error:"The practice balance could not be reset."},409);
          } else {
            return json({error:"Choose a valid wallet action."},400);
          }
          const updated = await env.DB.prepare("SELECT balance_pence FROM test_wallet_accounts WHERE member_id=?").bind(memberId).first();
          await logActivity(env,"Private tester wallet updated",member.display_name+" · "+data.action+" · "+(Number(updated?.balance_pence||0)/100).toFixed(2)+" fictional GBP");
          return json({ok:true,mode:"private_test",member_id:memberId,balance_pence:Number(updated?.balance_pence||0),balance:Number(updated?.balance_pence||0)/100,notice:"DEMO ONLY — fictional funds have no cash value."});
        }

        if (adminLaunch) {
          const rows = await env.DB.prepare("SELECT setting_key,setting_value FROM owner_settings WHERE setting_key IN ('site_mode','launch_checklist')").all();
          const state = Object.fromEntries((rows.results || []).map(row => [row.setting_key,row.setting_value]));
          let checklist = {};
          try { checklist = JSON.parse(state.launch_checklist || "{}"); } catch {}
          if (method === "GET") return json({site_mode:state.site_mode || "setup",checklist,platform_ready:PLATFORM_LAUNCH_READY});
          if (method !== "POST") return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
          const data = await body(request);
          if (!data || typeof data.action !== "string") return json({error:"Choose a launch action."},400);
          const required = ["legal_review","business_registered","payment_approval","email_verified","terms_privacy","age_controls","customer_protection","draw_testing","security_backup"];
          if (data.action === "save_checklist") {
            if (!data.checklist || typeof data.checklist !== "object" || Array.isArray(data.checklist)) return json({error:"Invalid launch checklist."},400);
            const clean = {};
            for (const key of required) clean[key] = data.checklist[key] === true;
            await env.DB.prepare("UPDATE owner_settings SET setting_value=?,updated_at=CURRENT_TIMESTAMP WHERE setting_key='launch_checklist'").bind(JSON.stringify(clean)).run();
            await logActivity(env,"Launch checklist updated",required.filter(key => clean[key]).length+" of "+required.length+" checks confirmed");
            return json({ok:true,checklist:clean,site_mode:state.site_mode || "setup"});
          }
          if (data.action === "go_live") {
            if (!PLATFORM_LAUNCH_READY) return json({error:"The customer account, payment, email and automated protection systems are not yet complete and tested. The website cannot be made live yet."},409);
            if (!required.every(key => checklist[key] === true)) return json({error:"The launch checklist is incomplete. Save all nine confirmations before going live."},409);
            const complianceRows = await env.DB.prepare("SELECT setting_key,setting_value FROM owner_settings").all();
            const complianceSettings = Object.fromEntries((complianceRows.results || []).map(row => [row.setting_key,row.setting_value]));
            const operator = {legal_name:complianceSettings.legal_operator_name||"",contact_email:complianceSettings.support_email||"",contact_address:complianceSettings.legal_contact_address||"",winner_terms:complianceSettings.winner_terms||"",refund_policy:complianceSettings.refund_policy||"",cancellation_policy:complianceSettings.cancellation_policy||"",complaints_process:complianceSettings.complaints_process||"",privacy_policy_url:complianceSettings.privacy_policy_url||""};
            const approvals = {legal_review_approved:complianceSettings.legal_review_approved==="true",legal_template_version:complianceSettings.legal_template_version||"",legal_review_reference:complianceSettings.legal_review_reference||"",payment_provider_approved:complianceSettings.payment_provider_approved==="true",payment_provider_name:complianceSettings.payment_provider_name||"",payment_provider_reference:complianceSettings.payment_provider_reference||"",free_route_equal_chance:complianceSettings.free_route_equal_chance==="true",privacy_notice_ready:complianceSettings.privacy_notice_ready==="true",complaints_process_ready:complianceSettings.complaints_process_ready==="true",player_protection_ready:complianceSettings.player_protection_ready==="true",prize_funding_confirmed:complianceSettings.prize_funding_confirmed==="true"};
            const globalMissing = [];
            if (!operator.legal_name || !operator.contact_address || !operator.contact_email) globalMissing.push("legal operator identity and contact details");
            if (!approvals.legal_review_approved || !approvals.legal_template_version || !approvals.legal_review_reference) globalMissing.push("qualified legal review evidence");
            if (!approvals.payment_provider_approved || !approvals.payment_provider_name || !approvals.payment_provider_reference) globalMissing.push("written payment-provider approval");
            if (!operator.winner_terms || !operator.refund_policy || !operator.cancellation_policy || !operator.complaints_process || !operator.privacy_policy_url) globalMissing.push("complete customer policies and privacy notice");
            if (!approvals.free_route_equal_chance || !approvals.privacy_notice_ready || !approvals.complaints_process_ready || !approvals.player_protection_ready) globalMissing.push("free-entry parity and customer-protection controls");
            if (globalMissing.length) return json({error:"Public launch blocked. Complete the following business-wide compliance records: "+globalMissing.join("; ")},409);
            const liveComps = await env.DB.prepare("SELECT * FROM competitions WHERE status='live'").all();
            const checked = (liveComps.results || []).map(comp => ({id:comp.id,report:buildCompetitionCompliancePack(comp,operator,approvals)}));
            const blocked = checked.filter(item => item.report.blockers.length);
            if (blocked.length) return json({error:"Public launch blocked: "+blocked.length+" live competition(s) have incomplete compliance records. Review each competition's legal pack.",blocked_competitions:blocked.map(item=>({id:item.id,blockers:item.report.blockers}))},409);
            const stamp = new Date().toISOString();
            const snapshots = checked.map(item => env.DB.prepare("UPDATE competitions SET legal_pack_snapshot=?,legal_pack_version=?,legal_pack_published_at=? WHERE id=?").bind(JSON.stringify({sections:item.report.sections,public_disclaimer:item.report.public_disclaimer}),String(complianceSettings.legal_template_version||"unversioned"),stamp,item.id));
            if (snapshots.length) await env.DB.batch(snapshots);
            await env.DB.prepare("UPDATE owner_settings SET setting_value='live',updated_at=CURRENT_TIMESTAMP WHERE setting_key='site_mode'").run();
            await logActivity(env,"Website made live","Owner confirmed all launch checklist items");
            return json({ok:true,site_mode:"live"});
          }
          if (data.action === "maintenance") {
            await env.DB.prepare("UPDATE owner_settings SET setting_value='setup',updated_at=CURRENT_TIMESTAMP WHERE setting_key='site_mode'").run();
            await logActivity(env,"Website placed in maintenance mode","Public website access paused by owner");
            return json({ok:true,site_mode:"setup"});
          }
          return json({error:"Unknown launch action."},400);
        }

        if(adminPayouts){
          if(method==="GET"){const result=await env.DB.prepare("SELECT * FROM customer_payouts ORDER BY id DESC").all();return json(result.results||[])}
          if(method==="POST"){
            const data=await body(request),amount=Number(data?.amount);
            if(!data||typeof data.customer_name!=="string"||!data.customer_name.trim()||typeof data.customer_email!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customer_email)||!Number.isFinite(amount)||amount<=0||typeof data.requested_date!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.requested_date))return json({error:"Check the customer, amount and request date."},400);
            const route=amount>1000?"manual_review":"auto_queue";
            const result=await env.DB.prepare("INSERT INTO customer_payouts (customer_name,customer_email,amount,requested_date,payout_method,status,admin_notes) VALUES (?,?,?,?,?,?,?)").bind(data.customer_name.trim().slice(0,160),data.customer_email.trim().toLowerCase().slice(0,200),amount,data.requested_date,String(data.payout_method||"").slice(0,200),route,String(data.admin_notes||"").slice(0,2000)).run();
            await logActivity(env,"Customer cash withdrawal recorded","Request #"+result.meta?.last_row_id+" · £"+amount.toFixed(2)+" · "+route);
            return json({ok:true,id:result.meta?.last_row_id,status:route},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        const payoutPrefix="/api/admin/payouts/";
        if(path.startsWith(payoutPrefix)&&method==="PATCH"){
          const id=Number(path.slice(payoutPrefix.length)),data=await body(request);
          if(!Number.isInteger(id)||id<1)return json({error:"Invalid payout request."},400);
          const existing=await env.DB.prepare("SELECT id,amount FROM customer_payouts WHERE id=?").bind(id).first();
          if(!existing)return json({error:"Payout request not found."},404);
          const statuses=["auto_queue","manual_review","approved","processing","paid","rejected"];
          if(!data||!statuses.includes(data.status)||typeof data.payment_reference!=="string"||typeof data.admin_notes!=="string")return json({error:"Check the payout status and notes."},400);
          if(Number(existing.amount)>1000&&data.status==="auto_queue")return json({error:"Payouts over £1,000 cannot enter the automatic queue."},400);
          await env.DB.prepare("UPDATE customer_payouts SET status=?,payment_reference=?,admin_notes=?,reviewed_at=CASE WHEN ? IN ('approved','rejected') THEN CURRENT_TIMESTAMP ELSE reviewed_at END,paid_at=CASE WHEN ?='paid' THEN CURRENT_TIMESTAMP ELSE paid_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(data.status,data.payment_reference.trim().slice(0,200),data.admin_notes.trim().slice(0,2000),data.status,data.status,id).run();
          await logActivity(env,"Customer cash payout updated","Request #"+id+" · "+data.status+" · £"+Number(existing.amount).toFixed(2));
          return json({ok:true});
        }

        if(adminFundPayments){
          if(method==="GET"){const result=await env.DB.prepare("SELECT * FROM paw_fund_payments ORDER BY payment_date DESC,id DESC").all();return json(result.results||[])}
          if(method==="POST"){
            const data=await body(request),amount=Number(data?.amount);
            if(!data||!Number.isInteger(Number(data.application_id))||Number(data.application_id)<1||typeof data.payment_date!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.payment_date)||!Number.isFinite(amount)||amount<=0||typeof data.payment_reference!=="string"||typeof data.notes!=="string")return json({error:"Check the payment date, amount and application."},400);
            const application=await env.DB.prepare("SELECT a.id,a.award_amount,a.status,a.applicant_name,(SELECT COALESCE(SUM(p.amount),0) FROM paw_fund_payments p WHERE p.application_id=a.id) AS paid_total FROM fund_applications a WHERE a.id=?").bind(Number(data.application_id)).first();
            if(!application||!["approved","paid"].includes(application.status)||Number(application.award_amount)<=0)return json({error:"Choose an application with an approved award amount."},400);
            if(amount>Math.max(0,Number(application.award_amount)-Number(application.paid_total||0))+0.000001)return json({error:"This payment is greater than the remaining approved award balance."},400);
            const result=await env.DB.prepare("INSERT INTO paw_fund_payments (application_id,payment_date,amount,payment_reference,notes) VALUES (?,?,?,?,?)").bind(Number(data.application_id),data.payment_date,amount,data.payment_reference.trim().slice(0,200),data.notes.trim().slice(0,2000)).run();
            const newPaid=Number(application.paid_total||0)+amount;
            if(newPaid+0.000001>=Number(application.award_amount))await env.DB.prepare("UPDATE fund_applications SET status='paid',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(Number(data.application_id)).run();
            await logActivity(env,"Paw Fund award payment recorded","Application #"+Number(data.application_id)+" · £"+amount.toFixed(2));
            return json({ok:true,id:result.meta?.last_row_id},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }

        if (adminPostalEntries) {
          if (method === "GET") {
            const rows = await env.DB.prepare("SELECT * FROM postal_entry_submissions ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,received_at DESC,id DESC LIMIT 500").all();
            return json(rows.results || []);
          }
          if (method === "POST") {
            const data = await body(request);
            const competitionId = Number(data?.competition_id);
            const email = String(data?.email || "").trim().toLowerCase();
            const fullName = String(data?.full_name || "").trim();
            const dateOfBirth = String(data?.date_of_birth || "").trim();
            const address = String(data?.postal_address || "").trim();
            const phone = String(data?.phone || "").trim();
            if (!Number.isInteger(competitionId) || competitionId < 1 || !fullName || fullName.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 || !address || address.length > 700 || !isOldEnough(dateOfBirth,18) || phone.length > 40) return json({error:"Check the postal entrant details. The entrant must be at least 18."},400);
            const mode = await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
            if (mode?.setting_value !== "live") return json({error:"Postal entries are disabled until the approved public service is live. Do not record real postal entries in setup or demo mode."},409);
            const competition = await env.DB.prepare("SELECT id,title,status,start_date,closing_date,minimum_age,entry_limit_per_person FROM competitions WHERE id=?").bind(competitionId).first();
            if (!competition || competition.status !== "live") return json({error:"Postal entries can only be recorded for a live competition."},409);
            if (competition.start_date && new Date(competition.start_date).getTime() > Date.now()) return json({error:"This competition has not opened yet."},409);
            if (!competition.closing_date || new Date(competition.closing_date).getTime() < Date.now()) return json({error:"The competition closing time has passed. This postal entry cannot be accepted."},409);
            if (!isOldEnough(dateOfBirth,Number(competition.minimum_age||18))) return json({error:"The entrant does not meet this competition's minimum age."},400);
            const limit = Math.max(1,Number(competition.entry_limit_per_person||10));
            const count = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM competition_entries WHERE competition_id=? AND lower(customer_email)=?) + (SELECT COUNT(*) FROM postal_entry_submissions WHERE competition_id=? AND lower(email)=? AND status='pending') AS count").bind(competitionId,email,competitionId,email).first();
            if (Number(count?.count||0) >= limit) return json({error:"The entrant has reached the competition per-person entry limit, including pending postal entries."},409);
            const receivedAt = new Date().toISOString();
            const result = await env.DB.prepare("INSERT INTO postal_entry_submissions (competition_id,competition_name,full_name,date_of_birth,postal_address,email,phone,received_at) VALUES (?,?,?,?,?,?,?,?)").bind(competitionId,competition.title,fullName,dateOfBirth,address,email,phone,receivedAt).run();
            await logActivity(env,"Free postal entry received","Competition #"+competitionId+" · Submission #"+result.meta?.last_row_id+" · "+fullName);
            return json({ok:true,id:result.meta?.last_row_id,status:"pending",notice:"Recorded for manual validation. No ticket has been allocated yet."},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }

        if (path.startsWith("/api/admin/postal-entries/") && method === "PATCH") {
          const id = Number(path.slice("/api/admin/postal-entries/".length));
          const data = await body(request);
          if (!Number.isSafeInteger(id) || id < 1) return json({error:"Invalid postal submission."},400);
          if (data?.action === "reject") {
            const reason = String(data.reason || "").trim();
            if (!reason || reason.length > 500) return json({error:"Enter a clear rejection reason."},400);
            const result = await env.DB.prepare("UPDATE postal_entry_submissions SET status='rejected',rejection_reason=?,reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(reason,id).run();
            if (!result.meta?.changes) return json({error:"This postal submission is no longer pending."},409);
            await logActivity(env,"Free postal entry rejected","Submission #"+id+" · "+reason.slice(0,180));
            return json({ok:true,status:"rejected"});
          }
          if (data?.action !== "approve") return json({error:"Choose approve or reject."},400);
          const submission = await env.DB.prepare("SELECT p.*,c.status AS competition_status,c.ticket_quantity,c.closing_date,c.minimum_age,c.entry_limit_per_person,EXISTS(SELECT 1 FROM competition_draws d WHERE d.competition_id=c.id) AS draw_complete FROM postal_entry_submissions p JOIN competitions c ON c.id=p.competition_id WHERE p.id=? AND p.status='pending'").bind(id).first();
          if (!submission) return json({error:"Pending postal submission not found."},404);
          const mode = await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
          if (mode?.setting_value !== "live") return json({error:"Postal processing is disabled outside approved public live mode."},409);
          if (!["live","closed"].includes(submission.competition_status) || submission.draw_complete) return json({error:"This competition is no longer accepting eligible entries or its draw is already locked."},409);
          if (new Date(submission.received_at).getTime() > new Date(submission.closing_date).getTime()) return json({error:"The postal entry was received after the published closing time."},409);
          if (!isOldEnough(submission.date_of_birth,Number(submission.minimum_age||18))) return json({error:"The entrant does not meet the minimum age."},409);
          for (let attempt=0;attempt<4;attempt++) {
            let ticketNumber;
            try { ticketNumber = await allocateRandomTicketNumber(env.DB,submission.competition_id,Number(submission.ticket_quantity)); }
            catch (error) { return json({error:error.message||"No ticket numbers remain."},409); }
            try {
              const results = await env.DB.batch([
                env.DB.prepare("UPDATE postal_entry_submissions SET status='approved',ticket_number=?,reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(ticketNumber,id),
                env.DB.prepare("INSERT INTO competition_entries (competition_id,ticket_number,customer_name,customer_email,order_reference,payment_reference,entry_source,postal_entry_id) SELECT ?,?,?,?,'','','postal_free',? WHERE EXISTS (SELECT 1 FROM postal_entry_submissions WHERE id=? AND status='approved' AND ticket_number=?)").bind(submission.competition_id,ticketNumber,submission.full_name,submission.email,id,id,ticketNumber),
                env.DB.prepare("UPDATE competitions SET tickets_sold=(SELECT COUNT(*) FROM competition_entries WHERE competition_id=? AND entry_status='eligible') WHERE id=?").bind(submission.competition_id,submission.competition_id)
              ]);
              if (Number(results?.[0]?.meta?.changes||0)!==1) return json({error:"This postal submission has already been processed."},409);
              await logActivity(env,"Free postal entry approved","Competition #"+submission.competition_id+" · Submission #"+id+" · Ticket #"+ticketNumber);
              return json({ok:true,status:"approved",ticket_number:ticketNumber},200);
            } catch (error) {
              const message=String(error?.message||error);
              if (message.includes("ENTRY_LIMIT_REACHED")) return json({error:"The entrant has reached the per-person entry limit."},409);
              if (message.includes("DRAW_LOCKED")) return json({error:"The draw has been locked; this postal entry cannot be allocated."},409);
              if (message.includes("UNIQUE constraint failed") && attempt<3) continue;
              return json({error:"The postal entry could not be allocated safely. No ticket was issued; please retry or investigate."},409);
            }
          }
          return json({error:"A unique ticket number could not be allocated. No ticket was issued."},409);
        }

        if(adminTickets){
          if(method==="GET"){const rows=await env.DB.prepare("SELECT * FROM competition_entries ORDER BY competition_id DESC,ticket_number ASC LIMIT 5000").all();return json(rows.results||[])}
          if(method==="POST"){
            const d=await body(request),cid=Number(d?.competition_id),nums=d?.ticket_numbers;
            if(!Number.isInteger(cid)||cid<1||!Array.isArray(nums)||!nums.length||nums.length>500||typeof d.customer_name!=="string"||!d.customer_name.trim()||typeof d.customer_email!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.customer_email)||typeof d.order_reference!=="string"||typeof d.payment_reference!=="string")return json({error:"Check the customer, order and ticket details."},400);
            const c=await env.DB.prepare("SELECT id,status,ticket_quantity,tickets_sold,EXISTS(SELECT 1 FROM competition_draws d WHERE d.competition_id=competitions.id) AS draw_complete FROM competitions WHERE id=?").bind(cid).first();
            if(!c||!["live","closed"].includes(c.status))return json({error:"Tickets can only be recorded against a live or closed competition."},400);
            const list=nums.map(Number),unique=[...new Set(list)];
            if(unique.length!==list.length||unique.some(n=>!Number.isInteger(n)||n<1||n>Number(c.ticket_quantity)))return json({error:"Ticket numbers must be unique whole numbers within the competition range."},400);
            if(c.draw_complete)return json({error:"The draw is complete; entries are locked."},409);
            const exists=await env.DB.prepare("SELECT id FROM competition_entries WHERE competition_id=? AND ticket_number IN ("+unique.map(()=>"?").join(",")+")").bind(cid,...unique).all();
            if((exists.results||[]).length)return json({error:"One or more ticket numbers are already assigned."},409);
            try {
              await env.DB.batch(unique.map(n=>env.DB.prepare("INSERT INTO competition_entries (competition_id,ticket_number,customer_name,customer_email,order_reference,payment_reference) VALUES (?,?,?,?,?,?)").bind(cid,n,d.customer_name.trim().slice(0,160),d.customer_email.trim().toLowerCase().slice(0,200),d.order_reference.trim().slice(0,100),d.payment_reference.trim().slice(0,200))));
            } catch (error) {
              const message=String(error?.message||error);
              if(message.includes("ENTRY_LIMIT_REACHED"))return json({error:"The customer has reached the per-person entry limit."},409);
              if(message.includes("DRAW_LOCKED"))return json({error:"The draw has been locked; no further entries can be added."},409);
              throw error;
            }
            await env.DB.prepare("UPDATE competitions SET tickets_sold=MAX(tickets_sold,(SELECT COUNT(*) FROM competition_entries WHERE competition_id=? AND entry_status='eligible')) WHERE id=?").bind(cid,cid).run();
            await logActivity(env,"Verified ticket entries recorded","Competition #"+cid+" · "+unique.length+" tickets · Order "+d.order_reference.slice(0,80));
            return json({ok:true,added:unique.length},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        const ticketMatch=path.match(/^\/api\/admin\/tickets\/(\d+)$/);
        if(ticketMatch&&method==="PATCH"){
          const data=await body(request);
          if(!data||!["eligible","void","refunded"].includes(data.entry_status))return json({error:"Choose eligible, void or refunded."},400);
          const entry=await env.DB.prepare("SELECT e.id,e.competition_id,EXISTS(SELECT 1 FROM competition_draws d WHERE d.competition_id=e.competition_id) AS draw_complete,EXISTS(SELECT 1 FROM competition_draw_locks l WHERE l.competition_id=e.competition_id) AS draw_locked FROM competition_entries e WHERE e.id=?").bind(Number(ticketMatch[1])).first();
          if(!entry)return json({error:"Ticket entry not found."},404);
          if(entry.draw_complete||entry.draw_locked)return json({error:"The draw has been locked. Ticket entries cannot be changed."},409);
          await env.DB.prepare("UPDATE competition_entries SET entry_status=? WHERE id=?").bind(data.entry_status,entry.id).run();
          await env.DB.prepare("UPDATE competitions SET tickets_sold=(SELECT COUNT(*) FROM competition_entries WHERE competition_id=? AND entry_status='eligible') WHERE id=?").bind(entry.competition_id,entry.competition_id).run();
          await logActivity(env,"Ticket entry status updated","Entry #"+entry.id+" · "+data.entry_status);
          return json({ok:true});
        }

        if(adminDraws){
          if(method==="GET"){const rows=await env.DB.prepare("SELECT * FROM competition_draws ORDER BY id DESC").all();return json(rows.results||[])}
          if(method==="POST"){
            const d=await body(request),cid=Number(d?.competition_id);
            if(!Number.isInteger(cid)||cid<1)return json({error:"Choose a competition."},400);
            const c=await env.DB.prepare("SELECT * FROM competitions WHERE id=?").bind(cid).first();
            if(!c||c.status!=="closed")return json({error:"Close the competition before running the draw."},400);
            if(await env.DB.prepare("SELECT id FROM competition_draws WHERE competition_id=?").bind(cid).first())return json({error:"A draw has already been recorded. A second draw is blocked."},409);
            await env.DB.prepare("INSERT OR IGNORE INTO competition_draw_locks (competition_id,locked_at,lock_token) VALUES (?,?,?)").bind(cid,new Date().toISOString(),crypto.randomUUID()).run();
            const rows=await env.DB.prepare("SELECT id,ticket_number,customer_name,customer_email,order_reference,entry_source,postal_entry_id FROM competition_entries WHERE competition_id=? AND entry_status='eligible' ORDER BY ticket_number").bind(cid).all(),entries=rows.results||[];
            if(!entries.length){await env.DB.prepare("DELETE FROM competition_draw_locks WHERE competition_id=?").bind(cid).run();return json({error:"No eligible entries have been recorded."},400);}
            if(Number(c.tickets_sold)!==entries.length){await env.DB.prepare("DELETE FROM competition_draw_locks WHERE competition_id=?").bind(cid).run();return json({error:"Sold-ticket total and eligible ticket register do not match. Reconcile them before drawing."},409);}
            let prizes=[];try{prizes=JSON.parse(c.prize_icons||"[]")}catch{}
            if(!Array.isArray(prizes)||!prizes.length)prizes=[{rank:1,emoji:"🏆",label:"Main prize"}];
            prizes=prizes.slice(0,10).sort((a,b)=>Number(a.rank)-Number(b.rank));
            if(entries.length<prizes.length){await env.DB.prepare("DELETE FROM competition_draw_locks WHERE competition_id=?").bind(cid).run();return json({error:"There are fewer eligible tickets than prize ranks."},400);}
            const snapshot=JSON.stringify(entries.map(e=>({ticket_number:e.ticket_number,customer_name:e.customer_name,customer_email:e.customer_email,order_reference:e.order_reference,entry_source:e.entry_source||"paid",postal_entry_id:e.postal_entry_id||null})));
            const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(snapshot));
            const hash=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");
            const pool=entries.slice(),winners=[];
            function randomIndex(max){const limit=Math.floor(4294967296/max)*max,b=new Uint32Array(1);do{crypto.getRandomValues(b)}while(b[0]>=limit);return b[0]%max}
            for(const p of prizes){const e=pool.splice(randomIndex(pool.length),1)[0];winners.push({rank:Number(p.rank),emoji:String(p.emoji||""),label:String(p.label||""),ticket_number:Number(e.ticket_number),customer_name:e.customer_name,customer_email:e.customer_email,entry_id:e.id,order_reference:e.order_reference,entry_source:e.entry_source||"paid",postal_entry_id:e.postal_entry_id||null})}
            const date=new Date().toISOString().slice(0,10);
            const drawStatements=[env.DB.prepare("INSERT INTO competition_draws (competition_id,draw_date,entries_count,entries_hash,results_json,random_method) VALUES (?,?,?,?,?,?)").bind(cid,date,entries.length,hash,JSON.stringify(winners),"Web Crypto getRandomValues with unbiased rejection sampling; winners selected without replacement")];
            for(const w of winners)drawStatements.push(env.DB.prepare("INSERT INTO competition_winners (competition_id,winner_name,winner_email,draw_date,verification_status,contact_status,prize_status,dispatch_reference,admin_notes,ticket_number) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(cid,w.customer_name,w.customer_email,date,"pending","not_contacted","not_started","","Entry #"+w.entry_id+" · "+(w.entry_source==="postal_free"?"free postal":"paid"),w.ticket_number));
            const saved=await env.DB.batch(drawStatements);
            const drawId=saved?.[0]?.meta?.last_row_id;
            await logActivity(env,"Secure competition draw completed","Competition #"+cid+" · "+entries.length+" entries · "+winners.length+" winners · SHA-256 "+hash);
            return json({ok:true,draw_id:drawId,entries_count:entries.length,entries_hash:hash,results:winners},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        if(adminWinners){
          if(method==="GET"){const result=await env.DB.prepare("SELECT * FROM competition_winners ORDER BY draw_date DESC,id DESC").all();return json(result.results||[])}
          if(method==="POST"){
            const data=await body(request);
            const checks=["pending","verified","issue"],contacts=["not_contacted","contacted","responded"],prizes=["not_started","purchasing","ready","dispatched","delivered","collected","issue"];
            if(!data||!Number.isInteger(Number(data.competition_id))||Number(data.competition_id)<1||typeof data.winner_name!=="string"||!data.winner_name.trim()||typeof data.draw_date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(data.draw_date)||!checks.includes(data.verification_status)||!contacts.includes(data.contact_status)||!prizes.includes(data.prize_status)||typeof data.winner_email!=="string"||typeof data.dispatch_reference!=="string"||typeof data.admin_notes!=="string")return json({error:"Check the winner details."},400);
            const comp=await env.DB.prepare("SELECT id FROM competitions WHERE id=?").bind(Number(data.competition_id)).first();if(!comp)return json({error:"Choose an existing competition."},400);
            const result=await env.DB.prepare("INSERT INTO competition_winners (competition_id,winner_name,winner_email,draw_date,verification_status,contact_status,prize_status,dispatch_reference,admin_notes) VALUES (?,?,?,?,?,?,?,?,?)").bind(Number(data.competition_id),data.winner_name.trim().slice(0,160),data.winner_email.trim().slice(0,200),data.draw_date,data.verification_status,data.contact_status,data.prize_status,data.dispatch_reference.trim().slice(0,200),data.admin_notes.slice(0,3000)).run();
            await logActivity(env,"Winner record created","Winner record #"+result.meta?.last_row_id+" · Competition #"+Number(data.competition_id));return json({ok:true,id:result.meta?.last_row_id},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        const winnerMatch=path.match(/^\/api\/admin\/winners\/(\d+)$/);
        if(winnerMatch&&method==="PATCH"){
          const data=await body(request),checks=["pending","verified","issue"],contacts=["not_contacted","contacted","responded"],prizes=["not_started","purchasing","ready","dispatched","delivered","collected","issue"];
          if(!data||!checks.includes(data.verification_status)||!contacts.includes(data.contact_status)||!prizes.includes(data.prize_status)||typeof data.dispatch_reference!=="string"||typeof data.admin_notes!=="string")return json({error:"Check the winner updates."},400);
          const result=await env.DB.prepare("UPDATE competition_winners SET verification_status=?,contact_status=?,prize_status=?,dispatch_reference=?,admin_notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(data.verification_status,data.contact_status,data.prize_status,data.dispatch_reference.slice(0,200),data.admin_notes.slice(0,3000),Number(winnerMatch[1])).run();
          if(!result.meta?.changes)return json({error:"Winner record not found."},404);
          await logActivity(env,"Winner fulfilment updated","Winner record #"+Number(winnerMatch[1])+" · "+data.prize_status);return json({ok:true});
        }

        if (adminStaff) {
          if(method==="GET"){const result=await env.DB.prepare("SELECT * FROM staff_members ORDER BY status ASC,full_name COLLATE NOCASE").all();return json(result.results||[])}
          if(method==="POST"){
            const data=await body(request);
            if(!data||typeof data.full_name!=="string"||!data.full_name.trim()||!["employee","contractor"].includes(data.worker_type)||!["hourly","monthly","annual","per_shift","fixed"].includes(data.pay_basis)||!Number.isFinite(Number(data.rate_amount))||Number(data.rate_amount)<0||!["active","inactive"].includes(data.status)||typeof data.notes!=="string")return json({error:"Check the person details."},400);
            const result=await env.DB.prepare("INSERT INTO staff_members (full_name,role_title,worker_type,pay_basis,rate_amount,start_date,status,notes) VALUES (?,?,?,?,?,?,?,?)").bind(data.full_name.trim().slice(0,160),String(data.role_title||"").slice(0,120),data.worker_type,data.pay_basis,Number(data.rate_amount),/^\d{4}-\d{2}-\d{2}$/.test(data.start_date||"")?data.start_date:null,data.status,data.notes.slice(0,2000)).run();
            await logActivity(env,"Person added to register","Person #"+result.meta?.last_row_id+" · "+data.full_name.trim().slice(0,120));return json({ok:true,id:result.meta?.last_row_id},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        const staffMatch=path.match(/^\/api\/admin\/staff\/(\d+)$/);
        if(staffMatch&&method==="PATCH"){
          const data=await body(request);if(!data||!["active","inactive"].includes(data.status))return json({error:"Choose a valid status."},400);
          const result=await env.DB.prepare("UPDATE staff_members SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(data.status,Number(staffMatch[1])).run();
          if(!result.meta?.changes)return json({error:"Person not found."},404);
          await logActivity(env,"People register updated","Person #"+Number(staffMatch[1])+" · "+data.status);return json({ok:true});
        }
        if(adminPayroll){
          if(method==="GET"){const result=await env.DB.prepare("SELECT * FROM payroll_entries ORDER BY payment_date DESC,id DESC").all();return json(result.results||[])}
          if(method==="POST"){
            const data=await body(request);const amounts=["gross_amount","employer_cost","pension_amount"].map(k=>Number(data?.[k]));
            if(!data||!Number.isInteger(Number(data.staff_id))||Number(data.staff_id)<1||typeof data.pay_period!=="string"||!data.pay_period.trim()||typeof data.payment_date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(data.payment_date)||amounts.some(n=>!Number.isFinite(n)||n<0)||!["planned","paid"].includes(data.status)||typeof data.notes!=="string")return json({error:"Check the pay record details."},400);
            const person=await env.DB.prepare("SELECT id FROM staff_members WHERE id=?").bind(Number(data.staff_id)).first();if(!person)return json({error:"Choose a person in the register."},400);
            const result=await env.DB.prepare("INSERT INTO payroll_entries (staff_id,pay_period,payment_date,gross_amount,employer_cost,pension_amount,status,notes) VALUES (?,?,?,?,?,?,?,?)").bind(Number(data.staff_id),data.pay_period.trim().slice(0,60),data.payment_date,...amounts,data.status,data.notes.slice(0,500)).run();
            await logActivity(env,"Pay record added","Pay record #"+result.meta?.last_row_id+" · "+data.status);return json({ok:true,id:result.meta?.last_row_id},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }

        if (adminPotMovements) {
          const potKeys=["prize","vat","operating","payroll","corporation_tax","paw_fund","retained_profit"];
          if(method==="GET"){
            const result=await env.DB.prepare("SELECT * FROM finance_pot_movements ORDER BY movement_date DESC,id DESC").all();
            return json(result.results||[]);
          }
          if(method==="POST"){
            const data=await body(request);
            if(!data||!potKeys.includes(data.pot_key)||!["allocate","withdraw"].includes(data.movement_type)||!Number.isFinite(Number(data.amount))||Number(data.amount)<=0||typeof data.movement_date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(data.movement_date)||typeof data.note!=="string"||!data.note.trim()){
              return json({error:"Check the pot, movement, amount, date and reference."},400);
            }
            if(data.movement_type==="withdraw"){
              const current=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN movement_type='allocate' THEN amount ELSE -amount END),0) AS balance FROM finance_pot_movements WHERE pot_key=?").bind(data.pot_key).first();
              if(Number(data.amount)>Number(current?.balance||0)+0.000001)return json({error:"That withdrawal is greater than the recorded balance in this pot."},400);
            }
            const result=await env.DB.prepare("INSERT INTO finance_pot_movements (pot_key,movement_type,amount,movement_date,note) VALUES (?,?,?,?,?)").bind(data.pot_key,data.movement_type,Number(data.amount),data.movement_date,data.note.trim().slice(0,300)).run();
            await logActivity(env,"Money pot movement recorded",data.pot_key+" · "+data.movement_type+" · £"+Number(data.amount).toFixed(2));
            return json({ok:true,id:result.meta?.last_row_id},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }

        if (adminActivity) {
          if (method !== "GET") return json({error:"Method not allowed."},405,{Allow:"GET"});
          const result = await env.DB.prepare("SELECT id,action,details,created_at FROM activity_log ORDER BY id DESC LIMIT 200").all();
          return json(result.results || []);
        }

        if (adminOrders) {
          if (method === "GET") {
            const result = await env.DB.prepare("SELECT * FROM customer_orders ORDER BY id DESC").all();
            return json(result.results || []);
          }
          if (method === "POST") {
            const data = await body(request);
            if (!data || typeof data.customer_name !== "string" || !data.customer_name.trim() ||
                typeof data.customer_email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customer_email) ||
                !Number.isFinite(Number(data.amount)) || Number(data.amount) < 0 ||
                !["awaiting_payment","manual_check","cancelled","refunded_manual"].includes(data.status)) {
              return json({error:"Check the customer and order details."},400);
            }
            const result = await env.DB.prepare(
              "INSERT INTO customer_orders (order_reference,customer_name,customer_email,competition_id,amount,status,payment_reference,admin_notes) VALUES (?,?,?,?,?,?,?,?)"
            ).bind(
              String(data.order_reference||"").slice(0,100),data.customer_name.trim().slice(0,160),
              data.customer_email.trim().toLowerCase().slice(0,200),
              Number.isInteger(Number(data.competition_id))&&Number(data.competition_id)>0?Number(data.competition_id):null,
              Number(data.amount),data.status,String(data.payment_reference||"").slice(0,200),
              String(data.admin_notes||"").slice(0,3000)
            ).run();
            await logActivity(env,"Order record added","Order #"+result.meta?.last_row_id+" · "+data.customer_name.trim().slice(0,120));
            return json({ok:true,id:result.meta?.last_row_id},201);
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        const orderMatch=path.match(/^\/api\/admin\/orders\/(\d+)$/);
        if(orderMatch&&method==="PATCH"){
          const data=await body(request);
          if(!data||!["awaiting_payment","manual_check","cancelled","refunded_manual"].includes(data.status)) return json({error:"Choose a valid order status."},400);
          const result=await env.DB.prepare("UPDATE customer_orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(data.status,Number(orderMatch[1])).run();
          if(!result.meta?.changes)return json({error:"Order record not found."},404);
          await logActivity(env,"Order status updated","Order #"+Number(orderMatch[1])+" · "+data.status);
          return json({ok:true});
        }

        if (adminSocialPosts) {
          if(method==="GET"){
            const rows=await env.DB.prepare("SELECT q.*,c.title AS competition_title,c.status AS competition_status FROM social_post_queue q LEFT JOIN competitions c ON c.id=q.competition_id ORDER BY q.id DESC LIMIT 100").all();
            return json(rows.results||[]);
          }
          if(method==="POST"){
            const data=await body(request);
            if(data?.action!=="generate")return json({error:"Unsupported promotion queue action."},400);
            const competitionId=Number(data.competition_id);
            if(!Number.isInteger(competitionId)||competitionId<1)return json({error:"Choose a competition."},400);
            const comp=await env.DB.prepare("SELECT id,title,prize,prize_value,ticket_price,ticket_quantity,status,closing_date FROM competitions WHERE id=?").bind(competitionId).first();
            if(!comp)return json({error:"Competition not found."},404);
            if(!["draft","scheduled","live"].includes(comp.status))return json({error:"Only a draft, scheduled or live competition can have a promotion draft."},409);
            const url=new URL("/competition.html?id="+competitionId,request.url).toString();
            const prize=String(comp.prize||"Cash prizes").replace(/\nCash prizes:/i," · Cash prizes: ").slice(0,900);
            const closing=comp.closing_date?new Date(comp.closing_date).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/London"}):"See competition page";
            const caption="🐾 "+comp.title+"\n"+prize+"\nTicket price: £"+Number(comp.ticket_price||0).toFixed(2)+" · Ticket limit: "+Number(comp.ticket_quantity||0).toLocaleString("en-GB")+"\nClosing: "+closing+"\nSee the competition details and full rules: "+url+"\n18+ only. Please read the full rules and any free-entry information before entering.";
            const statements=[];
            for(const platform of ["facebook","instagram"]){
              const exists=await env.DB.prepare("SELECT id FROM social_post_queue WHERE competition_id=? AND platform=? AND status!='cancelled' LIMIT 1").bind(competitionId,platform).first();
              if(!exists)statements.push(env.DB.prepare("INSERT OR IGNORE INTO social_post_queue(competition_id,platform,caption,status) VALUES(?,?,?,'draft')").bind(competitionId,platform,caption));
            }
            if(statements.length)await env.DB.batch(statements);
            await logActivity(env,"Social promotion drafts prepared",comp.title+" · "+statements.length+" platform draft(s)");
            return json({ok:true,created:statements.length});
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, POST"});
        }
        if(socialPostMatch&&method==="PATCH"){
          const id=Number(socialPostMatch[1]),data=await body(request);
          const post=await env.DB.prepare("SELECT * FROM social_post_queue WHERE id=?").bind(id).first();
          if(!post)return json({error:"Promotion draft not found."},404);
          if(data?.action==="save"){
            if(!["draft","approved_waiting_connection"].includes(post.status)||typeof data.caption!=="string"||!data.caption.trim()||data.caption.length>5000||typeof data.scheduled_for!=="string"||data.scheduled_for.length>40||(data.scheduled_for&&!Number.isFinite(Date.parse(data.scheduled_for))))return json({error:"Check the caption and planned time. Published or cancelled posts cannot be edited."},400);
            await env.DB.prepare("UPDATE social_post_queue SET caption=?,scheduled_for=?,status='draft',owner_approved_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(data.caption.trim(),data.scheduled_for,id).run();
            await logActivity(env,"Social promotion draft updated","Post #"+id);
            return json({ok:true});
          }
          if(data?.action==="approve"){
            if(post.status!=="draft")return json({error:"Only an unapproved draft can be approved."},409);
            const comp=await env.DB.prepare("SELECT status FROM competitions WHERE id=?").bind(post.competition_id).first();
            const siteMode=await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
            if(comp?.status!=="live"||siteMode?.setting_value!=="live")return json({error:"This post cannot be approved until its competition and public website are genuinely live."},409);
            await env.DB.prepare("UPDATE social_post_queue SET status='approved_waiting_connection',owner_approved_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
            await logActivity(env,"Social promotion draft approved","Post #"+id+" · waiting for secure Meta connection and publishing service");
            return json({ok:true,status:"approved_waiting_connection"});
          }
          if(data?.action==="cancel"){
            if(["published","cancelled"].includes(post.status))return json({error:"This post can no longer be cancelled."},409);
            await env.DB.prepare("UPDATE social_post_queue SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
            await logActivity(env,"Social promotion draft cancelled","Post #"+id);
            return json({ok:true});
          }
          return json({error:"Unsupported promotion queue action."},400);
        }

        if (adminSettings) {
          const allowed = new Set(["business_name","support_email","paw_fund_percent","paw_fund_open","paw_fund_eligibility","vat_reserve_percent","operating_reserve_percent","payroll_reserve_percent","corporation_tax_reserve_percent","default_ticket_price","default_ticket_quantity","default_comp_marketing_cost","default_comp_operating_cost","default_comp_fee_rate","default_comp_order_fee","default_comp_average_order","default_comp_paw_rate","default_comp_target_sales","default_comp_target_margin","internal_notes","plan_progress","plan_progress_v3","social_audience","social_message","social_pillars","social_calendar","social_launch","social_budget","social_facebook_url","social_facebook_followers","social_instagram_url","social_instagram_followers","social_tiktok_url","social_tiktok_followers","social_youtube_url","social_youtube_followers","legal_operator_name","legal_contact_address","legal_review_approved","legal_template_version","legal_review_reference","payment_provider_approved","payment_provider_name","payment_provider_reference","free_route_equal_chance","privacy_notice_ready","complaints_process_ready","player_protection_ready","prize_funding_confirmed","winner_terms","refund_policy","cancellation_policy","complaints_process","privacy_policy_url"]);
          if (method === "GET") {
            const result = await env.DB.prepare("SELECT setting_key, setting_value FROM owner_settings").all();
            return json(Object.fromEntries((result.results || []).map(row => [row.setting_key,row.setting_value])));
          }
          if (method === "PUT") {
            const data = await body(request);
            if (!data || typeof data !== "object" || Array.isArray(data)) return json({error:"Invalid owner settings."},400);
            const entries = Object.entries(data);
            if (!entries.length || entries.some(([key,value])=>!allowed.has(key)||typeof value!=="string"||value.length>5000)) return json({error:"Check the owner settings fields."},400);
            const fund=Number(data.paw_fund_percent), reserveKeys=["vat_reserve_percent","operating_reserve_percent","payroll_reserve_percent","corporation_tax_reserve_percent"], reserves=reserveKeys.map(k=>Number(data[k]??0)), price=Number(data.default_ticket_price), quantity=Number(data.default_ticket_quantity), calcKeys=["default_comp_marketing_cost","default_comp_operating_cost","default_comp_fee_rate","default_comp_order_fee","default_comp_average_order","default_comp_paw_rate","default_comp_target_sales","default_comp_target_margin"], calcValues=calcKeys.map(k=>Number(data[k]??({default_comp_fee_rate:1.5,default_comp_order_fee:.2,default_comp_average_order:2,default_comp_paw_rate:5,default_comp_target_sales:50,default_comp_target_margin:0}[k]??0)));
            if (!Number.isFinite(fund)||fund<0||fund>100||reserves.some(n=>!Number.isFinite(n)||n<0||n>100)||calcValues.some((n,i)=>!Number.isFinite(n)||n<0||(calcKeys[i]==="default_comp_fee_rate"&&n>=100)||(calcKeys[i]==="default_comp_paw_rate"&&n>100)||(calcKeys[i]==="default_comp_average_order"&&n<1)||(calcKeys[i]==="default_comp_target_sales"&&(n<1||n>100))||(calcKeys[i]==="default_comp_target_margin"&&n>90))||!Number.isFinite(price)||price<0||!Number.isInteger(quantity)||quantity<1||!data.business_name?.trim()||data.business_name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.support_email)) return json({error:"Enter a valid business name, support email, Paw Fund percentage and competition defaults."},400);
            if (data.paw_fund_open!=null&&!["true","false"].includes(data.paw_fund_open)) return json({error:"Choose whether Paw Fund applications are open or closed."},400);
            if (data.paw_fund_open==="true"&&(!data.paw_fund_eligibility?.trim()||data.privacy_notice_ready!=="true"||data.complaints_process_ready!=="true")) return json({error:"Before opening Paw Fund applications, add the eligibility rules and confirm the privacy notice and complaints process are ready."},409);
            for (const [key,value] of entries) await env.DB.prepare("INSERT INTO owner_settings (setting_key,setting_value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP").bind(key,value).run();
            await logActivity(env,"Owner settings updated",entries.length+" setting(s) changed");
            return json({ok:true,updated:entries.length});
          }
          return json({error:"Method not allowed."},405,{Allow:"GET, PUT"});
        }

        if (adminSiteContent) {
          const allowed = new Set([
            "hero_eyebrow", "hero_copy", "hero_badge_title", "hero_badge_copy",
            "hero_image", "hope_title", "hope_copy", "hope_image", "fund_title", "fund_copy",
            "fund_card_title", "fund_card_copy", "fund_image"
          ]);
          if (method === "GET") {
            const result = await env.DB.prepare(
              "SELECT content_key, content_value FROM site_content"
            ).all();
            return json(Object.fromEntries((result.results || []).map(row =>
              [row.content_key, row.content_value]
            )));
          }
          if (method === "PUT") {
            const data = await body(request);
            if (!data || typeof data !== "object" || Array.isArray(data)) {
              return json({ error: "Invalid website content." }, 400);
            }
            const entries = Object.entries(data);
            if (!entries.length || entries.some(([key, value]) =>
              !allowed.has(key) || typeof value !== "string" || value.length > 5000
            )) return json({ error: "Check the website content fields." }, 400);
            for (const key of ["hero_image","hope_image","fund_image"]) {
              const image = data[key];
              if (image && (image.length > 2048 || !/^https:\/\//i.test(image))) {
                return json({ error: "Photo links must be secure HTTPS image addresses." }, 400);
              }
            }
            for (const [key, value] of entries) {
              await env.DB.prepare(
                "INSERT INTO site_content (content_key, content_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(content_key) DO UPDATE SET content_value=excluded.content_value, updated_at=CURRENT_TIMESTAMP"
              ).bind(key, value).run();
            }
            await logActivity(env,"Website content updated",entries.length+" content field(s) changed");
            return json({ ok: true, updated: entries.length });
          }
          return json({ error: "Method not allowed." }, 405, { Allow: "GET, PUT" });
        }

        if (adminCompetitionList) {
          if (method === "GET") {
            const result = await env.DB.prepare(
              "SELECT c.*,COALESCE(e.tickets_sold,0) AS tickets_sold FROM competitions c LEFT JOIN (SELECT competition_id,COUNT(*) AS tickets_sold FROM competition_entries WHERE entry_status='eligible' GROUP BY competition_id) e ON e.competition_id=c.id ORDER BY c.id DESC"
            ).all();
            return json(result.results || []);
          }

          if (method === "POST") {
            const data = cleanCompetition(await body(request));
            if (!data) return json({ error: "Please check the competition details." }, 400);
            let publicationReport = null;
            if (data.status === "live") {
              const financeBlock=competitionFinancialPublicationBlock(data);
              if(financeBlock)return json({error:financeBlock},409);
              publicationReport = await publicCompetitionComplianceReport(env,data);
              if (publicationReport?.blockers?.length) return json({error:"This competition cannot be published while its compliance record is incomplete.",blockers:publicationReport.blockers},409);
            }

            const fields = FIELDS.filter(f => f in data && f !== "tickets_sold");
            const result = await env.DB.prepare(
              "INSERT INTO competitions (" + fields.join(",") + ") VALUES (" +
              fields.map(() => "?").join(",") + ")"
            ).bind(...fields.map(f => data[f])).run();

            if (publicationReport) {
              await env.DB.prepare("UPDATE competitions SET legal_pack_snapshot=?,legal_pack_version=?,legal_pack_published_at=? WHERE id=?")
                .bind(JSON.stringify({sections:publicationReport.sections,public_disclaimer:publicationReport.public_disclaimer}),publicationReport.template_version,new Date().toISOString(),Number(result.meta?.last_row_id)).run();
            }
            await logActivity(env,"Competition created","Competition #"+result.meta?.last_row_id+" · "+data.title);
            let followOnDraftId = null;
            if (data.status === "live") {
              try {
                const published = await env.DB.prepare("SELECT * FROM competitions WHERE id=?").bind(Number(result.meta?.last_row_id)).first();
                followOnDraftId = await createFollowOnCompetitionDraft(env, published);
              } catch (error) {
                await logActivity(env,"Competition generator needs attention","Could not prepare the next draft after competition #" + result.meta?.last_row_id + ": " + String(error?.message || error).slice(0,250));
              }
            }
            return json({ ok: true, id: result.meta?.last_row_id, follow_on_draft_id: followOnDraftId }, 201);
          }

          return json({ error: "Method not allowed." }, 405, { Allow: "GET, POST" });
        }

        const compMatch = path.match(/^\/api\/admin\/competitions\/(\d+)$/);
        if (compMatch) {
          const id = Number(compMatch[1]);

          if (method === "PUT" || method === "PATCH") {
            const data = cleanCompetition(await body(request));
            if (!data) return json({ error: "Please check the competition details." }, 400);

            const fields = FIELDS.filter(f => f in data);
            if (!fields.length) return json({ error: "No changes to save." }, 400);

            const previous = await env.DB.prepare("SELECT * FROM competitions WHERE id=?").bind(id).first();
            if (!previous) return json({ error: "Competition not found." }, 404);
            const currentMode = await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
            if (currentMode?.setting_value === "live" && previous.status === "live") {
              const materialChanged = FIELDS.some(field => field !== "status" && field !== "tickets_sold" && field in data && String(data[field] ?? "") !== String(previous[field] ?? ""));
              if (data.status !== "closed" || materialChanged) return json({error:"Published competition terms are locked. You may close the competition without changing its terms, or duplicate it to prepare a new draft."},409);
            }
            let publicationReport = null;
            if (data.status === "live") {
              const candidate = {...previous,...data};
              const financeBlock=competitionFinancialPublicationBlock(candidate);
              if(financeBlock)return json({error:financeBlock},409);
              publicationReport = await publicCompetitionComplianceReport(env,candidate);
              if (publicationReport?.blockers?.length) return json({error:"This competition cannot be published while its compliance record is incomplete.",blockers:publicationReport.blockers},409);
            }
            const result = await env.DB.prepare(
              "UPDATE competitions SET " + fields.map(f => f + " = ?").join(", ") +
              " WHERE id = ?"
            ).bind(...fields.map(f => data[f]), id).run();

            if (!result.meta?.changes) return json({ error: "Competition not found." }, 404);
            if (publicationReport) {
              await env.DB.prepare("UPDATE competitions SET legal_pack_snapshot=?,legal_pack_version=?,legal_pack_published_at=? WHERE id=?")
                .bind(JSON.stringify({sections:publicationReport.sections,public_disclaimer:publicationReport.public_disclaimer}),publicationReport.template_version,new Date().toISOString(),id).run();
            }
            await logActivity(env,"Competition updated","Competition #"+id+" · "+(data.title||"details changed"));
            let followOnDraftId = null;
            if (data.status === "live" && previous.status !== "live") {
              try {
                const published = await env.DB.prepare("SELECT * FROM competitions WHERE id=?").bind(id).first();
                followOnDraftId = await createFollowOnCompetitionDraft(env, published);
              } catch (error) {
                await logActivity(env,"Competition generator needs attention","Could not prepare the next draft after competition #" + id + ": " + String(error?.message || error).slice(0,250));
              }
            }
            return json({ ok: true, id, follow_on_draft_id: followOnDraftId });
          }

          if (method === "DELETE") {
            const mode = await env.DB.prepare("SELECT setting_value FROM owner_settings WHERE setting_key='site_mode'").first();
            const existing = await env.DB.prepare("SELECT status,EXISTS(SELECT 1 FROM competition_draws d WHERE d.competition_id=competitions.id) AS draw_complete,EXISTS(SELECT 1 FROM competition_draw_locks l WHERE l.competition_id=competitions.id) AS draw_locked FROM competitions WHERE id=?").bind(id).first();
            if (existing?.draw_complete || existing?.draw_locked) return json({error:"A competition with a recorded or locked draw cannot be deleted."},409);
            if (mode?.setting_value === "live" && existing?.status === "live") return json({error:"A published competition cannot be deleted while the public site is live. Place the site in maintenance mode and follow the approved incident process."},409);
            const result = await env.DB.prepare(
              "DELETE FROM competitions WHERE id = ?"
            ).bind(id).run();
            if (!result.meta?.changes) return json({ error: "Competition not found." }, 404);
            await logActivity(env,"Competition deleted","Competition #"+id);
            return json({ ok: true, id });
          }

          return json({ error: "Method not allowed." }, 405, { Allow: "PUT, PATCH, DELETE" });
        }

        if (adminTransactionList) {
          if (method === "GET") {
            const result = await env.DB.prepare(
              "SELECT * FROM finance_transactions ORDER BY transaction_date DESC, id DESC"
            ).all();
            return json(result.results || []);
          }

          if (method === "POST") {
            const data = await body(request);
            if (!data || !["income", "expense"].includes(data.type) ||
                typeof data.category !== "string" || !data.category.trim() ||
                typeof data.description !== "string" || !data.description.trim() ||
                !Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0 ||
                typeof data.transaction_date !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(data.transaction_date)) {
              return json({ error: "Check the transaction details." }, 400);
            }

            const result = await env.DB.prepare(
              `INSERT INTO finance_transactions
              (type,category,description,amount,transaction_date,competition_id)
              VALUES (?,?,?,?,?,?)`
            ).bind(data.type, data.category.trim().slice(0,100),
              data.description.trim().slice(0,300), Number(data.amount),
              data.transaction_date,
              Number.isInteger(Number(data.competition_id)) && Number(data.competition_id) > 0
                ? Number(data.competition_id) : null
            ).run();

            await logActivity(env,"Finance transaction added",data.type+" · "+data.category+" · £"+Number(data.amount).toFixed(2));
            return json({ ok: true, id: result.meta?.last_row_id }, 201);
          }

          return json({ error: "Method not allowed." }, 405, { Allow: "GET, POST" });
        }

        const txMatch = path.match(/^\/api\/admin\/transactions\/(\d+)$/);
        if (txMatch && method === "DELETE") {
          const result = await env.DB.prepare(
            "DELETE FROM finance_transactions WHERE id = ?"
          ).bind(Number(txMatch[1])).run();
          if (!result.meta?.changes) return json({ error: "Transaction not found." }, 404);
          await logActivity(env,"Finance transaction deleted","Transaction #"+Number(txMatch[1]));
          return json({ ok: true });
        }

        if (adminApplications && method === "GET") {
          const result = await env.DB.prepare(
            "SELECT * FROM fund_applications ORDER BY id DESC"
          ).all();
          return json(result.results || []);
        }

        const appMatch = path.match(/^\/api\/admin\/fund-applications\/(\d+)$/);
        if (appMatch && method === "PATCH") {
          const data = await body(request);
          const allowed = ["new", "under_review", "awaiting_information",
            "approved", "declined", "paid"];

          if (!data || !allowed.includes(data.status) ||
              !Number.isFinite(Number(data.award_amount)) ||
              Number(data.award_amount) < 0 ||
              typeof data.admin_notes !== "string") {
            return json({ error: "Check the application update." }, 400);
          }

          const result = await env.DB.prepare(
            `UPDATE fund_applications SET status=?, award_amount=?, admin_notes=?,
             updated_at=CURRENT_TIMESTAMP WHERE id=?`
          ).bind(data.status, Number(data.award_amount),
            data.admin_notes.slice(0,5000), Number(appMatch[1])).run();

          if (!result.meta?.changes) return json({ error: "Application not found." }, 404);
          await logActivity(env,"Paw Fund application updated","Application #"+Number(appMatch[1])+" · "+data.status);
          return json({ ok: true });
        }

        return json({ error: "Method not allowed." }, 405);
      }

      // Public pages and other static files remain served from ASSETS.
      if (env.ASSETS) {
        const assetResponse=await env.ASSETS.fetch(request);
        const contentType=assetResponse.headers.get("content-type")||"";
        if(method==="GET" && contentType.includes("text/html") && !path.startsWith("/admin")) {
          const tracker=`<script>(function(){try{var u=new URL(location.href);var source=u.searchParams.get("utm_source")||u.searchParams.get("source");if(!source&&document.referrer){try{source=new URL(document.referrer).hostname}catch(e){source="referral"}}if(!source)source="direct";fetch("/api/metrics",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:location.pathname,source:source.slice(0,100)}),keepalive:true}).catch(function(){});}catch(e){}})();</script>`;
          return new HTMLRewriter().on("body",{element(el){el.append(tracker,{html:true});}}).transform(assetResponse);
        }
        return assetResponse;
      }
      return json({ error: "Website assets are unavailable." }, 500);

    } catch (error) {
      console.error("Paws & Prizes Worker error:", error?.name || "Error", error?.message || String(error), error?.stack || "");
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  },

  // Advance the isolated fictional business once per real hour. This keeps the
  // 30-day trial clock aligned with 30 real calendar days and does not touch live data.
  async scheduled(controller, env, ctx) {
    if (!env.DB) {
      console.error("Paws & Prizes demo scheduler skipped: D1 binding is unavailable.");
      return;
    }
    await demoScheduledTick(env.DB);
    // Keep short-lived hashed customer-auth throttle buckets from accumulating indefinitely.
    try { await env.DB.prepare("DELETE FROM customer_auth_rate_limits WHERE window_start < ?").bind(Math.floor(Date.now()/1000)-86400).run(); } catch {}
  }
};
