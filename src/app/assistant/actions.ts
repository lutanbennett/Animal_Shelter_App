"use server";

import { revalidatePath } from "next/cache";
import { runWriteAction, unexpectedFailure, type WriteMessages } from "@/lib/action-result";
import { databaseText } from "@/lib/assistant/refusal";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { moveResidentToEnclosure } from "@/lib/placements/move";
import {
  returnResidentFromHospital,
  sendResidentToHospital,
} from "@/lib/placements/hospital";
import { recordWeight } from "@/lib/weight/record";
import { recordResidentDeath } from "@/lib/placements/deceased";
import { writeImmunizations } from "@/lib/immunizations/record";
import { getLocale } from "@/lib/i18n/get-locale";
import { recordPrescription } from "@/lib/prescriptions/record";
import {
  rehomeResident,
  returnResidentToShelter,
  type RehomeKind,
} from "@/lib/placements/rehome";
import { archiveDeceasedResident } from "@/lib/archive/archive-deceased-resident";
import { can } from "@/lib/permissions/can";
import { MAX_MENTIONS, noteWithTags } from "@/lib/assistant/mentions";
import { syncNoteTagPicks } from "@/lib/note-tags/sync";
import { forcedTagFailureCode } from "@/lib/assistant/force-tag-failure";
import type { NoteTag } from "@/lib/note-tags/text";
import { loadPermissions } from "@/lib/permissions/load";
import { logAssistantAction, type AssistantActionStatus } from "@/lib/assistant/audit";
import {
  emptyAssistantContext,
  loadAssistantContext,
  type AssistantContext,
} from "@/lib/assistant/data";
import type { AssistantTrace, Draft, Intent } from "@/lib/assistant/types";
import { syncVisitToCalendar } from "@/lib/clinics/calendar-sync";
import { getSiteOrigin } from "@/lib/site-origin";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * PI FAILOVER (D): `{ ok: false, error }` rather than the bare `{ error }` it
 * was, so a card's Confirm can go through useWriteCall() -- which asks for a
 * result with an `ok` on it. Every call site discriminates on `"error" in
 * result`, which reads the same either way, so nothing else moved.
 */
export type AssistantResult = { ok: false; error: string } | { ok: true; notice?: string };

type Supabase = Awaited<ReturnType<typeof createClient>>;
type T = Awaited<ReturnType<typeof getT>>["t"];

/** The words runWriteAction() needs; the same three for every write here. */
function writeMessages(t: T): WriteMessages {
  return {
    somethingWentWrong: t.common.somethingWentWrong,
    saveUnknown: t.common.saveUnknown,
    reloadToSave: t.common.reloadToSave,
  };
}

/**
 * Stamped into the notes so the hub history shows where a row came from.
 * The demo said "(demo)"; version 1 is the real tool, so it doesn't.
 * Worded in the confirming user's language, as the card previewed it.
 */
function stamp(t: T, request: string) {
  return t.assistant.stamp(request.trim());
}

/** What every write action is handed on top of its own fields. */
type WriteInput<T> = T & {
  /** The request exactly as typed — the audit row keeps it verbatim (0070). */
  request: string;
  /** The draft as the card had it when Confirm was pressed. */
  draft: Draft;
  /** Set when a model interpreted the sentence; absent for the keyword parser. */
  trace?: AssistantTrace;
  /**
   * PI FAILOVER (D): the browser's own id for this save attempt
   * (src/lib/write-requests.ts), from one useWriteCall() per card.
   */
  requestId: string;
  /**
   * Other residents the card still showed at Confirm (mentions.ts). Ids only: the names are read here, under the
   * caller's own session, so a name the browser sent could never end up in a note.
   */
  mentions?: string[];
};

