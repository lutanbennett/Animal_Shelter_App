import test from "node:test";
import assert from "node:assert/strict";
import { SHEET, birthYears, bothLanguages, offerablePhotos, pairingList } from "./playing-card.ts";

test("the sheet is the printed template and fits inside A4's 10 mm margins", () => {
  assert.equal(SHEET.cardW, 85.6);
  assert.ok(2 * SHEET.cardW + SHEET.gutter <= 210 - 2 * SHEET.margin);
  assert.ok(5 * SHEET.cardH + 4 * SHEET.rowGap <= 297 - 2 * SHEET.margin);
});

test("both years, marked as approximate", () => {
  assert.equal(birthYears(8, "2026-06-01"), "~2018 / 2561");
  assert.equal(birthYears(null, "2026-06-01"), null);
});

test("a missing translation is left missing, never filled with the other language", () => {
  assert.deepEqual(bothLanguages("Playful", undefined), { en: "Playful", th: null });
  assert.deepEqual(bothLanguages("ขี้เล่น", { en: "Playful" }), { en: "Playful", th: "ขี้เล่น" });
  assert.deepEqual(bothLanguages("  ", { th: "x" }), { en: null, th: null });
});

test("only public_ok photos are offered: never pending, private, medical or video", () => {
  const row = (drive_file_id, extra = {}) => ({ drive_file_id, sub_folder: null, media_kind: "photo", file_name: "a.jpg", approval: "public_ok", ...extra });
  const rows = [
    row("ok"),
    row("pending", { approval: "pending" }),
    row("private", { approval: "private" }),
    row("medical", { sub_folder: " Medical " }),
    row("film", { media_kind: "video" }),
    row("filmByName", { media_kind: null, file_name: "clip.MOV" }),
    row("both"),
    row("both", { sub_folder: "medical" }),
    row("profile"),
  ];
  assert.deepEqual(offerablePhotos(rows, "profile"), ["profile", "ok"]);
});

test("the chip list keeps the order it is given, with the full link and the place on the sheet", () => {
  const cards = Array.from({ length: 11 }, (_, i) => ({ code: `R-${String(11 - i).padStart(4, "0")}`, name: `Dog ${i}`, thaiName: null }));
  const text = pairingList(cards, "https://example.org");
  assert.deepEqual([...text.matchAll(/https:\/\/example\.org\/r\/(R-\d{4})/g)].map((m) => m[1]), cards.map((c) => c.code));
  assert.match(text, /11\.  R-0001  Dog 10  \[sheet 2, card 1\]/);
});
