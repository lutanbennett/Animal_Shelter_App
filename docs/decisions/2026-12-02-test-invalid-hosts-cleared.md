# Two leftover `.proof.invalid` flags on test cleared (#tstiv)

**Which it was: (a), the rows predate nothing and the code has no gap.** `deploy.mjs --env test --plan` printed
`SKIPPING flagged host trial-10.proof.invalid` and `trial-11.proof.invalid` and its summary read
`2 flagged in shelter_hosts, 2 skipped as reserved`. The `#a5qfb` skip (`reservedHostReason`, RFC 2606) caught both:
neither was ever passed to Cloudflare. The lines were the skip being honest about two rows whose
`attach_to_worker` flag a trial-shelter proof run never cleared. So no code changed, and nothing was special-cased.

**What was cleared (test database only, `qxkmhwybjggxvsfxsxbd`):** `shelter_hosts.attach_to_worker` set to false for
`trial-10.proof.invalid` and `trial-11.proof.invalid` (the only two rows flagged; the update returned exactly those
two). Rows kept, flag unset. One-off Management API update from a scratch script, deleted afterwards.

**Before** (`--plan`, test): two SKIPPING lines, then
`attached hosts re-asserted as --domain: none (2 flagged in shelter_hosts, 2 skipped as reserved, ...)`.

**After:** no SKIPPING line, and
`attached hosts re-asserted as --domain: none (0 flagged in shelter_hosts, the rest already in wrangler.jsonc routes)`.

**UAT and production:** not read. Production takes no ad-hoc read. What would settle it: the next UAT `--plan`
prints SKIPPING lines if UAT carries such rows, and a production deploy's own plan does the same for production.

**Seen and left alone:** `--plan` also prints `mail: a major release new to this environment would be mailed to the
admins`, which is `#plnml`'s separate item.

**Not done:** making the trial-shelter retire press clear the flag itself (the item's "consider"). The next proof
run can leak another pair; that is a follow-up, not part of this tidy.

**Deploy readback (2026-12-02, built from 0e0a1b8fe):** `deploy.mjs --env test` exited 0 with "Deployed lanna-animal-care-test ... Current Version ID: 543fb96a-a78e-4140-b85d-025223533986". `wrangler deployments status --env test` read it back: 100% on 543fb96a, created 13:58Z, tag v0.52.1. **`curl https://test.lannacare.org/api/version` returned sha 94140ad93 (the release cut) with `x-lanna-served-by: pi`: that endpoint is answered by the Pi, which a Worker deploy does not change, so it cannot show this deploy and was not the proof.** Nothing in this PR changes app code, so the Pi needs no redeploy. A first run of the deploy was left building while a second was started; the second refused ("a build is using node_modules"), which is the guard working.
