import test from "node:test";
import assert from "node:assert/strict";
import en from "./dictionaries/en.ts";
import { resolvePath } from "./dictionaries/lo-areas/resolve.ts";
import { loFlat } from "./dictionaries/lo-areas/index.ts";


test("every Lao area key names a string in en.ts and has non-empty Lao text", () => {
  for (const [path, text] of Object.entries(loFlat)) {
    assert.ok(resolvePath(en, path), `${path} is not a string key of en.ts`);
    assert.ok(typeof text === "string" && text.trim().length > 0, `${path} is empty`);
  }
});

test("Lao area text is Lao script, not Thai", () => {
  for (const [path, text] of Object.entries(loFlat)) {
    assert.ok(!/[\u0E01-\u0E3E\u0E40-\u0E7F]/.test(text), `${path} contains Thai script`);
  }
});

test("Lao text keeps every {placeholder} the English has", () => {
  for (const [path, text] of Object.entries(loFlat)) {
    const real = resolvePath(en, path);
    const english = real.reduce((n, k) => n[k], en);
    for (const m of english.match(/\{[A-Za-z0-9_]+\}/g) ?? []) assert.ok(text.includes(m), `${path} lost ${m}`);
  }
});

test("every Lao function string names a function in en.ts with the same number of arguments, and has no key twice", async () => {
  const { loFns } = await import("./dictionaries/lo-areas/index.ts");
  for (const [path, fn] of Object.entries(loFns)) {
    const real = resolvePath(en, path);
    assert.ok(real, `${path} is not a key of en.ts`);
    const english = real.reduce((n, k) => n[k], en);
    assert.equal(typeof english, "function", `${path} is not a function in en.ts`);
    assert.equal(fn.length, english.length, `${path} takes ${fn.length} arguments, English takes ${english.length}`);
    assert.ok(!(path in loFlat), `${path} is both a string and a function`);
  }
});
