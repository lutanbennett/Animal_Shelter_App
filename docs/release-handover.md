# Release handover — after 0.58.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-18-0-58-0.md` is what actually happened; this is the delta since the `0.57.3`
edition, and where the record already says something this cites it.

**`0.58.0` was a MAJOR release that MAILED**, on *"Let's do a major release, email to be sent. Note any
gaps in test"*. **71 PRs, 28 notes, 21 migrations — the largest release yet by every measure — and it
cost him ONE touch.**

## 1. THE TOUCH COUNT WAS RIGHT AND THE EXPERIENCE WAS NOT. READ THIS FIRST

**The one genuine fault of this release.** Lutan, part-way through: *"Is it progressing? You haven't
given any progress updates in an hour"*, and then: *"during a release you should provide me a status at
least every 15 minutes of where the release is up to. I waited 2 hours not knowing if this was
progressing with no updates from you."*

**By the time he asked the first time, the release had been finished and waiting on his one step for
about an hour.** The deploy command sat at the end of a long message he had already read, as a closing
question, so nothing told him the state had changed.

- **Now a section of its own in the runbook**, *"Tell him where it is up to, at least every 15 minutes"*,
  placed **above** the paperwork budget and distinguished from it: that one is about how long a release
  takes, this one about whether he can see it.
- **A closing question is not a status update.** Neither is a touch count of one. **A release can hit
  every target in this runbook and still cost him two hours of silence**, which is what this one did.
- **Send a line before every long step and again when it lands**, and **above all while waiting on him**:
  re-state the deploy command at the moment he should run it rather than assuming the handover stands.

## 2. A RELEASE STEP THAT IS NOT IN THE RUNBOOK STOPPED THE RELEASE

`0564_clinics_switch_to_suppliers.sql` refused on **both** databases: `clinic_id_map has no entry for 5
clinic(s): run scripts/load-clinic-pairing.mjs first`. This is `#orgcl` t8, a backlog task tagged
`stream`, and **nothing in `docs/release-procedure.md` names it.**

- **The pairing was already settled** — `#orgcl` t2, by Lutan on 2026-12-18, written into the Desktop file
  *Clinic to supplier pairing - to review - REAL NAMES.md*. So the block was **transcribing a decision into
  the file the loader reads**, not making one.
- **The clinic names include their acronyms** — `… (CMCAH)`, `… (FPHC)` — and the `(2 doctors)` notes beside
  the others do not. **The loader's own refusal established that, one name at a time.** Both dry-runs then
  read `5 clinic(s): 5 paired with a supplier, 0 new`.
- **The Desktop file says six clinics; production has five.** *LCA Onsite blood work* is marked NOT AN
  ORGANISATION there and is no longer a clinic row. **Its 22 old visits are still an open question in that
  file**, and `clinic-visit-doctors` now shows *Mae Wang Veterinary: 22 visits* — **not established as the
  same 22, and the record says so.**
- **For the next release manager: before the apply, grep the backlog tasks for `At release:`.** This one was
  findable in `docs/backlog-tasks.json` and nowhere a runbook reader would look.

## 3. A ONE-WAY MIGRATION'S GUARD COULD NOT BE READ UNTIL ANOTHER FILE WAS APPLIED

**The trap, and it inverts the usual reading.** `count-old-bill-rows.mjs --env production` — the guard on
`0551`, which drops three tables — **failed outright** with `column "voided_at" does not exist`, because
**`0546` is the file that adds it.**

- **The order that works: apply `--upto 0550`, then count, then apply the rest.** Both databases were done
  that way, and both read *"All three old bill tables are empty. Live old rows with no counterpart: 0"*.
- **A release manager who runs the count first, reads the error as a broken script and carries on has
  skipped the only guard on a one-way drop.** `0558` is the same shape: no down-migration for its values,
  and its own guard refuses on stock money. Neither refused.
- **Five dry-run FAILUREs on production and six on UAT were dependency artefacts**, each carrying the
  script's own *"NOT a fault in …: it runs cleanly after …"*. **`0564` was the only one that still failed
  with every earlier file applied** — which is exactly how the script separates the real blocker from the
  noise. Read that sentence rather than counting FAILEDs.

