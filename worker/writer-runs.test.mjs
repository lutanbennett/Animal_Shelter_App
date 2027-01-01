import test from "node:test";
import assert from "node:assert/strict";
import { reportWriterRun , stagedSweepLine, answeredLine } from "./writer-runs.mjs";

const env = { SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "svc" };

test("reportWriterRun posts the job, the outcome and the detail to record_scheduled_writer_run", async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = { url: String(url), body: JSON.parse(init.body), auth: init.headers.authorization }; return new Response(null, { status: 204 }); };
  assert.equal(await reportWriterRun(env, "label-drafts", { outcome: "failed", note: "boom" }, fetchImpl), true);
  assert.equal(seen.url, "https://x.supabase.co/rest/v1/rpc/record_scheduled_writer_run");
  assert.deepEqual(seen.body, { p_job: "label-drafts", p_outcome: "failed", p_detail: "boom" });
  assert.equal(seen.auth, "Bearer svc");
});

test("reportWriterRun never throws, whatever goes wrong", async () => {
  assert.equal(await reportWriterRun({}, "j", { outcome: "ok" }, async () => { throw new Error("x"); }), false);
  assert.equal(await reportWriterRun(env, "j", { outcome: "ok" }, async () => { throw new Error("down"); }), false);
  assert.equal(await reportWriterRun(env, "j", { outcome: "ok" }, async () => new Response("", { status: 500 })), false);
});

import { summariseStage, reportStage } from "./writer-runs.mjs";

test("summariseStage reads each stage string the way the heartbeat means it", () => {
  assert.equal(summariseStage("calendar-sweep: not due"), null);
  assert.equal(summariseStage("merch-supplier-emails: not due"), null);
  // #7dicq: second place this tick, first next tick: nothing to record. Going first and still short is a failure.
  assert.equal(summariseStage("calendar-sweep: stood aside, subrequest budget spent (47 of 50); goes first next tick"), null);
  assert.equal(summariseStage("calendar-sweep: failed, subrequest budget spent (47 of 50) even going first").outcome, "failed");
  assert.equal(summariseStage("calendar-sweep: 200, stopped for the subrequest budget, 3 visit(s) wait for the next sweep").outcome, "ok");
  assert.deepEqual(summariseStage("calendar-sweep: 200"), { outcome: "ok", note: "200" });
  assert.equal(summariseStage("calendar-sweep: 500").outcome, "failed");
  assert.equal(summariseStage("calendar-sweep: 401").outcome, "failed");
  assert.equal(summariseStage("calendar-sweep: skipped, not set: STATUS_ALERT_SITE").outcome, "skipped");
  assert.deepEqual(summariseStage("report-photo-retention: failed, boom"), { outcome: "failed", note: "failed, boom" });
  assert.equal(summariseStage("calendar-sweep: something odd").outcome, "failed");
});

test("reportStage keeps the string for the heartbeat and records only a stage that ran", async () => {
  const posts = [];
  const fetchImpl = async (_u, init) => { posts.push(JSON.parse(init.body)); return new Response(null, { status: 204 }); };
  const stages = [];
  await reportStage(env, "calendar-sweep", "calendar-sweep: 500", stages, fetchImpl);
  await reportStage(env, "merch-supplier-emails", "merch-supplier-emails: not due", stages, fetchImpl);
  assert.deepEqual(stages, ["calendar-sweep: 500", "merch-supplier-emails: not due"]);
  assert.deepEqual(posts, [{ p_job: "calendar-sweep", p_outcome: "failed", p_detail: "answered 500" }]);
});

import { drainLine, judgeShelterDrain } from "./writer-runs.mjs";

test("#hdfls: the held-documents job is OK when nothing is waiting or all filed, failed only on a real failure", () => {
  assert.equal(summariseStage("holding-drain: 200 nothing waiting").outcome, "ok");
  assert.equal(summariseStage("holding-drain: 200 2 shelter(s) drained").outcome, "ok");
  assert.equal(judgeShelterDrain(200, JSON.stringify({ shelterId: "a", filed: 3, failed: 0 })), null);
  assert.equal(judgeShelterDrain(200, JSON.stringify({ shelterId: "a", skipped: "Drive not connected" })), null);
  const refused = judgeShelterDrain(200, JSON.stringify({ shelterId: "a", filed: 1, failed: 2 }));
  assert.match(refused, /2 file\(s\) failed/);
  assert.match(judgeShelterDrain(500, "{}"), /500/);
  const line = `holding-drain: failed, abc-123: ${refused}`;
  assert.equal(summariseStage(line).outcome, "failed");
  assert.equal(summariseStage("holding-drain: failed, waiting list 500").outcome, "failed");
  assert.equal(summariseStage("holding-drain: 2 shelter(s)").outcome, "failed");
  assert.equal(summariseStage("holding-drain: nothing waiting").outcome, "failed");
});

test("#hdfls: a run that had files to file is judged on every shelter's answer, and names only the ones that failed", () => {
  const ok = { id: "aaa", status: 200, text: JSON.stringify({ filed: 3, failed: 0 }) };
  const off = { id: "bbb", status: 200, text: JSON.stringify({ skipped: "Drive not connected" }) };
  const refused = { id: "ccc", status: 200, text: JSON.stringify({ filed: 1, failed: 2 }) };
  const down = { id: "ddd", status: 500, text: "{}" };
  assert.equal(drainLine([ok, off]), "holding-drain: 200 2 shelter(s) drained");
  assert.equal(summariseStage(drainLine([ok, off])).outcome, "ok");
  assert.equal(drainLine([ok, refused, down]), "holding-drain: failed, ccc: 2 file(s) failed to file; ddd: answered 500");
  assert.equal(summariseStage(drainLine([ok, refused, down])).outcome, "failed");
});

test("#omail: a refused supplier send is a failed run that says why, not a 207 that reads healthy", () => {
  const line = stagedSweepLine(502, JSON.stringify({ fault: "Acme: Resend refused (429 daily_quota_exceeded)" }), "merch-supplier-emails");
  assert.equal(line, "merch-supplier-emails: failed, Acme: Resend refused (429 daily_quota_exceeded)");
  assert.equal(summariseStage(line).outcome, "failed");
});

test("a refusal carries its reason into the line (#stkjb)", () => {
  assert.equal(answeredLine("j", 200, "{}"), "j: 200");
  assert.equal(answeredLine("j", 500, '{"error":"Run failed."}'), "j: 500 Run failed.");
  assert.equal(answeredLine("j", 500, "<!DOCTYPE html>"), "j: 500");
  assert.equal(answeredLine("j", 502, "bad gateway"), "j: 502 bad gateway");
});
