import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NAV_ICONS, SECTION_ICONS } from "../../components/hub-icons.ts";
import { ROUTES } from "../permissions/routes.ts";

// Lutan, 2026-12-29: Origins wore the food icon, and so did seven other pages, copied from the entry above them.
test("only pages about food wear the knife and fork", () => {
  const wearing = ROUTES.filter((r) => r.icon === SECTION_ICONS.diet).map((r) => r.path);
  assert.ok(wearing.length > 0, "nothing wears it, so this test proves nothing");
  assert.deepEqual(wearing.filter((p) => !/diet|feeding|ingredient|food/.test(p)), []);
});

test("no two subject headings share an icon, and none borrows the Settings gear", () => {
  const nav = readFileSync(new URL("../../app/NavLinks.tsx", import.meta.url), "utf8");
  const map = /const SUBJECT_ICON[^=]*= \{([\s\S]*?)\};/.exec(nav);
  assert.ok(map, "SUBJECT_ICON not found in NavLinks.tsx");
  const keys = [...map[1].matchAll(/^\s*\w+: "(\w+)"/gm)].map((m) => m[1]);
  assert.equal(keys.length, 6);
  const icons = keys.map((k) => NAV_ICONS[k]);
  assert.ok(icons.every(Boolean));
  assert.equal(new Set(icons).size, icons.length);
  assert.ok(!icons.includes(NAV_ICONS.settings), "the gear means Settings only");
});
