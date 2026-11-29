# The Pi's mirror and spare clone on System status, judged by age

**2026-11-29, stream `mirror-alerting`, the noticing half of `#pimir`.** From 2026-11-12 the Pi's
nightly Drive mirror failed every run for eighteen nights. Nothing said so: no tile, no mail, no
alert. It was found by a session looking at the Pi for something else. Lutan unlocked the disk on
2026-11-29 and the mirror runs again, but that changed nothing about the silence. This is the
change that does.

## What was built

- `src/lib/status/pi-jobs.ts`: reads and judges the status file each of the Pi's own two jobs
  writes, in the same shape `{lastAttempt, lastSuccess, result, detail}`:
  - **Drive mirror** — `<dest>/_mirror/status.json`, `<dest>` being `MIRROR_DEST` or
    `/mnt/lanna-mirror`, the same variable and default `scripts/pi/drive-mirror.mjs` uses.
    `drive-mirror.timer`, daily 04:00 Bangkok (5-minute jitter).
  - **Spare boot clone** — `/var/lib/lanna-spare/status.json` (`spare-clone.sh`'s `STATE_DIR`), or
    `SPARE_CLONE_STATUS`. `spare-clone.timer`, **weekly**, Sundays 05:00 Bangkok.
- `checkDriveMirror()` and `checkSpareClone()` in `src/lib/status/health.ts`, in `HealthReport`
  as `driveMirror` and `spareClone`, drawn as the **Drive mirror on the Pi** and **Spare boot disk**
  tiles beside the UPS tile, and in the Home Assistant feed (below).
- Same shape as `ups.ts` (PR #1935): `renderedBy() !== "pi"` returns `off` (grey, "Not read
  here"); `node:fs` is imported only when the check runs, so the Worker bundle never touches a file.

## Age is the signal, not the last result

**This is the design point.** A unit that cannot start, or a disk that did not reopen after a
reboot, writes nothing new. On 2026-11-12 the mount point was an empty root-owned folder and
`status.json` was simply not there; had the disk been mounted but the timer stopped, the last file
would have gone on saying `"result":"ok"` for ever. So the judgement reads the **age of
`lastSuccess` first**, and `result` can only make a fresh file worse, never make a stale one better.

| State | Drive mirror | Spare boot clone |
|---|---|---|
| grey `off` | Not drawn by the Pi. | Not drawn by the Pi. |
| red `fail` | **No status file** (disk not mounted, or never run); never succeeded; last success **more than 50 hours** ago. | **No status file**; never succeeded; last success **more than 15 days** ago; **or its last run said `failed`**. |
| amber `warn` | Last success more than 30 hours ago; last run said anything but `ok` (e.g. one failed night); file not valid JSON; this app's user may not read it. | Last success more than 8 days ago; last run said `absent` (spare disk unplugged); file not valid JSON; may not read it. |
| green `ok` | Last success within 30 hours and the last run said `ok`. | Last success within 8 days and the last run said `ok`. |

**Why these numbers.** Each amber is "one run missed, plus slack" and each red is "two runs missed
in a row":

- **Mirror 30 h / 50 h.** It runs at 04:00 plus up to 5 minutes, and a full run took about 12 minutes
  on 2026-11-29 (586 new files). Just before a run the last success is about 24 hours old; 30 hours
  is past one missed night with six hours of slack for a long run. 50 hours is past the second missed
  night, i.e. it has failed two nights running. Under this rule the 2026-11-12 fault would have gone
  amber by 10:00 the same day and red by the morning of the 14th, instead of eighteen nights of
  nothing.
- **Clone 8 days / 15 days.** It is weekly, so a week old is normal; 8 days is one missed Sunday,
  15 days is two.
- **A failed clone is red at once, a failed mirror night is amber.** `rpi-clone` writes over the
  spare disk in place, so a clone that failed may have left the spare unbootable: the protection is
  already gone. The mirror is pull-only and keeps every file it had, so one bad night loses nothing
  and age turns it red if it keeps happening.
- **A missing file is red; a file we may not read is amber.** Missing is the 2026-11-12 shape
  exactly. Unreadable (`EACCES`) is a server whose user cannot see the file: the job may be fine. That
  is real on this Pi today: **production runs as `lutan` and test as `root`, both of which can read
  the mirror, but UAT runs as `lannacare-uat` and `/mnt/lanna-mirror` is `drwx------ lutan`**, so
  on UAT the mirror tile is amber "may not read", and that is the true answer. The clone's file is
  world-readable and reads on all three.

## Which routes carry this, and which do not

**Say this plainly so a green tile is never mistaken for someone having been told.**

| Route | Carries it? | Why |
|---|---|---|
| The **System status page**, drawn by the Pi (production, test) | **Yes** | The Pi reads the file. Admin only (`requireAdminUser()`); somebody has to open it. |
| The **alert mail** | **No** | The mail run is on the Worker (`worker/index.mjs` → `POST /api/status/alerts`, handled inside the Worker), where these checks are always `off`; the Pi does not mail (`PI_NO_MAIL_REASON`). Both keys are in `alerts.ts`'s `TITLES` and `ADVICE`, so the day the run can see the Pi's state they mail with no further change there. **That gap is `#upsml`, already filed, and the same fix closes it for these two tiles.** Not widened into here. |
| The **Home Assistant feed**, `GET /api/status/health` | **Yes, the route that can become an alert** | The Worker forwards that path to the Pi, which runs the checks for real. The feed carries `checks.driveMirror.state`, `checks.spareClone.state` and three numbers: `driveMirrorLastSuccessAgeHours`, `spareCloneLastSuccessAgeHours`, `driveMirrorShelterFolders` (a count; folder names are never in the feed). An automation on `checks.driveMirror.state != "ok"` is the shortest path to a phone. **But nobody is told yet**: Home Assistant's reading of the feed is `#mzu7v`, not set up, and production's `STATUS_READ_TOKEN` was recorded as not set there (not re-measured here). |

So, today: **the failure is visible to whoever opens System status, and to nobody else until
`#mzu7v` or `#upsml` lands.** That is better than eighteen nights of nothing, and it is not an alert.

## One shelter today, and what this reports the day there are two (`#mrmlt`)

The mirror authenticates with one refresh token and copies one shelter into `<dest>/<shelter>/`
(today `lanna`), with `_mirror` and `_platform` beside it; its one `status.json` speaks for the
whole run. The check therefore does **not** assume one mirror: it lists the shelter folders it finds
under `<dest>` (every directory not starting with `_`, bar `lost+found`), shows them on the tile
("Shelter folders in the mirror: lanna. The run's result covers the mirror as a whole, not each
shelter.") and puts their **count** in the feed. That list is the place a per-shelter judgement
goes, once the mirror writes a per-shelter status.

**What it would report the day a second shelter connects Drive, honestly: green, wrongly.** The
mirror would go on copying only the first shelter and writing `"result":"ok"`, and the tile would go
on being green. The only sign would be that the folder list (and `driveMirrorShelterFolders`) still
says one. It was not made smarter on purpose: comparing against the database's
`shelter_drive_credentials` would be wrong on the test instance, which reads the dev database while
the mirror copies production's Drive. The fix belongs with `#mrmlt`: the mirror writes one status per
shelter and this check judges each.

## Proving the unhappy path without touching the mirror

The brief forbade stopping `drive-mirror.timer` or unmounting anything: its failures are the only
record that the mirror is not running. So the two paths can be pointed elsewhere by `MIRROR_DEST`
and `SPARE_CLONE_STATUS` (both in `docs/env-reads-allowlist.json` and the hard-coded-security
registry's environment list). `MIRROR_DEST` was already read by the app's mirror fallback
(`src/lib/mirror-read.ts`), and `write-env.mjs` sets it on production only, to `/mnt/lanna-mirror`
(read on the Pi 2026-11-29); test and UAT leave it unset and the tile falls back to the same path, so
all three judge the Pi's one mirror. `SPARE_CLONE_STATUS` is set nowhere. The test instance on the Pi was pointed at a scratch folder holding a deliberately
stale mirror status and no clone status, read, and put back. The test plan has the readings.

## The encrypted partition protects the photo mirror and nothing else (owed from `#pimir`)

**Written down so a later reader does not mistake "there is an encrypted partition on it" for "this
disk is safe to hand to anyone".**

The one USB SSD on the Pi does two jobs. `sda3` is the **LUKS-encrypted** partition holding the
Drive mirror. `sda1` (vfat, `bootfs`) and `sda2` (ext4, `rootfs`) are the **unencrypted bootable
clone of the Pi's NVMe** that `spare-clone.sh` keeps there. That clone is the Pi's whole root
filesystem, **including the app's `.env.production.local` files, and therefore the Supabase
service-role key and the Google refresh tokens, in the clear.** Anyone holding that disk already has
the app's credentials, whatever the encryption on `sda3` does.

**This is not a fault, and it is not filed as one.** The disk sits behind several locked doors and
Lutan judged that risk himself about his own house on 2026-11-22 (*"I am not worried at all about
theft from where the PI is, it's locked behind multiple doors."*), which is also why a key file now
opens the mirror at boot. **It becomes one the moment the disk leaves that room**: taken off-site,
posted, returned under warranty, or thrown away. Before any of those, the clone partitions must be
wiped (or every credential on it rotated), not just the LUKS header.

## Who sees it

System status is Admin only (`requireAdminUser()`, Lutan 2026-11-17), outside the card system. The
two tiles are read-only: no button, link or form, so there is nothing to gate by card. No role key
is read.
