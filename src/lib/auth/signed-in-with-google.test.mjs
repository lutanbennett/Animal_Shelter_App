import test from "node:test";
import assert from "node:assert/strict";
import { signedInWithGoogle } from "./password-change.ts";

const token = (amr) => `x.${Buffer.from(JSON.stringify({ amr })).toString("base64url")}.y`;

test("only an outside-account session hides the password boxes", () => {
  assert.equal(signedInWithGoogle(token([{ method: "oauth" }])), true);
  assert.equal(signedInWithGoogle(token([{ method: "oauth" }, { method: "totp" }])), true);
  for (const amr of [[{ method: "password" }], [{ method: "otp" }], []]) assert.equal(signedInWithGoogle(token(amr)), false);
  assert.equal(signedInWithGoogle("junk"), false);
  assert.equal(signedInWithGoogle(undefined), false);
});
