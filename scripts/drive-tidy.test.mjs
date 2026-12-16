import { test } from "node:test";
import assert from "node:assert/strict";
import { correctValue, planRemovals } from "./lib/drive-tidy.mjs";

const f = (id, path, folderPathIds) => ({ id, path, folderPathIds });

test("referenced files and files under a referenced folder are never removed", () => {
  const out = planRemovals(
    [f("a", "Product site/IMG_0020.jpeg"), f("b", "Home screen icons/With name/x.png", ["fold"])],
    new Set(["Home screen icons/With name/x.png"]),
    new Set(),
    new Set(["a", "fold"]),
  );
  assert.deepEqual(out.map((o) => o.remove), [false, false]);
});

test("an icon goes when the platform holds it or the catalogue dropped it, and stays when it still needs drawing", () => {
  const out = planRemovals(
    [f("1", "Home screen icons/With name/held.png"), f("2", "Home screen icons/With name/gone.png"), f("3", "Home screen icons/With name/new.png")],
    new Set(["Home screen icons/With name/held.png"]),
    new Set(["Home screen icons/With name/held.png", "Home screen icons/With name/new.png"]),
    new Set(),
  );
  assert.deepEqual(out.map((o) => o.remove), [true, true, false]);
  assert.match(out[1].why, /ONLY COPY/);
});

test("an unreferenced product picture goes and says when it is the only copy; other folders never do", () => {
  const out = planRemovals([f("1", "Product site/IMG_0020.jpeg"), f("2", "Residents/x.jpg")], new Set(), new Set(), new Set());
  assert.equal(out[0].remove, true);
  assert.match(out[0].why, /ONLY COPY/);
  assert.equal(out[1].remove, false);
});

test("Buddhist-era dates, timestamps and folder dates are corrected; Gregorian ones are left", () => {
  assert.equal(correctValue("2569-07-15").after, "2026-07-15");
  assert.equal(correctValue("2568-11-03 09:00:00+00").after, "2025-11-03 09:00:00+00");
  assert.equal(correctValue("25690715").after, "20260715");
  assert.equal(correctValue("2026-07-15"), null);
  assert.equal(correctValue("Medical"), null);
  assert.equal(correctValue(null), null);
  assert.deepEqual(correctValue("2568-02-29"), { after: "2025-02-28", clamped: true });
});
