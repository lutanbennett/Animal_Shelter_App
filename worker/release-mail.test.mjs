import test from "node:test";
import assert from "node:assert/strict";
import { handleReleaseRequest, releaseMailOffReason } from "./release-mail.mjs";

// timingSafeEqual exists only in the Workers runtime; stand in for it under node.
crypto.subtle.timingSafeEqual ??= (a, b) => Buffer.from(a).equals(Buffer.from(b));

const get = (env) => handleReleaseRequest(new Request("https://x.test/api/releases/mail-status"), env);

test("mail-status reports a configured Worker as sending", async () => {
  const res = await get({ RELEASE_MAIL_ENV: "UAT", RELEASE_MAIL_FROM: "releases@lannacare.org", RESEND_API_KEY: "re_k" });
  assert.deepEqual(await res.json(), { environment: "UAT", from: "releases@lannacare.org", hasKey: true, off: null });
});

test("mail-status says why a Worker will not send, and never leaks a key", async () => {
  const res = await get({ RELEASE_MAIL_ENV: "", SUPABASE_SERVICE_ROLE_KEY: "secret" });
  const text = JSON.stringify(await res.json());
  assert.match(text, /not Test, UAT or Production/);
  assert.doesNotMatch(text, /secret/);
});

test("off reasons", () => {
  assert.match(releaseMailOffReason({ RELEASE_MAIL_ENV: "UAT" }), /no RESEND_API_KEY/);
  assert.match(releaseMailOffReason({ RELEASE_MAIL_ENV: "Test", RESEND_API_KEY: "re_k" }), /no RELEASE_MAIL_FROM/);
});

test("other methods on mail-status fall through", async () => {
  const res = await handleReleaseRequest(new Request("https://x.test/api/releases/mail-status", { method: "POST" }), {});
  assert.equal(res, null);
});

async function relayWith(body, send) {
  const env = { RELEASE_MAIL_ENV: "UAT", RELEASE_MAIL_FROM: "r@cooperjaidee.org", RESEND_API_KEY: "re_k", SUPABASE_SERVICE_ROLE_KEY: "k" };
  // Resend is the global fetch here; each request body is handed to `send`.
  globalThis.fetch = async (_url, init) => (await send(JSON.parse(init.body)), new Response("{}"));
  return handleReleaseRequest(
    new Request("https://x.test/api/releases/mail", { method: "POST", headers: { authorization: "Bearer k" }, body: JSON.stringify(body) }),
    env,
  );
}
const base = { subject: "s", text: "t", html: "<p>h</p>", to: ["a@shelter.org"] };
const img = { contentId: "logo@x", filename: "logo.png", type: "image/png", content: "AQID" };

test("inline images reach Resend as attachments with a content id", async () => {
  const calls = [];
  const res = await relayWith({ ...base, inline: [img] }, async (m) => void calls.push(m));
  assert.equal(res.status, 200);
  assert.deepEqual(calls[0].attachments, [{ filename: "logo.png", content: "AQID", content_type: "image/png", content_id: "logo@x" }]);
});

test("a shelter's mail names the shelter; one refused is skipped with Resend's words", async () => {
  const calls = [];
  await relayWith({ ...base, senderName: "Example Shelter" }, async (m) => void calls.push(m));
  assert.equal(calls[0].from, '"Example Shelter (via CooperJaidee)" <r@cooperjaidee.org>');
  const res = await relayWith({ ...base, to: ["a@shelter.org", "x@test.invalid"] }, async () => {});
  const body = await res.json();
  assert.deepEqual(body.sent, ["a@shelter.org"]);
  assert.match(body.skipped[0].reason, /cannot receive mail/);
});

test("no inline means no attachments field; a bad inline is refused", async () => {
  const calls = [];
  await relayWith(base, async (m) => void calls.push(m));
  assert.equal(calls.length, 1);
  assert.equal("attachments" in calls[0], false);
  const res = await relayWith({ ...base, inline: [{ ...img, type: "text/html" }] }, async () => {});
  assert.equal(res.status, 400);
});
