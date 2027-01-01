import { test } from "node:test";
import assert from "node:assert/strict";
import { sendMail, sendMailBatch, mailFrom } from "./resend-mail.ts";

const mail = { from: { email: "alerts@cooperjaidee.org", name: "Example" }, to: "a@shelter.org", subject: "s", html: "<p>h</p>", text: "t" };
const answer = (status, body) => new Response(JSON.stringify(body), { status });
const noWait = async () => {};

test("a spent day is a refusal in words, and is not retried", async () => {
  let calls = 0;
  const out = await sendMail("k", mail, { wait: noWait, fetchImpl: async () => (calls++, answer(429, { name: "daily_quota_exceeded", message: "You have reached your daily quota" })) });
  assert.equal(calls, 1);
  assert.deepEqual(out, { ok: false, reason: "Resend refused (429 daily_quota_exceeded: You have reached your daily quota)" });
});

test("too many a second is tried once more", async () => {
  let calls = 0;
  const out = await sendMail("k", mail, { wait: noWait, fetchImpl: async () => (++calls === 1 ? answer(429, { name: "rate_limit_exceeded" }) : answer(200, {})) });
  assert.deepEqual(out, { ok: true });
  assert.equal(calls, 2);
});

test("never throws; a test login is never sent to", async () => {
  const down = await sendMail("k", mail, { fetchImpl: async () => { throw new Error("offline"); } });
  assert.match(down.reason, /offline/);
  const test = await sendMail("k", { ...mail, to: "dev-signin-x@example.invalid" }, { fetchImpl: async () => assert.fail("sent") });
  assert.equal(test.undeliverable, true);
  assert.match((await sendMail(undefined, mail)).reason, /RESEND_API_KEY/);
});

test("a name cannot break out of the From header", () => {
  assert.equal(mailFrom('Bad "Name"\r\n', "x@cooperjaidee.org"), '"Bad Name" <x@cooperjaidee.org>');
});

test("a batch is one call, and a refused batch is sent one at a time (#omail t4)", async () => {
  const mail = (to) => ({ from: { email: "a@cooperjaidee.org", name: "A" }, to, subject: "s", html: "h", text: "t" });
  const urls = [];
  const ok = async (url) => {
    urls.push(url);
    return new Response("{}", { status: 200, headers: { "x-resend-daily-quota": "7" } });
  };
  const one = await sendMailBatch("k", [mail("a@b.co"), mail("c@d.co"), mail("x@y.invalid")], { fetchImpl: ok });
  assert.deepEqual(urls, ["https://api.resend.com/emails/batch"]);
  assert.deepEqual(one.results.map((r) => r.ok), [true, true, false]);
  assert.equal(one.dailyUsed, 7);
  const bad = async (url, init) =>
    url.endsWith("/batch") || init.body.includes("bad@d.co")
      ? new Response('{"name":"validation_error"}', { status: 422 })
      : new Response("{}", { status: 200 });
  const two = await sendMailBatch("k", [mail("a@b.co"), mail("bad@d.co")], { fetchImpl: bad });
  assert.deepEqual(two.results.map((r) => r.ok), [true, false]);
});
