import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { check, compare, findAnchors, findMoves } from "./check-press-feedback.mjs";

const routes = [["residents"], ["residents", "[id]"]];

test("finds moves by code, not prose", () => {
  assert.deepEqual(findMoves('onClick={() => router.push("/x")}\nrouter?.replace(u)'), [1, 2]);
  assert.equal(findMoves("const { push } = useRouter();").length, 1);
  assert.equal(findMoves('window.location.href = "/x"').length, 1);
  assert.deepEqual(findMoves('// use go, not router.push\n/* router.replace */\nrouter.refresh(); if (location.href === "a") go("/x")'), []);
});

test("finds a plain anchor to a page, not a download or a route handler", () => {
  assert.equal(findAnchors('<a href="/residents?a=1">x</a>', routes).length, 1);
  assert.equal(findAnchors("<a\n  onClick={() => f()}\n  href={`/residents/${id}`}>x</a>", routes).length, 1);
  assert.equal(findAnchors('<a href="/residents/export/all">x</a><a href="/residents" download>y</a><a href={url}>z</a>', routes).length, 0);
  assert.equal(findAnchors('<a href="/residents/export">x</a>', routes, [["residents", "export"]]).length, 0);
});

test("a second call in a listed file fails, and so does a stale entry", () => {
  const allowed = { "a.tsx": [1, "why"] };
  assert.equal(compare({ "a.tsx": [3] }, allowed, "m", "f").length, 0);
  assert.equal(compare({ "a.tsx": [3, 4] }, allowed, "m", "f").length, 1);
  assert.equal(compare({}, allowed, "m", "f").length, 1);
});

test("a new page that leaves the feedback out fails", () => {
  const root = mkdtempSync(path.join(tmpdir(), "press-"));
  try {
    const dir = path.join(root, "src", "app", "bad");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "page.tsx"), 'export default () => <><a href="/bad">x</a><button onClick={() => router.push("/bad")} /></>;\n');
    const problems = check(root).filter((p) => p.startsWith("src/app/bad/"));
    assert.equal(problems.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
