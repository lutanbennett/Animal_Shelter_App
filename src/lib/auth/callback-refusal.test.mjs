import test from "node:test";
import assert from "node:assert/strict";
import { callbackRefusal, refusalCode, safeForLog, signInFailureLog } from "./callback-refusal.ts";

const q = (s) => new URLSearchParams(s);

test("closed sign-up, provider refusal and everything else are told apart", () => {
  assert.equal(callbackRefusal(q("error=access_denied&error_code=signup_disabled")), "signup_closed");
  assert.equal(callbackRefusal(q("error=access_denied")), "refused");
  assert.equal(callbackRefusal(q("error=access_denied&error_code=user_banned")), "refused");
  assert.equal(callbackRefusal(q("error=access_denied&error_code=otp_expired")), null);
  assert.equal(callbackRefusal(q("error=server_error")), null);
  assert.equal(callbackRefusal(q("")), null);
});

test("a refusal names the method only when it is known", () => {
  assert.equal(refusalCode("refused", "google"), "google_refused");
  assert.equal(refusalCode("refused", "microsoft"), "microsoft_refused");
  assert.equal(refusalCode("refused", "signin"), "signin");
  assert.equal(refusalCode("signup_closed", "google"), "signup_closed");
  assert.equal(refusalCode(null, "email_link"), "email_link");
});

test("the log line keeps the reason and drops addresses, codes and line breaks", () => {
  const line = safeForLog("no\nfor a@b.com code=4f1c2a9e-1111-2222-3333-444455556666");
  assert.doesNotMatch(line, /\n|a@b\.com|4f1c2a9e/);
  assert.match(signInFailureLog("callback", "provider", { error_code: "signup_disabled" }), /error_code="signup_disabled"/);
});
