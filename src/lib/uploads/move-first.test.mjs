import { test } from "node:test";
import assert from "node:assert/strict";
import { moveThenMakeCard } from "./move-first.ts";

test("a failed move makes no card, however often it is retried", async () => {
  let cards = 0;
  const log = [];
  const steps = {
    move: async () => { throw new Error("Drive failed"); },
    moveBack: async () => { log.push("back"); },
    makeCard: async () => ++cards,
  };
  await assert.rejects(moveThenMakeCard(steps), /Drive failed/);
  await assert.rejects(moveThenMakeCard(steps), /Drive failed/);
  assert.equal(cards, 0);
  assert.deepEqual(log, ["back", "back"]);
});

test("the card is made after the move", async () => {
  const log = [];
  await moveThenMakeCard({ move: async () => log.push("move"), moveBack: async () => log.push("back"), makeCard: async () => log.push("card") });
  assert.deepEqual(log, ["move", "card"]);
});
