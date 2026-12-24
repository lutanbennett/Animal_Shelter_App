// The upload's vet visits (#blimp t34): a clinic receipt that names ONE animal, matching ONE resident, becomes a completed visit at 11:00
// on the receipt's day, and the bill line names the animal and the visit. Pure; no database. docs/decisions/2026-12-19-upload-vet-visits.md
// records the rules and why. Opt-in (--visits on the loader): without it the load is exactly as before.
//
// A VISIT ON THE WRONG ANIMAL IS A FALSE MEDICAL RECORD; A MISSING ONE IS ONLY A GAP. So every doubt means no visit, and the bill still loads
// (with no animal where the animal is in doubt). The visit carries no cost: the bill line is the money.

import { orphanTestsFor } from "./visit-match.mjs";

const WORD = (name) => new RegExp(String.raw`(?<![\p{L}\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\p{L}\p{N}])`, "iu");

/**
 * The animal a receipt's text names. residents: [{ id, name, code }]. A name counts as a whole word; a name inside a longer matching name
 * ("Lucky" inside "Lucky Boy") is the longer one's. Returns
 *   { status: "one", resident }   exactly one name, held by exactly one resident
 *   { status: "none" }            no resident's name is in the text
 *   { status: "several" }         the one name fits two or more residents
 *   { status: "manyAnimals" }     two or more different names: a receipt for several animals needs splitting first
 */
export function matchResident(text, residents) {
  const t = String(text ?? "");
  const byName = new Map();
  for (const r of residents) {
    const n = (r.name ?? "").trim();
    if (n && WORD(n).test(t)) byName.set(n.toLowerCase(), [...(byName.get(n.toLowerCase()) ?? []), r]);
  }
  const names = [...byName.keys()];
  const kept = names.filter((n) => !names.some((o) => o !== n && o.includes(n)));
  if (kept.length === 0) return { status: "none" };
  if (kept.length > 1) return { status: "manyAnimals" };
  const hits = byName.get(kept[0]);
  return hits.length === 1 ? { status: "one", resident: hits[0] } : { status: "several" };
}

/** A resident code on the sidecar's lines wins over a name. Returns { code } | { conflict: true } | {} (none given). */
export function codeOnRow(rowLines) {
  const codes = [...new Set((rowLines ?? []).map((l) => l.resident_code).filter(Boolean))];
  if (codes.length > 1) return { conflict: true };
  return codes.length ? { code: codes[0] } : {};
}

// The shelter-local calendar day of an instant; zone defaults to the stated fallback (#regst t9).
const zonedDay = (iso, zone = "Asia/Bangkok") => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(iso));

/**
 * Decides, for every Vet appointment row of the load, whether it makes a visit. Pure.
 *   good, entries      the loader's parsed rows and bill entries (same order)
 *   lines              Map<row, sidecar lines>
 *   kindKeys           Map<kind id, key>
 *   residents          [{ id, name, code, diedOn }]  diedOn = the day the open Deceased placement began, or null
 *   clinics            Set<supplier id> where suppliers.is_vet
 *   visits             [{ resident_id, clinic_id, day }] live visits already there
 *   today              "YYYY-MM-DD"
 * Sets entry.visit = { resident_id, clinic_id, day, mode: "create" | "attach" } on each entry that gets one, and returns
 * { creates, attaches, considered, notBecause: { reason: count }, codeFailures: [row numbers] }. A resident code that matches nobody is
 * returned in codeFailures (the loader stops and names the row number only, never a name).
 */
