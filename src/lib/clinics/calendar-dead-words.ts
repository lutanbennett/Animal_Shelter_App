/**
 * #9mln7: when the calendar poll's Google sign-in stops refreshing, and what the mail says. No imports, so a test can load it.
 * Not a permission; it grants no access.
 *
 * Google answers a refresh it will never accept again (revoked, expired, a client that no longer exists) with 400 or 401; the poll's
 * accessToken() reports that as "Calendar token refresh failed (<status>): ...". Anything else (a 5xx, a timeout, the network) is not
 * the sign-in's fault and mails nobody: the next run answers again.
 */
export function isDeadSignIn(message: string | null | undefined): boolean {
  return /^Calendar token refresh failed \((400|401)\)/.test(message ?? "");
}

export type DeadSource = "shelter" | "env";

/**
 * Plain words: what stopped, what it means, what to do. #rcwrg: never "press Reconnect" without naming the account, because one press
 * with the wrong Google account repoints the shelter's calendar at someone else's. The environment calendar has no Reconnect at all:
 * its sign-in is a deploy setting, so that mail goes to the people who run the system and says so.
 */
export function deadSignInMail(p: { shelterName: string; source: DeadSource; accountEmail: string | null; settingsUrl: string }): { subject: string; text: string } {
  const what = `${p.shelterName}'s vet visits are no longer being kept in step with its Google Calendar: the calendar's Google sign-in has stopped working.`;
  const means = "New and changed vet visits will not appear in the calendar, and moves or deletions made in the calendar will not reach the app, until it is fixed. Nothing already in the app is lost.";
  const fix =
    p.source === "env"
      ? "This calendar is not connected from Settings: its sign-in is part of how the system is set up (the GOOGLE_CALENDAR_REFRESH_TOKEN setting). Whoever runs the system needs to sign in to Google again with the account that owns this calendar and put the new token in place."
      : p.accountEmail
        ? `To fix it, open Settings and reconnect the calendar, signing in to Google as ${p.accountEmail}. Use that account and no other: a different account would point the shelter at a different calendar. Settings: ${p.settingsUrl}`
        : `To fix it, open Settings and reconnect the calendar, signing in with the Google account that owns the shelter's calendar. Check which account that is before you press anything: a different account would point the shelter at a different calendar. Settings: ${p.settingsUrl}`;
  return {
    subject: `${p.shelterName}: the Google Calendar connection has stopped working`,
    text: `${what}\n\n${means}\n\n${fix}\n\nYou get this once when it goes wrong, and once when it works again.`,
  };
}

export function recoveredMail(shelterName: string): { subject: string; text: string } {
  return {
    subject: `${shelterName}: the Google Calendar connection is working again`,
    text: `${shelterName}'s Google Calendar connection is working again. Vet visits are being kept in step with the calendar.`,
  };
}
