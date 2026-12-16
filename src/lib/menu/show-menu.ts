import "server-only";
import { cache } from "react";
import { loadPermissions } from "@/lib/permissions/load";

/**
 * Whether the signed-in login sees the left-hand menu (NavPane), or tiles only.
 * docs/decisions/2026-10-22-role-show-menu-app.md
 *
 * Admin always does (the Director's desk view at night). Anyone else does while ANY role they hold has
 * roles.show_menu = true (0247, default true), so a login holding two roles keeps the menu until both are off.
 * my_permissions() answers it with the cards, so it costs no request of its own (#mpmnu,
 * docs/decisions/2026-12-16-menu-flag-round-trip.md). A failed read keeps the menu: tiles-only is the state
 * that needs proof, the menu is the safe one.
 */
export const showMenuForLogin = cache(async (): Promise<boolean> => {
  const perms = await loadPermissions();
  if (!perms || perms.isAdmin) return true;
  return perms.showMenu !== false;
});
