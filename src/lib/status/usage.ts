import { getAppEnv } from "@/lib/app-env";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { countShelterSignIns } from "./signin-count";
import { type Runtime, renderedBy } from "./runtime";
import { type CheckOutcome, type CheckResult, cached, runCheck } from "./run";

/**
 * Settings → System status, the usage half: plain counts over a period.
 * Each figure is its own check (runCheck: timeout, never throws), so one
 * slow count greys out one line instead of the page.
 */

export const USAGE_PERIODS = [7, 30, 90] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];

export function parsePeriod(value: string | string[] | undefined): UsagePeriod {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (USAGE_PERIODS as readonly number[]).includes(n) ? (n as UsagePeriod) : 30;
}

const sinceIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

/** Rows in a table whose timestamp column falls in the period; head-only, no rows travel. */
async function countSince(shelterId: string, table: string, column: string, since: string, status?: string): Promise<number> {
  let q = createAdminClient()
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("shelter_id", shelterId)
    .gte(column, since);
  if (status) q = q.eq("status", status);
  const { count, error } = await q;
  if (error) throw new Error(`${table}: ${error.message}`);
  return count ?? 0;
}

export type SignInFacts = { signedIn: number; accounts: number };

/**
 * People whose most recent sign-in falls in the period, out of every
 * account. Supabase keeps only the last sign-in per account where the app
 * can read it (auth.users.last_sign_in_at); its audit log of every sign-in
 * isn't exposed to the API, so this is active people, not a count of
 * sign-ins.
 */
export async function countSignIns(shelterId: string, days: number): Promise<CheckOutcome<SignInFacts>> {
  const since = Date.now() - days * 86_400_000;
  const admin = createAdminClient();
  // Only people holding a role in this shelter: the platform's other accounts are not this shelter's to see.
  const { data: roles, error: rolesError } = await admin.from("user_roles").select("user_id").eq("shelter_id", shelterId);
  if (rolesError) throw new Error(`user_roles: ${rolesError.message}`);
  const mine = new Set((roles ?? []).map((r) => r.user_id as string));
  let signedIn = 0;
  let accounts = 0;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    const c = countShelterSignIns(data.users, mine, since);
    signedIn += c.signedIn;
    accounts += c.accounts;
    if (data.users.length < 1000) break;
  }
  return { state: "ok", facts: { signedIn, accounts } };
}

export type RecordFacts = { residents: number; clinicVisits: number; weights: number; maintenanceJobs: number };

export async function countRecords(shelterId: string, days: number): Promise<CheckOutcome<RecordFacts>> {
  const since = sinceIso(days);
  const [residents, clinicVisits, weights, maintenanceJobs] = await Promise.all([
    countSince(shelterId, "residents", "created_at", since),
    countSince(shelterId, "clinic_visits", "created_at", since),
    countSince(shelterId, "weight", "created_at", since),
    countSince(shelterId, "maintenance", "created_at", since),
  ]);
  return { state: "ok", facts: { residents, clinicVisits, weights, maintenanceJobs } };
}

export type UploadFacts = { total: number };

/**
 * Every file the app put in Drive: resident photos and documents
 * (attachments, which also holds blood-test and procedure files),
 * maintenance and project photos, and the website's gallery.
 */
export async function countUploads(shelterId: string, days: number): Promise<CheckOutcome<UploadFacts>> {
  const since = sinceIso(days);
  const counts = await Promise.all([
    countSince(shelterId, "attachments", "uploaded_at", since),
    countSince(shelterId, "maintenance_photos", "uploaded_at", since),
    countSince(shelterId, "project_photos", "uploaded_at", since),
    countSince(shelterId, "site_content_photos", "created_at", since),
  ]);
  return { state: "ok", facts: { total: counts.reduce((a, b) => a + b, 0) } };
}

/** `unmatched` and `refused` are the could-not-help rows; Settings → Assistant log lists them. */
export type AssistantFacts = { requests: number; unmatched: number; refused: number };

export async function countAssistantRequests(shelterId: string, days: number): Promise<CheckOutcome<AssistantFacts>> {
  const since = sinceIso(days);
  const [requests, unmatched, refused] = await Promise.all([
    countSince(shelterId, "assistant_actions", "created_at", since),
    countSince(shelterId, "assistant_actions", "created_at", since, "unmatched"),
    countSince(shelterId, "assistant_actions", "created_at", since, "refused"),
  ]);
  return { state: "ok", facts: { requests, unmatched, refused } };
}

/** Where the app answering this request runs, which decides where the two values belong. */
export type VisitorRuntime = Runtime;

export type VisitorFacts =
  | { kind: "counts"; pageViews: number; dailyVisitorsSummed: number }
  | { kind: "missing"; missing: string[]; runtime: VisitorRuntime; file: string };

