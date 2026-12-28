# Starting the server no longer rewrites the content files

**Fault, met deploying 0.62.0.** UAT's Pi service would not start: `EROFS: read-only file system, open '…/.content/<id>/en.json'`, again on every retry. `next.config.ts` runs `scripts/build-content.mjs`, and Next loads that config at `next start` as well as at `next build`, so every start rewrote the manual, wording and release files (#2853, #2854).

**Why only UAT.** Read off the Pi on 2026-12-28: `lanna-care-uat` runs with `ProtectSystem=strict`, `ProtectHome=read-only` and two writable folders, `.next/cache` and its photo cache. `lanna-care` and `lanna-care-test` run without that lock, so the change passed on test. The committed `lanna-care.service` and `lanna-care-test.service` do carry the lock: production would have met the same fault on the day its unit is installed.

**Change.** `scripts/lib/write-content.mjs` compares first and writes only a file that is missing or different. After a build everything is in place, so a start writes nothing. A build that cannot write still fails.

**Not chosen.**
- Adding `.content` to UAT's `ReadWritePaths`: needs a root password on the Pi and loosens a lock to suit a write nobody needs.
- Skipping the step at start by Next's phase: the config would have to become a function, a wider change in the middle of a release.

**Still true.** A start still computes the files in memory (a few seconds). If the source is newer than the build, a locked service cannot start; that window is the first minutes of a Pi deploy, when `npm ci` has already removed `node_modules`, so it adds no new one.
