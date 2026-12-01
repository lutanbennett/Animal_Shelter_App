# Moving the shelter's files to the shelter's own Google account: the production run

This is the run for `#rqv5c`. The design is in `docs/decisions/2026-12-01-drive-move-production-path.md`. Do the steps
in this order and don't skip ahead. Each step says what you should see if it worked. If you see anything else, stop:
nothing in steps 1 to 3 changes anything for the shelter.

Run every command yourself, in a PowerShell window, in `C:\Development\Animal_Shelter_App`, on `main`, after the day's
pull. The script asks you to type something at two points. That is on purpose, so it cannot run without you there.

**Pick a quiet time** (evening, nobody uploading photos). Steps 4 and 5 should run one straight after the other.

## 1. The Director connects the shelter's Google account (her step, not yours)

She signs in to the app, opens **Settings**, and presses **Connect** beside Google Drive. Google then asks her to
choose an account: she picks **the shelter's own Google account** and allows access.

*If it worked:* Settings shows the shelter's account as connected and waiting for the move. Photos still load as
before, because nothing moves until step 5. If she picks the wrong account, the app refuses it (`#rcwrg`) and she can
try again.

## 2. Make a fresh backup on this computer

Make a folder for it, for example `C:\Backups`, then run:

    node scripts/backup.mjs --env production --local C:\Backups

*If it worked:* it ends by naming a file like `lannacare-production-2026-12-05T1900Z.dump.age` in `C:\Backups`. Write
that full path down: steps 4 and 5 need it. The move refuses a backup older than **6 hours**, so if you run out of
time, make a new one.

## 3. The dry run: read what would happen

    node scripts/drive-move-to-shelter-account.mjs --env production

This writes nothing anywhere, needs no backup, and you can run it as often as you like.

*If it worked*, you'll see three lines:
- `OLD account <the foundation's address> -> NEW account <the shelter's address>`. **Check the NEW one is the
  shelter's account.**
- how many folders and files there are, and their size;
- the new account's free space, then `DRY RUN: nothing was written anywhere.`

*If instead it says "There is nowhere to move the files to yet"*, step 1 hasn't happened. *If it says "Fits: NO"*, the
shelter's account doesn't have enough space. Stop and tell Claude.

## 4. The copy

    node scripts/drive-move-to-shelter-account.mjs --env production --apply --backup C:\Backups\<the file from step 2>

It prints the same counts, then asks you to type `COPY lanna TO <the shelter's address>`. Type it exactly and press
Enter. It then copies every file, printing progress every 25 files. This can take hours, and photos keep working
throughout.

*If it worked:* it ends `Copied N files this run; 0 failed.` If some failed, run the same command again: it carries on
where it stopped and only copies what's missing.

## 5. Going live

Straight after step 4 (make a new backup first if step 2 was more than 6 hours ago):

    node scripts/drive-move-to-shelter-account.mjs --env production --go-live --backup C:\Backups\<the backup file>

It checks every file has been copied. If anything is missing (say a photo uploaded during the copy), it refuses and
tells you to run step 4 again, then this step. Then it asks you to type `GO LIVE lanna TO <the shelter's address>`.

*If it worked:* it prints `LIVE: … staged=false, root set=true`. From that moment the app uses the shelter's own
account.

## 6. Check

    node scripts/check-drive-leftovers.mjs --env production --map drive-move-map.production.lanna.jsonl

Then open the app and look at a few residents' photos and a document. They should load as before.

Keep `drive-move-map.production.lanna.jsonl` (it is in the main checkout and isn't committed) and the backup until
you're happy everything works.
