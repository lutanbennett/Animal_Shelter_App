# 2026-12-22 — Residents: the page's first wait was four reads in a row (#rsslo t1)

## What was measured (dev, `next dev`, directional: sibling builds ran on the PC)

Temporary `performance.now()` laps (removed before commit) in the page and the root layout, five requests:

| stage (ms since the page function started) | before |
|---|---|
| `getT()` returned (locale, region, names, units) | 410-850 |
| guard (`getUser` + `my_permissions`) done | 760-1400 |
| zones + enclosures (`resolveListView`) | +260-300 |
| list page + counts | +350-550 |

The two list reads (50 rows, exact count) were ~180 ms each, so the database list is not the cost. The first ~500 ms
was `getT()` awaiting region, names and units one after another (each a separate round trip, each cached per request),
and the root layout did the same chain at the same time.

## What changed

- `getT()` and the root layout start those reads together (`Promise.all`); the reads were already independent and cached.
- `/residents` starts `getT()` and the permission guard together.

`page-server` median on dev: 3117 ms before, 1858 ms after (machine load: cpu 8-100%, builds running 0-2 in both runs,
so a **direction, not a valid reading**; not repeated on a quiet PC). HTML body unchanged at ~336 KB.

## Not done, for the planner

- Production reading (t1 stays open): `node scripts/measure-residents-list.mjs --env production --queries-only --rounds 5` on a quiet PC.
  Dev holds 313 `resident_list_view` rows (230 disposable `ZZ Measure` rows), so the row count reproduces production's 312;
  the page-server half needs a production build, not `next dev`.
- The remaining chain is guard (`getUser` then `my_permissions`) then zones/enclosures then list; the zones/enclosures reads
  could start with the list's first read but the list needs the survivors of `?zone=`/`?enclosure=`. Not touched.
- No migration needed; no action control touched.
