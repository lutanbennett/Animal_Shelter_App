import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CLONE_SPEC,
  MIRROR_SPEC,
  judgePiJob,
  notOnPi,
  readPiJob,
  shelterFoldersIn,
  unopenedJudgement,
} from "./pi-jobs.ts";

// The Pi's real files on 2026-11-29, read over Meshnet after the disk was
// unlocked, so the reader is pinned to what the jobs actually write.
const REAL_MIRROR =
  '{"lastAttempt":"2026-11-29T10:22:48.206Z","lastSuccess":"2026-11-29T10:35:11.574Z","result":"ok","detail":"{\\"new\\":586,\\"changed\\":0,\\"same\\":962,\\"gone\\":8,\\"failed\\":0,\\"skipped\\":2}","counts":{"new":586,"changed":0,"same":962,"gone":8,"failed":0,"skipped":2}}\n';
const REAL_CLONE = '{"lastAttempt":"2026-11-28T22:05:25Z","lastSuccess":"2026-11-28T22:05:25Z","result":"ok","detail":"/dev/sda"}\n';

const at = (iso) => new Date(iso);
const after = (iso, hours) => new Date(Date.parse(iso) + hours * 3_600_000);
const file = (o) => JSON.stringify(o);
const MIRROR_OK = "2026-11-29T10:35:11.574Z";

test("the Pi's real mirror file is green, with its counts and the shelter folders", () => {
  const j = judgePiJob(MIRROR_SPEC, REAL_MIRROR, at("2026-11-29T12:00:00Z"), ["first-shelter"]);
  assert.equal(j.state, "ok");
  assert.equal(j.facts.result, "ok");
  assert.equal(j.facts.ageHours, 1.4);
  assert.equal(j.facts.counts.new, 586);
  assert.deepEqual(j.facts.shelterFolders, ["first-shelter"]);
});

test("the Pi's real clone file is green a day later", () => {
  const j = judgePiJob(CLONE_SPEC, REAL_CLONE, at("2026-11-29T22:00:00Z"));
  assert.equal(j.state, "ok");
  assert.equal(j.facts.counts, null);
});

test("AGE ALONE turns a mirror whose last result still says ok amber, then red", () => {
  // The shape of 2026-11-12: nothing new is written, so result stays "ok" for ever.
  assert.equal(judgePiJob(MIRROR_SPEC, REAL_MIRROR, after(MIRROR_OK, 30)).state, "ok");
  const amber = judgePiJob(MIRROR_SPEC, REAL_MIRROR, after(MIRROR_OK, 30.2));
  assert.equal(amber.state, "warn");
  assert.match(amber.error, /last succeeded 30 hours ago/);
  assert.equal(judgePiJob(MIRROR_SPEC, REAL_MIRROR, after(MIRROR_OK, 50)).state, "warn");
  const red = judgePiJob(MIRROR_SPEC, REAL_MIRROR, after(MIRROR_OK, 18 * 24));
  assert.equal(red.state, "fail");
  assert.match(red.error, /18 days ago/);
});

test("the clone is weekly: a week is green, 8 days amber, 15 days red", () => {
  const ok = "2026-11-28T22:05:25Z";
  assert.equal(judgePiJob(CLONE_SPEC, REAL_CLONE, after(ok, 7 * 24 + 1)).state, "ok");
  assert.equal(judgePiJob(CLONE_SPEC, REAL_CLONE, after(ok, 8 * 24 + 1)).state, "warn");
  assert.equal(judgePiJob(CLONE_SPEC, REAL_CLONE, after(ok, 15 * 24 + 1)).state, "fail");
});

test("a failed mirror night is amber while the last success is fresh, red once it is old", () => {
  const f = (now) =>
    judgePiJob(MIRROR_SPEC, file({ lastAttempt: now, lastSuccess: MIRROR_OK, result: "failed", detail: "HTTP 500" }), at(now));
  const fresh = f("2026-11-30T04:10:00Z");
  assert.equal(fresh.state, "warn");
  assert.match(fresh.error, /"failed": HTTP 500/);
  assert.equal(f("2026-12-02T04:10:00Z").state, "fail");
});

test("a failed clone is red at once: it writes over the spare disk in place", () => {
  const j = judgePiJob(
    CLONE_SPEC,
    file({ lastAttempt: "2026-12-06T22:05:00Z", lastSuccess: "2026-11-28T22:05:25Z", result: "failed", detail: "rpi-clone exited non-zero" }),
    at("2026-12-06T22:10:00Z"),
  );
  assert.equal(j.state, "fail");
  assert.match(j.error, /rpi-clone exited non-zero/);
});

test("a spare disk that is not plugged in is amber, and red once the last clone is old", () => {
  const absent = (now) =>
    judgePiJob(CLONE_SPEC, file({ lastAttempt: now, lastSuccess: "2026-11-28T22:05:25Z", result: "absent", detail: "spare drive not plugged in" }), at(now));
  assert.equal(absent("2026-12-06T22:05:00Z").state, "warn");
  assert.equal(absent("2026-12-20T22:05:00Z").state, "fail");
});

