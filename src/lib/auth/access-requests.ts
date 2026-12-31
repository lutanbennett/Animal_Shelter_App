import type { SupabaseClient, User } from "@supabase/supabase-js";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * What an access request is, in one place: a login with no `user_roles`
 * row. Someone signs in with Google or is sent a link, lands with no role
 * and so can't get in, and waits for an admin to give them one. Archived
 * people (0063) keep their row, so they are never counted as waiting.
 *
 * Settings → Security lists them (behind 2-step verification) and
 * Settings → System status counts them (at a normal sign-in), and both go
 * through here so the card and the list can never disagree.
 */

/** Logins per request to GoTrue; listAllUsers() asks for as many pages as there are. */
export const LIST_USERS_PER_PAGE = 200;

/**
 * Every login, however many. listUsers() returns one page and says
 * nothing when there are more, so a single call silently drops the rest:
 * once junk sign-ups outnumbered a page, real logins fell off Security and
 * out of the access-request count with no sign anything was missing. A
 * short page is the last one.
 */
export async function listAllUsers(
  admin: SupabaseClient,
): Promise<{ users: User[]; error?: string }> {
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: LIST_USERS_PER_PAGE });
    if (error) return { users, error: await dbErrorText("auth.access-requests", error) };
    users.push(...data.users);
    if (data.users.length < LIST_USERS_PER_PAGE) return { users };
  }
}

/**
 * The logins of ONE shelter: those holding a role there (CR-02, #crmst t3). A login holding no role anywhere belongs to NO
 * shelter: the service role sees every shelter, and treating it as everyone's let each shelter's Admin read and act on every
 * roleless login in the project. A roleless login that asks to join has a shelter_access_requests row (join-requests.ts), and
 * that is how a shelter sees it. Roles are read in pages so the 1,000-row cap cannot drop anyone. A null shelter lists nobody.
 *
 * Only those logins are fetched, one getUserById() each (CR-08, #crshd t7): never listUsers(), which returns every sign-in on
 * the platform. A role whose login no longer exists is skipped; any other failure is reported, not a shorter list.
 */
export async function listUsersOfShelter(
  admin: SupabaseClient,
  shelterId: string | null,
): Promise<{ users: User[]; error?: string }> {
  if (!shelterId) return { users: [] };
  const held = await listRoleUserIdsAt(admin, shelterId);
  if (held.error) return { users: [], error: held.error };
  const ids = [...held.ids];
  const users: User[] = [];
  for (let from = 0; from < ids.length; from += GET_USERS_AT_ONCE) {
    const batch = ids.slice(from, from + GET_USERS_AT_ONCE);
    for (const { data, error } of await Promise.all(batch.map((id) => admin.auth.admin.getUserById(id)))) {
      if (error && error.status !== 404) return { users: [], error: await dbErrorText("auth.access-requests", error) };
      if (data.user) users.push(data.user);
    }
  }
  return { users };
}

/** Logins asked for at once by listUsersOfShelter(). */
const GET_USERS_AT_ONCE = 20;

async function listRoleUserIdsAt(admin: SupabaseClient, shelterId: string): Promise<{ ids: Set<string>; error?: string }> {
  const ids = new Set<string>();
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("shelter_id", shelterId)
      .order("user_id")
      .range(from, from + size - 1);
    if (error) return { ids, error: await dbErrorText("auth.access-requests", error) };
    for (const r of data ?? []) ids.add(r.user_id as string);
    if ((data ?? []).length < size) return { ids };
  }
}

export function accessRequestsAmong<U extends Pick<User, "id">>(
  authUsers: U[],
  roleUserIds: { has(id: string): boolean },
): U[] {
  return authUsers.filter((u) => !roleUserIds.has(u.id));
}

/**
 * How many are waiting and since when — nothing that says who. This is
 * what System status shows at a normal sign-in, so the return type is the
 * guarantee: names and email addresses stay behind the step-up on
 * Settings → Security (src/lib/auth/two-step.ts, 0100).
 */
export type WaitingAccessRequests = {
  count: number;
  /** ISO time the longest-waiting login was created; null when none wait. */
  oldestSince: string | null;
  /** Whole days the oldest has waited, as of the count; 0 when none wait. */
  oldestDays: number;
};

