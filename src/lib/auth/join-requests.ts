import { todayIso } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Second-shelter join requests (#rqoth t3, docs/decisions/2026-12-18-second-shelter-request-shape.md). The table
 * shelter_access_requests (0567) has no grant for any client role, so every read and write is service role, from a
 * server action that has already asked its own check. Pending = declined_at is null.
 */
export type JoinRequest = { userId: string; email: string; name: string | null; provider: string; requestedAt: string };

/** Pending requests AT this shelter, with who asked. Never reads another shelter's rows. */
export async function listJoinRequests(shelterId: string | null): Promise<JoinRequest[]> {
  if (!shelterId) return [];
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("shelter_access_requests")
    .select("user_id, requested_at")
    .eq("shelter_id", shelterId)
    .is("declined_at", null)
    .order("requested_at", { ascending: false });
  if (error || !data) return [];
  const out: JoinRequest[] = [];
  for (const row of data) {
    const { data: got } = await admin.auth.admin.getUserById(row.user_id as string);
    const u = got?.user;
    if (!u) continue;
    out.push({
      userId: u.id,
      email: u.email ?? "(no email)",
      name:
        (typeof u.user_metadata?.full_name === "string" && u.user_metadata.full_name) ||
        (typeof u.user_metadata?.name === "string" && u.user_metadata.name) ||
        null,
      provider: typeof u.app_metadata?.provider === "string" ? u.app_metadata.provider : "email",
      requestedAt: row.requested_at as string,
    });
  }
  return out;
}

/** How many are waiting at this shelter and since when. Never who: that stays behind the step-up on Security. */
export async function countJoinRequests(shelterId: string | null): Promise<{ count: number; oldestSince: string | null; error?: string }> {
  if (!shelterId) return { count: 0, oldestSince: null };
  const { data, error } = await createAdminClient()
    .from("shelter_access_requests")
    .select("requested_at")
    .eq("shelter_id", shelterId)
    .is("declined_at", null);
  if (error) return { count: 0, oldestSince: null, error: await dbErrorText("auth.join-requests", error) };
  const oldestSince = (data ?? []).map((r) => r.requested_at as string).sort()[0] ?? null;
  return { count: (data ?? []).length, oldestSince };
}

/** The state of this login's own request here: none, pending, or declined. */
export async function ownJoinRequestState(userId: string, shelterId: string | null): Promise<"none" | "pending" | "declined"> {
  if (!shelterId) return "none";
  const { data } = await createAdminClient()
    .from("shelter_access_requests")
    .select("declined_at")
    .eq("user_id", userId)
    .eq("shelter_id", shelterId)
    .maybeSingle();
  if (!data) return "none";
  return data.declined_at ? "declined" : "pending";
}

/**
 * Log this login's request to join this shelter (#rqoth t3; written on arrival at /access-requested since 2026-12-29).
 * The ids come from the server's own session and shelter, never the browser. A declined row is left as it is.
 */
export async function recordJoinRequest(userId: string, shelterId: string | null): Promise<boolean> {
  if (!shelterId) return false;
  const { error } = await createAdminClient()
    .from("shelter_access_requests")
    .upsert({ user_id: userId, shelter_id: shelterId }, { onConflict: "user_id,shelter_id", ignoreDuplicates: true });
  if (error) console.error("join-requests.recordJoinRequest", error.message);
  return !error;
}

/** Ask again, after a refusal: this many a day for one email address (Lutan, 2026-12-29). */
export const ASK_AGAIN_PER_DAY = 3;

/**
 * The count lives on the login's app_metadata (one login per email address), which only the service role can write, so it
 * needs no column. The day is the shelter's day.
 */
async function askAgainToday(userId: string): Promise<{ day: string; count: number } | null> {
  const { data, error } = await createAdminClient().auth.admin.getUserById(userId);
  if (error || !data.user) return null;
  const day = todayIso();
  const held = data.user.app_metadata?.access_asks as { day?: unknown; count?: unknown } | undefined;
  return { day, count: held?.day === day && typeof held.count === "number" ? held.count : 0 };
}

export async function askAgainLeft(userId: string): Promise<number> {
  const today = await askAgainToday(userId);
  return today ? Math.max(0, ASK_AGAIN_PER_DAY - today.count) : 0;
}

/** Reopen this login's declined request here. "limit" when today's are used up; a request that is not declined is untouched. */
export async function reopenJoinRequest(userId: string, shelterId: string): Promise<"ok" | "limit" | "failed"> {
  const today = await askAgainToday(userId);
  if (!today) return "failed";
  if (today.count >= ASK_AGAIN_PER_DAY) return "limit";
  const admin = createAdminClient();
  // Counted first: a count that could not be written must not give a free ask.
  const counted = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { access_asks: { day: today.day, count: today.count + 1 } },
  });
  if (counted.error) return "failed";
  const { error } = await admin
    .from("shelter_access_requests")
    .update({ declined_at: null, declined_by: null, requested_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("shelter_id", shelterId)
    .not("declined_at", "is", null);
  if (error) console.error("join-requests.reopenJoinRequest", error.message);
  return error ? "failed" : "ok";
}
