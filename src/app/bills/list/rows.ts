import "server-only";
import { allRows } from "@/lib/bills/export";
import { billMatches, likePattern, matchingIds, matchingKindIds, type SearchKind } from "@/lib/bills/list-search";
import { loadBillAnimals } from "@/lib/bills/form-options";
import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { requirePermission } from "@/lib/permissions/require";
import type { Locale } from "@/lib/i18n/locales";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

// What the list's rows and filters need, and nothing a bill's own page needs (#blrow t2).

export const LIST_COLUMNS = "id, supplier_id, no_name_on_receipt, is_closing_entry, bill_date, bill_period, date_precision, amount, voided_at, bill_lines!bill_lines_bill_fkey(position, kind_id, is_unallocated, clinic_visit_id)";

export type ListBill = {
  id: string;
  supplier_id: string | null;
  no_name_on_receipt: boolean;
  is_closing_entry: boolean;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  amount: number | string;
  voided_at: string | null;
  bill_lines: { position: number; kind_id: string; is_unallocated: boolean; clinic_visit_id: string | null }[];
};

type Supabase = Awaited<ReturnType<typeof requirePermission>>["supabase"];
type Result<T> = { data: T[] | null; error: { message: string } | null };

/** #onebx t2: a test for "does this bill match the search box and the line words". Ids go in hundreds, so no address grows too long. */
export async function searchHits(supabase: Supabase, kinds: SearchKind[], search: string, words: string) {
  const lineBills = async (column: "description" | "kind_id" | "resident_id", value: string | string[]) => {
    const chunks = typeof value === "string" ? [value] : Array.from({ length: Math.ceil(value.length / 100) }, (_, i) => value.slice(i * 100, i * 100 + 100));
    const out: string[] = [];
    for (const chunk of chunks) {
      const rows = await allRows<{ bill_id: string }>((from, to) => {
        const q = supabase.from("bill_lines").select("id, bill_id").order("id");
        return (typeof chunk === "string" ? q.ilike(column, likePattern(chunk)) : q.in(column, chunk)).range(from, to);
      });
      out.push(...rows.map((x) => x.bill_id));
    }
    return out;
  };
  const wordBills = words ? new Set(await lineBills("description", words)) : null;
  if (!search) return (bill: { id: string }) => !!wordBills?.has(bill.id);

  const [suppliers, animals] = await Promise.all([
    allRows<{ id: string; name: string }>((from, to) => supabase.from("suppliers").select("id, name").order("id").range(from, to)),
    supabase.rpc("bill_animal_picker"),
  ]);
  if (animals.error) throw new Error(animals.error.message);
  const supplierIds = new Set(matchingIds(suppliers, search));
  const found = await Promise.all([
    lineBills("description", search),
    lineBills("kind_id", matchingKindIds(kinds, search)),
    lineBills("resident_id", matchingIds((animals.data ?? []) as { id: string }[], search)),
  ]);
  const hits = new Set(found.flat());
  return (bill: { id: string; invoice_number: string | null; supplier_id: string | null }) =>
    (!wordBills || wordBills.has(bill.id)) && billMatches(bill, search, supplierIds, hits);
}

export async function loadListExtras(supabase: Supabase, bills: ListBill[], locale: Locale) {
  const ids = bills.map((x) => x.id);
  const none: Result<never> = { data: [], error: null };
  const [suppliers, residentsResult, kindsResult, files] = await Promise.all([
    allRows<{ id: string; name: string }>((from, to) => supabase.from("suppliers").select("id, name").order("name").order("id").range(from, to)),
    loadBillAnimals(supabase, locale),
    supabase.from("bill_kinds").select("id, label, labels").returns<{ id: string; label: string; labels: Labels }[]>(),
    ids.length ? supabase.from("attachments").select("owner_id, purpose").eq("owner_type", "bill").in("owner_id", ids).returns<{ owner_id: string; purpose: string }[]>() : none,
  ]);
  // A payment slip (0542) is proof the money left, not the receipt.
  const hasReceipt = new Set((files.data ?? []).filter((a) => a.purpose !== "payment_slip").map((a) => a.owner_id));
  const hasSlip = new Set((files.data ?? []).filter((a) => a.purpose === "payment_slip").map((a) => a.owner_id));

  // #bphfl t1: the invoice filed on a vet visit the bill's lines name counts as the bill's receipt.
  const visitsOf = (x: ListBill) => x.bill_lines.map((l) => l.clinic_visit_id).filter((v): v is string => !!v);
  const unfiled = bills.filter((x) => !hasReceipt.has(x.id));
  const visitIds = [...new Set(unfiled.flatMap(visitsOf))];
  const onVisits: Result<{ owner_id: string }> = visitIds.length
    ? await supabase.from("attachments").select("owner_id").eq("owner_type", "clinic_visit").eq("purpose", "bill").in("owner_id", visitIds).returns<{ owner_id: string }[]>()
    : none;
  const visitsWithBill = new Set((onVisits.data ?? []).map((a) => a.owner_id));
  for (const x of unfiled) if (visitsOf(x).some((v) => visitsWithBill.has(v))) hasReceipt.add(x.id);

  // A page held while Drive is disconnected (0586) is a receipt we have (#nodoc t52); not asked while storage works.
  const { usable, unknown } = await photoStorage();
  const held = await heldPagesByBill(
    bills.filter((x) => !hasReceipt.has(x.id)).map((x) => x.id),
    usable && !unknown,
    async (id) => (await supabase.rpc("record_files_waiting", { p_owner_type: "bill", p_owner_id: id })).data as number | null,
  );
  for (const id of held.keys()) hasReceipt.add(id);

  return {
    suppliers,
    residents: residentsResult.residents,
    supplierName: new Map(suppliers.map((s) => [s.id, s.name])),
    kindName: new Map((kindsResult.data ?? []).map((k) => [k.id, labelOr(k.labels, "label", locale, k.label)])),
    hasReceipt,
    hasSlip,
    // A failed read must not show as "no receipt" without saying so.
    error: await dbErrorTextOrNull("bills.list.rows", residentsResult.error ?? kindsResult.error ?? files.error ?? onVisits.error),
  };
}
