import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addSample, bytesUnder, measureDisk } from "./drive-mirror-disk.mjs";

test("totals the files and reports what df would, on a real folder", () => {
  const root = mkdtempSync(join(tmpdir(), "pigrw-"));
  try {
    mkdirSync(join(root, "a", "b"), { recursive: true });
    writeFileSync(join(root, "a", "one"), "12345");
    writeFileSync(join(root, "a", "b", "two"), "1234567");
    assert.equal(bytesUnder(root), 12);
    const d = measureDisk(root, null, "2026-12-16T04:00:00Z");
    assert.equal(d.mirrorBytes, 12);
    assert.ok(d.freeBytes > 0 && d.usedBytes > 0);
    assert.deepEqual(d.samples, [{ at: "2026-12-16T04:00:00Z", bytes: 12 }]);
    const fake = measureDisk(root, null, "2026-12-16T04:00:00Z", () => ({ bsize: 4096, blocks: 100, bfree: 40, bavail: 35 }));
    assert.equal(fake.usedBytes, 60 * 4096);
    assert.equal(fake.freeBytes, 35 * 4096);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a disk that cannot be measured is null, not a failed run", () => {
  assert.equal(measureDisk("x", null, "2026-12-16T04:00:00Z", () => { throw new Error("no"); }), null);
});

test("samples: one a day, the newest wins, older than 30 days dropped", () => {
  const prev = [{ at: "2026-11-01T04:00:00Z", bytes: 1 }, { at: "2026-12-15T04:00:00Z", bytes: 2 }, { at: "2026-12-16T01:00:00Z", bytes: 3 }];
  assert.deepEqual(addSample(prev, "2026-12-16T04:00:00Z", 4), [{ at: "2026-12-15T04:00:00Z", bytes: 2 }, { at: "2026-12-16T04:00:00Z", bytes: 4 }]);
});
