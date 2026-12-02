import test from "node:test";
import assert from "node:assert/strict";
import { backupTileCase } from "./backup-tile.ts";

test("backup tile: the cases that show no backup are told apart", () => {
  assert.equal(backupTileCase("fail", undefined), "settingsFault");
  assert.equal(backupTileCase("off", { newest: null }), "none");
  assert.equal(backupTileCase("warn", { newest: null, notReported: true }), "notReported");
  assert.equal(backupTileCase("fail", { newest: null }), "notFound");
  assert.equal(backupTileCase("ok", { newest: {} }), "ok");
  assert.equal(backupTileCase("warn", { newest: {} }), "stale");
});