## 4. CHECK A GAP BEFORE RE-COPYING IT — THE OLDEST ONE ON MY OWN LIST WAS ALREADY FIXED

The `0.57.3` handover's last bullet says `docs/release-procedure.md` *"still carries 'A major release
currently mails ONE person', false since #rmaud, fourth release named and not fixed"*. **It does not.**
`git log -S` puts the removal at `4e2992f87`, 2026-12-17, `#rmaud` t9 — **inside this release's own range.**

**So the oldest item on the list was closed by a stream in this release and would have been re-copied a
fifth time.** The procedure now says the mail is *"one email per recipient class that has BOTH a note it may
see AND a person to send it to"*, which is right, and is what this release's prediction was built on.

## 5. MAIL: THE COUNT FOLLOWS FROM THE TAGS, SO READ THE TAGS

**Predicted before the deploy: TWO emails, not three.** Production holds two shelters (`lanna`, `trial-1`)
and **none of the 28 notes is `platform: true`**, so the product-administrator class has no note it may see
and gets nothing. `0.57.0` predicted three and delivered three; the only difference is that missing
product-level note.

- **One note was OWED and the cut wrote it** (`pigrw-mirror-size`), and **the `admin` versus `platform`
  reading was the part that mattered**: the tile is `src/app/admin/status/`, the shelter Admin's page, so
  `admin: true`. Tagged `platform` it would have **invented a third email** to announce a tile product
  administrators do not use. The plan's phrase *"the platform console's"* was about cards.
- **THE INLINE LOGO SHIPPED AND IT IS BROKEN — `#rmaud` t10 is ANSWERED, negatively.** Lutan: *"lannacare for
  animals email had a missing icon"*, and then the mechanism: *"I think a stream tried to add it as an attachment
  to the email rather than a link"*. **The code agrees with him.**
  - **What the code does:** `inlineLogo` rewrites the `<img src="https://…">` to `cid:logo@release-mail` and hands
    the bytes to the relay, which passes Cloudflare `attachments: [{ content, filename, type, disposition: "inline",
    contentId }]`. **Whether those last two fields become a `multipart/related` part with a matching `Content-ID`
    header is Cloudflare's decision, not ours.** If the binding ignores them, the `cid:` resolves to nothing — a
    missing icon, with the picture at the bottom as a file. That is his description exactly.
  - **NOTHING EVER TESTED THE DELIVERED MESSAGE, and the plan said so.** `worker/release-mail.test.mjs` mocks
    `send()` and asserts only that **we pass the fields**; `#rmaud`'s plan records *"A real delivery — pending: no
    live send was made (docs settled the field names); the next mailing release shows whether the image displays"*.
    **This release was that test and it failed.** A field name read from documentation is not a delivered image.
  - **Measured, so do not re-measure:** Lanna's logo route answers `200 image/png`, 19,322 bytes, in 0.49–1.02 s —
    **not** a timeout against `inlineLogo`'s 10 s, and not the wrong content type. The product mark is 5,417 bytes,
    also `200 image/png`. `mail-layout.ts` emits `width="40"` for both, which is what the inliner's pattern needs,
    **so neither mail can have been skipped for want of a match** and both should have been treated identically.
  - **`inlineLogo` never throws, by design**, so a silent fallback to the URL is invisible in the deploy log.
    **Nothing in the output tells an inlined mail from one that went out with a remote URL.** That is what let this
    ship unnoticed, and it is worth a line of logging more than it is worth a guess.
  - **NOT ESTABLISHED, and not to be written as if it were.** (1) **Whether the trial shelter's mail displayed its
    logo** — Lutan reported only Lanna's, and an earlier draft of this handover asserted the trial's worked and
    reasoned from it. **He never said that.** Since both mails go through the same inliner, the relay being at fault
    predicts **both** are broken. (2) Whether the broken image's `src` is a `cid:` or the remote `https://` URL.
    **Those are different bugs** — the first in the relay or the binding, the second in `inlineLogo` — and the
    delivered message is the only place either answer lives.
  - **(2) IS NOW ANSWERED, after this handover was first written: IT IS A `cid:`.** `inlineLogo` was run against
    the two real URLs with **no mail sent**. It inlined **both** and rewrote **both** tags to `cid:logo@release-mail`
    — Lanna's as an `image/png` part of **~25 KB base64**, the product mark's as **~7 KB**. **So the silent-fallback
    half is ruled out: `deploy.mjs` posted a `cid:` and an attachment and did its job, and the part is lost
    DOWNSTREAM.** That lands exactly on the bullet above: the relay passes `disposition: "inline"` and `contentId`,
    and whether Cloudflare turns them into a `multipart/related` part with a matching `Content-ID` is its decision.
    **Start at the relay and the binding, not at `inlineLogo`.** Reproduction needs no release: post the same body
    with a ~25 KB inline part and with a ~7 KB one.
  - **(1) IS STILL OPEN AND IT IS ONE GLANCE.** Both mails were inlined identically, so a binding that ignores
    `contentId` predicts **both** are broken. **If the trial shelter's displayed, something distinguishes the two
    paths and size is the candidate; if it did not, the fault is common, simpler, and nothing to do with size.**
    Nobody has looked. No amount of reading the code decides it.
  - **It is a REGRESSION in the thing it set out to improve.** `#rmaud` inlined the logo so a recipient's client
    would not fetch from our origin (`#lgcch`); the result is no image at all. **No missing-icon report is recorded
    for `0.57.0`**, which carried the product mark as a plain URL — that is the absence of a complaint, not proof it
    displayed, and it is the comparison to make first.
