import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { shelterMidnight, todayIso } from "@/lib/format";
import { wantsEvent } from "./calendar-change";
import { getAppEnv } from "@/lib/app-env";
import { buildCalendarEvent, calendarEventIdFor } from "./calendar-event";
import { envCalendarConfigured, type CalendarCreds, type CalendarResolution } from "@/lib/google/shelter-calendar-decide";
import { resolveShelterCalendar } from "@/lib/google/shelter-calendar-credentials";

/**
 * Vet visits into the shelter's Google Calendar, one event per visit
 * (docs/decisions/2026-10-16-vet-calendar-one-event-per-visit.md).
 *
 * THE RULE THIS FILE EXISTS TO KEEP: Google can never lose or block a booking. Every caller saves the
 * visit first and calls this afterwards, never inside the same transaction, and nothing here throws.
 * A failure is written on the visit (`calendar_error`) and the visit stays out of date, so the Worker's
 * 15-minute sweep (src/app/api/calendar/sweep/route.ts) tries again, and so does the Retry button.
 *
 * Rebuilt from the database, never edited by difference: a visit's event is whatever the visit says
 * now. The database trigger of 0207 marks a visit out of date whenever it changes, by any route (the
 * booking function, the edit form, an audit undo), so a path nobody remembered still gets picked up.
 *
 * Talks to the Calendar REST API with plain fetch for the same reason drive.ts does. It has its own
 * refresh token so a calendar fault can never stop photo uploads.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars";
/** How many visits one sweep handles; the rest wait for the next. */
const SWEEP_BATCH = 40;

/**
 * Which calendar a shelter reads and writes, or why none: the one question every reader asks (the poll, the import,
 * the status tile, the confirm list). Never throws; anything unreadable is "not_configured", which REFUSES (#calsh).
 */
export async function shelterCalendar(shelterId: string | null): Promise<CalendarResolution> {
  if (!shelterId) return { state: "not_configured" };
  try {
    return await resolveShelterCalendar(shelterId);
  } catch {
    return { state: "not_configured" };
  }
}

/** Whether this shelter's calendar is set up (a complete row, or the fallback shelter's environment). */
export async function shelterCalendarOn(shelterId: string | null): Promise<boolean> {
  return (await shelterCalendar(shelterId)).state === "configured";
}

const cached = new Map<string, { value: string; expiresAt: number }>();

export async function errorText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } | string; error_description?: string };
    if (typeof body.error === "string") return body.error_description ?? body.error;
    return body.error?.message ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

async function accessToken(creds: CalendarCreds): Promise<string> {
  const hit = cached.get(creds.cacheKey);
  if (hit && Date.now() < hit.expiresAt) return hit.value;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Calendar token refresh failed (${res.status}): ${await errorText(res)}`);
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("Calendar token refresh returned no access token.");
  cached.set(creds.cacheKey, { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000 });
  return data.access_token;
}

/** Credentials are REQUIRED: there is no default calendar to fall back to (#calsh). Resolve them with shelterCalendar(). */
export async function calendarFetch(path: string, init: RequestInit, creds: CalendarCreds | null): Promise<Response> {
  if (!creds) throw new Error("The calendar is not configured.");
  const id = encodeURIComponent(creds.calendarId);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await accessToken(creds)}`);
  if (init.body) headers.set("Content-Type", "application/json; charset=UTF-8");
  return fetch(`${CALENDAR_API}/${id}${path}`, { ...init, headers, signal: AbortSignal.timeout(10_000) });
}

type Row = {
  id: string;
  shelter_id: string | null;
  resident_id: string;
  appointment_date: string;
  reason: string | null;
  status: string;
  archived_at: string | null;
  calendar_event_id: string | null;
  calendar_synced_at: string | null;
  calendar_out_of_date_at: string | null;
  residents: { name: string } | null;
  clinics: { name: string } | null;
};

const COLUMNS =
  "id, shelter_id, resident_id, appointment_date, reason, status, archived_at, calendar_event_id, calendar_synced_at, calendar_out_of_date_at, residents(name), clinics:suppliers(name)";

export type SyncOutcome = "created" | "updated" | "deleted" | "unchanged" | "failed" | "off";

