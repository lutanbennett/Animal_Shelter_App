# The deploy re-asserts the checkout between the build and the upload

**2026-12-06.** `scripts/deploy.mjs`'s clean-main guard runs **once**, and the OpenNext build after it
takes about ten minutes. Nothing looked again before the upload, so that window **failed open**.

## Why it was found, and why the loud half was the less important one

During `0.54.0`'s production deploy, Lutan's first press was **refused**:

```
deploy: production deploys only from a clean, pushed main:
  - main and origin/main differ (0 behind / 1 ahead)
```

The main checkout is shared: the backlog chat merges `backlog` into `main` in it every few minutes, and
each merge leaves `main` one commit ahead for the **~9 seconds** before the `post-merge` hook's push
lands — measured from `origin/main`'s reflog, merge at 12:36:10 and push at 12:36:19. His press fell
inside one of those windows. Nothing was built, uploaded or mailed.
*(SUPERSEDED 2026-12-07 as to the cause: it is **any stream's merge**, not the backlog chat's alone. See the correction below.)*

**CORRECTED 2026-12-06, by the proof run itself: that attribution is too narrow, and the error made the
race look rarer than it is.** The control deploy refused at the opening guard for the same reason with the
backlog session provably holding its merges — `main and origin/main differ (1 behind / 0 ahead)` — because
the `adopter-account-record` stream merged its own PR on green while the first deploy was building. **Any
stream merging moves `origin/main`**, and merge-on-green means every stream does so unprompted, so the
shared main checkout is out of step several times an hour rather than for ~9 seconds every few minutes.
Two consequences: a deploy from this checkout is far likelier to meet the refusal than the paragraph above
implies, and **asking only the backlog session to hold is not sufficient** — it is necessary, because that
session is the one that merges on a timer, but it cannot close the window on its own.

**That race fails closed, which is exactly why it was the one anybody noticed.** It costs a retry. The
same cause has a second form with the opposite polarity: **a commit or merge landing during the
ten-minute build changes the tree under the bundle about to be uploaded, and the opening guard has
already run.** A refusal is a good outcome; a silent wrong build is not, and only the second can reach
production. The ranking in this paragraph is the backlog session's, argued against an earlier draft of
mine that had them the other way round — it was right.

## The proof method, its residual risk, and the recovery (added 2026-12-07)

The negative run in `docs/test-plans/deploy-build-window.md` (section 7) dirtied the tracked `README.md`
on purpose while a guarded UAT deploy was building. The method was not committed as a script, so this is
its write-up for whoever repeats it.

- **Residual risk.** The restore lives only in the proving script's `exit` handler. A script that is killed
  leaves `README.md` dirty, and the next guarded deploy from that checkout refuses for a reason nobody can
  attribute: it looks exactly like a real condition.
- **Recovery,** in the checkout the proof ran in: `git checkout -- README.md`. Check `git diff README.md`
  first, so that only the proof's own change is thrown away.
- **Run it only when no deploy is live, and only a live process says so.** Look for `deploy.mjs` (and the
  `next build` under it) in the process list:
  `Get-CimInstance Win32_Process -Filter "name='node.exe'" | Where-Object CommandLine -match 'deploy.mjs|next.+build' | Select-Object ProcessId, CommandLine`.
  **A session's idle flag does not say it.** `idle` means the session is not mid-turn, and a session waiting
  on a background build reports the same word. Reverting during a live proof leaves the tree clean when the
  re-check asks, which is a false pass on the very fault the run exists to catch.

## What was added

`scripts/lib/checkout-guard.mjs`'s `checkoutChangedProblems()`, asked in `deploy.mjs` **after the build
and before anything leaves the machine** — before the secret push as well as the upload, and under
`--skip-build` too, because that reuses a bundle while the window is still open.

- The opening guard now records the commit it cleared (`approvedHead`), set **after** its own `bail`, so
  a refused deploy records nothing. `null` on an unguarded environment, where nothing was ever cleared
  and the re-check therefore says nothing.
- A moved `HEAD` and a newly dirty tree are **both hard failures**, reported together, with the dirty
  files listed so a false positive would be diagnosable in one read.
- **`git` failing to answer is its own message**, not a false *"HEAD moved"*. The two have different
  causes and different fixes, and being told the wrong one costs the operator the ten minutes they just
  lost.
- **No override flag.** An escape hatch here would be pressed exactly when it matters.

## Two things deliberately not done the obvious way

**It is not in `release-guards.mjs`.** That file is shared with the Pi's `guard-release.mjs`, which has
no business knowing the deploy machine's git state (`2026-11-08-guard-release-asserts.md`). A separate
lib also keeps `check-release-guards.mjs`'s docstring true.

**`--ref` was not reused, and is not superseded by this.** It answers a different question — *is this
build from the commit the release names?* — where the re-check asks *has the checkout moved since the
guard?* A deploy passing no ref gets no answer from `--ref` at all, which is every production release.
What did change: **`--ref` with a mismatch is now fatal instead of a warning.** It had been a warning,
which is how a `0.42.0` test deploy built the wrong commit and said so in a line that scrolled past; if
the operator names a ref, naming the wrong one is a mistake to stop on.

## What is proved, and what the proof could not be

- `scripts/checkout-guard.test.mjs`, nine cases, in the gates and in CI.
- **The happy path is safe empirically, not by reasoning about `.gitignore`:** `git status --porcelain`
  was read in the main checkout *immediately after* `0.54.0`'s real production build and deploy and was
  **empty**. A post-build dirty check therefore cannot refuse a normal deploy. That is the expensive
  failure mode for a guard like this and it is measured, on a real build, not argued.
- **Both placement assertions were proved to fail when violated**, by moving the block after the upload
  and by moving the `approvedHead` assignment above the guard — a placement test that cannot fail is a
  false assurance. **Two earlier attempts at that proof silently did nothing** (one matched the wrong of
  two `if (pushSecrets) {` occurrences, one printed success unconditionally without checking the edit
  applied), and both looked exactly like the test passing on a broken file. **Verify the edit landed
  before believing the test result.**
- **What a unit test cannot show is the wiring on a real run.** A guarded deploy only runs from `main`,
  so it cannot be exercised from a feature branch, and `--plan` stops before the build. The real-run
  proof is a UAT deploy (guarded, and Claude's since `2026-11-28`) with the checkout moved mid-build —
  taken after this merged, and `#syncr` is not ticked until it passes.
