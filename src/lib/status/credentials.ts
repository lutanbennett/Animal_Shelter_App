/**
 * Settings → System status, "Credential expiry" (#cftkx).
 *
 * Holds each Cloudflare token the app itself holds up to Cloudflare and asks
 * when it dies, using the token itself (`/user/tokens/verify`, or the account
 * form for an account-owned token): no extra permission, no new secret.
 *
 * NEVER a value. What leaves this file is a variable NAME, a status word and a
 * date. The health feed and the alert mail both leave the machine.
 *
 * Scope, and what it deliberately does not cover, is reasoned in
 * docs/decisions/2026-11-29-credential-expiry-warning.md: the deploy-side
 * tokens are covered by scripts/check-credential-expiry.mjs at release time;
 * Google refresh tokens carry no date and are a heartbeat, not this;
 * Supabase keys report 2036.
 */
import type { CheckOutcome } from "./run";

/** The Cloudflare tokens the app holds (scripts/lib/runtime-config.mjs, where: "both"). */
export const APP_CLOUDFLARE_TOKENS = ["CLOUDFLARE_ANALYTICS_TOKEN", "CLOUDFLARE_WORKERS_DOMAIN_TOKEN"] as const;

/** Six weeks: time to ask for a replacement and deploy it without hurry. */
export const WARN_DAYS = 42;
/** Two weeks: past here a release or a holiday could carry it over the edge. */
export const FAIL_DAYS = 14;

export type CredentialStatus = "active" | "expired" | "disabled" | "refused" | "unreachable";

export type CredentialFact = {
  /** The variable's NAME, never its value. */
  name: string;
  status: CredentialStatus;
  /** ISO date Cloudflare reports, or null for a token with no expiry. */
  expiresOn: string | null;
  daysLeft: number | null;
};

export type CredentialFacts = { credentials: CredentialFact[] };

/** What Cloudflare answered for one token, reduced to what may be shown. */
export type VerifyAnswer =
  | { kind: "answer"; success: boolean; status?: string; expiresOn?: string | null }
  | { kind: "unreachable" };

export function readVerify(json: unknown): VerifyAnswer {
  const j = (json ?? {}) as { success?: unknown; result?: { status?: unknown; expires_on?: unknown } | null };
  const status = typeof j.result?.status === "string" ? j.result.status : undefined;
  const expiresOn = typeof j.result?.expires_on === "string" ? j.result.expires_on : null;
  return { kind: "answer", success: j.success === true, status, expiresOn };
}

/** One token's verdict. Pure, so the thresholds are tested without a network. */
export function judgeOne(name: string, answer: VerifyAnswer, now: Date): CredentialFact {
  if (answer.kind === "unreachable") return { name, status: "unreachable", expiresOn: null, daysLeft: null };
  if (!answer.success) return { name, status: "refused", expiresOn: null, daysLeft: null };
  const expiresOn = answer.expiresOn ?? null;
  const daysLeft = expiresOn === null ? null : Math.floor((Date.parse(expiresOn) - now.getTime()) / 86_400_000);
  const status: CredentialStatus =
    answer.status === "active" ? (daysLeft !== null && daysLeft < 0 ? "expired" : "active") : answer.status === "expired" ? "expired" : "disabled";
  return { name, status, expiresOn, daysLeft };
}

/**
 * The tile's state from every token's verdict. A dead or refused token is red
 * (something in the app has stopped working); an unanswered verify is amber
 * (Cloudflare may simply be slow); then the nearest date decides.
 */
export function judgeCredentials(facts: CredentialFact[]): CheckOutcome<CredentialFacts> {
  if (facts.length === 0) return { state: "off", facts: { credentials: [] } };
  const dead = facts.filter((f) => f.status === "expired" || f.status === "disabled" || f.status === "refused");
  if (dead.length) {
    return { state: "fail", error: `Cloudflare no longer accepts ${dead.map((f) => f.name).join(", ")} (${dead.map((f) => f.status).join(", ")}).`, facts: { credentials: facts } };
  }
  const dated = facts.filter((f) => f.daysLeft !== null).sort((a, b) => (a.daysLeft as number) - (b.daysLeft as number));
  const soonest = dated[0];
  if (soonest && (soonest.daysLeft as number) <= FAIL_DAYS) {
    return { state: "fail", error: `${soonest.name} expires in ${soonest.daysLeft} days (${soonest.expiresOn}).`, facts: { credentials: facts } };
  }
  if (soonest && (soonest.daysLeft as number) <= WARN_DAYS) {
    return { state: "warn", error: `${soonest.name} expires in ${soonest.daysLeft} days (${soonest.expiresOn}).`, facts: { credentials: facts } };
  }
  const unanswered = facts.filter((f) => f.status === "unreachable");
  if (unanswered.length) {
    return { state: "warn", error: `Cloudflare did not answer for ${unanswered.map((f) => f.name).join(", ")}.`, facts: { credentials: facts } };
  }
  return { state: "ok", facts: { credentials: facts } };
}

async function ask(url: string, token: string, fetcher: typeof fetch): Promise<VerifyAnswer> {
  try {
    const res = await fetcher(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4_000) });
    return readVerify(await res.json().catch(() => null));
  } catch {
    return { kind: "unreachable" };
  }
}

/**
 * Asks Cloudflare about one token. A user-owned token answers on /user; an
 * account-owned one is refused there and answers on /accounts/{id}, so a
 * refusal is retried there before it is believed.
 */
export async function verifyToken(token: string, accountId: string | undefined, fetcher: typeof fetch = fetch): Promise<VerifyAnswer> {
  const user = await ask("https://api.cloudflare.com/client/v4/user/tokens/verify", token, fetcher);
  if (user.kind === "answer" && user.success) return user;
  if (!accountId) return user;
  const account = await ask(`https://api.cloudflare.com/client/v4/accounts/${accountId}/tokens/verify`, token, fetcher);
  return account.kind === "answer" && account.success ? account : user;
}

export async function checkCredentialExpiry(
  read: (name: string) => string | undefined,
  now: Date = new Date(),
  fetcher: typeof fetch = fetch,
): Promise<CheckOutcome<CredentialFacts>> {
  const accountId = read("CLOUDFLARE_ACCOUNT_ID") || undefined;
  const held = APP_CLOUDFLARE_TOKENS.filter((n) => !!read(n));
  const facts = await Promise.all(held.map(async (n) => judgeOne(n, await verifyToken(read(n) as string, accountId, fetcher), now)));
  return judgeCredentials(facts);
}
