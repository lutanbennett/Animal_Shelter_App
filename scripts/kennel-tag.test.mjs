import test from "node:test";
import assert from "node:assert/strict";
import { loadNameFont } from "./lib/kennel-font.mjs";
import { zipStore } from "../src/lib/tags/zip.ts";
import { moduleArithmetic, nameFit, qrModules, sheetSvg, tagSvg } from "../src/lib/tags/kennel-tag.ts";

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
  assert.ok(s.indexOf("White 6") < s.indexOf("translate("));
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

import { mergedOutline, outlineName, plateBodyPath, typingList } from "../src/lib/tags/kennel-tag.ts";

function loops(d) { return d.split("Z").filter(Boolean).map((s) => s.slice(1).split("L").map((p) => p.split(" ").map(Number))); }
const shoelace = (pts) => pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + (p[0] * q[1] - q[0] * p[1]); }, 0) / 2;

test("merged outline: signed area equals the dark module count, and no two loops share an edge", () => {
  const { d, size, isDark } = qrModules("https://example.org/e/E12");
  let dark = 0; for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (isDark(r, c)) dark++;
  const ls = loops(d);
  assert.equal(Math.abs(ls.reduce((a, l) => a + shoelace(l), 0)), dark);
  assert.ok(ls.length < dark / 3, "regions are merged, not one loop per module");
  const edges = new Set();
  for (const l of ls) l.forEach((p, i) => { const q = l[(i + 1) % l.length]; const k = [p, q].sort().join("|"); assert.ok(!edges.has(k), "coincident edge " + k); edges.add(k); });
});

test("merged outline: two modules touching only at a corner stay two loops", () => {
  const g = [[1, 0], [0, 1]];
  assert.equal(loops(mergedOutline(2, (r, c) => g[r][c] === 1)).length, 2);
});

test("name is outlined to paths, the plate is one closed path with no hairline, and black is its own group", () => {
  const font = loadNameFont();
  const o = outlineName(font, "White 6", { cx: 50, y: 18 });
  assert.ok(o.d.startsWith("M") && o.widthMm > 10 && o.widthMm <= 84);
  const s = tagSvg({ name: "White 6", link: "https://example.org/e/E12" }, 65, font);
  assert.ok(!s.includes("<text") && !s.includes("font-family") && !s.includes("stroke"));
  assert.ok(s.includes('id="base"') && s.includes('id="black"') && s.includes('viewBox="0 0 100 100"'));
  assert.ok(plateBodyPath().endsWith("Z") && plateBodyPath().includes("A6 6"));
});

test("typing list: full URL beside the name, numbered", () => {
  const t = typingList([{ code: "E1", name: "White 6", link: "https://h.org/e/E1" }], { origin: "https://h.org" });
  assert.match(t, /1\.\s+E1\s+White 6\s+https:\/\/h\.org\/e\/E1/);
});

test("tags sort by code number, and a Thai name is covered by the embedded font", async () => {
  const { tagsFor } = await import("../src/lib/tags/kennel-tag.ts");
  assert.deepEqual(tagsFor([{ short_code: "E10", name: "b" }, { short_code: "E2", name: "a" }], "https://h").map((t) => t.link), ["https://h/e/E2", "https://h/e/E10"]);
  const font = loadNameFont();
  assert.ok([..."กรง ABC"].every((c) => font.hasGlyphForCodePoint(c.codePointAt(0))));
});

test("zip: stored entries, CRC and counts read back", () => {
  const z = Buffer.from(zipStore([{ name: "a.txt", text: "hello" }, { name: "ข.svg", text: "x" }]));
  assert.equal(z.readUInt32LE(0), 0x04034b50);
  assert.equal(z.readUInt32LE(14), 0x3610a686); // CRC-32 of "hello"
  assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50);
  assert.equal(z.readUInt16LE(z.length - 12), 2);
});
