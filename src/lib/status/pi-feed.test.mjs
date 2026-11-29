import test from "node:test";
import assert from "node:assert/strict";
import { sharedFeedFetch } from "./pi-feed.ts";
import { askPiAboutJob, judgeMirrorShelter, judgePiJob, MIRROR_SPEC } from "./pi-jobs.ts";
import { shelterTag, tagMirrorShelters } from "./health-feed.ts";

test("three Pi checks in one run make ONE fetch of the feed", async () => {
  let calls = 0;
  const f = sharedFeedFetch(async () => { calls++; return new Response(JSON.stringify({ ok: 1 })); }, () => 1_000);
  const bodies = await Promise.all([f("https://pi/api/status/health"), f("https://pi/api/status/health"), f("https://pi/api/status/health")].map((p) => p.then((r) => r.text())));
  assert.equal(calls, 1);
  assert.deepEqual(bodies, Array(3).fill('{"ok":1}'));
});

test("each shelter's half of the mirror is judged on its own age", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  const j = judgePiJob(MIRROR_SPEC, JSON.stringify({
    lastAttempt: "2026-11-29T04:00:00Z", lastSuccess: "2026-11-27T04:00:00Z", result: "failed", detail: "not copied: second: token",
    shelters: {
      "first-shelter": { result: "ok", lastSuccess: "2026-11-29T04:00:00Z" },
      second: { result: "failed", lastSuccess: "2026-11-26T04:00:00Z" },
      third: { result: "not-connected", lastSuccess: null },
    },
  }), now);
  assert.equal(j.facts.shelters["first-shelter"].state, "ok");
  assert.equal(j.facts.shelters.second.state, "fail");
  assert.equal(j.facts.shelters.third.state, "off");
  assert.equal(judgeMirrorShelter("failed", 3), "warn");
});

test("the Worker reads the mirror from the feed, shelters by tag, and a silent Pi is amber", async () => {
  const token = "x".repeat(20);
  const tags = await tagMirrorShelters(token, { "first-shelter": { state: "fail", ageHours: 60, result: "failed" } });
  assert.ok(!JSON.stringify(tags).includes("first-shelter"), "the feed must not carry a shelter's name");
  const feed = { checks: { driveMirror: { state: "fail" } }, numbers: { driveMirrorLastSuccessAgeHours: 60 }, driveMirrorShelters: tags };
  const j = await askPiAboutJob("driveMirror", "pi", "k", token, async () => new Response(JSON.stringify(feed)));
  assert.equal(j.state, "fail");
  assert.match(j.error, /last succeeded 2 days ago/);
  assert.equal(j.facts.shelters[await shelterTag(token, "first-shelter")].state, "fail");
  const down = await askPiAboutJob("spareClone", "pi", "k", token, async () => new Response("", { status: 530 }));
  assert.equal(down.state, "warn");
  assert.equal(down.facts.unreadable, "noAnswer");
});
