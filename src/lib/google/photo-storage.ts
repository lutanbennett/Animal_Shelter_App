import { cache } from "react";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { checkDriveConnection } from "./drive";
import { disconnectedSince, hasNeverConnected } from "./shelter-drive-credentials";
import { platformHoldingConfigured } from "@/lib/holding/configured";
import { probeConnection } from "./photo-storage-probe";
import { HOLD_DAYS } from "@/lib/holding/hold-file";

/**
 * Is photo storage usable for the shelter being served (#upbtn)? For the upload controls only: it reports a precondition and
 * grants nothing, and every upload still goes through resolveDriveCredentials().
 *
 * False when the shelter never connected (two database reads, no Google call) or when Google says the connection is gone (a
 * revoked token, no root folder or a trashed one). A check that merely FAILED (Google down, slow, a database error) answers
 * true, flagged unknown when slow (remembered 5 s, not a minute; #nodoc t53), so a passing fault does not grey out the app. Google is asked at most once a minute per shelter per server.
 */

const probes = new Map<string, { usable: boolean; unknown: boolean; until: number }>();

async function connectionStillThere(shelterId: string): Promise<{ usable: boolean; unknown: boolean }> {
  const known = probes.get(shelterId);
  if (known && Date.now() < known.until) return known;
  const a = await probeConnection(() => checkDriveConnection().then((r) => r.ok || !r.notConnected));
  probes.set(shelterId, { usable: a.usable, unknown: a.unknown, until: Date.now() + a.ttlMs });
  return a;
}

/**
 * usable: uploads go to the shelter's Drive. holding: it is DISCONNECTED and a file bound for a triage inbox can still be taken and
 * held (#emhld t6): platform settings present and the 7 days not over. A full holding area is refused at upload, not here.
 */
export const photoStorage = cache(async (): Promise<{ usable: boolean; holding: boolean; unknown: boolean }> => {
  const fine = { usable: true, holding: false, unknown: false };
  const off = { usable: false, holding: false, unknown: false };
  const shelterId = await actingShelterId();
  if (!shelterId) return fine;
  const never = await hasNeverConnected(shelterId);
  if (never === null) return fine;
  if (never) return off;
  const probe = await connectionStillThere(shelterId);
  if (probe.usable) return probe.unknown ? { ...fine, unknown: true } : fine;
  if (!platformHoldingConfigured()) return off;
  const since = await disconnectedSince(shelterId);
  return { usable: false, unknown: false, holding: since !== undefined && (since === null || Date.now() < Date.parse(since) + HOLD_DAYS * 86_400_000) };
});