/**
 * Runs one confirmed write and records it, whichever way it went.
 *
 * The check is the assistant's own card, `assistant.record`: whoever holds
 * it may confirm a write, and whoever does not gets the read-only lookups.
 * No role is read here or anywhere below (CLAUDE.md, "Hard-coded security is
 * forbidden"). It sits on top of — never instead of — the checks inside each
 * helper, which are the same ones the pages run and which RLS backs in the
 * database.
 *
 * PI FAILOVER (D), 2026-11-01: this is the ONE place all ten of the panel's
 * writes pass through, so it is the one place that had to learn
 * runWriteAction() — the shared header hosts the panel on every signed-in
 * address, so until these were wrapped no page in the app could go on
 * WRAPPED_WRITE_PATHS at all
 * (docs/decisions/2026-11-01-header-writes-wrapped.md).
 *
 * THE CLAIM IS OUTSIDE EVERYTHING, INCLUDING THE CARD CHECK AND THE AUDIT ROW.
 * That is deliberate: `logAssistantAction` inserts a row on the refusal path
 * too, so a refused confirm is a write like any other, and a replay that
 * re-ran it would leave two audit rows for one press. Inside the body, a
 * replay returns the first attempt's own answer and reaches none of it.
 *
 * `action` is `assistant.<intent>`, one name per write path, so the same id
 * arriving against a different card is refused by claim_write_request()
 * rather than answered with the other path's result.
 */
async function runWrite(
  intent: Intent,
  input: { request: string; draft: Draft; trace?: AssistantTrace; requestId: string; mentions?: string[] },
  write: (supabase: Supabase, t: T, note: string) => Promise<{ error: string } | { ok: true; id: string }>,
  revalidate: () => void,
  resultTable: string,
): Promise<AssistantResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const action = `assistant.${intent}`;

  return runWriteAction<object>(
    action,
    writeMessages(t),
    { id: input.requestId, action, db: supabase },
    async () => {
      if (!can(await loadPermissions(), "assistant.record")) {
        const error = t.assistant.notAuthorized;
        await logAssistantAction(supabase, {
          requestText: input.request,
          intent,
          draft: input.draft,
          status: "confirmed",
          result: error,
          model: input.trace?.model ?? null,
          exchange: input.trace?.exchange ?? null,
        });
        return { ok: false, error };
      }

      // The residents the person left on the card, by id, read under their own session: one the login cannot read
      // is simply not tagged. Whoever may save the note may tag in it (the link policies are the check).
      const subject = "residentId" in input.draft ? input.draft.residentId : null;
      const tags = await mentionedResidents(supabase, input.mentions, subject);
      const note = noteWithTags(stamp(t, input.request), tags.map((tag) => tag.name));

      const result = await write(supabase, t, note);
      let notice: string | undefined;
      if (!("error" in result) && tags.length > 0 && subject) {
        notice = (await linkMentions(supabase, resultTable, subject, note, tags, t)) ?? undefined;
      }

      await logAssistantAction(supabase, {
        requestText: input.request,
        intent,
        draft: input.draft,
        status: "confirmed",
        result: "error" in result ? result.error : "ok",
        resultTable: "error" in result ? null : resultTable,
        resultRowId: "error" in result ? null : result.id || null,
        model: input.trace?.model ?? null,
        exchange: input.trace?.exchange ?? null,
      });

      if ("error" in result) {
        const raw = databaseText(result.error);
        if (raw === "refused") return { ok: false, error: t.assistant.cardRefused };
        if (raw === "other") return unexpectedFailure(`assistant.${intent}`, result.error, t.common.somethingWentWrong);
        return { ok: false, error: result.error };
      }
      revalidate();
      return notice ? { ok: true, notice } : { ok: true };
    },
  );
}

/** The mentioned residents' names, from the database; at most MAX_MENTIONS, never the subject. */
async function mentionedResidents(
  supabase: Supabase,
  ids: readonly string[] | undefined,
  subject: string | null,
): Promise<NoteTag[]> {
  const wanted = [...new Set(ids ?? [])].filter((id) => id !== subject).slice(0, MAX_MENTIONS);
  if (wanted.length === 0) return [];
  const { data } = await supabase.from("residents").select("id, name").in("id", wanted).returns<NoteTag[]>();
  const byId = new Map((data ?? []).map((r) => [r.id, r]));
  return wanted.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}

/**
 * Writes the links for the note(s) the write just made. The write helpers do not all hand back a row id, so the
 * rows are found by resident and exact note text, newest first: the ones within 10 seconds of the newest are this
 * write (a vaccine card writes one row per vaccine). A failure leaves the note saved without its links, returns words for the person (so the card can tell them), and says so
 * in the log; the same link policies that guard the forms are what refuse a login that may not tag.
 */
