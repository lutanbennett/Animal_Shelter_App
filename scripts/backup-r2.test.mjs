import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseList, r2Config, signRequest } from "./lib/r2.mjs";

// AWS's own published Signature v4 example for S3 (GET an object with a Range header).
test("signs the published AWS example correctly", () => {
  const headers = signRequest({
    method: "GET",
    url: "https://examplebucket.s3.amazonaws.com/test.txt",
    headers: { Range: "bytes=0-9" },
    accessKeyId: "AKIAIOSFODNN7EXAMPLE",
    secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    region: "us-east-1",
    now: new Date("2013-05-24T00:00:00Z"),
  });
  assert.match(headers.authorization, /Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/);
});

const full = {
  BACKUP_R2_ENDPOINT: "https://abc.r2.cloudflarestorage.com",
  BACKUP_R2_BUCKET: "b",
  BACKUP_R2_ACCESS_KEY_ID: "id",
  BACKUP_R2_SECRET_ACCESS_KEY: "secret",
};

test("R2 is all or nothing", () => {
  assert.equal(r2Config({}), null);
  assert.equal(r2Config(full).endpoint, "https://abc.r2.cloudflarestorage.com");
  assert.throws(() => r2Config({ ...full, BACKUP_R2_BUCKET: "" }), /BACKUP_R2_BUCKET missing/);
  assert.throws(() => r2Config({ ...full, BACKUP_R2_ENDPOINT: "https://abc.r2.cloudflarestorage.com/b" }), /nothing after it/);
});

test("reads a list reply, with and without a next page", () => {
  const item = "<Contents><Key>lannacare-test-a.dump.age</Key><Size>12</Size></Contents>";
  assert.deepEqual(parseList(`<R><IsTruncated>false</IsTruncated>${item}</R>`), { objects: [{ key: "lannacare-test-a.dump.age", size: 12 }], next: null });
  assert.equal(parseList(`<R><IsTruncated>true</IsTruncated><NextContinuationToken>t1</NextContinuationToken></R>`).next, "t1");
});

// #wsadd t9: R2 is the only off-site copy, and the job and the tile read the same settings the same way.
test("neither the backup nor the tile's look uses Drive for dumps", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const job = read("./backup.mjs");
  const health = read("../src/lib/status/health.ts");
  assert.ok(!/googleapis|drive\.files/.test(job), "backup.mjs still talks to Drive");
  assert.match(job, /r2Config\(env\)/);
  assert.match(health, /r2Config\(process\.env\)/);
  assert.ok(!/resolveBackupFolder|BACKUP_DRIVE_FOLDER_ID/.test(job + health));
});
