import test from "node:test";
import assert from "node:assert/strict";
import { hubPageTiles, opensAnyInHub } from "./hub-pages.ts";
import { moveItem, replicateItem, EMPTY_LAYOUT } from "./nav-layout.ts";
import { defaultHomes } from "./hub-pages.ts";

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
