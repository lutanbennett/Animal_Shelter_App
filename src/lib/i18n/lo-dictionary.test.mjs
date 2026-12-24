import test from "node:test";
import assert from "node:assert/strict";
import en from "./dictionaries/en.ts";
import { loFlat } from "./dictionaries/lo-areas/index.ts";

function get(o, path) {
  return path.split(".").reduce((n, p) => (n && typeof n === "object" ? n[p] : undefined), o);
}

test("every Lao area key names a string in en.ts and has non-empty Lao text", () => {
  for (const [path, text] of Object.entries(loFlat)) {
    assert.equal(typeof get(en, path), "string", `${path} is not a string key of en.ts`);
    assert.ok(typeof text === "string" && text.trim().length > 0, `${path} is empty`);
  }
});

test("Lao area text is Lao script, not Thai", () => {
  for (const [path, text] of Object.entries(loFlat)) {
    assert.ok(!/[\u0E01-\u0E3E\u0E40-\u0E7F]/.test(text), `${path} contains Thai script`);
  }
});
