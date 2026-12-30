import assert from "node:assert/strict";
import { test } from "node:test";
import { figuresFrom } from "./figures.ts";

test("groups per shelter, orders weeks oldest first, drops malformed rows", () => {
  const m = figuresFrom([
    { shelter_id: "a", figure: "animals.in_care", week: null, n: 3 },
    { shelter_id: "a", figure: "activity.people", week: "2026-12-28", n: 2 },
    { shelter_id: "a", figure: "activity.people", week: "2026-12-21", n: 0 },
    { shelter_id: "a", figure: "animals.deaths", week: null, n: null },
    { shelter_id: "b", figure: "animals.in_care", week: null, n: 0 },
  ]);
  assert.equal(m.get("a").counts["animals.in_care"], 3);
  assert.deepEqual(m.get("a").weeks["activity.people"].map((w) => w.n), [0, 2]);
  assert.equal("animals.deaths" in m.get("a").counts, false);
  assert.equal(m.get("b").counts["animals.in_care"], 0);
});

test("no rows is an empty map", () => assert.equal(figuresFrom(null).size, 0));
