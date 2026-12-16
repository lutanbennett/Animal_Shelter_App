# The Drive mirror's disk is on the status tile (#pigrw t1)

`drive-mirror.mjs` now adds `disk` to `<dest>/_mirror/status.json`: `mirrorBytes` (every file under the
destination), `usedBytes` and `freeBytes` (from `statfs`, the figures `df` shows) and one size sample a day
for 30 days. `src/lib/status/pi-jobs.ts` judges it beside the age of the last run and takes the worse.

## Thresholds

| | amber | red |
|---|---|---|
| days of room left at the measured growth | under 180 | under 30 |
| percentage used | 80% | 95% |

- **The rate leads**, as the task asked: a fixed gigabyte figure would not notice video, a second shelter or
  re-encoding. 180 days is time to buy and fit a disk without hurry; 30 days is act now.
- **The percentage is the backstop** for the first week (no rate is claimed from less than 7 days of samples:
  one bulk upload would look like a trend) and for a disk filled by something that is not mirror growth.
- At 2026-12-13's production figures (1.4 GB of 1.8 TB, ~36 MB/day) it is green by a very wide margin.
- A first copy of a newly connected shelter inflates the rate for up to 30 days. It only matters if the free
  space is small against it, which is when a look is wanted anyway.

## Old files and the Worker

A status file with no `disk` reads exactly as before, which is every Pi until the next release. Off the Pi,
the health feed carries two numbers (`driveMirrorDiskPercentUsed`, `driveMirrorDiskDaysLeft`) so the alert
run can say FULL; an older Pi sends neither. A filling disk turns the platform's mirror check amber, so it
reaches the alerts by the existing route. The shelter's own tile is unchanged: the disk is the platform's.

A run that cannot measure the disk keeps the previous figures and does not fail. If the disk is so full that
`status.json` cannot be written, the age judgement still catches it.
