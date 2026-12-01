# Feature test plan

## Header

| | |
|---|---|
| Feature | A voltage-triggered UPS shutdown for the Pi (`scripts/pi/ups-shutdown.mjs` + its service) |
| Backlog item | `docs/backlog.md` → `#upsdn` |
| Branch / worktree | `claude/ups-shutdown` @ `C:\Development\Animal_Shelter_ups-shutdown` |
| Dev server | n/a: a Pi daemon, nothing is served |
| PR | https://github.com/lutanbennett/Animal_Shelter_App/pull/1977 |
| Tested by / date | Claude (automated and live-Pi checks) / 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | `ea0f716d5` — the commit the gates in section 2 were run against; this commit adds only the PR number above |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a watcher that shuts the Pi down on UPS battery **voltage** rather than on the charge percentage, which was measured about 35 points optimistic under load
- [x] Files/areas touched listed — `scripts/pi/ups-shutdown.mjs` (new), `scripts/pi/ups-shutdown.test.mjs` (new), `scripts/pi/ups-shutdown.e2e.test.mjs` (new), `scripts/pi/ups-shutdown.service` (new), `src/lib/status/ups.ts` (**comment only**, correcting a claim this work disproved), `docs/pi-hosting.md`, `docs/decisions/2026-12-01-ups-shutdown-on-voltage.md`. No route, no `worker/`, no migration, no shared runtime code
- [x] Cards affected identified — **none.** Nothing here is reachable from the app; it is a root systemd service on the Pi. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — the tile's own amber/red thresholds in `src/lib/status/ups.ts` are left as they are (changing what the tile calls amber is a separate change with its own release note); NUT's `killpower` is not touched; `nut-monitor`'s own shutdown is left running on purpose as a second, independent mechanism; the rejected `MAXAGE 25` line in `/etc/nut/upsmon.conf` is recorded, not fixed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (`Already up to date`; confirmed separately with `git merge-base --is-ancestor origin/main HEAD`, since "up to date" and "actually contains it" are different claims)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 7s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 181s
=== gates: test — npm test
=== gates: test exited 0 after 47s
=== gates: build — npm run build
=== gates: build exited 0 after 45s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Whole section — n/a: no migration in this PR

## 4. Functional checks

The feature is a decision function plus a polling loop. "Functional" here means the
decision, which is covered by 19 automated tests, and two live runs against the real UPS.

- [x] Happy path works end to end — against a fake NUT server on a real socket, a battery at 22.9 V on `OB DISCHRG` causes the watcher to **actually run its shutdown command** (pointed at a file, not `poweroff`), write `action: shutdown` to its status file, and log a CSV sample
- [x] Data persists — the status file and the discharge CSV are both read back and asserted in the end-to-end tests; the CSV header is written once and the file reads on its own
- [x] Create / edit / delete all exercised — read as the three decisions this has instead (`none`, `warn`, `shutdown`), each one asserted
- [x] Empty state renders sensibly — a UPS with nothing listening, and one answering `ERR DRIVER-NOT-CONNECTED`, are both reported as unreadable and **order nothing**. That is the fault mode that must never power the Pi off, and it has its own test
- [x] Invalid input is rejected with a readable message, not a crash — `UPS_SHUTDOWN_VOLTS=soon` prints what it ignored and falls back to the default rather than becoming 0, which would mean "never shut down". Asserted
- [x] Boundary cases checked — at the floor (23.5 V) shuts down, just above it (23.6 V) warns; at the backstop (90 min) shuts down, one minute short (89 min) warns; the voltages actually measured during the real cut (25.4 and 25.0) are asserted **not** to trigger it

### Role access matrix

- [ ] Whole matrix — n/a: no card, no page and no HTTP surface. It is a root systemd service on the Pi, reachable only by someone who can already log in to the Pi. The one privilege question is that it runs as root, which is recorded with its reasoning in the unit file and the decision file

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: nothing a shelter user operates; the operating instructions are in `docs/pi-hosting.md`, which is where the other Pi services are documented
- [ ] Translatable strings — n/a: the only strings are a root daemon's log lines, read by whoever is on the Pi
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no browser surface
- [ ] Network clean — n/a: no browser surface. The script's only network use is one loopback TCP read to NUT

## 6. Regression

