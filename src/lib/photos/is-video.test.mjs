import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isVideoFile } from "./is-video.ts";

test("a video is known by kind or by name", () => {
  assert.equal(isVideoFile({ media_kind: "video", file_name: "a.jpg" }), true);
  assert.equal(isVideoFile({ media_kind: "photo", file_name: "Adoption photo - x.MP4" }), true);
  assert.equal(isVideoFile({ media_kind: "photo", file_name: "a.jpg" }), false);
  assert.equal(isVideoFile({}), false);
});

// The fault behind the two misfiled videos: the website form takes videos, and attaching one did not say so.
test("attaching a website update tells record_attachment what kind of file it is", () => {
  const source = readFileSync("src/app/website-updates/actions.ts", "utf8");
  assert.match(source, /p_media_kind: isVideo \? "video" : "photo"/);
  assert.match(source, /isVideo = file\.mime_type\.startsWith\("video\/"\)/);
});
