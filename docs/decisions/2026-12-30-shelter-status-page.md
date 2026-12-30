# The Shelter status page's shape (#dhlth t7, #stpie t2)

- `/platform/status`, behind the same gate as the console (`is_product_admin()`, a list of people, not a card). Anyone else gets not-found.
- Five sections, Waiting, Storage, Account, People, System, each with the open shelters in one grid in the same order, so a shelter sits in
  the same place in every section. Closed shelters are left out: nothing about them is waiting on anybody.
- The waiting graph, the per-type counts, health tiles and alerts moved here from the console home. The per-type counts are now bars on one
  scale, drawn for every shelter at once, and only types that are waiting somewhere are listed. The press-to-open list
  (`ShelterCounts`, `waiting-actions.ts`) is gone.
- Health and alerts are shared plumbing, so they are not split by shelter. Drive and calendar status are per shelter and sit above them.
- People is a count of live main roles from `product_admin_shelter_access` (no names). That function needs the second sign-in step, so
  without it the section says so and links to it.
- One `StoragePie` draws the console card and the Storage section. Amber at 80%, red at 95%, as System status. Own Google storage
  (Drive connected or dead) shows the amount used only, because the console does not know the limit. Otherwise "No storage connected".

Waiting for #dhlth t8 (needs a migration): animals in care, arrivals, adoptions and deaths belong in Waiting's neighbour, a new
"Animals" section; activity and overdue vaccinations/blood tests there too; enquiry and donation counts under Account.
