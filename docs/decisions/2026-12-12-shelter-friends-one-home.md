# Shelter Friends are managed in one place

2026-12-12, `#frpar`. Lutan: *"shelter friends are managed in one place (in shelter friends) so adding and removing
happens there"*, and *"the tagging can still show against the contact or supplier"*.

- **The card moved, it was not cut down.** Management → Shelter Friends could only reorder and publish. Editing, the logo,
  the preview, translations and Remove existed only on the contact and supplier pages, so the card now lives at
  `/management/shelter-friends/[id]` and those pages show a `FriendTag`. The tag links there only with `friends.manage`,
  the activity the page asks.
- **What a `friends.view` login lost:** the read-only card on the contact and supplier pages. It now sees the badge only.
- **The wizard had no type filter for existing businesses**, although the backlog item said it did (the type control was
  only on "new business"). It gains two toggle buttons labelled with the existing "Partner" and "Supplier" words, preset
  by `?type=`, and tapping the lit one shows both. No new strings.
- **Suppliers had no "Add a Shelter Friend" button**, only the Make action on each supplier's page that this removes, so
  Management → Suppliers gains the same button Contacts has, drawn with `friends.manage`.
- `createFriend` and `createSupplierFriend` are gone: the wizard's `addShelterFriend` is the one way in.
