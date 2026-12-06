# The product site's pictures live in the platform folder, as the platform account (#pdsit, #icnlf)

2026-12-06, stream `product-site-drive-home`. **Not finished by this PR: the two files and two rows on production are handed back (below), so `#pdsit` stays open.**

## What was wrong

`uploadToProductFolder()` (`src/app/platform/content/actions.ts`) resolved the **served shelter's** Drive root with `driveRootFolderId()` and made `Product site` under it, so the platform's own pictures landed in a customer's Drive. Serving was wrong in the same way: `/platform/photo/[fileId]` handed off to `/api/photos/[fileId]`, whose `getDriveClient()` resolves the **acting shelter's** credentials, and on a host with no shelter (`cooperjaidee.org`, `shelter_hosts.shelter_id` null) falls to `fromEnv()`, the old foundation account. `check-platform-files.mjs` only ever read **scripts**, so none of this was visible to it.

## The three halves, and the identity each path now uses

| Path | Identity before | Identity now |
|---|---|---|
| Upload of a product-site picture (`uploadToProductFolder`, and the trash of a replaced one) | the served shelter's | **platform**: `BACKUP_GOOGLE_OAUTH_*` into `PLATFORM_DRIVE_FOLDER_ID` (`getPlatformDriveClient()`, `platformFolderId()`) |
| `/platform/photo/[fileId]` | acting shelter, else `fromEnv()` | **platform** (same) |
| `/api/photos/[fileId]` (every shelter photo) | acting shelter, else `fromEnv()` | **unchanged** |
| The Website console, Shelter Friends logos | the shelter's | **unchanged, correctly** |

- **Loud, never a fallback.** `fromPlatform()` and `platformFolderId()` (`src/lib/google/shelter-drive-decide.ts`) throw naming the exact missing value and say platform files are never read or written with a shelter's or the environment's account. The photo route logs that message (`Platform photo read failed (platform Google identity): ...`) and the visitor gets the usual 502.
- **How the shelter path was kept unchanged.** `DriveClient` takes an identity (default `"acting"`), so every existing `getDriveClient()` caller is byte-for-byte what it was. The route body moved, untouched except for one line choosing the client, to `src/lib/photos/serve-photo.ts` (`servePhoto(request, fileId, identity)`) because a Next route file may export only handlers. `/api/photos/[fileId]/route.ts` is now a four-line wrapper passing `"acting"`.
- **The platform token has its own cache key** (`"platform"`), never shared with a shelter's id or `"env"`.

## The check half

`scripts/check-platform-files.mjs` (via `scripts/lib/platform-files.mjs`) now also fails when anything under `src/app/platform/` uses `driveRootFolderId`, `getDriveClient`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`, `resolveDriveCredentials`, `fromEnv` or `shelter_drive_credentials` (comments ignored). **The fixture that fails before the fix**: the pre-fix `actions.ts` run through the check reports both `driveRootFolderId()` and `getDriveClient()`; it is also a unit test in `check-platform-files.test.mjs`, with a passing and an out-of-scope case (shelter app code may still use the acting client). `/Product site` is registered in `docs/platform-files-registry.json`.

## `#icnlf`'s guard

`drive-move-to-shelter-account.mjs` prints `WARNING: the tree contains a PLATFORM folder, "<path>" (<n> files)...` in its dry run (and every run, before anything is moved) for a `Product site` or `Home screen icons` folder at the top of the tree (`platformFoldersIn()`, `scripts/lib/drive-move-guards.mjs`, tested). It warns and does not block: the operator may mean it.

## Open question 1 (deliverable 7): should a host with no shelter resolve the platform identity everywhere?

**Not answered by building.** Scoped to platform content only. What else uses the `fromEnv()` fallback on a host with no shelter: **every** `getDriveClient()` call with no acting shelter, plus `resolveDriveCredentials()`'s no-request-scope case (cron jobs, scripts). Those are the old foundation account's, by design (`uses_environment_google`), and several are not platform files. Changing it globally would move shelter-adjacent reads onto the Cooper Jaidee account. For Lutan/planner: *should a no-shelter host ever read non-platform Drive files, or should that be a refusal too?*

