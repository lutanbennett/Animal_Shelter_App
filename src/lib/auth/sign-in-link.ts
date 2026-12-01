import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";

/*
 * Who may be MAILED an emailed sign-in link (#39ov2). Lutan, 2026-12-01: only an address already on a staff record in that
 * shelter, so the link is a second key for someone who already has one and never a new way in.
 *
 * "On a staff record in that shelter" = a login holding an unarchived user_roles row in the SERVING shelter
 * (actingShelterId(), never a shelter from the caller) whose own email is that address. Not a role name (any role counts, and
 * what it may do stays its cards'), not a sign-in method. The login page is signed out, so this is a service-role read,
 * recorded in docs/hard-coded-security-registry.json serviceRoleSites. It returns one boolean and the caller must not show it:
 * the page answers the same either way (src/app/login/actions.ts, requestSignInLink).
 *
 * This decides only whether mail is SENT. It grants nothing: the link's session still meets every check a Google sign-in
 * meets (src/app/auth/callback/route.ts refuses a login with no role here), and cards alone decide what it can do.
 */
export async function mayReceiveSignInLink(email: string): Promise<boolean> {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return false;
  let shelterId: string | null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return false;
  }
  if (!shelterId) return false;
  const admin = createAdminClient({ shelterId });
  const { data: rows, error } = await admin
    .from("user_roles")
    .select("user_id")
    .eq("shelter_id", shelterId)
    .is("archived_at", null);
  if (error || !rows?.length) return false;
  // One shelter's staff is a handful of logins: ask GoTrue for each by id rather than paging every login on the project.
  const users = await Promise.all(rows.map((r) => admin.auth.admin.getUserById(r.user_id as string)));
  return users.some((u) => u.data.user?.email?.toLowerCase() === wanted);
}
