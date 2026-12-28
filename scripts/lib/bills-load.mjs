// The pure half of scripts/load-bills.mjs: the converter's import file and its two sidecars in, the bills to write out. No database here.
// The row checks are the importer's own (src/lib/bills/import.ts), so the loader refuses exactly what Bills -> Import would.
import { parseCsv } from "./csv.mjs";
import { branchLabel } from "../../src/lib/suppliers/locations.ts";
import { billArgs } from "../../src/lib/bills/import-bill.ts";
import { readingDate, readingStart } from "../../src/lib/bills/utility.ts";
import { deliverySql } from "./bills-deliveries.mjs";
import { visitSql } from "./bills-visits.mjs";

/** "<out>.no-name.csv" / "<out>.vat.csv": a row column and a value column. Returns Map<import-file line, value>. */
export function readSidecar(text, column, expectRows) {
  const [head, ...rows] = parseCsv(text);
  const ci = head?.map((h) => h.trim()).indexOf(column) ?? -1;
  if (ci < 0 || head[0].trim() !== "row") throw new Error(`sidecar has no "row" and "${column}" columns (found: ${head?.join(", ")})`);
  const map = new Map();
  for (const r of rows) if (r[0]?.trim()) map.set(Number(r[0]), (r[ci] ?? "").trim());
  if (expectRows !== undefined && map.size !== expectRows) throw new Error(`${column}: ${map.size} rows beside a file of ${expectRows}; re-run the converter, never mix files from two runs`);
  return map;
}

/**
 * The columns a lines sidecar may carry AFTER its four fixed ones, each by NAME and in any order (#blimp t51). One spreadsheet feeds
 * several loads (a kind per line, blood test types, delivery facts, a resident code), so the shape is: four fixed columns, then any of
 * these, each optional, blank meaning absent. A new task adds ONE entry here and reads its field off the line; it never changes the
 * reader's checks. A column not listed is refused by name, so a typo cannot be silently dropped.
 * key = the column heading, value = the field it sets on each line.
 */
export const LINE_OPTIONAL_COLUMNS = { kind: "kind", deposit_bill: "depositBill", resident_code: "resident_code", lab: "lab", invoice_number: "invoice_number", animal_name: "animal_name", product: "product", qty: "qty", weight: "weight", unit: "unit", procedure: "procedure" };

/** The two kinds a line may carry a minus on (0543). Any other kind with a minus is refused here, before anything is written. */
const MINUS_KEYS = ["discount", "deposit"];

/**
 * "<out>.lines.csv": row, position, description, amount (blank = not priced), then any LINE_OPTIONAL_COLUMNS.
 * Returns Map<import-file line, [{ description, amount, ...the optional fields that were filled }]>.
 * Refuses a row outside the file, positions out of order, an amount that is not a figure, and a column it does not know:
 * a file from another run, never mixed.
 */
export function readLinesSidecar(text, rowsInFile) {
  const [head, ...rows] = parseCsv(text);
  const names = (head ?? []).map((h) => h.trim());
  const want = ["row", "position", "description", "amount"];
  if (want.some((w, i) => names[i] !== w)) throw new Error(`lines sidecar must start with the columns ${want.join(", ")} (found: ${names.join(", ")}); re-run the converter`);
  const extra = names.slice(want.length);
  const unknown = extra.filter((n) => !(n in LINE_OPTIONAL_COLUMNS));
  if (unknown.length) throw new Error(`lines sidecar has columns this loader does not know: ${unknown.map((n) => n || "(blank)").join(", ")} (it knows: ${Object.keys(LINE_OPTIONAL_COLUMNS).join(", ")})`);
  const repeated = names.filter((n, i) => names.indexOf(n) !== i);
  if (repeated.length) throw new Error(`lines sidecar repeats the column ${repeated.join(", ")}`);
  const map = new Map();
  for (const r of rows) {
    if (!r[0]?.trim()) continue;
    const row = Number(r[0]);
    const pos = Number(r[1]);
    const amt = (r[3] ?? "").trim();
    if (!Number.isInteger(row) || row < 2 || row > rowsInFile + 1) throw new Error(`lines sidecar names row ${r[0]}, which a file of ${rowsInFile} rows does not have; re-run the converter, never mix files from two runs`);
    if (amt && !/^-?\d+(\.\d{1,2})?$/.test(amt)) throw new Error(`lines sidecar row ${row}: "${amt}" is not an amount`);
    const list = map.get(row) ?? [];
    if (pos !== list.length + 1) throw new Error(`lines sidecar row ${row}: position ${r[1]} out of order`);
    const line = { description: (r[2] ?? "").trim(), amount: amt ? Number(amt) : null };
    extra.forEach((n, i) => {
      const v = (r[want.length + i] ?? "").trim();
      if (v) line[LINE_OPTIONAL_COLUMNS[n]] = v;
    });
    list.push(line);
    map.set(row, list);
  }
  return map;
}

