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
