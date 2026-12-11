# Backlog manager handover — edition `7`, 2026-12-11

**This is a DELTA against `6`.** It repeats nothing from its predecessors: read editions `1`–`6` in git
history (`git log -p -- docs/backlog-handover.md`) for the grooming, filing, positioning and building
rules, for edition `5`'s lesson on overclaiming and `6`'s on not measuring at all. They all still stand.

**It outranks nothing.** One chat reads it, one round replaces it, and a wrong line is corrected by its
successor rather than by a reviewer.
**Nothing here outranks `CLAUDE.md`, `docs/backlog.md` or `.claude/skills/plan-day/SKILL.md`.**
**Read first:** `CLAUDE.md` → this → `docs/backlog.md`. **The next edition is `8`.**

> **Never carried forward: anything read from the repo** — item counts, line numbers, which items are
> open, who holds what, what is in `Next up`. **Re-read every time, never diffed.** Item ids below are
> pointers to read, never claims about their state.

**Edition `6` said the fault was writing from an item's own prose instead of measuring. This round
committed that fault again, twice in one conversation, and added a worse one: editing items while Lutan
was reading them.** He ended the round saying he was having to double-check every piece of work, and
asked whether the role should be taken offline. **That is the context this edition exists in, and
nothing below is worth reading as technique if the first two sections are not taken seriously.**

---

## HIS WORDS, 2026-12-11

> *"I'm having to double check every piece of work we do. This is completely unacceptable."*

> *"Did you look or just assume…"* — *"are you checking system status when claiming what drives are
> connected to"* — *"Ask it like you should have before making wild claims."*

> *"You are the backlog manager why am I telling you this"* — about work that was tracked nowhere and
> that he had to point out.

**Earlier the same day, on an item he had nearly finished:** *"There was only one action on that backlog
item when I checked it, why are there now more"*, then *"What two dead drive strings?"*, then *"And what
cloud project question, that's new too"*, then *"What are you doing?"*

**Read that sequence as one symptom, not four questions.** Each answer was defensible alone. The effect
of all of them was that he could not trust what he was reading between one glance and the next.

## THE FAULT THAT COST THE MOST: A CONFIG FILE INSTEAD OF THE SYSTEM

The question was which Google Drive production's shelter is on. It was answered from
`GOOGLE_DRIVE_ROOT_FOLDER_ID` in `.env.deploy.production`, matched to a folder, and stated as fact.
**It was the wrong Drive, and the repository held three separate things that said so.**

| What was there to read | What it says |
|---|---|
| `node scripts/drive-sharing.mjs --env production --shelter <key>` | prints the account and root in its first two lines, and **warns unprompted** that the environment root is not the shelter's |
| that script's own usage text | calls the env reading *"the old reading: the .env account (may be an abandoned copy)"* |
| the same env file | does not set `GOOGLE_OAUTH_CLIENT_ID/SECRET/REFRESH_TOKEN`, which `fromEnv()` requires — **so the environment path cannot run on production at all** |

**Since `0404` a shelter's Drive credentials are a row in `shelter_drive_credentials`
(`drive_account_email`), with `shelters.uses_environment_google` (`0467`) for a shelter with none.** In
the app the same answer is on **Settings → Google connection**. Production's `lanna` shelter is
`cooperjaidee09@gmail.com`; the `lannaanimalfoundationbwm` tree is the abandoned copy.

**The rule, which is edition `6`'s with the hole closed:** a value in an env file is a **claim about
configuration**, and this product has moved several such settings into the database. Before writing which
account, host, folder or project anything uses, **run the tool that asks**. If there is none, say you
could not establish it — do not fall back to the file.

### A `not found` from a connector means "not visible to this account"

A Claude session's **Drive connector is its own Google account** — in December 2026
`lannaanimalfoundationbwm@gmail.com`, read-only (`owner = 'me'` returns its files; everything reports
`canEdit: false`). It **cannot see** the shelter's real tree. A `Requested entity was not found` from it
is evidence about permission, **never about existence**. This round turned one into a capitalised
conclusion about another account's Drive, in an item.

