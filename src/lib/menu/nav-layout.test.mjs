import test from "node:test";
import assert from "node:assert/strict";
import { HUBS } from "../permissions/routes.ts";
import { EMPTY_LAYOUT, boxesOf, deleteReplica, homeOf, layoutFromRows, moveItem, replicateItem, rowsFromLayout } from "./nav-layout.ts";

const defaults = { "/a": "money", "/b": "place", "/c": "residents", "/d": "people" };
const routes = Object.keys(defaults);

// A small seeded generator so a failure can be replayed.
function rng(seed) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); }

test("no sequence of moves, replicates and deletes leaves an original in zero boxes or two", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed);
    let l = EMPTY_LAYOUT;
    for (let i = 0; i < 60; i++) {
      const route = routes[Math.floor(r() * routes.length)];
      const hub = HUBS[Math.floor(r() * HUBS.length)];
      const op = Math.floor(r() * 3);
      l = op === 0 ? moveItem(l, defaults, route, hub) : op === 1 ? replicateItem(l, defaults, route, hub) : deleteReplica(l, route, hub);
      for (const p of routes) {
        const boxes = boxesOf(l, defaults, p);
        assert.equal(new Set(boxes).size, boxes.length, `seed ${seed}: ${p} twice in one box`);
        assert.ok(boxes.length >= 1 && boxes[0] === homeOf(l, defaults, p), `seed ${seed}: ${p} has no original`);
        assert.ok(!(l.replicas[p] ?? []).includes(boxes[0]), `seed ${seed}: replica sits in the home box`);
      }
      // survives the round trip through the table's rows
      const back = layoutFromRows(rowsFromLayout(l), defaults);
      for (const p of routes) assert.deepEqual(boxesOf(back, defaults, p).slice().sort(), boxesOf(l, defaults, p).slice().sort());
    }
  }
});

test("delete cannot touch an original, and replicate refuses the home box", () => {
  let l = replicateItem(EMPTY_LAYOUT, defaults, "/a", "money");
  assert.deepEqual(l, EMPTY_LAYOUT);
  l = deleteReplica(EMPTY_LAYOUT, "/a", "money");
  assert.deepEqual(boxesOf(l, defaults, "/a"), ["money"]);
  l = moveItem(EMPTY_LAYOUT, defaults, "/a", "place");
  assert.deepEqual(deleteReplica(l, "/a", "place"), l);
  assert.deepEqual(boxesOf(l, defaults, "/a"), ["place"]);
});

test("rows naming an unknown page or hub, or a second original, are ignored", () => {
  const l = layoutFromRows(
    [{ route: "/zzz", hub: "money", is_replica: false }, { route: "/a", hub: "nowhere", is_replica: false }, { route: "/a", hub: "place", is_replica: false }, { route: "/a", hub: "people", is_replica: false }],
    defaults,
  );
  assert.deepEqual(boxesOf(l, defaults, "/a").length, 1);
});
