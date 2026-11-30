# The alert tile and the alert recipients follow the audience (#sccs7)

2026-11-30. Finishes #stspl (`2026-11-29-status-platform-shelter-split.md`), which split the health tiles and the alert
mail by audience and left two things behind: the **Status alert mail** tile, and one recipient list that picked Admin
by the role's **name**.

## Which rule this was, and why it needed no card

**The no-named-role-fallback rule** (`CLAUDE.md`, 2026-10-26), not the hard-coded-security rule. `adminEmails()` read
`roles.key = 'admin'`: a shelter may call its Admin role anything, and since `0387` `roles.key` is unique per shelter,
so the name is not even a reliable way to find it. A recipient list grants and denies nothing, so **no card was
added** and nothing in `src/lib/permissions/` was touched. Admin is `roles.is_admin` (`0277`), which is what
`adminEmailsOf` asks; asking the flag is not naming a role.

## The instruments (use these; do not build a third)

- **`src/lib/status/scope.ts`** says who each check is for. It now also holds the two rules for alerts:
  `openRowsFor(rows, audience)` (which open alert rows a viewer is shown) and `runMailFor(run, audience)` (which part of
  a run's mail a viewer reads), plus `audienceId`, which both the tile and the alert run's grouping use.
- **`adminEmailsOf(shelterId)`** (`src/lib/google/shelter-drive-tokens.ts`) is the one list of a shelter's admins.
  `adminEmails()` is **deleted**, with its records in `docs/hard-coded-security-registry.json` and
  `docs/service-role-sites-registry.json`, so it cannot come back.

## The tile

`<Alerts>` moved to `src/app/admin/status/alert-tile.tsx` and takes an `audience`, the shape `<Health>` already uses.

- **A shelter's `/admin/status`** names the rows that would be **mailed to a shelter**: its own half of a `both` check
  (`driveMirror:<its key>`) and the shelter-scoped checks. Platform rows, including the platform half of a `both`
  check, are not named. It keeps its two buttons.
- **`/platform`** (deliverable 3's open question): it had **no** alert tile, so passing an audience somewhere was not
  enough. It now draws the tile with `audience: platform`, every open row and every run whole, **without the two
  buttons**: the test mails one shelter's admins (`sendTestAlert`), which is not a test of the platform path, and
  Run now is gated for a shelter's System status. The page's product-administrator gate is unchanged.

**Which way each fallback goes (widen, never narrow):** a row no check declares is shown, by its key; `drive` is shown
to every shelter, because its row carries no shelter (it is written by whichever shelter's run last saw it); every
shelter's mirror half is shown when the page cannot tell its own shelter.

**Found on the way:** the page looked up its own `shelters.key` as the signed-in user, and no login can read
`shelters` (`0382`), so it was **always null**. The alert tile would have widened to every shelter, and the
"Backup copy of your Drive" tile #stspl added has never found its shelter on `/admin/status`. Fixed with
`actingShelterKey()` in `src/lib/shelter-settings.ts`, read like `driveRootFolderId()` beside it.

## The last-mail line (deliverable 4)

**It did span audiences.** One `status_alert_runs` row is written per run, and its `sent`, `skipped` and `note` were
the concatenation of every group the run mailed: the product administrators and each shelter's admins. So a shelter's
tile could go red because the product administrators' mail failed, and its amber line listed **other shelters'
admins' addresses**. Scoped without a migration: each run now records each audience's share in the existing `mailed`
jsonb as `audiences: [{ audience, sent, skipped, note }]`; a test run records its one shelter's share (or
`shelter:unknown`, which only `/platform` reads). A shelter reads only its share, and a run that mailed it nothing is
not its last mail. **A run recorded before this change has no shares and is read whole** (widen); those age out of the
table after `KEEP_RUNS_DAYS`. A waiting test request is hidden from a shelter only when its asker is an Admin of
another shelter.

## The calendar poll (deliverable 5's open question)

**A shelter id was in scope.** The only mail, the "visit cancelled in the calendar" notice, is sent from `apply()`,
which already takes the `shelterId` of the calendar being polled (`pollShelterCalendar` runs one shelter at a time).
So it now mails `adminEmailsOf(shelterId)`: that shelter's admins, not every shelter's. Not routed to the product
administrators: a visit cancelled in one shelter's calendar is that shelter's to notice.

## Cost on the Worker's `status-alerts` stage

Unchanged: the same database queries and the same number of mail sends per run. The per-audience shares ride on the
one `status_alert_runs` insert that was already made. `checkAlerts` is read by the pages only; it gains one
`user_roles` read only when a test request is waiting.

## Proved on dev (2026-11-30, port 3002)

Dev had a real open platform red, `cronJobs`, plus two disposable rows added for the proof and removed after
(`driveMirror:lanna`, `driveMirror:sccs7-other`).

- **Before** (`main`'s page and `alerts.ts`, 03:41 UTC), `lanna` Admin on `/admin/status`: *"…not recovered yet:
  Scheduled jobs, Backup copy of your Drive (lanna), Backup copy of your Drive (sccs7-other)"*, last mail *"reached 1,
  skipped 3"*, the skipped list naming other shelters' admin addresses.
- **After** (03:44): `/admin/status` *"…not recovered yet: Backup copy of your Drive (lanna)."*; `/platform` (the same
  login is a product administrator on dev) lists all three.
- A test pressed as `lanna`'s Admin (03:48) was recorded as `shelter:<lanna's id>` only and read on its tile.
- **Second login, `proof-b`'s Admin** (dev server started for that shelter, 03:53): no open alerts named; last mail
  the pre-change 07:30 run (read whole, the widen), **not** `lanna`'s test; `/platform` drew nothing for it.

**Not proved:** a real alert run mailing two audiences at once (dev had no new red to mail); the split itself is
covered by `scope.test.mjs` and by the test run's recorded share.
