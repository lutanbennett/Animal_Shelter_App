import { createAdminClient } from "@/lib/supabase/admin";
import { decideCalendar, type CalendarCredentialRow, type CalendarResolution } from "./shelter-calendar-decide";
export { decideCalendar, envCalendarConfigured, type CalendarCreds, type CalendarResolution } from "./shelter-calendar-decide";

const CREDENTIAL_COLUMNS = "shelter_id, calendar_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, token_status, last_error";

/**
 * Every shelter's resolution, read in TWO queries, for the duration of one sweep (#7dicq). The sweep and the poll it
 * runs ask about every open shelter; one by one that was two reads per shelter, so the cron's subrequests grew with the
 * number of shelters (15 open shelters on dev: about 30 reads, most to learn a shelter has no calendar). Null outside a
 * sweep, so every other caller reads fresh. docs/decisions/2026-11-30-cron-subrequest-budget.md
 */
let preloaded: Map<string, Promise<CalendarResolution>> | null = null;

/** Runs `work` with every shelter's calendar resolved up front. If the preload cannot be read, `work` runs unaided. */
export async function withShelterCalendarsPreloaded<T>(work: () => Promise<T>): Promise<T> {
  const previous = preloaded;
  try {
    const db = createAdminClient();
    const [creds, shelters] = await Promise.all([
      db.from("shelter_calendar_credentials").select(CREDENTIAL_COLUMNS).returns<CalendarCredentialRow[]>(),
      db.from("shelters").select("id, uses_environment_google").returns<{ id: string; uses_environment_google: boolean | null }[]>(),
    ]);
    if (!creds.error && !shelters.error) {
      const rows = new Map((creds.data ?? []).map((r) => [r.shelter_id, r]));
      const map = new Map<string, Promise<CalendarResolution>>();
      for (const s of shelters.data ?? []) {
        const resolution = decideCalendar(rows.get(s.id) ?? null, s.uses_environment_google);
        resolution.catch(() => undefined); // a secret that will not decrypt fails only its own shelter, when asked
        map.set(s.id, resolution);
      }
      preloaded = map;
    }
  } catch {
    /* unaided: each shelter is then resolved on its own, as before */
  }
  try {
    return await work();
  } finally {
    preloaded = previous;
  }
}

/**
 * The calendar a given shelter's clinic visits are written to (#calsh, table 0409). Rule, per
 * docs/decisions/2026-11-18-per-shelter-calendar-credentials.md: a shelter with a complete row uses it; the shelter flagged
 * uses_environment_google with no row keeps the environment variables; any other shelter with no row is REFUSED, never routed to the fallback shelter's.
 * Not a permission: it picks which calendar the server writes to.
 */
export async function resolveShelterCalendar(shelterId: string): Promise<CalendarResolution> {
  const hit = preloaded?.get(shelterId);
  if (hit) return hit;
  const db = createAdminClient({ shelterId });
  const { data: row } = await db.from("shelter_calendar_credentials").select(CREDENTIAL_COLUMNS).eq("shelter_id", shelterId).maybeSingle();
  if (row) return decideCalendar(row as CalendarCredentialRow, null);
  const { data: shelter } = await db.from("shelters").select("uses_environment_google").eq("id", shelterId).maybeSingle();
  return decideCalendar(null, shelter?.uses_environment_google as boolean | undefined);
}
