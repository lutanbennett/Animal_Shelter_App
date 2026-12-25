// Corrections to bill lines that are ALREADY placed (#blimp t46, #mtred t5). Pure: no database here, so it can be tested.
// An entry names ONE line, by id or by bill date + bill amount + account_ref, and says what to set:
//   { "line": "<uuid>" | "date": "2026-09-18", "amount": 222, "account_ref": "H0143",
//     "covers_month": "2026-08-01",                       (a line's covers_month)
//     "premises": "Shelter",                              (a meterless property: sets premises, clears the account; the line must have neither now)
//     "reading": { "opening": 936, "closing": 936, "units": 0 } }   (the line's meter_readings row; any of the three)
export function validateEntry(e) {
  const p = [];
  if (!e || typeof e !== "object") return ["entry is not an object"];
  const byId = typeof e.line === "string" && /^[0-9a-f-]{36}$/i.test(e.line);
  const byKey = typeof e.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && Number.isFinite(Number(e.amount)) && typeof e.account_ref === "string" && e.account_ref !== "";
  if (!byId && !byKey) p.push("entry needs a line id, or date + amount + account_ref");
  if (e.covers_month !== undefined && !/^\d{4}-\d{2}-01$/.test(String(e.covers_month))) p.push("covers_month must be the first of a month (YYYY-MM-01)");
  if (e.premises !== undefined && (typeof e.premises !== "string" || !e.premises.trim())) p.push("premises must be a property name");
  if (e.reading !== undefined) {
    const r = e.reading;
    const ks = r && typeof r === "object" ? Object.keys(r) : [];
    if (!ks.length || ks.some((k) => !["opening", "closing", "units"].includes(k)) || ks.some((k) => !Number.isFinite(Number(r[k])) || Number(r[k]) < 0)) p.push("reading takes opening, closing, units: each a number of 0 or more");
  }
  if (e.covers_month === undefined && e.premises === undefined && e.reading === undefined) p.push("entry sets nothing");
  return p;
}
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
// found: { lines: rows matching the entry, premises: rows matching its premises name, readings: meter_readings rows of the matched line }.
// Returns { problem } or { sql } (statements guarded so each touches exactly the row planned).
export function planEntry(e, found) {
  const bad = validateEntry(e);
  if (bad.length) return { problem: bad.join("; ") };
  if (found.lines.length !== 1) return { problem: `${found.lines.length} lines match one entry (need exactly 1)` };
  const l = found.lines[0], sql = [];
  if (e.covers_month !== undefined) sql.push(`update bill_lines set covers_month = ${lit(e.covers_month)} where id = ${lit(l.id)};`);
  if (e.premises !== undefined) {
    if (found.premises.length !== 1) return { problem: `${found.premises.length} properties match one entry (need exactly 1)` };
    if (l.premises_id || l.account_id) return { problem: "line already has a property or account; this only places an unplaced line" };
    sql.push(`update bill_lines set premises_id = ${lit(found.premises[0].id)}, account_id = null, is_unallocated = false where id = ${lit(l.id)} and premises_id is null and account_id is null;`);
  }
  if (e.reading !== undefined) {
    if (found.readings.length !== 1) return { problem: `${found.readings.length} meter readings on the line (need exactly 1)` };
    const r = e.reading, set = [];
    if (r.opening !== undefined) set.push(`opening_reading = ${Number(r.opening)}`);
    if (r.closing !== undefined) set.push(`closing_reading = ${Number(r.closing)}`);
    if (r.units !== undefined) set.push(`units_used = ${Number(r.units)}`);
    sql.push(`update meter_readings set ${set.join(", ")} where id = ${lit(found.readings[0].id)};`);
  }
  return { sql: sql.join("\n"), line: l.id };
}
