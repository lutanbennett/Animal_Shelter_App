import { platformEmails, send } from "@/lib/status/alerts";
import { alertEmailsOf } from "@/lib/google/shelter-drive-tokens";
import { shelterNamesOf } from "@/lib/shelter-settings";
import { subrequestsLeft } from "@/lib/subrequest-budget";
import { deadSignInMail, recoveredMail, type DeadSource } from "./calendar-dead-words";

/**
 * #9mln7: the calendar's equivalent of Drive's dead-token mail (#pjmal, shelter-drive-tokens.ts). The poll already learns on every
 * run whether its Google sign-in still refreshes, so this adds no Google call: it mails once when the sign-in dies and once when it
 * works again, stamped on the poll's own row (calendar_sync_state.dead_alerted_at, 0459).
 *
 * Who is told: a shelter connected from Settings mails ITS admins (the roles.is_admin flag, less those switched off system alerts, alertEmailsOf), with the account to
 * reconnect as. The environment calendar (the fallback shelter with no connection row) is a deploy setting nobody can fix from
 * Settings, so it mails the product administrators instead. Only a mail that reached someone sets or clears the stamp, so a run
 * that could not mail tries again next tick.
 */

// Reads (names, admins, account) plus one mail per recipient and the stamp. Below this, leave it to the next tick rather than eat
// the reserve the cron's other stages need (#7dicq). Outside the cron subrequestsLeft() is Infinity.
const ALERT_SUBREQUESTS = 10;

const html = (text: string) => `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").split("\n\n").join("</p><p>")}</p>`;

async function recipients(shelterId: string, source: DeadSource): Promise<string[]> {
  return (source === "env" ? platformEmails() : alertEmailsOf(shelterId)).catch(() => []);
}

/** Returns the stamp to write: a time when the dead mail reached someone, undefined to leave the column alone. */
export async function alertDeadSignIn(p: { shelterId: string; source: DeadSource; origin: string | null; accountEmail: () => Promise<string | null> }): Promise<string | undefined> {
  if (!p.origin || subrequestsLeft() < ALERT_SUBREQUESTS) return undefined;
  const to = await recipients(p.shelterId, p.source);
  if (!to.length) {
    console.error(`calendar-dead: shelter ${p.shelterId}: the calendar sign-in has stopped working and nobody can be mailed`);
    return undefined;
  }
  const accountEmail = p.source === "shelter" ? await p.accountEmail().catch(() => null) : null;
  const names = await shelterNamesOf(p.shelterId);
  const mail = deadSignInMail({ shelterName: names.displayName, source: p.source, accountEmail, settingsUrl: `${p.origin}/admin` });
  const sent = await send({ ...mail, html: html(mail.text) }, to, p.origin, names);
  return sent.sent.length ? new Date().toISOString() : undefined;
}

/** Returns true when the stamp should be cleared: the "working again" mail reached someone, or there was nobody to tell. */
export async function alertRecovered(p: { shelterId: string; source: DeadSource; origin: string | null }): Promise<boolean> {
  if (!p.origin || subrequestsLeft() < ALERT_SUBREQUESTS) return false;
  const to = await recipients(p.shelterId, p.source);
  if (!to.length) return true;
  const names = await shelterNamesOf(p.shelterId);
  const mail = recoveredMail(names.displayName);
  const sent = await send({ ...mail, html: html(mail.text) }, to, p.origin, names);
  return sent.sent.length > 0;
}
