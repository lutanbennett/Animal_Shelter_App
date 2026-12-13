import test from "node:test";
import assert from "node:assert/strict";
import { newLoginSetupWindow, SETUP_OPEN_UNTIL, SETUP_WINDOW_MS } from "./setup-window.ts";

test("an Admin role opens set-up whatever it is called", () => {
  const out = newLoginSetupWindow({ key: "director", isAdmin: true }, 0);
  assert.deepEqual(out, { [SETUP_OPEN_UNTIL]: new Date(SETUP_WINDOW_MS).toISOString() });
});

test("a role keyed admin without the flag opens nothing", () => {
  assert.deepEqual(newLoginSetupWindow({ key: "admin", isAdmin: false }), {});
});
