// #hldrs t3: a held photo with no resident, its folder rule, the route and the drain (read from source, as photo-doors.test.mjs does).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heldPendingTarget } from "./held-pending-photo.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const NP = "No place given";

test("a place that still exists: filed under its name, row names it", () => {
  assert.deepEqual(heldPendingTarget("e1", { id: "e1", name: "Blue 3" }, NP), { folderName: "Blue 3", enclosureId: "e1", reason: "place" });
});
test("a renamed place: filed under the name it has now", () => {
  assert.equal(heldPendingTarget("e1", { id: "e1", name: "Green 1" }, NP).folderName, "Green 1");
});
test("a slash in the name is made safe, as the live route does", () => {
  assert.equal(heldPendingTarget("e1", { id: "e1", name: " A/B " }, NP).folderName, "A-B");
});
test("saved for later: the no-place folder, no enclosure", () => {
  assert.deepEqual(heldPendingTarget(null, null, NP), { folderName: NP, enclosureId: null, reason: "no_place" });
});
test("an enclosure removed meanwhile: filed under no place, never lost", () => {
  assert.deepEqual(heldPendingTarget("e1", null, NP), { folderName: NP, enclosureId: null, reason: "place_gone" });
  assert.equal(heldPendingTarget("e1", { id: "e1", name: "  " }, NP).reason, "place_gone");
});

const route = read("../../app/api/photos/pending/route.ts");
const target = read("../photos/pending-target.ts");
test("route: every present check comes before the Drive step, and holding is only in its catch", () => {
  const at = (s) => { const i = route.indexOf(s); assert.ok(i >= 0, `missing: ${s}`); return i; };
  assert.ok(at("if (!mayFilePending(perms))") < at("request.formData()"));
  assert.match(target, /can\(perms, "photos\.shelter_add"\) \|\| can\(perms, "photos\.resident_publish"\)/);
  assert.ok(at("request.formData()") < at("await checkFileSignature("));
  assert.ok(at("await checkFileSignature(") < at("await readPendingTarget("));
  assert.ok(at("await readPendingTarget(") < at("await driveRootFolderId()"));
  assert.ok(at("await driveRootFolderId()") < at("holdRecordUpload("));
  assert.match(route, /if \(!holdableUpload\(err\)\) throw err;/);
  assert.match(route, /type: "pending_photo", id: enclosureId, zoneId, folder: photoType, date: dateTaken, note: null/);
  assert.match(route, /held_files\.full" : "held_files\.expired"/);
  assert.match(route, /await markUploadConnected\(\);/);
});
test("route: place and no place both hold (id is the enclosure or null)", () => {
  assert.match(target, /let folderName: string = NO_PLACE_FOLDER;/);
});

const drain = read("./drain-held.ts");
test("drain: filed once, one pending_photos row under the held row's own id, as the person who took it", () => {
  assert.match(drain, /row\.record_owner_type === "pending_photo"\) return filePendingPhoto/);
  assert.match(drain, /from\("pending_photos"\)\.select\("id"\)\.eq\("id", row\.id\)/, "a second pass meets the row it made");
  assert.match(drain, /id: row\.id, shelter_id: row\.shelter_id, enclosure_id: row\.record_owner_id[\s\S]*uploaded_by: row\.uploaded_by/);
  assert.match(drain, /error\.code !== "23505"/);
  const body = drain.slice(drain.indexOf("async function filePendingPhoto"), drain.indexOf("async function fileBillPhotoHeld"));
  assert.doesNotMatch(body.replace(/\/\*[\s\S]*?\*\//g, ""), /attachments|approved_at|profile_photo/, "never on a resident, never public");
});
test("zone and type (0679): kept by the route, the held row and the drain", () => {
  assert.match(route, /zone_id: zoneId,\n\s*photo_type: photoType,/);
  assert.match(drain, /zone_id: zone\?\.id \?\? null,\s*photo_type: photoType, media_kind: mimeType\.startsWith\("video\/"\)/);
  assert.match(read("./email-holding.ts"), /record_zone_id: email\.record\?\.type === "pending_photo"/);
});
test("sweep: the timer files record files too", () => {
  assert.match(read("./drain-sweep.ts"), /\.in\("inbox", \["bills", "medical", "record"\]\)/);
});
