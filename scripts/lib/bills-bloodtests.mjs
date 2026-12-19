// The upload's blood tests (#blimp t50): a bill line the person has MARKED as lab work makes ONE blood test for the animal the line names, dated the
// bill's day and linked to the bill's visit. Pure; no database. docs/decisions/2026-12-19-bills-make-blood-tests.md records the rules.
// Opt-in (--blood-tests, which needs --visits): without it the load is exactly as before.
//
// THE MARK: a column `lab` on the lines file (LINE_OPTIONAL_COLUMNS). Accepted values: `yes` (also y, true, 1, x) = the shelter's default panel
// (CBC), or the EXACT NAME of one of the shelter's blood test types. Blank = not a lab line. Anything else is refused by row, never guessed.
//
// ONE TEST PER BILL, PER ANIMAL, PER DAY. B1's nine lab lines are one blood draw. The marked lines' descriptions go into the test's results as
// "Ordered (from the bill): a; b", which the report's own results replace when the lab report arrives (upload-blood-work.mjs).
// NO DUPLICATE, EITHER ORDER: a test for that animal on the bill's day or the day before (a report got there first) is THE test: nothing is added,
// and the visit link is made by visitSql's existing update. Ambiguous (a test 2..7 days off) means counted and left alone.

import { NEAR_DAYS } from "./visit-match.mjs";

export const ORDERED_PREFIX = "Ordered (from the bill):";
export const DEFAULT_TYPE = "CBC (Complete Blood Count)";
const YES = new Set(["yes", "y", "true", "1", "x"]);
const dayNum = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400e3);

/** The panel a lab mark names: { type } or { fault: true }. types: [{ id, name }]. */
export function resolveLabMark(value, types) {
  const v = String(value ?? "").trim();
  const name = YES.has(v.toLowerCase()) ? DEFAULT_TYPE : v;
  const hit = types.filter((t) => t.name.trim().toLowerCase() === name.toLowerCase());
  return hit.length === 1 ? { type: hit[0] } : { fault: true };
}

/**
 * Sets labTest = { type_id, description } on the visit entry of each (bill, animal) that has a marked line and no test yet, and returns
 *   { creates, matched, near, billsMarked, leftAlone: { reason: count }, typeFailures: [row numbers] }.
 *   good, entries, lines   as planVisits (entries carry .visit / .moreVisits / .vetSplit from it)
 *   types                  [{ id, name }] the shelter's blood test types
 *   tests                  [{ resident_id, date, clinic_visit_id }] every live blood test (dates as YYYY-MM-DD)
 */
export function planBloodTests({ good, entries, lines, types, tests }) {
  const out = { creates: 0, matched: 0, near: 0, billsMarked: 0, leftAlone: {}, typeFailures: [] };
  const live = tests.map((t) => ({ resident_id: t.resident_id, date: t.date }));
  const no = (why) => { out.leftAlone[why] = (out.leftAlone[why] ?? 0) + 1; };
  good.forEach((g, i) => {
    const rowLines = lines.get(g.line) ?? [];
    const marked = rowLines.map((l, idx) => ({ l, idx })).filter((x) => x.l.lab);
    if (!marked.length) return;
    out.billsMarked++;
    const e = entries[i];
    const resolved = marked.map((x) => ({ ...x, mark: resolveLabMark(x.l.lab, types) }));
    if (resolved.some((x) => x.mark.fault)) { out.typeFailures.push(g.line); return; }
    if (!e.visit) return no("billHasNoVisit");
    const made = [e.visit, ...(e.moreVisits ?? [])];
    // Which animal each marked line belongs to: a split bill's own line map, else the bill's one animal.
    const forAnimal = new Map();
    for (const x of resolved) {
      const rid = e.vetSplit ? e.vetSplit.lineResidents[x.idx] : e.visit.resident_id;
      if (!rid) { no("lineNamesNoAnimal"); continue; }
      forAnimal.set(rid, [...(forAnimal.get(rid) ?? []), x]);
    }
    for (const [rid, xs] of forAnimal) {
      const m = made.find((v) => v.resident_id === rid);
      if (!m) { no("lineNamesNoAnimal"); continue; }
      const d = dayNum(m.day);
      const mine = live.filter((t) => t.resident_id === rid);
      if (mine.some((t) => { const off = d - dayNum(t.date); return off === 0 || off === 1; })) { out.matched++; continue; }
      if (mine.some((t) => Math.abs(d - dayNum(t.date)) <= NEAR_DAYS)) { out.near++; continue; }
      m.labTest = { type_id: xs[0].mark.type.id, description: [...new Set(xs.map((x) => x.l.description).filter(Boolean))].join("; ") };
      live.push({ resident_id: rid, date: m.day });
      out.creates++;
    }
  });
  return out;
}

/**
 * The report side (upload-blood-work.mjs), the other order: which of a report's panels are ALREADY a bill-made test, so the report attaches
 * to it instead of adding a second. candidates = this animal's tests dated the report's day or the day before that hold no file and whose
 * results are empty or only the bill's "Ordered (from the bill)" note: [{ id, blood_test_type_id }]. panels = resolved types [{ id }].
 * Returns { matched: Map<type id, test id>, unmatchedCandidates: n } - a candidate of another type is counted, not guessed at.
 */
export function matchBillTests(candidates, panels) {
  const matched = new Map();
  for (const p of panels) {
    const hits = candidates.filter((c) => c.blood_test_type_id === p.id && ![...matched.values()].includes(c.id));
    if (hits.length === 1) matched.set(p.id, hits[0].id);
  }
  const used = new Set(matched.values());
  return { matched, unmatchedCandidates: candidates.filter((c) => !used.has(c.id)).length };
}

/**
 * The three CTEs of the report's write (new tests, bill-made tests it attaches to, and both together as `t`). Needs a CTE `v` (the visit id) before
 * it. Shared by upload-blood-work.mjs and the proof that drives both orders, so the proof runs the real text.
 *   newRows / updRows  [{ type: { id }, results }]   matched  Map<type id, test id>   q  the SQL quoter
 */
export function reportTestsSql({ residentId, date, actor, newRows, updRows, matched, q }) {
  const none = "select null::uuid as id, null::uuid as clinic_visit_id where false";
  return `t_new as (
      ${newRows.length ? `insert into blood_tests (resident_id, clinic_visit_id, blood_test_type_id, date, results, created_by)
      select ${q(residentId)}, v.id, x.type_id::uuid, ${q(date)}::date, x.results, ${q(actor)}
      from v, (values ${newRows.map((r) => `(${q(r.type.id)}, ${q(r.results)})`).join(", ")}) as x(type_id, results)
      returning id, clinic_visit_id` : none}
    ),
    t_upd as (
      ${updRows.length ? `update blood_tests b set results = coalesce(x.results, b.results), clinic_visit_id = coalesce(b.clinic_visit_id, v.id)
      from v, (values ${updRows.map((r) => `(${q(matched.get(r.type.id))}, ${q(r.results)})`).join(", ")}) as x(test_id, results)
      where b.id = x.test_id::uuid
      returning b.id, b.clinic_visit_id` : none}
    ),
    t as (select * from t_new union all select * from t_upd)`;
}
