"use server";

// write-requests: row-keyed -- the visitor writes as anon, so claim_write_request() has no auth.uid() to claim as.
// Instead the browser's request id is the submission row's own id, as the desexing sign-up does it (0297,
// docs/decisions/2026-11-01-desexing-anon-id.md): a replay is a primary-key conflict rather than a second row, and is
// answered as done, with the same id, so the photos that follow still land on the one submission. It is NOT declared
// replay-safe: that is for a GoTrue call made before a session exists, never for an app-database write.

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { likeLiteral } from "@/lib/adopter/scope";
import { makeThrottle } from "@/lib/platform/enquiry";
import { cleanWebsiteUpdate, type WebsiteUpdateProblem } from "@/lib/website-updates/form";
import { WEBSITE_UPDATE_SENDS_PER_WINDOW, WEBSITE_UPDATE_SEND_WINDOW_MS } from "@/lib/website-updates/limits";
import { writeRequestIdFrom } from "@/lib/write-requests";

/*
 * The anonymous update form on the public adoption page (#adupd,
 * docs/decisions/2026-12-05-anonymous-website-update-form.md). Lutan, 2026-12-05: "I want an anonymous form on the
 * website. An adopter or fosterer can add updates to that form and then it passes into the system for a staff member to
 * vet, attach to the animal and approve."
 *
 * It RECORDS what a visitor sent and nothing else: no account, no role, no card, no resident. Which animal it is about
 * is decided later by a staff member holding resident.adoption_news, and only that decision puts the words anywhere
 * near the animal's record or the website.
 *
 * Service role is used because a visitor holds no table access (0482 grants anon none): this is the one call site,
 * recorded under serviceRoleSites in docs/hard-coded-security-registry.json.
 *
 * WHAT IT NEVER TELLS THE VISITOR. Whether the email they typed is one the shelter knows. A reply that said so would
 * turn this form into a way to ask "is this person an adopter here?", so a matched send, a quarantined send and a send
 * with no email at all are answered identically. Only the visitor's own malformed field may say what to fix.
 */

export type WebsiteUpdateState =
  | { ok: true; submissionId: string | null }
  | { ok: false; problem: WebsiteUpdateProblem }
  | { ok: false; tooMany: true }
  | { ok: false; failed: true }
  | null;

const allow = makeThrottle(WEBSITE_UPDATE_SENDS_PER_WINDOW, WEBSITE_UPDATE_SEND_WINDOW_MS);

async function callerKey(): Promise<string> {
  const h = await headers();
  return (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim().slice(0, 64);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendWebsiteUpdate(_prev: WebsiteUpdateState, form: FormData): Promise<WebsiteUpdateState> {
  // Honeypot: a person never sees this field. A bot is thanked and nothing is stored, and it gets no id, so it cannot
  // go on to post files either.
  if (String(form.get("website") ?? "") !== "") return { ok: true, submissionId: null };
  if (!allow(await callerKey())) return { ok: false, tooMany: true };

  // No id means this browser is running JavaScript from before the sweep, and /adopt is on WRAPPED_WRITE_PATHS -- so
  // going on would let the Worker replay a write that nothing can recognise. Refusing is the fail-closed answer, and a
  // reload fixes it, exactly as runWriteAction() handles the same case for a signed-in write.
  const requestId = writeRequestIdFrom(form);
  if (!requestId) {
    console.error("website update: refused, no write request id");
    return { ok: false, failed: true };
  }

  const checked = cleanWebsiteUpdate({
    about: form.get("about"),
    note: form.get("note"),
    senderName: form.get("senderName"),
    senderEmail: form.get("senderEmail"),
  }, { withPhotos: String(form.get("withPhotos") ?? "") === "1" });
  if (!checked.ok) return { ok: false, problem: checked.problem };
  const r = checked.row;

  // Everything below is written under the acting shelter (the host's). None means nothing is sent: a row with no
  // shelter is invisible to every per-shelter policy and to the inbox that would have read it.
  const shelterId = await actingShelterId();
  if (!shelterId) {
    console.error("website update: no acting shelter on the request, so there is nowhere to put it");
    return { ok: false, failed: true };
  }
  const admin = createAdminClient();

  // Where they pressed it: the animal's own public page passes that resident, the adoption list passes nothing. A HINT
  // for the person vetting it, never a decision -- it is checked to be a real, publicly visible resident of THIS
  // shelter before it is stored, so a hand-typed id cannot name an animal the website does not show.
  const fromRaw = String(form.get("fromResidentId") ?? "");
  let fromResidentId: string | null = null;
  if (UUID.test(fromRaw)) {
    const { data } = await admin
      .from("residents")
      .select("id")
      .eq("id", fromRaw)
      .eq("shelter_id", shelterId)
      .eq("is_public_visible", true)
      .limit(1)
      .returns<{ id: string }[]>();
    fromResidentId = data?.[0]?.id ?? null;
  }

  // THE STRETCH, decided once as the row is written. An email that matches a live contact of this shelter is matched;
  // one that matches nothing QUARANTINES the submission. No email at all is not a mismatch, so it is not quarantined:
  // the form is anonymous by his instruction, and firing the signal for every anonymous send would make it mean
  // nothing (docs/decisions/2026-12-05-anonymous-website-update-form.md).
  let matchedContactId: string | null = null;
  let state: "new" | "quarantined" = "new";
  if (r.senderEmail) {
    const { data: contacts, error: matchError } = await admin
      .from("contacts")
      .select("id")
      .eq("shelter_id", shelterId)
      .ilike("email", likeLiteral(r.senderEmail.toLowerCase()))
      .is("archived_at", null)
      .limit(1)
      .returns<{ id: string }[]>();
    if (matchError) {
      console.error("website update: contact match failed", matchError.code, matchError.message);
      // A failed lookup must not publish a stranger as a known adopter, and must not lose the news either: quarantine
      // is the state that says "a person has to look at this", which is exactly true here.
      state = "quarantined";
    } else if (contacts?.[0]) {
      matchedContactId = contacts[0].id;
    } else {
      state = "quarantined";
    }
  }

  const { data: created, error } = await admin
    .from("adoption_update_submissions")
    .insert({
      // The browser's own id for this attempt IS the row's id: a replay conflicts rather than writing twice.
      id: requestId,
      shelter_id: shelterId,
      about: r.about,
      note: r.note || null,
      sender_name: r.senderName || null,
      sender_email: r.senderEmail || null,
      from_resident_id: fromResidentId,
      matched_contact_id: matchedContactId,
      state,
    })
    .select("id")
    .single<{ id: string }>();
  if (error?.code === "23505") {
    // The same attempt arrived twice and the first one wrote the row. That is done, not a failure -- and it answers
    // with the SAME id, so a photo that follows a replayed send still lands on the one submission.
    return { ok: true, submissionId: requestId };
  }
  if (error || !created) {
    // 23514 means this file's checks drifted from 0482's.
    if (error?.code === "23514") console.error("website update: check violation, validation drifted from 0482", error.message);
    else console.error("website update: insert failed", error?.code, error?.message);
    // Said plainly rather than thanked. The enquiry form answers its own failures as successes because the answer
    // there could otherwise reveal whether an address is already known; nothing about THIS failure depends on what the
    // visitor typed, so hiding it would only lose their news without telling them. It leaks nothing to say so.
    return { ok: false, failed: true };
  }
  return { ok: true, submissionId: created.id };
}