/**
 * A split line's kind NAME to its id, against the shelter's cost types (the importer's own match: the exact label). Refuses a name that
 * matches no live type, or more than one, and says which: it never invents one. Returns the lines with kindId set where a kind was given.
 */
export function resolveLineKinds(split, kinds, row) {
  return split.map((l) => {
    if (!l.kind) {
      if (l.amount != null && l.amount < 0) throw new Error(`row ${row}: a line has a minus but no cost type; only a Discount or Deposit line may be below zero`);
      if (l.depositBill) throw new Error(`row ${row}: a line names a deposit bill but is not a Deposit line`);
      return l;
    }
    const live = kinds.filter((k) => k.label === l.kind && !k.archived);
    if (live.length === 0) throw new Error(`row ${row}: a line names a cost type this shelter does not have, or has archived (the name is in the lines file at that row)`);
    if (live.length > 1) throw new Error(`row ${row}: a line names a cost type that matches ${live.length} types`);
    const key = live[0].key;
    if (l.amount != null && l.amount < 0 && !MINUS_KEYS.includes(key)) throw new Error(`row ${row}: a "${l.kind}" line is below zero; only a Discount or Deposit line may be`);
    if (l.depositBill && key !== "deposit") throw new Error(`row ${row}: a "${l.kind}" line names a deposit bill; only a Deposit line may`);
    return { ...l, kindId: live[0].id };
  });
}

/** The label each filled pair composes, and what to create for it. pairs from readPairs(); state from the database. */
export function planAccounts(pairs, wanted, state) {
  const idOf = new Map(state.suppliers.map((s) => [s.name.trim().toLowerCase(), s.id]));
  const byLabel = new Map();
  for (const p of pairs) {
    const label = p.location ? branchLabel(p.name, p.location, p.code || null, p.suburb || null) : p.name;
    byLabel.set(label, p);
  }
  const have = new Set(state.accounts.map((a) => a.label));
  const create = [];
  const missing = { label: [], supplier: [], location: [] };
  for (const label of wanted) {
    if (have.has(label)) continue;
    const p = byLabel.get(label);
    if (!p) { missing.label.push(label); continue; }
    const supplierId = idOf.get(p.name.trim().toLowerCase());
    if (!supplierId) { missing.supplier.push(label); continue; }
    let locationId = null;
    if (p.location) {
      const l = state.locations.find((x) => x.supplier_id === supplierId && (p.code ? (x.branch_code ?? "").trim().toLowerCase() === p.code.toLowerCase() : x.name.trim().toLowerCase() === p.location.toLowerCase()));
      if (!l) { missing.location.push(label); continue; }
      locationId = l.id;
    }
    create.push({ label, supplier: p.name, supplierId, supplierLocationId: locationId });
  }
  return { create, missing };
}

/** The date a reading is filed under: the end of the month covered, else the date as written, else the bill's day. */
export const readingDay = (g) => readingDate(g.coversMonth, g.reading.end, g.dateColumns.bill_date);

/**
 * Gives each utility row that has a reading and a place a meter account (#blimp t16): the file names none. One property can hold
 * two meters of a kind, seen as two bills of one day, so the largest reading of a day takes the first account, the next the
 * second. Provisional until the invoices give meter numbers. Sets row.accountId and returns the accounts to create.
 */
