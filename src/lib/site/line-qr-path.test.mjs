import test from "node:test";
import assert from "node:assert/strict";
import { lineQrPath } from "./line-qr-path.ts";

test("no LINE id draws no code (production's state until the Director enters one)", () => {
  assert.equal(lineQrPath(null), null);
  assert.equal(lineQrPath(""), null);
  assert.equal(lineQrPath("   "), null);
});

test("a LINE id draws a square code of whole modules", () => {
  const qr = lineQrPath("@cooperjaidee");
  assert.ok(qr);
  assert.ok(qr.size >= 21 && (qr.size - 17) % 4 === 0, `size ${qr.size} is a QR version size`);
  assert.match(qr.d, /^(M\d+ \d+h1v1h-1z)+$/);
});

test("the same id always draws the same code, and a different id a different one", () => {
  assert.equal(lineQrPath("@a1").d, lineQrPath("@a1").d);
  assert.notEqual(lineQrPath("@a1").d, lineQrPath("@b2").d);
});
