import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { QUEUE_PAGE_SIZE, queuePage, queuePageCount, queuePageParam, queueRows } from "./queue-paging.ts";

test("a page is at most 20 photos, and the pages cover the queue with no gap or overlap", () => {
  assert.equal(QUEUE_PAGE_SIZE, 20);
  assert.deepEqual([queueRows(1), queueRows(2)], [[0, 19], [20, 39]]);
  assert.deepEqual([0, 1, 20, 21, 324].map(queuePageCount), [1, 1, 1, 2, 17]);
});

test("a bad page is the first and a page past the end is the last, never an empty list", () => {
  for (const raw of [undefined, "", "0", "-2", "x", ["2"]]) assert.equal(queuePage(raw, 324), 1);
  assert.equal(queuePage("3", 324), 3);
  assert.equal(queuePage("18", 324), 17);
  assert.equal(queuePage("2", 20), 1);
  assert.equal(queuePage("5", 0), 1);
});

test("tabs page separately", () => assert.notEqual(queuePageParam("who"), queuePageParam("projects")));

test("every photo queue is read a page at a time", () => {
  for (const [file, loaders] of [["approval.ts", 4], ["pending.ts", 1]]) {
    const src = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal(src.split(".range(...queueRows(page))").length - 1, loaders, file);
  }
});
