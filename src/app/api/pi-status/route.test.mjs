import { test } from "node:test";
import assert from "node:assert/strict";
import { askPiLost } from "../../../lib/pi-status.ts";
import { GET } from "./route.ts";

// Without this route the banner's poll 404s on every signed-in page with no Worker in front (#nf404).
test("with no Worker in front, the app says the Pi is not lost", async () => {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(await askPiLost(async () => response), false);
});
