import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/format";
import { allRowsResult } from "@/lib/bills/export";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type ItemAnimal = { id: string; name: string; thaiName: string | null };
export type ItemPeople = {
  /** Item id → the animals on it today, by name. */
  byItem: Map<string, ItemAnimal[]>;
  /** Distinct animals counted: any medicine, or a diet that is not the standard one. */
  total: number;
  error: string | null;
};

const gone = (status: string | null) => status === "Deceased" || status === "Adopted";

function collect(pairs: { item: string; resident: string }[], who: Map<string, ItemAnimal>) {
  const byItem = new Map<string, Map<string, ItemAnimal>>();
  for (const { item, resident } of pairs) {
    const animal = who.get(resident);
    if (!animal) continue;
    const set = byItem.get(item) ?? new Map<string, ItemAnimal>();
    set.set(resident, animal);
    byItem.set(item, set);
  }
  return new Map([...byItem].map(([k, v]) => [k, [...v.values()].sort((a, b) => a.name.localeCompare(b.name))]));
}

/** Who has a current prescription of each medicine. Asks what the medication list reads (medical.prescriptions). */
export async function loadMedicinePeople(supabase: Supabase): Promise<ItemPeople> {
  const today = todayIso();
  const [rx, residents] = await Promise.all([
    allRowsResult<{ resident_id: string; medication_id: string }>((from, to) =>
      supabase
        .from("prescriptions")
        .select("resident_id, medication_id")
        .is("archived_at", null)
        .lte("start_date", today)
        .or(`end_date.is.null,end_date.gte.${today}`)
        .order("id")
        .range(from, to),
    ),
    allRowsResult<{ id: string; name: string; thai_name: string | null; current_status: string | null }>((from, to) =>
      supabase.from("medication_list_residents").select("id, name, thai_name, current_status").order("id").range(from, to),
    ),
  ]);
  const who = new Map(
    (residents.data ?? []).filter((r) => !gone(r.current_status)).map((r) => [r.id, { id: r.id, name: r.name, thaiName: r.thai_name }]),
  );
  const pairs = (rx.data ?? []).map((r) => ({ item: r.medication_id, resident: r.resident_id }));
  return {
    byItem: collect(pairs, who),
    total: new Set(pairs.filter((p) => who.has(p.resident)).map((p) => p.resident)).size,
    error: await dbErrorTextOrNull("management.item-people", rx.error ?? residents.error),
  };
}

/** Who eats each food today, through the diets that hold it. Asks what the feeding list reads (medical.diet). */
export async function loadFoodPeople(supabase: Supabase): Promise<ItemPeople> {
  const today = todayIso();
  const [rd, lines, diets, residents, placements] = await Promise.all([
    allRowsResult<{ resident_id: string; diet_id: string }>((from, to) =>
      supabase
        .from("resident_diets")
        .select("resident_id, diet_id")
        .lte("start_date", today)
        .or(`end_date.is.null,end_date.gte.${today}`)
        .order("id")
        .range(from, to),
    ),
    supabase.from("diet_ingredients").select("diet_id, diet_type_id").returns<{ diet_id: string; diet_type_id: string }[]>(),
    supabase.from("diets").select("id, is_standard").returns<{ id: string; is_standard: boolean }[]>(),
    allRowsResult<{ id: string; name: string; thai_name: string | null }>((from, to) =>
      supabase.from("residents").select("id, name, thai_name").order("id").range(from, to),
    ),
    allRowsResult<{ id: string; name: string; thai_name: string | null; current_status: string | null }>((from, to) =>
      supabase.from("medication_list_residents").select("id, name, thai_name, current_status").order("id").range(from, to),
    ),
  ]);
  // Names from resident records where the login reads them, else from the placement view; status from the view.
  const who = new Map<string, ItemAnimal>();
  for (const r of [...(residents.data ?? []), ...(placements.data ?? [])]) who.set(r.id, { id: r.id, name: r.name, thaiName: r.thai_name });
  for (const r of placements.data ?? []) if (gone(r.current_status)) who.delete(r.id);

  const standard = new Set((diets.data ?? []).filter((d) => d.is_standard).map((d) => d.id));
  const current = rd.data ?? [];
  const pairs = current.flatMap((r) =>
    (lines.data ?? []).filter((l) => l.diet_id === r.diet_id).map((l) => ({ item: l.diet_type_id, resident: r.resident_id })),
  );
  return {
    byItem: collect(pairs, who),
    total: new Set(current.filter((r) => who.has(r.resident_id) && !standard.has(r.diet_id)).map((r) => r.resident_id)).size,
    error: await dbErrorTextOrNull("management.item-people", rd.error ?? lines.error ?? diets.error),
  };
}
