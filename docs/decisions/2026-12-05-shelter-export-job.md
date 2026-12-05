# A shelter's export runs itself: a Pi job drains a request the console writes (`#noscr`)

The `shelter-export.mjs` piece of `#noscr`. Migration `0487`. It builds on
`2026-12-04-export-press-needs-a-job-connect-scripts-stay.md` (why a Worker cannot do this: it holds neither the
Management API token nor the age recipient) and `2026-12-05-trial-sample-wipe-press.md` (the neighbouring record).

## What exists

- **`shelter_export_requests`** (new table): shelter, who asked, when, `readable` or not, `status`
  (`pending`, `claimed`, `done`, `failed`), the path, the row count, the error. A partial unique index allows **one open
  request per shelter**.
- **`product_admin_request_shelter_export(shelter, readable)`** and **`product_admin_shelter_export_requests(shelter)`**:
  product administrator, the first also at aal2. The press and the list the console shows.
- **`scripts/pi/shelter-export-job.mjs`** + `.service` + `.timer`, declared in `scripts/pi/scheduled-jobs.json`.
  It claims the oldest pending request (`PATCH … status=eq.pending`, so two runs cannot take one), runs
  `shelter-export.mjs` for that shelter, records the outcome. `--plan` and `--status` write nothing.
- **A section on the console's Close tab** for any shelter: Ask for an export, Ask with a readable copy, Check on exports.

## Table or columns on `trial_export_log`? A new table.

`trial_export_log` records a file that **exists**, written once by the script after the fact, and the wipe press consumes it
(`used_at`). A request describes a file that **does not exist yet**, has a life (claimed, failed), and may never produce a log
row. Folding them would give one row two meanings. They stay neighbours: the job runs the unchanged script, so the script still
writes its `trial_export_log` row and the sample-wipe press accepts a job-made export exactly as it accepts a hand-run one.

## The three questions

**(a) Where does the finished file go?** Taken as recommended: `/mnt/lanna-mirror/_exports/<shelter key>-<UTC time>/`, on the
Pi's encrypted USB partition (the unit `RequiresMountsFor` it), with the path recorded on the request row. **Not emailed, not in
Drive, not served by the app.** The job checks the folder afterwards and fails the request, deleting the stray, if anything but
`*.age` is there. How the shelter *gets* it is a person with the Pi (copy off the drive); a download route would put a whole
shelter's data behind a URL and was not asked for.

**(b) Who holds the age recipient?** **Not settled in the repo**, so the job encrypts to `BACKUP_AGE_RECIPIENT` in the Pi's
`.env.deploy.production`: the **backup key, which is the platform's, not the shelter's**. A shelter-held key is still owed (filed
on the backlog); until it exists, handing a shelter its data means the platform decrypts and re-wraps it, which is a person's job.

**(c) How often?** Every **10 minutes** (`*:0/10`, `Persistent=true`). A request waits at most about ten minutes plus the export's
own run, which is minutes. Nothing here is a nightly sweep, because a person sitting at the console expects an answer, and an
idle run is only a few reads. A claimed request older than three hours is marked failed ("interrupted"), because the table allows
one open request and a Pi that lost power would otherwise block that shelter for ever.

## The gate

The platform console is operated by product administrators, decided by `is_product_admin()` (a table of people, not a role name),
at aal2, the same gate as every press beside it (`0453`, `0485`). The platform console has no card for its presses today, so no
card was added and **no role is named anywhere**; a card-governed console is a wider question than this press and is not made here.
The control is drawn only when `canWrite` (a product admin at the second step), the same condition its neighbours use, and the
database function asks the same two questions.

## The job acts on a closed shelter, on purpose

Declared `exempt`: a shelter that has closed is exactly the one asking for its data (`#offbd`). It acts only on a request a product
administrator made, for the one shelter named in it.

## Proved, and not

Proved on dev with the script run locally: the migration applies; `--plan` and `--status` write nothing; a pending row is claimed,
the export run, and the failure recorded on the row with its message and no folder left behind; a second run finds nothing.
**Not proved: a successful export end to end.** Dev holds 335 `translations` rows with no `shelter_id`, and `shelter-export.mjs`
refuses every shelter for it (named in 2026-12-05-trial-sample-wipe-press.md). That is the export's own guard, not this job.
**Not proved: anything on the Pi** (unit install, the mount, the production env file): those are Lutan's, below.

## Installing it (Lutan, on the Pi)

Same shape as the drive mirror (`docs/pi-hosting.md`, "Shelter export job"). Apply `0487` to production first.
