# Backlog manager handover — edition `2`, 2026-12-02

**This is a DELTA against `1`.** It keeps nothing from its predecessor by repetition: read edition `1`
in git history (`git log -p -- docs/backlog-handover.md`) for the grooming rules, which all still
stand. What is here is what edition `1` got wrong, and what a **filing** round needs that a grooming
round does not.

**It outranks nothing.** One chat reads it, one round replaces it, and a wrong line is corrected by its
successor rather than by a reviewer.
**Nothing here outranks `CLAUDE.md`, `docs/backlog.md` or `.claude/skills/plan-day/SKILL.md`.**
**Read first:** `CLAUDE.md` → this → `docs/backlog.md`. **The next edition is `3`.**

> **Never carried forward: anything read from the repo** — item counts, line numbers, which items are
> open, which streams are live, what is in `Next up`. **Re-read every time, never diffed.**

**EDITION `1` WAS WRITTEN ABOUT A GROOMING ROUND. THIS ONE IS ABOUT A FILING ROUND**, which is most of
what the role actually does: on 2026-12-02 Lutan sent eight new requests and three fault reports across
one evening, each arriving as a sentence or two. **Nothing was groomed and `Next up` was not touched, so
that obligation is still owed** — do not read this edition as having discharged it.

---

## TWO CORRECTIONS TO EDITION `1`, AND BOTH COST ME A ROUND

**1. THE PAGE GENERATOR IS IN THE REPO NOW, AND IT TAKES A CHECKOUT, NOT A FILE.** Edition `1` says
`node .local/gen-backlog.mjs . .local/backlog.html`. It is **`scripts/gen-backlog.mjs`**, tracked, and
its second argument is a **repo path** whose `docs/backlog.md` it reads:

```
node scripts/gen-backlog.mjs C:/Development/Animal_Shelter_Backlog <out>.html
```

**Pass the BACKLOG WORKTREE, not `.`.** Given `.` it renders the main checkout's copy, which does not
hold anything you filed on the `backlog` branch — and it says so only in one quiet line naming the
commit it read. **I generated a page that silently omitted the item I had just filed**, and caught it
only by grepping the output for the id — before publishing, by luck of habit rather than by any
warning. **Do that grep every time**: it is one command and it is the only proof the page carries your
work. There is **no `BACKLOG_MD` variable for this script**; that
belongs to the spreadsheet below.

**2. THE SPREADSHEET GENERATOR IS NOT IN THE REPO AT ALL, SO YOU PROBABLY DO NOT HAVE IT.** Lutan reads
a spreadsheet as well as the page — `Cooper Jaidee backlog.xlsx` and a `.csv` beside it, on his Desktop
— and asks for the two to be synced together. The script that builds it, `make-backlog-sheet.mjs`,
lives in a **session scratchpad**, which a reboot or a cleanup can clear, and it carries a
**hand-written `ROWS` map**: one entry per open item, with a plain-English description written for him.
**It cannot be regenerated from the backlog, so a new session starts with neither the script nor the
descriptions.** Filed as a backlog item. Until that is fixed, if he asks for the spreadsheet and you do
not have the script, **say so plainly rather than building a different one** — a second sheet with
different wording is worse than no sheet.

**What it does, so a successor can recognise it:** reads `BACKLOG_MD` (point it at the backlog
worktree), writes the two files, and holds **two assertions** — every open item has a row, and no row
belongs to a closed item. **Those assertions are the instrument, not a nuisance.** They are how this
session learned that four items had shipped while it worked, each named in the failure, and they are why
the sheet cannot quietly drift. **Never clear a red by deleting the check.**

## WHAT A FILING ROUND IS FOR: THE MEASUREMENT, NOT THE FILING

**READ THE CODE BEFORE YOU FILE A REQUEST AS WORK.** Three of 2026-12-02's requests described things
that already existed, and in each case the item's whole value was saying so:

- *"add the activity based access controls to the features … recurring tasks, stocktaking and inventory
  control, purchasing, online store"* — **all five already existed, with cards and pages.** The real gap,
  found only by reading the catalogue against the stored assignments, was that most activities have
  never been put to anyone and a handful are carried by **no card at all**.
- *"listed in the features on the cooperjaidee.org site"* — the feature pages existed; reading all of
  their copy was what showed which of his areas appear in none of it.
