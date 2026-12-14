# Release handover — after 0.57.1

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-14-0-57-1.md` is what actually happened; this is the delta since the `0.57.0`
edition, and where the record already says something this cites it.

**`0.57.1` was a MINOR release that MAILED NOBODY**, on the instruction *"Let's do a minor release, no
email take note of test gaps"* — both halves of his one question in his first message. **25 PRs, six
notes, three migrations, and it cost him ONE touch**, against a target of two, because with no mail
there was no second decision to make.

## 1. RUN `--plan --secrets` BEFORE HANDING THE COMMAND OVER. A MANIFEST ENTRY IS NOT THE WORLD

**The one real finding of this release, and it was mine to make and nearly mine to miss.** #2386 added
`UAT_REFRESH_ACCESS_TOKEN` to the runtime manifest (`#uatrf` t8), so `--secrets` would carry it; the
cut plan therefore said in two places that the production command took `--secrets`. Running
`deploy.mjs --env production --plan --secrets` before the hand-over showed otherwise:

- **It exits 2.** Three Google OAuth secrets live only in `.env.local` (the deliberate dev-account
  fallthrough, `#rqv5c`), so `--secrets` also needs `--allow-dev-fallthrough`.
- **It would push `SEND_EMAIL_HOOK_SECRET` and `RESEND_API_KEY`**, which production deliberately holds
  **neither** of (23 secrets, read from the Worker on both sides of the deploy). That switches the
  `/api/auth/send-email` route on **as a side effect of a release nobody asked to do it.**

So the plain command went over and the token stayed absent at the deploy — its documented safe state,
in which the trigger does nothing.

**CORRECTED 2026-12-14, ~an hour after this was written: `#uatrf` t8 IS DONE, and nothing about it is
outstanding or his.** Lutan set it by hand himself — `wrangler secret put UAT_REFRESH_ACCESS_TOKEN
--env production`, the value read out of `.env.deploy.production` rather than typed. **Measured here, not
taken from the message that reported it:** the Worker now lists **24 secrets** with
`UAT_REFRESH_ACCESS_TOKEN` among them, and the auth-mail pair **still absent**, which is the whole point
— the hand-set secret carried the one name and nothing else. **The reasoning above stands and the
conclusion about this release stands** (the release itself carried nothing); only "t8 is not closed" has
expired. **Five tasks unblocked with it**, `#blimp` t35 and t39 and `#uatrf` t3, t6 and t10, so the first
real refresh is imminent and its evidence goes on t3 and t10.

**And the expected side effect, so nobody reads it as a fault: the Release tile on `/admin/status` is
now AMBER.** `wrangler secret put` makes a new Worker version from the same code with **no tag** —
`c98f4b4a`, source *Secret Change*, 100% at 09:47Z — so the tile says *"The Worker has no release tag"*
until the next deploy through `deploy.mjs`. The app still answers `0.57.1` at `7de6401cc` on both
endpoints; nothing was redeployed. This is `docs/decisions/2026-10-16-untagged-worker-stays-amber.md`
working as designed, and **the check cannot tell it from a deploy that skipped the script** — so if you
meet amber and nobody says they set a secret, ask who deployed.

- **`--plan` costs seconds and reads the world.** A manifest entry tells you what was intended; the plan
  tells you what would happen. **Run it on every release where anything about secrets has changed.**
- **The Backlog session checked all three parts against the manifest itself** rather than taking my word,
  and corrected its own earlier note to Lutan. That is the shape to copy for a cross-session claim.

## 2. ASK THE BACKLOG SESSION TO HOLD, AND THEN THE "main DID NOT MOVE" CLAIM IS TRUE

`0.57.0`'s record claimed `main` never moved and was wrong by seven minutes. **This release asked the
Backlog session to hold its merges into `main` before the hand-over, it confirmed in writing, and `main`
is still exactly `7de6401cc` from the cut's merge to the end of the upload** — checked with `git log`,
not asserted. The deploy's own post-build re-check agrees (`checkout still the one cleared`).

**The ask is cheap and it is what makes the claim checkable.** Tell that session when it may resume; it
had one commit waiting by then and synced on word.

## 3. THE DRY-RUN PREDICTION, WRITTEN DOWN AND RIGHT THIS TIME

`0.57.0` predicted five failures and got nine. **This release predicted NONE and got none** — the
dependency scan was empty, because no file created an object a later one read. Both predictions were
written into the cut plan before any run, which is the part that matters: **predict the kind, then read
the result against the prediction rather than against your expectations.**

**The two-scan destructive reading is now routine and found nothing:** top-level statements **and**
writes inside `do $$`. Three DO blocks across the three files, every one re-owning functions or
recreating `definer_all` on its own new tables, **and not one row written, rewritten or deleted
anywhere in the release.**

