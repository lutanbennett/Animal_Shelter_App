import { test } from "node:test";
import assert from "node:assert/strict";
import { runTrialNotice, trialMail } from "./trial-notice.mjs";
import { summariseStage } from "./writer-runs.mjs";

const NOW = new Date("2026-12-07T03:00:00Z");
const ENDED = "2026-12-06T23:59:59+00:00";

let sender = async () => {};
function harness({ trials, admins = [{ user_id: "u1" }], emails = { u1: "owner@shelter.org" }, patchOk = true }) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? "GET", body: init.body });
    if (url.includes("api.resend.com")) {
      const m = JSON.parse(init.body);
      try {
        for (const one of [m].flat()) await sender({ ...one, to: one.to[0] });
      } catch (err) {
        return new Response(JSON.stringify({ name: err.code, message: err.message }), { status: 429 });
      }
      return new Response("{}");
    }
    if (url.includes("/rest/v1/shelters?is_trial")) return new Response(JSON.stringify(trials));
    if (url.includes("/rest/v1/product_admins")) return new Response(JSON.stringify(admins));
    const m = /\/auth\/v1\/admin\/users\/(.+)$/.exec(url);
    if (m) return emails[m[1]] ? new Response(JSON.stringify({ email: emails[m[1]] })) : new Response("{}", { status: 404 });
    if (init.method === "PATCH") return new Response(null, { status: patchOk ? 204 : 500 });
    throw new Error(`unexpected ${url}`);
  };
  return { calls, fetchImpl };
}
const mailEnv = (send) => ((sender = send), {
  SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "k",
  RELEASE_MAIL_ENV: "Production", RELEASE_MAIL_FROM: "releases@shelter.org", RESEND_API_KEY: "re_k",
});
const trial = (over = {}) => ({ id: "s1", key: "trial-1", name: "Trial 1", display_name: "Sunshine Rescue", trial_ends_at: ENDED, trial_notice_sent_for: null, ...over });

test("nothing due says so, and says what it looked at (it is never a silent skip)", async () => {
  const { fetchImpl } = harness({ trials: [trial({ trial_ends_at: "2026-12-20T23:59:59+00:00" })] });
  const line = await runTrialNotice(mailEnv(async () => {}), { fetchImpl, now: NOW });
  assert.match(line, /^trial-expiry: 200 none due; 1 trial\(s\) open, next ends 2026-12-20 \(trial-1\)$/);
  assert.equal(summariseStage(line).outcome, "ok");
});

test("a due trial is mailed to every product administrator once, then recorded against that end date", async () => {
  const sent = [];
  const { calls, fetchImpl } = harness({ trials: [trial()], admins: [{ user_id: "u1" }, { user_id: "u2" }], emails: { u1: "a@shelter.org", u2: "b@shelter.org" } });
  const line = await runTrialNotice(mailEnv(async (m) => sent.push(m)), { fetchImpl, now: NOW });
  assert.equal(line, "trial-expiry: 200 notified trial-1 to 2 product administrator address(es)");
  assert.deepEqual(sent.map((m) => m.to), ["a@shelter.org", "b@shelter.org"]);
  assert.match(sent[0].subject, /^\[Production\] Trial ended: Sunshine Rescue \(trial-1\)$/);
  const patch = calls.find((c) => c.method === "PATCH");
  assert.match(patch.url, /shelters\?id=eq\.s1&is_trial=eq\.true$/);
  assert.deepEqual(JSON.parse(patch.body), { trial_notice_sent_for: ENDED });
});

test("already mailed for this end date: not sent again; an extended date re-arms it", async () => {
  const same = harness({ trials: [trial({ trial_notice_sent_for: ENDED })] });
  assert.match(await runTrialNotice(mailEnv(async () => assert.fail("sent twice")), { fetchImpl: same.fetchImpl, now: NOW }), /200 none due/);
  const sent = [];
  const moved = harness({ trials: [trial({ trial_notice_sent_for: "2026-11-30T23:59:59+00:00" })] });
  assert.match(await runTrialNotice(mailEnv(async (m) => sent.push(m)), { fetchImpl: moved.fetchImpl, now: NOW }), /200 notified trial-1/);
  assert.equal(sent.length, 1);
});

