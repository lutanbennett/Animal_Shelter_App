import { test } from "node:test";
import assert from "node:assert/strict";
import { isNamedToTheDay, uploadFileName, withoutCollision, projectFolderDriveName } from "./drive-names.ts";

const base = { type: "Blood test", originalName: "IMG_0042.JPG", date: "2026-12-16" };

test("each precision", () => {
  assert.equal(uploadFileName(base), "261216 - Blood test - IMG_0042.jpg");
  assert.equal(uploadFileName({ ...base, precision: "month" }), "2612 - Blood test - IMG_0042.jpg");
  assert.equal(uploadFileName({ ...base, precision: "year" }), "26 - Blood test - IMG_0042.jpg");
  assert.equal(uploadFileName({ ...base, precision: "unknown" }), "Undated - Blood test - IMG_0042.jpg");
  assert.equal(uploadFileName({ ...base, date: null }), "Undated - Blood test - IMG_0042.jpg");
});

test("a slash in data becomes a hyphen", () => {
  assert.equal(uploadFileName({ ...base, type: "Spay / neuter", originalName: "a/b.pdf" }), "261216 - Spay - neuter - a-b.pdf");
});

test("running it twice changes nothing", () => {
  const once = uploadFileName(base);
  assert.equal(uploadFileName({ ...base, originalName: once }), once);
  const bare = uploadFileName({ ...base, originalName: "" });
  assert.equal(bare, "261216 - Blood test");
  assert.equal(uploadFileName({ ...base, originalName: bare }), bare);
});

test("which layout a name belongs to", () => {
  assert.equal(isNamedToTheDay("261216 - Photo - x.jpg"), true);
  assert.equal(isNamedToTheDay("8ec49caa.Photo.075255.jpg"), false);
  assert.equal(isNamedToTheDay("2026-10-20 Doctor report - Blackie.pdf"), false);
});

test("collisions", () => {
  assert.equal(withoutCollision("a.pdf", []), "a.pdf");
  assert.equal(withoutCollision("a.pdf", ["A.PDF", "a (2).pdf"]), "a (3).pdf");
});

test("a project folder is named from its date, or its name alone", () => {
  assert.equal(projectFolderDriveName("Temple dogs", "2026-12-17"), "2026-12-17 Temple dogs");
  assert.equal(projectFolderDriveName("Rescues", null), "Rescues");
});
