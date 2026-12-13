// #acreq: nobody is mailed about an access request, so the refusal must not say anyone was told.
import test from "node:test";
import assert from "node:assert/strict";
import en from "./dictionaries/en.ts";
import th from "./dictionaries/th.ts";

const email = "hello@example.org";

test("the no-role refusal and the access steps name the shelter's email when there is one", () => {
  for (const d of [en, th]) {
    for (const say of [d.login.errors.noRole, d.login.request.step3]) {
      assert.ok(say(email).includes(email));
      for (const none of [say(undefined), say("")]) assert.doesNotMatch(none, /undefined|@| at \.|  /);
    }
  }
});

test("neither promises that somebody was told", () => {
  for (const say of [en.login.errors.noRole, en.login.request.step3]) {
    assert.match(say(email), /No mail is sent/);
    assert.doesNotMatch(say(email), /been told|been sent|will approve/);
  }
  assert.doesNotMatch(th.login.errors.noRole(), /ได้รับแจ้งแล้ว/);
});
