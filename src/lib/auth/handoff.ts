import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * The one-time handoff from the shelter chooser to a shelter's own address (#sgnwf step 4). Specification, binding:
 * docs/decisions/2026-12-03-front-door-handoff-schema.md. Table and functions: migration 0475 (service_role only).
 *
 * This is a service-role call site (docs/hard-coded-security-registry.json, serviceRoleSites). It grants nothing: the
 * database refuses to mint for a login that holds no role at the shelter, and refuses to redeem on any other shelter's
 * host. Single use is decided by one UPDATE inside handoff_redeem(); nothing here reads then writes.
 */

/** 32 random bytes, base64url. Only its hash is ever stored. */
export function newHandoffToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256, 64 lowercase hex: the shape handoff_mint() and handoff_redeem() check. */
export function hashHandoffToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A token as the exchange accepts it: 43 base64url characters. Anything else is refused before the database is asked. */
export function looksLikeHandoffToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export type MintResult = { ok: true; token: string } | { ok: false; reason: string };

/**
 * Mints a token for `userId` at `shelterId`. `userId` must be the id of a session just verified with getUser() on the
 * product host, never a value from the request. A database refusal (shelter_closed, no_role, ...) is returned, not thrown.
 */
export async function mintHandoff(userId: string, shelterId: string): Promise<MintResult> {
  const token = newHandoffToken();
  const admin = createAdminClient();
  const { error } = await admin.rpc("handoff_mint", { p_user_id: userId, p_shelter_id: shelterId, p_token_hash: hashHandoffToken(token) });
  if (error) return { ok: false, reason: (error.message ?? "mint_failed").slice(0, 60) };
  // Housekeeping, best effort and never in the way of the visitor: rows expired over a day ago (handoff_purge, 0475).
  void admin.rpc("handoff_purge").then(() => undefined, () => undefined);
  return { ok: true, token };
}

export type Redeemed = { outcome: "ok"; userId: string; shelterId: string } | { outcome: string };

/** Redeems a token on the host the shelter's site saw (requestHost, never a value the visitor chose). */
export async function redeemHandoff(token: string, host: string): Promise<Redeemed> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("handoff_redeem", { p_token_hash: hashHandoffToken(token), p_host: host });
  if (error) return { outcome: "error" };
  const row = (Array.isArray(data) ? data[0] : data) as { outcome?: string; user_id?: string; shelter_id?: string } | null;
  if (row?.outcome === "ok" && row.user_id && row.shelter_id) return { outcome: "ok", userId: row.user_id, shelterId: row.shelter_id };
  return { outcome: row?.outcome ?? "error" };
}

/**
 * A server-side-verifiable one-time sign-in credential for exactly `userId`: the hashed token of an admin-generated magic
 * link, which the caller verifies with verifyOtp() on the cookie-bound client. No mail is sent (generateLink only
 * returns the link). Null on any failure.
 */
export async function sessionTokenHashFor(userId: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data: found, error } = await admin.auth.admin.getUserById(userId);
  const email = found?.user?.email;
  if (error || !email) return null;
  const { data, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) return null;
  return data?.properties?.hashed_token ?? null;
}
