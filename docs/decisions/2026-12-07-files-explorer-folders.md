# Files page: folders that look like a file explorer's (#fbrow)

**His instruction, 2026-12-07,** instead of any of the three options offered: *"can we make the folders look like normal explorer folders as a starting point"*.

**Built:** folder icons for each area and each owning record, a path bar with an up arrow, and files as large icons (thumbnail or file type icon, name, details; the full details on hover). Same queries and paging as stage 1. No schema change.

**A folder is a grouping of indexed rows, not a Drive folder.** Drive is never listed. Folder counts come from the same security_invoker view, so they count only what the login may see.

**No side tree.** The index has two levels (area, then owning record; bills have one). A tree would have to invent depth.

**Left to later stages:** filters, flattening, search, sorting, and any month or category sub-folders. Not built: drag and drop, rename, multi-select, preview pane.

**Proved on Test, 2026-12-07,** with Lutan's yes in chat: on `test-shelter-2` (its own Google connection row, not staged; not the environment account) a PNG and a PDF were uploaded, the folder counted 2 files, the thumbnail drew, and both opened (200, image and PDF). No code difference was needed for the account. The shelter's address was attached for the run and removed after.

**Found on the way, not fixed here.** Test's pages are served by the test Pi. Through it, a browser upload on that shelter's own address was refused ("Cross-site request refused."); with the Pi bypassed (`--no-pi`, since undone) the same upload succeeded. Likely cause, not proven: `refuseCrossSite` does not list per-shelter subdomains, and behind the Pi the Host header is not the public name. Production was not checked.
