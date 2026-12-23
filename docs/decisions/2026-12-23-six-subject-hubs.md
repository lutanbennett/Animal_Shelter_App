# Six subject hubs as pages (#nvsix t2)

2026-12-23. Task t2 of #nvsix, agreed by Lutan the same day. Design: `2026-12-22-navigation-two-surfaces.md`.

## What changed

- The registry's hub keys are now **residents, money, place, people, publicFace, shelter** (were animals, money, place, people, publicFace, running, settings). A placement may name a `sub` hub: **medical** (under Residents) or **setup** (under The shelter). `SUB_HUBS` in `src/lib/permissions/routes.ts` fixes the parent of each, so a sub-hub cannot have a sub-hub: there is no third level.
- Each hub and sub-hub is a page, `/hub/<key>` (`src/app/hub/[hub]/page.tsx`), drawn by `hubPageTiles` in `src/lib/menu/hub-pages.ts` from the registry. A tile is drawn only if `canOpen` says the login's cards open it; the page opens for anyone who opens one tile (`requireAnyPageInHub`). Admin sees all through `can.ts`, unchanged. No role is named anywhere.
- A tile's sentence is the one the page already had on its old landing. A page that never had one is a label-only tile, except a short list of sub-pages reached from their parent (`SUB_PAGES`: Bills' new/settings/import/utilities/vet-costs, playing cards, remembered names). The sidebar still lists every page.
- The sidebar accordion is unchanged in shape (t3 retires it); its headings now carry the six names and each opens with an "Open the page for this subject" link.
- **The old three pages (/operations, /management, /admin) are kept as they were**, so every address, tile and manual reference still works until t3 retires them. Nothing redirects.

## Where each registry entry went

- **place:** /stocktake /deliveries /maintenance /enclosures /enclosures/playing-cards /management/stock-usage /admin/enclosures /admin/zones /admin/facility-map /admin/units /admin/stocktaking
- **shelter:** /management/dashboard /management/foundation-papers /management/foundation-papers/board-ids /management/recurring-jobs /management/files /management/drive-links /management/translations /admin/sign-in-buttons /review /admin/status /admin/held-files /admin/google-connection /admin/recent-changes /admin/assistant
- **shelter/setup:** /admin/setup/import/zones /admin/setup/import/enclosures /admin/setup/import/residents /admin/setup/import/contacts /admin/setup/import/placements
- **publicFace:** /projects /outreach /management/events /memes /reels /website-updates /photos/approve /text/approve /admin/website
- **residents/medical:** /appointments /upcoming-visits /clinics /management/sterilisation-drives /management/clinics /operations/medication-list /medical/triage /medical/weight /medical/photos /medical/diets /management/medications /management/prescription-exceptions /management/health-schedule /admin/immunization-types /admin/procedure-types /admin/blood-test-types /admin/medications
- **residents:** /operations/feeding-list /photos/add /management/animal-reports /management/diets /admin/diets /admin/intake-date /uploads/waiting /awaiting-documents /admin/origins
- **people:** /contacts /management/contacts /management/shelter-friends /admin/who-does-what
- **money:** /management/purchasing /management/suppliers /management/suppliers/remembered-names /suppliers /management/donations /management/campaigns /bills/owed /management/merch-shop /management/tax-pack /management/expenses /management/cashflow /admin/shop /bills/utilities /bills/vet-costs /bills/list /bills/new /bills/settings /bills/import

(`hub/sub` shows a sub-hub placement. Entries not listed are unchanged: `/residents` is a fixed sidebar link until t6, `/admin/security` is a fixed footer link.)

Judgement calls: settings sit with what they configure (diets, intake date, origins under Residents; vaccination, procedure and blood-test types and medications under Medical; enclosures, zones, units under Place and things); suppliers under Money; sign-in buttons, held files, Google connection, status, recent changes, the assistant log and the dashboard under The shelter; events under Public face; Who does what stays under People. Origins is placed only; its page belongs to ostry-archive-origin.

## Coverage

`check-menu-coverage.mjs` output before and after is byte-identical (39 pages unreached by any single card, red before this change; for example `/admin/enclosures` via `facility.enclosures`, `/management/prescription-exceptions` via `bills.all`). The hub pages are not registry entries, and no entry's access changed, so no page a card could reach became unreachable. Those 39 are not this task's.

## Leftovers, for the planner

- `/admin/setup` is still not in the registry (its guard names no activity); the Settings page keeps its link. Set up's sub-hub lists the five imports only.
- `/admin/security` has no tile on a hub (it is a footer link, no hub placement).
- Several tile-less pages are label-only tiles; sentences for them are future work.
- The old landings remain a second copy of the menu until t3.
