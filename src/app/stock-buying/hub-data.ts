import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";

type Supabase = Awaited<ReturnType<typeof createClient>>;

type CountRow = { id: string; stock_counted_at: string | null };

/** The latest count of one kind, from the view the stocktake sheet reads, in one go with how many were never counted. */
async function lastCount(supabase: Supabase, view: "stock_medications" | "stock_diet_types") {
  const { data, error } = await supabase.from(view).select("id, stock_counted_at").returns<CountRow[]>();
  if (error) throw new Error("could not read the counts", { cause: error });
  const rows = data ?? [];
  const times = rows.flatMap((r) => (r.stock_counted_at ? [r.stock_counted_at] : []));
  return {
    // Compared as instants: the text form need not sort.
    last: times.reduce<string | null>((max, x) => (!max || Date.parse(x) > Date.parse(max) ? x : max), null),
    uncounted: rows.length - times.length,
    total: rows.length,
  };
}

export async function lastCounts(supabase: Supabase, switches: { medical: boolean; food: boolean }) {
  const [medication, diet] = await Promise.all([
    switches.medical ? lastCount(supabase, "stock_medications") : null,
    switches.food ? lastCount(supabase, "stock_diet_types") : null,
  ]);
  return { medication, diet };
}

/** The newest delivery lines, named as /deliveries names them. */
export async function latestDeliveries(supabase: Supabase, locale: Locale) {
  const [receipts, medications, diets, suppliers] = await Promise.all([
    supabase
      .from("stock_receipts")
      .select("id, item_kind, medication_id, diet_type_id, description, quantity, unit, received_at, supplier_id")
      .order("received_at", { ascending: false })
      .limit(5)
      .returns<
        { id: string; item_kind: "medication" | "diet_type" | "described"; medication_id: string | null; diet_type_id: string | null; description: string | null; quantity: number | string; unit: string | null; received_at: string; supplier_id: string | null }[]
      >(),
    supabase.from("stock_medications").select("id, name, labels").returns<{ id: string; name: string; labels: Labels }[]>(),
    supabase.from("stock_diet_types").select("id, name, labels").returns<{ id: string; name: string; labels: Labels }[]>(),
    supabase.from("suppliers").select("id, name").returns<{ id: string; name: string }[]>(),
  ]);
  const failed = receipts.error ?? medications.error ?? diets.error ?? suppliers.error;
  if (failed) throw new Error("could not read the deliveries", { cause: failed });
  const names = new Map([...(medications.data ?? []), ...(diets.data ?? [])].map((i) => [i.id, labelOr(i.labels, "name", locale, i.name)]));
  const supplierNames = new Map((suppliers.data ?? []).map((s) => [s.id, s.name]));
  return (receipts.data ?? []).map((r) => ({
    ...r,
    name: r.item_kind === "described" ? (r.description ?? "—") : (names.get(r.medication_id ?? r.diet_type_id ?? "") ?? "—"),
    supplier: r.supplier_id ? (supplierNames.get(r.supplier_id) ?? null) : null,
  }));
}
