import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { videoKind, ADOPTER_FILE_ACCEPT } from "./phone-video-kind.ts";

const form = readFileSync(new URL("../../app/adopter-update/AdopterUpdateForm.tsx", import.meta.url), "utf8");
const picker = readFileSync(new URL("../../app/enclosures/playing-cards/SheetBuilder.tsx", import.meta.url), "utf8");
const ftyp = (brand) => new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, ...[...brand].map((c) => c.charCodeAt(0)), 0, 0, 0, 0, 0, 0, 0, 0]);

test("the signed-in form's picker offers every video, and uses the shared attribute", () => {
  assert.match(ADOPTER_FILE_ACCEPT, /video\/\*/);
  assert.match(form, /accept=\{ADOPTER_FILE_ACCEPT\}/);
  assert.doesNotMatch(form, /accept="image\/\*,video\/mp4/);
});
test("kinds the server takes pass", async () => {
  assert.deepEqual(await videoKind(new File([""], "a.mp4", { type: "video/mp4" })), { ok: true, type: "video/mp4" });
  assert.deepEqual(await videoKind(new File([""], "a.mov", { type: "video/quicktime" })), { ok: true, type: "video/quicktime" });
});
test("3gpp, webm and matroska are refused in words naming the kind", async () => {
  for (const [type, label] of [["video/3gpp", "3GP"], ["video/webm", "WebM"], ["video/x-matroska", "MKV"]]) {
    assert.deepEqual(await videoKind(new File(["x"], "a", { type })), { ok: false, label });
  }
});
test("an empty type is read from the first bytes", async () => {
  assert.deepEqual(await videoKind(new File([ftyp("isom")], "a.mp4", { type: "" })), { ok: true, type: "video/mp4" });
  assert.deepEqual(await videoKind(new File([ftyp("qt  ")], "a.mov", { type: "" })), { ok: true, type: "video/quicktime" });
  assert.equal((await videoKind(new File([ftyp("3gp4")], "a.3gp", { type: "" }))).ok, false);
  assert.equal((await videoKind(new File(["hello world, not a video"], "a", { type: "" }))).ok, false);
});
test("the picker lists only animals with a photo and counts the rest", () => {
  assert.match(picker, /r\.photos\.length > 0 && \(!q \|\| matches\(r\)\)/);
  assert.match(picker, /hiddenCount\(hidden\.length\)/);
  assert.match(picker, /hiddenMatch\(/);
});