test("never having succeeded is red, whatever the last run said", () => {
  const j = judgePiJob(MIRROR_SPEC, file({ lastAttempt: "2026-11-29T04:00:00Z", lastSuccess: "", result: "failed", detail: "x" }), at("2026-11-29T05:00:00Z"));
  assert.equal(j.state, "fail");
  assert.match(j.error, /never completed/);
  assert.equal(j.facts.ageHours, null);
});

test("a garbled file is amber, a status with no result is amber, a future success counts as now", () => {
  assert.equal(judgePiJob(MIRROR_SPEC, '{"lastAtt', at(MIRROR_OK)).state, "warn");
  assert.equal(judgePiJob(MIRROR_SPEC, "[]", at(MIRROR_OK)).facts.unreadable, "garbled");
  assert.equal(judgePiJob(MIRROR_SPEC, file({ lastSuccess: MIRROR_OK }), at(MIRROR_OK)).state, "warn");
  assert.equal(judgePiJob(MIRROR_SPEC, REAL_MIRROR, after(MIRROR_OK, -5)).facts.ageHours, 0);
});

test("A MISSING FILE IS RED, as loud as a failed run; a file we may not read is amber", () => {
  const missing = unopenedJudgement(MIRROR_SPEC, Object.assign(new Error("x"), { code: "ENOENT" }), "/mnt/the-mirror/_mirror/status.json");
  assert.equal(missing.state, "fail");
  assert.match(missing.error, /not be unlocked and mounted/);
  assert.equal(missing.facts.unreadable, "missing");
  const clone = unopenedJudgement(CLONE_SPEC, Object.assign(new Error("x"), { code: "ENOENT" }), "/var/lib/the-spare/status.json");
  assert.equal(clone.state, "fail");
  const denied = unopenedJudgement(MIRROR_SPEC, Object.assign(new Error("x"), { code: "EACCES" }), "/mnt/the-mirror/_mirror/status.json");
  assert.equal(denied.state, "warn");
  assert.equal(denied.facts.unreadable, "noPermission");
});

test("off the Pi the tile is grey, not red", () => {
  assert.deepEqual(notOnPi().state, "off");
  assert.equal(notOnPi().facts.unreadable, "notOnPi");
});

test("shelter folders: every directory but _mirror, _platform and lost+found", () => {
  const d = (name, isDirectory = true) => ({ name, isDirectory });
  assert.deepEqual(shelterFoldersIn([d("_mirror"), d("_platform"), d("lost+found"), d("first-shelter"), d("notes.txt", false), d("second")]), ["first-shelter", "second"]);
});

test("readPiJob on real files: an unmounted mirror (empty mount point) is red; a mounted one lists its shelters", async () => {
  const root = mkdtempSync(join(tmpdir(), "pi-jobs-"));
  try {
    // The 2026-11-12 shape: the mount point exists and is empty.
    const empty = await readPiJob(MIRROR_SPEC, join(root, "_mirror", "status.json"), root);
    assert.equal(empty.state, "fail");
    assert.equal(empty.facts.unreadable, "missing");

    mkdirSync(join(root, "_mirror"));
    mkdirSync(join(root, "_platform"));
    mkdirSync(join(root, "first-shelter"));
    writeFileSync(join(root, "_mirror", "status.json"), REAL_MIRROR);
    const ok = await readPiJob(MIRROR_SPEC, join(root, "_mirror", "status.json"), root, at("2026-11-29T12:00:00Z"));
    assert.equal(ok.state, "ok");
    assert.deepEqual(ok.facts.shelterFolders, ["first-shelter"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("#mrmlt: a multi-shelter run that could not copy one shelter is amber and NAMES it, then red as it ages", () => {
  const f = file({
    lastAttempt: "2026-11-30T10:00:00Z",
    lastSuccess: MIRROR_OK,
    result: "failed",
    detail: "not copied: second-shelter: could not get a Drive access token (invalid_grant): this account's Google connection may be dead",
    counts: { new: 0, changed: 0, same: 1548, gone: 0, failed: 0, skipped: 2 },
    shelters: {
      "first-shelter": { result: "ok", lastAttempt: "2026-11-30T10:00:00Z", lastSuccess: "2026-11-30T10:10:00Z" },
      "second-shelter": { result: "failed", lastAttempt: "2026-11-30T10:00:00Z", lastSuccess: null },
    },
  });
  const amber = judgePiJob(MIRROR_SPEC, f, after(MIRROR_OK, 20), ["first-shelter", "second-shelter"]);
  assert.equal(amber.state, "warn");
  assert.match(amber.error, /second-shelter/);
  // lastSuccess is the last run that copied EVERY connected shelter, so first-shelter's fresh copy does not keep it green.
  assert.equal(judgePiJob(MIRROR_SPEC, f, after(MIRROR_OK, 24 * 10), null).state, "fail");
});
