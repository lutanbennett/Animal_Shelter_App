# The backlog page's rows carry the short name, not the long title

**2026-12-01. Lutan, after a round of status creeping back into titles:** *"Rather than
rewrite can we use the short title on the backlog page? This may be a cheaper fix and it's
only an issue when I'm going through the backlog to work on priorities."*

## What was wrong

Open backlog titles have drifted back into status reports — "BUILT…", "FIXED IN THE DATABASE
BY `0450`", "ONLY HIS PRESS IS LEFT", "`#psreg` IS TICKED, SO THE BLOCKER THIS TITLE NAMES IS
GONE". Measured on `43bdae0e4`: 45 open items, median title **113 characters**, longest
**309** against a 320 limit, **22 of 45 over 120 characters**, at least 16 carrying a status
word and 10 a date (the word search was case-sensitive, so those are floors).

**This is not carelessness — the rules ask for it.** `docs/backlog.md`'s own header says
*"A title says WHAT THE ITEM IS **and WHERE IT STANDS**"*, and `CLAUDE.md`'s answering-a-decision
rule says *"Rewrite the title so it alone says what is still open."* Both instruct a writer to
put status in the title. `check-backlog-titles.mjs` forbids only `WAS:` and `SUPERSEDED` — the
vocabulary of the 2026-11-17 round — and its own comment admits it measures *"length and two
words, a proxy"*.

## What was decided, and why it is the cheap one

The page is the surface Lutan reads when he picks priorities, and **every open item already
carries a short name** in `docs/backlog-names.json` (three to six words, unique, locked against
drift by `check-backlog-waiting.mjs`) **and a `waiting:` tag**. The page was already rendering
the name in bold — with the full long title underneath it in muted text, which is what made the
wall.

So: **the collapsed row now shows the id, the short name and the status chip, and nothing else.
The long title moves into the item's body as its lead sentence**, where it has always belonged
and where it is still read in full the moment the item is opened. Nothing is lost and no title
is rewritten.

- `scripts/gen-backlog.mjs`: the summary drops `<span class="lt">`; the body gains
  `<p class="tlead">` carrying the same title, for items that have a name.
- `scripts/lib/backlog-page/head.html`: `.lt` is gone, `.tlead` replaces it.
- An item with **no** name still shows its title in the row, unchanged — that is the fallback
  for ticked items and for anything filed before the names file existed.

`tlead` rather than `lead`: `lead` was already the Priorities intro paragraph's class and had no
style of its own, so styling it would have changed that paragraph's appearance by accident.

## What this does NOT fix, on purpose

**The titles in `docs/backlog.md` are untouched**, so anything else reading them — the planner,
a brief, `grep` — still meets the status prose. This was Lutan's call: the problem he has is
scanning the page, and rewriting 45 titles plus the two rules that ask for them is a larger
change he can make separately. The diagnosis above is recorded here so that change, if it is
made, does not start by re-deriving it.

One piece of it is genuinely his and must not be removed quietly: **`PROOF OWED:` is a status
prefix he asked for on 2026-11-20** so that items built-but-unproven stopped being lost. If
titles ever stop carrying status, that needs a home of its own — most naturally a `waiting:`
state.
