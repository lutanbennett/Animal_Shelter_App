// The fast lane for emailed bills (#vmail t4, docs/decisions/2026-12-16-sender-domain-fast-lane.md). Pure helpers, shared by the
// route, the supplier save and their test. THE FROM HEADER IS NEVER READ HERE: only what the receiving mail server verified.

/** The server whose Authentication-Results header is believed. Cloudflare Email Routing receives every intake address. */
export const TRUSTED_AUTHSERV_ID = "mx.cloudflare.net";

/** Free mail providers: anyone can send from them, so recording one would match a stranger's mail to a supplier. */
export const PUBLIC_MAIL_DOMAINS: ReadonlySet<string> = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.co.th", "outlook.com", "outlook.co.th", "live.com", "msn.com",
  "yahoo.com", "yahoo.co.th", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com",
]);

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/** What a person typed ("@Vet.co.th, www.other.com") into the stored list. `bad`: not a domain. `public`: a free mail provider. */
export function parseSupplierDomains(input: string): { ok: true; domains: string[] } | { ok: false; reason: "bad" | "public"; value: string } {
  const domains: string[] = [];
  for (const raw of input.split(/[\s,;]+/).filter(Boolean)) {
    const value = raw.toLowerCase().replace(/^.*@/, "").replace(/^www\./, "").replace(/\.$/, "");
    if (!DOMAIN.test(value)) return { ok: false, reason: "bad", value: raw };
    if (PUBLIC_MAIL_DOMAINS.has(value)) return { ok: false, reason: "public", value };
    if (!domains.includes(value)) domains.push(value);
  }
  return domains.length > 20 ? { ok: false, reason: "bad", value: domains[20] } : { ok: true, domains };
}

export type Header = { key: string; value: string };

/**
 * The receiving server's own Authentication-Results: the FIRST header naming it. A receiver adds its header above everything that
 * arrived, so one a sender wrote into the message sits lower and is never the one read.
 */
export function trustedAuthResults(headers: Header[]): string | null {
  for (const h of headers) {
    if (h.key.toLowerCase() !== "authentication-results") continue;
    const value = h.value.replace(/\s+/g, " ").trim();
    if (value.split(";")[0].trim().split(" ")[0].toLowerCase() === TRUSTED_AUTHSERV_ID) return value;
  }
  return null;
}

/** The domains that header says really sent the message: a passing DKIM signature, DMARC, or SPF on the envelope sender. */
export function authenticatedDomains(results: string | null): string[] {
  if (!results) return [];
  let text = results;
  // Comments carry free text (including ";" and "="), so they go before the split. Twice over handles one level of nesting.
  for (let i = 0; i < 2; i++) text = text.replace(/\([^()]*\)/g, " ");
  const out: string[] = [];
  const add = (v: string | undefined) => {
    const domain = v?.toLowerCase().replace(/^.*@/, "").replace(/\.$/, "");
    if (domain && DOMAIN.test(domain) && !out.includes(domain)) out.push(domain);
  };
  for (const part of text.split(";").slice(1)) {
    const prop = (name: string) => new RegExp(`(?:^|\\s)${name.replace(".", "\\.")}="?([^\\s";]+)`, "i").exec(part)?.[1];
    const method = /^\s*(dkim|dmarc|spf)\s*=\s*pass\b/i.exec(part)?.[1].toLowerCase();
    if (method === "dkim") add(prop("header.d") ?? prop("header.i"));
    else if (method === "dmarc") add(prop("header.from"));
    else if (method === "spf") add(prop("smtp.mailfrom"));
  }
  return out;
}

export type SupplierDomains = { id: string; email_domains: string[] };
export type SenderCheck = { check: "matched"; supplierId: string } | { check: "not_listed" | "unverified"; supplierId: null };

/** Matched only when exactly one supplier records a signed domain (or a parent of it). Two claimants is a question for a person. */
export function checkSender(domains: string[], suppliers: SupplierDomains[]): SenderCheck {
  if (!domains.length) return { check: "unverified", supplierId: null };
  const hits = suppliers.filter((s) => s.email_domains.some((r) => domains.some((d) => d === r || d.endsWith(`.${r}`))));
  return hits.length === 1 ? { check: "matched", supplierId: hits[0].id } : { check: "not_listed", supplierId: null };
}
