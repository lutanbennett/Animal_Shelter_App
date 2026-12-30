import { allRowsResult } from "@/lib/bills/export";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";
import { todayIso } from "@/lib/format";
import type { requirePermission } from "@/lib/permissions/require";

type Supabase = Awaited<ReturnType<typeof requirePermission>>["supabase"];
type SpendRow = { supplier_id: string | null; amount?: number | string; total?: number | string };

export const LATEST = 5;

/**
 * What the supplier's hub counts (#mrhub t5). Each loader reads the same source as the page it links to, so the figures
 * agree; the caller asks only the loaders the login's cards open.
 */

/** Expenses (reports.expenses): expense_report() plus the month-only bills, as /management/expenses totals them. */
export async function supplierSpend(supabase: Supabase, supplierId: string) {
  const year = Number(todayIso().slice(0, 4));
  const yearTotal = async (y: number) => {
    const p_from = `${y}-01-01`;
    const p_to = `${y}-12-31`;
    const [days, months] = await Promise.all([
      allRowsResult<never>((from, to) => supabase.rpc("expense_report", { p_from, p_to }).range(from, to)),
      allRowsResult<never>((from, to) => supabase.rpc("expense_month_only", { p_from, p_to }).range(from, to)),
    ]);
    // The database's own sentence is for the log (cause), not the page.
    if (days.error) throw new Error("could not read the expenses", { cause: days.error });
    const rows = [...((days.data ?? []) as SpendRow[]), ...(months.error ? [] : ((months.data ?? []) as SpendRow[]))];
    return rows.filter((r) => r.supplier_id === supplierId).reduce((n, r) => n + Number(r.amount ?? r.total ?? 0), 0);
  };
  const [thisYear, lastYear] = await Promise.all([yearTotal(year), yearTotal(year - 1)]);
  return { year, thisYear, lastYear };
}

type OwedRow = { bill_id: string; bill_date: string | null; bill_period: string | null; amount: number | string; supplier_name: string | null; payee_name: string | null };

/**
 * Bills owed (bills.reimburse): bills at this supplier that a person paid and nobody has repaid yet. bills_owed() names the
 * supplier, not its id; the name is unique per shelter.
 */
export async function supplierOwed(supabase: Supabase, supplierName: string) {
  const { data, error } = await supabase.rpc("bills_owed");
  if (error) throw new Error("could not read the supplier's figures", { cause: error });
  const rows = ((data ?? []) as OwedRow[]).filter((r) => r.supplier_name === supplierName);
  return { rows, total: rows.reduce((n, r) => n + Math.round(Number(r.amount) * 100), 0) / 100 };
}

type Receipt = { id: string; item_kind: string; medication_id: string | null; diet_type_id: string | null; description: string | null; quantity: number | string; unit: string | null; received_at: string };
type Item = { id: string; name: string; labels: Labels };

/** Deliveries (stock.delivery): the newest lines from this supplier, with the item's name as /deliveries shows it. */
export async function supplierDeliveries(supabase: Supabase, supplierId: string, locale: Locale) {
  const [receipts, medications, diets] = await Promise.all([
    supabase
      .from("stock_receipts")
      .select("id, item_kind, medication_id, diet_type_id, description, quantity, unit, received_at")
      .eq("supplier_id", supplierId)
      .order("received_at", { ascending: false })
      .limit(LATEST)
      .returns<Receipt[]>(),
    supabase.from("stock_medications").select("id, name, labels").returns<Item[]>(),
    supabase.from("stock_diet_types").select("id, name, labels").returns<Item[]>(),
  ]);
  const failed = receipts.error ?? medications.error ?? diets.error;
  if (failed) throw new Error("could not read the deliveries", { cause: failed });
  const names = new Map([...(medications.data ?? []), ...(diets.data ?? [])].map((i) => [i.id, labelOr(i.labels, "name", locale, i.name)]));
  return (receipts.data ?? []).map((r) => ({
    ...r,
    name: r.item_kind === "described" ? (r.description ?? "—") : (names.get(r.medication_id ?? r.diet_type_id ?? "") ?? "—"),
  }));
}

type Visit = { id: string; appointment_date: string; status: string; reason: string | null; residents: { name: string | null; resident_code: string | null } | null };

/** Clinic visits (clinics.list, as /clinics/[id]): every live visit booked at this vet, newest first. */
export async function supplierVisits(supabase: Supabase, supplierId: string) {
  const { data, error, count } = await supabase
    .from("clinic_visits")
    .select("id, appointment_date, status, reason, residents(name, resident_code)", { count: "exact" })
    .is("archived_at", null)
    .eq("clinic_id", supplierId)
    .order("appointment_date", { ascending: false })
    .limit(LATEST)
    .returns<Visit[]>();
  if (error) throw new Error("could not read the supplier's figures", { cause: error });
  return { rows: data ?? [], count: count ?? (data ?? []).length };
}
