# Feature test plan — signin-link-deliverability

## Header

| | |
|---|---|
| Feature | Measure whether an emailed sign-in link arrives through our free relay, and decide build or do not build (#39ov2) |
| Backlog item | `docs/backlog.md` → **An emailed sign-in link** (`#39ov2`, left open and retitled: build is what remains) |
| Branch / worktree | `claude/signin-link-deliverability` @ `C:\Development\Animal_Shelter_signin-link-deliverability` |
| Dev server | not started — no UI surface in this PR |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | `01f959572` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a measured delivery reading, the relay and its free limits quoted, and a build verdict in `docs/decisions/2026-12-01-signin-link-deliverability.md`
- [x] Files/areas touched listed — the decision file and this plan; the `#39ov2` retitle went on the `backlog` branch (8793af2dc), because the tag guard cannot take a same-day re-stamp
- [x] Roles affected identified — none: no code changed
- [x] Anything explicitly **out of scope** written down — building the feature; any change to the Google or Microsoft provider configuration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` run, output read from a file — result line in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration; the staff record already holds the email the allow-list needs

## 4. Functional checks

- [x] Happy path works end to end — a real magic link sent from UAT through Resend reached a Gmail inbox, not spam, in about 3 seconds (2026-12-01 14:40:57 UTC)
- [ ] Delivery to the `lannacare.org` catch-all measured — pending: needs a UAT login on one lannacare.org address; creating one was refused by the session's safety check
- [ ] Delivery to an Outlook/Hotmail mailbox measured — pending: Lutan needs one Outlook.com or Hotmail mailbox of his own
- [ ] Data persists — n/a: nothing was saved; no code changed
- [ ] Every role tested — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: documentation only
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: verdict is build, so the item stays open with its title saying the build remains
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-signin-link-deliverability.md`
- [x] `README.md` still accurate — nothing it describes changed
- [ ] **Release notes.** — n/a: nothing a shelter user meets was built; this PR is a measurement and a decision
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — the Gmail reading is read back from the mailbox; the limits are quoted from Resend's and Supabase's own documentation

## 8. Pre-production gate

- [ ] Deploy steps — n/a: documentation only, nothing deploys

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, documentation only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: nothing to release

Result: pass
