// The set-up flag and the one rule for opening it when a role is granted. No imports, so a test can load it.

/*
 * Set-up is open from the moment it is granted until an authenticator is enrolled; no date decides it
 * (#grwin t4, docs/decisions/2026-12-14-grant-window-until-used.md). It stays a stored flag, not "no factor yet",
 * because that would let anybody holding a password enrol first.
 */

/** Where the open flag lives in app_metadata; see two-step.ts. */
export const SETUP_OPEN = "two_step_setup_open";
/** The dated form written before 2026-12-14. Never written now; a value still there was never used, so it counts as open. */
export const SETUP_OPEN_UNTIL = "two_step_setup_until";

/** app_metadata that opens set-up. */
export function openSetupMetadata() {
  return { [SETUP_OPEN]: true };
}

/** app_metadata that closes it, both forms (null removes the key). */
export function closeSetupMetadata() {
  return { [SETUP_OPEN]: null, [SETUP_OPEN_UNTIL]: null };
}

/** Whether a set-up has been granted and not yet used. Whether the login already has an app is the caller's question. */
export function hasOpenSetup(appMetadata: Record<string, unknown> | undefined) {
  const until = appMetadata?.[SETUP_OPEN_UNTIL];
  return appMetadata?.[SETUP_OPEN] === true || (typeof until === "string" && until !== "");
}

/**
 * The app_metadata that opens set-up for a login given `role`: an Admin's opens, no other does. Asks
 * `roles.is_admin`, never the role's key, which a shelter may name anything.
 */
export function newLoginSetupWindow(role: { isAdmin: boolean }) {
  return role.isAdmin ? openSetupMetadata() : {};
}

/**
 * The same rule for a login that already exists and has just been GIVEN a role (approve a request, change a role,
 * attach an existing login): an Admin role opens set-up, unless the person is already enrolled, because an open
 * set-up for someone who already has a trusted authenticator is a small hole for no gain. `enrolled` is whatever
 * Allow set-up refuses on (trustedTotpFactors in two-step.ts), so the two cannot disagree.
 */
export function grantSetupWindow(role: { isAdmin: boolean }, enrolled: boolean) {
  return enrolled ? {} : newLoginSetupWindow(role);
}

/**
 * The app_metadata to write after a grant, or null when the grant opens nothing. Merges into what the login already
 * has, so its other keys (the approved factor among them) are kept exactly as they are.
 */
export function appMetadataAfterGrant(
  existing: Record<string, unknown> | undefined,
  role: { isAdmin: boolean },
  enrolled: boolean,
): Record<string, unknown> | null {
  const window = grantSetupWindow(role, enrolled);
  return SETUP_OPEN in window ? { ...(existing ?? {}), ...window } : null;
}
