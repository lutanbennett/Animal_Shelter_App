import { createAdminClient } from "@/lib/supabase/admin";
import { send } from "@/lib/status/alerts";
import { adminEmailsOf } from "@/lib/google/shelter-drive-tokens";
import { shelterDayOf } from "@/lib/format";
import { getAppEnv } from "@/lib/app-env";
import { calendarNoticeFooter, cancelledVisitLine } from "./calendar-notice";
import { shelterNamesOf } from "@/lib/shelter-settings";
import { decideChange, isOtherEnvironment } from "./calendar-change";
import { calendarFetch, errorText, shelterCalendar } from "./calendar-sync";
import type { CalendarCreds } from "@/lib/google/shelter-calendar-decide";
import { importNewEvent } from "./calendar-import";
import { alertDeadSignIn, alertRecovered } from "./calendar-dead-alert";
import { isDeadSignIn } from "./calendar-dead-words";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * The calendar's half of the two-way sync: the Worker's 15-minute cron asks Google only for what
 * changed since last time (events.list with a syncToken, kept in calendar_sync_state) and applies it.
 *
 *  - events the app made are the visits' calendar_event_id. Any other new event is offered to calendar-import.ts,
 *    which makes a visit only when the title names exactly one clinic and one live resident per name, and
 *    otherwise leaves it for the confirm list (docs/decisions/2026-10-22-visits-from-google-calendar.md);
 *  - a moved event sets the visit's time to the event's new start; end, title and description edits
 *    are ignored and put back by the app's next sync;
 *  - a deleted event cancels the visit (never deletes it), noted "Cancelled from Google Calendar",
 *    and the admins are told so a slip of the thumb is noticed;
 *  - an event tagged with ANOTHER environment is never acted on: while two systems can see one calendar,
 *    each must leave the other's deletions and moves alone. An event with no tag (made before the tag
 *    existed) is still acted on, because it matched a visit in this database;
 *  - a change that is the app's own (same etag as the one it recorded) is ignored;
 *  - changed in the app AND the calendar since the last sync: the app wins, the calendar is put back
 *    by the sweep, and the clash is left on the visit (calendar_error) for someone to look at;
 *  - the app's own delete read back, and any deletion for a visit whose date has passed, never cancel a visit
 *    (decideChange: "own" / "past"); a past one is flagged in calendar_error instead;
 *  - a completed or already cancelled visit is not changed by a calendar edit.
 * Nothing here throws.
 */

export const CANCELLED_NOTE = "Cancelled from Google Calendar";

type GEvent = {
  id: string;
  status?: string;
  etag?: string;
  extendedProperties?: { private?: { env?: string; visitId?: string } };
  start?: { dateTime?: string; date?: string };
};

type Visit = {
  id: string;
  appointment_date: string;
  status: string;
  notes: string | null;
  calendar_etag: string | null;
  calendar_synced_at: string | null;
  calendar_out_of_date_at: string | null;
  residents: { name: string } | null;
  clinics: { name: string } | null;
};

export type PollResult = {
  configured: boolean;
  moved: number;
  cancelled: number;
  imported: number;
  clashes: number;
  note?: string;
};

const VISIT_COLUMNS =
  "id, appointment_date, status, notes, calendar_etag, calendar_synced_at, calendar_out_of_date_at, residents(name), clinics:suppliers(name)";

const bangkokDay = (iso: string) => shelterDayOf(iso);

function describe(v: Visit): string {
  const when = bangkokDay(v.appointment_date);
  return `${v.clinics?.name ?? "Vet"} - ${v.residents?.name ?? "a resident"} on ${when}`;
}

/** "[DEV] " before the subject, nothing for production, so a test alert never reads as a live one. */
const envPrefix = (env: string) => (env === "production" ? "" : `[${env.toUpperCase()}] `);

/**
 * Mail THIS shelter's admins (#sccs7): the visit was cancelled in its calendar, so it is theirs to notice. Admin is the
 * roles.is_admin flag (adminEmailsOf), never a role's name, and never every shelter's admins at once.
 */
async function tellAdmins(origin: string, shelterId: string, subject: string, compose: (shortName: string) => string): Promise<void> {
  try {
    const to = await adminEmailsOf(shelterId);
    if (!to.length) return;
    const env = getAppEnv();
    subject = `${envPrefix(env)}${subject}`;
    // The cron has no request shelter, so name the shelter whose calendar this is, read once (#g5z6q).
    const names = await shelterNamesOf(shelterId);
    const { shortName } = names;
    const line = compose(shortName);
    const text = `${line}\n\n${calendarNoticeFooter(env, shortName, origin)}`;
    await send({ subject, text, html: `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p><p>${text.split("\n\n")[1]}</p>` }, to, origin, names);
  } catch {
    // the cancellation stands; a mail that cannot go is not a reason to undo it
  }
}

/**
 * The environment an event says it came from. A deleted event usually reaches the poll as just an id and
 * a status, so for those the event is asked for by id; if Google will not say, the answer is "unknown".
 */
