import { getAppEnv, type AppEnv } from "@/lib/app-env";

/**
 * Attach and detach a shelter's web address to THIS environment's Worker, live, through Cloudflare's API (#nodep).
 *
 * `PUT /accounts/{id}/workers/domains` with `{ hostname, service }` makes the custom domain, and Cloudflare issues the DNS
 * record and the certificate itself (docs/decisions/2026-11-26-host-attach-trial.md). The zone is INFERRED from the
 * hostname when it is a zone the account holds, so no zone id and no zone-read permission are needed: the token is
 * Account → Workers Scripts → Edit alone. Measured 2026-11-29 (docs/decisions/2026-11-29-shelter-address-no-deploy.md):
 *   - same host, same Worker again: 200, the SAME id (idempotent);
 *   - host already on another Worker: 409, code 100116 ("already in use by other custom domain");
 *   - a zone the account does not hold: 400, code 10082 ("Can't infer zone from route");
 *   - a mistyped host: 400, code 10022 ("Could not understand route pattern");
 *   - DELETE …/workers/domains/{id}: 204 with an EMPTY body; an unknown id is 404, code 100114.
 *
 * This alone would be an outage at the next deploy, which deletes every custom domain absent from its config (#1899).
 * The caller therefore also sets shelter_hosts.attach_to_worker, which scripts/deploy.mjs passes back as --domain.
 */

const API = "https://api.cloudflare.com/client/v4";

/** The Worker each database's deploy goes to: dev's flags are read by `deploy.mjs --env test` (scripts/deploy.mjs). */
const WORKER_FOR_ENV: Record<AppEnv, string> = {
  dev: "lanna-animal-care-test",
  uat: "lanna-animal-care-uat",
  production: "lanna-animal-care",
};

export type DomainFailure =
  | { kind: "noToken" }
  | { kind: "attachedElsewhere"; detail: string }
  | { kind: "zoneNotHeld"; detail: string }
  | { kind: "badHost"; detail: string }
  | { kind: "cloudflare"; detail: string };

export type DomainResult<T = unknown> = ({ ok: true } & T) | ({ ok: false } & DomainFailure);

type Envelope = { success?: boolean; errors?: { code?: number; message?: string }[]; result?: unknown };

function credentials(): { token: string; account: string } | null {
  const token = process.env.CLOUDFLARE_WORKERS_DOMAIN_TOKEN?.trim();
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  return token && account ? { token, account } : null;
}

export function workerService(): string {
  return WORKER_FOR_ENV[getAppEnv()];
}

function failureFrom(status: number, body: Envelope | null): DomainFailure {
  const first = body?.errors?.[0];
  const detail = first?.message ?? `HTTP ${status}`;
  switch (first?.code) {
    case 100116:
      return { kind: "attachedElsewhere", detail };
    case 10082:
      return { kind: "zoneNotHeld", detail };
    case 10022:
      return { kind: "badHost", detail };
    default:
      return { kind: "cloudflare", detail };
  }
}

async function call(path: string, init: RequestInit, token: string): Promise<{ status: number; body: Envelope | null } | { status: 0; body: null; error: string }> {
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const text = await res.text();
    let body: Envelope | null = null;
    try {
      body = text ? (JSON.parse(text) as Envelope) : null;
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } catch (err) {
    return { status: 0, body: null, error: err instanceof Error ? err.message : String(err) };
  }
}

type Domain = { id: string; hostname: string; service: string };

/** The custom domain currently on this hostname, on any Worker in the account, or null. */
export async function findDomain(hostname: string): Promise<DomainResult<{ domain: Domain | null }>> {
  const c = credentials();
  if (!c) return { ok: false, kind: "noToken" };
  const r = await call(`/accounts/${c.account}/workers/domains?hostname=${encodeURIComponent(hostname)}`, { method: "GET" }, c.token);
  if (r.status === 0) return { ok: false, kind: "cloudflare", detail: "error" in r ? r.error : "no answer" };
  if (r.status !== 200 || !r.body?.success) return { ok: false, ...failureFrom(r.status, r.body) };
  const list = (r.body.result as Domain[] | null) ?? [];
  return { ok: true, domain: list.find((d) => d.hostname === hostname) ?? null };
}

/** Attach the hostname to this environment's Worker. Answers with the domain id, and whether it was already there. */
export async function attachDomain(hostname: string): Promise<DomainResult<{ id: string; existed: boolean }>> {
  const c = credentials();
  if (!c) return { ok: false, kind: "noToken" };
  const before = await findDomain(hostname);
  if (!before.ok) return before;
  const service = workerService();
  if (before.domain && before.domain.service !== service) {
    return { ok: false, kind: "attachedElsewhere", detail: `on ${before.domain.service}` };
  }
  const r = await call(`/accounts/${c.account}/workers/domains`, { method: "PUT", body: JSON.stringify({ hostname, service }) }, c.token);
  if (r.status === 0) return { ok: false, kind: "cloudflare", detail: "error" in r ? r.error : "no answer" };
  if (r.status !== 200 || !r.body?.success) return { ok: false, ...failureFrom(r.status, r.body) };
  const id = (r.body.result as { id?: string } | null)?.id ?? "";
  return { ok: true, id, existed: before.domain !== null };
}

/** Detach by id. 204 (empty body) is success; 404 means it was already gone, which is also the outcome wanted. */
export async function detachDomainById(id: string): Promise<DomainResult> {
  const c = credentials();
  if (!c) return { ok: false, kind: "noToken" };
  const r = await call(`/accounts/${c.account}/workers/domains/${encodeURIComponent(id)}`, { method: "DELETE" }, c.token);
  if (r.status === 0) return { ok: false, kind: "cloudflare", detail: "error" in r ? r.error : "no answer" };
  if (r.status === 204 || r.status === 200 || r.status === 404) return { ok: true };
  return { ok: false, ...failureFrom(r.status, r.body) };
}

/** Detach whatever is on this hostname, but only if it is on THIS environment's Worker; another Worker's is left alone. */
export async function detachDomain(hostname: string): Promise<DomainResult<{ wasAttached: boolean }>> {
  const found = await findDomain(hostname);
  if (!found.ok) return found;
  if (!found.domain || found.domain.service !== workerService()) return { ok: true, wasAttached: false };
  const r = await detachDomainById(found.domain.id);
  return r.ok ? { ok: true, wasAttached: true } : r;
}