/** `unsaved`: the database refused the write, so the visit comes back next sweep. Reported apart from a Google failure (#stkjb). */
type RowOutcome = SyncOutcome | "unsaved";

/** Whether this visit should have an event: the rule is in calendar-change.ts (past and completed visits keep theirs). */
function rowWantsEvent(row: Row): boolean {
  return wantsEvent(
    { status: row.status, archived_at: row.archived_at, hasEvent: Boolean(row.calendar_event_id), hasNames: Boolean(row.residents) },
    todayIso(new Date(row.appointment_date).getTime()),
    todayIso(),
  );
}

function isPending(r: Pick<Row, "calendar_synced_at" | "calendar_out_of_date_at">): boolean {
  return !r.calendar_synced_at || (r.calendar_out_of_date_at !== null && r.calendar_out_of_date_at > r.calendar_synced_at);
}

/** What the app records after its own write, so the poll can tell its own change from the Director's. */
async function stamp(res: Response): Promise<Record<string, string | null>> {
  try {
    const e = (await res.json()) as { id?: string; etag?: string; updated?: string };
    return { calendar_etag: e.etag ?? null, calendar_event_updated_at: e.updated ?? null };
  } catch {
    return {};
  }
}

/**
 * CR-37: a successful sync clears calendar_out_of_date_at, but only if it still holds the value this read saw, so a change
 * made while Google was answering stays out of date. Without it the sweep's 500-oldest window fills with settled rows and a
 * failed visit beyond it is never retried.
 */
async function syncRow(row: Row, origin: string | null, creds: CalendarCreds): Promise<RowOutcome> {
  const outcome = await syncRowInner(row, origin, creds);
  if (outcome === "unsaved") return outcome;
  if (outcome !== "failed" && row.calendar_out_of_date_at) {
    const q = createAdminClient().from("clinic_visits").update({ calendar_out_of_date_at: null }).eq("id", row.id).eq("calendar_out_of_date_at", row.calendar_out_of_date_at);
    if (!(await saved(row.id, row.shelter_id ? q.eq("shelter_id", row.shelter_id) : q.is("shelter_id", null)))) return "unsaved";
  }
  return outcome;
}

/** Supabase returns a refusal instead of throwing it, so every write of this file's is asked (#stkjb). */
async function saved(visitId: string, write: PromiseLike<{ error: { message: string } | null }>): Promise<boolean> {
  try {
    const { error } = await write;
    if (!error) return true;
    console.error(`calendar: visit ${visitId} could not be saved: ${error.message}`);
  } catch (err) {
    console.error(`calendar: visit ${visitId} could not be saved: ${err instanceof Error ? err.message : String(err)}`);
  }
  return false;
}