async function linkMentions(
  supabase: Supabase,
  table: string,
  subject: string,
  note: string,
  tags: NoteTag[],
  t: T,
): Promise<string | null> {
  const names = tags.map((tag) => tag.name).join(", ");
  let failure: string | null = null;
  try {
    const { data } = await supabase
      .from(table)
      .select("id, notes, created_at")
      .eq("resident_id", subject)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<{ id: string; notes: string | null; created_at: string }[]>();
    const mine = (data ?? []).filter((row) => row.notes !== null && row.notes.endsWith(note));
    if (mine.length === 0) {
      console.error(`assistant: found no ${table} row to link tags to`);
      return t.assistant.tagsNotLinked(names);
    }
    const newest = new Date(mine[0].created_at).getTime();
    for (const row of mine.filter((r) => newest - new Date(r.created_at).getTime() < 10_000)) {
      const forced = forcedTagFailureCode();
      const result = forced
        ? ({ ok: false, code: forced } as const)
        : await syncNoteTagPicks(
            supabase,
            { table, column: "notes", rowId: row.id, residentId: subject },
            tags,
            row.notes,
          );
      if (!result.ok) {
        console.error(`assistant: tags not linked on ${table} ${row.id} (${result.code})`);
        failure ??= result.code === "42501" ? t.assistant.tagsNotAllowed(names) : t.assistant.tagsNotLinked(names);
      }
    }
  } catch (e) {
    console.error("assistant: tags not linked —", e);
    failure = t.assistant.tagsNotLinked(names);
  }
  return failure;
}

function revalidateResident(residentId: string) {
  revalidatePath("/residents");
  revalidatePath(`/residents/${residentId}`);
}

/**
 * Same helper as /residents/[id]/move, under the caller's own session, so
 * the role rules and RLS apply exactly as they do from the move page.
 */
export async function assistantMove(
  input: WriteInput<{ residentId: string; enclosureId: string; moveDate: string }>,
): Promise<AssistantResult> {
  return runWrite(
    "move",
    input,
    (supabase, t, note) =>
      moveResidentToEnclosure(supabase, t, {
        residentId: input.residentId,
        enclosureId: input.enclosureId,
        moveDate: input.moveDate,
        notes: note,
      }),
    () => {
      revalidateResident(input.residentId);
      revalidatePath(`/residents/${input.residentId}/housing`);
      revalidatePath("/enclosures", "layout");
      revalidatePath("/assistant");
    },
    "placement_history",
  );
}

/**
 * Same RPC as /clinic-visits/new. The instant is built in the browser (the
 * person's own clock), so it is already an ISO timestamp here.
 */
export async function assistantBookClinicVisit(
  input: WriteInput<{
    residentId: string;
    clinicId: string;
    appointmentIso: string;
    reason: string | null;
    doctorName: string | null;
  }>,
): Promise<AssistantResult> {
  return runWrite(
    "clinic",
    input,
    async (supabase, t, note) => {
      if (!input.residentId) return { error: t.vetVisits.errors.selectResident };
      if (!input.clinicId) return { error: t.vetVisits.errors.selectVet };
      const appointment = new Date(input.appointmentIso);
      if (Number.isNaN(appointment.getTime())) {
        return { error: t.vetVisits.errors.invalidDate };
      }

      const { data, error } = await supabase.rpc("schedule_bulk_appointments", {
        p_resident_ids: [input.residentId],
        p_clinic_id: input.clinicId,
        p_appointment_date: appointment.toISOString(),
        p_reason: input.reason?.trim() || null,
        p_notes: note,
        // Mirrors the booking form's default: a visit already in the past
        // is being logged, not scheduled.
        p_status: appointment.getTime() <= Date.now() ? "completed" : "scheduled",
        // As the booking form: trimmed, blank is null, and the database links
        // the name to the clinic's doctor list in the same transaction.
        p_doctor_name: input.doctorName?.trim() || null,
      });
      if (error) return { error: await dbErrorText("assistant", error) };
      // The RPC books for a list of residents, so it answers with a list
      // of visit rows; the assistant only ever sends one.
      const id = (Array.isArray(data) ? data[0] : data)?.id;
      // Saved first; the calendar is second and can never undo it (calendar-sync.ts).
      if (typeof id === "string" && id) await syncVisitToCalendar(id, (await getSiteOrigin())?.origin ?? null);
      return { ok: true, id: typeof id === "string" ? id : "" };
    },
    () => {
      revalidatePath(`/residents/${input.residentId}`);
      revalidatePath(`/clinics/${input.clinicId}`);
      revalidatePath("/");
    },
    "clinic_visits",
  );
}

