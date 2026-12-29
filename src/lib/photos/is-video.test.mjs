import test from "node:test";
import assert from "node:assert/strict";
import { isVideoFile } from "./is-video.ts";

test("a video is known by kind or by name", () => {
  assert.equal(isVideoFile({ media_kind: "video", file_name: "a.jpg" }), true);
  assert.equal(isVideoFile({ media_kind: "photo", file_name: "Adoption photo - x.MP4" }), true);
  assert.equal(isVideoFile({ media_kind: "photo", file_name: "a.jpg" }), false);
  assert.equal(isVideoFile({}), false);
});
