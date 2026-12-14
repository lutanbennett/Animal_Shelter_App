# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Record every real mains cut the Pi has ridden out, read from its own journal, in `docs/pi-hosting.md` |
| Backlog item | `docs/backlog.md` → none: a dated measurement of the hosting, not a change to the system |
| Branch / worktree | `claude/pi-outage-record` @ `C:\Development\Animal_Shelter_pi-outage-record` |
| Dev server | not started — documents only |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/pi-outage-record` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it adds a dated table of the two real mains cuts the UPS has carried, read from the Pi's journal, and refreshes the dated reading that says the `ups-shutdown` watcher is not installed. Lutan asked for the outage to go in the docs; the figures in it are the measured ones, not the reported ones
- [x] Files/areas touched listed — `docs/pi-hosting.md` only, plus this plan. No code, no routes, no migrations
- [x] Cards affected identified — none: no page, route or permission is touched
- [x] Anything explicitly **out of scope** written down — it does **not** install the `ups-shutdown` watcher, which is still missing and is named as such; and it records nothing about the building's own supply, only what this machine experienced

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — all four skipped themselves on the docs-only diff, as CI's check job does. Run output, unedited:

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no database change, and nothing reads this file but people
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: nothing to apply

## 4. Functional checks

- [x] Happy path works end to end — the figures were read off the live Pi over SSH, not reasoned: `journalctl -u nut-monitor --since "2026-11-01"` returns exactly four lines, two on-battery and two on-line, giving 59 minutes on 2026-12-01 and 38 minutes on 2026-12-13
- [x] Data persists — the journal is persistent on this Pi (`/var/log/journal` exists) and reaches back to 2026-11-11, so those two are the complete set rather than what survived a reboot
- [ ] Create / edit / delete all exercised — n/a: a document
- [x] Empty state renders sensibly — the absence is itself recorded: `/var/log/ups-voltage.csv` and `/var/lib/ups-shutdown` do not exist and `ups-shutdown` is `inactive`, so the section says plainly that neither cut left a curve
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no logic

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a: a document in the repository, not a page | unchanged | unchanged |

- [x] Every login above tested — n/a: nothing in the app changes
- [x] A login that should not have access is blocked server-side — n/a: nothing in the app changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: nothing a shelter user does changes
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — n/a by nature; instead the surrounding document was re-read, and the new section sits between the watcher's "Is it working?" material and "Tuning it", where a reader looking for real-world behaviour will meet it
- [x] Any shared file touched — none; `docs/pi-hosting.md` is read by people, not by code
- [x] Nothing merged from `main` during `sync` was broken by this branch — it adds prose to one document

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no item. This is a measurement of the hosting, not work that closes anything
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — no new file, deliberately: the finding belongs beside the UPS material it corrects, and a separate decision file about two journal lines would be read by nobody. The existing `docs/decisions/2026-12-01-ups-shutdown-on-voltage.md` and `2026-12-01-ups-backstop-read.md` remain the reasoning
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. It is a note in a hosting document
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** This is the point of the change: the cut was *reported* as about four hours and the journal says 38 minutes, so the document records the timestamps and says in terms to take those over any recollection. Every figure in the new section came off the machine today

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — nothing is deployed from this PR
- [x] Deployed SHA matches the tested SHA — as above: no deploy

### On the deployed build

- [ ] Deployed to test — n/a: documents only
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documents only
- [x] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — the journal was read with `-o short-iso`, so every timestamp in the table carries its `+07:00` offset and the durations are differences within one zone. A reader cannot mistake them for UTC
- [ ] For a boundary or banding change, the assertions cover both edges — n/a: no threshold changes. The one threshold mentioned, the optimistic charge reading, is quoted from the existing 2026-12-01 record rather than re-derived
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates line in section 2 is the run's own output, and the journal command that produced the table is given in the document so anyone can repeat it
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — n/a: nothing is deployed
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the merge removes the section and nothing else; no schema, no deployed artifact and no runtime behaviour is involved. It would not un-learn the finding that `ups-shutdown` is still missing, which stands whatever happens to this file

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The 13 December cut was reported as ~4 hours; the journal says 38 minutes | fixed in the record: the document carries the measured figures and says to take timestamps over recollection |
| 2 | **worth attention** | `ups-shutdown` is still not installed, so neither real cut left a voltage curve, and the only backstop is NUT's own trigger on a charge reading known to be ~35 points optimistic | accepted here and named in the document; installing it is not this change's job |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Whether the building was out for about four hours while this supply came back after 38 minutes — only Lutan can say, and the document deliberately does not assert it | his own account |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to confirm whether the building's outage was longer than this supply's. He has said it seems shorter than he thought and that the explanation could be right, which is why the document records only what the machine experienced

Manual verification by: pending: Lutan to confirm the building's outage against the measured 38 minutes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature: this PR deploys nothing and carries no migration

Result: pass
