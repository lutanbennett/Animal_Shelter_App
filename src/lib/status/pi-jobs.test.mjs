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

// #bkloc: the nightly backup's own status file. Shaped from the Pi's backup.log for the 03:00 Bangkok run on
// 2026-12-01 ("Backups kept for production: 13 (newest dump-production-2026-11-30T2000Z.dump.age)").
import { BACKUP_SPEC } from "./pi-jobs.ts";
import { backupStatus, backupStatusPath } from "../../../scripts/lib/backup-status.mjs";

const BACKUP_RUN_AT = new Date("2026-11-30T20:01:10Z");
const REAL_BACKUP = JSON.stringify(
  backupStatus({}, { result: "ok", env: "production", newest: "dump-production-2026-11-30T2000Z.dump.age", count: 13, startedAt: "2026-11-30T20:00:01Z" }, BACKUP_RUN_AT),
);

test("backup: last night's real run is green, carrying the newest dump and the 13 kept", () => {
  const j = judgePiJob(BACKUP_SPEC, REAL_BACKUP, at("2026-12-01T09:00:00Z"));
  assert.equal(j.state, "ok");
  assert.equal(j.facts.ageHours, 13);
  assert.deepEqual(j.facts.backup, { env: "production", newest: "dump-production-2026-11-30T2000Z.dump.age", newestAt: "2026-11-30T20:01:10.000Z", count: 13 });
  assert.equal(j.facts.shelters, null);
});

test("backup: one missed night is amber, two are red", () => {
  assert.equal(judgePiJob(BACKUP_SPEC, REAL_BACKUP, after("2026-11-30T20:01:10Z", 31)).state, "warn");
  const red = judgePiJob(BACKUP_SPEC, REAL_BACKUP, after("2026-11-30T20:01:10Z", 51));
  assert.equal(red.state, "fail");
  assert.match(red.error, /daily backup last succeeded 2 days ago/);
});

test("backup: a failed night keeps the last success and newest dump, and is amber, not red", () => {
  const failed = backupStatus(JSON.parse(REAL_BACKUP), { result: "failed", env: "production", detail: "pg_dump exited with status 1." }, after("2026-11-30T20:01:10Z", 24));
  assert.equal(failed.lastSuccess, "2026-11-30T20:01:10.000Z");
  assert.equal(failed.newest, "dump-production-2026-11-30T2000Z.dump.age");
  const j = judgePiJob(BACKUP_SPEC, JSON.stringify(failed), after("2026-11-30T20:01:10Z", 24.5));
  assert.equal(j.state, "warn");
  assert.match(j.error, /pg_dump exited/);
});

test("backup: a first run that fails has never succeeded, which is red", () => {
  const j = judgePiJob(BACKUP_SPEC, JSON.stringify(backupStatus({}, { result: "failed", env: "production", detail: "x" })), new Date());
  assert.equal(j.state, "fail");
});

test("backup: no status file reads 'not reported yet' (amber), never 'no backups'", () => {
  const j = unopenedJudgement(BACKUP_SPEC, Object.assign(new Error("nope"), { code: "ENOENT" }), "/home/x/backups/status.json");
  assert.equal(j.state, "warn");
  assert.match(j.error, /has not reported yet/);
  assert.doesNotMatch(j.error, /no backups/i);
});

test("backup: the file goes beside the --local-copy folder, or where --status-file says", () => {
  const fwd = (p) => p.split(String.fromCharCode(92)).join("/");
  assert.match(fwd(backupStatusPath({ copyDir: "/home/piuser/backups/copies" })), /\/home\/piuser\/backups\/status\.json$/);
  assert.match(fwd(backupStatusPath({ statusFile: "/tmp/s.json", copyDir: "/a/b" })), /\/tmp\/s\.json$/);
  assert.equal(backupStatusPath({}), null);
});

