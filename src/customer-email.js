const RESEND_ENDPOINT = "https://api.resend.com/emails";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function buildCustomerActionEmail({ kind, displayName, actionUrl }) {
  if (!["verify_email", "password_reset"].includes(kind)) {
    throw new Error("Unsupported customer email type.");
  }
  const safeName = escapeHtml(displayName || "there");
  const safeUrl = escapeHtml(actionUrl);
  const verification = kind === "verify_email";
  const subject = verification
    ? "Verify your Paws & Prizes email address"
    : "Reset your Paws & Prizes password";
  const heading = verification ? "Confirm your email address" : "Reset your password";
  const action = verification ? "Verify email address" : "Choose a new password";
  const explanation = verification
    ? "Please confirm this email address to activate your Paws & Prizes customer account."
    : "We received a request to reset your password. If you made this request, use the secure link below.";
  const expiry = verification ? "This link expires in 24 hours." : "This link expires in 1 hour.";
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#fffdf6;color:#252525;font-family:Arial,sans-serif"><main style="max-width:560px;margin:auto;padding:28px;background:#fff;border:1px solid #ead99f;border-radius:16px"><h1 style="font-size:24px">🐾 Paws &amp; Prizes</h1><h2>${heading}</h2><p>Hello ${safeName},</p><p>${explanation}</p><p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;padding:14px 20px;background:#f2cf58;color:#252525;text-decoration:none;font-weight:bold;border-radius:8px">${action}</a></p><p>${expiry}</p><p>If you did not request this, you can ignore this email. We will never ask you to share your password.</p></main></body></html>`;
  const text = `Paws & Prizes\n\nHello ${displayName || "there"},\n\n${explanation}\n\n${action}: ${actionUrl}\n\n${expiry}\n\nIf you did not request this, you can ignore this email.`;
  return { subject, html, text };
}

export async function sendCustomerEmail(env, { to, subject, html, text, idempotencyKey }) {
  if (!env?.RESEND_API_KEY || !env?.CUSTOMER_EMAIL_FROM) {
    return { ok: false, configured: false, error: "Customer email is not configured." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to || "")) ||
      !String(subject || "").trim() || !String(html || "").trim() ||
      !/^[A-Za-z0-9._:-]{8,200}$/.test(String(idempotencyKey || ""))) {
    return { ok: false, configured: true, error: "Customer email request is invalid." };
  }
  let response;
  try {
    response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey
      },
      body: JSON.stringify({
        from: env.CUSTOMER_EMAIL_FROM,
        to: [String(to).toLowerCase()],
        subject: String(subject).slice(0,200),
        html: String(html).slice(0,200000),
        text: String(text || "").slice(0,50000)
      })
    });
  } catch {
    return { ok: false, configured: true, error: "The email service could not be reached." };
  }
  if (!response.ok) {
    // Do not expose provider responses or credentials to customers.
    return { ok: false, configured: true, error: "The email service rejected the message.", status: response.status };
  }
  let result = {};
  try { result = await response.json(); } catch {}
  return { ok: true, configured: true, id: String(result?.id || "") };
}
