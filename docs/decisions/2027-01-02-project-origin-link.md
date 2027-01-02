# A project names its origin (#prlnk t1, migration 0691)

**What:** `project_folders.origin_id`, nullable, `references group_origins (id) on delete set null`, chosen on the project's
*Edit details* form.

- **By id, not name**, so renaming the project or the origin keeps the link. **`on delete set null`**: deleting an origin
  leaves the project, with no origin. Archiving is an update of the origin and leaves the link alone (an archived origin
  stays selected on its project and drops out of the picker for everyone else, as it does at intake).
- **Same shelter is a trigger, `project_folders_origin_same_shelter`, SECURITY INVOKER.** It runs only when `origin_id` is
  set or changed (or the row's shelter moves), so the set-null of a deleted origin and every other save pass through. Because
  it is invoker, the origin must also be one the login can read under `group_origins_select_perm` (0609): an unreadable or
  other-shelter origin is refused with `project_origin_other_shelter` (23514), shown as "That origin belongs to another
  shelter." It grants nothing. No new policy.
- **Saving asks the same activity as the rest of the form:** `updateProjectFolderInfo` under `project_folders_update_perm`
  (`projects.folders` edit). The picker lists only the origins the login may read (the same select policy), so a login holding
  `project_folders` alone sees just "No origin".
- **A login that cannot read the current origin is not shown the picker, and the save leaves `origin_id` alone** (the form
  sends `originField=1` only when it draws the picker). Otherwise a save of the project's story by such a login would silently
  clear a link it could not see.
- **Proof:** `supabase/harness/project_folder_origin.sql` (trusted caller; it proves the trigger's shelter comparison, not
  RLS): same-shelter saves, rename keeps it, cross-shelter refused, archive keeps it, delete leaves no origin. Driven in
  headless Chrome with a login holding exactly `project_folders` + `edit_origins`: chose "Doi Suthep Puppies October 2022",
  saved, reloaded, read it back, then cleared it.
- **Not here:** showing the link on the project and the origin pages (t2) and linking the existing ones (t3). The picker sits
  in the same info card where t2's read-only line would go.
