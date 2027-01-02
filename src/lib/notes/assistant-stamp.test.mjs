// #pgfx4 t6: the Weight page hides the assistant's stamp; a typed note and its #tags still show.
import test from "node:test";
import assert from "node:assert/strict";
import { withoutAssistantStamp } from "./assistant-stamp.ts";

test("a stamp-only note disappears", () => {
  assert.equal(withoutAssistantStamp('via the assistant — "Panda weighs 4kg"'), null);
});
test("a typed line and the tags are kept", () => {
  assert.equal(withoutAssistantStamp('Ate well\nvia the assistant — "Panda 4kg" #Mali'), "Ate well\n#Mali");
});
test("the Thai stamp disappears", () => {
  assert.equal(withoutAssistantStamp('ผ่านผู้ช่วย — "แพนด้า 4 กก."'), null);
});
test("a typed note that merely starts alike is left alone", () => {
  assert.equal(withoutAssistantStamp("via the back door"), "via the back door");
});
test("the written-out prefixes are what each language's t.assistant.stamp writes", async () => {
  const { STAMP_PREFIXES } = await import("./assistant-stamp.ts");
  const en = (await import("../i18n/dictionaries/en.ts")).default;
  const th = (await import("../i18n/dictionaries/th.ts")).default;
  const lo = (await import("../i18n/dictionaries/lo-areas/social.ts")).default ?? null;
  assert.equal(en.assistant.stamp("x"), `${STAMP_PREFIXES[0]}"x"`);
  assert.equal(th.assistant.stamp("x"), `${STAMP_PREFIXES[1]}"x"`);
  if (lo?.["assistant.stamp"]) assert.equal(lo["assistant.stamp"]("x"), `${STAMP_PREFIXES[2]}"x"`);
});