/** Same helper as /residents/[id]/hospital. */
export async function assistantSendToHospital(
  input: WriteInput<{ residentId: string; date: string }>,
): Promise<AssistantResult> {
  return runWrite(
    "hospital",
    input,
    (supabase, t, note) =>
      sendResidentToHospital(supabase, t, {
        residentId: input.residentId,
        date: input.date,
        notes: note,
      }),
    () => {
      revalidateResident(input.residentId);
      revalidatePath(`/residents/${input.residentId}/housing`);
      revalidatePath(`/residents/${input.residentId}/clinic-visits`);
      revalidatePath("/enclosures", "layout");
      revalidatePath("/assistant");
    },
    "placement_history",
  );
}

/** Same helper as /residents/[id]/hospital/return. */
export async function assistantReturnFromHospital(
  input: WriteInput<{ residentId: string; enclosureId: string; date: string }>,
): Promise<AssistantResult> {
  return runWrite(
    "hospital-return",
    input,
    (supabase, t, note) =>
      returnResidentFromHospital(supabase, t, {
        residentId: input.residentId,
        enclosureId: input.enclosureId,
        date: input.date,
        notes: note,
      }),
    () => {
      revalidateResident(input.residentId);
      revalidatePath(`/residents/${input.residentId}/housing`);
      revalidatePath("/enclosures", "layout");
      revalidatePath("/assistant");
    },
    "placement_history",
  );
}

/** Same helper as /weight/new. */
export async function assistantLogWeight(
  input: WriteInput<{ residentId: string; weightKg: number; date: string }>,
): Promise<AssistantResult> {
  return runWrite(
    "weight",
    input,
    (supabase, t, note) =>
      recordWeight(supabase, t, {
        residentId: input.residentId,
        date: input.date,
        weightKg: input.weightKg,
        notes: note,
      }),
    () => {
      revalidatePath(`/residents/${input.residentId}`);
      revalidatePath(`/residents/${input.residentId}/weight`);
    },
    "weight",
  );
}

/**
 * Same helper as /residents/[id]/deceased, then the same Drive archive.
 *
 * The placement is the source of truth and has committed by the time the
 * archive runs; a Drive failure leaves the resident correctly deceased and
 * the hub offers a retry, exactly as it does from the deceased page.
 */
export async function assistantRecordDeath(
  input: WriteInput<{ residentId: string; date: string; causeOfDeath: string | null }>,
): Promise<AssistantResult> {
  return runWrite(
    "death",
    input,
    async (supabase, t, note) => {
      const result = await recordResidentDeath(supabase, t, {
        residentId: input.residentId,
        date: input.date,
        causeOfDeath: input.causeOfDeath?.trim() || null,
        notes: note,
      });
      if ("error" in result) return result;
      await archiveDeceasedResident(supabase, t, input.residentId);
      return { ok: true, id: "" };
    },
    () => {
      revalidatePath("/residents");
      revalidatePath(`/residents/${input.residentId}`, "layout");
      revalidatePath("/enclosures", "layout");
      revalidatePath("/adopt", "layout");
      revalidatePath("/");
      revalidatePath("/management/dashboard");
      revalidatePath("/assistant");
    },
    "placement_history",
  );
}

/**
 * Same helper as /residents/[id]/rehome, with an existing carer only: a
 * new carer is added on that page, never conjured from a sentence.
 */
export async function assistantRehome(
  input: WriteInput<{
    residentId: string;
    rehomeKind: RehomeKind;
    carerId: string;
    date: string;
  }>,
): Promise<AssistantResult> {
  return runWrite(
    "rehome",
    input,
    async (supabase, t, note) => {
      const result = await rehomeResident(supabase, t, {
        residentId: input.residentId,
        kind: input.rehomeKind,
        carerId: input.carerId,
        newCarer: null,
        date: input.date,
        notes: note,
      });
      return "error" in result ? result : { ok: true as const, id: "" };
    },
    () => {
      revalidatePath("/residents");
      revalidatePath(`/residents/${input.residentId}`);
      revalidatePath(`/residents/${input.residentId}/housing`);
      revalidatePath("/enclosures", "layout");
      revalidatePath("/adopt", "layout");
      revalidatePath("/");
      revalidatePath("/assistant");
    },
    "placement_history",
  );
}

