import assert from "node:assert/strict";
import * as realFs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { writeContent } from "./lib/write-content.mjs";

const files = { "en.json": '{"a":"ก"}', "releases.json": "[]" };
const latest = '{"version":"1.0.0"}';
const refuse = () => {
  throw Object.assign(new Error("EROFS: read-only file system"), { code: "EROFS" });
};
// A folder the process may read and not write, as the Pi's UAT service has.
const readOnlyFs = { ...realFs, mkdirSync: refuse, writeFileSync: refuse, rmSync: refuse };

function folder(t) {
  const dir = realFs.mkdtempSync(path.join(tmpdir(), "content-"));
  t.after(() => realFs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, ".content");
}

test("a start after a build writes nothing, so a read-only folder does not stop it", (t) => {
  const content = folder(t);
  assert.equal(writeContent(content, "aaa", files, latest).length, 3);
  assert.deepEqual(writeContent(content, "aaa", files, latest, readOnlyFs), []);
});

test("a missing or damaged file is written again, and only that one", (t) => {
  const content = folder(t);
  writeContent(content, "aaa", files, latest);
  realFs.writeFileSync(path.join(content, "aaa", "en.json"), '{"a"');
  assert.deepEqual(writeContent(content, "aaa", files, latest), [path.join(content, "aaa", "en.json")]);
  assert.equal(realFs.readFileSync(path.join(content, "aaa", "en.json"), "utf8"), files["en.json"]);
});

test("a build that cannot write its files still fails", (t) => {
  assert.throws(() => writeContent(folder(t), "aaa", files, latest, readOnlyFs), /EROFS/);
});

test("the current build and the two before it are kept", (t) => {
  const content = folder(t);
  for (const [i, id] of ["a1", "b2", "c3", "d4"].entries()) {
    writeContent(content, id, { "en.json": id }, latest);
    realFs.utimesSync(path.join(content, id), 1000 + i, 1000 + i);
  }
  assert.deepEqual(realFs.readdirSync(content).sort(), ["b2", "c3", "d4", "latest-release.json"]);
});