export function planVisits({ good, entries, lines, kindKeys, residents, clinics, visits, today, splitLines = false, bloodTests = [] }) {
  const byCode = new Map(residents.filter((r) => r.code).map((r) => [r.code.trim().toLowerCase(), r]));
  const live = visits.map((v) => ({ ...v }));
  const out = { creates: 0, attaches: 0, considered: 0, notBecause: {}, codeFailures: [], splitBills: 0, splitLines: 0, splitStays: {}, testsToLink: 0, testsNear: 0 };
  good.forEach((g, i) => {
    const e = entries[i];
    if (!g.remainder || kindKeys.get(g.kindId) !== "vet_appointment") return;
    out.considered++;
    let rowLines = lines.get(g.line) ?? [];
    const isSplit = splitLines && rowLines.length > 0;
    const no = (why) => {
      out.notBecause[why] = (out.notBecause[why] ?? 0) + 1;
      if (isSplit) out.splitStays[why] = (out.splitStays[why] ?? 0) + 1;
    };
    // The sheet's vet-appointment name (#blimp t61): a name settles the line's animal. A resident code on the same line wins (a disagreement is
    // counted, not refused). "No resident" is the person saying there is no animal. A name that fits nobody, or several, is refused: it is
    // never guessed from the description, which is what the name replaces.
    if (rowLines.some((l) => l.animal_name)) {
      let refusal = null;
      rowLines = rowLines.map((l) => {
        if (!l.animal_name) return l;
        if (/^no resident$/i.test(l.animal_name)) return { ...l, noAnimal: true };
        const named = matchResident(l.animal_name, residents);
        if (l.resident_code) {
          const byCodeRes = byCode.get(l.resident_code.trim().toLowerCase());
          if (byCodeRes && (named.status !== "one" || named.resident.id !== byCodeRes.id)) out.codeAndNameDisagree = (out.codeAndNameDisagree ?? 0) + 1;
          return l;
        }
        if (named.status === "one" && named.resident.code) return { ...l, resident_code: named.resident.code };
        refusal ??= named.status === "several" ? "nameFitsSeveralResidents" : named.status === "manyAnimals" ? "moreThanOneAnimal" : "nameMatchesNoResident";
        return l;
      });
      if (refusal) return no(refusal);
      if (rowLines.some((l) => l.noAnimal)) return no(rowLines.every((l) => l.noAnimal || (l.amount != null && l.amount < 0)) ? "noResident" : "noResidentMixedWithAnAnimal");
    }
    if (rowLines.some((l) => l.depositBill || String(l.kind ?? "").toLowerCase() === "deposit")) return no("deposit");
    const p = e.p_bill;
    // The animal of each line (null = a minus line, which is not a treatment). One animal for the bill unless every treatment line carries its own code.
    const isMinus = (l) => l.amount != null && l.amount < 0;
    const codes = [...new Set(rowLines.map((l) => l.resident_code).filter(Boolean))];
    let perLine = null;
    let resident = null;
    if (codes.length > 1) {
      if (!isSplit) return no("moreThanOneAnimal");
      if (rowLines.some((l) => !isMinus(l) && !l.resident_code)) return no("moreThanOneAnimal");
      const sum = rowLines.reduce((n, l) => n + Math.round((l.amount ?? 0) * 100), 0);
      if (sum !== Math.round(g.amount * 100)) return no("severalAnimalsWithARemainder");
      perLine = rowLines.map((l) => (isMinus(l) ? null : byCode.get(l.resident_code.trim().toLowerCase()) ?? "missing"));
      if (perLine.includes("missing")) { out.codeFailures.push(g.line); return; }
    } else if (codes.length === 1) {
      resident = byCode.get(codes[0].trim().toLowerCase());
      if (!resident) { out.codeFailures.push(g.line); return; }
    }
    if (!p.supplier_id || !clinics.has(p.supplier_id)) return no("supplierNotAClinic");
    if (p.date_precision !== "day" || !p.bill_date) return no("dateNotADay");
    if (p.bill_date > today) return no("dateInTheFuture");
    if (!perLine && !resident) {
      const m = matchResident([g.description, g.note, ...rowLines.map((l) => l.description)].filter(Boolean).join(" "), residents);
      if (m.status === "none") return no("noAnimalNamed");
      if (m.status === "several") return no("nameFitsSeveralResidents");
      if (m.status === "manyAnimals") return no("moreThanOneAnimal");
      resident = m.resident;
    }
    const people = perLine ? [...new Map(perLine.filter(Boolean).map((r) => [r.id, r])).values()] : [resident];
    // Decide on a copy of the visits so that a bill refused for one of its animals changes nothing for the next.
    const sim = live.map((v) => ({ ...v }));
    const made = [];
    let creates = 0, attaches = 0;
    for (const r of people) {
      if (r.diedOn && p.bill_date > r.diedOn) return no("afterDeath"); // 0603: the database accepts a visit on or before the day of death, refuses one after
      const there = sim.filter((v) => v.resident_id === r.id && v.day === p.bill_date);
      if (there.length > 1) return no("severalVisitsThatDay");
      if (there.length === 1) {
        if (there[0].clinic_id && there[0].clinic_id !== p.supplier_id) return no("visitThatDayAtAnotherClinic");
        made.push({ resident_id: r.id, clinic_id: p.supplier_id, day: p.bill_date, mode: "attach" });
        attaches++;
      } else {
        sim.push({ resident_id: r.id, clinic_id: p.supplier_id, day: p.bill_date });
        made.push({ resident_id: r.id, clinic_id: p.supplier_id, day: p.bill_date, mode: "create" });
        creates++;
      }
    }
    for (const m of made) { const o = orphanTestsFor({ tests: bloodTests, residentId: m.resident_id, visitDay: m.day }); out.testsToLink += o.link; out.testsNear += o.near; }
    live.splice(0, live.length, ...sim);
    out.creates += creates;
    out.attaches += attaches;
    e.visit = made[0];
    if (made.length > 1) e.moreVisits = made.slice(1);
    if (isSplit) {
      made.forEach((m) => { m.split = true; });
      e.vetSplit = { lineResidents: perLine ? perLine.map((r) => r?.id ?? null) : rowLines.map((l) => (isMinus(l) ? null : resident.id)), rest: !perLine };
      if (!perLine) e.restToAnimal = true;
      out.splitBills++;
      out.splitLines += rowLines.length;
    }
  });
  return out;
}

