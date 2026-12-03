# `public-views` timeout (#pvtmo): say what happened, and give the ceiling real headroom

**Measured 2026-12-03** from the `public-views` job of CI runs 47062226719 (4m, checkout 22s, probes 3m12s) and 47030662178 (3m20s, checkout 21s, probes 2m55s), via `gh run view <id> --json jobs`; a third (3m17s, checkout 19s, probes 2m50s) agrees.

**Where the time goes:** checkout with `fetch-depth: 0` ~20s (about 10%), setup-node ~1-3s, **probes 2m50s-3m12s (about 90%)**. The full-history clone is not the cost. The probes are a sequential list of HTTP calls to the test project, so the cost is their number times round trips.

**Changed:**
- `scripts/check-public-views.mjs` counts every assertion and prints `public-views: N assertions, all ok` (or `N assertions, M FAILED`) as its last line. A job cut off by the timeout never reaches it, so a cancellation is told from a failure by that line missing.
- `timeout-minutes: 5` -> `8` on `public-views` only. 8 minutes is headroom against ~3m30s typical, about 2.3x, so the list can roughly double before it tips again. Raised only alongside the closing line, as the item requires.

**Not done, and why:** the probes were not parallelised. That means reworking a 585-line prober, so it is a finding, not a part of this change; no assertion was dropped or merged. `audit`'s timeout/retry, `continue-on-error` and the fork-secrets behaviour are untouched.