/**
 * Same helper as /residents/[id]/rehome/return. It ends whoever is caring
 * for the resident now, so no carer is passed: the one a sentence named is
 * only shown on the card.
 */
export async function assistantReturnFromCarer(
  input: WriteInput<{ residentId: string; enclosureId: string; date: string }>,
): Promise<AssistantResult> {
  return runWrite(
    "carer-return",
    input,
    async (supabase, t, note) => {
      const result = await returnResidentToShelter(supabase, t, {
        residentId: input.residentId,
        enclosureId: input.enclosureId,
        date: input.date,
        notes: note,
      });
      return "error" in result ? result : { ok: true as const, id: "" };
    },
    () => {
      revalidatePath("/residents");
      revalidatePath(`/residents/${input.residentId}`);
      revalidatePath(`/residents/${input.residentId}/housing`);
      revalidatePath("/enclosures", "layout");
      revalidatePath("/adopt", "layout");
      revalidatePath("/");
      revalidatePath("/assistant");
    },
    "placement_history",
  );
}

/**
 * Same action as /immunizations/new (one resident, one or more vaccines),
 * handed the same FormData the form would send.
 */
export async function assistantRecordImmunization(
  input: WriteInput<{ residentId: string; immunizationTypeIds: string[]; date: string }>,
): Promise<AssistantResult> {
  return runWrite(
    "immunization",
    input,
    async (supabase, t, note) => {
      // One claim: runWrite() above holds it. writeImmunizations() claims nothing (it is not an action), and this form
      // carries no `__writeRequest` on purpose -- see docs/decisions/2026-11-01-nested-claim-one-write.md.
      const form = new FormData();
      form.append("residentIds", input.residentId);
      for (const id of input.immunizationTypeIds) form.append("immunizationTypeIds", id);
      form.append("dateAdministered", input.date);
      form.append("notes", note);
      const result = await writeImmunizations(supabase, t, await getLocale(), form);
      if (!result.ok) return { error: result.error };
      return { ok: true as const, id: result.records[0]?.id ?? "" };
    },
    () => {
      revalidatePath(`/residents/${input.residentId}`);
      revalidatePath("/immunizations", "layout");
      revalidatePath("/");
    },
    "immunization_records",
  );
}

/**
 * Same write as /prescriptions/new — `recordPrescription`, which is
 * `createPrescription` without its redirect, so there is one prescription
 * write and not two. It checks `medical.prescriptions` itself, on top of the
 * `assistant.record` check every assistant write makes, and the prescription
 * tool is withheld from a login without it so this card is never offered to
 * someone the write would refuse.
 *
 * Handed the same FormData the form would send: the day pattern and the
 * ticked rounds come from the card's own pickers.
 */
export async function assistantAddPrescription(
  input: WriteInput<{
    residentId: string;
    medicationId: string;
    doseQuantity: number | null;
    startDate: string;
    endDate: string | null;
    /** As the form's inputs submit them; `parseScheduleForm` reads this shape. */
    schedule: { unit: string; every: string; weekdays: string[]; monthDays: string[] };
    roundIds: string[];
    notes: string | null;
  }>,
): Promise<AssistantResult> {
  return runWrite(
    "prescription",
    input,
    async (_supabase, _t, note) => {
      const form = new FormData();
      form.append("residentId", input.residentId);
      form.append("medicationId", input.medicationId);
      if (input.doseQuantity !== null) form.append("doseQuantity", String(input.doseQuantity));
      form.append("startDate", input.startDate);
      if (input.endDate) form.append("endDate", input.endDate);
      form.append("scheduleUnit", input.schedule.unit);
      form.append("scheduleEvery", input.schedule.every);
      for (const d of input.schedule.weekdays) form.append("scheduleWeekday", d);
      for (const d of input.schedule.monthDays) form.append("scheduleMonthDay", d);
      for (const id of input.roundIds) form.append("roundId", id);
      // The stamp goes in the notes as every other assistant write does, with
      // whatever else the sentence said about how to give it in front of it.
      const stamped = note;
      form.append("notes", input.notes ? `${input.notes}\n${stamped}` : stamped);
      const result = await recordPrescription(form);
      return "error" in result ? result : { ok: true as const, id: result.id };
    },
    () => {
      // recordPrescription revalidates the resident's own pages; these are the
      // lists a new prescription also shows up on.
      revalidatePath("/operations/medication-list");
      revalidatePath("/management/medication-list");
      revalidatePath("/");
    },
    "prescriptions",
  );
}

