# 2026-12-01 — The scheduled-jobs check judges the Pi's jobs, and says what it cannot see (#abt3d)

## The fault

`scripts/check-scheduled-jobs.mjs` asks of every scheduled job that acts outside the database (mail, Google, a
translation engine, a storage bucket) whether it skips a closed shelter or records why not. It read only the Worker's
`scheduled()` in `worker/index.mjs`. Its first line said so, but nothing said the Pi's jobs were missing, so its green
read as coverage. The Drive mirror acted for every shelter with no `archived_at` test until #offbd (`9c95aa4c3`), and
this check never saw it.

## What the Pi actually runs, read 2026-12-01 over `ssh lanna-pi-mesh`

Commands: `systemctl list-timers --all`, `systemctl list-unit-files --type=timer`, `systemctl list-units --type=service --all`,
`crontab -l`, `ls /etc/cron.d`. Times Bangkok (+07).

| Job | How scheduled | Enabled | Last ran | Next |
|---|---|---|---|---|
| Drive mirror (`drive-mirror.service`) | `drive-mirror.timer`, daily 04:00 | enabled | Tue 2026-12-01 04:02:34 | Wed 2026-12-02 04:04 |
| Spare boot clone (`spare-clone.service`) | `spare-clone.timer`, Sundays 05:00 | enabled | Sun 2026-11-29 05:02:34 | Sun 2026-12-06 05:03 |
| Production backup (`scripts/backup.mjs`) | **user crontab** of `lutan`, `0 3 * * *` | (cron) | not read (cron keeps no last-run) | daily 03:00 |

Everything else listed is the operating system's own (`apt-daily`, `logrotate`, `man-db`, `fstrim`, `e2scrub_all`,
`dpkg-db-backup`, `systemd-tmpfiles-clean`, `rpi-zram-writeback`; `cloudflared-update.timer` and
`apt-listchanges.timer` are disabled; `/etc/cron.d` holds only `e2scrub_all`). The three app services
(`lanna-care`, `-test`, `-uat`) are long-running servers, not scheduled jobs.

**The backup is the job the brief's candidate list did not name**: it has no unit file, only a cron line that
`scripts/pi/setup.sh` installs. A design that read only `scripts/pi/*.timer` would have repeated the original fault
one class down.

**Found in passing, for the planner to file, not fixed here:** the live crontab line lacks `--shared-drive-token`,
which `setup.sh` line 198 now installs. The Pi's backup line predates that flag; re-running `setup.sh` (Lutan's, it
writes the crontab) would bring it in step. Whether that matters is the backup owner's to judge.

## The design, and the hard constraint that chose it

The check rides `npm run lint`, so it runs in CI, which cannot reach the Pi. **Any design that talks to the Pi passes
here and fails in CI for a reason that is not a defect.** So it stays files only:

- `scripts/pi/scheduled-jobs.json` **declares** every Pi job: kind (`timer` or `cron`), its unit files or the setup
  script that installs it, its schedule, its script, and an `exempt` reason where it is right not to skip a closed shelter.
- `readPiJobs()` in `scripts/lib/scheduled-jobs.mjs` holds that list against the repo both ways: **every
  `scripts/pi/*.timer` and every cron line in `setup.sh` must be declared**, and every declared job must have its
  timer, a service that runs its script (or its cron line), and the declared schedule (`OnCalendar` / the five fields).
- Each Pi job's script (plus its relative imports, one level) gets the **same two questions as a Worker job**:
  acts outside the database? considers `archived_at`? Outside and neither is a PROBLEM.
- **Every run prints what it covers and what it does not**, pass or fail.

Two exemptions are recorded, both judgements made here and reported in the PR: the spare clone acts for no shelter
(it copies the whole machine), and the backup must still carry a closed shelter's data.

### Rejected

- **SSH to the Pi from the check.** Green here, red in CI every run.
- **Reading the Pi's heartbeat (the status files) in the check**, as the item suggested. Those files live on the Pi;
  CI has no copy, so it is the same network call by another name. Live state is already judged where it can be read:
  `src/lib/status/pi-jobs.ts` (System status's *Drive mirror on the Pi* and *Spare boot disk* tiles,
  `docs/decisions/2026-11-29-pi-jobs-status.md`). The two halves meet at the declared list: the check proves the repo
  and the list agree; the tiles prove the Pi ran them.
- **Inferring jobs from `scripts/pi/*.timer` alone, with no declared list.** It would have missed the backup cron.

## Proof

- `scripts/check-scheduled-jobs.test.mjs`, on scratch copies of the repo's Pi files: an undeclared timer is named and
  goes quiet when declared again; a removed timer, a moved schedule, an undeclared cron line and a removed declared cron
  line are each named; a mirror with no `archived_at` is named.
- **On the real history:** the arm run against `drive-mirror.mjs` as it stood before #offbd (`9c95aa4c3^`) and before
  #mrmlt (`3d4093389^`) names `pi:drive-mirror (calls Google (Calendar/Drive)) never considers archived_at` both times.
  It would have caught the mirror.
- No real Pi job was stopped: passwordless `sudo` on the Pi does not cover these units, and the brief forbade it.

## What it still cannot see

- Whether a timer is **enabled** on the Pi or its last run **succeeded** (live state; System status reads it, CI cannot).
- A job added on the Pi by hand that is in no file in the repo. The declared list is only as true as the repo; the
  table above is the dated reading to compare against.
- GitHub Actions `schedule:` workflows (`advisories.yml`, three `tenancy-*.yml`), and database `cron.job` rows (the
  database arm, `check-scheduled-writers.mjs`). The check's own output names both.
