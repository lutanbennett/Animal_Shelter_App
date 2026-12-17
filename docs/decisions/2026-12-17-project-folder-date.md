# A project folder is asked its date, and its Drive folder is named from it (#pjdat t2)

- The New folder form asks a date: blank, required, refused by `createProjectFolder` when missing or not a real day.
- The Drive name is `YYYY-MM-DD name` when a date is set, the name alone when not. One function
  (`projectFolderDriveName`), used by create, the path builder and rename.
- A category keeps its plain name even if its row ever holds a date: everything under it shares that folder.
- Saving Edit details with a changed date renames the Drive folder; a Drive failure is a warning, as for a rename.
- Nested folders: the same form serves every level below a category, so a nested folder is asked too. Nothing
  new was decided about nesting (t4 is Lutan's).
- Controls: the New folder form is drawn on `canWrite` (`projects.folders` at edit), which is what the insert's
  policy asks; the Edit details date sits behind the same. No new control was added outside them.

## Found, not fixed
- A folder whose Drive id was never cached (a first upload by a login that cannot write the row) is not renamed
  by a rename or a date change, and the next upload creates a new folder under the new name. Name renames already
  behaved so.
- The same applies to an older folder that has a date but no cached id and already exists in Drive under its
  plain name: the next upload looks for the dated name. Relevant to t5's backfill.
