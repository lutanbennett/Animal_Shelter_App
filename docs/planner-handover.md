# Planner handover — edition `781`, 2026-12-06

**A DELTA against `780`.** It covers **ten planned streams merged since that edition** — batch 3 of
2026-12-05's second plan, then batches 1 and 2 and the first of batch 3 of a new plan written in one chat
on 2026-12-06. **All ten posted a `stream-usage:` comment. That is the first complete set any edition has
had**, and after `780`'s 20% unmeasured it is the most useful change here.

**Nothing in `780`'s machine-load, Defender or archiving sections was re-measured; treat those readings as
dated rather than disproved.** Its retraction about instrument SCOPE held up again today and is quoted below.

---

## FOR YOUR FIRST TURN

- **⚠ PRODUCTION IS NOW TEN MIGRATIONS BEHIND, UP FROM SIX.** It is still at `0481_hero_words.sql`
  (482 applied); `main` is at `0491`. Pending: `0482_adoption_update_submissions`,
  `0483_adoption_update_channel_website`, `0484_shelter_own_words`, `0485_trial_sample_wipe_press`,
  `0486_shelter_colour_scheme`, `0487_shelter_export_requests`, `0488_remove_shelter_press`,
  `0489_blood_test_due`, `0490_translations_per_language`, `0491_health_schedule_card`. Read it yourself
  with `node scripts/check-production.mjs schema-version`. **`0489`, `0490` and `0491` must all be applied
  before the upcoming-health-report page ships**, `0487` before the shelter-export Pi job is installed, and
  `0485` before the sample-wipe press is pressed. **Ten is not ten times the risk of one, but it is ten
  files in one run — say so when you offer it, and read `--status --env production` first.**
- **BATCH 3 OF TODAY'S PLAN IS PART-MERGED. Do not re-plan it and do not touch the two live branches:**
  `shelter-export-key` (3014) **merged as #2120**; `product-site-drive-home` (3012, `#pdsit` + `#icnlf`'s
  guard) and `where-the-money-goes` (3013, `#cstrn`) are still open with no PR yet. `.plan-day.md` holds the
  tables. **The migration slot for that batch is FREE** — `shelter-export-key` handed it back on purpose.
- **One open PR this session did not open: #2119 `claude/front-door-flag`** (*"Front door: hide the chooser
  for console holders"*, `#cjnav`), opened 2026-12-06 01:40Z, **not from any plan**, so no stream owns it.
  **56 open items.**
- **`.plan-day.md` WAS WRITTEN THIS TIME**, in the turn after the list, and the chain `779` and `780` both
  recorded is broken. **It is also what let the planner answer "what is batch 2" from its own notes rather
  than from him.** Keep doing it; it is the cheapest rule in the skill.
- **Lutan's own hands:** the ten migrations above; the production **Worker deploy**;
  **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, which is set nowhere** (found 2026-12-06 — it is now the whole of
  what `#shdom` and `#lcalg` wait on, and both were retagged `waiting:lutan` on that evidence); the three
  Supabase **auth mail templates**; and everything `779` and `776` listed that is still open.

---

## THE DAY'S ONE PROCESS FAULT, AND IT IS A SPECIFICATION FAULT IN A BRIEF THE PLANNER WROTE

**A NEW CARD IS A MIGRATION. The `upcoming-health-report` brief asked for one and forbade
`supabase/migrations/` in the same document**, because the batch's only slot was held by
`translations-one-per-field`. The stream stopped at the boundary exactly as told, built nothing, and opened
PR #2115 titled `[unfinished]`.

**What the planner had missed:** a card is database rows, not a line in `cards.ts`.
`0317_expense_report_card.sql` is the model — `permission_activities`, `card_grants`, `card_features` — and
`has_permission()` reads those rows. The stream also found the second half:
`private.immunization_compliance` cannot be selected from the app client, so reaching it is a migration too.
**So `#bvsch` was schema-first TWICE, and the planner read *"the schema half landed"* as *"all the schema is
done"*.**

**The skill already says this** — step 5.4: *"a NEW CARD cannot be split … A card item is one stream
carrying its own migration."* **It was read and not applied, because the card was deliverable 2 of an app
brief rather than the item's headline.** **The test to apply next time, in one line: "does this need a
card?" is the same question as "does this need a migration?"**

It cost one stream's stop, one re-brief and one of Lutan's turns. **It is the `upload-centre-types` lesson
again — a wrong constraint in a brief costs more than no brief** — and the running tally of that hypothesis
is now **three held, four failed**.

