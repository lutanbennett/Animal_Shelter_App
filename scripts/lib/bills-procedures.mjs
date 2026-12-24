// The upload's procedures: a bill line the person MARKED with a procedure (the sheet's Procedure column, written as a procedure type's own name in
// the lines file's `procedure` column) makes ONE procedure record for the animal the line names, dated the bill's day and linked to that animal's
// visit. Pure; no database. Opt-in (--procedures, which needs --visits): without it the load is exactly as before. Shaped like bills-bloodtests.mjs.
//
// ONE PROCEDURE PER BILL, PER ANIMAL, PER DAY, PER TYPE. A procedure that animal already has for that day and type (a person typed it, or an
// earlier run made it) is THE procedure: nothing is added. No guessing: a procedure that is no type of the shelter stops the load, by row.
// A DECEASED animal: since 0619 the lock accepts a procedure dated on or before the day of death (as 0603 does for a visit) and refuses one after.
// One refusal would roll back the whole load, so a procedure dated after the death is left alone and counted (afterDeath).

/** The type a procedure name means: { type } or { fault: true }. types: [{ id, name }]. Exact name, case aside. */
export function resolveProcedure(value, types) {
  const v = String(value ?? "").trim().toLowerCase();
  const hit = types.filter((t) => t.name.trim().toLowerCase() === v);
  return hit.length === 1 ? { type: hit[0] } : { fault: true };
}

/**
 * Sets procedures = [{ type_id, description }] on the visit entry of each (bill, animal) that has marked lines, and returns
 *   { creates, matched, billsMarked, leftAlone: { reason: count }, typeFailures: [row numbers] }.
 *   good, entries, lines   as planVisits (entries carry .visit / .moreVisits / .vetSplit from it)
 *   types                  [{ id, name }] the shelter's procedure types
 *   existing               [{ resident_id, procedure_type_id, date }] every live procedure (dates as YYYY-MM-DD)
 *   deceased               Map of resident id -> the day of death (YYYY-MM-DD), for animals whose record is closed
 */
export function planProcedures({ good, entries, lines, types, existing, deceased = new Map() }) {
  const out = { creates: 0, matched: 0, billsMarked: 0, leftAlone: {}, typeFailures: [] };
  const live = existing.map((p) => ({ resident_id: p.resident_id, type: p.procedure_type_id, date: p.date }));
  const no = (why) => { out.leftAlone[why] = (out.leftAlone[why] ?? 0) + 1; };
  good.forEach((g, i) => {
    const rowLines = lines.get(g.line) ?? [];
    const marked = rowLines.map((l, idx) => ({ l, idx })).filter((x) => x.l.procedure);
    if (!marked.length) return;
    out.billsMarked++;
    const e = entries[i];
    const resolved = marked.map((x) => ({ ...x, mark: resolveProcedure(x.l.procedure, types) }));
    if (resolved.some((x) => x.mark.fault)) { out.typeFailures.push(g.line); return; }
    if (!e.visit) return no("billHasNoVisit");
    const made = [e.visit, ...(e.moreVisits ?? [])];
    for (const x of resolved) {
      const rid = e.vetSplit ? e.vetSplit.lineResidents[x.idx] : e.visit.resident_id;
      if (!rid) { no("lineNamesNoAnimal"); continue; }
      const m = made.find((v) => v.resident_id === rid);
      if (!m) { no("lineNamesNoAnimal"); continue; }
      if (deceased.has(rid) && m.day > deceased.get(rid)) { no("afterDeath"); continue; }
      if (live.some((p) => p.resident_id === rid && p.type === x.mark.type.id && p.date === m.day)) { out.matched++; continue; }
      (m.procedures ??= []).push({ type_id: x.mark.type.id, description: x.l.description ?? "" });
      live.push({ resident_id: rid, type: x.mark.type.id, date: m.day });
      out.creates++;
    }
  });
  return out;
}