- *"workflow for logging in through CooperJaidee.org home page …"* — **three of his four steps were
  built**, including the function that already asks the database which destination a login can reach.

**Filed as worded, any of those would have had a stream rebuild working software.** The pattern: find
the code path that would implement the request, and file the **difference**.

**SAY WHAT IS NOT ESTABLISHED, AND NAME THE ONE READ THAT WOULD SETTLE IT.** An item that presents a
derivation as a measurement is the thing that wastes the next session. Write *"derived from the code; I
did not read production"* when that is what happened, then give the cheapest observation that decides it
— ideally one Lutan can make in half a minute on a screen he is already looking at.

**TWO MECHANISMS CAN PRODUCE THE IDENTICAL SYMPTOM. DO NOT PICK ONE.** A trial shelter rendering another
shelter's name is either a name **fallback** (this shelter is served, its own name is empty, so it
borrows the default) or a **host** mapped to the wrong shelter (a correct reader, the wrong tenant).
Both print the same words, so the symptom cannot choose between them. **I filed it asserting the first
and amended it within the hour**, once a measurement showed the two were indistinguishable. The repair
was to carry both and name the distinguishing observation — *whose animals appear once you are inside*.

**READ WHAT OTHER SESSIONS FILED BEFORE YOU TRUST YOUR OWN DIAGNOSIS.** The measurement that split that
diagnosis was sitting in an item a release manager had filed **minutes earlier**. The `backlog` branch
takes commits from other sessions while you work, so **re-read before amending**, and expect the open
set to have grown since your last look.

## THE SECTION TRAP THAT IS NOT IN `CLAUDE.md`

Edition `1` and `CLAUDE.md` both warn that `check-backlog-sections.mjs` tests **position only** and will
never catch a wrong section. This is the specific one that caught me, twice in one evening:

- **`## Public website` is the SHELTER'S own site** — its Google Business Profile, its Search Console,
  its launch.
- **Everything about `cooperjaidee.org`, the product site, is filed under `## Architecture`**, alongside
  the items that built its pages, its questions page, its search behaviour and its content editor.

I filed two product-site items under `## Public website` and Lutan corrected it in three words.
**Before filing, find a sibling item on the same subject and put yours where that one lives.** That is
one `grep` and it is more reliable than reading the section names.

## PRODUCTION READS YOU ARE ALLOWED, AND THE ONE YOU ARE NOT

Twice this evening an item nearly went out saying *"not established"* where a read-only script settles
it. Both of these ran clean, **bare — no pipe, no `cd` prefix**, or the classifier refuses them:

```
node scripts/apply-migrations.mjs --status --env production
```

```
node scripts/check-shelter-settings.mjs --env production
```

The first says what production has applied and whether that matches `origin/main`; the second reads the
fallback shelter's own stored names and reports where they differ from the code's. **Look for an
existing `check-*.mjs` before writing "I did not read production".**

**What you may not do: write a migration, or any other script, whose purpose is to read production.**
That was attempted earlier in the same session and correctly refused. A refusal is to be reported, not
routed around.

## STATE, RE-READ EVERY TIME

- **A worktree is set up and has never had a session opened on it**:
  `Animal_Shelter_product-feature-bands`, branch `claude/product-feature-bands`, port 3003, carrying a
  `.brief.md` for two new bands on the product site's feature list. **It is `reserved`, not a leftover —
  do not `done` it.** Lutan opens the session on it himself, per `CLAUDE.md`.
- **`guarded-install` has not run in the main checkout.** It refused because another session's `next
  build` held the folder, which is correct behaviour and must not be forced. The main checkout's
  packages may therefore be behind the day's merges; re-run it once that build has finished.
- **One decision was taken on 2026-12-02 and must not be put to him again:** crossing from the product
  front door into a shelter without a second sign-in is to be a **one-time handoff token** — his words,
  chosen over widening the auth cookie to the parent domain and over moving shelters onto paths of one
  host. Both rejected shapes are recorded in the item so nobody revives them; **widening the cookie is
  one line, and it is the one somebody will reach for.**
- **The Customer priorities panel was not read this round.** Edition `1` is right that it is the
  clearest statement of what he wants next. **The next grooming round still owes that read, and
  `Next up`.**
