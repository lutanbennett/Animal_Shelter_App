/**
 * What the holding notice says (#emhld t4, t9, t10). Pure: no I/O and no imports, so tests can load it.
 * The numbers come from held_files_summary() (0561), which only an Admin may call; everyone else gets the plain banner without a count.
 */
import { HOLD_DAYS } from "./hold-file.ts";

export type HeldSummaryRow = { waiting: number; waiting_bytes: number; disconnected_since: string | null; cap_bytes: number };

export type HoldingFacts = { waiting: number; daysLeft: number | null; expired: boolean; full: boolean };

/** daysLeft counts whole days remaining, never below 0; null when no disconnection time is recorded. Full = the cap is used up. */
export function holdingFacts(row: HeldSummaryRow, now: Date = new Date()): HoldingFacts {
  const since = row.disconnected_since ? Date.parse(row.disconnected_since) : null;
  const end = since === null ? null : since + HOLD_DAYS * 86_400_000;
  const left = end === null ? null : Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000));
  return { waiting: row.waiting, daysLeft: left, expired: end !== null && now.getTime() >= end, full: row.waiting_bytes >= row.cap_bytes };
}

/** The daily mail to a shelter's Admins. Counts and days only; never a sender, subject or file name. */
export function dailyMailBody(name: string, f: HoldingFacts, settingsUrl: string): string {
  const files = f.waiting === 1 ? "1 file is" : `${f.waiting} files are`;
  const days = f.expired ? "The holding area has closed, so nothing more can be kept." : f.daysLeft === null ? "" : `${f.daysLeft} day${f.daysLeft === 1 ? "" : "s"} left before it closes.`;
  const full = f.full && !f.expired ? " The holding area is full, so new files are being refused." : "";
  return `${name}'s Google Drive is still disconnected. ${files} waiting to be filed. ${days}${full}\n\nReconnect it here: ${settingsUrl}`.replace(/ {2,}/g, " ");
}
