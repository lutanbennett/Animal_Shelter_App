// #9mln7: the calendar-cron check's poll rows, named and judged one by one. Pure, so a test can load it.
//
// One calendar_sync_state row per calendar the poll has ever visited (0232; shelter_id since 0396). The poll writes last_run_at on EVERY
// visit, success or failure (src/lib/clinics/calendar-poll.ts), so a row whose last_run_at stopped moving is no longer being polled.
// Before this, the check printed each row anonymously under a verdict that only asked whether the cron fires, so on 2026-12-01 a row
// whose Google sign-in died on 19 November sat under "healthy" beside a live one. `has_token` is the poll's events.list sync cursor,
// not the Google sign-in, which is why it read "held" on the dead row too.
//
// `connection` compares the row's calendar with the shelter's connection row (shelter_calendar_credentials, 0409):
//   this  - the row IS that shelter's connected calendar
//   other - the shelter is connected to a DIFFERENT calendar now, so this row is a leftover cursor
//   none  - the shelter has no connection row: the fallback shelter on its environment calendar (which the database cannot see), or a
//           shelter that never connected one.
// Printed: shelter key, an 8-character hash of the calendar id (the id itself can be someone's address), dates and status. No names.

const STALE_MS = 45 * 60 * 1000; // three missed 15-minute ticks, as cronVerdict

/** Each row with its kind: live | failing | stopped | retired. */
export function pollRows(state, now = Date.now()) {
  const isPolled = (x) => !!x.last_run_at && now - new Date(x.last_run_at).getTime() <= STALE_MS;
  const all = state ?? [];
  return all.map((x) => {
    const polled = isPolled(x);
    // Another row of the same shelter is being polled now: this one was superseded (a calendar change, the environment's included).
    const superseded = x.connection !== "this" && all.some((y) => y !== x && y.shelter === x.shelter && isPolled(y));
    let kind;
    if (polled) kind = x.last_error ? "failing" : "live";
    // Not polled any more. A leftover (the shelter moved to another calendar, or is closed) is expected; one still connected is not.
    else if (x.connection === "other" || x.shelter_archived || superseded) kind = "retired";
    else if (x.connection === "this" && x.token_status === "dead") kind = "retired"; // marked dead: the poll skips it on purpose and the Admins were mailed
    else kind = "stopped";
    return { ...x, kind, superseded };
  });
}

const WHAT = {
  live: "LIVE",
  failing: "FAILING every run",
  stopped: "STOPPED: not polled for over 45 minutes and nothing says why",
  retired: "NOT POLLED (left behind)",
};

function why(x) {
  if (x.kind !== "retired") return "";
  if (x.shelter_archived) return " - its shelter is closed";
  if (x.connection === "other") return " - its shelter is connected to a different calendar now";
  if (x.superseded) return " - another calendar of the same shelter is being polled now";
  return ` - its connection is marked dead${x.dead_alerted_at ? `, Admins mailed ${x.dead_alerted_at}` : ", Admins NOT yet mailed"}`;
}

const CONN = { this: "the shelter's connected calendar", other: "NOT the shelter's connected calendar", none: "no connection row (environment calendar, or never connected)" };

export function pollRowLine(x) {
  const [row] = x.kind ? [x] : pollRows([x]);
  return `poll [shelter ${row.shelter ?? "(none)"}, calendar #${row.calendar ?? "?"}, row made ${row.created_at ?? "?"}]: ${WHAT[row.kind]}${why(row)}; ${CONN[row.connection] ?? row.connection}${row.token_status ? ` (sign-in ${row.token_status})` : ""}; last run ${row.last_run_at}, last ok ${row.last_ok_at}, sync cursor ${row.has_token ? "held" : "none"}, error: ${row.last_error ?? "(none)"}`;
}

/** One line over every row: a dead row can no longer hide behind a live one. */
export function pollVerdict(state, now = Date.now()) {
  const rows = pollRows(state, now);
  if (!rows.length) return "no poll has ever run";
  const bad = rows.filter((x) => x.kind === "failing" || x.kind === "stopped");
  const left = rows.filter((x) => x.kind === "retired");
  const live = rows.filter((x) => x.kind === "live").length;
  if (bad.length) return `NOT HEALTHY: ${bad.map((x) => `shelter ${x.shelter ?? "(none)"} calendar #${x.calendar} is ${x.kind}`).join("; ")} (${live} live)`;
  return `${live} live${left.length ? `, ${left.length} left behind and not polled (${left.map((x) => `#${x.calendar}`).join(", ")}): expected after a reconnect or a closed shelter` : ""}`;
}
