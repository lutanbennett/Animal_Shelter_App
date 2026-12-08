# The spending page adds itself up (#cstrn)

Supersedes the typed list of `2026-12-06-where-the-money-goes.md`, on Lutan's instruction of 2026-12-08: *"We should have this tally
running so each month the outlay increases based on recurring costs"*, and the AI plan may later drop to a cheaper one.

## Shape (0503)

- `platform_costs`: what it is, one-off or recurring, the period in months (1 monthly, 24 biennial), currency.
- `platform_cost_rates`: amount (null = not known yet), start date, end date, "date is approximate".
- A changed price is a second rate row with the first end-dated, so earlier months keep the old figure. A row per rate under one cost,
  rather than a separate cost per rate, so the page can show one line with its history or a single sum.
- No total is stored. A recurring rate is paid on its start date and each period after, up to today or its end date.
  A recurring rate with no start date (the domain) counts once, and does not grow until a date is entered.
- His relative dates are stored as mid-month (the 1st for Drive) and marked approximate. The page prints those as month and year,
  and rounds an approximate sum of 1,000 or more to the nearest 100 behind the word "About".

## Why the view answers without a shelter

`public_platform_costs` is installation-level, listed with `public_platform_content` in `check-public-views.mjs`. These are the
project's own costs, public so a stranger can read them. The tables have no shelter column, no app screen writes to them, and the only
write is the product administrators' function, so no shelter's own spending can land there.

## Who may edit: the product administrators' list, not a card

The brief asked for a new card. Asked on 2026-12-08, Lutan chose the product-administrator list. A card is handed out inside a shelter,
and a shelter's Admin holds everything, so a card would have let any shelter edit the project's public figures. Same gate as the other
console screens (`is_product_admin()` and the second sign-in step), recorded in the hard-coded security register with them.

## The two open questions

- **A changed rate shows its history** on the one line, each figure with its dates, and one spent-so-far sum. Showing only the sum
  is a change to the page alone.
- **A missing date is left blank.** So is a missing amount; never zero.

## Not built

- Money coming in is still the typed line at Platform -> Content. Dev holds a placeholder there; production holds none.
- Cost names have no Thai: a Thai reader sees the name as typed. The page's other words go through the translation queue as before.
- The editor offers no currency choice; every cost is THB (the column allows others, and the page never adds across currencies).
- The old `items.N.*` console lines are no longer read; any left in a database appear under "Other lines".