test("backup: readPiJob reads a real file written by the writer", async () => {
  const { writeBackupStatus } = await import("../../../scripts/lib/backup-status.mjs");
  const dir = mkdtempSync(join(tmpdir(), "bkloc-"));
  try {
    const p = join(dir, "status.json");
    writeBackupStatus(p, { result: "ok", env: "production", newest: "dump-production-x.dump.age", count: 13 }, BACKUP_RUN_AT);
    const j = await readPiJob(BACKUP_SPEC, p, null, at("2026-12-01T09:00:00Z"));
    assert.equal(j.state, "ok");
    assert.equal(j.facts.backup.count, 13);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// #pigrw: the disk, judged beside the age.
import { askPiAboutJob, parseDisk } from "./pi-jobs.ts";

const GB = 1e9;
const disk = (usedGb, freeGb, perDayGb = 0, spanDays = 10) => ({
  mirrorBytes: usedGb * GB,
  usedBytes: usedGb * GB,
  freeBytes: freeGb * GB,
  samples: [
    { at: "2026-11-19T04:00:00Z", bytes: (usedGb - perDayGb * spanDays) * GB },
    { at: new Date(Date.parse("2026-11-19T04:00:00Z") + spanDays * 86_400_000).toISOString(), bytes: usedGb * GB },
  ],
});
const withDiskFile = (d) => file({ lastAttempt: MIRROR_OK, lastSuccess: MIRROR_OK, result: "ok", disk: d });
const judged = (d) => judgePiJob(MIRROR_SPEC, withDiskFile(d), after(MIRROR_OK, 1));

test("an OLD status file, with no disk, reads exactly as before", () => {
  const j = judgePiJob(MIRROR_SPEC, REAL_MIRROR, after(MIRROR_OK, 1));
  assert.equal(j.state, "ok");
  assert.equal(j.facts.disk, null);
});

test("production's shape, 1.4 GB of 1.8 TB at 36 MB a day, is green", () => {
  const j = judged(disk(1.4, 1798, 0.036));
  assert.equal(j.state, "ok");
  assert.ok(j.facts.disk.daysLeft > 40_000);
});

test("the RATE turns it amber then red while the disk is still mostly empty", () => {
  assert.equal(judged(disk(500, 1000, 5)).state, "ok"); // 200 days
  const amber = judged(disk(500, 1000, 10)); // 100 days
  assert.equal(amber.state, "warn");
  assert.match(amber.error, /filling up: 33.3% used, about 100 days/);
  const red = judged(disk(500, 1000, 50)); // 20 days
  assert.equal(red.state, "fail");
  assert.match(red.error, /FULL/);
});

test("percentage is the backstop with no usable rate", () => {
  assert.equal(judged(disk(79, 21)).state, "ok");
  assert.equal(judged(disk(80, 20)).state, "warn");
  assert.equal(judged(disk(95, 5)).state, "fail");
  // under a week of history claims no rate
  assert.equal(parseDisk(disk(500, 1000, 50, 3)).daysLeft, null);
  assert.equal(parseDisk({ usedBytes: "x" }), null);
});

test("a filling disk never hides a stale mirror, and both are said", () => {
  const j = judgePiJob(MIRROR_SPEC, withDiskFile(disk(80, 20)), after(MIRROR_OK, 72));
  assert.equal(j.state, "fail");
  assert.match(j.error, /filling up.*last succeeded 3 days ago/);
});

test("off the Pi: the feed's two numbers rebuild FULL; an older Pi sends none", async () => {
  const ask = (numbers) =>
    askPiAboutJob("driveMirror", "h", "k", "t", async () => new Response(JSON.stringify({ checks: { driveMirror: { state: "fail" } }, numbers })));
  const full = await ask({ driveMirrorLastSuccessAgeHours: 1, driveMirrorDiskPercentUsed: 97, driveMirrorDiskDaysLeft: null });
  assert.match(full.error, /FULL or nearly so: 97% used/);
  const old = await ask({ driveMirrorLastSuccessAgeHours: 1 });
  assert.equal(old.facts.disk, undefined);
});
