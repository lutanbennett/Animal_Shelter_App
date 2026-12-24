# Pi test clone brought up to main (#tstbd t1), 2026-12-24

**What ran.** `./scripts/pi/deploy-pi.sh --env test` on the Pi, from `~/Animal_Shelter_App_test`, over `ssh lanna-pi-mesh`, log kept at `~/deploy-test-0xtstbd.log` on the Pi. Test only: the production clone, the `lanna-care` service and `lannacareforanimals.org` were not touched.

**Before.** Test clone and `/api/version` were both at `a632d355` (0.60.1). The clone was clean (two untracked `.env.local.bak-*` files). Nobody was building (no lock holder, no `next build`), 16 GB swap present.

**The run.** Started 20:02:45 +07, log last written 20:09:28: about 7 minutes. The script fetched, reset to `origin/main` (`4189281f0`), passed the swap and build-lock checks, built, swapped, restarted `lanna-care-test` and printed `serving 0.60.1 as expected`. Asset check: stylesheet identical to the build. No memory trouble, no `Killed`, no `BUILD FAILED`. No sudo beyond the allowed restart was needed.

**Readback.** `https://test.lannacare.org/api/version` returns `{"version":"0.60.1","sha":"4189281f0d79364bb5d933dc318387c7adc47f22"}`, which is `origin/main` at deploy time. (`main` has moved on since, to `d4e68159`; that is later merges, not a failed deploy.) Version stays 0.60.1 because no release was cut, so the sha is the proof.
