import test from "node:test";
import assert from "node:assert/strict";
import { procedureTypeKey } from "./type-key.ts";

test("every spelling of X-ray is one key", () => {
  for (const s of ["X-ray", "x-ray", "Xray", "X ray", " X-Ray ", "X_RAY"]) assert.equal(procedureTypeKey(s), "xray");
});
test("different procedures stay different", () => {
  assert.notEqual(procedureTypeKey("Ultrasound"), procedureTypeKey("X-ray"));
});
