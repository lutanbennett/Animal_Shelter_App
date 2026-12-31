/**
 * What the database says about each setup step (#onbwz). Read after the page's own guard; nothing is stored.
 * Every read names the acting shelter, the service role seeing all of them. Only a count or a flag leaves this file.
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { loadCardGrants } from "@/lib/permissions/card-grants";
import { checkDriveOnce } from "@/lib/google/drive-check-once";
import { getShelterCalendarStatus } from "@/lib/google/shelter-calendar-status";
import { STEP_KEYS, type Facts, type StepKey, type StepState } from "./steps";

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

/** Reads only the steps asked for (Home asks for the required ones); the rest answer "todo" and are not to be drawn. */
export async function loadSetupFacts(keys: readonly StepKey[] = STEP_KEYS): Promise<Facts> {
  const shelterId = await actingShelterId();
  if (!shelterId) return allTodo();
  const db: Admin = createAdminClient({ shelterId });
  const count = (table: string) => db.from(table).select("*", { count: "exact", head: true }).eq("shelter_id", shelterId);
  const done = (b: boolean): StepState => (b ? "done" : "todo");
  const any = async (query: Parameters<typeof has>[0]) => done(await has(query));

  // Two steps are answered from the shelter's own row; it is read once, and only if one of them is asked.
  let shelterRow: ReturnType<typeof readShelter> | undefined;
  const readShelter = async () => {
    const { data, error } = await db.from("shelters").select("uses_environment_google, sign_in_providers").eq("id", shelterId).maybeSingle();
    if (error) throw new Error(`Setup: ${error.message}`);
    return data;
  };
  const shelter = () => (shelterRow ??= readShelter());

  const readers: Record<StepKey, () => Promise<StepState>> = {
    cards: async () => done(await anyRoleHoldsACard()),
    // A live login on a role that is not Admin: somebody besides the Admin can get in.
    people: () => any(db.from("user_roles").select("user_id, roles!inner(is_admin)", { count: "exact", head: true }).eq("shelter_id", shelterId).is("archived_at", null).eq("roles.is_admin", false)),
    drive: async () => done((await checkDriveOnce()).ok),
    // No calendar row is either "not connected" or the one shelter that runs on the environment's calendar.
    calendar: async () => {
      const [calendar, row] = await Promise.all([getShelterCalendarStatus(), shelter()]);
      return done(calendar ? calendar.connected && calendar.tokenStatus !== "dead" : !!row?.uses_environment_google);
    },
    // The Lifecycle zone and Unassigned enclosure a shelter is born with are protected, so they do not count.
    zones: () => any(count("zones").eq("internal", true).eq("protected", false)),
    enclosures: () => any(count("enclosures").eq("protected", false)),
    map: () => any(count("facility_maps")),
    residents: () => any(count("residents")),
    contacts: () => any(count("contacts")),
    // Any placement beyond the Intake row every resident is born with: a move, foster or adoption someone recorded.
    placements: () => any(count("placement_history").neq("placement_type", "Intake")),
    units: () => any(count("units")),
    medications: () => any(count("medication")),
    immunizations: () => any(count("immunization_types")),
    procedures: () => any(count("procedure_types")),
    bloodTests: () => any(count("blood_test_types")),
    diets: () => any(count("diet_types")),
    // Both switches start on, which is a working answer; there is nothing to tell apart from "chosen".
    stocktaking: async () => "default",
    website: async () => {
      const { data, error } = await db.from("site_content").select("tagline, contact_email, contact_phone, contact_address").eq("shelter_id", shelterId).maybeSingle();
      if (error) throw new Error(`Setup: ${error.message}`);
      return done(Object.values(data ?? {}).some((v) => typeof v === "string" && v.trim() !== ""));
    },
    shop: () => any(count("shop_links")),
    signIn: async () => ((await shelter())?.sign_in_providers ? "done" : "default"),
  };

  const read = await Promise.all(keys.map(async (k) => [k, await readers[k]()] as const));
  return { ...allTodo(), ...Object.fromEntries(read) };
}
