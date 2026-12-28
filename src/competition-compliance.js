const text = value => String(value ?? "").trim();

function validDate(value) {
  if (!value) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime());
}

export function buildCompetitionCompliancePack(competition = {}, operator = {}, approvals = {}) {
  const c = competition && typeof competition === "object" ? competition : {};
  const o = operator && typeof operator === "object" ? operator : {};
  const a = approvals && typeof approvals === "object" ? approvals : {};
  const blockers = [];
  const warnings = [];
  const add = (code, label, detail) => blockers.push({ code, label, detail });

  if (!text(c.title)) add("title", "Competition title", "Add the customer-facing competition title.");
  if (!text(c.description)) add("description", "Competition description", "Explain clearly what the customer is entering.");
  if (!text(c.prize) || Number(c.prize_value) <= 0) add("prize", "Cash prize details", "Add the full cash prize breakdown and total committed value.");
  if (!Number.isSafeInteger(Number(c.ticket_quantity)) || Number(c.ticket_quantity) < 1) add("ticket_quantity", "Entry capacity", "Set a positive whole-number entry capacity.");
  if (!Number.isFinite(Number(c.ticket_price)) || Number(c.ticket_price) < 0) add("ticket_price", "Entry price", "Set a valid entry price.");
  if (!validDate(c.start_date)) add("start_date", "Opening date and time", "Set the date and time entries open.");
  if (!validDate(c.closing_date)) add("closing_date", "Closing date and time", "Set the date and time entries close.");
  if (validDate(c.start_date) && validDate(c.closing_date) && new Date(c.closing_date) <= new Date(c.start_date)) {
    add("date_order", "Competition dates", "The closing date and time must be after the opening date and time.");
  }
  if (!text(c.draw_date)) add("draw_date", "Draw date and time", "Set and publish the planned draw date and time.");
  if (Number(c.minimum_age || 0) < 18) add("minimum_age", "Minimum age", "Set the minimum age to 18 or higher.");
  if (!text(c.eligible_territories)) add("eligible_territories", "Eligible territories", "Specify exactly where entrants may live.");
  if (!text(c.free_entry_method) || !text(c.free_entry_instructions)) {
    add("free_entry", "Free-entry route", "Configure the actual free-entry method and clear instructions. Do not publish a placeholder.");
  }
  if (a.free_route_equal_chance !== true) add("equal_chance", "Equal chance and treatment", "Record review that valid free and paid entries receive the same chance and enter the same draw pool.");
  if (!text(c.rules)) add("rules", "Competition terms", "Prepare competition-specific terms covering entry, closing, draw, winner and prize arrangements.");
  if (!text(o.legal_name) || !text(o.contact_email) || !text(o.contact_address)) {
    add("operator_identity", "Operator identity and contact", "Configure the legal operator name, customer contact email and appropriate contact address.");
  }
  if (a.legal_review_approved !== true || !text(a.legal_template_version) || !text(a.legal_review_reference)) {
    add("legal_review", "Independent legal review", "Record the approved legal template version and evidence of qualified legal review.");
  }
  if (a.payment_provider_approved !== true || !text(a.payment_provider_name) || !text(a.payment_provider_reference)) {
    add("payment_approval", "Payment-provider approval", "Record written approval for this exact prize-draw business model and payment flow.");
  }
  if (a.privacy_notice_ready !== true || a.complaints_process_ready !== true || a.player_protection_ready !== true) {
    add("customer_protection", "Customer protection setup", "Confirm privacy information, complaints handling and applicable player-protection controls are ready.");
  }
  if (a.prize_funding_confirmed !== true) {
    add("prize_funding", "Prize funding", "Confirm the full advertised prize is funded and ring-fenced before publication.");
  }
  if (text(c.status).toLowerCase() === "live" && blockers.length) {
    warnings.push("Publication is blocked. A completed technical checklist is not legal approval.");
  }

  const money = value => "£" + (Number(value || 0)).toFixed(2);
  const sections = [
    { title: "Competition", body: [text(c.title), text(c.description)].filter(Boolean).join("\n\n") },
    { title: "Prize", body: text(c.prize) + (Number(c.prize_value) > 0 ? "\nTotal advertised cash prize: " + money(c.prize_value) : "") },
    { title: "Entry details", body: [
      Number.isFinite(Number(c.ticket_quantity)) ? "Maximum entries: " + Number(c.ticket_quantity) : "",
      "Entry price: " + money(c.ticket_price),
      text(c.start_date) ? "Opens: " + text(c.start_date) : "",
      text(c.closing_date) ? "Closes: " + text(c.closing_date) : "",
      text(c.draw_date) ? "Planned draw: " + text(c.draw_date) : "",
      text(c.eligible_territories) ? "Eligible territories: " + text(c.eligible_territories) : "",
      Number(c.minimum_age) >= 18 ? "Minimum age: " + Number(c.minimum_age) + "+" : ""
    ].filter(Boolean).join("\n") },
    { title: "Free entry", body: [text(c.free_entry_method), text(c.free_entry_instructions)].filter(Boolean).join("\n\n") },
    { title: "Competition-specific terms supplied by owner", body: text(c.rules) },
    { title: "Operator", body: [text(o.legal_name), text(o.contact_address), text(o.contact_email)].filter(Boolean).join("\n") }
  ];

  return {
    status: blockers.length ? "incomplete" : "awaiting_owner_approval",
    can_publish: false,
    legal_approval_is_external: true,
    blockers,
    warnings,
    sections,
    disclaimer: "This is a preparation and completeness check, not legal advice or a certificate of compliance. Do not publish until a qualified reviewer has approved the actual terms and the business model, and all external approvals are evidenced."
  };
}

export function validateCompetitionPublication(competition, operator, approvals) {
  const pack = buildCompetitionCompliancePack(competition, operator, approvals);
  return { ok: pack.blockers.length === 0, blockers: pack.blockers, pack };
}
