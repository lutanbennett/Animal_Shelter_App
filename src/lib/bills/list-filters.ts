import { billDateRangeFilter } from "./date-range";
import { kindWithChildren, type SearchKind } from "./list-search";

/** All bills' filters as the address holds them, read once so the list and its Download cannot disagree (#onebx t12). */
export type BillListQuery = Partial<Record<"queue" | "why" | "supplier" | "from" | "to" | "undated" | "min" | "max" | "animal" | "words" | "category", string>>;

const isUuid = (v: string | undefined) => !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const isDay = (v: string | undefined) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isMoney = (v: string | undefined) => !!v && /^\d+(\.\d{1,2})?$/.test(v);

export function parseBillFilters(query: BillListQuery) {
  return {
    queueOnly: query.queue === "1",
    // Bills with a reason for having no invoice (migration 0580): "any", the imported ones, or the declared ones.
    why: query.why === "any" || query.why === "history" || query.why === "declared" ? (query.why as "any" | "history" | "declared") : null,
    supplier: isUuid(query.supplier) ? query.supplier! : "",
    from: isDay(query.from) ? query.from! : "",
    to: isDay(query.to) ? query.to! : "",
    undated: query.undated === "1",
    min: isMoney(query.min) ? query.min! : "",
    max: isMoney(query.max) ? query.max! : "",
    animal: isUuid(query.animal) ? query.animal! : "",
    words: (query.words ?? "").trim().slice(0, 60),
    category: isUuid(query.category) ? query.category! : "",
  };
}

export type BillFilters = ReturnType<typeof parseBillFilters>;

/** A line filter needs its own inner embed of the lines (a bill with no matching line drops out), apart from the lines that are drawn. */
export function billLineEmbeds(f: BillFilters): string {
  return (f.animal ? ", hit_animal:bill_lines!bill_lines_bill_fkey!inner(id)" : "") + (f.category ? ", hit_kind:bill_lines!bill_lines_bill_fkey!inner(id)" : "");
}

type Filterable = {
  eq(column: string, value: unknown): Filterable;
  or(filters: string): Filterable;
  gte(column: string, value: unknown): Filterable;
  lte(column: string, value: unknown): Filterable;
  in(column: string, values: readonly unknown[]): Filterable;
  not(column: string, operator: string, value: unknown): Filterable;
  is(column: string, value: boolean | null): Filterable;
};

/** Every filter but the search text and line words, on a query over `bills` that selected billLineEmbeds(). */
export function applyBillFilters<Q>(query: Q, f: BillFilters, kinds: SearchKind[]): Q {
  let q = query as unknown as Filterable;
  if (f.supplier) q = q.eq("supplier_id", f.supplier);
  // #bslow t3: month and year bills count when their period overlaps the range.
  const range = billDateRangeFilter(f.from, f.to, f.undated);
  if (range) q = q.or(range);
  if (f.min) q = q.gte("amount", f.min);
  if (f.max) q = q.lte("amount", f.max);
  if (f.animal) q = q.eq("hit_animal.resident_id", f.animal);
  if (f.category) q = q.in("hit_kind.kind_id", kindWithChildren(kinds, f.category));
  if (f.why === "any") q = q.not("no_invoice_reason", "is", null);
  if (f.why === "history") q = q.eq("no_invoice_reason", "history");
  if (f.why === "declared") q = q.in("no_invoice_reason", ["lost", "damaged", "never_issued"]);
  if (f.queueOnly) q = q.is("supplier_id", null).eq("no_name_on_receipt", false).is("voided_at", null);
  return q as unknown as Q;
}