async function taggedEnv(event: GEvent, creds: CalendarCreds): Promise<string | undefined> {
  const direct = event.extendedProperties?.private?.env;
  if (direct || event.status !== "cancelled") return direct;
  try {
    const res = await calendarFetch(`/events/${encodeURIComponent(event.id)}`, {}, creds);
    if (!res.ok) return undefined;
    return ((await res.json()) as GEvent).extendedProperties?.private?.env;
  } catch {
    return undefined;
  }
}

async function apply(event: GEvent, shelterId: string, creds: CalendarCreds, origin: string | null, result: PollResult): Promise<void> {
  const db = createAdminClient();
  // Only THIS shelter's visits: an event id from one shelter's calendar never touches another shelter's visit.
  const { data } = await db
    .from("clinic_visits")
    .select(VISIT_COLUMNS)
    .eq("shelter_id", shelterId)
    .eq("calendar_event_id", event.id)
    .limit(1)
    .returns<Visit[]>();
  const visit = data?.[0];
  if (!visit) {
    // Not an event the app made: the Director's own entry, if it reads as one clear visit.
    if (await importNewEvent(event, origin, shelterId)) result.imported += 1;
    return;
  }
  const tagged = await taggedEnv(event, creds);
  if (isOtherEnvironment(tagged, getAppEnv())) return; // another system's event: not ours to cancel or move
  const decision = decideChange(event, visit);
  if (decision === "ignore" || decision === "own") return;
  if (decision === "past") {
    // A past visit cannot be called off from the calendar: leave it scheduled and flag it for a person.
    result.clashes += 1;
    await db
      .from("clinic_visits")
      .update({ calendar_error: "The event for this past visit was deleted in Google Calendar; the visit was left as it is." })
      .eq("id", visit.id);
    return;
  }
  if (decision === "clash") {
    result.clashes += 1;
    await db
      .from("clinic_visits")
      .update({ calendar_error: "Changed in the app and in Google Calendar; the app's version was kept." })
      .eq("id", visit.id);
    return;
  }
  if (decision === "cancel") {
    const notes = [visit.notes, CANCELLED_NOTE].filter(Boolean).join("\n");
    const { error } = await db
      .from("clinic_visits")
      .update({ status: "cancelled", notes, cancel_reason: CANCELLED_NOTE, calendar_changed_at: new Date().toISOString(), calendar_change_kind: "cancelled", calendar_event_id: null, calendar_etag: null })
      .eq("id", visit.id);
    if (error) return;
    result.cancelled += 1;
    if (origin) {
      const what = describe(visit);
      await tellAdmins(origin, shelterId, `Vet visit cancelled in the calendar: ${what}`, (shortName) => cancelledVisitLine(what, shortName));
    }
    return;
  }
  const { error } = await db
    .from("clinic_visits")
    .update({ appointment_date: new Date(event.start!.dateTime!).toISOString(), calendar_changed_at: new Date().toISOString(), calendar_change_kind: "moved" })
    .eq("id", visit.id);
  if (error) {
    // e.g. 0107: a visit with prescriptions linked cannot move past today.
    result.clashes += 1;
    await db.from("clinic_visits").update({ calendar_error: `Moved in Google Calendar but not applied: ${await dbErrorText("clinics.calendar-poll", error)}`.slice(0, 500) }).eq("id", visit.id);
    return;
  }
  result.moved += 1;
}

/**
 * The poll visits EVERY shelter, each with its own credentials and its own cursor (calendar_sync_state, one row per shelter's
 * calendar). A shelter with no calendar of its own is skipped, never polled through another's (#calsh); the fallback shelter
 * keeps the environment's calendar. One shelter failing never stops the next.
 */
export async function pollCalendarChanges(origin: string | null): Promise<PollResult> {
  const total: PollResult = { configured: false, moved: 0, cancelled: 0, imported: 0, clashes: 0 };
  let shelters: { id: string }[] = [];
  try {
    // A closed (archived) shelter is switched off, not deleted: its calendar is not polled until it is reopened (0428).
    const { data } = await createAdminClient().from("shelters").select("id").is("archived_at", null).returns<{ id: string }[]>();
    shelters = data ?? [];
  } catch {
    total.note = "Could not list the shelters.";
    return total;
  }
  const notes: string[] = [];
  for (const { id } of shelters) {
    const resolved = await shelterCalendar(id);
    if (resolved.state !== "configured") continue;
    const r = await pollShelterCalendar(id, resolved.creds, origin);
    total.configured = true;
    total.moved += r.moved;
    total.cancelled += r.cancelled;
    total.imported += r.imported;
    total.clashes += r.clashes;
    if (r.note) notes.push(r.note);
  }
  if (notes.length) total.note = notes.join(" | ");
  return total;
}

