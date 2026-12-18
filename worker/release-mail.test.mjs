import test from "node:test";
import assert from "node:assert/strict";
import { handleReleaseRequest, releaseMailOffReason } from "./release-mail.mjs";

// timingSafeEqual exists only in the Workers runtime; stand in for it under node.
crypto.subtle.timingSafeEqual ??= (a, b) => Buffer.from(a).equals(Buffer.from(b));

const get = (env) => handleReleaseRequest(new Request("https://x.test/api/releases/mail-status"), env);

test("mail-status reports a configured Worker as sending", async () => {
  const res = await get({ RELEASE_MAIL_ENV: "UAT", RELEASE_MAIL_FROM: "releases@lannacare.org", RELEASE_MAIL: {} });
  assert.deepEqual(await res.json(), { environment: "UAT", from: "releases@lannacare.org", hasBinding: true, off: null });
});

test("mail-status says why a Worker will not send, and never leaks the binding or keys", async () => {
  const res = await get({ RELEASE_MAIL_ENV: "", SUPABASE_SERVICE_ROLE_KEY: "secret" });
  const text = JSON.stringify(await res.json());
  assert.match(text, /not UAT or Production/);
  assert.doesNotMatch(text, /secret/);
});

test("off reasons", () => {
  assert.match(releaseMailOffReason({ RELEASE_MAIL_ENV: "UAT" }), /no RELEASE_MAIL binding/);
  assert.match(releaseMailOffReason({ RELEASE_MAIL_ENV: "UAT", RELEASE_MAIL: {} }), /no RELEASE_MAIL_FROM/);
});

test("other methods on mail-status fall through", async () => {
  const res = await handleReleaseRequest(new Request("https://x.test/api/releases/mail-status", { method: "POST" }), {});
  assert.equal(res, null);
});

async function relayWith(body, send) {
  const env = { RELEASE_MAIL_ENV: "UAT", RELEASE_MAIL_FROM: "r@x.test", RELEASE_MAIL: { send }, SUPABASE_SERVICE_ROLE_KEY: "k" };
  return handleReleaseRequest(
    new Request("https://x.test/api/releases/mail", { method: "POST", headers: { authorization: "Bearer k" }, body: JSON.stringify(body) }),
    env,
  );
}
const base = { subject: "s", text: "t", html: "<p>h</p>", to: ["a@x.test"] };
const img = { contentId: "logo@x", filename: "logo.png", type: "image/png", content: "AQID" };

test("inline images reach send() as inline attachments with a contentId", async () => {
  const calls = [];
  const res = await relayWith({ ...base, inline: [img] }, async (m) => void calls.push(m));
  assert.equal(res.status, 200);
  assert.deepEqual(calls[0].attachments, [{ content: new Uint8Array([1, 2, 3]), filename: "logo.png", type: "image/png", disposition: "inline", contentId: "logo@x" }]);
});

test("no inline means no attachments field; a bad inline is refused", async () => {
  const calls = [];
  await relayWith(base, async (m) => void calls.push(m));
  assert.equal(calls.length, 1);
  assert.equal("attachments" in calls[0], false);
  const res = await relayWith({ ...base, inline: [{ ...img, type: "text/html" }] }, async () => {});
  assert.equal(res.status, 400);
});