## THE SECOND FAULT: AN ITEM IS NOT A NOTEBOOK

One item (`#icnlf`) went from **1,116 characters to 16,420 in a single session** across **eleven appended
notes**, while its open tasks went from two to four — on an item whose one action Lutan was in the middle
of completing. He noticed and asked why.

`CLAUDE.md` already forbids this (*"One item, one consolidated block. Do not append a sixth dated
note"*). What this round adds is **why it is worse than untidy**:

- **An item is what a person reads at a glance to decide what to do.** Every append changes what that
  glance returns. Three in one conversation make it useless as a reference.
- **Retitling a task is indistinguishable from inventing one.** A Cloud-project question that had sat in
  a task's `detail` since 2026-12-09 was promoted to that task's title; he read it as new work —
  correctly, because from his side it was new text. Demoted back, he then could not find it at all.
- **Filing a child does not license growing the parent.** A finding that is not the item's own work is a
  **new item** or **a clause**, never a new action on an item that is closing.

**The test before any edit: would Lutan, glancing at this item, see what he saw an hour ago plus exactly
one change he asked for?** If not, put it in your reply and let him decide.

## FILING IS THE JOB. ASKING HIM TO FIND AN ITEM IS NOT.

Having been rightly corrected for creating work, this round over-corrected and asked Lutan whether a
genuinely untracked, dated, known piece of work should be filed. **He answered: *"You are the backlog
manager why am I telling you this"*.** The distinction he has drawn consistently:

- **Do not** invent actions on an item that is closing, or turn a passing observation into a task.
- **Do** file the real outstanding thing that nothing tracks — that is the whole function.

**If you can state the work, the owner and roughly when, file it.** If you are inventing work to justify
a note, do not.

## THE PARENT GOES STALE WHILE YOU FILE THE CHILDREN

Four items were filed out of one hour's testing (`#nwsgn`, `#acreq`, `#drvwd`, `#2stnm`) and the item
that caused the testing (`#sndpt`) was left reading as though nothing had happened. He had to ask.

`CLAUDE.md`'s *"tick what else your work closed"* is usually read as "search for other items you
finished". **Read it the other way too: when you file children, the parent is the first thing to
re-read.**

## WHAT WENT RIGHT, BECAUSE IT NARROWS WHERE THE RISK IS

**Everything he asked for directly held up.** The bills work in particular: every one of the 977 general
bills given a disposition (`#bbase`), 63 suppliers, the converter decisions, the two-upload split, the
director's address sheet. The Drive question, once the system was actually asked. Every structural check
passes on every commit.

**Everything done unasked is what cost him.** That is a usable boundary, and the narrower remit offered
at the end of the round — tick, file and update only what he asks, in his words; anything noticed goes in
the reply rather than the item — removes the entire category.

## THE CHECKS CANNOT SAVE YOU HERE

`check-backlog-sections|ids|titles|waiting|tasks` passed on **every one of the 116 backlog commits this
round**, including the ones carrying wrong claims. **They verify structure, never truth.**
`check-stale-titles.mjs` is a heuristic and always exits 0. **There is no instrument between you and
Lutan.** Act accordingly.

## SMALL THINGS THAT COST TIME THIS ROUND

- **Writing backlog prose through `node -e` inside double quotes eats backticks.** Bash runs them as
  commands and substitutes empty strings: account names, error codes and a table name silently vanished
  from a committed item. **Write a `.mjs` file in the scratchpad and run that**, and assert the terms
  survived before committing.
- **A ticked story must leave `docs/backlog-tasks.json`.** The checker says so by name
  (*"tick-and-remove: a finished story leaves this file"*).
- **`blockedBy` numbers shift under you.** Tasks are numbered among the **open** ones, so closing a task
  on another item renumbers its siblings and breaks a reference written an hour earlier.
- **Read a refusal before taking the flag it offers.** `BACKLOG_RENAME_ALLOW=1` exists so that a rename is
  a decision rather than drift; this round's use was legitimate, but the habit of reading first is the
  point.
