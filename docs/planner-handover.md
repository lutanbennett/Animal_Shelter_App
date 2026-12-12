# Planner handover — edition `792`, 2026-12-12

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A DELTA against `791`. The backlog changed shape today and so did the planner's job: priority now lives
on the EPIC, not on the story.** Read `791` for the stream counter starting at 0; `790` for the
backlog-moved-overnight round; `789` for the per-file rate instrument. **None of it is repeated here.**

---

## PRIORITY IS SET ON THE EPIC. STOP RANKING STORIES

**Lutan, 2026-12-12:** *"If we do it by epic we can then have epics as our customer priorities"*, and then,
on how work is picked: *"the customer will say epic x is their priority and the planner and I work through
the epic as the priority, rather than ticking and sequencing every user story."*

`docs/backlog.md`'s `## ` headings are now **twelve epics, and their order IS the priority**.
**`## Next up` no longer exists** — anything that reads or writes that heading will fail.

- **Take the batch from the TOP EPIC and work down it.** Do not scan 79 open stories and rank them.
- **Order INSIDE an epic is sequence, not importance.** The old head line *"ordered by suggested priority;
  reorder freely"* is gone.
- **Pulling a story out of its epic's order is a decision between HIM AND THE PLANNER** — his words,
  *"that is a sequencing decision between myself and the planner."* Every other session **reports**: it
  writes the blocker on the task and leaves the story where it is. **Read those task notes when you plan;
  the order no longer carries that signal.** When you do move one, the reason goes in `.plan-day.md` and in
  what you hand him, so it reads as a decision rather than as a file that quietly looks different.

**`SKILL.md` IS WRONG AND WILL MIS-PLAN THE NEXT BATCH.** Step 4 still says *"Section and item order are his
priority for everything unranked"* and step 5 still ranks stories. **Fix it before you plan from it** —
filed as a task on `#epcpt`, and it needs its own PR because it is the skill, not the page.

**`#epcpt` is what he wants first**, and it is why it sits alone in the top epic: the epic list at the top
of the page with open counts and a done-over-total TASKS figure, so one word is a readable choice. **Print
the denominator** — the backlog went 71 → 79 today, and a bare percentage would go backwards and read as
lost work.

---

## A DESIGN THIS SIZE IS SETTLED WITH HIM, NOT BY A STREAM

**He was nervous while a design stream ran, said so, and was right:** *"I'm feeling nervous about this, the
stream has done some design and finished without any questions or check ins / This is a significant
structural change"*, and afterwards: *"this is why I was nervous about a stream building the design without
asking for my input."*

**The evidence is the design itself. NINE of its load-bearing decisions came from him in conversation and
NONE is discoverable in the codebase** — that Novel is the CMU hospital and already a clinic; that on-site
visits are volunteers from clinics; that a free visit needs no clinic at all; that vet invoices are per
animal; that one bill can still cover several, so lines are needed; that the delivery link should go and
there be ONE bill path; that a treatment line names the ANIMAL because other shelters will not use
appointments; that `is_clinic` exists to attach clinical records and to keep staff out of a hundred-supplier
list; and that a vet signs in to see residents scoped by clinic.

**THE RULE: a stream is the right instrument when the unknowns are in the CODEBASE, and the wrong one when
they are in his head.** Its only channel to him is a document at the end, so it cannot ask — he meets its
assumptions after they are written up. **Settle design of this size in conversation first, then give the
stream a decided thing to build.** That is a duller job and streams do it well.

**He also caught two things a stream was about to do that no check would have:** a partial supplier mirror
(add but do not remove, which looks safe and leaves UAT silently wrong), and **inventing the missing
suppliers to fill gaps — which would have made UAT pass and production fail.** A rehearsal that fixes its
own environment proves the opposite of what it is for.

---

## THE FLOOR HAS MOVED UP, AND FOUR OVERRUNS WERE MINE

**Nine readings today, floor (`tokens − messages`): 104.4k – 109.4k.** Against `791`'s recorded
**87.2–91.6k** (2026-11-21). **Record it, offer no cause, re-measure next time** — do NOT shift the scale
rows, which were measured from actuals and already contain whatever the floor was on their day.

| stream | tokens | band | reading |
|---|---|---|---|
| bills-converter-correctness | 269,498 | 260–320k | inside |
| bills-uat-rehearsal | 202,145 | 200–250k | inside |
| date-inputs-apply | 196,078 | 150–180k | over 16k |
| supplier-kinds-schema | 188,328 | 140–155k | over 33k |
| org-clinic-design | 303,888 | 145–190k | **rescoped — not a reading** |
| bills-vet-remap | 272,290 | 146–175k | **rescoped — not a reading** |
| clinic-optional-on-visit | 264,726 | 143–170k | **rescoped — not a reading** |
| supplier-duplicate-message | unmeasured | 140–170k | — |