export function planMeterAccounts(good, existing, newId) {
  const groups = new Map();
  for (const g of good) {
    if (!g.reading || g.accountId || g.remainder || !g.placeId) continue;
    const key = [g.kindLabel, g.placeId, readingDay(g)].join("|");
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  const size = (g) => g.reading.closing ?? g.reading.units ?? 0;
  const made = new Map();
  for (const rows of groups.values()) {
    rows.sort((a, b) => size(b) - size(a) || a.line - b.line);
    rows.forEach((g, i) => {
      const supplier = `${g.kindLabel} — ${g.placeName}${i ? ` ${i + 1}` : ""}`;
      const have = existing.find((a) => a.supplier === supplier && a.premisesId === g.placeId);
      if (have) return void (g.accountId = have.id);
      if (!made.has(supplier)) made.set(supplier, { id: newId(), supplier, premisesId: g.placeId });
      g.accountId = made.get(supplier).id;
    });
  }
  return [...made.values()];
}

/**
 * The bill's invoice number: the import row's, or the one its lines sheet carries (it belongs to the BILL, so every line that names
 * one must name the same). Two lines that disagree, or a sheet that disagrees with the row, refuse that row by number: nothing picks one.
 */
export function invoiceFor(row, sheetLines) {
  const said = new Set((sheetLines ?? []).map((l) => l.invoice_number).filter(Boolean));
  if (row.invoiceNumber) said.add(row.invoiceNumber);
  if (said.size > 1) throw new Error(`row ${row.line}: its lines or its row name more than one invoice number; a bill has one, so fix that row in the file`);
  return said.size ? [...said][0] : null;
}

/** How many rows repeat an invoice number already used by the same supplier in this file (counted, never refused). */
export function invoiceRepeats(entries) {
  const seen = new Map();
  for (const e of entries) {
    const n = e.p_bill.invoice_number;
    if (!n || !e.p_bill.supplier_id) continue;
    const k = e.p_bill.supplier_id + "\u0000" + n.trim().toLowerCase();
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  let rows = 0, groups = 0;
  for (const c of seen.values()) if (c > 1) { rows += c; groups++; }
  return { rows, groups };
}

/**
 * One entry per bill for the loader's SQL: save_bill()'s two arguments, what to restore on an unallocated line, and the reading.
 * lines (from readLinesSidecar) gives a bill its split lines; a remainder row keeps one line, and a split that adds up to more than
 * the bill is refused here, before anything is written (save_bill would refuse the whole load on it).
 */
export function billEntries(good, { noName, vat, lines = new Map(), kinds = [], vetSplit = new Map() }) {
  const rowsInLoad = new Set(good.map((g) => g.line));
  const readAt = new Map(); // account and date -> the row that already claims it
  return good.map((row) => {
    // A Vet appointment row whose animal is settled (--vet-lines, scripts/lib/bills-visits.mjs) is split like any bill: each line names its animal.
    const plan = vetSplit.get(row.line);
    const g = plan ? { ...row, remainder: false } : row;
    const stated = vat.get(g.line) ? Number(vat.get(g.line)) : null;
    const raw = g.remainder ? undefined : lines.get(g.line);
    const split = raw && resolveLineKinds(raw, kinds, g.line);
    const invoice = invoiceFor(g, lines.get(g.line));
    if (split && Math.round(split.reduce((n, l) => n + (l.amount ?? 0), 0) * 100) > Math.round(g.amount * 100)) throw new Error(`row ${g.line}: its lines add up to more than the bill; re-run the converter`);
    const entry = billArgs(g, { vat: stated, noName: g.route === "general" && !g.accountId && noName.get(g.line) === "true", lines: split });
    // A deposit-applied line names its deposit bill: a row of this same file that comes EARLIER (it is saved first), or the id of a bill
    // already in the database. The row is turned into the saved bill's id by the load's SQL.
    if (split) {
      entry.p_lines.forEach((pl, i) => {
        const ref = split[i]?.depositBill;
        if (!ref) return;
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref)) pl.deposit_bill_id = ref;
        else {
          const r = Number(ref);
          if (!Number.isInteger(r) || !rowsInLoad.has(r) || r >= g.line) throw new Error(`row ${g.line}: deposit_bill "${ref}" is not an earlier row of this file, nor a bill id`);
          pl.deposit_row = r;
        }
      });
    }
    if (plan) entry.p_lines.forEach((pl, i) => { if (plan.lineResidents[i]) pl.resident_id = plan.lineResidents[i]; });
    if (invoice) entry.p_bill.invoice_number = invoice;
    entry.row = g.line;
    if (g.remainder) entry.retype = { kind_id: g.kindId, premises_id: g.placeId, covers_month: g.coversMonth, vat: stated };
    // A split bill's remainder is typed by save_bill: the supplier's one type, else Unallocated. Where it is Unallocated, the row's own
    // category is put back, as on a remainder row: the file says what the whole receipt was for (decision 2026-12-13-bills-description-splitter).
    else if (split?.length) entry.restKind = { kind_id: g.kindId };
    else if (g.reading && g.accountId) {
      const r = g.reading;
      const key = g.accountId + "|" + readingDay(g);
      if (readAt.has(key)) throw new Error(`rows ${readAt.get(key)} and ${g.line}: two bills give one meter a reading for the same month (${readingDay(g)}); fix the covered month, or the account, in the file`);
      readAt.set(key, g.line);
      entry.reading = { account_id: g.accountId, period_start: readingStart(r.start, readingDay(g)), period_end: readingDay(g), opening_reading: r.opening, closing_reading: r.closing, units_used: r.units, unit_rate: r.rate };
    }
    return entry;
  });
}

