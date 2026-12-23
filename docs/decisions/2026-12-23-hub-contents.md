# Hub contents: Bills sub-hub, sentences, Security, Residents labels (#nvsix t4, t5)

2026-12-23. Follows `2026-12-23-six-subject-hubs.md`.

- **Bills is a third sub-hub** under Money (`SUB_HUBS.bills`): list, add, owed, utilities, vet costs, import, settings. Money's page shows one Bills tile; the pages are no longer loose tiles. Still no third level.
- **Medical and Set up** already held their pages; the label-only tiles in them (appointments, triage, weight, medical photos, medical diets, the five imports) now carry a one-sentence description, English and Thai, from `hubs.notes` keyed by path (a fallback used only when a page has no tile of its own).
- **`/admin/security`** now sits on The shelter hub (admin only, as before).
- **`/admin/setup` is NOT in the registry.** Its guard is `requireAnyPageIn("settings")`: it names no activity, so none was invented. It needs a card decision before it can be registered.
- **t5:** English group labels "Animal care", "Animals today", "Your animals and people" now say Resident care / Residents today / Your residents and people. The sidebar label was already Residents (t2). Thai wording (สัตว์) is unchanged: it has no separate word for resident.
- Coverage: see the PR body.
