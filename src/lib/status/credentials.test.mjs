import test from "node:test";
import assert from "node:assert/strict";
import { FAIL_DAYS, WARN_DAYS, checkCredentialExpiry, judgeCredentials, judgeOne, readVerify, verifyToken } from "./credentials.ts";

const now = new Date("2026-11-29T12:00:00Z");
const inDays = (d) => new Date(now.getTime() + d * 86_400_000 + 3_600_000).toISOString();
const ok = (expires_on) => ({ kind: "answer", success: true, status: "active", expiresOn: expires_on ?? null });

test("a token with no expiry is green and carries no date", () => {
  const f = judgeOne("A", ok(), now);
  assert.deepEqual(f, { name: "A", status: "active", expiresOn: null, daysLeft: null });
  assert.equal(judgeCredentials([f]).state, "ok");
});

test("far off is green, inside six weeks amber, inside two weeks red", () => {
  assert.equal(judgeCredentials([judgeOne("A", ok(inDays(WARN_DAYS + 1)), now)]).state, "ok");
  assert.equal(judgeCredentials([judgeOne("A", ok(inDays(WARN_DAYS)), now)]).state, "warn");
  assert.equal(judgeCredentials([judgeOne("A", ok(inDays(FAIL_DAYS)), now)]).state, "fail");
});

test("the soonest token decides, and is named in the error", () => {
  const out = judgeCredentials([judgeOne("FAR", ok(inDays(300)), now), judgeOne("NEAR", ok(inDays(20)), now)]);
  assert.equal(out.state, "warn");
  assert.match(out.error, /NEAR expires in 20 days/);
});

test("refused, expired and disabled tokens are red", () => {
  assert.equal(judgeCredentials([judgeOne("A", { kind: "answer", success: false }, now)]).state, "fail");
  assert.equal(judgeCredentials([judgeOne("A", { kind: "answer", success: true, status: "expired" }, now)]).state, "fail");
  assert.equal(judgeCredentials([judgeOne("A", { kind: "answer", success: true, status: "disabled" }, now)]).state, "fail");
  assert.equal(judgeCredentials([judgeOne("A", ok(inDays(-2)), now)]).facts.credentials[0].status, "expired");
});

test("Cloudflare not answering is amber, not red", () => {
  assert.equal(judgeCredentials([judgeOne("A", { kind: "unreachable" }, now)]).state, "warn");
});

test("no token held is grey", () => {
  assert.equal(judgeCredentials([]).state, "off");
});

test("readVerify keeps status and date only", () => {
  assert.deepEqual(readVerify({ success: true, result: { id: "x", status: "active", expires_on: "2027-12-31T23:59:59Z" } }), {
    kind: "answer", success: true, status: "active", expiresOn: "2027-12-31T23:59:59Z",
  });
});

test("an account-owned token refused on /user is retried on /accounts", async () => {
  const seen = [];
  const fetcher = async (url) => {
    seen.push(url);
    return new Response(JSON.stringify(url.includes("/accounts/") ? { success: true, result: { status: "active" } } : { success: false }));
  };
  const out = await verifyToken("t", "acct", fetcher);
  assert.equal(out.success, true);
  assert.equal(seen.length, 2);
});

test("nothing that leaves the check holds the token's value", async () => {
  const SECRET = "very-secret-token-value-1234567890";
  const env = { CLOUDFLARE_ANALYTICS_TOKEN: SECRET };
  const fetcher = async () => new Response(JSON.stringify({ success: false, errors: [{ message: SECRET }] }));
  const out = await checkCredentialExpiry((n) => env[n], now, fetcher);
  assert.equal(out.state, "fail");
  assert.ok(!JSON.stringify(out).includes(SECRET));
});
