// #rqoth t3 / #pgchk: the wording of a logged or declined request exists in both languages, and so does the Security side.
import test from "node:test";
import assert from "node:assert/strict";
import en from "../i18n/dictionaries/en.ts";
import th from "../i18n/dictionaries/th.ts";

test("join-request wording is present in both languages", () => {
  for (const d of [en, th]) {
    for (const k of ["pageTitle", "body", "declinedTitle", "declinedBody", "failedTitle", "failedBody", "askAgain", "asking", "askLimit"]) assert.ok(d.accessRequested[k], k);
    assert.ok(d.admin.security.requests.joinAsked);
    assert.match(d.admin.security.requests.denyJoinConfirm("a@b.c"), /a@b\.c/);
  }
});
