// #rqoth t3: the wording for asking to join a second shelter exists in both languages and never claims anyone was told.
import test from "node:test";
import assert from "node:assert/strict";
import en from "../i18n/dictionaries/en.ts";
import th from "../i18n/dictionaries/th.ts";

test("ask-to-join wording is present in both languages and promises no mail", () => {
  for (const d of [en, th]) {
    for (const k of ["askButton", "asking", "askedTitle", "askedBody", "cannotAsk"]) assert.ok(d.accessRequested[k], k);
    assert.ok(d.admin.security.requests.joinAsked);
    assert.match(d.admin.security.requests.denyJoinConfirm("a@b.c"), /a@b\.c/);
  }
  assert.match(en.accessRequested.askedBody, /No mail is sent/);
});
