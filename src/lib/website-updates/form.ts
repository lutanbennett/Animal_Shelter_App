/**
 * What a visitor may send through the anonymous update form on the public adoption page (#adupd), checked to the same
 * limits as public.adoption_update_submissions (0482). Pure, so the rules are testable without a database, and shared
 * by the client form and the server action — the same shape src/lib/platform/enquiry.ts uses for the shelter enquiry.
 */
import {
  WEBSITE_UPDATE_ABOUT_MAX_CHARS,
  WEBSITE_UPDATE_EMAIL_MAX_CHARS,
  WEBSITE_UPDATE_NAME_MAX_CHARS,
  WEBSITE_UPDATE_NOTE_MAX_CHARS,
} from "./limits";

export type WebsiteUpdateFields = {
  /** Which animal the visitor says it is about. Their words; staff decide which resident that is. */
  about: string;
  /** The news. */
  note: string;
  /** Optional: the form is anonymous and says so. */
  senderName: string;
  /** Optional: the stretch Lutan asked for. Matched against contacts as the row is written. */
  senderEmail: string;
};

/** Whether the visitor attached a picture. The words go first and each picture follows on its own request, so the server cannot see them yet: it is told, and the browser reports what became of them. */
export type WebsiteUpdateExtras = { withPhotos?: boolean };

/** The one field the visitor must fix. It never says anything about which animals or contacts the shelter knows. */
export type WebsiteUpdateProblem = "about" | "note" | "senderName" | "senderEmail";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Hard ceiling on any raw field before trimming, so an enormous body never reaches the checks. */
export const RAW_CAP = 12000;

export function cleanWebsiteUpdate(
  raw: Record<keyof WebsiteUpdateFields, unknown>,
  extras: WebsiteUpdateExtras = {},
): { ok: true; row: WebsiteUpdateFields } | { ok: false; problem: WebsiteUpdateProblem } {
  const get = (k: keyof WebsiteUpdateFields) => (typeof raw[k] === "string" ? (raw[k] as string).slice(0, RAW_CAP).trim() : "");
  const row: WebsiteUpdateFields = {
    about: get("about"),
    note: get("note"),
    senderName: get("senderName"),
    senderEmail: get("senderEmail"),
  };
  if (row.about.length < 1 || row.about.length > WEBSITE_UPDATE_ABOUT_MAX_CHARS) return { ok: false, problem: "about" };
  // Words, a picture, or both (Lutan, 2026-12-19): the same rule as the signed-in portal. Neither is refused. The bot
  // checks (honeypot, throttle, the limits below) are unchanged.
  if (row.note.length < 1 && !extras.withPhotos) return { ok: false, problem: "note" };
  if (row.note.length > WEBSITE_UPDATE_NOTE_MAX_CHARS) return { ok: false, problem: "note" };
  if (row.senderName.length > WEBSITE_UPDATE_NAME_MAX_CHARS) return { ok: false, problem: "senderName" };
  if (row.senderEmail && (row.senderEmail.length > WEBSITE_UPDATE_EMAIL_MAX_CHARS || !EMAIL.test(row.senderEmail))) {
    return { ok: false, problem: "senderEmail" };
  }
  return { ok: true, row };
}
