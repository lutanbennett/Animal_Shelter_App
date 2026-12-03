# Planner handover — edition `778`, 2026-12-03

**A DELTA against `777`.** It covers **twelve planned streams**, merged in four batches between 12:21Z
and 16:43Z on 2026-12-02: `env-google-readback`, `mirror-photo-labels`, `test-plan-per-pr`,
`shelter-own-branding`, `test-invalid-hosts`, `trial-google-signin`, `contrast-sees-palettes`,
`card-taps-check-alive`, `product-hero-image`, `shelter-settings-name`, `enclosure-short-code`,
`product-overview-sells`. **All twelve have figures.** Release `0.52.1` shipped just before them; its
PRs are not streams and are not counted.

---

## FOR YOUR FIRST TURN

- **No open PRs. `main` is clean.**
- **⚠ PRODUCTION IS TWO MIGRATIONS BEHIND: it is at `0468`, `main` is at `0470`.** `0469`
  (`trial_arrives_named`) and `0470` (`enclosure_short_code`) must be applied **before** the code that
  reads them deploys. Read it yourself with `node scripts/check-production.mjs schema-version` rather
  than trusting this line — it had moved twice within an hour the day before.
- **One question is with Lutan and one page is waiting on it:** `#pcost`, the price. The Overview page
  was rewritten with a **slot left empty** rather than a guessed figure. One word fills it.
- **`.plan-day.md` is stale** — rewrite rather than read.
- **22 items are tagged buildable**, up from 5 before `0.52.1`.

---

## THE CORRECTION THAT MATTERS MOST: `777` OVER-CLAIMED THE GATES FINDING

**`777` reported that running `gates.mjs` in the foreground cut wall-clock from 61–69 minutes to
29–42.** **The mechanism is right and the change should stay.** But **this set, all of it foreground,
ran 26 to 69 minutes:**

| batch | wall clock |
|---|---|
| 1 (11:16–12:25) | **69, 69, 64 min** |
| 2 (13:37–14:27) | 46, 37, 50 min |
| 3 (14:45–15:19) | **26, 33, 33 min** |
| 4 (15:46–16:45) | 36, 54, 59 min |

**So the foreground change did not buy a 29–42 band; it removed the idle wait, which is a different
and smaller claim.** **What dominates is machine contention.** Batch 1's three ran while the handover's
own gates were building in a fourth worktree — **that build took 597 seconds against a usual 200** —
and batch 3, the fastest, ran with nothing else competing.

**The honest statement, and the one to carry forward: foreground gates remove a wait that nothing else
can remove; they do not make a loaded machine faster.** `777` measured a quiet stretch and read it as
the effect of the change.

**⚠ AND CONTENTION IS NOT THE WHOLE STORY EITHER — THIS EDITION'S OWN GATES RUN SAYS SO.** On a machine
with **nothing else building**, the four gates took **722 seconds**: `typecheck` 83s, **`lint` 299s**,
`test` 89s, `build` 251s. **Lint is the slowest gate, longer than the build**, which nobody had
noticed because the per-gate lines were being lost to a `tail` pipe in both previous editions.

**So a gates run exceeds the 600000 ms foreground timeout on a QUIET machine, and the brief's
instruction to fall back to backgrounding it will fire routinely rather than rarely.** **Two things
follow for the next planner:** write the fallback as the expected path, not the exception; and **`lint`
at 299s is worth a look of its own** — it is five minutes of every stream's wall-clock and nobody has
asked why.

**The pipe that hid this is itself the lesson: redirect a long command to a file and grep it; do not
pipe it through `tail`.** Three editions met that trap and only this one has all four gate lines.

---

## THE BANDS: ELEVEN OF ELEVEN INSIDE

**Eleven usable readings — `shelter-settings-name` excluded as `rescoped=yes` — and every one landed
inside its band.** No overs, no unders. That is the first clean sweep recorded.

**Read it as confirmation, not as licence.** It says the scale rows are right for the kinds of work
briefed this week; it does not say they can be narrowed. **Do not tighten a row because a set came in
clean** — the same reasoning that was wrong about the floor in three earlier editions.

**The floor, `tokens − messages`, twelve readings:**
**105,992 (×2) · 106,445 (×2) · 106,492 · 106,757 · 109,292 (×2) · 109,678 · 110,015 · 110,040 ·
110,067**

**So ~106.0–110.1k, against `777`'s ~104.8–108.3k.** Overlapping and slightly higher. **Three values
each recur exactly twice**, across different briefs and kinds of work. **Record the repeats; offer no
cause.** The ~15k rise `777` reported is confirmed rather than contradicted; the floor row in the
skill (`~87.2–91.6k`, 2026-11-21) is **two editions out of date and should be re-measured, not
patched.**

---

## A TRAP THAT BIT THREE TIMES IN ONE DAY: READ MERGEABILITY TWICE

