import assert from "node:assert/strict";
import { test } from "node:test";
import manual from "../manual/en.ts";
import { MANUAL_ICONS } from "./manual.ts";

test("every manual section's icon can be rebuilt from the built JSON", () => {
  for (const s of manual.sections) assert.ok(MANUAL_ICONS[s.icon.displayName], `${s.id}: add ${s.icon.displayName} to MANUAL_ICONS`);
});
