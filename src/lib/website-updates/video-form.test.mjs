import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const form = readFileSync(new URL("../../app/adopt/WebsiteUpdateForm.tsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../../app/adopt/update/photo/route.ts", import.meta.url), "utf8");
const inbox = readFileSync(new URL("../../app/website-updates/WebsiteUpdateInbox.tsx", import.meta.url), "utf8");

test("the no-account form's picker offers videos (#advup t3)", () => {
  assert.match(form, /accept=\{ADOPTER_FILE_ACCEPT\}/);
  assert.doesNotMatch(form, /accept="image\/jpeg/);
});

test("the photo route takes a video by its own bytes, under its own cap, behind the same throttle and window", () => {
  assert.match(route, /sniffVideo/);
  assert.match(route, /WEBSITE_UPDATE_MAX_VIDEO_BYTES/);
  assert.match(route, /allow\(await callerKey\(\)\)/);
  assert.match(route, /WEBSITE_UPDATE_PHOTO_WINDOW_MS/);
});

test("the review inbox plays a video rather than drawing it as an image (#advup t2)", () => {
  assert.match(inbox, /<video/);
  assert.match(inbox, /mimeType\.startsWith\("video\/"\)/);
});
