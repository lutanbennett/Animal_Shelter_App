import { test } from "node:test";
import assert from "node:assert/strict";
import { fileIsInFolder } from "./file-in-folder.ts";

const drive = (files) => ({ getFile: async (id) => { if (!files[id]) throw new Error("404"); return files[id]; } });
const ID = "abcdefghij1234";

test("a file directly in the folder is accepted", async () => {
  assert.equal(await fileIsInFolder(drive({ [ID]: { mimeType: "image/png", parents: ["F"] } }), ID, "F"), true);
});
test("a file in another folder is refused", async () => {
  assert.equal(await fileIsInFolder(drive({ [ID]: { mimeType: "image/png", parents: ["X"] } }), ID, "F"), false);
});
test("a badly shaped id is refused without asking Drive", async () => {
  assert.equal(await fileIsInFolder({ getFile: async () => { throw new Error("asked"); } }, "../x", "F"), false);
});
test("a folder is refused", async () => {
  assert.equal(await fileIsInFolder(drive({ [ID]: { mimeType: "application/vnd.google-apps.folder", parents: ["F"] } }), ID, "F"), false);
});
test("imageOnly refuses a PDF", async () => {
  assert.equal(await fileIsInFolder(drive({ [ID]: { mimeType: "application/pdf", parents: ["F"] } }), ID, "F", { imageOnly: true }), false);
});
test("depth 1 accepts Uploads/<month>/file and refuses a grandchild elsewhere", async () => {
  const d = drive({ [ID]: { mimeType: "image/png", parents: ["M"] }, M: { parents: ["F"] }, N: { parents: ["Z"] } });
  assert.equal(await fileIsInFolder(d, ID, "F", { depth: 1 }), true);
  assert.equal(await fileIsInFolder(d, ID, "Q", { depth: 1 }), false);
});
test("a Drive error is a refusal", async () => {
  assert.equal(await fileIsInFolder(drive({}), ID, "F"), false);
});
