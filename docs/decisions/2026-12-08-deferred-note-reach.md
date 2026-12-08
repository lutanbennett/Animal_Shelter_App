# A deferred release note stays listed until somebody answers it (#dfnrg)

`check-deferred-notes.mjs` read only the plans changed since the newest release, so a step that closed
one release later was never looked at again.

## The shape

- It now also re-reads **may owe** plans from before that range, back to a fixed `since` (the 0.53.0 cut)
  in `docs/deferred-notes-settled.json`.
- A plan leaves the list when its release-notes line is ticked, or it is put under `settled` (nothing owed).
- `waiting` (a step known to be open) is listed apart, one line each, and does not make the cut refuse.
- Unanswered carried plans count with in-range candidates in `cut-release.mjs`'s existing refusal. The check
  itself still prints and exits 0.
- Release records' own plans are skipped, as cuts' plans already were.

**Why this does not just move the problem.** Widening the range alone lists 368 plans across history. Here the
list holds only what nobody has answered, and each answer is given once. The cost: a future "never owed" plan
whose wording looks like a deferral needs one `settled` line at the following cut. The weak spot: `waiting` is
a person's claim; nothing detects the step closing, so it is asked at every cut.

**Not swept:** anything before 0.53.0.

## The two notes

- **shelter-leave-export: written**, Admin only (the product console). 0495 and the Pi update closed and a real
  production request completed on `trial-1`. Nobody has reported pressing the production download buttons; they
  were driven on dev with a made-up export.
- **trial-host-actions: not written.** The release manager settled it as stale on 2026-12-07 (in `#dfnrg`'s own
  text): #2085 changed a host-matching rule only, and 0.54.0 already told Admin about the trial console.

## Left listed on purpose

`auth-mail-hook`: the backlog (`#snam2`) records the Send Email hook as since enabled, so its note may now be
owed. Not checked here, so it stays under "carried" for the next cut.
