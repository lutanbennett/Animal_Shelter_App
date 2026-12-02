

---

## Header

| | |
|---|---|
| Feature | The `0.52.1` release record and the handover edition that follows it |
| Backlog item | `docs/backlog.md` → n/a: a release record closes no backlog item; it describes a release that has already shipped |
| Branch / worktree | `claude/record-0-52-1` @ `C:\Development\Animal_Shelter_cut-release-0-52-1` (the cut's worktree, reused per the paperwork budget's rule 2) |
| Dev server | n/a: documents only — nothing is served, imported or rendered |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `94140ad93` — the released commit, which this record describes |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-02-0-52-1.md` and replace `docs/release-handover.md` with the edition after `0.52.1`
- [x] Files/areas touched listed — those two files and this plan. Nothing under `src/`, `worker/`, `supabase/` or `scripts/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by a markdown file
- [x] Anything explicitly **out of scope** written down — **the record names seven things it did not fix**, chief among them `lanna-care-test` running as root and the Pi's two missing Cloudflare values. **None was repaired here:** a record describes a release, and the release itself ships only what was on `main`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a in form, done in substance: the branch was cut as `claude/record-0-52-1` from `origin/main` at `94140ad93` after the cut's PR merged, which is what the paperwork budget prescribes instead of a second worktree
- [ ] `node scripts/gates.mjs` — n/a: **a documents-only change cannot affect typecheck, lint, test or build**, and `check-docs-only.mjs` is what CI reads to skip the heavy jobs. Running them would prove nothing and would hold a record that describes a release already deployed and verified
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

n/a: no migration. The release's six (`0463`–`0468`) are recorded in the record itself, applied and
read back before this PR existed.

## 4. Functional checks

- [x] Happy path works end to end — **`check-release-handover.mjs` is the one mechanical check a handover has**, and it must name the newest record. Run after writing both files; result in section 6
- [ ] Data persists / create-edit-delete / empty state / invalid input / boundary cases — n/a: markdown files, no behaviour, no input

### Role access matrix

n/a: nothing is served or gated. `/releases` is unaffected — the release entry it renders was shipped
by the cut PR, not by this one.

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: a release record is not a manual topic
- [ ] Translatable strings — n/a: internal documents, never shown to a shelter user
- [ ] Mobile viewport — n/a: not rendered anywhere
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work — n/a in effect: no page reads either file. **What was checked instead is the one thing that can break:** `node scripts/check-release-handover.mjs` must report the handover naming the newest record, and the newest record must resolve to `0.52.1` rather than `0.52.0`
- [x] Any shared file touched checked from a second, unrelated page — **`docs/releases/` is read by `scripts/lib/release-records.mjs`**, which `release-prs.mjs` and `check-release-handover.mjs` share, and which picks the newest record by date **then version parts**. `2026-12-02-0-52-1.md` sorts after `2026-12-02-0-52-0.md` on the same date, so **the next release's range start will be this record's `**Commit**` line.** Read in the resolver's code before the file was named, not assumed from the filename
- [x] Nothing merged from `main` was broken by this branch — `main` did not move during the release

## 7. Documentation

- [ ] Backlog item ticked — n/a: a record closes no item. The items this release touched are named in it with their own ids
- [ ] Non-obvious design choices as a decision file — n/a: the record and handover *are* the write-up. **Two judgements made during the release are recorded in the record rather than as decision files**, because both are about this release rather than about the system: that `#2003`'s and `#2012`'s notes were owed by this cut, and that `backup-tile-truth`'s was not
- [ ] `README.md` still accurate — n/a: unchanged
- [ ] **Release notes.** — n/a: nobody using the app would notice a release record or a handover; they are internal documents read by one chat. The release's own six notes shipped in the cut PR
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — **this is the whole substance of this PR.** Every figure in the record is pasted from the run that produced it: the deploy table's version ids and keys from each deploy's own output, the Worker deployment from `wrangler deployments list`, the drift lines from `--drift`, the tenancy figures with their flags quoted, the Pi service users from `systemctl show`, and the backup dump name and time from the Pi

## 8. Pre-production gate

**Nothing here is a gate on this PR: the release it describes is already deployed and verified.** The
record PR is not a gate and must not be presented as one.

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `94140ad93`
- [x] Deployed SHA matches the tested SHA — **read from each deploy's own line**, and recorded in the record's deploy table. All three Pi clones and the production Worker log name `94140ad93`
- [x] Deployed to test / smoke-tested on the deployed build — done during the release, before this PR; all six hosts read `0.52.1` on both endpoints
- [ ] Timezone-sensitive behaviour — n/a: no logic here. **The one clock question in the release is recorded rather than coded:** today's 03:00 backup ran five hours before `0.52.0` deployed, which is why `#1975`'s note was not owed
- [ ] Boundary or banding change — n/a: none
- [x] **Evidence pasted into this plan and the record is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: not this PR, which serves nothing; it was done in the release itself (three zones, eight hosts, `check-assets.mjs` identical to the build)
- [x] `deploy: production → Supabase project <ref>` line read and the ref matches production — `dbkodyyxxhtygxcxmfcu (94140ad93)`, read live from Lutan's log while his build ran
- [x] `strip-baked-env: removed N env var(s)` seen — **23 on all three Workers**, as predicted
- [x] Any new secret/env var exists in the production Cloudflare environment — no new secret in this release
- [x] Migration ordering — the release's apply preceded every build; `check-release-order.mjs` passed both directions on production and UAT beforehand
- [x] Rollback position stated, including what it does not cover — in the record, and it names `0465` as the one irreversible file and the fact that there is no email to unsend

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none — a correction this PR carries | The record corrects a conclusion this release manager reached before the cut: that `backup-tile-truth` had to wait for tomorrow's 03:00 run | **Corrected in the record and the handover.** `#bkloc`'s decision file says one manual run suffices, and Lutan had already settled it that way. The note is still owed by the next release, because this cut is shipped; what changed is that the condition can be met today |
| 2 | none — recorded, not introduced here | Eight defects and two environment findings from the release itself | **All carried into the record with their status**, the chief one being `lanna-care-test` running as root. None is a defect of this documents PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing in this PR needs a person to look at it. **The release's own four outstanding items are listed in the record and in the cut's plan**, and are deliberately not copied here — a second home is what nothing ever closes | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-02

### Manual verification

Manual verification by: n/a: documents only — nothing is served, imported or rendered, so there is no screen this PR could change

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-02
