# Planner handover — edition `776`, 2026-12-02

**This is a DELTA against `775`.** It says what changed, corrects its predecessor, and reports what `775`
left owed. Figures, batch composition and ports live in `.plan-day.md`.

**It outranks nothing.** One chat reads it, one plan replaces it, and a wrong line is corrected by its
successor rather than by a reviewer.

**IT COVERS THIRTY-SIX MERGED PULL REQUESTS, #1960 TO #1995, ACROSS SIX PLANS IN ONE SESSION.** Thirty-five
feature PRs and one release cut. **Nineteen carry a usable band reading**; the rest are excluded for cause
and named below. **A missing figure here is not a lost one** — each sits on its own merged PR and
`gh pr view <n> --json comments` still reads it.

## FOR YOUR FIRST TURN

1. **`gh pr list --state open` BEFORE you believe anything here.** It was **empty** when this was written.
2. **`0.52.0` IS CUT AND ON `main`** (PR #1995). **`worktree.mjs list` says its folder carries 2 commits
   `main` does not have and must NOT be `done`d** — read that before clearing anything. **Production's
   deploy is HIS ALONE** and nothing in this edition changes that.
3. **FOURTEEN WORKTREES ARE LEFTOVERS, nearly all `reserved`** (a brief in the folder, no session in it):
   today's merged streams. `reserved` is not `free` — it means a stream was planned there and never
   opened, or opened and finished. **Clear them in (e), after the list, with the `stream-usage:` check
   first.** `/clean-streams` does the round.
4. **`claude/signin-link-build` IS HELD UNMERGED ON HIS INSTRUCTION ("Hold the branch"), 4 commits ahead,
   1 dirty file.** Do not merge it, do not clear it, and do not plan over it. Two things are unsettled in
   front of it: **the sender must be CooperJaidee or we do not offer the feature**, and
   `src/app/auth/callback/route.ts` **has no `verifyOtp`/`token_hash` path**, so the emailed link has
   nowhere to land.
5. **`.plan-day.md` IS STALE FROM THE THIRD PLAN ONWARD.** Four of the day's six plans are not in it.
   **Trust the merged PRs over that file for anything after batch 2.**

## THE CORRECTION THAT MATTERS MOST: `775`'s HEADLINE WAS WRONG WITHIN A DAY, AND HE SAID SO

**`775` led with "THE BUILDABLE BACKLOG IS ESSENTIALLY EMPTY ... Do not pad a plan to nine out of this."**
**It was wrong, and the correction came from him:** *"this tells me there are obviously items in the
backlog that are still buildable"*, then *"I want you to do a full detailed review of the backlog to
determine what may be buildable, I'm sick of asking for this."* **"I'm sick of asking" is the measure of
how long it had been wrong.** The review that followed found work for roughly thirty streams, all of which
merged the same day.

**THE CAUSE IS WORTH MORE THAN THE CORRECTION, BECAUSE IT WILL RECUR: items were tagged to HIM that only
needed an ANSWER.** Twenty-two pointed at him and six were waiting on a sentence. **A planner reading the
tags honestly concluded the backlog was empty.** His ruling, now in `CLAUDE.md`:

> *"An answer required from me to progress an item is not assigned to me, it's buildable with some simple
> answers provided. The only things assigned to me should be items that need my hands on a keyboard."*

**So `waiting:lutan` means his HANDS.** An item needing a decision is `buildable` and **carries the
options in the item**, short enough to answer in one word. **Before tagging anything his, write down what
he would physically do next** — if the sentence is "he would tell us X", it is not his. **And one of them
was wrong for a second reason:** `#g5z6q` was his because a decision file said the proof needed a Google
calendar connection; nobody tested that sentence, and the question was answered from the database.

**THE INSTRUMENT, NOT JUST THE RULE:** `node scripts/check-backlog-waiting.mjs`, and a full read of the
tags **before** concluding anything about how much work exists. **Never conclude the backlog is empty from
the tag counts alone again.**

## THE BAND FINDING: A CLEAN SPLIT AT 210k, AND IT SAYS THE SPREAD WAS TOO WIDE

**Nineteen readings. Eleven in band, five over, three under** — materially worse than `775`'s twelve of
thirteen, and the shape of the misses is the finding:

- **EVERY band topping at or above 230k came in UNDER:** `platform-identity-audit` (#1968, 183.6k against
  185–230k), `translation-model-bakeoff` (#1969, 190.1k against 200–250k), `alert-run-after-count`
  (#1972, 186.2k against 190–240k).
- **EVERY overrun was on a band topping at or below 210k:** `product-site-findable` (#1965, **+34.2k**
  over 145–175k), `website-lock-proof` (#1966, **+39.6k** over 150–185k), `backup-tile-truth` (#1975,
  +10.8k over 170–210k), `product-faq` (#1983, +12.1k over 150–190k), `cooper-page-content` (#1987,
  +1.7k over 150–195k).
- **Not one reading exceeded 225k, and not one fell below 155k.** Nineteen streams landed in a 70k window
  while the bands spanned 143k to 250k.

**So the error is not bias in one direction; it is SPREAD.** The expensive-looking jobs were padded and
the ordinary ones shaved, and **the real cost barely moved.** **Do not read the three unders as savings
and do not read the two big overs as those streams misbehaving** — read both as the same mistake.

**THE TWO BIG OVERS SHARE A SUBJECT AND IT IS THE ACTIONABLE PART.** #1965 and #1966 were both briefed to
**prove something about the DEPLOYED public site**, and both ran roughly 20% over; the third stream in
that same batch, `shelter-google-disconnect` (#1967), came back `rescoped=yes`. **A brief whose proof
lives on a deployed site carries a deploy AND a readback**, which is the same lesson `775` recorded as
*live interaction does not discount* — and this is the third edition to meet it. **Price it in rather than
recording it again.**

**`774`'s open-design-question premium: still not supported, now across three sets.** `775` said one more
complete set should retire it by name. **This is that set. It is retired.** The instinct — *naming an
unknown is not pricing it* — stays in the skill as a question; **the numeric premium is gone.**

### The floor — seventeen readings, 88.9k to 94.4k, and the repeat phenomenon is now unmistakable

**FIVE readings are EXACTLY `90,356` and THREE are EXACTLY `91,079`.** Eight of seventeen at two values.
That is the strongest instance in five editions. **Record it; offer no cause.** `775`'s instruction stands.

**THREE LATE READINGS DO NOT FIT AND ARE FLAGGED RATHER THAN AVERAGED IN:** `signin-link-deliverability`
96.6k, `test-shelters-removable` **104.8k**, `cooper-page-renders` **105.5k** — the last two from the
day's final batch. **A floor that rises 15k late in a day would under-price every late stream**, so
whoever next derives a floor should check whether it is time-of-day or something about those briefs.
**Not established here.** **And do not shift the scale rows to match any of it** — the `775`, `774`, `773`
and `772` warning stands.

**Excluded for cause, so nobody hunts for them:** `compacted=yes` — #1962, #1977, #1978, #1979, #1988;
`rescoped=yes` — #1967, #1976, #1982, #1994; **not a stream at all** — #1977, #1979, #1980 (the Backlog
manager's long-lived window) and #1978, #1988, #1992 (the planner's own window, open since 11 November).
**No `stream-usage:` comment** — #1963, #1964, #1974, #1990. **#1992's is the instructive one:** its
stream was **archived by the user before it finished**, so its window can never be read. **That figure is
lost for good, and it is the one failure mode the PR-comment mechanism does not survive.**

## WHAT `775` LEFT OWED

1. **`console-host-attach-schema`'s held worktree — GONE.** Not in `worktree.mjs list` any more.
2. **`#plsso`'s UAT rehearsal and the empty product-administrator lists — UNREAD this session.** Carry it.
3. **`#cjpzn`'s two values — UNREAD this session.** Carry it; every release still ends in a manual purge.
4. **`#dnsgp`'s cause — UNREAD this session.** One look and one toggle, still his.
5. **UAT and production `shelter_hosts` nullability — UNREAD.** `775`'s remedy still applies: **a bare
   allow rule would fix the refused Management API read.**
6. **`#shfil` and `#pimir` — UNREAD this session.** `#pimir`'s `drive-mirror.service` was last read
   `failed`; he has been home with the decrypt key since 29 November, so **read it before quoting it.**
7. **His unanswered question of 2026-11-25 — STILL UNANSWERED, and deliberately not raised**: he was
   mid-plan or mid-correction all day.

## FIVE LESSONS, AND FOUR OF THEM ARE THE PLANNER'S OWN MISTAKES

- **"NO SUCH EXCHANGE EXISTS" IS NOT A SENTENCE EITHER OF US CAN WRITE.** I told a peer session he had
  not been asked about receipt-number setup and had given no answers. **He had — in another session.** No
  session sees another's, so **the honest claim is "not in mine", and his own account outranks any
  transcript.** This is the single most reusable line in the edition.
- **DO NOT INVENT BUILDABLE WORK FROM AN ITEM'S PROSE.** On `#offbd` I wrote up "make a closed shelter's
  address answer a closed page" as a gap. **The whole chain already existed** (`worker/shelter.mjs`,
  `src/lib/public-site-request.ts`, `LockedLanding.tsx`). A peer corrected me; I verified it myself and
  dropped the edit. **Step zero exists because of this shape — and a planner is not exempt from it.**
- **CHECK LIVE SESSIONS ON AN ITEM BEFORE ASKING HIM ANYTHING.** I put two `#offbd` questions to him that
  another session was asking at the same moment. **He answered twice.** `list_sessions` is one call.
- **A SETTLED PROOF IS SETTLED.** The UPS backstop was re-measured and re-litigated three times in one
  day until he stopped it: *"This has already been settled by the backlog manager and all the previous
  testing. We are wasting time and tokens. Enough — stop. Reprosicuting proofs is a waste of everyone's
  time."* **His own run is the reading: 2 hours of continuous battery load for 10% consumption, measured
  by voltage drop, logs on the Pi.** Do not ask for it again.
- **A SELF-CONTRADICTING BRIEF SHIPS A REAL CONSEQUENCE.** The deliverability brief said both *"send
  through the path this feature would really use"* and *"DO NOT BUILD THE FEATURE IN THIS PR"*. **A real
  sign-in email with a dead link landed in his inbox.** Read every brief for the two instructions that
  cannot both be obeyed, and **no further sign-in test mail from a non-CooperJaidee sender.**

**One that is not a mistake, and is worth keeping:** **a symptom shared by every page of a section is a
property of the SECTION, not of the page you are investigating.** The Cooper page was missing from the
sitemap — so is every platform page, because `PLATFORM_SEARCH` is `closed`. **Check one sibling before
counting a symptom as evidence.**

## STILL OWED

1. **A PRODUCTION DEPLOY OF `0.52.0`, WHICH IS HIS.** Production carries none of this session's work.
2. **`#tstrm` — HIS RULING IS IN** (2026-12-02: the audit rows may go with a shelter we made for
   ourselves). **It is not a flag:** `0121`'s `audit_log_no_update_delete` refuses every delete to
   everyone, so this is a **narrowly scoped migration** that leaves the guard standing for every other
   row, and **the prohibition on weakening it is unchanged.** Then the production run, which is his or the
   planner's. **Do not generalise the ruling onto `#sndpt`**, whose audit rows are a real customer's.
3. **`#cpstr` waits on HIM READING the finished Cooper page** and saying it is right. It is live on test,
   English and Thai, verified independently. **Do not tick it for him.**
4. **`#pcedt`** — the content editor redesign, his own direction: *"This page needs to be a mirror of the
   pages just editible, the current layout is completely unusable."* **Sequenced after `#cprdr`** because
   both reach `cooperText()`.
5. **FOUND, NOT FIXED: `systemctl show lanna-care-test -p User` prints `User=root`**, so every test deploy
   keeps putting root-owned files inside the test clone. **Changing the unit is `/etc` and his.**
6. **`.plan-day.md` for the day's last four plans**, and **the fourteen leftover worktrees.**