## 4. A POLICY MIGRATION IS MEASURED BY THE TWO CARD CHECKS, BEFORE AND AFTER

`0537` widens the Suppliers card's read and **narrows** its write (taking `contacts.directory` and
`merch.manage` off `suppliers_update_perm`, because a policy cannot limit columns). The before- and
after-pictures are **`card-grants-applied`** and **`card-cells-backed`** on production — clean on both
sides. They are card-shaped, which is what the card rule asks of any analysis, and they are the right
reading for a migration that changes which activities reach a table.

## 5. TEST GAPS: TWELVE ITEMS ARE LUTAN'S OWN EYES, AND THAI IS DOWN TO ONE NOTE

Of 24 plans changed: `check-test-plan.mjs --base aa8cc3ba5` **exit 0**, every unticked line reasoned, no
`Result: fail`. **35 items await a person and twelve are his.**

- **The two worth naming**, because he has already approved the change and only the looking is left:
  `clear-visit-cost` and `vet-bill-reentry`, both waiting on him seeing the bills, visits and Expenses
  figures on screen. **Nothing is blocked on them.**
- **Thai: ONE of six notes discloses unchecked Thai**, against 20 of 25 last release. Sixth release
  carrying the gap, but it is one note now. **No release can close it.**
- **The phantom harness warning is FIFTH release running** (`#tpres` t3): `expense-report-fix.md` names a
  `0539_…` file that exists under `supabase/harness/`, not `supabase/migrations/`. The plan is honest.
  **Do not "fix" it by narrowing the checker.**
- **`#rmaud` t10 cannot be closed by a release that sends nothing.** No release email has yet carried a
  shelter logo, and this release *published the note saying it does*. The next mailing release is the
  first that can prove it.

## 6. SMALL THINGS WORTH ONE LINE EACH

- **One `wrangler.jsonc` var changed, ending a twelve-release streak of none**: `UAT_REFRESH_PROJECT_REF`,
  applied **at the Worker deploy**, so `#flrwh`'s Pi-build shape could not occur. Read
  `check-wrangler-var-steps.mjs` rather than assuming the streak continues.
- **The `CF HIT` `0.57.0` saw on `lannacareforanimals.org` did not recur**: every host re-fetched
  `CF MISS` at 100,097 bytes.
- **All three clones' stylesheets are 100,097 bytes again, third release running** — but what means
  anything is *identical to the build* **within** a clone.
- **`audit:prod` is unchanged at 7 vulnerabilities (3 moderate, 4 high)**; `audit:register` exits 0 on the
  registered `glob` advisory (**12th**). **`terser` unassessed, third release.**
- **The test deploy printed the mail absence in its own words** — *no major release new to test (was
  0.57.0), so no email* — on all three environments. On a no-mail release that line is the cheap proof.
- **`sync-home-icons.mjs --env production` ran clean**: 624 images, **584 unchanged, 40 updated, 0
  created**. It is a page count and not a card count, as its own line says.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **Both production zones purge with no hand step and exit 0 — eighth release running.** Attached hosts on
  production are **two** (6th). `strip-baked-env` removed **23** on all four builds.
- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` / `cdeca9cbc4de`),
  unchanged; compare **within** an environment only.
- **All three databases read 540 applied / 0 pending**, and the two deployed ones were in the *same* state
  before the apply — second release running.
- **The six deferred notes carried unanswered for four cuts are now ANSWERED** in
  `docs/deferred-notes-settled.json`: three named steps `0.57.0` actually closed (its app PR, its move
  screen, its production deploy), three never owed a note. **Ten remain `waiting` and none is a release's
  to close.** The `since` field is a **commit**, not a date — do not advance it.

## 8. THE CODE-IDENTITY CHECK WAS NOT EXERCISED, FOR THE SIXTH TIME

All six builds came from `7de6401cc`. **No pair of SHAs to diff, so the property is satisfied trivially.**
`0.54.2` is the last real pass. **Do not report these six as evidence the check works.**

## 9. THE OLDEST GAPS

- **The `0.51.0` System status tiles are still unseen on production — FOURTEENTH release.**
- **The two auth-mail Worker secrets are still absent** (re-measured 2026-12-14 after the hand-set
  token: 24 secrets, neither of the pair among them) — and §1 is now the reason that matters: they are
  *in* `.env.deploy.production`, so the next `--secrets` deploy pushes them whether or not anyone decided
  to. They gate `auth-mail-hook`, `reset-link-real-flow` and `#lnkbr`.
- **142 notes across fifteen releases have never been read on `/releases`** (136 plus six).
- **No read-only check lists admins per shelter**, which `0.57.0`'s mail question needed, and
  **`check-translations-unlisted.mjs`'s multi-column blind spot is untouched** (no `_th` column in
  `0537`–`0539`).
