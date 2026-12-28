export function randomIndex(max) {
  if (!Number.isSafeInteger(max) || max < 1 || max > 0xffffffff) throw new Error("Invalid random range.");
  const limit = Math.floor(0x100000000 / max) * max;
  const values = new Uint32Array(1);
  do { crypto.getRandomValues(values); } while (values[0] >= limit);
  return values[0] % max;
}

export function isOldEnough(dateOfBirth, minimumAge = 18, now = new Date()) {
  if (typeof dateOfBirth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return false;
  const birth = new Date(dateOfBirth + "T00:00:00.000Z");
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0,10) !== dateOfBirth) return false;
  const parts = new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const part = key => Number(parts.find(item => item.type === key)?.value || 0);
  const today = part("year")+"-"+String(part("month")).padStart(2,"0")+"-"+String(part("day")).padStart(2,"0");
  if (dateOfBirth > today) return false;
  let age = part("year") - birth.getUTCFullYear();
  const month = part("month") - (birth.getUTCMonth()+1);
  if (month < 0 || (month === 0 && part("day") < birth.getUTCDate())) age--;
  return age >= Number(minimumAge);
}

export async function allocateRandomTicketNumber(db, competitionId, capacity) {
  const quantity = Number(capacity);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000000) throw new Error("Competition capacity is invalid.");
  const usedCount = await db.prepare("SELECT COUNT(*) AS count FROM competition_entries WHERE competition_id=?").bind(Number(competitionId)).first();
  if (Number(usedCount?.count || 0) >= quantity) throw new Error("No ticket numbers remain in this competition.");
  for (let attempt = 0; attempt < 64; attempt++) {
    const candidate = randomIndex(quantity) + 1;
    const found = await db.prepare("SELECT 1 AS found FROM competition_entries WHERE competition_id=? AND ticket_number=? LIMIT 1").bind(Number(competitionId),candidate).first();
    if (!found) return candidate;
  }
  const rows = await db.prepare("SELECT ticket_number FROM competition_entries WHERE competition_id=?").bind(Number(competitionId)).all();
  const used = new Set((rows.results || []).map(row => Number(row.ticket_number)));
  const available = [];
  for (let number = 1; number <= quantity; number++) if (!used.has(number)) available.push(number);
  if (!available.length) throw new Error("No ticket numbers remain in this competition.");
  return available[randomIndex(available.length)];
}
