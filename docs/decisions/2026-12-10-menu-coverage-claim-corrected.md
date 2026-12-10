# 2026-12-10 — `CLAUDE.md`'s claim about its own instruments corrected; Lutan's planning rule written down (`#mcvst`)

## What the document said
"All analysis is by CARD" said `check-menu-coverage.mjs` "says in its own first line 'which pages would
become unreachable for each non-Admin role' and loops over roles", that "most of `check-production.mjs`
is keyed on roles the same way", and that making them card-shaped "is its own backlog item".

## What the scripts say (opened 2026-12-10)
- `check-menu-coverage.mjs` first line: "Menu coverage, asked of CARDS: which pages can a login holding
  EXACTLY ONE card (and nothing else) reach". It takes `--card=<key>`; `--roles` is opt-in, DEV only,
  "transient context". Card-shaped since 2026-10-28 (#1047 / #1054 / #1058, ticked as `#wzukp`). No backlog work remains.
- `check-production.mjs` is a thin runner over `scripts/lib/readonly-checks.mjs`. Measured: **29 checks, 7
  role-keyed** (`role-cells`, `role-cards`, `role-cards-coverage`, `cards-union`, `fault-residents-lifecycle`,
  `fault-clinic-visit-save`, `doctor-cells`); six of the seven label themselves TRANSIENT CONTEXT, the
  seventh (`doctor-cells`) is the deliberate test-role probe. Card-shaped replacements exist for the rest.
  So "most keyed on roles" was false too. Nothing to file: no role-keyed check is presented as a finding.
- Cost of the stale line: PR #2234 shipped "check-menu-coverage.mjs is still per role" in its body.

## The rule itself is untouched
Only the instrument claim changed. The test, worked example, two permitted places for roles and the
reachability caveat are Lutan's and were not edited.

## New planning rule (`.claude/skills/plan-day/SKILL.md`, "HIS DECISIONS")
Lutan, 2026-12-10: work straight down the priorities list; for every number skipped, say why. Sequencing
is a legitimate reason and goes back to him to reprioritise; the planner never quietly re-orders. Why: a
plan that day ordered batches by file collision, overriding his ranking, and he had to ask "How does this
align to the customer priorities?". To keep SKILL.md capped, the superseded auto-start readings moved to
`reference.md`; no rule was deleted.
