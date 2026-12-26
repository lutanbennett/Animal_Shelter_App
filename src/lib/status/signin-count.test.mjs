import test from "node:test";
import assert from "node:assert/strict";
import { countShelterSignIns } from "./signin-count.ts";

test("only accounts in this shelter are counted (CR-39)", () => {
  const now = Date.now();
  const recent = new Date(now - 86_400_000).toISOString();
  const users = [
    { id: "a", last_sign_in_at: recent }, { id: "b", last_sign_in_at: "2020-01-01T00:00:00Z" },
    { id: "other1", last_sign_in_at: recent }, { id: "other2", last_sign_in_at: recent },
  ];
  assert.deepEqual(countShelterSignIns(users, new Set(["a", "b"]), now - 7 * 86_400_000), { signedIn: 1, accounts: 2 });
});
