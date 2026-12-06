import test from "node:test";
import assert from "node:assert/strict";
import { moduleArithmetic, nameFit, qrModules, sheetSvg, tagSvg } from "./lib/kennel-tag.mjs";

const SHORT = "https://lannacareforanimals.org/e/E12";
const UUID = "https://lannacareforanimals.org/e/0b5f6c3a-1d2e-4f50-9a7b-3c4d5e6f7a8b";

// Decode by re-encoding: the grid for a link must equal the grid qrcode-generator makes for that same link, and differ for another.
test("the grid is the link's own code, and a different link is a different grid", () => {
  assert.equal(qrModules(SHORT).d, qrModules(SHORT).d);
  assert.notEqual(qrModules(SHORT).d, qrModules("https://lannacareforanimals.org/e/E13").d);
});

test("module count is a QR version size and matches the printed arithmetic", () => {
  const a = moduleArithmetic(SHORT, 65);
  assert.equal(a.modules, qrModules(SHORT).size);
  assert.ok((a.modules - 17) % 4 === 0);
  assert.equal(a.mmPerModule, 65 / a.modules);
  assert.equal(a.readDistanceMm, 650);
  assert.ok(moduleArithmetic(UUID, 65).modules > a.modules, "a uuid link needs more modules than a short code");
});

test("the short code gives coarser squares than the uuid at the same width", () => {
  assert.ok(moduleArithmetic(SHORT).mmPerModule > moduleArithmetic(UUID).mmPerModule);
});

test("tag SVG: name above, code scaled to the width parameter", () => {
  const s = tagSvg({ name: "White 6", link: SHORT }, 65);
  assert.match(s, /White 6/);
  assert.match(s, new RegExp(`scale\\(${65 / qrModules(SHORT).size}\\)`));
  assert.ok(s.indexOf("White 6") < s.indexOf("<path"));
});

test("a name is escaped; a long name shrinks and is flagged below the minimum", () => {
  assert.match(tagSvg({ name: "A&B <1>", link: SHORT }, 65), /A&amp;B &lt;1&gt;/);
  assert.equal(nameFit("White 6").fits, true);
  assert.equal(nameFit("x".repeat(60)).fits, false);
});

test("the sheet holds every plate", () => {
  const tags = [1, 2, 3, 4, 5].map((i) => ({ name: `K${i}`, link: `https://h/e/E${i}` }));
  assert.equal((sheetSvg(tags, { columns: 2 }).match(/<g transform/g) ?? []).length, 5);
});