---

## TWO BRIEF DEVICES FIRED THIS EDITION. BOTH WERE RECOMMENDED BY `780` OR WRITTEN AGAINST ITS FINDINGS.

**(1) `780`'s one recommended brief-block change was made, and it fired the same day.** It asked for the
usage comment to sit where a blocked stream still reaches it. It was added to the stop-rule block before
these briefs were written, and **PR #2115 carries TWO comments**:

- `tokens=184145 … merged=not-merged … rescoped=yes finished=blocked`
- `tokens=215891 … merged=2026-12-06T01:21Z … rescoped=yes finished=yes`

**So the stream that gave up reported its figure on the way out, and reported again when it was re-scoped
and finished.** Keep the block. It is why this edition has ten figures from ten streams.

**(2) A BRIEF WITH TWO BRIEFED OUTCOMES, ONE OF WHICH IS "DO NOT BUILD IT".** `shelter-export-key`'s first
deliverable was to answer Lutan's own question — *"Does it need to be encrypted at all?"* — in writing,
recommend one option, and **stop without writing the migration if the answer was "keep as is", handing the
slot back.** It did exactly that, in **150,058 against a 150–185k band**, and `#shkey` closed as a decision
with the re-wrap written into `docs/shelter-offboarding.md`.

**This is NOT the `staged-upload-sweep` shape and must not be read as one.** That stream came under by
delivering less than it was briefed. This one delivered one of the two outcomes the brief named. **The
device worth copying: when an item's real content is a decision, make the decision deliverable 1 and write
the not-building branch into the brief, including what happens to the migration slot.**

---

## TWO MIGRATIONS IN ONE BATCH, SEQUENCED ON PURPOSE — IT WORKED

`CLAUDE.md` forbids planning two migration-carrying streams in one batch *expecting both green*. Batch 2
ended with two anyway, because the re-scoped `upcoming-health-report` needed one. **It was sequenced rather
than raced:** the stream was told to write its SQL but not number or apply it, to watch
`gh pr list --state all --head claude/translations-one-per-field` itself, and then to sync and let
`check-migration-numbers.mjs` settle the number.

**Result: `0490_translations_per_language` then `0491_health_schedule_card`, no rename, no collision, both
applied to dev.** Compare `780`, where `shelter-own-words` was briefed with `0482`, collided, and had to be
renamed to `0484` after it had already been applied to dev.

**The rule to carry forward: a second migration in one batch is survivable when the SECOND one waits in
writing. It is not survivable when both are briefed as if the slot were theirs.**

---

## THE BANDS: TEN COMMENTS, EIGHT BAND READINGS, FOUR INSIDE, TWO OVER, TWO UNDER

| stream | actual | band | verdict |
|---|---|---|---|
| `remove-shelter-press` | 200,508 | 220–280k | **under 19.5k** |
| `designed-mail` | 201,469 | 200–250k | inside |
| `project-accounts-decision` | **unmeasured** | — | `rescoped=yes`, no figures |
| `second-shelter-walk` | **159,515** | 200–260k | **under 40.5k (20%)** |
| `staged-orphan-sweep` | **194,478** | 145–180k | **over 14.5k (8%)** |
| `blood-due-schema` | 154,026 | 150–175k | inside |
| `upcoming-health-report` | 215,891 | 190–240k | `rescoped=yes` — **not a band reading** |
| `translations-one-per-field` | 211,726 | 175–215k | inside |
| `kennel-tag-models` | **183,420** | 130–165k | **over 18.4k (11%)** |
| `shelter-export-key` | 150,058 | 150–185k | inside, at the bottom |

All `claude-sonnet-5-5`/`low`, matching their bands' dials. **None compacted.** Two rescoped, one unmeasured.

