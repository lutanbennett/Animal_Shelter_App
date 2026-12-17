import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDriveId, repointProblem } from "./parse.ts";

const id = "1AbCdEfGhIjKlMnOp_q-";

test("reads an id from a file link, a folder link, an ?id= link and a bare id", () => {
  for (const s of [`https://drive.google.com/file/d/${id}/view?usp=sharing`, `https://drive.google.com/drive/folders/${id}`, `https://drive.google.com/open?id=${id}`, ` ${id} `]) {
    assert.equal(parseDriveId(s), id);
  }
});

test("refuses text that is not a Drive link", () => {
  for (const s of ["", "cat.jpg", `https://example.com/file/d/${id}`, "https://drive.google.com/drive/my-drive"]) assert.equal(parseDriveId(s), null);
});

test("a Google Doc is refused, a photo accepted, a folder column needs a folder", () => {
  assert.equal(repointProblem("drive_file_id", { mimeType: "application/vnd.google-apps.document" }), "google_native");
  assert.equal(repointProblem("drive_file_id", { mimeType: "image/jpeg" }), null);
  assert.equal(repointProblem("drive_file_id", { mimeType: "image/jpeg", trashed: true }), "trashed");
  assert.equal(repointProblem("drive_folder_id", { mimeType: "image/jpeg" }), "needs_folder");
  assert.equal(repointProblem("drive_folder_id", { mimeType: "application/vnd.google-apps.folder" }), null);
});