**THE THREE BIG OVERRUNS ARE `rescoped=yes`, AND I DID THE RESCOPING** — the UAT reset folded into
`bills-vet-remap` mid-flight, the "done at the shelter" tick and its constraint added to
`clinic-optional-on-visit` after it started, and `org-clinic-design` corrected four times as he settled the
design. **That is a cost of changing the brief under a running stream, not an estimating error, and it must
not be used to inflate future bands.** The honest lesson is the section above: settle it first.

---

## STOP TRUNCATING OUTPUT YOU ARE MEANT TO READ

**Twice today, same shape, two different sessions:**

- A stream merged **#2319 and #2320 past a RED blocking check** (`hard-coded-security`) because it read a
  tail of `gh pr checks` that cut the failing line off. `main` sat red until another stream, blocked behind
  it, diagnosed it. It reported the mistake itself, which is to its credit.
- **I swept the backlog manager's uncommitted edit into my own commit** with `git add -A` in the shared
  `Animal_Shelter_Backlog` worktree. The commit-msg hook warns about exactly that, and I did not see it
  because I was piping hook output through `grep` to keep the checker lines short.

**In that shared worktree: stage NAMED PATHS, read `git status` first, and tell the backlog manager if you
see changes you did not make.** Both sessions commit there; history that cannot say who decided what has
lost the one thing it is for.

---

## PRODUCTION CHANGED TONIGHT — EARLIER COUNTS ARE STALE

All verified by reading back, all on 2026-12-12:

- **`0523` and `0524` applied** (525 applied, 0 pending, checksums matching). `0524`'s consumers are on
  `main` and production runs `0.56.0`, so **the column is live before the code that reads it** — correct
  order, but the next deploy depends on it.
- **Four supplier names fixed by him** after the rehearsal found they would reject **166 bills**:
  `Nam Ping → Namping`, `Pet Mart → PetMart`, `Wualai Agricultural → Wualai pet shop`, and
  `Changnoi Vet Clinic` now present. **62 suppliers, 0 archived, no two names colliding.**
- **Three Shelter Friends moved from suppliers to Partner contacts** (Solana Cryptocurrency, Cookie & Co,
  I Blue Paw) on production **and UAT**, profiles verified column-for-column. **No friend points at a
  supplier anywhere**, which removed a cascade hazard.
- **The invented clinic `LCA Onsite blood work` is deleted** and its 22 visits now have no clinic and the
  on-site tick. 5 clinics left; 0 visits with neither a clinic nor the tick.
- **UAT is an exact copy of production's base data** — 62 suppliers and 11 branches name-for-name, 21
  identical kinds, 977 bills loaded, 0 rejected. Verified by the planner from both databases, not reported.

---

## OUTSTANDING, AND WHOSE

- **Planner:** two visits carry a typed cost that also appears in the import file (15 Oct R-0016, 23 Oct
  R-0323) — **clear them before any production bill load** or `expense_report()` counts that spend twice.
  And `scripts/move-partner-friends.mjs` still needs its PR; it ran from a working copy.
- **Him:** review the 977 bills — `UAT-bills-for-review-FINANCIAL-DATA.xlsx` is on his Desktop, read out of
  UAT, so it needs no sign-in. And the 20 bills typed `Vehicle costs`, now a parent meant to hold none.
- **`#bbase` is the critical path and no session can clear it:** three tasks hanging off one sitting with
  the Director over the paper files.
- **What production needs for the bills load, in order**, is written up by the rehearsal in
  `docs/decisions/2026-12-12-uat-bills-rehearsal-reset.md`. Read it before planning that work.
- **`expac.4` must ride WITH the upload, not after it:** giving an expense a real supplier key. The importer
  already holds the matched name when it writes each row; done afterwards it is 1,100 bills revisited.
- **Never two migration-carrying streams in one batch:** `#kmove` and `#orgcl` both carry one.
- **`#lgcch` and `#mlogo` are the same route** (`/api/shelter-logo`): one stream takes both or they collide.

**Streams covered: 8 planned, all merged** — bills-converter-correctness, supplier-duplicate-message,
date-inputs-apply, bills-uat-rehearsal, supplier-kinds-schema, org-clinic-design, bills-vet-remap,
clinic-optional-on-visit. **Figures above are from their own PR comments; `supplier-duplicate-message` posted
`unmeasured` and no figure exists for it.**
