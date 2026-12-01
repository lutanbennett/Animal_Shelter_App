import test from "node:test";
import assert from "node:assert/strict";
import { deadSignInMail, isDeadSignIn, recoveredMail } from "./calendar-dead-words.ts";

test("a refused refresh (400 or 401) is a dead sign-in; anything else is not", () => {
  // The two errors seen on 2026-12-01: production's dead row and test's environment calendar.
  assert.equal(isDeadSignIn("Calendar token refresh failed (400): Token has been expired or revoked."), true);
  assert.equal(isDeadSignIn("Calendar token refresh failed (400): Bad Request"), true);
  assert.equal(isDeadSignIn("Calendar token refresh failed (401): invalid_client"), true);
  assert.equal(isDeadSignIn("Calendar token refresh failed (503): Service Unavailable"), false);
  assert.equal(isDeadSignIn("Calendar poll failed (404): Not Found"), false);
  assert.equal(isDeadSignIn("The operation was aborted due to timeout"), false);
  assert.equal(isDeadSignIn(null), false);
});

test("a connected shelter's mail names the account to reconnect as (#rcwrg)", () => {
  const m = deadSignInMail({ shelterName: "Example Shelter", source: "shelter", accountEmail: "calendar@example.org", settingsUrl: "https://x/admin" });
  assert.match(m.text, /signing in to Google as calendar@example\.org/);
  assert.match(m.text, /no other/);
  assert.match(m.text, /once when it goes wrong, and once when it works again/);
});

test("with no account on record it says to check the account first, never a bare 'press Reconnect'", () => {
  const m = deadSignInMail({ shelterName: "Example Shelter", source: "shelter", accountEmail: null, settingsUrl: "https://x/admin" });
  assert.match(m.text, /Check which account that is before you press anything/);
});

test("the environment calendar's mail does not send anyone to Settings", () => {
  const m = deadSignInMail({ shelterName: "Example Shelter", source: "env", accountEmail: null, settingsUrl: "https://x/admin" });
  assert.doesNotMatch(m.text, /open Settings/);
  assert.match(m.text, /GOOGLE_CALENDAR_REFRESH_TOKEN/);
});

test("the recovery mail says it works again", () => {
  assert.match(recoveredMail("Example Shelter").subject, /working again/);
});
