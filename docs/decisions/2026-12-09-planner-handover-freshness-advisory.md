# A stale planner handover is reported, not blocked (`#hvstl`)

**Problem.** On 2026-12-09 a planner read edition `786` before pulling (`plan-day` step 0 read it; the sync was step 1) while `787` had merged an hour earlier. The preflight printed "Everything a planner needs is reachable" over it. Production of handovers worked; consumption did not.

**Decision: three fixes, each catching a different failure.**
1. `SKILL.md` reads the handover after the pull (step 1), not in step 0.
2. `scripts/check-handover-fresh.mjs` (library `scripts/lib/handover-fresh.mjs`) compares the local edition with `origin/main`'s. It is called from `check-planner-preflight.mjs`, which now counts STALE **and UNKNOWN** as a fail, so the all-clear cannot print over a superseded handover. Not being able to tell is not fresh.
3. The handover carries its own first line telling a cold reader to run the check. **There is no template file**; each edition is written from `SKILL.md`'s instruction, so the line is required there (step 7) and copied edition to edition.

**The trap.** The remote copy is read with `git grep`, never `git show <ref>:<path>`, which Git Bash rewrites into empty output that looks like an answer. `scripts/check-handover-fresh.test.mjs` fails if `show` is swapped back in.

**Why advisory.** The standalone script always exits 0 and is not in CI, as `check-release-handover.mjs` (`#hndvr`) and `test-plan` (advisory permanently, 2026-10-20): a red people are emailed about hourly is one they filter. Blocking would need Lutan's say-so and was not asked. `check-release-handover.mjs` is untouched.
