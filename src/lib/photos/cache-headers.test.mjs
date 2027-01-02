import assert from "node:assert/strict";
import { test } from "node:test";
import { PRIVATE_PHOTO_CACHE } from "./cache-headers.ts";

test("a private photo is kept by the browser only, never by a shared cache", () => {
  const parts = PRIVATE_PHOTO_CACHE.split(",").map((p) => p.trim().toLowerCase());
  assert.ok(parts.includes("private"));
  assert.ok(!parts.includes("public"));
  assert.ok(!parts.some((p) => p.startsWith("s-maxage")), "s-maxage would let Cloudflare keep it");
  assert.ok(!parts.includes("immutable"));
});

test("it is kept for about 5 minutes and no longer", () => {
  const age = Number(/max-age=(\d+)/.exec(PRIVATE_PHOTO_CACHE)?.[1]);
  assert.ok(age > 0 && age <= 300);
});
