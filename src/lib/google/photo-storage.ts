import { cache } from "react";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { checkDriveConnection } from "./drive";
import { hasNeverConnected } from "./shelter-drive-credentials";

/**
 * Is photo storage usable for the shelter being served (#upbtn)? For the upload controls only: it reports a precondition and
 * grants nothing, and every upload still goes through resolveDriveCredentials().
 *
 * False when the shelter never connected (two database reads, no Google call) or when Google says the connection is gone (a
 * revoked token, no root folder or a trashed one). A check that merely FAILED (Google down, slow, a database error) answers
 * true, so a passing fault does not grey out the app. Google is asked at most once a minute per shelter per server.
 */

const PROBE_TTL_MS = 60_000;
const PROBE_TIMEOUT_MS = 3_000;
const probes = new Map<string, { usable: boolean; until: number }>();

async function connectionStillThere(shelterId: string): Promise<boolean> {
  const known = probes.get(shelterId);
  if (known && Date.now() < known.until) return known.usable;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const usable = await Promise.race([
    checkDriveConnection().then((r) => r.ok || !r.notConnected),
    new Promise<boolean>((resolve) => (timer = setTimeout(() => resolve(true), PROBE_TIMEOUT_MS))),
  ]);
  clearTimeout(timer);
  probes.set(shelterId, { usable, until: Date.now() + PROBE_TTL_MS });
  return usable;
}

export const photoStorageUsable = cache(async (): Promise<boolean> => {
  const shelterId = await actingShelterId();
  if (!shelterId) return true;
  const never = await hasNeverConnected(shelterId);
  if (never === null) return true;
  return never ? false : connectionStillThere(shelterId);
});
