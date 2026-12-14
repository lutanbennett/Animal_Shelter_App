// The wire between the cron triggers and the stages (#uatrf). uat-refresh.test.mjs proves the tick and the wrangler.jsonc
// test proves the trigger; both passed while scheduled() never called the tick. This calls scheduled() itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";
import { UAT_REF_VAR, UAT_REFRESH_CRON, UAT_TOKEN_SECRET } from "./uat-refresh.mjs";

const env = {
  SUPABASE_URL: "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  [UAT_TOKEN_SECRET]: "token",
  [UAT_REF_VAR]: "bbbbbbbbbbbbbbbbbbbb",
};

/** Every URL one scheduled() call asks for; each answers an empty list. */
async function requestsFor(t, cron) {
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    urls.push(String(url));
    return new Response("[]", { status: 200 });
  });
  for (const m of ["log", "warn", "error"]) t.mock.method(console, m, () => {});
  await worker.scheduled({ cron, scheduledTime: Date.UTC(2026, 11, 14, 2, 7) }, env, { waitUntil() {} });
  return urls;
}

test("the refresh cron reaches the refresh tick, and runs nothing else", async (t) => {
  const urls = await requestsFor(t, UAT_REFRESH_CRON);
  assert.equal(urls.length, 1, urls.join("\n"));
  assert.match(urls[0], /\/rest\/v1\/uat_refresh_runs\?/);
});

test("the 15-minute cron does not touch the refresh", async (t) => {
  const urls = await requestsFor(t, "*/15 * * * *");
  assert.ok(urls.some((u) => u.includes("status_alert_runs")), "it ran its own stages");
  assert.ok(!urls.some((u) => u.includes("uat_refresh")), urls.join("\n"));
});
