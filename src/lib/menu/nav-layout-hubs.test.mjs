import test from "node:test";
import assert from "node:assert/strict";
import { hubPageTiles, opensAnyInHub } from "./hub-pages.ts";
import { moveItem, replicateItem, EMPTY_LAYOUT } from "./nav-layout.ts";
import { defaultHomes } from "./hub-pages.ts";
import { hubTiles } from "./hub-tiles.ts";
import { CARDS } from "../permissions/cards.ts";

// A login whose cards open nothing: a layout can place a page anywhere and it still draws nothing (layout never grants).
const nobody = { isAdmin: false, cells: {}, cards: [] };
const deep = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => "x" : deep()), apply: () => "x" });
const t = deep();

test("a saved row for a page the login's cards do not open is not drawn", () => {
  const homes = defaultHomes();
  let l = moveItem(EMPTY_LAYOUT, homes, "/management/purchasing", "people");
  l = replicateItem(l, homes, "/management/purchasing", "place");
  for (const hub of ["people", "place", "money"]) {
    assert.equal(opensAnyInHub(nobody, hub, l), false, hub);
    assert.deepEqual(hubPageTiles(nobody, hub, t, l), []);
  }
});

test("the empty layout draws exactly what no layout draws", () => {
  const admin = { isAdmin: true };
  for (const hub of ["residents", "money", "place", "people", "publicFace", "shelter"]) {
    assert.deepEqual(hubPageTiles(admin, hub, t, EMPTY_LAYOUT).map((x) => x.href), hubPageTiles(admin, hub, t).map((x) => x.href));
  }
});

import { isNewPage } from "./new-pages.ts";
import { ROUTES } from "../permissions/routes.ts";

const fresh = { path: "/management/explorer", newSince: "2026-12-22" };
const day = new Date("2026-12-24");

test("a page missing from a saved layout lands in its default hub, marked new", () => {
  const homes = defaultHomes();
  const l = moveItem(EMPTY_LAYOUT, homes, "/management/purchasing", "people");
  const admin = { isAdmin: true };
  const tiles = hubPageTiles(admin, "shelter", t, l, [], day);
  const explorer = tiles.find((x) => x.href === "/management/explorer");
  assert.ok(explorer, "explorer is in its default hub");
  assert.equal(explorer.isNew, true);
});

test("a moved page keeps its place and is not marked", () => {
  const homes = defaultHomes();
  const l = moveItem(EMPTY_LAYOUT, homes, "/management/explorer", "people");
  assert.equal(isNewPage(fresh, l, [], day), false);
  assert.ok(hubPageTiles({ isAdmin: true }, "people", t, l, [], day).some((x) => x.href === "/management/explorer"));
});

test("a dismissed flag stays dismissed, and an old page is not new", () => {
  assert.equal(isNewPage(fresh, EMPTY_LAYOUT, ["/management/explorer"], day), false);
  assert.equal(isNewPage(fresh, EMPTY_LAYOUT, [], new Date("2027-03-01")), false);
  assert.equal(isNewPage(fresh, EMPTY_LAYOUT, [], day), true);
  assert.ok(ROUTES.find((r) => r.path === fresh.path)?.newSince);
});

test("the Suppliers tile opens the suppliers list, with its sentence, not the address of one supplier's page", () => {
  const real = new Proxy({}, { get: (_, k) => (k === "nav" ? new Proxy({}, { get: (_, n) => (typeof n === "string" ? n : undefined) }) : deep()) });
  const hrefs = hubPageTiles({ isAdmin: true }, "money", real, undefined).map((x) => x.href);
  assert.ok(hrefs.includes("/management/suppliers"), hrefs.join(" "));
  assert.ok(!hrefs.includes("/suppliers"));
});

test("a login that opens What is waiting gets no hub tile for its lists; one that cannot keeps them (#onelk t2)", () => {
  const lists = ["/awaiting-documents", "/uploads/waiting", "/photos/approve", "/text/approve", "/website-updates", "/management/animal-reports"];
  const held = ["bills", "approve_photos", "approve_text", "adoption_news", "view_residents", "review_animal_reports"];
  const login = (cards) => ({ isAdmin: false, cards, cells: Object.fromEntries(cards.flatMap((c) => CARDS[c].bundle).map((b) => [b.activity, 2])) });
  const drawn = (p) => ["residents", "publicFace"].flatMap((h) => hubPageTiles(p, h, t).map((x) => x.href));
  const without = drawn(login(held));
  const with_ = drawn(login([...held, "review_hub"]));
  for (const path of lists) {
    assert.ok(without.includes(path), path + " stays");
    assert.ok(!with_.includes(path), path + " goes");
  }
  assert.ok(!hubPageTiles({ isAdmin: true }, "shelter", t).some((x) => x.href === "/admin/held-files"));
  const landing = (p) => ["operations", "management"].flatMap((s) => hubTiles(p, s, t).map((x) => x.href));
  for (const path of ["/awaiting-documents", "/text/approve", "/website-updates"]) {
    assert.ok(landing(login(held)).includes(path), path + " stays on its landing");
    assert.ok(!landing(login([...held, "review_hub"])).includes(path), path + " leaves its landing");
  }
});
