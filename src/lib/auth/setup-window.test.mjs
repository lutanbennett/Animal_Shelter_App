import test from "node:test";
import assert from "node:assert/strict";
import { appMetadataAfterGrant, grantSetupWindow, newLoginSetupWindow, SETUP_OPEN_UNTIL, SETUP_WINDOW_MS } from "./setup-window.ts";

test("an Admin role opens set-up whatever it is called", () => {
  const out = newLoginSetupWindow({ key: "director", isAdmin: true }, 0);
  assert.deepEqual(out, { [SETUP_OPEN_UNTIL]: new Date(SETUP_WINDOW_MS).toISOString() });
});

test("a role keyed admin without the flag opens nothing", () => {
  assert.deepEqual(newLoginSetupWindow({ key: "admin", isAdmin: false }), {});
});

// #grwin: a grant to an existing login opens set-up by the same rule, merged, and never for someone already enrolled.
const end0 = new Date(SETUP_WINDOW_MS).toISOString();

test("a grant of an Admin role keeps every existing key and adds the window", () => {
  const existing = { provider: "google", providers: ["google"], two_step_factor: "f-1", must_change_password: true };
  assert.deepEqual(appMetadataAfterGrant(existing, { isAdmin: true }, false, 0), { ...existing, [SETUP_OPEN_UNTIL]: end0 });
});

test("a grant never clears an approved factor", () => {
  const out = appMetadataAfterGrant({ two_step_factor: "f-1" }, { isAdmin: true }, false, 0);
  assert.equal(out.two_step_factor, "f-1");
});

test("an already-enrolled login gets no window from a grant", () => {
  assert.equal(appMetadataAfterGrant({ provider: "email" }, { isAdmin: true }, true, 0), null);
  assert.deepEqual(grantSetupWindow({ isAdmin: true }, true, 0), {});
});

test("a non-Admin role opens nothing, whatever it is called", () => {
  assert.equal(appMetadataAfterGrant({}, { key: "admin", isAdmin: false }, false, 0), null);
});

test("a login with no app_metadata yet still gets the window", () => {
  assert.deepEqual(appMetadataAfterGrant(undefined, { isAdmin: true }, false, 0), { [SETUP_OPEN_UNTIL]: end0 });
});
