import test from "node:test";
import assert from "node:assert/strict";
import { dailyMailBody, holdingFacts } from "./notice.ts";

const NOW = new Date("2026-12-20T00:00:00Z");
test("days left count down from 7 and stop at 0", () => {
  assert.equal(holdingFacts({ waiting: 2, waiting_bytes: 1, disconnected_since: "2026-12-18T00:00:00Z", cap_bytes: 10 }, NOW).daysLeft, 5);
  const gone = holdingFacts({ waiting: 2, waiting_bytes: 1, disconnected_since: "2026-12-01T00:00:00Z", cap_bytes: 10 }, NOW);
  assert.equal(gone.daysLeft, 0);
  assert.equal(gone.expired, true);
});
test("full means the cap is used", () => {
  assert.equal(holdingFacts({ waiting: 1, waiting_bytes: 10, disconnected_since: null, cap_bytes: 10 }, NOW).full, true);
  assert.equal(holdingFacts({ waiting: 1, waiting_bytes: 9, disconnected_since: null, cap_bytes: 10 }, NOW).daysLeft, null);
});
test("the mail carries counts and days, nothing else", () => {
  const f = holdingFacts({ waiting: 1, waiting_bytes: 10, disconnected_since: "2026-12-18T00:00:00Z", cap_bytes: 10 }, NOW);
  const b = dailyMailBody("The Shelter", f, "https://x/admin");
  assert.match(b, /1 file is waiting/);
  assert.match(b, /5 days left/);
  assert.match(b, /full/);
});
