// The set-up window's constants and the one rule for opening it at login creation. No imports, so a test can load it.

/** Where the window lives in app_metadata; see two-step.ts. */
export const SETUP_OPEN_UNTIL = "two_step_setup_until";
/** How long an opened set-up stays open. */
export const SETUP_WINDOW_MS = 3 * 86_400_000;
export function setupWindowEnd(now = Date.now()) {
  return new Date(now + SETUP_WINDOW_MS).toISOString();
}

/**
 * The app_metadata that opens set-up for a login given `role`: an Admin's opens, no other does. Asks
 * `roles.is_admin`, never the role's key, which a shelter may name anything.
 */
export function newLoginSetupWindow(role: { isAdmin: boolean }, now = Date.now()) {
  return role.isAdmin ? { [SETUP_OPEN_UNTIL]: setupWindowEnd(now) } : {};
}

/**
 * The same rule for a login that already exists and has just been GIVEN a role (approve a request, change a role,
 * attach an existing login): an Admin role opens set-up, unless the person is already enrolled, because a fresh
 * window for someone who already has a trusted authenticator is a small hole for no gain. `enrolled` is whatever
 * Allow set-up refuses on (trustedTotpFactors in two-step.ts), so the two cannot disagree.
 */
export function grantSetupWindow(role: { isAdmin: boolean }, enrolled: boolean, now = Date.now()) {
  return enrolled ? {} : newLoginSetupWindow(role, now);
}

/**
 * The app_metadata to write after a grant, or null when the grant opens nothing. Merges into what the login already
 * has, so its other keys (the approved factor among them) are kept exactly as they are.
 */
export function appMetadataAfterGrant(
  existing: Record<string, unknown> | undefined,
  role: { isAdmin: boolean },
  enrolled: boolean,
  now = Date.now(),
): Record<string, unknown> | null {
  const window = grantSetupWindow(role, enrolled, now);
  return SETUP_OPEN_UNTIL in window ? { ...(existing ?? {}), ...window } : null;
}
