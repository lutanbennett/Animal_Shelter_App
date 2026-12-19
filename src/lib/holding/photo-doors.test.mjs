// #hldrs t1: the medical and shelter photo routes hold while Drive is disconnected. Reads the source (as the gallery guard does):
// each assertion fails loudly if its pattern is missing. The held / full / expired answers themselves are hold-file.test.mjs's.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const routes = {
  medical: { src: read("../../app/api/medical/residents/[id]/photos/route.ts"), card: 'can(perms, "photos.medical_add")', folder: 'CATEGORY = "Medical"' },
  shelter: { src: read("../../app/api/photos/shelter/[id]/route.ts"), card: 'can(perms, "photos.shelter_add")', folder: 'CATEGORY = "Shelter"' },
};

for (const [name, { src, card, folder }] of Object.entries(routes)) {
  test(`${name} route: every present check is asked before the Drive step, in the same order`, () => {
    const at = (s) => { const i = src.indexOf(s); assert.ok(i >= 0, `missing: ${s}`); return i; };
    assert.ok(at(card) < at("request.formData()"), "the card is asked first");
    assert.ok(at("request.formData()") < at("await checkFileSignature("), "file checks follow");
    assert.ok(at("await checkFileSignature(") < at("folders = await ensureResidentPhotosFolder("), "the Drive step is last");
    assert.ok(at("folders = await ensureResidentPhotosFolder(") < at("holdRecordUpload("), "holding is only in the Drive step's catch");
  });
  test(`${name} route: held, full and expired answer in words, not authorised never reaches the hold`, () => {
    assert.match(src, /if \(!holdableUpload\(err\)\) throw err;/, "a never-connected shelter or other failure is rethrown as before");
    assert.match(src, /type: "resident_photo", id, date: dateTaken, note: null, folder: CATEGORY, profile: true/);
    assert.match(src, /held === "held" \|\| held === "already"\) return NextResponse\.json\(\{ held: true \}, \{ status: 202 \}\)/);
    assert.match(src, /held_files\.full" : "held_files\.expired"/);
    assert.match(src, /status: 503/);
    assert.ok(src.indexOf("status: 403") < src.indexOf("holdRecordUpload("), "refusals come before any hold");
  });
  test(`${name} route: a working upload marks the shelter connected, as before`, () => {
    assert.match(src, /await markUploadConnected\(\);/);
    assert.ok(src.indexOf("uploadImageToFolder(drive, uploadFolderId") < src.indexOf("markUploadConnected();"));
  });
  test(`${name} route: files only into its own folder`, () => {
    assert.ok(src.includes(folder));
  });
}
