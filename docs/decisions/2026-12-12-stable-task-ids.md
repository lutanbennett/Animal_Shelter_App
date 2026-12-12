# Backlog tasks get a stable id

**2026-12-12, `#tskid`. Asked by Lutan:** task numbers "move and change every time a task is closed
and then you have to crawl though any dependency tags to redo those".

- A task may carry `id: "t<n>"`, unique within its item, never changed or reused. No counter is stored:
  the next id is one past the highest the item has used, because done tasks stay in the file.
  (A task deleted outright, say when grooming merges duplicates, would free its id: tick it instead.)
- `blockedBy` may be `<item>.t<n>`. The `t` means an id can never be read as a position.
- The number a person reads stays the position among open tasks; the page and terminal translate.
- A tag naming a done task is a problem, as a position that no longer exists was: drop the tag.
- **Order, because the data lives on `backlog` and the code on PR branches:** (1) code accepts both;
  (2) data gains ids and tags are rewritten; (3) the id is required and positional tags are dropped.
- A positional self-reference is not rejected in step 1: `main` holds one (`#bdsln` task 4, slid when
  the schema task was ticked), and a PR cannot fix data it does not own. It is corrected in step 2.

## Done (step 2 and 3)

- 331 tasks were given ids and 65 open tags rewritten, each proven to resolve to the same task object
  (backlog commit 1ae9c93db). The id is now required and positional tags are refused.
- **A blocker that is done is dropped, and this is a rule, not a side effect.** A position silently
  moved to whatever came next; a stable id keeps naming the finished task, so the check refuses it and
  whoever ticked the task removes the tag.
- Three tags that had slid (`bdsln` tasks 4 and 5, and `blimp`'s upload split) all meant `bdsln`'s
  schema task, which is done, and were removed. The bill load still waits through `blimp`'s own chain.
