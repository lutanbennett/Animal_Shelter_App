/**
 * What the database says about each setup step (#onbwz). Read after the page's own guard; nothing is stored.
 * Every read names the acting shelter, the service role seeing all of them. Only a count or a flag leaves this file.
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { loadCardGrants } from "@/lib/permissions/card-grants";
import { checkDriveConnection } from "@/lib/google/drive";
import { getShelterCalendarStatus } from "@/lib/google/shelter-calendar-status";
import { STEP_KEYS, type Facts, type StepState } from "./steps";

type Admin = ReturnType<typeof createAdminClient>;

const allTodo = (): Facts => Object.fromEntries(STEP_KEYS.map((k) => [k, "todo"])) as Facts;

/** The shared card catalogue's "also gives" lines for the proposal (card_grants has no shelter). */
export async function loadProposalGrants() {
  return loadCardGrants(createAdminClient());
}

/** Whether any role in the shelter holds a card: until one does, only Admin can do anything. */
export async function anyRoleHoldsACard(): Promise<boolean> {
  const shelterId = await actingShelterId();
  if (!shelterId) return false;
  return has(createAdminClient({ shelterId }).from("role_cards").select("card", { count: "exact", head: true }).eq("shelter_id", shelterId));
}

async function has(query: PromiseLike<{ count: number | null; error: { message: string } | null }>): Promise<boolean> {
  const { count, error } = await query;
  // A failed read must not look like "nothing set up yet".
  if (error) throw new Error(`Setup: ${error.message}`);
  return (count ?? 0) > 0;
}

export async function loadSetupFacts(): Promise<Facts> {
  const shelterId = await actingShelterId();
  if (!shelterId) return allTodo();
  const db: Admin = createAdminClient({ shelterId });
  const count = (table: string) => db.from(table).select("*", { count: "exact", head: true }).eq("shelter_id", shelterId);
  const done = (b: boolean): StepState => (b ? "done" : "todo");

  const [cards, people, shelter, drive, calendar, zones, enclosures, map, residents, contacts, placements, units, medications, immunizations, procedures, bloodTests, diets, site, shop] = await Promise.all([
    anyRoleHoldsACard(),
    // A live login on a role that is not Admin: somebody besides the Admin can get in.
    has(db.from("user_roles").select("user_id, roles!inner(is_admin)", { count: "exact", head: true }).eq("shelter_id", shelterId).is("archived_at", null).eq("roles.is_admin", false)),
    db.from("shelters").select("uses_environment_google, sign_in_providers").eq("id", shelterId).maybeSingle(),
    checkDriveConnection(),
    getShelterCalendarStatus(),
    // The Lifecycle zone and Unassigned enclosure a shelter is born with are protected, so they do not count.
    has(count("zones").eq("internal", true).eq("protected", false)),
    has(count("enclosures").eq("protected", false)),
    has(count("facility_maps")),
    has(count("residents")),
    has(count("contacts")),
    // Any placement beyond the Intake row every resident is born with: a move, foster or adoption someone recorded.
    has(count("placement_history").neq("placement_type", "Intake")),
    has(count("units")),
    has(count("medication")),
    has(count("immunization_types")),
    has(count("procedure_types")),
    has(count("blood_test_types")),
    has(count("diet_types")),
    db.from("site_content").select("tagline, contact_email, contact_phone, contact_address").eq("shelter_id", shelterId).maybeSingle(),
    has(count("shop_links")),
  ]);
  if (shelter.error) throw new Error(`Setup: ${shelter.error.message}`);
  if (site.error) throw new Error(`Setup: ${site.error.message}`);

  // No calendar row is either "not connected" or the one shelter that runs on the environment's calendar.
  const calendarOk = calendar ? calendar.connected && calendar.tokenStatus !== "dead" : !!shelter.data?.uses_environment_google;
  const words = Object.values(site.data ?? {}).some((v) => typeof v === "string" && v.trim() !== "");

  return {
    cards: done(cards),
    people: done(people),
    drive: done(drive.ok),
    calendar: done(calendarOk),
    zones: done(zones),
    enclosures: done(enclosures),
    map: done(map),
    residents: done(residents),
    contacts: done(contacts),
    placements: done(placements),
    units: done(units),
    medications: done(medications),
    immunizations: done(immunizations),
    procedures: done(procedures),
    bloodTests: done(bloodTests),
    diets: done(diets),
    // Both switches start on, which is a working answer; there is nothing to tell apart from "chosen".
    stocktaking: "default",
    website: done(words),
    shop: done(shop),
    signIn: shelter.data?.sign_in_providers ? "done" : "default",
  };
}
