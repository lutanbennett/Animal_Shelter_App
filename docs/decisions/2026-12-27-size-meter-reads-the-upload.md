# The deploy size meter reads the upload itself (#cfsiz t7)

**What was actually wrong.** #2831 added `scripts/lib/worker-size.mjs`, its tests, the import and the `--allow-large-worker` flag to `scripts/deploy.mjs`, but **no call**: no commit on any branch of that PR contains one. So no deploy printed a size, warned or stopped, although `2026-12-26-worker-size-meter.md` says it does. Task t7 described a meter reading the wrong figure; there was no meter.

**Now.** After the shrink step, `deploy.mjs` runs `wrangler deploy <shrunk file> --no-bundle --dry-run` with the real upload's arguments and reads `Total Upload` from it. It reports, and can stop at 56 MiB, **before** the secret push and the upload. The figure is recorded in `.local/deploy-sizes.json` only after the upload succeeds. "Biggest files" lists the files uploaded (it pointed at `server-functions`, whose largest file is `workerd.exe`, which never ships).

**Guard.** `scripts/worker-size.test.mjs` now reads `deploy.mjs` and fails if the measure, report and upload are missing or out of order. The unit tests of the library passed throughout while nothing called it.

**Proof.** Test deploy 2026-12-27: first bundle 49,187.13 KiB, uploaded and reported **36,961.31 KiB (36.1 MiB)**.