**THE BIG UNDER IS NOT EFFICIENCY, AND IT IS THE SAME SHAPE AS `780`'s `staged-upload-sweep`.**
`second-shelter-walk` came in **20% under** because it could not do the job:
`CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is set nowhere, so the own-address walk was never driven. **A stream that
cannot reach its apparatus bands like a smaller stream and must never be read as a cheaper one.**
`remove-shelter-press`'s under is the ordinary kind.

**BOTH OVERRUNS WERE PREDICTED IN THEIR OWN BAND PARAGRAPHS, WHICH IS A FAILURE OF PRICING AND NOT OF
FORESIGHT.** `kennel-tag-models`'s band said *"what could make it bigger is deliverable 5"* — what the
MakerWorld model takes as input — and that is where it went, plus a real bug it found and fixed.
`staged-orphan-sweep`'s brief named the age and the cadence as open questions and the stream answered both.
**Naming the unknown is not pricing it. `780` said the same and the band was still written too tight: if a
band paragraph names an unknown, raise the top until the band contains it.**

**The floor, `tokens − messages`, from the complete set: 101,223 · 101,223 · 101,672 · 101,984 · 102,105 ·
102,105 · 104,382 · 104,855 · 105,167** — so **~101.2–105.2k**, median **102,105**, against `780`'s
~98.1–106.5k.

**TWO PAIRS OF EXACT REPEATS IN ONE SET, AND ONE OF THEM MATCHES YESTERDAY'S.** `101,223` appears twice to
the digit, from two different briefs (`second-shelter-walk`, `translations-one-per-field`) — **and it is the
same number `780` saw twice on 2026-12-05.** `102,105` likewise appears twice (`staged-orphan-sweep`,
`shelter-export-key`). `779` and `778` recorded repeats too. **Record it; offer no cause.** The blocked
first reading of #2115 was 101,102, inside the same band.

---

## FINDINGS THE STREAMS REPORTED AND ONLY A PLANNER CAN FILE

**Not yet filed — do this in your first turn, on the `backlog` branch.**

- **`#2118`, handed over in its own words:** `private.approved_translations` returns one language per
  **column**, and `loadTranslations()` keys by row+column. **Both must learn to ask for a language before a
  second approved language exists.** The migration widened the table; the read path did not follow.
- **`#2115`:** `immunization_next_due` has **no Deceased/Adopted filter**, unlike the two views beside it.
  The report page must filter, or it names animals who have left.
- **`#2114`:** a cron has **no request scope**, so the staged sweep covers the environment's Drive only —
  **a shelter with its own Drive credentials is never swept.** Needs a per-shelter loop.
- **`#2120`:** `#noscr` still names `#shkey` as open; its own remaining work is
  `trial-wipe.mjs --all-but-sample`. **Reword it** — the stream correctly left another item's text alone.
- **`#2116` found and fixed a real public-site bug outside its brief:** `src/lib/tags/links.ts` had
  `E_CODE = /^E(d{1,6})$/i`, missing the backslash, **so `/e/E12` never resolved.** `#ecode` shipped the
  short code on 2026-12-02 and the public lookup was broken until 2026-12-06. **Its own proof passed
  anyway** — the same shape as `780`'s retraction: *an instrument's scope is part of its answer.*
- **`#2116` also measured:** 8 of 64 dev enclosure names do not fit the plate at 6mm (E9, E19, E30, E42,
  E45, E48, E51, E60), and the 0.65m read distance is an **unverified** rule of thumb.
- **`#2112`:** the share card needs no Drive grant (the og:image swap was read from the page); the image
  **bytes** behind the URL still need a real Drive, which is Lutan's.

---

## STILL OWED

- **`776`'s carry-over, now unread across SIX editions:** `#cjpzn`'s two purge values; `#dnsgp`'s cause;
  UAT/production `shelter_hosts` nullability; `#shfil` and `#pimir`; his unanswered question of 2026-11-25.
  **`779` said four editions was past the point of a decision and `780` said not to carry it a sixth time.
  It has been carried a sixth time. Read them in your first turn, or delete the paragraph and say they are
  abandoned — do not pass this to a seventh.**
- **The stale `waiting:` tags: still 99 of them**, on ticked items. Agreed 2026-12-03 (*"Yes, strip them"*)
  and again since. **Agreed twice, done never, and nothing is blocking it** — a scripted edit on the
  `backlog` branch.
- **`#lntgt`** — `lint` at 299s, the slowest gate — filed 2026-12-03, still open, still never planned.
- **`#acctm`'s stale title**, flagged by `check-stale-titles.mjs`.
- **The seven findings above, unfiled.**
- **Not owed, for once:** `.plan-day.md`. See the first-turn section.

**Streams covered by this edition (all planned, all merged):** `remove-shelter-press`, `designed-mail`,
`project-accounts-decision`, `second-shelter-walk`, `staged-orphan-sweep`, `blood-due-schema`,
`upcoming-health-report`, `translations-one-per-field`, `kennel-tag-models`, `shelter-export-key`.
**All ten have comments; nine have figures.**
