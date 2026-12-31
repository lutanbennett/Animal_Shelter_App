import "server-only";
import { todayIso } from "@/lib/format";
import type { createClient } from "@/lib/supabase/server";
import { can, type Permissions } from "@/lib/permissions/can";
import type { Catalogue } from "./sheets";
import { dbErrorText } from "@/lib/db-error-text";

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * What the shelter has loaded so far, read under the login's own session (never a service role), so a sheet is checked against
 * exactly what that login can see. Contacts and diets come from the views the app's own pickers use.
 */
export async function loadImportCatalogue(supabase: Db, perms: Permissions | null): Promise<Catalogue | { error: string }> {
  const [zones, enclosures, contacts, diets, residents] = await Promise.all([
    supabase.from("zones").select("id, name, protected").returns<{ id: string; name: string; protected: boolean }[]>(),
    supabase.from("enclosures").select("id, name, zone_id, protected, zones(name)").returns<{ id: string; name: string; zone_id: string; protected: boolean; zones: { name: string } | null }[]>(),
    supabase.from("picker_contacts").select("id, name, type").is("archived_at", null).returns<{ id: string; name: string; type: string }[]>(),
    supabase.from("picker_diets").select("id, name, is_standard").returns<{ id: string; name: string; is_standard: boolean }[]>(),
    supabase.from("residents").select("id, name, intake_date").returns<{ id: string; name: string; intake_date: string | null }[]>(),
  ]);
  for (const r of [zones, enclosures, contacts, diets, residents]) if (r.error) return { error: await dbErrorText("onboarding.import.load", r.error) };
  return {
    zones: zones.data ?? [],
    enclosures: (enclosures.data ?? []).map((e) => ({ id: e.id, name: e.name, zoneId: e.zone_id, zoneName: e.zones?.name ?? "", protected: e.protected })),
    residents: (residents.data ?? []).map((r) => ({ id: r.id, name: r.name, intakeDate: r.intake_date })),
    contacts: contacts.data ?? [],
    diets: (diets.data ?? []).map((d) => ({ id: d.id, name: d.name, isStandard: d.is_standard })),
    may: { move: can(perms, "placement.move"), rehome: can(perms, "placement.rehome") },
  };
}

/** The date a file's "today" is measured from: Bangkok's, since a shelter in Chiang Mai is a day ahead of UTC at midnight. */
export function bangkokToday(now = new Date()): string {
  return todayIso(now);
}
