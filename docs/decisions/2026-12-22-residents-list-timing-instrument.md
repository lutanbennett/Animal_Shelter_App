# 2026-12-22 — Residents list: a timing instrument, and what the first (loaded) dev readings say

`#rsslo` t1 (measure before changing anything). No page code is changed by this PR.

## What was built

`scripts/measure-residents-list.mjs`: times, interleaved, `GET /residents` with a signed-in session (server side),
a real headless-Chrome load of `/residents` (DOMContentLoaded, table on screen, load), and the two database reads
behind the page (`resident_list_view`, 50 rows with `count=exact`; and the head-only `count=exact`). Round 0 is a
discarded warm-up, the page-server baseline is taken first and last, and CPU % plus the number of builds/`gates.mjs`
runs on the PC is sampled beside every figure. It refuses to start while a build runs, and aborts if one starts
mid-run (`--allow-busy` overrides, and every row then carries its load). `--queries-only --env production` is
read-only (service role) and needs no sign-in.

## The scale, and a caveat

Dev held 83 residents; 230 disposable `ZZ Measure NNN` rows were inserted directly (the intake function needs a
signed-in author), taking `resident_list_view` to 313, production's 312. They have **no placement**, so they are
lighter than real rows (no enclosure/zone/status join work). Dev test data is disposable; they were left in place.

## Readings: NOT valid, and why

Sibling streams were building on this PC the whole time. Run A (`builds=2` was the dev server's own PostCSS
workers, a detector bug since fixed, so load was unknown beyond CPU 9-100%) and run B (a sibling build started
mid-run, CPU up to 100%) both fail the machine-load rule. A quiet-PC retry loop ran for about 30 minutes and never
found the machine idle. They are recorded as **directional only**, `next dev` (not a production build):

| figure | run A median | run B median | machine load |
|---|---|---|---|
| page, server (GET /residents) | 2028 ms | 3620 ms (min 1870, max 7824) | A: cpu 9-100%; B: cpu 16-100%, build mid-run |
| page, browser shown | 3182 ms | 3258 ms | same |
| query: 50 rows, count exact | 188 ms | 182 ms | same |
| query: count exact only | 172 ms | 175 ms | same |
| HTML body | 336 KB | 336 KB | |

Direction, to be confirmed on a quiet machine: the two queries together are about 0.35 s of a 2-3.6 s page, the
browser adds well under 1 s on top of the server response, and the page body is 336 KB for 50 rows. So the time
is in the server render (or the other awaits in `page.tsx`), not in the exact count and not in the browser. Under
`next dev` that includes dev compilation and unminified rendering, so a production build may differ.

## Not done, and what the production reading needs

Nothing is ticked. Planner's production command (read-only, queries only, quiet PC):

    node scripts/measure-residents-list.mjs --env production --queries-only --rounds 5

The page-server/browser half needs a signed-in session and a quiet PC, against a production build (`next start`),
not `next dev`; dev cannot answer it.
