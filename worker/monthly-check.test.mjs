import { test } from "node:test";
import assert from "node:assert/strict";
import { isMonthlyTick, monthlyDue, monthlySummary, runMonthlyTrigger } from "./monthly-check.mjs";

const at = Date.UTC(2027, 0, 2, 19, 0);
const env = { ORIGIN_HOST: "pi.example", SUPABASE_URL: "https://db.example", SUPABASE_SERVICE_ROLE_KEY: "k", ORIGIN_KEY: "o", STATUS_ALERT_SITE: "https://site.example" };

test("one tick a night: 19:00-19:14 UTC", () => {
  assert.equal(isMonthlyTick(at), true);
  assert.equal(isMonthlyTick(at + 15 * 60_000), false);
  assert.equal(isMonthlyTick(Date.UTC(2027, 0, 2, 18, 59)), false);
});

test("due until a run has finished this month", () => {
  assert.equal(monthlyDue(null, at), true);
  assert.equal(monthlyDue("2026-12-31T23:00:00Z", at), true);
  assert.equal(monthlyDue("2027-01-01T00:00:01Z", at), false);
});

const fake = (lastOk, piStatus) => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.includes("/rest/v1/")) return new Response(JSON.stringify(lastOk === undefined ? [] : [{ last_ok_at: lastOk }]));
    if (piStatus === "throw") throw new Error("Network connection lost.");
    return new Response("{}", { status: piStatus });
  };
  return { calls, fetchImpl };
};

test("due: one POST to the Pi with the bearer and the origin key", async () => {
  const f = fake(undefined, 202);
  assert.equal(await runMonthlyTrigger(env, at, f.fetchImpl), "monthly-full-check: 202, started on the Pi");
  const post = f.calls[1];
  assert.equal(post.url, "https://pi.example/api/storage/monthly");
  assert.equal(post.init.headers.authorization, "Bearer k");
  assert.equal(post.init.headers["x-origin-key"], "o");
});

test("done this month: nothing sent", async () => {
  const f = fake("2027-01-01T20:00:00Z", 202);
  assert.match(await runMonthlyTrigger(env, at, f.fetchImpl), /not due/);
  assert.equal(f.calls.length, 1);
});

test("Pi down: a failed line that says it tries again", async () => {
  assert.match(await runMonthlyTrigger(env, at, fake(undefined, "throw").fetchImpl), /failed.*tomorrow night/);
  assert.match(await runMonthlyTrigger(env, at, fake(undefined, 530).fetchImpl), /failed, the Pi answered 530/);
});

test("not the tick: nothing read", async () => {
  const f = fake(undefined, 202);
  assert.equal(await runMonthlyTrigger(env, at + 3_600_000, f.fetchImpl), "monthly-full-check: not due");
  assert.equal(f.calls.length, 0);
});

test("summary: ok only when every count and the link check finished", () => {
  const ok = monthlySummary([{ shelter: "a", result: { checked: "a" } }], [{ checked: "a", asked: 5, unasked: 0, dead: 1 }, { checked: null }], null, 10);
  assert.equal(ok.outcome, "ok");
  assert.match(ok.note, /asked 5, dead 1/);
  assert.equal(monthlySummary([{ shelter: "a", error: "boom" }], [], null, 10).outcome, "failed");
  assert.equal(monthlySummary([], [], "x", 10).outcome, "failed");
});
