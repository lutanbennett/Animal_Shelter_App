# A bills tally at the top of the backlog page, until the loading is finished

Lutan, 2026-12-26, asked for a running tally of bills, receipts and bank payment slips, loaded and not loaded, *"added to the top of the
backlog page until we have completed everything so that I can see the progress"*. Slips are counted his way: *"just be number of bills
without a slip not how many images remain"*.

- **Counted, not typed.** `scripts/bills-tally.mjs` reads production (read only) and writes `.local/bills-tally.json`;
  `scripts/gen-backlog.mjs` draws it above the epics. No file, no panel, so other checkouts are unchanged and the way to finish is to
  delete the file. The panel carries the time it was counted, because the page is a snapshot.
- **Counts only.** The repo and the script name no bill, shop or amount. The list of what is still to load is private, in `.local/`.
- **Loaded bills** are the shelter's bills that are not cancelled. **Not loaded** is the held-back bills left on Lutan's answered sheet plus
  the one waiting for a copy from the clinic. The two he wrote off are counted nowhere.
- **Receipts** are the photos and files collected; one counts as loaded when a live bill carries it by file name. A held-back bill counts
  as loaded once its photo is attached or it is marked loaded in the private list.
- **The slips row may never reach 100%**, because a bill paid in cash has no slip. The page says so rather than leaving it to look stuck.
- **What it cannot see:** a bill nobody has recorded anywhere.
