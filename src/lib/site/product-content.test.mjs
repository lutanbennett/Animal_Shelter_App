import test from "node:test";
import assert from "node:assert/strict";
import { loadProductPage, approvedThai, productText, productPhotoId, overlayKeys, renderedProductKeys, isRenderedKey, overlayProductText } from "./product-content.ts";

const client = (answer, seen = {}) => ({
  from: (view) => ({ select: () => ({ eq: (c, v) => { Object.assign(seen, { view, c, v }); return { returns: async () => answer }; } }) }),
});

test("rows become a map by key, read from the public view for that page", async () => {
  const seen = {};
  // The Thai is the APPROVED translation riding on the view (#ptxlq), never the old `th` column: a stale value in that column is ignored.
  const m = await loadProductPage(client({ data: [{ key: "heading", en: "Hi", th: "old column", translations: { en: { th: "สวัสดี" } }, drive_file_id: "f1" }] }, seen), "home");
  assert.deepEqual(seen, { view: "public_platform_content", c: "page", v: "home" });
  assert.deepEqual(m.get("heading"), { en: "Hi", th: "สวัสดี", tr: { th: "สวัสดี", lo: "" }, driveFileId: "f1" });
});

test("a line with no approved translation has no Thai, so a Thai visitor is shown the English (pending, draft and stale never reach the view)", async () => {
  const m = await loadProductPage(client({ data: [{ key: "k", en: "English line", th: "สวัสดีเก่า", translations: null, drive_file_id: null }] }), "home");
  assert.equal(m.get("k").th, "");
  assert.equal(productText(m, "k", "th", "dict"), "English line");
  assert.equal(approvedThai(undefined), "");
  assert.equal(approvedThai({ en: { vi: "other language" } }), "");
});

test("a failed or empty read is an empty page, not a throw", async () => {
  assert.equal((await loadProductPage(client({ data: null, error: { message: "x" } }), "home")).size, 0);
});

const m = new Map([
  ["a", { en: "Hello", th: "สวัสดี", driveFileId: null }],
  ["b", { en: "Only English", th: "  ", driveFileId: " f2 " }],
  ["c", { en: "", th: "", driveFileId: null }],
]);

test("Thai is used when written, English otherwise", () => {
  assert.equal(productText(m, "a", "th"), "สวัสดี");
  assert.equal(productText(m, "a", "en"), "Hello");
  assert.equal(productText(m, "b", "th"), "Only English");
});

test("a missing key or a blank line gives the fallback", () => {
  assert.equal(productText(m, "zzz", "en", "dict"), "dict");
  assert.equal(productText(m, "c", "th", "dict"), "dict");
  assert.equal(productText(m, "zzz", "en"), "");
});

test("photo id is trimmed, null when none", () => {
  assert.equal(productPhotoId(m, "b"), "f2");
  assert.equal(productPhotoId(m, "a"), null);
  assert.equal(productPhotoId(m, "zzz"), null);
});


test("overlayKeys names exactly the keys overlayProductText asks for (#hsfl0)", () => {
  const base = { heading: "H", bands: [{ name: "a", mock: { rows: [["x"]] } }], slug: "s", features: { a: { lead: "l" } } };
  const keys = overlayKeys(base, ["features", "slug"]);
  assert.deepEqual([...keys].sort(), ["bands.0.mock.rows.0.0", "bands.0.name", "heading"]);
  const asked = [];
  const spy = new Map();
  spy.get = (k) => { asked.push(k); return undefined; };
  overlayProductText(spy, "en", base, ["features", "slug"]);
  assert.deepEqual(asked.sort(), [...keys].sort());
});

test("renderedProductKeys marks a key no page reads as inert, and an unknown page as inert", () => {
  const about = { heading: "H", otherPages: "o", bands: [{ slug: "x", name: "a", mock: { title: "m" } }, { slug: "y", name: "b", mock: { title: "m" } }], features: { residents: { lead: "l" } } };
  const r = renderedProductKeys(about, ["residents"], "cooper");
  assert.equal(isRenderedKey(r, "home", "heading"), true);
  assert.equal(isRenderedKey(r, "home", "hero.photo"), true);
  assert.equal(isRenderedKey(r, "home", "bands.0.mock.title"), true);
  assert.equal(isRenderedKey(r, "home", "bands.1.name"), true);
  assert.equal(isRenderedKey(r, "home", "bands.1.mock.title"), false);
  assert.equal(isRenderedKey(r, "home", "bands.1.slug"), false);
  assert.equal(isRenderedKey(r, "home", "otherPages"), false);
  assert.equal(isRenderedKey(r, "home", "readMore"), false);
  assert.equal(isRenderedKey(r, "feature-residents", "lead"), true);
  assert.equal(isRenderedKey(r, "feature-residents", "photo"), true);
  assert.equal(isRenderedKey(r, "cooper", "story"), true);
  assert.equal(isRenderedKey(r, "nowhere", "heading"), false);
});
