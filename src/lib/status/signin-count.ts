/** Sign-in counting for the Usage panel, kept pure so it can be tested. Only accounts holding a role in THIS shelter count (CR-39). */
export function countShelterSignIns(
  users: { id: string; last_sign_in_at?: string | null }[],
  shelterUserIds: ReadonlySet<string>,
  sinceMs: number,
): { signedIn: number; accounts: number } {
  let signedIn = 0;
  let accounts = 0;
  for (const u of users) {
    if (!shelterUserIds.has(u.id)) continue;
    accounts++;
    if (u.last_sign_in_at && Date.parse(u.last_sign_in_at) >= sinceMs) signedIn++;
  }
  return { signedIn, accounts };
}
