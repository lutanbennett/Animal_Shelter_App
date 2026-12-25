import type { WaitingAccessRequests } from "@/lib/auth/access-requests";
import { countJoinRequests } from "@/lib/auth/join-requests";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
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
  // CR-02 (#crmst t3): a login with no role anywhere belongs to no shelter, so it is not counted until it asks to join.
  const joins = await countJoinRequests(shelterId);
  if (joins.error) return { state: "fail", error: joins.error };
  const data: WaitingAccessRequests = {
    count: joins.count,
    oldestSince: joins.oldestSince,
    oldestDays: joins.oldestSince ? Math.floor((Date.now() - Date.parse(joins.oldestSince)) / 86_400_000) : 0,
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
