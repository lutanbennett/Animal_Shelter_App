# Feature test plan — worker-source-maps

## Header

| | |
|---|---|
| Feature | Stop uploading the Worker's source map, which outgrew Cloudflare's 60 MiB limit and refused `0.61.1`'s deploys |
| Backlog item | none — found during the `0.61.1` release; fixed on Lutan's yes |
| Branch / worktree | `claude/worker-source-maps` @ `C:\Development\Animal_Shelter_cut-release-0-61-1` (the cut's worktree, reused) |
| Dev server | not started — deploy setting only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `e59c2e7bb` + this branch's commit |

## 1. Scope and risk

- [x] One sentence: `upload_source_maps` is `false` for all three Workers
- [x] Files listed — `wrangler.jsonc`, `scripts/worker-source-maps.test.mjs`, a decision file, this plan
- [x] Cards affected identified — none; no page, access or public change
- [x] Out of scope — the size of the Worker itself (48.0 of 64 MiB), named in the decision file

## 2. Automated gates

- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 17s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 162s
=== gates: test — npm test
=== gates: test exited 0 after 92s
=== gates: build — npm run build
=== gates: build exited 0 after 96s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] Wrangler reads the setting as `false` for test, UAT and production
- [ ] Cloudflare accepts the upload — pending: the test deploy straight after this merges

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: no screen changes

## 6. Regression

- [x] **Every fault leaves a test.** `scripts/worker-source-maps.test.mjs`: 3 of 3 fail without the setting, 3 of 3 pass with it

## 7. Documentation

- [x] Decision file `docs/decisions/2026-12-26-worker-source-maps-off.md`
- [ ] **Release notes.** — n/a: a deploy setting nobody using the app can see
- [x] Claims measured — sizes read from Wrangler's own output and from the map; limits read from Cloudflare's pages

## 8. Pre-production gate

- [ ] Deployed to test, UAT and production — deferred: release manager
- [x] Rollback position stated — remove the line; the deploy is then refused again

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | blocks deploys | source map 61,864 KiB against a 61,440 KiB limit | fixed here |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | n/a: nothing a person can look at | — |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-26

Manual verification by: n/a: a deploy setting; nothing for a person to look at

### Result

Result: pass
