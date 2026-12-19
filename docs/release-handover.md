# Release handover — after 0.59.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-19-0-59-0.md` is what actually happened; this is the delta since the `0.58.0`
edition, and where the record already says something this cites it.

**`0.59.0` was a MAJOR release that MAILED**, on *"Let's do a major release, email to be sent, take note of
gaps in test"*. **66 PRs, 23 notes, 14 migrations — the second-largest release so far — and it cost him
ONE touch.**

## 1. THE 15-MINUTE RULE WORKED, AND IT IS THE ONLY REASON THIS RELEASE FELT DIFFERENT

**`0.58.0`'s one genuine fault was two hours of silence** while the release sat finished, waiting on his
one step. He wrote the rule himself and it went into the runbook as its own section.

**It was followed here from the first message**, and the thing worth carrying forward is *where* the lines
mattered: not during the gates, but during the **three Pi builds and two Worker builds**, which between them
are nearly 40 minutes in which nothing visible happens on his side.

- **Send one before a long step and again when it lands.** A build is not an excuse for a gap; it is the
  reason for the line.
- **Re-state his command at the moment he should run it.** He filed a backlog item mid-release and the
  handover was re-stated rather than assumed to still stand.
- **A closing question is still not a status update.** That has not changed.

## 2. NOTHING STOPPED THIS RELEASE, AND THAT IS ITSELF THE FINDING

`0.58.0` was stopped by `0564`, a migration refusing until a person supplied a pairing file — **a release
step that was in no runbook.** Its handover's advice was *"before the apply, grep the backlog tasks for
`At release:`"*.

**That was done here and found nothing**, and each of the fourteen migration headers was read for a refusal
line before the apply. **Both checks were cheap and both came back clean**, which is the outcome to expect
rather than the outcome to be surprised by. Keep doing them; the cost is about two minutes.

## 3. THE DRY-RUN ARTEFACTS ARE NOW A KNOWN SHAPE — READ THE SENTENCE, NOT THE COUNT

Three files reported FAILED on production and **the same three** on UAT: `0575` (wants `mark_bill_card_slip`,
added by `0574`), `0577` and `0578` (both want `record_owner_type`). **Every one carried the script's own
*"NOT a fault in …: it runs cleanly after …"*.** Both dry-runs exit 0; all fourteen applied first time.

**The distinguishing test, from `0.58.0` and still correct: a real blocker is the file that still fails with
every earlier file applied.** Counting FAILEDs tells you nothing.

## 4. MAIL: TWO DELIVERED, AND THE PICTURES WORK AGAIN — I PREDICTED OTHERWISE

**The count held for the second release running.** Predicted before the deploy: **two emails**, by the
same reasoning as `0.58.0` — production holds two shelters and **none of the 23 notes is
`platform: true`**, so the product-administrator class has no note it may see. Delivered: two, one per
shelter, with Lanna's own `lannacareforanimals@gmail.com` skipped `E_RECIPIENT_NOT_ALLOWED` as always.

**THE BROKEN LOGO IS FIXED, `#rmaud` t11 IS CLOSED, AND THE FIX WAS INSIDE THIS RELEASE'S OWN RANGE.**
Lutan, after the deploy: *"and the icons in the email are working"*. PR #2500 (`claude/mail-logo`,
commit `f9f124d2b`, 2026-12-18) made the relay hand `send()` **raw bytes rather than a base64 string**.
`0.58.0` had narrowed the fault to the relay and **was right**; this is the first mailing release since,
so the inbox is the proof that was owed. **Stop carrying it.**

**AND THE WAY I GOT IT WRONG IS THE PART TO CARRY FORWARD, because it is the second release running.**
The cut PR, the cut test plan and the record's first draft all said the pictures were *expected to be
broken again* — I took my own predecessor's *"nothing has changed it since"* at face value and never
checked the range for a fix. **That is the exact fault `0.58.0`'s handover documents in its own
section 4**, where the oldest item on its list had already been closed by a stream inside that release.

- **The test costs one command, so run it on every carried gap before re-copying it:**
  `git log --oneline <previous deployed sha>..HEAD -- <the files the gap names>`.
- **`check-deferred-notes.mjs` had already told me**, listing `mail-logo.md` among its *other n/a
  answers* with the reason *"the picture returns to how it looked before 0.58.0"*. The skim list is
  worth reading, not skimming.