async function syncRowInner(row: Row, origin: string | null, creds: CalendarCreds): Promise<RowOutcome> {
  const db = createAdminClient();
  // Always this shelter's own calendar: never the default, which is the fallback shelter's.
  const cal = (path: string, init: RequestInit = {}) => calendarFetch(path, init, creds);
  // Stamped with the moment we started, so a change made while Google was answering stays "out of date".
  const startedAt = new Date().toISOString();
  // Fenced to the visit's own shelter (the sweep reads rows of every shelter and syncs each as itself).
  const write = (patch: Record<string, string | null>) => {
    const q = db.from("clinic_visits").update(patch).eq("id", row.id);
    return saved(row.id, row.shelter_id ? q.eq("shelter_id", row.shelter_id) : q.is("shelter_id", null));
  };
  try {
    if (!rowWantsEvent(row)) {
      if (!row.calendar_event_id) {
        return (await write({ calendar_synced_at: startedAt, calendar_error: null })) ? "unchanged" : "unsaved";
      }
      const res = await cal(`/events/${encodeURIComponent(row.calendar_event_id)}`, { method: "DELETE" });
      // Already gone (404/410) is the outcome we wanted.
      if (!res.ok && res.status !== 404 && res.status !== 410) {
        throw new Error(`Calendar delete failed (${res.status}): ${await errorText(res)}`);
      }
      return (await write({ calendar_event_id: null, calendar_synced_at: startedAt, calendar_error: null })) ? "deleted" : "unsaved";
    }
    const event = buildCalendarEvent(
      {
        id: row.id,
        residentId: row.resident_id,
        residentName: row.residents!.name,
        // No clinic means the visit was done at the shelter (#cvopt); it still gets its calendar entry.
        clinicName: row.clinics?.name ?? "Shelter",
        appointmentDate: row.appointment_date,
        reason: row.reason,
      },
      origin,
      getAppEnv(),
    );
    if (!event) throw new Error("The visit's date could not be read.");
    if (row.calendar_event_id) {
      const res = await cal(`/events/${encodeURIComponent(row.calendar_event_id)}`, {
        method: "PATCH",
        body: JSON.stringify(event),
      });
      if (res.ok) {
        return (await write({ calendar_synced_at: startedAt, calendar_error: null, ...(await stamp(res)) })) ? "updated" : "unsaved";
      }
      // Someone deleted the event by hand: make it again rather than fail for good.
      if (res.status !== 404 && res.status !== 410) {
        throw new Error(`Calendar update failed (${res.status}): ${await errorText(res)}`);
      }
    }
    // The id is ours, derived from the visit (calendar-event.ts): two writers racing, or a create whose
    // id never got saved, meet a 409 here instead of making a second event.
    const eventId = calendarEventIdFor(row.id, getAppEnv());
    let res = await cal("/events", { method: "POST", body: JSON.stringify({ ...event, id: eventId }) });
    if (res.status === 409) {
      // The visit already has its event (made a moment ago by another writer, or deleted by hand: Google
      // keeps a deleted event's id, so this also brings it back). Bring it up to date and claim it.
      res = await cal(`/events/${eventId}`, { method: "PATCH", body: JSON.stringify({ ...event, status: "confirmed" }) });
    }
    if (!res.ok) throw new Error(`Calendar create failed (${res.status}): ${await errorText(res)}`);
    const created = (await res.json()) as { id?: string; etag?: string; updated?: string };
    if (!created.id) throw new Error("Calendar create returned no event id.");
    const kept = await write({
      calendar_event_id: created.id,
      calendar_synced_at: startedAt,
      calendar_error: null,
      calendar_etag: created.etag ?? null,
      calendar_event_updated_at: created.updated ?? null,
    });
    return kept ? "created" : "unsaved";
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
    return (await write({ calendar_error: message })) ? "failed" : "unsaved";
  }
}

/** Sync one visit now. Never throws; "off" when this shelter's calendar is not set up (nothing is marked, so switching it on picks everything up). */
export async function syncVisitToCalendar(visitId: string, origin: string | null): Promise<SyncOutcome> {
  let shelterId: string | null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return "failed";
  }
  if (!shelterId) return "unchanged";
  try {
    const resolved = await resolveShelterCalendar(shelterId);
    if (resolved.state !== "configured") return "off";
    const { data } = await createAdminClient()
      .from("clinic_visits")
      .select(COLUMNS)
      .eq("id", visitId)
      .eq("shelter_id", shelterId)
      .limit(1)
      .returns<Row[]>();
    const outcome = data?.[0] ? await syncRow(data[0], origin, resolved.creds) : "unchanged";
    return outcome === "unsaved" ? "failed" : outcome;
  } catch {
    return "failed";
  }
}

export const CALENDAR_OFF_NOTE = "The calendar is not switched on in this app, so this visit has not been sent.";

/**
 * "No error" used to mean both "all well" and "the calendar is not switched on here". Say the second one
 * on the visits it affects, so a booking that silently went nowhere shows why. Only calendar columns are
 * written, which the 0207 trigger does not treat as a change. Cleared by the next successful sync.
 * Fenced to the given visits (one shelter's): a refused shelter is marked, nobody else.
 */
async function markCalendarOff(db: ReturnType<typeof createAdminClient>, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    await db.from("clinic_visits").update({ calendar_error: CALENDAR_OFF_NOTE }).in("id", ids).is("calendar_error", null);
  } catch {
    // a note that cannot be written is not a reason to fail a booking
  }
}

export type SweepResult = { configured: boolean; synced: number; failed: number; remaining: number; budgetStopped?: true; unsaved?: number };

