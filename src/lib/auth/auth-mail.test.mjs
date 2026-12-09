import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { shelterSenderName } from "../mail-sender.ts";
import { renderMail } from "../mail-layout.ts";
import { authMailFrom, authMail, redirectHost, verifyHookSignature, verifyLink } from "./auth-mail.ts";

const raw = Buffer.from("a-test-secret-value").toString("base64");
const secret = `v1,whsec_${raw}`;
const sign = (id, ts, body) => `v1,${createHmac("sha256", Buffer.from(raw, "base64")).update(`${id}.${ts}.${body}`).digest("base64")}`;
const now = 1_800_000_000_000;
const ts = String(now / 1000);

test("a correctly signed call verifies; a wrong body, key, stale time or missing header does not", async () => {
  const body = '{"a":1}';
  const h = { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body) };
  assert.equal(await verifyHookSignature(secret, h, body, now), true);
  assert.equal(await verifyHookSignature(secret, h, '{"a":2}', now), false);
  assert.equal(await verifyHookSignature(`v1,whsec_${Buffer.from("other").toString("base64")}`, h, body, now), false);
  assert.equal(await verifyHookSignature(secret, h, body, now + 10 * 60_000), false);
  assert.equal(await verifyHookSignature(secret, { ...h, signature: null }, body, now), false);
  assert.equal(await verifyHookSignature(undefined, h, body, now), false);
});

test("the display name is the shelter's own, via CooperJaidee; no shelter is the product name alone", () => {
  assert.equal(authMailFrom("Example Shelter", shelterSenderName), '"Example Shelter (via CooperJaidee)" <noreply@cooperjaidee.org>');
  assert.equal(authMailFrom(null, shelterSenderName), '"CooperJaidee" <noreply@cooperjaidee.org>');
  assert.equal(authMailFrom("CooperJaidee", shelterSenderName), '"CooperJaidee" <noreply@cooperjaidee.org>');
  assert.equal(authMailFrom('Bad "Name"', shelterSenderName), '"Bad Name (via CooperJaidee)" <noreply@cooperjaidee.org>');
});

test("the shelter host comes from the link; junk gives none", () => {
  assert.equal(redirectHost("https://Shelter.Example.org/auth/callback?next=/my"), "shelter.example.org");
  assert.equal(redirectHost("nonsense"), null);
  assert.equal(redirectHost(undefined), null);
});

test("both mails are made, anything else is refused, and the link is escaped", () => {
  const link = verifyLink("https://x.supabase.co", { token_hash: "t", email_action_type: "magiclink", redirect_to: "https://a.org/cb?x=1&y=2" });
  assert.match(link, /^https:\/\/x\.supabase\.co\/auth\/v1\/verify\?token=t&type=magiclink&redirect_to=/);
  assert.match(renderMail({ shelterName: "X", ...authMail("magiclink", link) }).html, /&amp;/);
  assert.ok(authMail("recovery", link).subject.startsWith("Reset your password"));
  assert.equal(authMail("signup", link), null);
});

test("the sign-in link goes to our own confirm route on the asking host, with the token hash, and says nothing about one browser", async () => {
  const { confirmLink } = await import("./auth-mail.ts");
  const d = { token_hash: "abc", email_action_type: "magiclink", redirect_to: "https://shelter.example.org/auth/callback" };
  assert.equal(confirmLink(d), "https://shelter.example.org/auth/confirm?token_hash=abc&type=magiclink");
  assert.equal(confirmLink({ ...d, redirect_to: undefined }), null);
  assert.equal(confirmLink(d, "recovery"), "https://shelter.example.org/auth/confirm?token_hash=abc&type=recovery");
  assert.doesNotMatch(renderMail({ shelterName: "X", ...authMail("magiclink", confirmLink(d)) }).html, /only in the browser/);
});
