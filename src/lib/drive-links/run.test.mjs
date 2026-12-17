import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DRIVE_ID_COLUMN } from "../../../scripts/lib/drive-id-check.mjs";
import { dueShelter } from "./run.ts";

test("0555's column pattern is still DRIVE_ID_COLUMN", () => {
  const dir = new URL("../../../supabase/migrations/", import.meta.url);
  const file = readdirSync(dir).find((f) => f.startsWith("0555_"));
  const sql = readFileSync(new URL(file, dir), "utf8");
  assert.equal(/c\.column_name ~ '([^']+)'/.exec(sql)?.[1], DRIVE_ID_COLUMN);
});

test("one shelter is picked: never checked first, then the oldest, and none checked in the last 20 hours", () => {
  const now = Date.UTC(2026, 11, 18);
  const at = (id, hours) => ({ id, uses_environment_google: false, drive_link_checks: hours === null ? null : { checked_at: new Date(now - hours * 3600_000).toISOString() } });
  assert.equal(dueShelter([at("a", 30), at("b", null), at("c", 50)], now).id, "b");
  assert.equal(dueShelter([at("a", 30), at("c", 50)], now).id, "c");
  assert.equal(dueShelter([at("a", 19)], now), null);
});