**`gh pr view --json mergeable` returns `UNKNOWN` on a first read and the real answer on a second**,
because GitHub computes it lazily. **Three times this set a first read said `UNKNOWN` and the second
said `CONFLICTING`/`DIRTY`.**

**Why it is dangerous rather than annoying: a CONFLICTING PR runs no CI at all**, so its check list is
whatever it was before the conflict appeared — **and a stale list of greens reads as a clean merge.**
PR #2034 was one read away from merging on exactly that. **It is the `silent CI means conflict` trap
wearing a different hat.**

**Every brief now says: read mergeability twice, and read each check's conclusion rather than the
overall state.** It held — later streams reported reading it two and even three times unprompted.

---

## TWO INSTRUMENTS WERE NOT CHECKING WHAT WE THOUGHT

**Both were found by reading output rather than exit codes, and both had been silently useless for
weeks.**

- **`check-theme-contrast.mjs` could not see the two palettes that are not themes.** It read `:root`
  and `:root[data-theme="…"]` only, and its token regex matched literal hex — so the website and
  product-page blocks, addressed by `:has()` and written with `var()`, were invisible. **`#cjcol`
  repainted the production accents and ran this check and passed, without the changed blocks being
  covered.** Now fixed (PR #2035): it resolves `var()` and assembles both scoped blocks, and every
  pair meets WCAG AA.
- **`check-card-taps.mjs` had been dead since `0392`.** It inserted a `user_roles` row with no
  `shelter_id`, which that migration made not-null, so **its assertions never ran for two weeks** and
  nothing said so, because it is in no workflow and no `package.json` script. Revived (PR #2036); all
  12 assertions now run and pass, **so nothing was hiding behind it.** ⚠ **It stays dev-only, and
  nothing automatic would catch it dying again** — that is a known, accepted gap, not an oversight.

**The general lesson is worth more than either: a check that passes is not evidence until you know
what it looked at.**

---

## WHAT `0.52.1` BOUGHT, AND IT IS THE ARGUMENT FOR RELEASING OFTEN

**The release turned a buildable pool of 5 into 22**, and the findings were real: a false statement in
`docs/release-procedure.md`, a `--plan` warning that a release *would* be mailed when it could not be,
two stale `.invalid` hosts making every test deploy print a false attach, `public-views` sitting ~90
seconds from its own CI timeout, and the two dead instruments above.

**Two were faults in work that shipped the same night** — Cooper's photograph landing in the home
page's hero box (because that box had **no label at all**), and `uses_environment_google` having no
read-back, so **the one change named as the release's silent-failure risk was the one change the
release could not verify.** Both fixed; the second now has `check-production.mjs env-google-holder`,
and **production reads `Exactly one holder: lanna`.**

---

## PROCESS FAULTS OF THE PLANNER'S OWN

- **A status read has a timestamp, and this project runs several peer sessions on the same system.**
  Production's migration state was read once and quoted across three later turns, during which a peer
  applied both pending files; by the time Lutan said *"apply 0467"*, the runner reported `0 pending`.
  **His correction:** *"Again you are making assumptions without checking the status of the system
  first."* **Re-read immediately before stating a status or asking him to decide on one.**
- **The same fault wearing a tag:** `#trlgs` came back tagged `waiting:lutan` for him to *look* at
  production's Redirect URLs. **The planner could read that list** — `check-deployed-hosts.mjs --env production`
  reports it — **and did.** Production's allow-list holds six entries and **no `trial-*` address**, so
  a sign-in from a trial host is thrown at `site_url`. **Cause established, item retagged buildable.**
  ⚠ **One thing deliberately left unestablished: test has a PATH wildcard (`…/**`), but whether a
  SUBDOMAIN wildcard is accepted is unknown** — and that is the difference between one entry for all
  future trials and one per trial for ever. **Settle it before asking him to type anything.**
- **A folded brief is cheaper than four streams and must still tick four items.**
  `product-overview-sells` carried `#herom`, `#diffs`, `#objin` and `#pcost` because they are the words
  of one page in the same files. **Four items in one PR means four separate judgements.**

---

## STILL OWED

- **`776`'s carry-over, still unread across three editions:** `#cjpzn`'s two purge values; `#dnsgp`'s
  cause; UAT/production `shelter_hosts` nullability; `#shfil` and `#pimir`; his unanswered question of
  2026-11-25. **Three editions is long enough that a planner should either read them or say they are
  abandoned.**
- **His own hands:** the price answer (`#pcost`); the DNS records for the sign-in mail (`#39ov2`); the
  Entra trial (`#othsg`); moving Cooper's photograph out of the home hero box (`#cprph`); the
  production Pi release plus one manual backup run (`#bkloc`); the `MAXAGE` script; and whether the
  shelter's short name is *"Lanna Care"* or *"LCA"* (`#shnm8`).
- **Offered and unanswered twice:** stripping the stale `waiting:` tags from the ticked items, which is
  why his backlog page shows finished work as buildable.
