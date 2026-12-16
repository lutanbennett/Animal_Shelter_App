import { test } from "node:test";
import assert from "node:assert/strict";
import PostalMime from "postal-mime";
import { authenticatedDomains, checkSender, parseSupplierDomains, trustedAuthResults } from "./sender-check.ts";

const ours = "mx.cloudflare.net;\r\n\tdkim=pass header.d=vet.co.th header.s=a header.b=x;\r\n\tdmarc=pass header.from=vet.co.th policy.dmarc=none;\r\n\tspf=none (no record; smtp.mailfrom=evil.example) smtp.helo=h;\r\n\tspf=pass (ok) smtp.mailfrom=billing@mail.vet.co.th";

test("reads only the receiver's header, the topmost one, never a sender's copy", async () => {
  const raw = `Authentication-Results: ${ours}\r\nAuthentication-Results: mx.cloudflare.net; dkim=pass header.d=forged.example\r\nFrom: a@forged.example\r\nSubject: s\r\n\r\nhi`;
  const parsed = await PostalMime.parse(raw);
  assert.deepEqual(authenticatedDomains(trustedAuthResults(parsed.headers)), ["vet.co.th", "mail.vet.co.th"]);
  assert.equal(trustedAuthResults([{ key: "authentication-results", value: "evil.example; dkim=pass header.d=vet.co.th" }]), null);
});

test("a failed result authenticates nothing", () => {
  assert.deepEqual(authenticatedDomains("mx.cloudflare.net; dkim=fail header.d=vet.co.th; spf=softfail smtp.mailfrom=vet.co.th"), []);
});

test("matching: subdomain yes, lookalike no, two claimants no, nothing signed is unverified", () => {
  const a = { id: "a", email_domains: ["vet.co.th"] };
  assert.equal(checkSender(["mail.vet.co.th"], [a]).supplierId, "a");
  assert.equal(checkSender(["evilvet.co.th"], [a]).check, "not_listed");
  assert.equal(checkSender(["vet.co.th"], [a, { id: "b", email_domains: ["vet.co.th"] }]).check, "not_listed");
  assert.equal(checkSender([], [a]).check, "unverified");
});

test("typed domains are tidied, and free mail providers refused", () => {
  assert.deepEqual(parseSupplierDomains("@Vet.co.th, www.x.com vet.co.th"), { ok: true, domains: ["vet.co.th", "x.com"] });
  assert.equal(parseSupplierDomains("someone@gmail.com").reason, "public");
  assert.equal(parseSupplierDomains("vet").reason, "bad");
});
