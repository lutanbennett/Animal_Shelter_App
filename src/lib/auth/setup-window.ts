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
