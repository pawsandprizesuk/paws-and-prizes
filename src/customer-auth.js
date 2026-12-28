import { buildCustomerActionEmail, sendCustomerEmail } from "./customer-email.js";

const CUSTOMER_COOKIE = "pp_customer_session";
const CUSTOMER_SESSION_SECONDS = 60 * 60 * 24 * 7;
const PASSWORD_ITERATIONS = 310000;

function response(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra }
  });
}

function encode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function digest(value) {
  return encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

async function passwordHash(password, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: PASSWORD_ITERATIONS, hash: "SHA-256" },
    material, 256
  );
  return encode(new Uint8Array(bits));
}

function randomToken() {
  return encode(crypto.getRandomValues(new Uint8Array(32)));
}

function customerCookie(token, age = CUSTOMER_SESSION_SECONDS) {
  return CUSTOMER_COOKIE + "=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + age;
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}

function emailConfiguration(env) {
  if (!env.RESEND_API_KEY || !env.CUSTOMER_EMAIL_FROM || !env.PUBLIC_SITE_URL) return null;
  try {
    const url = new URL(env.PUBLIC_SITE_URL);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; }
  catch { return false; }
}

async function rateLimit(env, request, path, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(now / windowSeconds) * windowSeconds;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SESSION_SECRET || ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bucket = encode(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(path + ":" + ip))));
  await env.DB.prepare(`
    INSERT INTO customer_auth_rate_limits(bucket_hash,window_start,request_count)
    VALUES(?,?,1)
    ON CONFLICT(bucket_hash) DO UPDATE SET
      request_count=CASE WHEN customer_auth_rate_limits.window_start<? THEN 1 ELSE customer_auth_rate_limits.request_count+1 END,
      window_start=CASE WHEN customer_auth_rate_limits.window_start<? THEN excluded.window_start ELSE customer_auth_rate_limits.window_start END
  `).bind(bucket, windowStart, windowStart, windowStart).run();
  const row = await env.DB.prepare("SELECT request_count FROM customer_auth_rate_limits WHERE bucket_hash=?").bind(bucket).first();
  return Number(row?.request_count || 0) <= limit;
}

async function customerFromSession(request, env) {
  const header = request.headers.get("Cookie") || "";
  const item = header.split(";").map(part => part.trim()).find(part => part.startsWith(CUSTOMER_COOKIE + "="));
  if (!item) return null;
  const token = item.slice(CUSTOMER_COOKIE.length + 1);
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) return null;
  const row = await env.DB.prepare(`
    SELECT c.id,c.email_normalized,c.display_name,c.status,s.expires_at
    FROM customer_sessions s JOIN customers c ON c.id=s.customer_id
    WHERE s.token_hash=? AND s.revoked_at IS NULL
  `).bind(await digest(token)).first();
  if (!row || row.status !== "active" || Number(row.expires_at) <= Math.floor(Date.now() / 1000)) return null;
  return row;
}

async function sendAction(env, { customer, token, kind, origin }) {
  const message = buildCustomerActionEmail({
    kind,
    displayName: customer.display_name,
    actionUrl: origin + (kind === "verify_email" ? "/customer-portal.html?mode=verify&token=" : "/customer-portal.html?mode=reset&token=") + encodeURIComponent(token)
  });
  return sendCustomerEmail(env, {
    to: customer.email_normalized,
    ...message,
    idempotencyKey: "customer-" + kind + "-" + customer.id + "-" + (await digest(token)).replace(/[-_]/g, "")
  });
}

