# Backlog items become stories with tasks under them (2026-12-09)

**Lutan, 2026-12-09:** *"we need the backlog items as user stories and then we need individual tasks
under each user story, that will allow us to work through the action items and be in agreement
regarding next action and who should it be allocated to"*. After seeing a rendered sample: *"let's apply
it to the backlog page and give it a go"*.

## Decided with him (four answers)

| Question | Answer |
| --- | --- |
| Story format | The item as it is: id, locked short name, long title. Nothing rewritten. |
| Item state | **Derived** from its tasks. No hand-set tag. |
| Task owner | The nine states we already had. |
| Migration | All open items at once (58 on the day). |

## Why

Every item mis-allocated on 2026-12-09 had more than one next step with different owners, squeezed
into one tag (`#mlogo`, `#qr3dp`, `#sndpt`, `#bcats`, `#bilui`). One tag names one owner, so the item
took whichever task its last editor had in mind and the rest vanished.

## What shipped

- `docs/backlog-tasks.json`: item id to an ordered array of tasks. Open task `{ text, state, by?, since, blockedBy? }`;
  finished `{ text, done }`, kept so the story shows what was done. Drafted from the 2026-12-09 audit;
  **a draft for Lutan to correct**, since agreement is the point.
- A story's state is the state of its **first open task**. Tasks are numbered among the open ones
  only (`mlogo.2`), which is what `blockedBy` uses. A done task is unnumbered, so ticking one renumbers
  the rest; a `blockedBy` pointing past a tick is a finding, not silently wrong.
- `scripts/check-backlog-tasks.mjs` (blocking; pre-commit with `--staged`; its own CI job, which also runs
  on pushes to main so a `backlog`-branch edit is caught): every open item has an open task, states valid,
  `decision` has `by:`, dates parse, no `since:` in the future, every `blockedBy` names something real,
  no tasks for an item that is not open (a ticked story leaves the file).
- `backlog-waiting.mjs` lists **tasks**, each naming its story (`--who lutan`, `--state`, `--stale`, `--stories`).
- `gen-backlog.mjs` renders the task list under the short name; the badge and filter use the derived state.
- `check-backlog-waiting.mjs` keeps the name rules and the proof-line rule, now keyed on a story whose first
  open task is `lutan`. Its tag rules are gone.
- **Retired:** the `<!--waiting:-->` tag on open item lines (58 stripped; ticked items keep theirs, being history),
  `check-backlog-tags.mjs`, `lib/backlog-tag-guard.mjs`, their tests, the hook line and the `backlog-tags` CI job.
  They had to go in one change: stripping the tags fails the guard. **This closes `#tgsmd`** by removing the
  guard rather than patching it: with no hand-set tag, a same-day second honest edit cannot be refused.
- `CLAUDE.md`: `backlog-tasks.json` is the **third** file the `backlog` branch may carry (same reasoning as the
  names file: backlog data, read by checks, executed by nothing), and every stream updates its story's tasks as
  it finishes work. That edit is why this is a PR and must never ride in on the `backlog` branch.

## Two differences from the old tags that are correct, not bugs

`#drtre` now derives `buildable` (its first task, re-reading the tree, can be done now) and `#qr3dp` derives
`buildable` (a scanned kennel tag landing on `/login` is software; the two answers come after). One tag could
not say that part of an item is doable now and part is waiting.

## Not done

The two `.gitattributes` lines pin the two JSON files to LF, as `backlog.md` is. Nothing else about names changed.
