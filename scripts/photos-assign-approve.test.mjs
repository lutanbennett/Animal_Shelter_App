// #asapr: since 0346 a new resident photo always waits, so assigning with approval must stamp it with an update.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync("src/app/photos/approve/pending-actions.ts", "utf8");

test("Assign and approve stamps approved_at after assign_pending_photo()", () => {
  const body = src.slice(src.indexOf("export async function assignPendingPhoto"), src.indexOf("export async function discardPendingPhoto"));
  const after = body.slice(body.indexOf('rpc("assign_pending_photo"'));
  assert.match(after, /if \(approve\) \{[\s\S]*?\.from\("attachments"\)\s*\.update\(\{ approved_at:/);
});
