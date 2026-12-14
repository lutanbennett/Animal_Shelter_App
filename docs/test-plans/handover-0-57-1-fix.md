# Feature test plan

## Header

| | |
|---|---|
| Feature | Correct the `0.57.1` handover: `#uatrf` t8 is DONE, the Worker holds 24 secrets, and the Release tile is expectedly amber |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8) |
| Branch / worktree | `claude/handover-0-57-1-fix` @ `C:\Development\Animal_Shelter_handover-0-57-1-fix` |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch, branched from `origin/main` at `7ee83926f` |

## 1. Scope and risk

- [x] Change is described in one sentence — mark §1 of `docs/release-handover.md` corrected in place: `#uatrf` t8 is done, the token is on the Worker, and the untagged Worker version it created is expected
- [x] Files/areas touched listed — `docs/release-handover.md` and this plan. No code, no schema, no migration
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **`docs/releases/2026-12-14-0-57-1.md` is deliberately NOT edited.** A record says what was true at the release and it was: 23 secrets on both sides, the token absent, nothing carried by the deploy. That is history and correcting it would make it false. **Only the handover is read forward**, which is why only the handover is corrected. Also out of scope: pushing anything, redeploying to clear the amber tile, and the auth-mail pair

## 2. Automated gates

- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.57.1*, unchanged by this edit
- [x] `node scripts/check-test-plan.mjs --base origin/main` — **exit 0** on this plan
- [ ] `node scripts/gates.mjs` — n/a: **documents only.** `check-docs-only.mjs` decides the same for CI, so the heavy jobs skip (paperwork rule 1)
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies; **`audit` will show `skipped`**, which is not a pass

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration

## 4. Measurements

- [x] **The correction was MEASURED here, not taken from the session that reported it** — `wrangler secret list --env production` reads **24 secrets** with `UAT_REFRESH_ACCESS_TOKEN` among them, where the same command read **23 without it** on both sides of the release deploy
- [x] **The auth-mail pair is still absent in the same reading**, which is the point: the hand-set secret carried one name and not the two that `--secrets` would have pushed. That is the §1 reasoning confirmed rather than overturned
- [x] **The untagged version is read from Cloudflare** — `wrangler deployments list --env production` shows `c98f4b4a`, source *Secret Change*, tag `-`, 100% at 2026-12-14T09:47:18Z
- [x] **Nothing was redeployed**: `/api/version` still answers `0.57.1` at `7de6401cc` and `/api/releases/current` agrees, so the amber tile is about the tag and not about what is running

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The correction is marked in place, with its date**, rather than rewritten over — a reader meeting the original sentence in a quote or an older copy needs to see which way it went (`CLAUDE.md`, *Answering a decision on a backlog item*)

## 6. Regression

- [x] `check-release-handover.mjs` still passes and the handover still names `0.57.1`
- [x] The handover is still inside its ceiling — **142 lines**, under 150
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan and the corrected handover are the documentation
- [ ] `docs/decisions/` entry — n/a: no design choice. The facts belong to `#uatrf` t8, where the Backlog session has recorded them
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: release paperwork; no shelter user or Admin sees a handover
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA / deployed SHA / deployed to test / smoke-tested — n/a: this PR deploys nothing
- [ ] Release mail expected — n/a: no release is cut by this PR
- [ ] New secret or env var — n/a: **this PR sets none.** It records that Lutan set one
- [ ] Migration ordering — n/a: no migration
- [x] **Rollback position stated**: reverting this PR restores a handover sentence that is now false. It changes nothing that runs

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **The handover said `#uatrf` t8 was outstanding and Lutan's, and within the hour it was done** | `docs/release-handover.md` §1 | **Corrected in place with its date and its measurement.** The next planner reading it would otherwise chase a finished job or hold `#uatrf` open on it |
| 2 | **The Release tile on `/admin/status` is amber and no document said it would be** | production's console | **Named here rather than left to surprise someone.** A hand-set secret makes an untagged Worker version; the tile cannot tell that from a deploy that skipped `deploy.mjs`, so the handover now says to ask who deployed |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| **The first real UAT refresh** — ticks taken, any table UAT refused, and UAT's logins, roles, host and Drive connection afterwards | Lutan, on `#uatrf` t3 and t10 | The trigger fires at 7, 22, 37 and 52 past; nothing had run while the token was absent, so the first run is the evidence and it has not happened yet |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-14

### Manual verification

Manual verification by: pending: the first real UAT refresh above, which is `#uatrf` t3 and t10 and not this PR's to close. **Only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
