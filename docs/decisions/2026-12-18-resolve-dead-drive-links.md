# Resolving a dead Drive link, and the Pi's copy (#dlnkc t3, #drvid t5; 0562)

## How an admin names the right file
They paste the Drive link (or the bare id). A Drive URL carries the id, so no picker or tree search was built; a picker
would need a second set of Drive calls and a screen for something done rarely.

The action asks Drive about the pasted id with the shelter's own account before anything is written. It refuses a file
that is not there, is in the bin, is a Google Doc/Sheet/Form (the mirror could only recover a PDF of one; Lutan's words),
or is the wrong kind (a folder column takes a folder). The database cannot ask Drive, so a login holding
`files.dead_links` edit who calls the RPC directly skips that check; it still cannot resolve anything but a link the last
check listed as dead.

## Remove keeps the old record
`drive_removed_links` holds the whole row as it was. Where the column can be empty it is emptied; where the row *is* the
file (attachments, photos: the column is NOT NULL) the row is deleted, after being copied. Nothing restores it from the
page; the row is there for whoever needs it.

## Who may
`files.dead_links` at edit, the same activity and card (`drive_links`) as Clear. Repoint and Remove change records on
other pages (a resident's photo, a bill's attachment), so this card does that for a dead link without the record's own
card. Both set the deceased-record lock bypass: repairing a broken pointer is not an edit of the resident's history.
Size-ledger rows and `shelters.drive_root_folder_id` cannot be resolved this way (the latter is the Drive connection).

## The Pi's copy
The Worker has no disk, so the Pi's nightly mirror writes its gone list to `drive_mirror_gone` itself, with the
service-role key it already uses to read the shelters. It takes the list from `state.json` (current truth: a bin restore
keeps the id and clears `gone`), not from the append-only `gone.log`, upserts, then deletes what the run did not report.
A failed upload is logged and does not fail the copy; the page shows when the list was last received, so a stale one is
visible. The page reads only the ids that are currently dead, so the icon and backup churn in the list is never shown.
Restoring stays a hand job on the Pi (`docs/pi-hosting.md`): the mirror never writes to Drive. A restored copy gets a
new id, so the next step is Repoint. No Google-native warning on the listing (the app cannot hold an id for one).

"gone.log surfaced" is met by the line on each matching dead row, not by a list of every gone file: most entries are
replaced icons and old backup dumps.

## What has to be deployed, and by whom
The migration is applied to production before the app release; the script runs on the Pi from its checkout, so it arrives
with the next Pi release (Lutan's). Until then the page says the Pi has sent no list.

## The resident-photo guard
`attachments_update_folder_guard` (restrictive, 0278) refused the repoint of a resident photo, even inside the definer
function. 0562 rewrites it with one more branch: `current_user = 'rls_definer'` with the flag the repair function sets
and `files.dead_links` edit. A direct login is never `rls_definer`. Consequence: a repointed photo keeps the old one's
public approval, so whoever repoints it chooses what the public sees there.

The harness proves both paths. 0562 was edited and re-applied to dev before merge (its `schema_migrations` row deleted
and the runner re-run); no other database has seen it.
