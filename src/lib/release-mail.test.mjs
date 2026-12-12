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
test("deploy.mjs mails through the router, with the product's names for the product class and no Lanna literal (#shnm8, #rmaud)", () => {
  // If this fails, the release email may be about to name a shelter it should not. Each shelter's own name now comes from its
  // shelters row via namesFromRow(), which falls back to the PRODUCT, never to Lanna.
  const src = fs.readFileSync(new URL("../../scripts/deploy.mjs", import.meta.url), "utf8");
  assert.ok(src.includes("routeReleaseMails(majors, SITE_ORIGINS[envName], PRODUCT_NAMES,"));
  assert.ok(!src.includes("DEFAULT_SHELTER_NAMES"));
  assert.ok(!/roles\.key=eq/.test(src) && src.includes("roles.is_admin=eq.true"), "admin is the is_admin column, never a role name");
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
