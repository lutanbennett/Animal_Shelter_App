import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * What the diet pages need to know about the resident: the display name,
 * the size (for the quantity hint).
 */
export async function loadDietResident(supabase: Supabase, residentId: string) {
  const residentResult = await supabase
      .from("residents")
      .select("id, name, thai_name, size")
      .eq("id", residentId)
      .limit(1)
      .returns<{ id: string; name: string; thai_name: string | null; size: string | null }[]>();
  const resident = residentResult.data?.[0];
  if (!resident) return null;
  return {
    ...resident,
    displayName: resident.thai_name ? `${resident.name} (${resident.thai_name})` : resident.name,
  };
}
