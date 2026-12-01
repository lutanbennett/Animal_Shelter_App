import test from "node:test";
import assert from "node:assert/strict";
import { pollRowLine, pollRows, pollVerdict } from "./lib/calendar-poll-rows.mjs";

const NOW = Date.parse("2026-12-01T06:00:00Z");
// The two rows production showed on 2026-12-01 (#9mln7), with the identifying fields this change adds.
const live = { shelter: "lanna", calendar: "aaaa1111", created_at: "2026-11-23T06:30:00Z", connection: "this", token_status: "ok", last_run_at: "2026-12-01T05:45:19Z", last_ok_at: "2026-12-01T05:45:19Z", last_error: null, has_token: true };
const dead = { shelter: "lanna", calendar: "bbbb2222", created_at: "2026-10-20T00:00:00Z", connection: "other", token_status: null, last_run_at: "2026-11-23T06:15:14Z", last_ok_at: "2026-11-19T09:45:12Z", last_error: "Calendar token refresh failed (400): Token has been expired or revoked.", has_token: true };

test("each row is named by shelter, calendar hash and creation date", () => {
  const line = pollRowLine(pollRows([live], NOW)[0]);
  assert.match(line, /shelter lanna, calendar #aaaa1111, row made 2026-11-23/);
  assert.match(line, /LIVE/);
});

test("a dead row left behind by a reconnect is named as left behind, not hidden", () => {
  const [, d] = pollRows([live, dead], NOW);
  assert.equal(d.kind, "retired");
  assert.match(pollRowLine(d), /NOT POLLED.*different calendar/);
  assert.match(pollVerdict([live, dead], NOW), /1 live, 1 left behind.*#bbbb2222/);
});

test("a row still connected that stopped being polled makes the verdict NOT HEALTHY", () => {
  const stuck = { ...dead, connection: "this", token_status: "ok" };
  assert.equal(pollRows([stuck], NOW)[0].kind, "stopped");
  assert.match(pollVerdict([live, stuck], NOW), /^NOT HEALTHY: shelter lanna calendar #bbbb2222 is stopped/);
});

test("an environment calendar (no connection row) that stopped, with nothing else polled for its shelter, is NOT HEALTHY", () => {
  assert.match(pollVerdict([{ ...dead, connection: "none" }], NOW), /^NOT HEALTHY/);
});

test("a row failing on every run is NOT HEALTHY even though the cron fires", () => {
  const failing = { ...live, last_error: "Calendar token refresh failed (400): invalid_grant" };
  assert.match(pollVerdict([failing], NOW), /^NOT HEALTHY: .* is failing/);
});

test("a connection marked dead says whether its Admins were mailed", () => {
  const marked = { ...dead, connection: "this", token_status: "dead", dead_alerted_at: null };
  assert.match(pollRowLine(pollRows([marked], NOW)[0]), /marked dead, Admins NOT yet mailed/);
});

test("an older environment-calendar row is left behind once a newer row of the same shelter is polled", () => {
  const old = { ...dead, connection: "none" };
  const now = { ...live, connection: "none" };
  assert.equal(pollRows([old, now], NOW)[0].kind, "retired");
  assert.match(pollVerdict([old, now], NOW), /^1 live, 1 left behind/);
});
