# Feature test plan

## Header

| | |
|---|---|
| Feature | Production proof of sign-in on a trial shelter's host |
| Backlog item | `docs/backlog.md` → `#trlgs` |
| Branch / worktree | `claude/trial-signin-proof` @ `C:\Development\Animal_Shelter_trial-signin-proof` |
| Dev server | none: the proof is against production |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | b5772ce84 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: record the proof and tick `#trlgs`
- [x] Files/areas touched listed: `docs/` only (backlog, one decision, this plan)
- [x] Cards affected identified: none; the pages tested are signed-out
- [x] Anything explicitly **out of scope** written down: completing a Google sign-in, `src/app/login/**`, `#sndpt`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` — n/a: documents only, so the script skipped all four on purpose; its output is below
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on `trial-1` the refused sign-in shows the wrong-email-or-password message, and Continue with Google reaches `accounts.google.com`
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state — n/a: no list
- [x] Invalid input is rejected with a readable message: unknown address, password sent empty
- [ ] Boundary cases — n/a: no code changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `trial-1` `/login` | form, refusal message, Google's page | pass |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no code changed
- [ ] Manual updated — n/a: no behaviour changed
- [ ] Translatable strings — n/a: no strings changed
- [ ] Mobile viewport — n/a: no layout changed
- [ ] Browser console clean — n/a: no code changed, console not captured
- [ ] Network clean — n/a: no code changed; the page's answer was the evidence

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared files — n/a: none touched but the backlog
- [x] Nothing merged from `main` during `sync` was broken by this branch: it was already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added in `docs/decisions/2026-12-08-trial-signin-proof.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the fix shipped in an earlier release and a proof changes nothing a user sees
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured, not reasoned

## 8. Pre-production gate

- [ ] Deploy, deploy-safety, migration ordering and rollback — n/a: documents only, nothing to deploy

## Defects found

None.

## Left for manual verification

None. Completing a Google sign-in was not part of this item.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR itself
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
