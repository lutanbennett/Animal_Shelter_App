# The advisories nightly asks the register, not every high advisory

**Lutan, 2026-12-22**, shown three options for a nightly that had been red for two months: *"Move it to audit:register"*.

## What was wrong

`.github/workflows/advisories.yml` ran `npm run audit:prod` (`npm audit --omit=dev --audit-level=high`), which fails on **any** high advisory. CI's PR `audit` job runs `npm run audit:register`, which fails only on an advisory that is **not** on `docs/advisory-register.json`.

**They were the same command until 2026-10-28**, when #1055 moved the PR job onto the register (`docs/decisions/2026-10-28-advisory-register.md`). Nobody moved the nightly, and the workflow's own comment went on claiming *"Same command as ci.yml via `npm run audit:prod`"* — a sentence that was true when written and had quietly stopped being true.

**Measured 2026-12-22, at the `0.59.2` release:**

- The last **green** nightly was **2026-10-23**. Every run since failed: about **58 of them**.
- The entire red was `GHSA-5j98-mcp5-4vw2` (`glob`, high) — **registered on 2026-10-28, assessed unreachable**, with its own decision file — plus three moderates `npm audit`'s text output groups beneath the same `Severity: high` heading.
- The advisory is not a phantom: `@node-minify/core` pulls **glob 10.3.3**, inside the advisory's own `>=10.2.0 <10.5.0` range, which is exactly the build-time chain the register's reasoning names. The top-level `glob@13.0.6` is outside it.

**The cost was the signal, not the dependency.** The run fired identically every night whether or not anything new had appeared, so a genuinely new high advisory was indistinguishable from the standing red. `CLAUDE.md` already describes that failure for `test-plan` — *a red people are emailed about hourly is one they filter* — and here it landed on the **one notification designed to reach a human with no PR to stand on**.

## What changed

The nightly now runs `npm run audit:register`. Both automated paths ask one question again.

## What did NOT change, and why this is not the forbidden thing

`CLAUDE.md` says: *"Do not change `advisories.yml`, and do not change the PR job's `continue-on-error`, timeout or retry, to make the red go away."* **This is not that**, and the distinction is the whole decision:

- **The nightly still fails on purpose.** `audit-register.mjs` exits 1 on any unregistered high or critical, on a registered entry whose recorded `mustStayAbsent` reason has started matching again, and on a `reviewBy` that has passed. It exits 2 when npm gives no readable answer — a guard that cannot check does not pass.
- **Nothing was made non-blocking.** `continue-on-error` was not added here and was not touched on the PR job.
- **No advisory was silenced.** The register is the thing a person maintains: every entry needs a decision file, a reason in checkable terms, and a review date.
- **`npm run audit:prod` is unchanged**, and the release step in `docs/release-procedure.md` still uses it, so a release manager still sees the raw list.

**The two paths still disagree about one thing, deliberately**: the PR job is `continue-on-error: true` because a red there would stand on a change that did not cause it; the nightly has no PR to stand on and is allowed to fail, which is the only notification that reaches a person. That reasoning (`docs/decisions/2026-10-02-scheduled-audit-fails-on-purpose.md`) is untouched — **what was wrong was never the failing, it was what it was failing about.**

## How it was proved

Not by reasoning that the script would run. `advisories.yml` has `workflow_dispatch`, so the workflow was **dispatched on this branch before the PR was opened** and its result read. The job does checkout and `setup-node` and then the command — **no `npm ci`** — so the thing worth proving is that `audit-register.mjs` needs no `node_modules`: it imports only node builtins (`child_process`, `fs`, `path`), its `walk()` skips `node_modules`, and `npm audit` answers from the lockfile. The dispatched run is the evidence; the import list is only why it was expected to work.

**Run 50981902304, on `claude/advisories-nightly-register`, 2026-12-22: completed success.** It printed

```
note: GHSA-5j98-mcp5-4vw2: no build present, so "the built Worker bundle (checked only when a build is
present; reported as not checked otherwise)" was not checked.
registered: GHSA-5j98-mcp5-4vw2 (glob, high) glob CLI: Command injection via -c/--cmd executes matches
with shell:true
audit-register: 1 high/critical advisory, all registered and still unreachable.
```

**That `note:` is the one limitation, and it is not new to this change.** One of the register entry's `mustStayAbsent` patterns reads the built Worker bundle, which needs a build; the job does not build, so the script says the pattern was **not checked** rather than passing it silently. **CI's own `audit` job does checkout and `setup-node` and no `npm ci` or build either**, so it has always printed the same note — the nightly is now exactly as strong as the PR job, which is what "asks the same question" is supposed to mean. **Do not add a build to either to close it:** the pattern that matters most (anything invoking the `glob` binary) is read from the repository and *was* checked, and a five-minute job that builds OpenNext to check one grep is not a trade worth making. If that bundle check ever becomes the one that matters, it belongs in the release step, which runs on a real build.

**One difference remains between the two, deliberately.** CI wraps the command in a 90-second timeout with one retry and downgrades "could not reach the registry" to a warning, because a registry hang once consumed a whole job (#836). The nightly has no such wrapper: a hang or an unreadable answer fails it. That is right for a run whose only job is to tell a person something, and `CLAUDE.md` forbids adding a timeout or retry here to make a red go away.

## What to watch

- **A green nightly now means "nothing unregistered", not "nothing vulnerable".** The moderates are still there and still reported by `audit:prod` at release time.
- **`GHSA-5j98-mcp5-4vw2`'s entry expires `2027-01-28`.** On that date the nightly goes red again, correctly, until someone re-assesses it. That is the register working, not a regression.
- **If a future session finds this workflow running `audit:prod` again**, it was reverted rather than reconsidered: say so rather than assuming the revert was intended.
