import assert from "node:assert/strict";
import { test } from "node:test";
import { note, noted, rememberPageFiles, sessionKey, wasShownOnPage } from "./page-files.ts";

const as = (token) => ({ auth: { getSession: async () => ({ data: { session: token ? { access_token: token } : null } }) } });

test("a picture the page showed is allowed for that session, and only the files it showed", async () => {
  await rememberPageFiles(as("me"), "shelter-1", ["a", "b"]);
  assert.equal(await wasShownOnPage(as("me"), "shelter-1", "a"), true);
  assert.equal(await wasShownOnPage(as("me"), "shelter-1", "c"), false);
});

test("the same link is not allowed for another login, another shelter or nobody", async () => {
  await rememberPageFiles(as("me"), "shelter-1", ["a"]);
  assert.equal(await wasShownOnPage(as("them"), "shelter-1", "a"), false);
  assert.equal(await wasShownOnPage(as("me"), "shelter-2", "a"), false);
  assert.equal(await wasShownOnPage(as(null), "shelter-1", "a"), false);
});

test("a signed-out page notes nothing", async () => {
  await rememberPageFiles(as(null), "shelter-1", ["z"]);
  assert.equal(sessionKey(null, "shelter-1"), null);
  assert.equal(sessionKey("", "shelter-1"), null);
  assert.equal(await wasShownOnPage(as(null), "shelter-1", "z"), false);
});

test("it lasts five minutes", () => {
  note("k", ["a"], 0);
  assert.equal(noted("k", "a", 5 * 60_000 - 1), true);
  assert.equal(noted("k", "a", 5 * 60_000), false);
});

test("the list cannot grow without end: the oldest files and sessions go first", () => {
  note("big", Array.from({ length: 501 }, (_, i) => `f${i}`), 0);
  assert.deepEqual([noted("big", "f0", 1), noted("big", "f1", 1), noted("big", "f500", 1)], [false, true, true]);
  note("first", ["a"], 0);
  for (let i = 0; i < 500; i++) note(`s${i}`, ["a"], 0);
  assert.deepEqual([noted("first", "a", 1), noted("s0", "a", 1), noted("s499", "a", 1)], [false, true, true]);
});
