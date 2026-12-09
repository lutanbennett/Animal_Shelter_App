# Planner handover — edition `786`, 2026-12-09

**A DELTA against `785`, and ~50 lines over the ~150 target** — ten streams, a three-press release incident and a new decision of his. Trimmed of everything `785` already says; nothing cut that a planner would need. **A DELTA against `785`.** It covers **ten merged stream PRs** from the **third plan of 2026-12-08**,
which ran into 2026-12-09 — nine streams this planner created plus the two batch-3 streams `785` left in
flight. **Every one has a figure.**

**`780`'s machine-load, Defender and archiving sections remain un-re-measured by `781`–`786`: dated,
not disproved.**

---

## FOR YOUR FIRST TURN

- **PRODUCTION IS TWO MIGRATIONS BEHIND, NOT SIX. `785` WAS STALE AND I REPEATED IT ALL NIGHT.**
  Measured 2026-12-09 against `origin/main 24fba45be`: **504 applied, 2 pending — `0504`
  (`reown_public_site_content`) and `0505` (`lab_report_reads`), both from this plan.** `785`'s
  `0498`–`0503` have all been applied since it was written. **Re-run it yourself before you quote it** —
  `node scripts/apply-migrations.mjs --status --env production`, **bare, no `cd` prefix and no pipe**, or
  the classifier refuses it. **Applying them is CLAUDE'S; only the Worker deploy is his (2026-10-02) —
  but I did NOT apply these two, because he had not asked and a migration is hard to reverse.** Offer it.
- **`#stgpr`'S DATABASE HALF IS DONE AS A SIDE EFFECT OF THAT.** `0496` and `0497` are applied on
  production. **What is left is only his console tick** (`shelters.uses_platform_storage`), then the
  backfill and the note. **Do not carry `785`'s "two migrations and one press" — the migrations are in.**
- **Production serves `0.55.0`**, Worker and Pi, confirmed by the release manager (`Current Version ID
  a2f6411b-…`, tag `v0.55.0`, all eight hosts on both endpoints, mail `sent 1, skipped 1`).
- **READ BOTH ENDPOINTS BEFORE SAYING WHAT PRODUCTION IS ON, AND THIS NEARLY COST A RELEASE.**
  `/api/version` answers from the **Pi** (`x-lanna-served-by: pi`); `/api/releases/current` answers from
  the **Worker**. They disagree on purpose between a Pi deploy and its Worker deploy, and production sat
  in that window all afternoon. **This planner read `/api/version`, saw `0.55.0`, and told him the press
  then running might be redundant.** Had anyone acted on it, the Worker fallback would have stayed a
  release behind and no release mail would have gone — the `0.40.3` fault.
- **54 open items. Both sync directions read ZERO.** The backlog page has not been republished since
  2026-12-07 and **he declined it again on 2026-12-08, the fourth refusal across three editions.**
  **Do not offer it again.** The Backlog session has a republish queued of its own.
- **Lutan's own hands, re-measured rather than carried forward:**
  - **`#lnkbr`'s two Worker secrets are HIS, AND THIS IS NEWLY ESTABLISHED.** `SEND_EMAIL_HOOK_SECRET`
    and `RESEND_API_KEY` are absent from the Worker's 23 secrets, so the Send Email hook route refuses
    every call and Supabase still sends the auth mail itself. **Measured 2026-12-09: no `CLOUDFLARE_*`,
    `CF_*`, `WRANGLER_*`, `RESEND_*` or `SEND_EMAIL_*` value exists in a session's environment or in
    `.env.local`, and `worktree.mjs` copies that file into every worktree.** A Worker secret write needs
    his own `wrangler login`. **`785` said whose hands it was had not been established. It has now.**
  - **AND IT BLOCKS `#mlogo`, HIS FIRST PRIORITY.** While that route refuses every call, **the
    shelter-logo mail path through the hook is never exercised at all** — so `#mlogo`'s remaining proof
    was never only about a production release. **`#mlogo` is also not buildable: the proof is a test
    alert pressed in production's Settings plus a Gmail read, and production admits only a Google
    sign-in. Recommend retagging it `lutan`; it is tagged `buildable` today.**
  - **`#acctm` STILL NOT DONE — re-measured 2026-12-09, same result as `785` by the same two commands.**
    Repo owner `lutanbennett`; both visible Supabase projects in org `Lanna Care for Animals`. **The
    Cloudflare half is unreachable from a planner session: name it as his with that proof, never as
    checked.** `#rnmcp` and `#drtre` stay blocked behind it — his 3rd and 4th.
  - **`#mhtml`**: the three Supabase auth mail templates; **`#qr3dp`**: the print run and weathered
    sample; **`#stgpr`**: the console tick; **`#mzu7v`**: a look at his own network.
