import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import en from "../i18n/dictionaries/en.ts";
import th from "../i18n/dictionaries/th.ts";

// docs/email-templates/signin-link.html is pasted into Supabase's Magic link template by hand (#39ov2). It must say what the
// dictionaries say, in both languages, so a Thai staff member reads Thai.
const template = readFileSync(new URL("../../../docs/email-templates/signin-link.html", import.meta.url), "utf8");

test("the sign-in link mail carries the dictionaries' words in English and Thai", () => {
  for (const d of [en, th]) {
    const s = d.login.signInLink;
    for (const words of [s.mailSubject, s.mailBody, s.mailButton]) assert.ok(template.includes(words), words);
  }
  assert.match(template, /\{\{ \.ConfirmationURL \}\}/);
});
