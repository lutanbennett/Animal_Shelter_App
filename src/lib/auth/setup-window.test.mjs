import test from "node:test";
import assert from "node:assert/strict";
import {
  appMetadataAfterGrant,
  closeSetupMetadata,
  grantSetupWindow,
  hasOpenSetup,
  newLoginSetupWindow,
  openSetupMetadata,
  SETUP_OPEN,
  SETUP_OPEN_UNTIL,
} from "./setup-window.ts";

/** What GoTrue does with an app_metadata update: merge, null removes the key. */
const apply = (meta, patch) => Object.fromEntries(Object.entries({ ...meta, ...patch }).filter(([, v]) => v !== null));

test("an Admin role opens set-up whatever it is called", () => {
  assert.deepEqual(newLoginSetupWindow({ key: "director", isAdmin: true }), { [SETUP_OPEN]: true });
});

test("a role keyed admin without the flag opens nothing", () => {
  assert.deepEqual(newLoginSetupWindow({ key: "admin", isAdmin: false }), {});
});

test("open, then enrolled, then closed; a reset reopens", () => {
  const granted = apply({ provider: "google" }, openSetupMetadata());
  assert.equal(hasOpenSetup(granted), true);
  const enrolled = apply(granted, { two_step_factor: "f-1", ...closeSetupMetadata() });
  assert.equal(hasOpenSetup(enrolled), false);
  assert.deepEqual(enrolled, { provider: "google", two_step_factor: "f-1" });
  const reset = apply(enrolled, { two_step_factor: null, ...openSetupMetadata() });
  assert.equal(hasOpenSetup(reset), true);
});

test("a dated window written before counts as open, lapsed or not, and closing removes it", () => {
  const lapsed = { [SETUP_OPEN_UNTIL]: "2026-10-04T00:00:00.000Z" };
  assert.equal(hasOpenSetup(lapsed), true);
  assert.equal(hasOpenSetup(apply(lapsed, closeSetupMetadata())), false);
});

test("nothing granted is not open", () => {
  for (const meta of [undefined, {}, { [SETUP_OPEN_UNTIL]: null }, { [SETUP_OPEN_UNTIL]: "" }, { [SETUP_OPEN]: false }]) {
    assert.equal(hasOpenSetup(meta), false);
  }
});

// #grwin: a grant to an existing login opens set-up by the same rule, merged, and never for someone already enrolled.
test("a grant of an Admin role keeps every existing key and opens set-up", () => {
  const existing = { provider: "google", providers: ["google"], two_step_factor: "f-1", must_change_password: true };
  assert.deepEqual(appMetadataAfterGrant(existing, { isAdmin: true }, false), { ...existing, [SETUP_OPEN]: true });
});

test("an already-enrolled login gets nothing from a grant", () => {
  assert.equal(appMetadataAfterGrant({ provider: "email" }, { isAdmin: true }, true), null);
  assert.deepEqual(grantSetupWindow({ isAdmin: true }, true), {});
});

test("a non-Admin role opens nothing, whatever it is called", () => {
  assert.equal(appMetadataAfterGrant({}, { key: "admin", isAdmin: false }, false), null);
});

test("a login with no app_metadata yet is still opened", () => {
  assert.deepEqual(appMetadataAfterGrant(undefined, { isAdmin: true }, false), { [SETUP_OPEN]: true });
});
