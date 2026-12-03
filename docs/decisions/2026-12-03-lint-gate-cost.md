# Where the lint gate's 299 seconds go (`#lntgt`)

**2026-12-03.** The question: `lint` was 299 s of a 722 s gates run (handover edition `778`, 2026-12-02,
quiet machine). Nobody had asked why.

## The finding: `npm run lint` is not just ESLint

`package.json`'s `lint` script is `eslint` followed by **23 `check-*.mjs` scripts**, chained with `&&`.
The gate's time is the sum of the two halves, and the larger half was not ESLint.

Method: each command in the script timed on its own with `spawnSync` (`Date.now()` either side), run
one after another; ESLint's own `TIMING=1` for the per-rule table. i7-8565U, 4 real cores, two other
streams (ports 3005, 3006) live and compiling, so **the wall-clock figures are loaded readings and the
two ESLint-versus-script shares are the part to trust**, not the absolute seconds.

| Part | Time | Share of the 299 s |
|---|---:|---:|
| `check-migration-grants.mjs` | **182 s** | ~61% |
| ESLint (sum of rule time, `TIMING=1`; plus start-up) | ~82 s rule time | ~28% (rest ~35 s is not accounted for separately: config load, parse, cold node) |
| the other 22 check scripts together | ~25 s | ~8% |

(182 + 82 + 25 = 289 against the 299 s measured the day before, on a different load: they agree.)

## What was changed: `check-migration-grants.mjs`, 182 s to 2 s

For each of ~398 migrations it called `functionsBefore(n)` and `viewsBefore(n)`, which **re-read,
re-stripped and re-scanned every earlier migration file** (475 files): ~190,000 file scans to answer a
question whose answer only grows by one file at a time. Fixed by scanning each file once, lazily, keeping
the names each file defines, and building the "before n" sets from that. The checks themselves are
untouched.

- Measured after: **2 s** (loaded machine), same output `migration grants: ok (398 file(s) checked)`.
- Still catches what it caught: a scratch migration creating a table with no grant and no RLS exits 1
  with both findings (run 2026-12-03, file kept out of the repo).
- A first attempt memoising only the strip step gave 182 s to 125 s: the strip was not the main cost,
  the repeated regex scans were. Recorded so it is not tried again.

## ESLint: where its ~82 s goes (not changed here)

`TIMING=1` rule table (2026-12-03, same loaded machine; relative shares are the reading):

| Rule | Time | Share |
|---|---:|---:|
| `react-hooks/static-components` | 63.7 s | **77.8%** |
| `@typescript-eslint/no-unused-vars` | 4.9 s | 6.0% |
| `react-hooks/rules-of-hooks` | 3.4 s | 4.1% |
| everything else | ~10 s | ~12% |

- **No type-aware rules** are configured (`eslint.config.mjs` is `eslint-config-next` core-web-vitals +
  typescript, no `parserOptions.project`). Ruled out 2026-12-03 by reading the config.
- **No `--cache`.** `.gitignore` has no `.eslintcache`. Not added: see below.
- Scope: `.next`, `.open-next`, `.wrangler`, `.claude` are already ignored. ESLint also lints
  `scripts/` and root files, not only `src/`.
- **One rule is 78% of ESLint's rule time.** It comes in with the React Compiler rules in
  `eslint-plugin-react-hooks`. Turning it off would reduce cover (it flags components created inside
  components), so **it is not changed here**: that is a decision for Lutan. Recommended: ask what it has
  caught in the last month; if the answer is nothing, run it as a separate non-blocking job.
- `--cache` would help a local rerun (it is keyed on file content and config, so a stale cache cannot
  hide a changed file) but **not CI**, which starts with no cache unless a step restores one. **CI
  workflows are not changed in this PR**; if CI should restore `.eslintcache`, that is its own change.
  Not added locally because a worktree's first run, which is the common case here (every stream is a
  new worktree), gets nothing from it.

## After

Full `node scripts/gates.mjs` on this branch (2026-12-03, same loaded machine, two other streams live): `lint exited 0 after 102s` (was 299 s), `test exited 0 after 43s`. Typecheck and build were skipped by the new scoping (#gtsco), so only lint and test were measured. One loaded reading, not a bracketed benchmark; the quiet-machine figure is still to be taken.

## Left for the planner (not filed here)

1. ESLint `react-hooks/static-components`: 64 s of rule time; decision for Lutan (above).
2. CI `.eslintcache` restore (workflow change; modest gain).
3. `build` at 251 s on 190 pages is a separate question, not looked at.
