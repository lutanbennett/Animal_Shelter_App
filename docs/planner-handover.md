# Planner handover — edition `794`, 2026-12-13

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `793`.** The epic rule and the bring-forward exception are unchanged; read `793` and `792` for them.

---

## Where things stand

- **The one bill path (`#bdsln`): steps 1 to 5 of 9 are merged.** Step 6 (vet costs, `bill-vet`) is set up. Steps 7, 8 and 9 follow one at a time: each but 8 changes the database.
- **After step 9:** release to production, split the descriptions into lines (`blimp` t27), rehearse on UAT (t28), load the 977 (t29). Lutan's review of the bill shape (t26) comes before any production load. Lutan asked for no shortcuts to this order.
- **Migrations `0525` to `0532` are on dev only.** Production needs them before the next deploy; `0532` immediately before it.
- **Batch 3 is set up:** `bill-vet` (3005, database change), `terser-advisory` (3006), `signin-refusal` (3007). All sonnet-5-5 / low.
- **He starts the sessions himself.** He did not say "run the day".

## Streams covered (merged, planned, since `791`/`793`)

epic-progress, plan-day-by-epic, partner-friends (#2326-#2328); empty-epics, supplier-kinds-app, bill-lines-schema, bills-export (#2329-#2332); bills-tables (#2333, #2334); task-ids (#2335, #2337); expenses-accordion (#2336); bill-entry (#2338); uat-guard, supplier-search, bill-review (#2339-#2341); suppliers-card, bill-receiving, header-speed (#2342-#2344); logo-mail, logo-speed, bill-maintenance (#2345-#2347).

**Twenty streams, every usage figure read. None is owed.** The counter restarts at **0**.

## Measured

**Floor (`tokens − messages`): 104k to 108k** across these streams. Re-measure; do not carry forward.

**Seventeen band readings** (left out: `bill-lines-schema` and the VAT pull request, rescoped; `supplier-search` and `bill-receiving`, compacted):

| In band | Over |
|---|---|
| partner-friends 258 (170-290), empty-epics 156 (143-170), bills-export 220 (170-290), task-ids 189 (170-250), expenses 194 (170-290), header-speed 207 (170-290), logo-speed 204 (170-290) | epic-progress 177 (143-170), plan-day 200 (146-175), supplier-kinds 281 (170-200), bills-tables 303 (230-285), bill-entry 377 (260-330), uat-guard 223 (143-170), bill-review 394 (250-320), suppliers-card 206 (143-170), logo-mail 180 (146-175), bill-maintenance 351 (250-320) |

**None came in under. Ten of seventeen ran over.** The quick-win row is the clearest miss: with a floor near 105k it leaves 40k to 65k for the work. **Proposed, not yet applied to `plan-day`:** quick win 175-225k, and bill-path steps 320-390k. Until it is, state the band from the table and say it has been running low.

## Findings to file (none is on the backlog yet)

- **header-speed:** `my_permissions()` could return `roles.show_menu`, saving a round trip on every page. Needs a migration.
- **suppliers-card:** `bill_kinds`' read policy does not ask `suppliers.directory`; `publish_shelter_friends` alone cannot add a new supplier business; the 2026-11-13 merch decision file is wrong about the insert policy. The first two bear on `sdcrd` t2.
- **supplier-search:** dev test rows "Sfind Pet Mart" and "Sfind Hardware" were left behind.
- **bill-maintenance:** a Correct bills holder cannot see photos on an old job bill (goes with step 9).

## Owed by the planner

- File the findings above on the `backlog` branch.
- Clear the merged worktrees (`/clean-streams`); `.plan-day.md` is behind the facts here.
- Republish the backlog page.
