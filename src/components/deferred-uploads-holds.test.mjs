import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("./DeferredUploads.tsx", import.meta.url), "utf8");
const form = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("drop zone holds defaults to false and is the only way holding counts as usable", () => {
  assert.match(src, /holds = false/);
  assert.match(src, /storage0\.usable \|\| \(holds && storage0\.holding\)/);
});
test("a held answer gets its own status, never done", () => {
  assert.match(src, /else if \(result\.held\) \{[\s\S]*status: "held"/);
});
test("only the three forms pass holds", () => {
  for (const p of ["../app/blood-tests/new/BloodTestForm.tsx", "../app/procedures/new/ProcedureForm.tsx", "../app/maintenance/MaintenanceForm.tsx"])
    assert.match(form(p), /<FileDropZone holds/);
  for (const p of ["../app/outreach/OutingForm.tsx", "../components/BillPhotoField.tsx"])
    assert.doesNotMatch(form(p), /FileDropZone holds/);
});