- **Seventeen deferred-note answers are now in `docs/deferred-notes-settled.json`**, so the next cut does not
  re-derive them; `since` was not advanced. `Carried from earlier releases, unanswered: none`.

## 6. TEST GAPS, AND A CORRECTION OF MY OWN

`check-test-plan.mjs --base 8f035c467` **exit 0**. Both counts are the largest yet: **410 pre-production
gates deferred** (117 last time) and **74 items awaiting a person**.

- **I put a guessed figure in a PR body and had to correct it.** I wrote *"eight of the 28 notes … record
  Thai no Thai speaker has read"*. Measured: **one note** admits it, **eleven plans** disclose it. **So ten of
  the eleven changes with unread Thai ship under a note that does not say so** — sharper than the guess, and
  the kind of number to count before writing. Ninth release for the Thai gap.
- **NEW: `supplier-fk-flag` goes red on production.** `held_files.supplier_id` (`0565`) neither carries
  `clinic_flag` nor is on the supplier-side list. **Not a hole — a missing list entry `#emhld` left.** Named,
  not fixed; a release writes no commits. For the planner.
- **Eight harness-file warnings**, seventh release (`#tpres` t3). `audit:prod` **8 (4 moderate, 4 high)**,
  unchanged; `audit:register` exit 0, fifteenth release. `terser` unassessed for the sixth release.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **No drift on production, UAT *or* dev** — and dev's two orphan `schema_migrations` rows from `0.57.3` are
  **gone** (`#vmail` t6/t7). First release in several where all three agree with `main`.
- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / test / UAT); compare **within** an
  environment only. `strip-baked-env` removed **23** on every build. Next.js **16.4.6** on all, matching
  `package.json`.
- **The clones' stylesheets differ from the same pinned commit** (100,231 / 100,252 / 100,211); *identical to the build* **within** a clone is the only comparison that means anything. Third release; settled.
- **`main` did not move**, Backlog held, **fourth release running** — so the code-identity check was satisfied trivially, which is the cheap outcome and not evidence of anything.
- **Both production zones purged with no hand step, eleventh release.**

## 8. THE OLDEST GAPS

- **The `0.51.0` System status tiles are still unseen on production — SEVENTEENTH release**, and this release adds a tile to that same page.
- **The two auth-mail Worker secrets are still absent**, and are *in* `.env.deploy.production` — which is also why **step 2 of "the two Cloudflare values reach the Worker AND the Pi" is still not done**, so production's *Attach now* button still answers "no Cloudflare key" on the Pi.
- **175 notes across eighteen releases have never been read on `/releases`.**
- **Nothing behind sign-in was checked in this release** — not the one bill list, not Close deposit, not Repay people, not the Tax pack, not the prescription form, not the clinic list under its new supplier names.