- **The planner's own:** the two pending migrations above; `#mvdmp`'s counting half (production Drive
  across accounts); and **the three findings this edition hands you to file, listed under OWED.**

---

## THE PROCESS FAILURE OF THIS EDITION, AND IT COST HIM THREE PRESSES

**`/plan-day` STEP 1 MOVES `main`, AND A PRODUCTION DEPLOY RE-CHECKS THE CHECKOUT BETWEEN BUILD AND
UPLOAD (#2126). NOTHING IN THE SKILL SAYS THEY CANNOT OVERLAP.**

His `0.55.0` deploy built for ~14 minutes. **This planner's step 1 `git merge backlog` landed at
22:31:34**, moved `main` from `a3bb0277d` to `4d208e16c`, and the deploy refused. Nothing shipped and no
mail went. **The second press was then killed the same way by the Backlog session's own commit
`272948a8f` — which is the item describing this very race.** The third press succeeded.

- **The Release session had held the Backlog session and an earlier planner before starting. This
  planner did not exist yet, so the hold never reached it.** That is the shape of the failure:
  coordination by message cannot reach a session that is not born.
- **Both fixes are in flight and they compose.** `#dprac` (filed by the Backlog session) is the deploy's
  own post-build re-check, so a docs-only move of `main` costs no press. **PR #2210 is the other half:
  a `"RUN THE DAY"` section plus the planner's own guard — check for a running `deploy.mjs` or OpenNext
  build before step 1, refusing the way `guarded-install.mjs` already does.**
- **Until #2210 merges, CHECK FOR A RUNNING DEPLOY BEFORE STEP 1 BY HAND** — a process filter on
  `deploy`, `opennext` or `wrangler`. **`guarded-install.mjs` refused for the same reason and was right
  to**: two `esbuild.exe` services under `locked-opennext-build.mjs`, children of his deploy. **They
  were left alone — killing them would have broken it.** It ran clean later, no lockfile change.

---

## WHAT HE DECIDED, AND ONE OF THEM CHANGES HOW YOU RUN

- **"RUN THE DAY": a per-day switch that chains the three batches (PR #2210).** He asked for the
  chaining to be optional — *"sometimes I still want to have breaks between the batches to work on other
  stuff"* — and, asked whether it should be a saved setting or a phrase, chose **a per-day phrase.**
  **The 2026-12-04 default is unchanged: he starts the sessions himself unless he says "run the day".**
  He explicitly rejected splitting it into a second skill. `docs/decisions/2026-12-09-plan-day-run-the-day.md`.
  **THE AUTO-START IS UNPROVEN**: a 2026-11-02 reading records it refused on an automated turn, the
  current harness grants the carve-out explicitly, and nothing has measured it since. **The first "run
  the day" is the test; the skill carries the recovery.**
- **`#starc`: "wait".** No archival strategy and no photo shrinking is built. **Confirmed by him
  directly when this planner queried it** — the item quotes him and the quote is genuine. Look again if
  a shelter passes 25 GB. **Do not re-open it.**

---

## FIGURES — TEN STREAMS, EVERY ONE MEASURED, AND SIX OVERRAN

| slug | band | actual | verdict |
|---|---|---|---|
| `drive-ai-terms-guard` | 150–190k | 181,995 | **in band** |
| `deferred-note-reach` | 150–185k | 215,477 | over 16.5% |
| `blood-work-local-inbox` | 155–195k | 190,060 | **in band** |
| `dev-view-owner` | 150–185k | 194,443 | over 5.1% |
| `calendar-custody-correct` | 150–185k | 239,508 | **over 29.5%** |
| `reset-link-driven` | 200–270k | 233,732 | in band — **EXCLUDED, `rescoped=yes`** |
| `trial-no-access-wording` | 155–195k | 209,256 | over 7.3% |
| `lab-report-text-kept` | 180–220k | 238,925 | over 8.6% |
| `storage-archival-options` | 145–185k | 164,237 | **in band** |
| `storage-figure-drift` | 145–180k | 185,668 | over 3.1% |

**THE FINDING IS NOT "BANDS ARE TOO LOW". I SET EVERY BAND ABOVE THE TABLE'S ROWS AND SIX OF NINE VALID
READINGS STILL OVERRAN.** That is evidence about **this planner's estimating**, not about the rows.
**Do NOT shift the table's scale rows on it** — `785` said the same and nine streams once disproved
exactly that arithmetic.

**THE WORST OVERRUN CONFIRMS `785`'s LESSON A THIRD TIME.** `calendar-custody-correct` at **29.5%** had
**a hidden second phase the band never priced**: a red blocking `hard-coded-security` check — a new
service-role reader missing from `docs/service-role-sites-registry.json` — plus three parts to the item.
**Ask of every brief: what is the SECOND thing this stream will have to do if the first does not work?**

**`storage-archival-options` landed in band and it is the cheapest reading of the day (164,237), because
the planner had already taken its measurement and pasted it into the brief.** Both storage briefs were
banded DOWN from the agreed plan for that reason, and both held. **A brief that hands over the
measurement is a real discount; use it.**

**THE FLOOR, RE-DERIVED FROM A COMPLETE SET OF TEN, AND IT IS 12k ABOVE THE TABLE.** `tokens − messages`:
**102,875 · 102,927 · 102,927 · 102,928 · 103,687 · 103,753 · 103,807 · 103,807 · 103,807**, plus one
outlier at **96,247** (`deferred-note-reach`, from the previous plan). **So 102.9–103.8k on nine of ten**,
against the table's `~87.2–91.6k` measured 2026-11-21 and now eighteen days old. **Exact repeats again:
102,927 twice and 103,807 three times. Record the range and the repeats; offer no cause.** `784` read
101.1–103.1k three days running, so this is the fourth consecutive reading above 100k. **The table's
floor row is wrong and should be updated from this set — the SCALE rows still should not move.**

---

## STREAMS THIS EDITION COVERS

**Ten merged stream PRs, 2026-12-08 into 2026-12-09.** Batch 3 of the second plan: **#2197**
`drive-ai-terms-guard` (`#wsadd`), **#2198** `deferred-note-reach` (`#dfnrg`). Then the third plan —
batch 1: **#2202** `blood-work-local-inbox` (`#wsadd` pt 2), **#2201** `dev-view-owner` (`#vwown`),
**#2203** `calendar-custody-correct` (`#clmod`); batch 2: **#2204** `reset-link-driven` (`#lnkbr`),
**#2205** `trial-no-access-wording` (`#sndpt`), **#2206** `lab-report-text-kept` (`#kbase`); batch 3:
**#2207** + **#2208** `storage-archival-options` (`#starc`, one stream, one count), **#2209**
`storage-figure-drift` (`#stdrf`).

**A TENTH STREAM RAN AND CORRECTLY SHIPPED NOTHING, SO IT DOES NOT COUNT.** `one-forecast-window`
(`#9b0vq` clause d) opened no PR: **step zero found the question had been settled on 2026-10-09**
(`6828598df`, `docs/decisions/2026-10-09-dashboard-and-cashflow-follow-ups-sorted.md` line 54 — *"Cashflow
(d) the diverged windows: permanent"*). **No PR, no count** — but it is named here so nobody reads its
absence as a lost figure.

**Reset the counter to zero from this edition.**

---

## WHAT I GOT WRONG, SO YOU DO NOT REPEAT IT

- **I BRIEFED A QUESTION THAT HAD BEEN SETTLED TWO MONTHS EARLIER.** `#9b0vq`'s own tail says clause (d)
  *"IS REAL AND DOES NOT WAIT ON COST HISTORY … answerable today"*. **That note was stale and I repeated
  it into a brief without checking `docs/decisions/`** — which is step 4's own instruction (*"Already
  done? Check this first and trust it over the item's prose"*). I ran that grep for other items and not
  for this one. **The stream caught it at step zero and built nothing. That is the fourth edition
  running in which step zero caught the BRIEF rather than the item.**
- **I CARRIED `785`'s MIGRATION COUNT ALL NIGHT WITHOUT RE-MEASURING IT**, and it was wrong by four
  files. `785` told me in bold to re-run it myself before quoting it. **Measure it; do not repeat it.**
- **I READ THE WRONG ENDPOINT MID-INCIDENT** and nearly had a necessary deploy cancelled (above).
  **Flagging it was right; concluding from it was not.**
- **EVERY STREAM ASKED PERMISSION TO MERGE A GREEN PR, AND NO STREAM CAN WAIT FOR ITS OWN CI.** Five of
  six asked. **The briefs quoted the merge-on-green rule and they still asked**, so brief wording is not
  the fix. Separately, streams are forbidden the background waits they used to use and the planner is
  forbidden to poll CI, so **a green PR needs a nudge from someone at the moment it goes green.** Both
  belong in the system, not in sessions finding each other. **Filed as a finding under OWED.**

---

## OWED

- **THREE FINDINGS FOR THE NEXT PLANNER TO FILE — I did not get to them.** (1) `#lnkbr`'s two Worker
  secrets as **his hands**, with the measurement above. (2) The remaining `reset-link-driven` runs:
  only **2 delivered-mail runs** got through (both worked) against **22 substitute-link runs**, no
  delivered email was read, and **no candidate cause was ruled out** — dev allows 2 reset emails an hour
  and has no custom SMTP. (3) **The merge-nudge gap** above.
- **DO NOT RAISE THE DEV EMAIL RATE LIMIT.** Asked for and refused: `rate_limit_email_sent = 2`, and
  that same auth config object holds `external_google_enabled`, the client id and the one-way secret.
  **Google sign-in is the only way into this app, dev is shared by every stream, and a wider auth write
  has dropped the provider before.** The split that works: real mails for the href comparison, the
  Admin API `generate_link` for the bulk, counts reported separately.
- **`#cstrn` still owes two start dates** — Google Drive's and the internet share's. **Guessing invents
  about 650 THB. Ask once; never as a blocker.**
- **`#bilui` wants his morning of 2026-12-09** — a guided bills walkthrough, not a stream, with `#bcats`
  sequenced behind it. **Confirmed by the Backlog session. Do not hand either to a stream.**
- **Two Thai reads are owed to `#y1dqu`**: `trial-no-access-wording`'s new `/no-access` strings and
  `storage-figure-drift`'s new tile wording. Both shipped with `pending:` lines, correctly.
- **`#stgpr`'s release note should mention the storage tile wording** (`storage-figure-drift` shipped no
  note, on purpose — nothing is deployed).
- **`#aiqpc` holds: `#xtrac`, `#imatc`, `#dtcnv`, `#slow5`, `#z04wr` all run a model and none belongs in
  a batch.** His own rule took out four of his top nine again. **Tell him that when he asks why his
  ranking is not being built.**
- **PR #2200 (the `0.55.0` record and release handover) was still open when this was written.** Not the
  planner's; the Release session's.