/** The whole load as one statement, so it is all written or none of it. */
export function loadSql(entries, addedBy, zone = "Asia/Bangkok") {
  const json = JSON.stringify(entries);
  if (json.includes("$load$") || json.includes("$bills$")) throw new Error("a value in the file cannot be quoted for SQL");
  return `do $load$
declare x jsonb; v uuid; t jsonb; r jsonb; d uuid; rid uuid; ids jsonb := '{}'::jsonb; lns jsonb; vis uuid;
begin
  for x in select * from jsonb_array_elements($bills$${json}$bills$::jsonb) loop
    -- A Deposit line that names an earlier row of this file takes that row's saved bill as its deposit.
    select coalesce(jsonb_agg(case when l ? 'deposit_row' then (l - 'deposit_row') || jsonb_build_object('deposit_bill_id', ids ->> (l ->> 'deposit_row')) else l end), '[]'::jsonb)
      into lns from jsonb_array_elements(x -> 'p_lines') l;
    v := public.save_bill(x -> 'p_bill', lns);
    if x ? 'row' then ids := ids || jsonb_build_object((x ->> 'row'), v::text); end if;
    t := x -> 'retype';
    if t is not null then
      update public.bill_lines l set kind_id = k.id, premises_id = (t ->> 'premises_id')::uuid, covers_month = (t ->> 'covers_month')::date, description = null,
        vat_applicable = (t ->> 'vat') is not null or k.vat_rule = 'vat',
        vat_amount = coalesce((t ->> 'vat')::numeric, case when k.vat_rule = 'vat' then round(l.amount * 7 / 107, 2) end)
        from public.bill_kinds k where k.id = (t ->> 'kind_id')::uuid and l.bill_id = v and l.is_unallocated;
    end if;
    t := x -> 'restKind';
    if t is not null then
      update public.bill_lines l set kind_id = k.id,
        vat_applicable = l.vat_is_typed or k.vat_rule = 'vat',
        vat_amount = case when l.vat_is_typed then l.vat_amount when k.vat_rule = 'vat' then round(l.amount * 7 / 107, 2) end
        from public.bill_kinds k, public.bill_kinds was
       where k.id = (t ->> 'kind_id')::uuid and l.bill_id = v and l.is_unallocated and was.id = l.kind_id and was.key = 'unallocated';
    end if;
${deliverySql(entries, zone)}
${visitSql(entries, addedBy, zone)}
    r := x -> 'reading';
    if r is not null then
      insert into public.meter_readings (account_id, bill_line_id, period_start, period_end, opening_reading, closing_reading, units_used, unit_rate)
      values ((r ->> 'account_id')::uuid, (select id from public.bill_lines where bill_id = v and not is_unallocated), (r ->> 'period_start')::date, (r ->> 'period_end')::date,
              (r ->> 'opening_reading')::numeric, (r ->> 'closing_reading')::numeric, (r ->> 'units_used')::numeric, (r ->> 'unit_rate')::numeric);
    end if;
  end loop;
end $load$;`;
}

/**
 * How many bill_lines rows the load will write (#blimp t47). save_bill() adds one Unallocated line wherever the given lines add up to
 * less than the bill, or none were given, so a bill's rows are its split lines PLUS that remainder: counting split lines alone is the
 * 1,255-against-1,438 gap. Pure; the loader asserts this equals the rows read back after --apply.
 */
export function linesToWrite(good, entries) {
  let n = 0;
  entries.forEach((e, i) => {
    const own = (e.p_lines ?? []).filter((l) => !l.is_unallocated);
    const sum = own.reduce((s, l) => s + Math.round((Number(l.amount) || 0) * 100), 0);
    n += own.length + (own.length === 0 || sum < Math.round(good[i].amount * 100) ? 1 : 0);
  });
  return n;
}