const VISITOR_KEYS = ["CLOUDFLARE_ANALYTICS_TOKEN", "CLOUDFLARE_ZONE_ID"] as const;

/**
 * Public-site visitors from Cloudflare's own aggregate zone analytics
 * (GraphQL Analytics API, httpRequests1dGroups): totals per day, summed.
 * No cookie, no script, nothing per visitor — /privacy promises "no
 * analytics tracking", and these are counts Cloudflare already keeps from
 * the connection logs that page mentions (docs/decisions.md, 2026-09-26).
 *
 * Needs a Cloudflare API token with Zone → Analytics → Read in
 * CLOUDFLARE_ANALYTICS_TOKEN and the zone's id in CLOUDFLARE_ZONE_ID.
 * Counts are for the whole zone, so they include the test site and
 * staff.
 *
 * The values have to be where the page is served from, and on production
 * that is the Pi, not the Worker: 0.25.0 told admins this tile worked
 * while the pair existed only as Worker secrets. So a missing value names
 * itself and the machine it is missing from, and on production it is red,
 * not grey — "not configured" and "configured on the wrong machine" must
 * not look the same (docs/decisions/2026-10-10-visitor-count-live.md).
 *
 * `dimensions { date }` is what makes it one group per day. Without it
 * Cloudflare folds the whole range into one group whose uniques are not
 * the per-day sum the tile describes. Measured 2026-10-10: the free plan
 * answers any range up to 52 weeks and a day, so 7, 30 and 90 are all
 * well inside it, and `limit: 100` covers 90 daily groups.
 */
export async function countVisitors(days: number): Promise<CheckOutcome<VisitorFacts>> {
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  if (!token || !zone) {
    const missing = VISITOR_KEYS.filter((k) => !process.env[k]);
    const runtime = renderedBy();
    const appEnv = getAppEnv();
    // The file both deploy scripts read for this database (scripts/lib/env.mjs).
    const file = appEnv === "dev" ? ".env.local" : `.env.deploy.${appEnv}`;
    const where = { worker: "as Worker secrets", pi: "on the Pi", local: "in .env.local" }[runtime];
    // One of the pair set is a mistake anywhere; neither set is only a
    // fault where the count was promised.
    const loud = missing.length === 1 || appEnv === "production";
    return {
      state: loud ? "fail" : "off",
      error: loud ? `${missing.join(" and ")} ${missing.length === 1 ? "is" : "are"} not set ${where}.` : undefined,
      facts: { kind: "missing", missing, runtime, file },
    };
  }

  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `query($zone: String!, $from: Date!, $to: Date!) {
        viewer { zones(filter: { zoneTag: $zone }) {
          httpRequests1dGroups(limit: 100, filter: { date_geq: $from, date_leq: $to }) {
            dimensions { date }
            sum { pageViews }
            uniq { uniques }
          }
        } }
      }`,
      variables: { zone, from: day(days - 1), to: day(0) },
    }),
    signal: AbortSignal.timeout(6_000),
  });
  type Group = { sum: { pageViews: number }; uniq: { uniques: number } };
  const body = (await res.json().catch(() => null)) as {
    data?: { viewer?: { zones?: { httpRequests1dGroups?: Group[] }[] } };
    errors?: { message: string }[] | null;
  } | null;
  if (!res.ok || body?.errors?.length || !body?.data) {
    throw new Error(`Cloudflare analytics: ${body?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`}`);
  }
  const groups = body.data.viewer?.zones?.[0]?.httpRequests1dGroups ?? [];
  return {
    state: "ok",
    facts: {
      kind: "counts",
      pageViews: groups.reduce((a, g) => a + g.sum.pageViews, 0),
      dailyVisitorsSummed: groups.reduce((a, g) => a + g.uniq.uniques, 0),
    },
  };
}

export type UsageReport = {
  days: UsagePeriod;
  signIns: CheckResult<SignInFacts>;
  records: CheckResult<RecordFacts>;
  uploads: CheckResult<UploadFacts>;
  assistant: CheckResult<AssistantFacts>;
  visitors: CheckResult<VisitorFacts>;
};

export async function getUsageReport(days: UsagePeriod): Promise<UsageReport> {
  // The shelter is in the cache key: one shelter's figures are never served to another. No shelter means no counts.
  const shelterId = await actingShelterId();
  if (!shelterId) throw new Error("no shelter for this request");
  return cached(`usage:${shelterId}:${days}`, async () => {
    const [signIns, records, uploads, assistant, visitors] = await Promise.all([
      runCheck(() => countSignIns(shelterId, days)),
      runCheck(() => countRecords(shelterId, days)),
      runCheck(() => countUploads(shelterId, days)),
      runCheck(() => countAssistantRequests(shelterId, days)),
      runCheck(() => countVisitors(days)),
    ]);
    return { days, signIns, records, uploads, assistant, visitors };
  });
}