/** The Google account a connected shelter's calendar was signed in with, so the dead-sign-in mail can name it (#rcwrg). */
async function calendarAccountEmail(db: ReturnType<typeof createAdminClient>, shelterId: string): Promise<string | null> {
  const { data } = await db.from("shelter_calendar_credentials").select("calendar_account_email").eq("shelter_id", shelterId).maybeSingle<{ calendar_account_email: string | null }>();
  return data?.calendar_account_email ?? null;
}

/**
 * Keeps the name Settings shows (0500) current from the poll's own events.list answer, whose `summary` is the calendar's name: no extra
 * call to Google, and a calendar connected before names were stored gets one on the next run. Writes only when it differs. A shelter on
 * the environment's calendar has no row, so nothing matches. A failure here never fails the poll.
 */
async function keepCalendarName(db: ReturnType<typeof createAdminClient>, shelterId: string, calendarId: string, name: string): Promise<void> {
  const row = () => db.from("shelter_calendar_credentials");
  const { data } = await row().select("calendar_name").eq("shelter_id", shelterId).eq("calendar_id", calendarId).maybeSingle<{ calendar_name: string | null }>();
  if (data && data.calendar_name !== name) await row().update({ calendar_name: name }).eq("shelter_id", shelterId).eq("calendar_id", calendarId);
}

/** One shelter's poll: its calendar, its cursor, its visits. The cursor row names the shelter explicitly (a service-role run has no request shelter). */
export async function pollShelterCalendar(shelterId: string, creds: CalendarCreds, origin: string | null): Promise<PollResult> {
  const result: PollResult = { configured: true, moved: 0, cancelled: 0, imported: 0, clashes: 0 };
  const db = createAdminClient();
  const calendarId = creds.calendarId;
  const now = new Date().toISOString();
  // #9mln7: whether this calendar's admins were already told its Google sign-in stopped working (0459). Read with the cursor below.
  let deadAlertedAt: string | null = null;
  const fail = async (message: string) => {
    // A sign-in Google will never accept again is mailed once (calendar-dead-alert.ts); any other failure mails nobody.
    const stamp = isDeadSignIn(message) && !deadAlertedAt ? await alertDeadSignIn({ shelterId, source: creds.source, origin, accountEmail: () => calendarAccountEmail(db, shelterId) }).catch(() => undefined) : undefined;
    await db.from("calendar_sync_state").upsert({ calendar_id: calendarId, shelter_id: shelterId, last_run_at: now, last_error: message.slice(0, 500), ...(stamp ? { dead_alerted_at: stamp } : {}) });
    result.note = message;
    return result;
  };
  try {
    const { data: state } = await db
      .from("calendar_sync_state")
      .select("sync_token, dead_alerted_at")
      .eq("shelter_id", shelterId)
      .eq("calendar_id", calendarId)
      .limit(1)
      .returns<{ sync_token: string | null; dead_alerted_at: string | null }[]>();
    const token = state?.[0]?.sync_token ?? null;
    deadAlertedAt = state?.[0]?.dead_alerted_at ?? null;
    // First run (or an expired token): read everything once to get a token, applying nothing.
    const baseline = !token;
    let pageToken: string | null = null;
    let nextSync: string | null = null;
    for (let page = 0; page < 20; page += 1) {
      const qs = new URLSearchParams({ maxResults: "250", singleEvents: "false" });
      if (token) qs.set("syncToken", token);
      if (pageToken) qs.set("pageToken", pageToken);
      const res = await calendarFetch(`/events?${qs}`, {}, creds);
      if (res.status === 410) {
        await db.from("calendar_sync_state").upsert({ calendar_id: calendarId, shelter_id: shelterId, sync_token: null, last_run_at: now });
        result.note = "Sync token expired; will re-baseline next run.";
        return result;
      }
      if (!res.ok) return await fail(`Calendar poll failed (${res.status}): ${await errorText(res)}`);
      const body = (await res.json()) as { summary?: string; items?: GEvent[]; nextPageToken?: string; nextSyncToken?: string };
      const name = body.summary?.trim();
      if (page === 0 && name) await keepCalendarName(db, shelterId, calendarId, name).catch(() => undefined);
      if (!baseline) for (const event of body.items ?? []) await apply(event, shelterId, creds, origin, result);
      pageToken = body.nextPageToken ?? null;
      if (!pageToken) {
        nextSync = body.nextSyncToken ?? null;
        break;
      }
    }
    if (!nextSync) return await fail("Calendar poll ended without a sync token.");
    // The sign-in works again: say so once, and clear the stamp only when that was said (or there was nobody to say it to).
    const recovered = deadAlertedAt ? await alertRecovered({ shelterId, source: creds.source, origin }).catch(() => false) : false;
    await db
      .from("calendar_sync_state")
      .upsert({ calendar_id: calendarId, shelter_id: shelterId, sync_token: nextSync, last_run_at: now, last_ok_at: now, last_error: null, ...(recovered ? { dead_alerted_at: null } : {}) });
    return result;
  } catch (err) {
    return await fail(err instanceof Error ? err.message : String(err));
  }
}