/**
 * The turns that never reach a write: the person cancelled the card, or no
 * parser recognised the sentence at all. Recorded from the browser because
 * that is where they happen — and the unmatched ones are the rows version
 * 2 is measured on (0070).
 *
 * PI FAILOVER (D): an insert is a write, so it is wrapped like the rest —
 * otherwise no address could be listed. `requestId` is a FRESH id per call,
 * minted at the call site rather than kept by useWriteCall(); the reason is in
 * the decision file, and the short version is that there is no retry here to
 * keep an id for. Nothing presses this twice: the result is discarded, so a
 * kept id would be spent on the NEXT turn and replay this one's answer,
 * silently losing that turn's row.
 */
export async function recordAssistantTurn(input: {
  request: string;
  intent: Intent | null;
  draft: Draft | null;
  status: Extract<AssistantActionStatus, "cancelled" | "unmatched">;
  trace?: AssistantTrace;
  requestId: string;
}): Promise<AssistantResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<object>(
    "assistant.recordTurn",
    writeMessages(t),
    { id: input.requestId, action: "assistant.recordTurn", db: supabase },
    async () => {
      await logAssistantAction(supabase, {
        requestText: input.request,
        intent: input.intent,
        draft: input.draft,
        status: input.status,
        result: null,
        model: input.trace?.model ?? null,
        exchange: input.trace?.exchange ?? null,
      });
      return { ok: true };
    },
  );
}

/**
 * A volunteer asked for a write and was turned away in the browser. Records
 * what they typed and that it was refused — no intent or draft, which would
 * be the parser's guess rather than anything they said.
 *
 * Under `assistant.ask` the table policy (0214) lets a volunteer insert
 * `refused` on their own row and nothing else, and they cannot read it back,
 * so this is a bare insert with no `.select()`. Fire-and-forget: it never
 * throws, so the refusal they see is unaffected by the bookkeeping.
 *
 * PI FAILOVER (D): wrapped, with a fresh id per call for the same reason as
 * recordAssistantTurn above. It still never throws and still returns nothing
 * the caller acts on — the refusal shown to the person does not depend on the
 * bookkeeping landing.
 */
export async function recordRefusedTurn(
  request: string,
  requestId: string,
  trace?: AssistantTrace,
): Promise<void> {
  try {
    const { t } = await getT();
    const supabase = await createClient();
    await runWriteAction<object>(
      "assistant.recordRefused",
      writeMessages(t),
      { id: requestId, action: "assistant.recordRefused", db: supabase },
      async () => {
        await logAssistantAction(supabase, {
          requestText: request,
          intent: null,
          draft: null,
          status: "refused",
          result: null,
          model: trace?.model ?? null,
          exchange: trace?.exchange ?? null,
        });
        return { ok: true };
      },
    );
  } catch (e) {
    console.error("assistant: could not record the refusal —", e);
  }
}

/**
 * The rows the parser matches against, for the slide-over — the /assistant
 * page loads them itself. Fetched when the panel is first opened rather
 * than with every layout render, since most screens never open it.
 *
 * A server action can be called by anyone signed in, button or not, so it
 * checks the role itself as `assistantLookup` does: a doctor gets an empty
 * context and `notAuthorized`, not the resident list.
 */
export async function fetchAssistantContext(): Promise<AssistantContext> {
  const supabase = await createClient();
  const perms = await loadPermissions();
  if (!perms || !can(perms, "assistant.ask")) {
    const { t } = await getT();
    return emptyAssistantContext(t.assistant.notAuthorized);
  }
  return loadAssistantContext(supabase, perms);
}
