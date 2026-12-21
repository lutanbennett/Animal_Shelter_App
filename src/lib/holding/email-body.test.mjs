import test from "node:test";
import assert from "node:assert/strict";
import { capEmailBody, EMAIL_BODY_CAP } from "./email-body.ts";

test("no text, or only whitespace, keeps nothing", () => {
  assert.equal(capEmailBody(undefined), null);
  assert.equal(capEmailBody(null), null);
  assert.equal(capEmailBody("  \n\t "), null);
});

test("the wording is kept as written, trimmed", () => {
  assert.equal(capEmailBody("  Hello\nsecond line\n"), "Hello\nsecond line");
});

test("a long body is cut to the cap", () => {
  assert.equal(capEmailBody("x".repeat(EMAIL_BODY_CAP + 500))?.length, EMAIL_BODY_CAP);
});

test("a NUL character, which the database refuses, is dropped", () => {
  assert.equal(capEmailBody("a\0b"), "ab");
});
