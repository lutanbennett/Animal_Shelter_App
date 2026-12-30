# #mrhub t3 and t8: how the Facility set-up hub was built

The shape is `2026-12-30-mrhub-shape.md`. Choices made while building:

- **Address `/facility-setup`**, under Place and things. It opens on `facility.enclosures` read or `facility.signage_print` read.
- **Forms stay on their pages.** "Add or edit zones / enclosures" and "Edit the map" are buttons to `/admin/zones`, `/admin/enclosures`
  and `/admin/facility-map`, drawn for `facility.enclosures` edit. Those three lose their own tile in the menu for anyone who
  opens the hub (`replacedBy`); the old addresses still work.
- **Spaces free** is capacity less animals there, per enclosure, never below zero, so one over-full enclosure does not hide space
  elsewhere. An enclosure with no capacity counts no spaces. Animal counts use the same read as `/enclosures`.
- **On the map** counts on-site enclosures only; the editor cannot place off-site ones. Shown to edit logins only, as the shape says.
- **The Enclosures screen keeps its QR codes and Playing cards links**, renamed, and gains a Facility set-up link. The task text
  said the Playing cards link stays until the hub replaces both; the brief asked for "QR codes" to read on that page, and the
  link is how a phone user finds it there. Removing the two links is a one-line change if Lutan wants it.
- **Residents** is not touched here: the Actions-bar link to Playing cards belongs to #onebx t13 (another stream).
