import { test } from "node:test";
import assert from "node:assert/strict";
import { sendMail, mailFrom } from "./resend-mail.ts";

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
