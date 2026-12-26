# Navigator catalogue: pages derived, jobs and queues written (#ainav t9, t5)

**Derived (t9).** Pages are built from the route registry (`ROUTES`, `canOpen`) by #2813's `buildNavCatalogue`; this change reused it and built no second list. A test pins every everyday-words key to a registry path, so the navigator cannot name a page the menu lacks.

**Hand-written (t5): jobs.** `NAV_ENTRIES` holds four jobs (add a bill, import bills, record a delivery, weigh an animal): id, target path, href, the activity it needs, description, labels, words. A test proves each activity equals its target page's registry activity. An entry landing exactly on a page merges into it (id, words) instead of adding a tying second row.

**Derived: queues.** The review hub's own table (`REVIEW_TILES`, `partOpens`, `src/lib/review/queues.ts`) is the queue list, so the hub and the navigator cannot disagree and no second table was written (the item warned of this). Only words are added, by count key (`QUEUE_WORDS`); a test fails on a queue with none. 18 queues with a screen, including receipts with missing files (`queue.receipts.not_on_drive`).

**How a model will pick.** `catalogueForModel(perms)` returns only `{id, description}` for what this login may reach. The model returns an id; the app opens that entry's href. It never sees pages the cards do not open and reasons about nothing else. No model is wired here; the text matcher uses the same list.

**For #ainav t7 (either/or question):** the options to ask between are catalogue entries, each with an id and label.

**Not done:** the financial-year/date range on the queue is chosen on the page; the navigator does not parse years yet.