## Open question 2 (deliverable 8): is the holding fix still needed?

**No, once the rows move.** The holding fix (the two `platform_content` rows on the original ids in the old account) existed only because the product site's host could not read the shelter account's copies. After `--copy`, deploy, `--repoint`, the rows name platform-folder copies the platform identity reads on any host, so the holding fix is superseded. **The check's expected state therefore changes, and it is changed in this PR:** `check-drive-leftovers.mjs` no longer counts `platform_content` ids as "not a copy" (they never will be, by design); it counts how many are **still an original id in the shelter's tree**. Red now means exactly *"the product site still depends on a customer's Drive"* (its message says not to run `drive-remap-ids.mjs --apply`, the old suggested remedy, which is the fault); green after the move. Until `--repoint` runs on production it stays red, correctly.

## Handed back: the production move (deliverable 6, not run from here)

`scripts/platform-content-to-platform-folder.mjs` (new; registered as a platform writer). Three steps, because the middle one is the deploy:

1. `node scripts/platform-content-to-platform-folder.mjs --env production` (dry run, reads only), then `... --copy`: writes 2 new files into `<platform folder>/Product site` as the platform account, verifies size and md5, records `platform-content-map.production.jsonl`. **Changes nothing the app reads.**
2. The production Worker deploy of this PR's code (Lutan's).
3. `... --repoint` straight after: moves the 2 rows onto the copies, only after confirming each copy is readable by the platform account and identical.

On production `--copy` and `--repoint` each need a person typing a sentence at a keyboard. **What it cannot undo:** nothing is deleted from either Drive and the map is the undo for the rows; but for about a minute between the deploy and `--repoint` the two pictures 502 (new code cannot read old files, old code cannot read new ones), and a picture a product admin uploaded in that minute is outside the map. **The production dry run was refused by the auto-mode classifier when I tried it** (`[Unauthorized Access]`), so it has **not** been run; on `--env test` it refuses loudly (`PLATFORM_DRIVE_FOLDER_ID is not set for --env test`), which is the no-fallback behaviour working.

## What dev could and could not prove

Dev runs `next dev` with no Worker, so **host-to-shelter resolution (`cooperjaidee.org` having no shelter) was not exercised**, and dev holds no `PLATFORM_DRIVE_FOLDER_ID`/`BACKUP_GOOGLE_OAUTH_*` here. Proved instead, on port 3012: for the id `home/hero.photo`, `/api/photos/<id>` returned **200, 74 bytes, image/png** (the acting path, unchanged), and `/platform/photo/<id>` returned **502** with the log line naming `BACKUP_GOOGLE_OAUTH_CLIENT_ID` (before this change the same URL was served by the environment identity and would have been 200). So dev shows the platform route no longer uses the environment identity and fails loudly. **Not proved here: a platform photo returning 200 bytes from the platform account**; that is deliverable 6's step 3 read-back on production.

## Found and not fixed

- `trashQuietly()` now trashes as the platform account, so replacing a picture that is still on the old account leaves the old file behind (quiet failure, by design, until the move runs).
- `src/lib/public-paths.ts:8` and `src/lib/google/drive.ts:714` comments still name `src/app/api/photos/[fileId]/route.ts` as holding the proxy logic; it is now `src/lib/photos/serve-photo.ts`.

## Backlog

`#pdsit` reworded, retagged `waiting:lutan` with a **Proof:** (his hands: a typed sentence on production and the deploy). `#icnlf`'s guard is built; the item stays open for the old account's copy and is `parked`. No other open item mentions `driveRootFolderId`, `platform_content`, `check-platform-files`, `check-drive-leftovers` or `PLATFORM_DRIVE_FOLDER_ID` as an outcome this closes.
