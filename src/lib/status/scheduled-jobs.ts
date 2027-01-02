// The scheduled jobs the System status page and scripts/check-production.mjs watch. Pure data, no server imports, so a
// .mjs script can import it directly (Node strips the types) and the lists exist once.

/**
 * Every pg_cron job this system relies on. Add the next one here and it is watched by construction.
 * A name listed here must exist on EVERY database this page reads (dev, UAT, production): a job the database
 * does not have shows the Scheduled jobs tile red, so list a job only once its migration is live everywhere.
 * purge-write-requests (0292) was left off while its failure was silent; 0292 is applied on dev and production.
 */
export const EXPECTED_CRON_JOBS = ["purge-assistant-actions", "purge-donation-tax-ids", "purge-write-requests"] as const;

/**
 * Scheduled writers that run in the Worker rather than pg_cron, watched through scheduled_writer_runs (0408). pg_cron
 * cannot see them, so each reports its own outcome (worker/writer-runs.mjs). Add the next one here and it is watched.
 */
export const EXPECTED_WORKER_WRITERS = ["label-drafts", "calendar-sweep", "merch-supplier-emails", "report-photo-retention", "staged-orphan-sweep", "trial-expiry", "drive-links", "holding-drain", "storage-recount", "monthly-full-check"] as const;
/** Run once a month on the Pi (#stkjb t7): a month and a few nights' grace before it is stale or overdue. */
export const MONTHLY_WORKER_WRITERS: readonly string[] = ["monthly-full-check"];
export const MONTHLY_STALE_HOURS = 35 * 24;

/** A Worker writer runs every 15 minutes: no report for this long means the trigger or the report stopped. */
export const WORKER_WRITER_STALE_HOURS = 3;
/** The two once-a-day stages report one run a day, so they go stale on the same 48 hours as a nightly pg_cron job. */
export const DAILY_WORKER_WRITERS: readonly string[] = ["merch-supplier-emails", "report-photo-retention", "staged-orphan-sweep", "drive-links", "storage-recount"];
/** One failed run is a blip (a slow answer, a deploy); this many in a row is a fault. */
export const WORKER_WRITER_RED_AFTER = 2;
/** A job that has not really run for this long is being skipped, however often it is meant to run (#stkjb t3). */
export const WORKER_WRITER_OVERDUE_HOURS = 48;

/**
 * What is wrong with a Worker writer, from its newest recorded run (undefined: it has none). A tick where the job stands
 * aside records nothing (worker/writer-runs.mjs), so a job skipped every time shows only as an old row or no row at all.
 * No row has no age to measure, so it is "overdue" at once.
 */
export function writerProblem(
  name: string,
  row: { last_outcome: string; last_ran_at: string; fail_runs: number } | undefined,
  now: number,
): "overdue" | "failed" | "stale" | null {
  if (!row) return "overdue";
  if (row.last_outcome === "failed" && row.fail_runs >= WORKER_WRITER_RED_AFTER) return "failed";
  const hours = (now - Date.parse(row.last_ran_at)) / 3_600_000;
  if (MONTHLY_WORKER_WRITERS.includes(name)) return hours > MONTHLY_STALE_HOURS ? "overdue" : null;
  if (hours > WORKER_WRITER_OVERDUE_HOURS) return "overdue";
  return hours > (DAILY_WORKER_WRITERS.includes(name) ? CRON_STALE_HOURS : WORKER_WRITER_STALE_HOURS) ? "stale" : null;
}

/** One missed night is not an incident; two is. */
export const CRON_STALE_HOURS = 48;