- [x] The pages nearest the change still work — `src/lib/status/ups.ts` is the only file touched that the app reads, and the change is **inside a comment block**; `typecheck`, `lint`, `test` and `build` all pass, and `npm test` includes that file's own `ups.test.mjs`
- [x] Any shared file touched checked from a second, unrelated page — not by loading a page, and here is the honest reason: the only shared file touched gained comment text and no code. `npm test` exercising `src/lib/status/ups.test.mjs` is what proves the module still behaves, and `build` proves it still compiles into the app
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` reported `Already up to date`, so nothing was merged in

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#upsdn` is **not closed by this PR.** The script exists and is proven as far as it can be without a flat battery, but the service is not installed on the Pi, and installing it needs Lutan's password. Ticking it here would claim the Pi is protected when it is not. The item's own text is updated on the `backlog` branch instead
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-ups-shutdown-on-voltage.md`, including the one number in this change that is **not** measured and says so
- [x] `README.md` still accurate — unchanged and still correct; the Pi operating detail lives in `docs/pi-hosting.md`, which gained a section
- [ ] **Release notes.** — n/a: a root daemon on the Pi. No shelter user, Admin or product administrator sees anything appear, move or disappear: no page, no tile, no setting. The tile that *does* show UPS state is deliberately unchanged by this PR. Ticking this would also break the rule against a note while an outstanding step remains — the service is not installed yet
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** The 35-point error, the 42%-per-hour discharge rate and the four voltage readings are all from the logged samples of the 2026-12-01 cut. **The one reasoned number is called out as reasoned**: the 23.5 V floor comes from lead-acid chemistry, not from this battery, and the decision file, the unit file, the script header and `docs/pi-hosting.md` each say so

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: the release manager
- [ ] Deployed SHA matches the tested SHA — deferred: the release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing in this PR is served by the Worker or by Next. A Pi script reaches the Pi through `deploy-pi.sh`, not through a Worker deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no served surface
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here derives a calendar date. The only time arithmetic is elapsed seconds between two `Date.now()` readings, which no timezone affects
- [ ] Boundary or banding change covers both edges — n/a: covered in section 4 rather than here, because the boundaries are the decision rather than a deployed surface — both sides of the voltage floor and both sides of the minute backstop are asserted, not only the case that prompted the work
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is a verbatim run, including its own per-gate timings
- [ ] Public pages re-checked after a cache purge — n/a: no public surface

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no Worker deploy in this change
- [ ] `strip-baked-env` seen — n/a: no Worker deploy in this change
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no Cloudflare secret or variable is involved, and worth being exact: this change adds five environment variables (`UPS_SHUTDOWN_VOLTS`, `UPS_WARN_VOLTS`, `UPS_SHUTDOWN_MINUTES`, `UPS_WARN_MINUTES`, `UPS_POLL_SECONDS`) plus three for testing (`UPS_NUT_HOST`, `UPS_NUT_PORT`, `UPS_NUT_NAME`). None is a secret, none is read by `src/`, and all carry defaults. They live as `Environment=` lines in the systemd unit so they can be tuned without a release

### Migration ordering — *skip if no migration*

- [ ] Whole section — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — the service is independent of the app: `sudo systemctl disable --now ups-shutdown` stops it completely and leaves the Pi exactly as it is today, with `nut-monitor` still running its own shutdown. Nothing else in this PR has a runtime effect (a comment, two docs, three test files), so there is nothing else to roll back. No migration

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The first version read the five thresholds at module load, which made the shutdown path impossible to test end to end | fixed — `readConfig()` now returns them, and the end-to-end tests drive the real loop with a harmless shutdown command |
| 2 | low | The first live run on the Pi printed a `MODULE_TYPELESS_PACKAGE_JSON` warning on every start | fixed — the unit passes `--disable-warning`, so a service meant to be silent for years is |
| 3 | low | `/etc/nut/upsmon.conf` line 8 is rejected as `invalid directive MAXAGE 25`, so that line does nothing | deferred to backlog — recorded on `#upsdn`; the file is `root:nut 0640` and holds a password, so it is Lutan's to edit |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Install the service and confirm `active (running)` plus a status file reading `"on mains"` with a sane voltage. Needs the Pi password, which is why it is not done here | On the Pi — the block under *One-time setup* in `docs/pi-hosting.md`, "Shutting down before the UPS battery runs out" |
| 2 | That the poweroff itself works on this machine. **Not stageable:** the only faithful test is a battery run flat, which damages the battery and takes production down. The three test layers in the decision file are what stands in for it until a real cut happens | On the Pi, at the next real power cut |
| 3 | After the next real cut, read `/var/log/ups-voltage.csv` and set `UPS_SHUTDOWN_VOLTS` from this battery's own curve instead of the chemistry default | On the Pi |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the three rows above, none of which anybody has looked at yet

Manual verification by: pending: the three rows above — installing the service, and the two things only a real power cut can show

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR — the PR body carries the reasoning and the measurements, and links to this plan
- [ ] Handed to the production release manager — pending: the script reaches the Pi with the next production release; installing the service is a separate step on the Pi

Result: pass with accepted defects

Release manager acknowledgement: pending: not yet handed over
