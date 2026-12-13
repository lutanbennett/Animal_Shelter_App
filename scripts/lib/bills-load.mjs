// The pure half of scripts/load-bills.mjs: the converter's import file and its two sidecars in, the bills to write out. No database here.
// The row checks are the importer's own (src/lib/bills/import.ts), so the loader refuses exactly what Bills -> Import would.
import { parseCsv } from "./csv.mjs";
import { branchLabel } from "../../src/lib/suppliers/locations.ts";
import { billArgs } from "../../src/lib/bills/import-bill.ts";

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

/** The day a reading was taken: as written, else the bill's day, else the month it covers. */
export const readingDay = (g) => g.reading.end ?? g.dateColumns.bill_date ?? g.coversMonth;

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

/** One entry per bill for the loader's SQL: save_bill()'s two arguments, what to restore on an unallocated line, and the reading. */
export function billEntries(good, { noName, vat }) {
  return good.map((g) => {
    const stated = vat.get(g.line) ? Number(vat.get(g.line)) : null;
    const entry = billArgs(g, { vat: stated, noName: g.route === "general" && !g.accountId && noName.get(g.line) === "true" });
    if (g.remainder) entry.retype = { kind_id: g.kindId, premises_id: g.placeId, covers_month: g.coversMonth, vat: stated };
    else if (g.reading && g.accountId) {
      const r = g.reading;
      entry.reading = { account_id: g.accountId, period_start: r.start, period_end: readingDay(g), opening_reading: r.opening, closing_reading: r.closing, units_used: r.units, unit_rate: r.rate };
    }
    return entry;
  });
}

/** The whole load as one statement, so it is all written or none of it. */
export function loadSql(entries) {
  const json = JSON.stringify(entries);
  if (json.includes("$load$") || json.includes("$bills$")) throw new Error("a value in the file cannot be quoted for SQL");
  return `do $load$
declare x jsonb; v uuid; t jsonb; r jsonb;
begin
  for x in select * from jsonb_array_elements($bills$${json}$bills$::jsonb) loop
    v := public.save_bill(x -> 'p_bill', x -> 'p_lines');
    t := x -> 'retype';
    if t is not null then
      update public.bill_lines l set kind_id = k.id, premises_id = (t ->> 'premises_id')::uuid, covers_month = (t ->> 'covers_month')::date, description = null,
        vat_applicable = (t ->> 'vat') is not null or k.vat_rule = 'vat',
        vat_amount = coalesce((t ->> 'vat')::numeric, case when k.vat_rule = 'vat' then round(l.amount * 7 / 107, 2) end)
        from public.bill_kinds k where k.id = (t ->> 'kind_id')::uuid and l.bill_id = v and l.is_unallocated;
    end if;
    r := x -> 'reading';
    if r is not null then
      insert into public.meter_readings (account_id, bill_line_id, period_start, period_end, opening_reading, closing_reading, units_used, unit_rate)
      values ((r ->> 'account_id')::uuid, (select id from public.bill_lines where bill_id = v and not is_unallocated), (r ->> 'period_start')::date, (r ->> 'period_end')::date,
              (r ->> 'opening_reading')::numeric, (r ->> 'closing_reading')::numeric, (r ->> 'units_used')::numeric, (r ->> 'unit_rate')::numeric)
      on conflict (account_id, period_end) do nothing;
    end if;
  end loop;
end $load$;`;
}
