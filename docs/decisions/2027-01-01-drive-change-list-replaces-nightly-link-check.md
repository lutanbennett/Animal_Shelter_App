# The nightly dead-link job reads Drive's change list (#stkjb t6, t11)

The nightly job asked Drive about every stored id, a hundred a request, and could not finish inside one Worker tick (400 of
2,040 in 14 hours on production). It now reads `changes.list` from a token saved per shelter (`drive_change_tokens`,
0683), which costs about one request a night however large the shelter grows.

## It replaces the nightly per-hundred check, which stays for the first pass

A change list only reports what happens after its token. So the first time (and when the shelter's Google connection
changes, told by a fingerprint of the refresh token) the job takes a token first and then runs the old pass once, in parts;
after that only changes are read. A token Drive refuses is forgotten and the same happens again. The periodic full check
(t7, on the Pi) can ask for one by setting `baseline_done` to false.

## What Google actually lists (measured 2027-01-01, dev Drive account)

| Done to | What the change list says |
|---|---|
| A file deleted for good | `removed: true`, no file details |
| A file put in the bin | `removed: false`, `trashed: true`, `explicitlyTrashed: true` |
| A folder put in the bin | the folder, **and every file and subfolder under it**, each `trashed: true` (`explicitlyTrashed: false` inside) |
| A folder deleted for good | the folder, **and every file and subfolder under it**, each `removed: true` |

Neither is documented by Google. No folder walking is needed to follow the list. All had appeared 15 seconds after the change.

## A binned folder in the app (t11)

Drive bins the contents but the app forgot only the folder's id. `DriveClient.trashFolder` lists everything under the folder
before binning it and forgets those ids too. It is best effort: the night's change list catches anything it misses.

## Not done

A record of files the app itself deleted (t10) is not in 0683; t10 needs its own migration.
A file restored from the bin drops off the dead list, and the storage recount adds it back to the ledger.