/** Rows to {resident_id, clinic_id, day} from the database's visits (appointment_date is a timestamptz). */
export const visitDays = (rows, zone) => rows.map((v) => ({ resident_id: v.resident_id, clinic_id: v.clinic_id, day: zonedDay(v.appointment_date, zone) }));

/**
 * The SQL run inside loadSql's loop right after save_bill() made the bill `v` (and the remainder row was retyped): make the visit, or find
 * the one already there, and point the bill's one line at the animal and the visit. Empty text when no entry carries one, so a load without
 * --visits is byte-for-byte what it was. Needs `vis uuid` declared in loadSql.
 */
export function visitSql(entries, addedBy, zone = "Asia/Bangkok") {
  if (!entries.some((e) => e.visit)) return "";
  const zq = `'${String(zone).replace(/'/g, "''")}'`;
  return `
    for t in select * from jsonb_array_elements(coalesce(jsonb_build_array(x -> 'visit'), '[]'::jsonb) || coalesce(x -> 'moreVisits', '[]'::jsonb)) loop
      continue when t is null or t = 'null'::jsonb;
      if t ->> 'mode' = 'create' then
        insert into public.clinic_visits (resident_id, clinic_id, appointment_date, reason, status, created_by)
        values ((t ->> 'resident_id')::uuid, (t ->> 'clinic_id')::uuid, (((t ->> 'day') || ' 11:00')::timestamp at time zone ${zq}), 'From the clinic receipt (bills upload)', 'completed', '${addedBy}'::uuid)
        returning id into vis;
      else
        select cv.id into vis from public.clinic_visits cv
         where cv.resident_id = (t ->> 'resident_id')::uuid and cv.archived_at is null and cv.status <> 'cancelled'
           and (cv.appointment_date at time zone ${zq})::date = (t ->> 'day')::date
         order by cv.appointment_date limit 1;
      end if;
      if vis is not null and t ? 'labTest' then
        -- #blimp t50: the one blood test this bill stands for (the plan found none already there). No cost: the bill line is the money.
        insert into public.blood_tests (resident_id, clinic_visit_id, blood_test_type_id, date, results, created_by)
        values ((t ->> 'resident_id')::uuid, vis, (t -> 'labTest' ->> 'type_id')::uuid, (t ->> 'day')::date,
                case when coalesce(t -> 'labTest' ->> 'description', '') = '' then null else 'Ordered (from the bill): ' || (t -> 'labTest' ->> 'description') end, '${addedBy}'::uuid);
      end if;
      if vis is not null and t ? 'procedures' then
        -- The procedures this bill stands for (the plan found none of that type already there that day). No cost: the bill line is the money.
        insert into public.procedures (resident_id, clinic_visit_id, procedure_type_id, date, notes, created_by)
        select (t ->> 'resident_id')::uuid, vis, (p ->> 'type_id')::uuid, (t ->> 'day')::date,
               case when coalesce(p ->> 'description', '') = '' then null else 'From the bill: ' || (p ->> 'description') end, '${addedBy}'::uuid
          from jsonb_array_elements(t -> 'procedures') p;
      end if;
      if vis is not null then
        -- #obvst.t2, blood work FIRST: this animal's blood tests that name no visit, on this day or the day before, join it. Others are left alone.
        update public.blood_tests set clinic_visit_id = vis
         where resident_id = (t ->> 'resident_id')::uuid and clinic_visit_id is null
           and date between ((t ->> 'day')::date - 1) and (t ->> 'day')::date;
        -- A bill that was not split has its one line here. A split bill's lines already name their animal (save_bill needs that), and its remainder,
        -- when the whole bill is one animal's, is that animal's too (the entry says so with restToAnimal).
        if t ->> 'split' = 'true' then
          update public.bill_lines set resident_id = (t ->> 'resident_id')::uuid, clinic_visit_id = vis
           where bill_id = v and (resident_id = (t ->> 'resident_id')::uuid or (is_unallocated and resident_id is null and x ? 'restToAnimal'));
        else
          update public.bill_lines set resident_id = (t ->> 'resident_id')::uuid, clinic_visit_id = vis where bill_id = v and is_unallocated;
        end if;
      end if;
    end loop;`;
}
