# Files page: folders that look like a file explorer's (#fbrow)

**His instruction, 2026-12-07,** instead of any of the three options offered: *"can we make the folders look like normal explorer folders as a starting point"*.

**Built:** folder icons for each area and each owning record, a path bar with an up arrow, and files as large icons (thumbnail or file type icon, name, details; the full details on hover). Same queries and paging as stage 1. No schema change.

**A folder is a grouping of indexed rows, not a Drive folder.** Drive is never listed. Folder counts come from the same security_invoker view, so they count only what the login may see.

**No side tree.** The index has two levels (area, then owning record; bills have one). A tree would have to invent depth.

**Left to later stages:** filters, flattening, search, sorting, and any month or category sub-folders. Not built: drag and drop, rename, multi-select, preview pane.

**Not proved: a thumbnail and a document opening from a shelter's own Google account.** The only dev shelter with its own connection (`test-shelter-2`) has no files, and its web address is not attached to the Test Worker (the name does not resolve). Attaching it (`shelter_hosts.attach_to_worker`, then a Test deploy) was refused by the session's permission check and was not attempted another way. No release note until this is proved.
