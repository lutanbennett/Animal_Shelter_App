// Lanna's release mail, built from the default names, is the text the code said before the names were read per shelter.
import test from "node:test";
import assert from "node:assert/strict";
import { buildReleaseMail } from "./release-mail.ts";
import { DEFAULT_SHELTER_NAMES } from "./shelter-names-default.ts";

const one = [{ version: "1.2.0", title: "T", date: "2026-01-01", notes: ["a"] }];
test("default names reproduce the old subject and footer", () => {
  const m = buildReleaseMail(one, "https://x.example", DEFAULT_SHELTER_NAMES);
  assert.equal(m.subject, "LCA release 1.2.0: T");
  assert.ok(m.text.includes("You get this because you are an admin in Lanna Care for Animals."));
  assert.ok(m.html.includes("You get this because you are an admin in Lanna Care for Animals.</p>"));
  assert.equal(buildReleaseMail([...one, ...one], "https://x.example", DEFAULT_SHELTER_NAMES).subject, "LCA releases 1.2.0, 1.2.0");
});
test("another shelter's names appear instead", () => {
  const m = buildReleaseMail(one, "https://x.example", { displayName: "Other Shelter", shortName: "Other" });
  assert.equal(m.subject, "Other release 1.2.0: T");
  assert.ok(!/Lanna/.test(m.text + m.html));
});

import fs from "node:fs";
test("deploy.mjs builds the release-mail subject from the product code literal, not the stored shelter name (#shnm8, #rmaud)", () => {
  // If this fails, the subject of every release email is about to follow a database value. That is a decision about the
  // shelter's own name: confirm it, then update scripts/lib/release-subject.mjs and this test together.
  const src = fs.readFileSync(new URL("../../scripts/deploy.mjs", import.meta.url), "utf8");
  assert.ok(src.includes("buildReleaseMail(majors, SITE_ORIGINS[envName], PRODUCT_NAMES, `${SITE_ORIGINS[envName]}${MAIL_LOGO_PATH}`)"));
});

test("the short name is LCA and the check script compares against the same literal (#shnm8)", () => {
  // Lutan, 2026-12-03: the short name is LCA. The stored value is LCA, so the code literal must be too.
  assert.equal(DEFAULT_SHELTER_NAMES.shortName, "LCA");
  assert.equal(DEFAULT_SHELTER_NAMES.displayName, "Lanna Care for Animals");
  const check = fs.readFileSync(new URL("../../scripts/check-shelter-settings.mjs", import.meta.url), "utf8");
  assert.ok(check.includes("short_name: DEFAULT_SHELTER_NAMES.shortName"), "the check must read the code literal, not carry its own copy");
});

// #mhtml: the release mail is drawn on the shared layout.
test("release mail: shelter name first, logo, one button, plain text stands alone", () => {
  const m = buildReleaseMail(one, "https://x.example", DEFAULT_SHELTER_NAMES, "https://x.example/icon-192.png");
  assert.ok(m.text.startsWith("Lanna Care for Animals\nRelease notes"));
  assert.ok(m.text.includes("1.2.0 — T") && m.text.includes("  - a"));
  assert.ok(m.text.includes("All release notes: https://x.example/releases"));
  assert.equal(m.html.split("<img").length - 1, 1);
  assert.ok(m.html.includes('src="https://x.example/icon-192.png"'));
  assert.equal(m.html.split("<a href=").length - 1, 1);
  assert.ok(m.html.indexOf("Lanna Care for Animals") < m.html.indexOf("Release notes</h2>"));
  assert.ok(!m.html.includes("<b>") && !/<li[^>]*><strong>a/.test(m.html), "notes are plain sentences, not bold");
});
test("release mail: a note with markup is escaped", () => {
  const m = buildReleaseMail([{ ...one[0], notes: ["<b>x</b> & y"] }], "https://x.example", DEFAULT_SHELTER_NAMES);
  assert.ok(m.html.includes("&lt;b&gt;x&lt;/b&gt; &amp; y") && !m.html.includes("<b>x"));
});
