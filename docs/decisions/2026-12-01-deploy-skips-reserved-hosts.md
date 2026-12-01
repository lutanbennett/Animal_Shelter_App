# A deploy skips a reserved host instead of handing it to Cloudflare (#a5qfb)

**Date:** 2026-12-01 · **Branch:** `claude/deploy-reserved-address`

## The fault

`trial-9.proof.invalid` was left marked `shelter_hosts.attach_to_worker` on dev after the trial-sandpit proof (#1947), so
every test deploy would have passed it to `wrangler deploy` as `--domain` for a host that can never exist (found by #1950).

## What changed

- `scripts/lib/attached-hosts.mjs`: new pure `reservedHostReason(host)`; `domainsToReassert` now returns
  `{ domains, skipped }`, moving every reserved name into `skipped` with its reason.
- `scripts/deploy.mjs`: prints one `deploy: SKIPPING flagged host <host>: <reason>. Clear its attach flag …` line per skipped
  host, before the plan stops, and the summary line counts them as *skipped as reserved*.

## Skip, refuse, or skip-and-fail-the-plan: **skip, loudly, never fail**

- **Refuse** would block a release because somebody's proof row was left flagged. The address cannot be served whatever we do,
  so refusing protects nothing that is live, and a blocked deploy is the costlier failure.
- **Exit non-zero under `--plan` only** makes `--plan` disagree with the deploy it previews, which is the one property `--plan`
  must keep.
- **Skip** sends nothing impossible to Cloudflare, and the printed line names the host, the reason and the fix on every run,
  `--plan` included, so the litter is visible rather than silent.

## Names covered (RFC 2606)

- Top-level: `.invalid`, `.test`, `.example`, `.localhost` (and the bare names).
- Second-level: `example.com`, `example.net`, `example.org` and anything under them. **Included:** they are held by IANA for
  documentation, so no shelter can own them, and a host under one can never be a real shelter address.
- Matched on whole labels: `invalid.lannacare.org`, `test.lannacare.org` and `myexample.com` are ordinary hosts (unit-tested).
- Not covered: `.local` (RFC 6762, mDNS) and `home.arpa` — not in RFC 2606 and not asked for.

## The "proof should unflag what it flags" half

There is no committed proof flow to change. The flag on `trial-9.proof.invalid` was set by the product's own **Convert to a live
shelter** RPC (`0453`/`0454`), which marks the next sandpit's address to attach **by design**; the proof drove that button from a
scratch headless-Chrome script, which `CLAUDE.md` requires to be deleted, never committed. The rolled-back harness
(`supabase/harness/trial_retire.sql`) leaves nothing. So the fix that holds for every future proof, committed or scratch, is the
deploy-side skip: proof litter under a reserved name can no longer reach Cloudflare. Proof addresses use `.invalid` by convention
(`trial-*.proof.invalid`, `offbd-proof.invalid`), which is what makes this sufficient.

## Proof (dev, 2026-12-01)

Inserted `a5qfb-proof.invalid` (no shelter, `attach_to_worker = true`) into dev's `shelter_hosts`; before that, no host on dev
was flagged. `node scripts/deploy.mjs --env test --plan` exited 0 and printed:

```
deploy: SKIPPING flagged host a5qfb-proof.invalid: .invalid is a top-level name RFC 2606 reserves; it can never resolve. Clear its attach flag (shelter_hosts.attach_to_worker) on test.
deploy: attached hosts re-asserted as --domain: none (1 flagged in shelter_hosts, 1 skipped as reserved, the rest already in wrangler.jsonc routes)
```

The printed wrangler command carried no `--domain`. The row was then deleted and read back absent.

## Found, not fixed: the console flags a reserved host too

`shelter_hosts.host`'s check (`0382`) forbids only spaces, colons and a trailing dot, and the console's attach press
(`src/app/platform/actions.ts`, `src/lib/platform/worker-domains.ts`) does not look at the name, so a product administrator can
map and attach `something.invalid`; with `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` set, the console would also call Cloudflare for it at
once. `reservedHostReason` is the check to reuse there. For the planner to file.