/**
 * The most subrequests syncRow can make for one visit: a token refresh, the create, the PATCH after a 409, and the
 * visit's own write. A property of syncRow's code, not of any shelter's data; change it with syncRow.
 */
export const ROW_MAX_SUBREQUESTS = 4;

/** Whether the caller's subrequest budget covers `n` more. A person's own request has no budget. */
export type SweepBudget = { canAfford: (n: number) => boolean };
const UNLIMITED: SweepBudget = { canAfford: () => true };

async function writeRowError(db: ReturnType<typeof createAdminClient>, row: Pick<Row, "id" | "shelter_id">, message: string): Promise<boolean> {
  const q = db.from("clinic_visits").update({ calendar_error: message }).eq("id", row.id);
  return saved(row.id, row.shelter_id ? q.eq("shelter_id", row.shelter_id) : q.is("shelter_id", null));
}

/**
 * Sync everything out of date: visits changed since their event last matched, plus upcoming booked
 * visits never sent (the one-off back-fill when the calendar is switched on; past visits are left
 * alone). Called straight after a booking or edit, and by the Worker's cron as the safety net.
 * EACH VISIT GOES TO ITS OWN SHELTER'S CALENDAR; a shelter with none (and not the fallback shelter) is refused with
 * CALENDAR_OFF_NOTE and nothing is written anywhere (#calsh).
 */
export async function syncPendingVisits(origin: string | null, limit = SWEEP_BATCH, budget: SweepBudget = UNLIMITED): Promise<SweepResult> {
  const db = createAdminClient();
  try {
    const todayStart = shelterMidnight(todayIso()).toISOString();
    const [stale, neverSent] = await Promise.all([
      db
        .from("clinic_visits")
        .select(COLUMNS)
        .not("calendar_out_of_date_at", "is", null)
        .order("calendar_out_of_date_at")
        .limit(500)
        .returns<Row[]>(),
      db
        .from("clinic_visits")
        .select(COLUMNS)
        .is("calendar_synced_at", null)
        .is("calendar_event_id", null)
        .eq("status", "scheduled")
        .is("archived_at", null)
        .gte("appointment_date", todayStart)
        .limit(500)
        .returns<Row[]>(),
    ]);
    const byId = new Map<string, Row>();
    for (const r of [...(stale.data ?? []), ...(neverSent.data ?? [])]) byId.set(r.id, r);
    // A closed shelter keeps no calendar moving: its visits stay as they are, to be sent if it reopens (#clsjb).
    const { data: closed } = await db.from("shelters").select("id").not("archived_at", "is", null);
    const closedIds = new Set((closed ?? []).map((c) => c.id as string));
    const pending = [...byId.values()].filter(isPending).filter((r) => !r.shelter_id || !closedIds.has(r.shelter_id));

    // Resolve each shelter's calendar once. A visit with no shelter has no calendar to go to.
    const resolutions = new Map<string, Promise<CalendarResolution>>();
    const resolveFor = (shelterId: string | null) => {
      if (!shelterId) return Promise.resolve<CalendarResolution>({ state: "not_configured" });
      let r = resolutions.get(shelterId);
      if (!r) resolutions.set(shelterId, (r = resolveShelterCalendar(shelterId)));
      return r;
    };
    const refused: string[] = [];
    const ready: { row: Row; creds: CalendarCreds }[] = [];
    for (const row of pending) {
      let resolved: CalendarResolution;
      try {
        resolved = await resolveFor(row.shelter_id);
      } catch {
        resolved = { state: "not_configured" };
      }
      if (resolved.state === "configured") ready.push({ row, creds: resolved.creds });
      else if (row.status === "scheduled" && !row.calendar_event_id && !row.calendar_synced_at) refused.push(row.id);
    }
    await markCalendarOff(db, refused);
    let synced = 0;
    let failed = 0;
    let unsaved = 0;
    let handled = 0;
    let budgetStopped = false;
    // A calendar whose token will not refresh fails every visit the same way. Asked once per sweep, not once per visit:
    // each failed refresh is a subrequest, and on 2026-11-29 a dead dev token was the first suspect for the cron's budget.
    const deadToken = new Map<string, string>();
    const batch = ready.slice(0, limit);
    for (const { row, creds } of batch) {
      if (!budget.canAfford(ROW_MAX_SUBREQUESTS)) {
        budgetStopped = true;
        break;
      }
      handled += 1;
      const dead = deadToken.get(creds.cacheKey);
      if (dead === undefined) {
        try {
          await accessToken(creds);
        } catch (err) {
          deadToken.set(creds.cacheKey, (err instanceof Error ? err.message : String(err)).slice(0, 500));
        }
      }
      const error = deadToken.get(creds.cacheKey);
      if (error !== undefined) {
        // Recorded on the visit, as syncRow would, so the tile and the Retry button still say why.
        if (!(await writeRowError(db, row, error))) unsaved += 1;
        failed += 1;
        continue;
      }
      const outcome = await syncRow(row, origin, creds);
      if (outcome === "unsaved") unsaved += 1;
      if (outcome === "failed" || outcome === "unsaved") failed += 1;
      else synced += 1;
    }
    return {
      configured: ready.length > 0 || envCalendarConfigured(),
      synced,
      failed,
      remaining: Math.max(0, ready.length - handled),
      ...(budgetStopped ? { budgetStopped: true } : {}),
      ...(unsaved ? { unsaved } : {}),
    };
  } catch {
    return { configured: true, synced: 0, failed: 1, remaining: 0 };
  }
}

