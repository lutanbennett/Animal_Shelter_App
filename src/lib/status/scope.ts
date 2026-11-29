/**
 * Who each System status health check is FOR (#stspl; docs/decisions/2026-11-29-status-platform-shelter-split.md).
 *
 * The test, for every check: CAN THE PERSON READING THIS ACT ON IT, AND IS IT ABOUT THEIR SHELTER'S DATA? Both yes is
 * a shelter tile. Otherwise it is the platform's: it affects every shelter at once, only the product administrator can
 * fix it, and twelve shelter admins being mailed about it can each do nothing but worry and ask.
 *
 * `both` is a check with a platform half and a shelter half. Today that is the Drive mirror: whether the mirror ran at
 * all is the platform's; whether YOUR shelter's Drive was copied last night is the shelter's. The shelter half is
 * reported per shelter (pi-jobs.ts, `facts.shelters`), from the mirror's own status.json (#mrmlt).
 *
 * This is a statement about where a check is SHOWN and who is MAILED. It grants and denies nothing: the two pages keep
 * their own gates (/admin/status Admin, /platform the product-administrator list), unchanged. No role is named.
 * The checks run once (runHealthChecks, cached a minute); only how the one report is presented and routed differs.
 */
import type { HealthCheckKey } from "./health";

export type CheckScope = "platform" | "shelter" | "both";

export const CHECK_SCOPE: Record<HealthCheckKey, { scope: CheckScope; why: string }> = {
  database: { scope: "platform", why: "One database serves every shelter; a shelter admin can do nothing about it." },
  drive: {
    scope: "shelter",
    why: "The shelter's own Google Drive connection: their data, and they fix it themselves by reconnecting in Settings.",
  },
  migrations: { scope: "platform", why: "Whether the database schema matches the deployed code: a deploy fault, the operator's." },
  release: { scope: "platform", why: "Which version is deployed and what is waiting to ship: the operator's schedule, the same for every shelter." },
  releaseMail: { scope: "platform", why: "The release-mail relay is one Worker binding for the whole platform." },
  backup: {
    scope: "platform",
    why: "Arguable, since the backup holds the shelter's data; but it is one nightly dump of the shared database, and nothing a shelter admin can do restarts it.",
  },
  origin: { scope: "platform", why: "The Pi that serves every shelter: a power, network or tunnel fault on hardware no shelter can reach." },
  cronJobs: { scope: "platform", why: "The scheduled database jobs run once for the whole platform." },
  ups: { scope: "platform", why: "The battery behind the Pi: hardware in the operator's care." },
  driveMirror: {
    scope: "both",
    why: "The mirror running at all is the platform's (the Pi, its encrypted disk); whether this shelter's Drive was copied last night is the shelter's, reported per shelter.",
  },
  spareClone: { scope: "platform", why: "The Pi's spare boot disk: hardware in the operator's care." },
  credentials: { scope: "platform", why: "The Cloudflare tokens the deployment holds; the operator makes and replaces them." },
};

/** Drawn on a shelter's /admin/status. A `both` check appears there as its shelter half only. */
export const forShelter = (key: HealthCheckKey) => CHECK_SCOPE[key].scope !== "platform";
/** Drawn on /platform. A `both` check appears there whole. */
export const forPlatform = (key: HealthCheckKey) => CHECK_SCOPE[key].scope !== "shelter";

/** The alert row for one shelter's half of a `both` check: `driveMirror:<shelters.key>`. */
export const SHELTER_ROW_SEP = ":";
export const shelterRowKey = (key: HealthCheckKey, shelterKey: string) => `${key}${SHELTER_ROW_SEP}${shelterKey}`;
export function parseShelterRowKey(rowKey: string): { key: HealthCheckKey; shelterKey: string } | null {
  const i = rowKey.indexOf(SHELTER_ROW_SEP);
  if (i < 0) return null;
  const key = rowKey.slice(0, i) as HealthCheckKey;
  return key in CHECK_SCOPE ? { key, shelterKey: rowKey.slice(i + 1) } : null;
}
