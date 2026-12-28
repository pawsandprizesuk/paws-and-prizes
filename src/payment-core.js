const EVENT_STATUS = Object.freeze({
  payment_pending: "pending",
  payment_succeeded: "succeeded",
  payment_failed: "failed",
  payment_cancelled: "cancelled",
  refund_succeeded: "refunded",
  dispute_opened: "disputed",
  dispute_won: "succeeded",
  dispute_lost: "refunded"
});

const ALLOWED_TRANSITIONS = Object.freeze({
  created: new Set(["pending","succeeded","failed","cancelled"]),
  pending: new Set(["succeeded","failed","cancelled"]),
  succeeded: new Set(["refunded","disputed"]),
  disputed: new Set(["succeeded","refunded"]),
  failed: new Set(),
  cancelled: new Set(),
  refunded: new Set()
});

export function normalizeVerifiedPaymentEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event) || event.verified !== true) {
    return { ok:false, error:"Payment event has not been verified by the provider-specific signature adapter." };
  }
  const provider = String(event.provider || "").trim().toLowerCase();
  const eventId = String(event.event_id || "").trim();
  const eventType = String(event.event_type || "").trim();
  const orderReference = String(event.order_reference || "").trim();
  const paymentReference = String(event.payment_reference || "").trim();
  const amountPence = Number(event.amount_pence);
  const currency = String(event.currency || "").trim().toUpperCase();
  const nextStatus = EVENT_STATUS[eventType];
  if (!provider || provider.length > 80 || !eventId || eventId.length > 200 || !nextStatus ||
      !orderReference || orderReference.length > 120 || !paymentReference || paymentReference.length > 200 ||
      !Number.isSafeInteger(amountPence) || amountPence < 1 || currency !== "GBP") {
    return { ok:false, error:"Verified payment event is missing valid provider, event, order, payment, amount or currency details." };
  }
  return {
    ok:true,
    value:{
      provider,event_id:eventId,event_type:eventType,order_reference:orderReference,
      payment_reference:paymentReference,amount_pence:amountPence,currency,
      next_status:nextStatus,
      provider_created_at:String(event.provider_created_at || "").slice(0,80)
    }
  };
}

export function canTransitionPayment(currentStatus, nextStatus) {
  const current = String(currentStatus || "created");
  const next = String(nextStatus || "");
  if (current === next) return true;
  return Boolean(ALLOWED_TRANSITIONS[current]?.has(next));
}

export function paymentAmountMatches(expectedPence, eventAmountPence) {
  const expected = Number(expectedPence);
  const actual = Number(eventAmountPence);
  return Number.isSafeInteger(expected) && expected > 0 &&
    Number.isSafeInteger(actual) && actual > 0 && expected === actual;
}

export function paymentEventStatus(eventType) {
  return EVENT_STATUS[String(eventType || "")] || null;
}