/** A visit the tile counts as not yet in the calendar: which one, when, and the last failure if it has one. */
export type PendingVisit = { id: string; appointmentDate: string; residentName: string | null; past: boolean; error: string | null };

export type CalendarStatus =
  | { state: "off" }
  | { state: "fail"; error: string; visits: PendingVisit[]; lastSweepAt: string | null }
  | { state: "ok"; visits: PendingVisit[]; lastSweepAt: string | null };


/** For the System status tile: does the token work, can the calendar be reached, which visits are waiting or failing. For ONE shelter: its own calendar, visits and cursor. */
export async function checkCalendar(shelterId: string | null): Promise<CalendarStatus> {
  const resolved = await shelterCalendar(shelterId);
  if (resolved.state === "not_configured" || !shelterId) return { state: "off" };
  if (resolved.state === "dead") return { state: "fail", error: resolved.error, visits: [], lastSweepAt: null };
  const { data } = await createAdminClient()
    .from("clinic_visits")
    .select("id, appointment_date, calendar_error, calendar_synced_at, calendar_out_of_date_at, residents(name)")
    .eq("shelter_id", shelterId)
    .not("calendar_out_of_date_at", "is", null)
    .order("appointment_date")
    .limit(1000)
    .returns<
      {
        id: string;
        appointment_date: string;
        calendar_error: string | null;
        calendar_synced_at: string | null;
        calendar_out_of_date_at: string;
        residents: { name: string } | null;
      }[]
    >();
  const today = todayIso();
  const visits: PendingVisit[] = (data ?? []).filter(isPending).map((r) => ({
    id: r.id,
    appointmentDate: r.appointment_date,
    residentName: r.residents?.name ?? null,
    past: todayIso(new Date(r.appointment_date).getTime()) < today,
    error: r.calendar_error,
  }));
  // Every sweep polls first and records the run, so this is when the cron last reached the app.
  const { data: state } = await createAdminClient()
    .from("calendar_sync_state")
    .select("last_run_at")
    .eq("shelter_id", shelterId)
    .eq("calendar_id", resolved.creds.calendarId)
    .limit(1)
    .returns<{ last_run_at: string | null }[]>();
  const lastSweepAt = state?.[0]?.last_run_at ?? null;
  try {
    // calendar.events does not allow reading the calendar itself, only its events: list one.
    const res = await calendarFetch("/events?maxResults=1", {}, resolved.creds);
    if (!res.ok) return { state: "fail", error: `Calendar answered ${res.status}: ${await errorText(res)}`, visits, lastSweepAt };
    return { state: "ok", visits, lastSweepAt };
  } catch (err) {
    return { state: "fail", error: err instanceof Error ? err.message : String(err), visits, lastSweepAt };
  }
}