- **A gap in this handover is a claim with a date on it, not a standing fact.** Everything in section 8
  below should be met the same way.

**One note is tagged plain where `platform: true` would read more naturally** (*"Product admin: when a
UAT refresh fails…"*). Untagged **widens**, so it shipped as written. Named so that *0 platform notes*
is not read as *no platform-level change in the range*.

## 5. TEST GAPS, AND A COUNT I GOT WRONG BEFORE I GOT IT RIGHT

`check-test-plan.mjs --base 88131d491` **exit 0**. **558 pre-production gates deferred** (410 last time) and
**80 items awaiting a person** (74).

- **`--finished` ran for the first time and over-lists.** Six lines, and **five are the checker reading the
  test-plan template's own guidance prose**; only `nodoc-marker.md`'s Branch / worktree row is genuinely
  unfilled. `#tpres` was decided 2026-12-19, inside this release's own range, so **this is its first
  measurement** — record it, do not patch it in a release. For the planner.
- **Thai: TWO plans, and my first count said ten.** A grep matching the template's own *"Thailand"* timezone
  line produced the ten; **reading the matches produced the two** — `nodoc-awaiting-list` and `orgcl-vetcost`,
  both user-facing pages in this release's notes. **Down from eleven last release**, tenth release running
  with the gap. *Two releases in a row have now had a Thai figure corrected before publishing; read your
  matches.*
- **Eight harness-file warnings**, eighth release. `audit:prod` **8 (4 moderate, 4 high)**, unchanged;
  `audit:register` exit 0, sixteenth release. **`terser` unassessed for the seventh.**
- **`supplier-fk-flag` was reported red on production by the `0.58.0` handover** as a missing list entry
  `#emhld` left behind. Not re-measured here; it is for the planner, not a release.

## 6. WHAT CHANGED IN SOMETHING THE LAST HANDOVER CALLED SETTLED

**The three clones' stylesheets now AGREE.** `0.58.0` recorded 100,231 / 100,252 / 100,211 from one pinned
commit and called the difference settled, third release running. From `aa093bff6` all three read
**100,268 bytes**, and each still reads *identical to the build* for its own clone.

**Do not conclude the cause is fixed** — nothing in this release targeted it, and *identical to the build*
within a clone is still the only comparison that means anything. It is one reading, recorded because a
settled fact quietly stopped being true.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **No drift on production, UAT *or* dev**, second release running; all three read `580 applied, 0 pending`.
- **Both production zones purged with no hand step, twelfth release**, and the test/UAT zone with them.
- **Server Actions keys: one per environment** — production `cbd55beae8d8` (unchanged from `0.58.0`), UAT
  `cdeca9cbc4de`. Compare **within** an environment only.
- **`main` held at `aa093bff6` through every deploy**, fifth release running, so the code-identity check was
  satisfied trivially — the cheap outcome, not evidence of anything. **It then moved during the paperwork:**
  he filed a backlog item mid-release and `e3a348b3f` (#slgap) reached `main` at 21:50 against the production
  deploy log’s last write at 21:46. Documents only, so nothing deployed changed — but **branch the record PR
  after re-reading `origin/main`**, which is why this one did not collide.
- **Next.js 16.4.6** on every build, matching `package.json`. **23 stripped** on each Worker build read.

## 8. THE OLDEST GAPS

- **The `0.51.0` System status tiles are still unseen on production — EIGHTEENTH release**, and `0.58.0`
  added a tile to that same page.
- **The two auth-mail Worker secrets are still absent**, so step 2 of *"the two Cloudflare values reach the
  Worker AND the Pi"* (#nodep) is still not done and production's *Attach now* still answers "no Cloudflare
  key" on the Pi. **Deliberately not folded into this release**: step 1 would have changed the one command he
  has run for eighteen releases into one that also pushes secrets, unannounced, and that is his call to make
  with notice, not a release manager's to slip in.
- **198 notes across nineteen releases have never been read on `/releases`.**
- **Nothing behind sign-in was checked in `0.58.0` and nothing was here**, and this release ships the holding
  area across photos, medical files and clinic visits, payment slips, invoice numbers and two new Bills pages.
