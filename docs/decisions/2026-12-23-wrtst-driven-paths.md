# #wrtst t4: three critical paths driven in a real browser (a local runner, not CI)

`node scripts/drive-critical-paths.mjs --port <dev port>` signs in as a throwaway Admin on dev and drives headless Chrome through
**sign in**, **save a resident** (all six intake steps) and **save a bill**. Each is proved by saving, reloading and reading the value back
(resident: its page and the list; bill: the invoice-number search on `/bills/list`). Rows are named `DRIVEN-<stamp>`. Exit 1 if any path fails.
Three paths and no more, as the task asked: a suite that grows becomes the slowest and flakiest thing in the build and gets switched off.

## Where it runs: a script, not CI and not `gates.mjs`

- **Not `gates.mjs`:** it needs a running dev server and a signed-in dev database login; the gates must stay runnable with neither.
- **Not CI, because CI cannot do it without new secrets.** CI's build uses placeholder Supabase values. A driven run needs a live database
  (the shared dev project) plus the service-role key that `dev-signin.mjs` uses to make a login, and a `next dev`/`start` server in the job.
  Only the `public-views` job holds `TEST_SUPABASE_*` secrets, and those jobs skip on pull requests from forks. Writing real rows from every
  PR run into the one shared dev database, concurrently across streams, is the second problem. Lutan's t5 answer (reuse the canary token)
  settled the token for the SQL harnesses, not for this. **What CI would need, for the planner to put to Lutan:** a dedicated CI-only
  database (or a throwaway one per run) with its own service-role secret, and a decision that a PR job may build and serve the app.

## Measured (2026-12-23, this PC, other streams building, CPU 68-100%)

Best clean run 56 s (sign in 11, resident 17, bill 15); loaded runs 90-130 s. First visit to a page in `next dev` compiles it and a recompile resets a half-filled form, so the script visits the pages once first. Three things learned the hard way, all in the script now: leaving the bill form while its save is in flight aborts the save (the read-back uses a second tab); the app warns on a repeat bill (same supplier, amount, date), so each run uses a unique amount; the unfiltered `/bills/list` crashes the browser tab under load, so the read-back uses `?q=<invoice>`. Even so, at 100% CPU a tab can still crash ("Page crashed"): run it on a quiet machine, and treat one red under load as a rerun, not a verdict.

## Proved it catches something

On a scratch change (not committed) the bill form's invoice-number input was made to ignore typing. The suite went red on `save a bill`
("bill not found by its invoice number after reload") with the other two green. Reverted.

## Found, not fixed

Nothing in app code. Note for the next reader: a utility bill type (Water) demands a property, so the driven bill uses "Other".
