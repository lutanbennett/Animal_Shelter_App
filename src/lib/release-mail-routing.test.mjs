// Who the release email goes to (#rmaud): one email per recipient class, each reading only the notes it may see.
import test from "node:test";
import assert from "node:assert/strict";
import { releasesForClass, routeReleaseMails } from "./release-mail-routing.ts";
import { PRODUCT_NAMES } from "./shelter-names-default.ts";
import { isNoteForReader, isNoteListed } from "./release-audience.ts";
import { parsePermissions } from "./permissions/can.ts";

const rel = (notes) => [{ version: "1.0.0", date: "2026-01-01", title: "T", major: true, notes }];
const A = { id: "a", names: { displayName: "Alpha Shelter", shortName: "Alpha" }, admins: ["a@x.test"] };
const B = { id: "b", names: { displayName: "Beta Shelter", shortName: "Beta" }, admins: ["b@x.test", "b2@x.test"] };
const route = (list, productAdmins = ["p@x.test"], shelters = [A, B]) =>
  routeReleaseMails(list, "https://x.test", PRODUCT_NAMES, productAdmins, shelters);

test("a release whose notes are all product-level mails no shelter at all", () => {
  const out = route(rel([{ text: "console thing", platform: true }]));
  assert.equal(out.length, 1);
  assert.equal(out[0].audience, "platform");
  assert.deepEqual(out[0].to, ["p@x.test"]);
  assert.ok(!/Alpha|Beta/.test(out[0].mail.text + out[0].mail.html));
});

test("a release with only shelter notes mails each shelter under its own name and never the product administrators", () => {
  const out = route(rel(["for everyone", { text: "card", cards: ["record_weight"] }, { text: "adm", admin: true }]));
  assert.deepEqual(out.map((m) => m.audience), ["a", "b"]);
  assert.ok(out[0].mail.text.includes("Alpha Shelter") && !out[0].mail.text.includes("Beta"));
  assert.ok(out[1].mail.text.includes("Beta Shelter") && !out[1].mail.text.includes("Alpha"));
  assert.deepEqual(out[1].to, ["b@x.test", "b2@x.test"]);
  assert.ok(out[0].mail.text.includes("card") && out[0].mail.text.includes("adm"), "Admin sees card and admin notes, as on /releases");
});

test("a mixed release splits: product note only to product admins, the rest only to shelters", () => {
  const out = route(rel(["shared", { text: "console only", platform: true }]));
  const p = out.find((m) => m.audience === "platform");
  assert.ok(p.mail.text.includes("console only") && !p.mail.text.includes("shared"));
  for (const m of out.filter((m) => m.audience !== "platform")) {
    assert.ok(m.mail.text.includes("shared") && !m.mail.text.includes("console only"));
  }
});

test("a shelter with no admin email, and a product class with nobody, get no email", () => {
  assert.equal(route(rel(["x"]), [], [{ ...A, admins: [] }]).length, 0);
  assert.equal(route(rel([{ text: "p", platform: true }]), []).length, 0);
});

test("a release with no note a class may see is dropped from that class's email", () => {
  const two = [...rel(["s"]), { ...rel([{ text: "p", platform: true }])[0], version: "1.1.0" }];
  assert.deepEqual(releasesForClass(two, "shelter").map((r) => r.version), ["1.0.0"]);
  assert.deepEqual(releasesForClass(two, "platform").map((r) => r.version), ["1.1.0"]);
});

test("each shelter's mail wears its own logo, a shelter without one the mark, and the product administrators always the mark", () => {
  const mark = "https://x.test/icon-192.png";
  const own = "https://a.test/api/shelter-logo?v=a";
  const out = routeReleaseMails(rel(["s", { text: "p", platform: true }]), "https://x.test", PRODUCT_NAMES, ["p@x.test"], [{ ...A, logoUrl: own }, B], mark);
  const html = (who) => out.find((m) => m.audience === who).mail.html;
  assert.ok(html("a").includes(own) && !html("a").includes(mark));
  assert.ok(html("b").includes(mark) && !html("b").includes(own));
  assert.ok(html("platform").includes(mark) && !html("platform").includes(own));
});

test("recipients are de-duplicated within a class", () => {
  const out = route(rel(["x"]), [], [{ ...A, admins: ["a@x.test", "a@x.test"] }]);
  assert.deepEqual(out[0].to, ["a@x.test"]);
});

test("a platform note is never listed or shown on /releases, to Admin or anyone", () => {
  const admin = parsePermissions({ role: { key: "admin", name: "A", name_th: null, home_path: null }, is_admin: true, permissions: {} });
  const n = { text: "p", platform: true };
  assert.equal(isNoteListed(n, admin), false);
  assert.equal(isNoteForReader(n, admin), false);
  assert.equal(isNoteForReader(n, null), false);
  assert.equal(isNoteListed("plain", null), true);
});
