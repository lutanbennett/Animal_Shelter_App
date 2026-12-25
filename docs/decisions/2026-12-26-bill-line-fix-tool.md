# A fix mode for lines already placed (follow-up to #blimp t46 / #mtred t5)

**Which script.** `scripts/place-electricity-bills.mjs`, as a new `--fix` mode, with the logic in `scripts/lib/bill-line-fixes.mjs`
(pure, so `scripts/bill-line-fixes.test.mjs` tests it without a database). Chosen over `correct-bill-lines.mjs` because that script
is three hard-coded one-off jobs with names in its source; `place-electricity-bills` already reads a private JSON map, is shelter- and
database-guarded (`wrongDatabase`, `requireShelter`), dry-runs by default and prints counts only. `correct-bill-lines.mjs` is untouched.

**What `--fix` does.** Each map entry names ONE line (by `line` id, or bill `date` + bill `amount` + `account_ref`) and sets any of:
`covers_month` (first of a month only); `premises` (a property name; sets the property and clears the account, and refuses a line that
already has either); `reading` (`opening`, `closing`, `units` on the line's single `meter_readings` row). An entry matching zero or
more than one line, property or reading is refused, and one refusal stops the whole run. Without `--apply` nothing is written;
with it, all entries run in one transaction and nothing is applied if any entry is refused. Prints counts only.

**Proved on dev** (test project): a covers_month and reading change applied, read back, and restored; a premises-only placement
on an unplaced line applied and read back; a non-first-of-month entry refused. A utility line cannot be un-placed on dev (the
`bill.utility_needs_property` rule), so the premises case was proved on a non-utility unplaced line.

**What it does not do.** No production write was made. The production map is private (main checkout `.local/bills-water-load-FINANCIAL-DATA/fixes-2026-12-26.json`)
and still has FILL-IN placeholders: a worktree cannot read production, so the two account refs and the two full line ids must be
filled in from production before the dry run. `#blimp` t46 and `#mtred` t5 are NOT ticked by this change; this note is the record
of what the tool now does.
