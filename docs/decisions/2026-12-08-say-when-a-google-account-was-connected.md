# Settings says when each Google account was connected (#clmod, 2026-12-08)

A shelter has one stored connection each for Drive and Calendar. Connecting again replaces it, and nothing said so: a Drive connection made on the
evening of 2026-12-05 was replaced at 07:27 the next morning by the platform move.

## What is shown
Settings, under the Drive and Calendar status lines (Admin only, which holds no card): the connected account (as before, now also when Drive is
failing), the date it was connected, and "If you connected a different Google account, it has been replaced by this one." No new button and no message
is sent to anyone.

## What cannot be shown
The previous account. One row per shelter, so the replaced email is not kept anywhere. Naming it needs a column or a history table (not built:
this change carries no migration).

## The date
`updated_at` could not be used as it stood: the 15-minute token check rewrote it on every Drive row. Now every write of a connection (the app, both
connect scripts, both move scripts) sets `created_at` and `updated_at` to the same moment and the check writes neither. The date is shown only when
the two are equal. A row last written before this has them apart, so it reads "The date this account was connected was not recorded" until it is
connected again. That is deliberate: no date rather than a wrong one.

The two timestamps are read by `src/lib/google/shelter-connection-dates.ts` with the service role (the status functions do not return them, and
changing them needs a migration). It is recorded in `docs/hard-coded-security-registry.json`; it runs only after the status function, which answers
Admin alone, has returned a row.

## cooperjaidee publishing status
Published, inferred from the backup token outliving 7 days; the evidence is in `docs/google-cloud-inventory.md`.
