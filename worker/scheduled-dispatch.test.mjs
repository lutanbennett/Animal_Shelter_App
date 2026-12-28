// The wire between the cron triggers and the stages (#uatrf). uat-refresh.test.mjs proves the tick and the wrangler.jsonc
// test proves the trigger; both passed while scheduled() never called the tick. This calls scheduled() itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";
import openNext from "../scripts/test-support/open-next-stub.mjs";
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

/** One 15-minute tick; returns the app routes the Worker posted to. The status alerts stage spends what the test says. */
async function routesFor(t, alertsSpend) {
  const routes = [];
  t.mock.method(globalThis, "fetch", async () => new Response("[]", { status: 200 }));
  for (const m of ["log", "warn", "error"]) t.mock.method(console, m, () => {});
  t.mock.method(openNext, "fetch", async (request) => {
    const { pathname } = new URL(request.url);
    routes.push(pathname);
    if (pathname === "/api/status/alerts") for (let i = 0; i < alertsSpend; i++) await globalThis.fetch("https://spent.test");
    return new Response(JSON.stringify({ checked: null }), { status: 200 });
  });
  await worker.scheduled({ cron: "*/15 * * * *", scheduledTime: Date.UTC(2026, 11, 14, 3, 0) }, { ...env, STATUS_ALERT_SITE: "https://example.test" }, { waitUntil() {} });
  return routes;
}

test("the 15-minute cron calls the dead Drive link route once", async (t) => {
  const routes = await routesFor(t, 0);
  assert.equal(routes.filter((r) => r === "/api/drive-links/check").length, 1, routes.join("\n"));
});

test("the dead Drive link stage stands aside when the budget is nearly spent", async (t) => {
  const routes = await routesFor(t, 42);
  assert.ok(routes.includes("/api/status/alerts"));
  assert.ok(!routes.includes("/api/drive-links/check"), routes.join("\n"));
});

test("the 15-minute cron does not touch the refresh", async (t) => {
  const urls = await requestsFor(t, "*/15 * * * *");
  assert.ok(urls.some((u) => u.includes("status_alert_runs")), "it ran its own stages");
  assert.ok(!urls.some((u) => u.includes("uat_refresh")), urls.join("\n"));
});

/** A tick at the given UTC hour; the zone read answers one Thai shelter. */
async function recountCalls(t, utcHour) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => new Response(String(url).includes("select=id,time_zone") ? '[{"id":"s1","time_zone":"Asia/Bangkok"}]' : "[]", { status: 200 }));
  for (const m of ["log", "warn", "error"]) t.mock.method(console, m, () => {});
  t.mock.method(openNext, "fetch", async (request) => {
    if (new URL(request.url).pathname === "/api/storage/recount") calls.push(await request.json());
    return new Response(JSON.stringify({ checked: null }), { status: 200 });
  });
  await worker.scheduled({ cron: "*/15 * * * *", scheduledTime: Date.UTC(2027, 2, 1, utcHour, 0) }, { ...env, STATUS_ALERT_SITE: "https://example.test" }, { waitUntil() {} });
  return calls;
}

test("the storage recount is called in the shelter's night, naming it", async (t) => {
  assert.deepEqual(await recountCalls(t, 19), [{ shelters: ["s1"] }]); // 02:00 in Thailand
});

test("the storage recount is not called in the day", async (t) => {
  assert.deepEqual(await recountCalls(t, 4), []); // 11:00 in Thailand
});
