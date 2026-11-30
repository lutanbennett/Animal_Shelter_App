/**
 * What is left of the Worker cron's subrequest budget, for a stage the Worker hands to this app in-process (#7dicq).
 *
 * worker/subrequests.mjs publishes its meter under this symbol for the length of one scheduled run; openNext runs the
 * Next handler in the same isolate, so a route called from the cron can see it. Outside a cron run (a manual sweep,
 * `next dev`, the Pi) there is no meter and the answer is Infinity: nothing here ever limits a person's own request.
 * The meter's count is a FLOOR (it says why), so a stage uses this to stop early, never to plan an exact spend.
 */
const KEY = Symbol.for("worker.subrequests");

export function subrequestsLeft(): number {
  const meter = (globalThis as Record<symbol, { left?: number } | undefined>)[KEY];
  return typeof meter?.left === "number" ? meter.left : Infinity;
}
