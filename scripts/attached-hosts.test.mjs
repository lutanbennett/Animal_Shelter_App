import { test } from "node:test";
import assert from "node:assert/strict";
import { domainsToReassert, readFlaggedHosts, reservedHostReason } from "./lib/attached-hosts.mjs";

test("drops hosts wrangler.jsonc already routes, dedupes and sorts", () => {
  assert.deepEqual(
    domainsToReassert(["b.shelter.org", "Test.lannacare.org", "a.shelter.org", "b.shelter.org", " "], ["test.lannacare.org"]),
    { domains: ["a.shelter.org", "b.shelter.org"], skipped: [] },
  );
});

test("no flagged rows means no --domain", () => {
  assert.deepEqual(domainsToReassert([], ["test.lannacare.org"]), { domains: [], skipped: [] });
});

test("every RFC 2606 reserved name is skipped with a reason, never passed as --domain (#a5qfb)", () => {
  const reserved = [
    "trial-9.proof.invalid", "x.test", "x.example", "localhost", "a.localhost",
    "example.com", "www.example.net", "a.b.example.org", "Trial-1.Proof.INVALID.",
  ];
  const { domains, skipped } = domainsToReassert([...reserved, "trial-1.lannacare.org"], []);
  assert.deepEqual(domains, ["trial-1.lannacare.org"]);
  assert.equal(skipped.length, reserved.length);
  for (const s of skipped) assert.match(s.reason, /RFC 2606/);
});

test("a name that merely contains a reserved word is an ordinary host", () => {
  for (const h of ["invalid.lannacare.org", "test.lannacare.org", "myexample.com", "example.co", "testing", "notexample.org"]) {
    assert.equal(reservedHostReason(h), null, h);
  }
});

test("a failed read is reported, never thrown, so the deploy can refuse", async () => {
  const r = await readFlaggedHosts({ SUPABASE_ACCESS_TOKEN: "t" }, "ref", {
    fetchImpl: async () => new Response("boom", { status: 500 }),
  });
  assert.equal(r.ok, false);
  assert.match(r.reason, /HTTP 500/);
  const thrown = await readFlaggedHosts({ SUPABASE_ACCESS_TOKEN: "t" }, "ref", {
    fetchImpl: async () => { throw new Error("offline"); },
  });
  assert.deepEqual(thrown, { ok: false, reason: "offline" });
  assert.equal((await readFlaggedHosts({}, "ref")).ok, false);
});

test("reads the hosts", async () => {
  const r = await readFlaggedHosts({ SUPABASE_ACCESS_TOKEN: "t" }, "ref", {
    fetchImpl: async () => new Response(JSON.stringify([{ host: "x.lannacare.org" }]), { status: 200 }),
  });
  assert.deepEqual(r, { ok: true, hosts: ["x.lannacare.org"] });
});
