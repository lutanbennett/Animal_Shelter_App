# 2026-12-16: the visit documents loader (`#vdocl` t1)

**What it is.** `scripts/load-visit-docs.mjs` (+ `.claude/skills/load-visit-docs`) loads a folder of vet visit documents: the
reader (skill) judges each file, the script checks and writes. `scan` (sha256), `lookup` (resident, visits that day, clinics), `load --plan` (dry run unless `--apply`).

**THE SHARED PATH `#mdocs` t3 MUST REUSE: `scripts/lib/visit-report-file.mjs`** (`decideVisit`, `alreadyAttachedSql`,
`visitsOnDaySql`, `reportWriteSql`). Find the day's visit or create it, attach as `purpose = 'report'` (0220). Not a private write path.
- **Idempotent:** the attachment caption carries `[sha256:<16>]`; a file already attached to any visit of that resident is skipped.
  A blood test or bill arriving later finds the visit by the same day lookup (`#obvst` t2).
- **Asks, never guesses:** two visits that day, none and no clinic given, a deceased resident, a bad date all come back as a
  question. A visit is only created when the plan names the clinic and time.
- **Typed vs extracted:** a visit this makes says so in its notes; `read.text` (every word as read) is required and the original
  file is kept (Drive). Judged type is shown per file: `invoice` is listed for the Bills inbox (`load-bills-inbox.mjs`), `blood-test` for `/upload-blood-work`; neither is filed here.
- **Limit found:** the `read` text is required in the plan but this PR does not store it (no table; the blood work one has `lab_report_reads`). For the planner to file.
- Production Drive: the file is uploaded to the resident's `Photos/Medical/<yymm>` folder like the app's own report route; a resident with no recorded Drive folder stops with a question (the app's upload records it). Dev: `dev-local:<sha>`, no Drive.

**Production run (`#vdocl` t2, the planner with Lutan answering).** Put the files in a folder; the skill writes `plan.json`; then bare:
`node scripts/load-visit-docs.mjs load --plan <plan.json> --as <email> --env production` (dry run), then the same with `--apply`. Needs an exact-match allow rule per path.