test("due on an environment with no mail at all (test): SKIPPED, nothing sent or recorded", async () => {
  const { calls, fetchImpl } = harness({ trials: [trial()] });
  const env = { SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "k", RELEASE_MAIL_ENV: "" };
  const line = await runTrialNotice(env, { fetchImpl, now: NOW });
  assert.equal(line, "trial-expiry: skipped, none to notify here (this environment sends no mail); 1 trial(s) past their end date");
  assert.equal(summariseStage(line).outcome, "skipped");
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 0);
});

test("a labelled environment with no Resend key is broken, not mailless: FAILED", async () => {
  const { fetchImpl } = harness({ trials: [trial()] });
  const env = { ...mailEnv(async () => {}), RESEND_API_KEY: undefined };
  const line = await runTrialNotice(env, { fetchImpl, now: NOW });
  assert.equal(summariseStage(line).outcome, "failed");
});

test("due but mail is half set up (From and key, no label): FAILED, names the shelter, records nothing", async () => {
  const { calls, fetchImpl } = harness({ trials: [trial()] });
  const env = { ...mailEnv(async () => {}), RELEASE_MAIL_ENV: "" };
  const line = await runTrialNotice(env, { fetchImpl, now: NOW });
  assert.match(line, /^trial-expiry: failed, 1 trial\(s\) past their end date NOT notified \(trial-1\): mail is off here/);
  assert.equal(summariseStage(line).outcome, "failed");
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 0);
});

test("due but no product administrator has an email: FAILED", async () => {
  const { fetchImpl } = harness({ trials: [trial()], emails: {} });
  assert.match(await runTrialNotice(mailEnv(async () => {}), { fetchImpl, now: NOW }), /^trial-expiry: failed, no product administrator has an email address; not notified: trial-1$/);
});

test("every send refused: FAILED and NOT recorded, so the next tick tries again", async () => {
  const { calls, fetchImpl } = harness({ trials: [trial()] });
  const line = await runTrialNotice(mailEnv(async () => { throw Object.assign(new Error("x"), { code: "daily_quota_exceeded" }); }), { fetchImpl, now: NOW });
  assert.match(line, /^trial-expiry: failed, notified none; not notified: trial-1; trial-1 to one address: Resend refused \(429 daily_quota_exceeded/);
  assert.equal(calls.filter((c) => c.method === "PATCH").length, 0);
});

test("no database settings: FAILED, not skipped (whether a trial is due is unknown)", async () => {
  const line = await runTrialNotice({}, { fetchImpl: async () => assert.fail("no call"), now: NOW });
  assert.equal(line, "trial-expiry: failed, cannot read the trials; not set: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY");
  assert.equal(summariseStage(line).outcome, "failed");
});

test("the mail says nothing was deleted and gives the three choices", () => {
  const m = trialMail(trial(), { RELEASE_MAIL_ENV: "UAT" });
  assert.match(m.text, /Nothing has been deleted/);
  assert.match(m.text, /--shelter trial-1 --sample/);
  assert.match(m.text, /--shelter trial-1 --all-but-sample/);
  assert.match(m.text, /move the end date/);
});

test("the trial mail is on the shared layout: name first, logo, plain text stands alone (#mhtml)", () => {
  const m = trialMail(trial(), { RELEASE_MAIL_ENV: "UAT", STATUS_ALERT_SITE: "https://uat.example/" });
  assert.ok(m.text.startsWith("CooperJaidee\nTrial ended:"));
  assert.match(m.text, /Sent by CooperJaidee through CooperJaidee/);
  assert.equal(m.html.split("<img").length - 1, 1);
  assert.ok(m.html.includes('src="https://uat.example/icon-192.png"'));
  assert.ok(!trialMail(trial(), {}).html.includes("<img"));
  assert.ok(m.subject.startsWith("[UAT] Trial ended"));
});
