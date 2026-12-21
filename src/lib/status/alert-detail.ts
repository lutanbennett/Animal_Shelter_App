/**
 * The technical "Detail" line of an alert mail for a red check (#trxpy t5): the check's own text, then how many
 * runs in a row it has been red, so the reader sees whether it is a blip or has been going on. `failRuns` is
 * status_alert_checks.fail_runs after this run. Pure, so it is unit-tested without the Worker bindings alerts.ts needs.
 * The caller passes `why` already redacted.
 */
export function redDetail(why: string | null, failRuns: number | null | undefined, intervalMinutes: number): string {
  const text = why ?? "No reason given.";
  if (!failRuns || failRuns < 1) return text;
  const mins = failRuns * intervalMinutes;
  return `${text} (red for ${failRuns} check${failRuns === 1 ? "" : "s"} in a row, about ${mins} minutes)`;
}