export async function handleCustomerAuth(request, env, path, method, ensureTables) {
  const routes = new Set([
    "/api/customer/config", "/api/customer/register", "/api/customer/verify-email", "/api/customer/verification/resend",
    "/api/customer/login", "/api/customer/logout", "/api/customer/me",
    "/api/customer/password/forgot", "/api/customer/password/reset"
  ]);
  if (!routes.has(path)) return null;
  const allowedMethod = path === "/api/customer/config" || path === "/api/customer/me" ? "GET" : "POST";
  if (method !== allowedMethod) return response({ error: "Method not allowed." }, 405, { Allow: allowedMethod });
  if (method === "GET" && path === "/api/customer/config") {
    const enabled = env.CUSTOMER_REGISTRATION_ENABLED === "true" && env.CUSTOMER_POLICIES_APPROVED === "true" && Boolean(emailConfiguration(env)) && Boolean(env.CUSTOMER_TERMS_VERSION) && Boolean(env.CUSTOMER_PRIVACY_VERSION);
    return response({ registration_enabled: enabled, terms_version: String(env.CUSTOMER_TERMS_VERSION || ""), privacy_version: String(env.CUSTOMER_PRIVACY_VERSION || ""), terms_url: "/terms.html", privacy_url: "/privacy.html" });
  }
  if (method === "GET" && path === "/api/customer/me") {
    if (!env.DB) return response({ error: "Customer accounts are not configured." }, 503);
    await ensureTables(env);
    const customer = await customerFromSession(request, env);
    if (!customer) return response({ authenticated: false }, 401);
    return response({
      authenticated: true,
      customer: { name: customer.display_name, email: customer.email_normalized }
    });
  }

  if (!sameOrigin(request)) return response({ error: "This request could not be verified. Refresh the page and try again." }, 403);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
    return response({ error: "A JSON request is required." }, 415);
  }
  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 20000) return response({ error: "The request is too large." }, 413);
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).length > 20000) return response({ error: "The request is too large." }, 413);
  let data = null;
  try { data = JSON.parse(rawBody); } catch {}
  if (!data || typeof data !== "object" || Array.isArray(data)) return response({ error: "Check the details and try again." }, 400);

  if (!env.SESSION_SECRET) return response({ error: "Customer account security is not configured yet." }, 503);
  if (!env.DB) return response({ error: "Customer accounts are not configured." }, 503);
  await ensureTables(env);
  const limits = {
    "/api/customer/register": [5, 3600],
    "/api/customer/verification/resend": [3, 3600],
    "/api/customer/verify-email": [15, 3600],
    "/api/customer/login": [10, 900],
    "/api/customer/logout": [30, 3600],
    "/api/customer/password/forgot": [5, 3600],
    "/api/customer/password/reset": [10, 3600]
  };
  const [limit, windowSeconds] = limits[path];
  if (!await rateLimit(env, request, path, limit, windowSeconds)) {
    return response({ error: "Too many attempts. Please wait and try again later." }, 429, { "Retry-After": String(windowSeconds) });
  }

  if (path === "/api/customer/register") {
    if (env.CUSTOMER_REGISTRATION_ENABLED !== "true" || env.CUSTOMER_POLICIES_APPROVED !== "true") return response({ error: "Customer registration is not enabled yet." }, 503);
    const origin = emailConfiguration(env);
    if (!origin || !env.CUSTOMER_TERMS_VERSION || !env.CUSTOMER_PRIVACY_VERSION) {
      return response({ error: "Customer registration is not available yet. Email and approved customer policy settings must be configured first." }, 503);
    }
    const email = String(data.email || "").trim().toLowerCase();
    const name = String(data.name || "").trim();
    const password = String(data.password || "");
    if (!validEmail(email) || name.length < 2 || name.length > 100 || password.length < 12 || password.length > 128) {
      return response({ error: "Enter a valid name and email, and use a password of at least 12 characters." }, 400);
    }
    if (data.age_confirmed !== true || data.terms_accepted !== true || data.privacy_acknowledged !== true) {
      return response({ error: "Confirm that you are 18 or over and accept the customer terms and privacy notice." }, 400);
    }
    if (data.terms_version !== env.CUSTOMER_TERMS_VERSION || data.privacy_version !== env.CUSTOMER_PRIVACY_VERSION) {
      return response({ error: "The customer terms have changed. Refresh the page and review them before registering." }, 409);
    }
    const existing = await env.DB.prepare("SELECT id,status FROM customers WHERE email_normalized=?").bind(email).first();
    let customer = null;
    if (!existing) {
      const salt = randomToken();
      const hash = await passwordHash(password, salt);
      const insert = await env.DB.prepare(`
        INSERT INTO customers(email_normalized,display_name,password_hash,password_salt,status,age_confirmed_at,age_statement_version,terms_version,privacy_version)
        VALUES(?,?,?,?,'pending_email',CURRENT_TIMESTAMP,'18+ confirmation v1',?,?)
      `).bind(email, name, hash, salt, env.CUSTOMER_TERMS_VERSION, env.CUSTOMER_PRIVACY_VERSION).run();
      customer = { id: insert.meta.last_row_id, email_normalized: email, display_name: name };
    } else if (existing.status === "pending_email") {
      customer = await env.DB.prepare("SELECT id,email_normalized,display_name FROM customers WHERE id=?").bind(existing.id).first();
    }
    if (customer) {
      const token = randomToken();
      const expiry = Math.floor(Date.now() / 1000) + 86400;
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_email_tokens SET revoked_at=CURRENT_TIMESTAMP WHERE customer_id=? AND used_at IS NULL AND revoked_at IS NULL").bind(customer.id),
        env.DB.prepare("INSERT INTO customer_email_tokens(token_hash,customer_id,expires_at) VALUES(?,?,?)").bind(await digest(token), customer.id, expiry)
      ]);
      const sent = await sendAction(env, { customer, token, kind: "verify_email", origin });
      if (!sent.ok) return response({ error: "Your account is safely waiting for email verification, but we could not send the message yet. Please try again later or contact support." }, 503);
    }
    return response({ ok: true, message: "If registration can proceed, a verification email has been sent. Check your inbox and spam folder." }, 202);
  }

  if (path === "/api/customer/verification/resend") {
    const origin = emailConfiguration(env);
    if (!origin) return response({ error: "Customer email is not configured yet." }, 503);
    const email = String(data.email || "").trim().toLowerCase();
    if (!validEmail(email)) return response({ error: "Check the email address and try again." }, 400);
    const customer = await env.DB.prepare("SELECT id,email_normalized,display_name FROM customers WHERE email_normalized=? AND status='pending_email'").bind(email).first();
    if (customer) {
      const token = randomToken();
      const expiry = Math.floor(Date.now() / 1000) + 86400;
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_email_tokens SET revoked_at=CURRENT_TIMESTAMP WHERE customer_id=? AND used_at IS NULL AND revoked_at IS NULL").bind(customer.id),
        env.DB.prepare("INSERT INTO customer_email_tokens(token_hash,customer_id,expires_at) VALUES(?,?,?)").bind(await digest(token), customer.id, expiry)
      ]);
      const sent = await sendAction(env, { customer, token, kind: "verify_email", origin });
      if (!sent.ok) return response({ error: "We could not send the verification message. Please try again later." }, 503);
    }
    return response({ ok: true, message: "If an account is waiting for verification, a new email has been sent." }, 202);
  }

  if (path === "/api/customer/verify-email") {
    const token = String(data.token || "").trim();
    if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) return response({ error: "That verification link is invalid or has expired." }, 400);
    const tokenHash = await digest(token);
    const nonce = randomToken();
    const now = Math.floor(Date.now() / 1000);
    const result = await env.DB.batch([
      env.DB.prepare("UPDATE customer_email_tokens SET used_at=? WHERE token_hash=? AND used_at IS NULL AND revoked_at IS NULL AND expires_at>?").bind(nonce, tokenHash, now),
      env.DB.prepare(`
        UPDATE customers SET status='active',email_verified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP
        WHERE status='pending_email' AND id=(SELECT customer_id FROM customer_email_tokens WHERE token_hash=? AND used_at=?)
      `).bind(tokenHash, nonce)
    ]);
    if (Number(result?.[1]?.meta?.changes || 0) !== 1) return response({ error: "That verification link is invalid, expired or has already been used." }, 400);
    return response({ ok: true, message: "Your email address is verified. You can now sign in." });
  }

  if (path === "/api/customer/password/forgot") {
    const origin = emailConfiguration(env);
    if (!origin) return response({ error: "Customer email is not configured yet." }, 503);
    const email = String(data.email || "").trim().toLowerCase();
    if (!validEmail(email)) return response({ error: "If an active account matches those details, a reset email will be sent." }, 202);
    const customer = await env.DB.prepare("SELECT id,email_normalized,display_name FROM customers WHERE email_normalized=? AND status='active'").bind(email).first();
    if (customer) {
      const token = randomToken();
      const expiry = Math.floor(Date.now() / 1000) + 3600;
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_password_reset_tokens SET revoked_at=CURRENT_TIMESTAMP WHERE customer_id=? AND used_at IS NULL AND revoked_at IS NULL").bind(customer.id),
        env.DB.prepare("INSERT INTO customer_password_reset_tokens(token_hash,customer_id,expires_at) VALUES(?,?,?)").bind(await digest(token), customer.id, expiry)
      ]);
      const sent = await sendAction(env, { customer, token, kind: "password_reset", origin });
      if (!sent.ok) return response({ error: "We could not send the reset message. Please try again later." }, 503);
    }
    return response({ ok: true, message: "If an active account matches those details, a password reset email will be sent." }, 202);
  }

  if (path === "/api/customer/password/reset") {
    const origin = emailConfiguration(env);
    if (!origin) return response({ error: "Customer email is not configured yet." }, 503);
    const token = String(data.token || "").trim();
    const password = String(data.password || "");
    if (!/^[A-Za-z0-9_-]{40,100}$/.test(token) || password.length < 12 || password.length > 128) {
      return response({ error: "Use a valid reset link and a password of at least 12 characters." }, 400);
    }
    const salt = randomToken();
    const hash = await passwordHash(password, salt);
    const tokenHash = await digest(token);
    const nonce = randomToken();
    const now = Math.floor(Date.now() / 1000);
    const result = await env.DB.batch([
      env.DB.prepare("UPDATE customer_password_reset_tokens SET used_at=? WHERE token_hash=? AND used_at IS NULL AND revoked_at IS NULL AND expires_at>?").bind(nonce, tokenHash, now),
      env.DB.prepare(`
        UPDATE customers SET password_hash=?,password_salt=?,updated_at=CURRENT_TIMESTAMP
        WHERE status='active' AND id=(SELECT customer_id FROM customer_password_reset_tokens WHERE token_hash=? AND used_at=?)
      `).bind(hash, salt, tokenHash, nonce),
      env.DB.prepare(`
        UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP,revoke_reason='password_reset'
        WHERE customer_id=(SELECT customer_id FROM customer_password_reset_tokens WHERE token_hash=? AND used_at=?) AND revoked_at IS NULL
      `).bind(tokenHash, nonce)
    ]);
    if (Number(result?.[1]?.meta?.changes || 0) !== 1) {
      return response({ error: "That reset link is invalid, expired or has already been used." }, 400);
    }
    return response({ ok: true, message: "Your password has been changed. Please sign in again." }, 200, { "Set-Cookie": customerCookie("", 0) });
  }

  if (path === "/api/customer/login") {
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!validEmail(email) || !password || password.length > 128) return response({ error: "Email or password not recognised." }, 401);
    const customer = await env.DB.prepare("SELECT id,email_normalized,display_name,password_hash,password_salt,status FROM customers WHERE email_normalized=?").bind(email).first();
    const candidateSalt = customer?.password_salt || randomToken();
    const candidateHash = await passwordHash(password, candidateSalt);
    if (!customer || customer.status !== "active" || candidateHash !== customer.password_hash) {
      return response({ error: "Email or password not recognised. If you have just registered, verify your email first." }, 401);
    }
    const token = randomToken();
    const expiry = Math.floor(Date.now() / 1000) + CUSTOMER_SESSION_SECONDS;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO customer_sessions(token_hash,customer_id,expires_at) VALUES(?,?,?)").bind(await digest(token), customer.id, expiry),
      env.DB.prepare("UPDATE customers SET last_login_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(customer.id)
    ]);
    return response({ ok: true, customer: { name: customer.display_name, email: customer.email_normalized } }, 200, { "Set-Cookie": customerCookie(token) });
  }

  if (path === "/api/customer/logout") {
    const header = request.headers.get("Cookie") || "";
    const item = header.split(";").map(part => part.trim()).find(part => part.startsWith(CUSTOMER_COOKIE + "="));
    if (item) {
      const token = item.slice(CUSTOMER_COOKIE.length + 1);
      if (/^[A-Za-z0-9_-]{40,100}$/.test(token)) {
        await env.DB.prepare("UPDATE customer_sessions SET revoked_at=CURRENT_TIMESTAMP,revoke_reason='logout' WHERE token_hash=? AND revoked_at IS NULL")
          .bind(await digest(token)).run();
      }
    }
    return response({ ok: true }, 200, { "Set-Cookie": customerCookie("", 0) });
  }

  return response({ error: "Method not allowed." }, 405);
}
