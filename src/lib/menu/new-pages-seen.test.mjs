import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_LAYOUT } from "./nav-layout.ts";
import { isNewPage, mergeSeen, parseSeen } from "./new-pages.ts";

const now = new Date("2026-12-25T00:00:00Z");
const route = { path: "/explorer", newSince: "2026-12-20" };
const old = { path: "/explorer", newSince: "2026-09-01" };

test("dismissed in the store hides it with no cookie", () => {
  assert.equal(isNewPage(route, EMPTY_LAYOUT, mergeSeen(["/explorer"], parseSeen(undefined)), now), false);
});
test("dismissed in the cookie hides it with no store row", () => {
  assert.equal(isNewPage(route, EMPTY_LAYOUT, mergeSeen([], parseSeen("/explorer")), now), false);
});
test("neither shows it within 60 days", () => {
  assert.equal(isNewPage(route, EMPTY_LAYOUT, mergeSeen([], []), now), true);
});
test("after 60 days nothing shows either way", () => {
  assert.equal(isNewPage(old, EMPTY_LAYOUT, [], now), false);
  assert.equal(isNewPage(old, EMPTY_LAYOUT, ["/explorer"], now), false);
});
