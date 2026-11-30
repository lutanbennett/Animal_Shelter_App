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

/**
 * Who an alert ROW or an alert MAIL is for (#stspl for the routing, #sccs7 for the tile). The same shape as the
 * routing in alerts.ts, so the tile shows a viewer exactly the rows that would be mailed to them.
 */
export type AlertAudience = { kind: "platform" } | { kind: "shelter"; shelterId: string | null; shelterKey: string | null };

/** The id one audience's share of a run is recorded under in status_alert_runs.mailed.audiences. */
export const audienceId = (a: AlertAudience) => (a.kind === "platform" ? "platform" : `shelter:${a.shelterId ?? a.shelterKey ?? "unknown"}`);

/**
 * The open alert rows a viewer is shown (#sccs7). The product administrators see every row. A shelter sees the rows
 * that would be MAILED to a shelter: its own half of a `both` check, and the shelter-scoped checks. Platform rows,
 * including the platform half of a `both` check, are not shown to a shelter: it cannot act on them.
 *
 * WIDEN, NEVER NARROW, where a row cannot be placed (CLAUDE.md, no named-role fallback): a key no check declares, a
 * shelter-scoped row that carries no shelter (`drive`, written by whichever shelter's run last saw it), and any
 * shelter's half when the page does not know which shelter it is drawn for, are all SHOWN. A hidden alert is silent.
 */
export function openRowsFor(rows: string[], view: AlertAudience): string[] {
  if (view.kind === "platform") return rows;
  return rows.filter((rowKey) => {
    const p = parseShelterRowKey(rowKey);
    if (p) return !view.shelterKey || p.shelterKey === view.shelterKey;
    if (rowKey in CHECK_SCOPE) return CHECK_SCOPE[rowKey as HealthCheckKey].scope === "shelter";
    return true;
  });
}

type RunMail = { sent: string[]; skipped: { address: string; reason: string }[]; note: string | null };
export type RunShare = RunMail & { audience: string };

/**
 * One run's mail as a viewer should read it (#sccs7). A run mails several audiences, and its row records the whole
 * (every address, every note); since #sccs7 it also records each audience's share in `mailed.audiences`. The product
 * administrators read the whole run. A shelter reads only its own share, and a run that mailed it nothing is `null`
 * (not about them). A run recorded before the shares existed, or a page that does not know its shelter, cannot be
 * split, so it is read whole: widen, never narrow.
 */
export function runMailFor(run: RunMail & { mailed: unknown }, view: AlertAudience): RunMail | null {
  const whole = { sent: run.sent, skipped: run.skipped, note: run.note };
  if (view.kind === "platform" || !view.shelterId) return whole;
  const shares = (run.mailed as { audiences?: unknown } | null)?.audiences;
  if (!Array.isArray(shares)) return whole;
  const mine = (shares as RunShare[]).find((s) => s.audience === audienceId(view));
  return mine ? { sent: mine.sent ?? [], skipped: mine.skipped ?? [], note: mine.note ?? null } : null;
}
