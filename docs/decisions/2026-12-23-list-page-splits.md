# The bills split applied to the other list pages (#fmspl t5)

Lutan, 2026-12-23, having seen the shipped bills page, said to apply the same shape to the other pages. Same shape as PR #2652: the create form on its own `…/new` route, the list stays at its address with a button to the form, a `routes.ts` entry gated by the activity the create action asks, the route listed in `write-requests.ts`. No migration, no new card.

| Page | Result |
|---|---|
| /admin/medications, /units, /blood-test-types, /immunization-types, /procedure-types | Split together as a set. `/admin/<x>/new` asks `reference.types` (edit), as the list and each create action do; medications and units keep the item-settings check the list already had. |
| /deliveries | Split. `/deliveries/new` asks `stock.delivery`. The old `?tab=diets` and `?cost=` links to the list redirect to the form, so a bookmark or a link from a bill still lands on the form. Links that meant "record a delivery" (Stocktake, both stock pages, the record_delivery job) now point at the form. |
| /management/clinics | Split (it is the clinics page, `0564`). `/management/clinics/new` asks `clinics.list`. |
| /management/clinics/[id]/doctors | **Not split.** Its Add doctor form takes the "works elsewhere" picker that the table's merge also uses, and the route is dynamic; a separate page would load the same data twice for a one-field form. Left for the planner to decide. |
| /management/recurring-jobs | **Left alone** by the brief; not opened for use. |

The button on each list is drawn unconditionally: each list page already refuses a login the create action would refuse, so the two cannot disagree.

Found, not fixed: adding an immunization type with the interval left blank fails with a not-null error on `interval_months`, though the form says blank means one-off. That is older than this change.

Manual lines that name a form moved here: for nvsix-manual-pages or the planner (not edited by this stream).
