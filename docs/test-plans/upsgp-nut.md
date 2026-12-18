# Feature test plan: upsgp-nut

## Header

| | |
|---|---|
| Feature | read-only audit of whether the Pi's NUT would shut it down; decision file, proof script, t1 ticked, t2 rewritten |
| Backlog item | `docs/backlog.md` → #upsgp t1 (done), t2 (unblocked, Lutan's) |
| Branch / worktree | `claude/upsgp-nut` @ `C:\Development\Animal_Shelter_upsgp-nut` |
| Carries a migration? | no |
| Tested at SHA | 73b2b7c6f |

## 1. Scope and risk

- [x] Change is described in one sentence: reads the Pi's UPS state and journal, records whether LB protects it, adds an unrun proof script
- [x] Files touched: one decision file, `scripts/pi/ups-prove-upsmon.sh`, `docs/backlog-tasks.json`, this plan
- [ ] Cards affected — n/a: no card, no page
- [x] Out of scope: `src/`, `supabase/`, changing anything on the Pi

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in
- [x] `node scripts/gates.mjs` ends with the line below, as printed

```
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration — n/a: no schema

## 4. Functional checks

- [x] Pi read over ssh: upsc, upsrw, strings on the driver, journal for 1 and 13 Dec; nothing changed
- [ ] Proof script run — pending: Lutan runs scripts/pi/ups-prove-upsmon.sh on the Pi; only `sh -n` was checked here
- [ ] Role access matrix — n/a: no UI surface

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [x] `check-backlog-tasks.mjs` passes

## 7. Documentation

- [x] t1 ticked and t2 rewritten in `docs/backlog-tasks.json`
- [x] Decision recorded in `docs/decisions/2026-12-18-ups-would-nut-shut-the-pi-down.md`
- [ ] README — n/a: not affected
- [ ] **Release notes.** n/a: nothing a shelter user would notice

## 8. Pre-production gate

- [ ] Pre-production gate — n/a: no deploy, no code

## Left for manual verification

| What | Why |
|---|---|
| Run the proof script on the Pi | needs a shell on the Pi; unrun by design |

Result: pass

Automated checks by: Claude  Date: 2026-12-18
Manual verification by: n/a: nothing to look at; the script run is listed above
