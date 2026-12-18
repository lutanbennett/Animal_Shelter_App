import { createAdminClient } from "@/lib/supabase/admin";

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
