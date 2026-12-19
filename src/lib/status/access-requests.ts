import { countWaitingAccessRequests, type WaitingAccessRequests } from "@/lib/auth/access-requests";
import { countJoinRequests } from "@/lib/auth/join-requests";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createAdminClient } from "@/lib/supabase/admin";
import { type CheckOutcome, type CheckResult, cached, forgetCachedPrefix, runCheck } from "./run";

/**
 * Settings → System status, the Access requests card: how many logins are
 * waiting for a role and since when, readable at a normal sign-in because
 * it says nothing about who (src/lib/auth/access-requests.ts). The same
 * result puts a "Review access requests" row on every admin's My tasks.
 *
 * Two kinds are counted together: logins holding no role anywhere, and
 * logins from another shelter that asked to join THIS one
 * (shelter_access_requests, 0567; #jnreq). Both are answered on Security.
 *
 * Amber while anyone waits — it needs an admin, nothing is broken — and
 * green when nobody does. Not part of the health report, so the alert
 * schedule never sees it: an access request is not an outage, and there
 * is no mail for one (decided 2026-09-28, docs/decisions.md).
 */
export async function checkAccessRequests(shelterId: string | null): Promise<CheckOutcome<WaitingAccessRequests>> {
  const [roleless, joins] = await Promise.all([
    countWaitingAccessRequests(createAdminClient()),
    countJoinRequests(shelterId),
  ]);
  if (roleless.error || !roleless.data) return { state: "fail", error: roleless.error ?? "No answer." };
  if (joins.error) return { state: "fail", error: joins.error };
  const oldestSince =
    [roleless.data.oldestSince, joins.oldestSince].filter((x): x is string => !!x).sort()[0] ?? null;
  const data: WaitingAccessRequests = {
    count: roleless.data.count + joins.count,
    oldestSince,
    oldestDays: oldestSince ? Math.floor((Date.now() - Date.parse(oldestSince)) / 86_400_000) : 0,
  };
  return { state: data.count > 0 ? "warn" : "ok", facts: data };
}

/** Keyed by shelter: the join-request part is one shelter's, and a single key would show it to another. */
const CACHE_PREFIX = "access-requests:";

/** Short timeout like the other checks; cached for the minute, so the nav can ask on every page. */
export async function getWaitingAccessRequests(): Promise<CheckResult<WaitingAccessRequests>> {
  const shelterId = await actingShelterId();
  return cached(CACHE_PREFIX + (shelterId ?? "none"), () => runCheck(() => checkAccessRequests(shelterId), 5_000));
}

/** After a Security change: the next read counts again (every shelter's key; they are cheap). */
export function forgetWaitingAccessRequests(): void {
  forgetCachedPrefix(CACHE_PREFIX);
}
