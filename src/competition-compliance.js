const text = value => String(value ?? "").trim();

function validDate(value) {
  if (!value) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime());
}

function displayUKDate(value) {
  if (!validDate(value)) return "[DATE AND TIME REQUIRED]";
  return new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",dateStyle:"long",timeStyle:"short"}).format(new Date(value)) + " UK time";
}

export function buildCompetitionCompliancePack(competition = {}, operator = {}, approvals = {}) {
  const c = competition && typeof competition === "object" ? competition : {};
  const o = operator && typeof operator === "object" ? operator : {};
  const a = approvals && typeof approvals === "object" ? approvals : {};
  const blockers = [];
  const warnings = [];
  const add = (code, label, detail) => blockers.push({ code, label, detail });
  const money = value => "£" + (Number(value || 0)).toFixed(2);
  const age = Number(c.minimum_age || 0);

  if (!text(c.title)) add("title", "Competition title", "Add the customer-facing competition title.");
  if (!text(c.description)) add("description", "Competition description", "Explain clearly what the customer is entering.");
  if (!text(c.prize) || Number(c.prize_value) <= 0) add("prize", "Cash prize details", "Add the full cash prize breakdown and total committed value.");
  if (!Number.isSafeInteger(Number(c.ticket_quantity)) || Number(c.ticket_quantity) < 1) add("ticket_quantity", "Entry capacity", "Set a positive whole-number entry capacity.");
  if (!Number.isFinite(Number(c.ticket_price)) || Number(c.ticket_price) < 0) add("ticket_price", "Entry price", "Set a valid entry price.");
  if (!Number.isSafeInteger(Number(c.entry_limit_per_person)) || Number(c.entry_limit_per_person) < 1) add("entry_limit", "Per-person entry limit", "Set a clear positive whole-number limit per person.");
  if (!validDate(c.start_date)) add("start_date", "Opening date and time", "Set the date and time entries open.");
  if (!validDate(c.closing_date)) add("closing_date", "Closing date and time", "Set the date and time entries close.");
  if (validDate(c.start_date) && validDate(c.closing_date) && new Date(c.closing_date) <= new Date(c.start_date)) {
    add("date_order", "Competition dates", "The closing date and time must be after the opening date and time.");
  }
  if (validDate(c.closing_date) && validDate(c.draw_date) && new Date(c.draw_date) < new Date(c.closing_date)) {
    add("draw_order", "Draw date and time", "The draw must not be scheduled before entries close.");
  }
  if (Number(c.entry_limit_per_person) > Number(c.ticket_quantity)) {
    add("entry_limit_capacity", "Per-person entry limit", "The per-person limit cannot exceed the total competition capacity.");
  }
  if (!validDate(c.draw_date)) add("draw_date", "Draw date and time", "Set and publish the planned draw date and time.");
  if (!Number.isInteger(age) || age < 18) add("minimum_age", "Minimum age", "Set the minimum age to 18 or higher.");
  if (!text(c.eligible_territories)) add("eligible_territories", "Eligible territories", "Specify exactly where entrants may live.");
  if (!text(c.free_entry_method) || !text(c.free_entry_instructions)) {
    add("free_entry", "Free-entry route", "Configure the actual free-entry method and clear instructions. Do not publish a placeholder.");
  }
  if (!text(c.draw_method)) add("draw_method", "Draw method", "Specify the actual approved, fair and auditable draw process.");
  if (!text(o.winner_terms)) add("winner_terms", "Winner notification and prize payment", "Set the winner contact, verification and prize-payment timetable.");
  if (!text(o.refund_policy)) add("refund_policy", "Refund policy", "Add the reviewed refund and payment-dispute policy.");
  if (!text(o.cancellation_policy)) add("cancellation_policy", "Cancellation and technical-failure policy", "Add the reviewed cancellation and technical-failure procedure.");
  if (!text(o.complaints_process)) add("complaints_process", "Complaints process", "Add the customer complaints route and expected response process.");
  if (!text(o.privacy_policy_url)) add("privacy_policy", "Privacy notice", "Publish and link the approved privacy notice.");
  if (a.free_route_equal_chance !== true) add("equal_chance", "Equal chance and treatment", "Record review that valid free and paid entries receive the same chance and enter the same draw pool.");
  if (!text(c.rules)) add("rules", "Competition-specific terms", "Add any competition-specific terms and special conditions.");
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

  const sections = [
    { title: "1. Promoter and contact details", body: [text(o.legal_name), text(o.contact_address), text(o.contact_email)].filter(Boolean).join("\n") || "[OPERATOR DETAILS REQUIRED]" },
    { title: "2. Competition and advertised prize", body: [text(c.title), text(c.description), text(c.prize), Number(c.prize_value) > 0 ? "Total cash prize value: " + money(c.prize_value) : "[PRIZE VALUE REQUIRED]"].filter(Boolean).join("\n\n") },
    { title: "3. Who can enter", body: "Minimum age: " + (age >= 18 ? age + "+" : "[MINIMUM AGE REQUIRED]") + "\nEligible territories: " + (text(c.eligible_territories) || "[ELIGIBLE TERRITORIES REQUIRED]") + "\nAdditional eligibility and exclusion conditions: [REVIEWED TERMS REQUIRED]" },
    { title: "4. Entry capacity, paid entry and entry limits", body: "Maximum total entry capacity across the competition: " + (Number(c.ticket_quantity) || "[CAPACITY REQUIRED]") + "\nPrice per paid entry: " + money(c.ticket_price) + "\nMaximum entries per person across applicable entry routes: " + (Number.isSafeInteger(Number(c.entry_limit_per_person)) && Number(c.entry_limit_per_person) > 0 ? Number(c.entry_limit_per_person) : "[PER-PERSON LIMIT REQUIRED]") + "\nThe operator must ensure the configured limit is applied consistently to all valid entries." },
    { title: "5. Free entry route", body: [text(c.free_entry_method) || "[APPROVED FREE-ENTRY METHOD REQUIRED]", text(c.free_entry_instructions) || "[FULL FREE-ENTRY INSTRUCTIONS, ADDRESS AND DEADLINE REQUIRED]", "Valid free entries must receive the same chance of winning and be included in the same eligible draw pool as paid entries. The actual route and its prominence require legal review."].join("\n\n") },
    { title: "6. Opening, closing and draw", body: "All displayed times use UK local time (Europe/London).\nOpens: " + (displayUKDate(c.start_date)) + "\nCloses: " + (displayUKDate(c.closing_date)) + "\nPlanned draw: " + (displayUKDate(c.draw_date)) + "\nDraw process: " + (text(c.draw_method) || "[APPROVED AUDITABLE DRAW METHOD REQUIRED]") },
    { title: "7. Winner notification and prize payment", body: text(o.winner_terms) || "[WINNER CONTACT, VERIFICATION, RESPONSE DEADLINE AND PAYMENT TIMETABLE REQUIRED]" },
    { title: "8. Refunds, cancellation and technical problems", body: "Refund policy: " + (text(o.refund_policy) || "[REVIEWED REFUND POLICY REQUIRED]") + "\nCancellation / technical failure: " + (text(o.cancellation_policy) || "[REVIEWED CANCELLATION POLICY REQUIRED]") + "\nThe advertised prize must not be reduced or the draw delayed solely because sales are lower than expected." },
    { title: "9. Complaints and customer support", body: text(o.complaints_process) || "[COMPLAINTS CONTACT AND HANDLING PROCESS REQUIRED]" },
    { title: "10. Privacy", body: text(o.privacy_policy_url) || "[APPROVED PRIVACY NOTICE URL REQUIRED]" },
    { title: "11. Competition-specific terms", body: text(c.rules) || "[COMPETITION-SPECIFIC TERMS REQUIRED]" }
  ];

  if (text(c.status).toLowerCase() === "live" && blockers.length) {
    warnings.push("Publication is blocked. A completed technical checklist is not legal approval.");
  }
  const documentText = sections.map(section => section.title + "\n" + section.body).join("\n\n");
  return {
    status: blockers.length ? "incomplete" : "awaiting_owner_approval",
    can_publish: false,
    legal_approval_is_external: true,
    blockers,
    warnings,
    sections,
    document_text: documentText,
    public_disclaimer: "These are the published competition terms and important entry information for this competition. Please read them before entering and contact the operator using the details above if you have a question.",
    disclaimer: "DRAFT PREPARATION ONLY — This is not legal advice or a certificate of compliance. Placeholders must be completed. Do not publish until a qualified reviewer has approved the actual terms and business model, and all external approvals are evidenced."
  };
}

export function validateCompetitionPublication(competition, operator, approvals) {
  const pack = buildCompetitionCompliancePack(competition, operator, approvals);
  return { ok: pack.blockers.length === 0, blockers: pack.blockers, pack };
}
