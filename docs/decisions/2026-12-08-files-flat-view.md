# Files page: one flat list, searched and filtered (#fbrow stage 2)

**Built:** `/management/files?view=all`. One list across every folder, newest upload first, 48 a page. Filters in the address
(`q`, `category`, `month`, `type`), sent by a plain GET form, so a view can be linked and reloaded. No action controls.
A "folder" is still only a grouping of `file_index` rows; the flat list is the same rows without the grouping. No schema change.

**Filters**
- **Name:** case-insensitive "contains" on `file_name`. Project and maintenance photo tables keep no name, so a name search never finds them.
- **Month:** `date_taken`, or `uploaded_at` (in the shelter's zone) where no date taken was recorded. The page says so.
- **Category:** the resident photo folders. They exist only on resident files. **Medical is widened** to include the files on blood tests,
  procedures and clinic visits, which carry no category; otherwise "all medical files from November" would miss the records.
  It does not include other files that someone would call medical (a vet's bill, for instance). The other three categories return resident files only.
- **Belongs to:** `owner_type`.

Not built: sorting choices, a date range, filtering by uploader or by one animal (open its folder).

**Does it need an index? Not known from dev, so none was added.** Dev's largest visible set was 39 files; reading all of it through the view
took 0.3 to 0.7 s from this machine, network included, which says nothing about thousands. By reading the SQL, not by measuring:
the view's own `has_permission()` calls are wrapped in `(select …)`, but the source tables' row rules still apply to every row; the
exact count and the newest-first sort need the whole filtered set; a "contains" name search cannot use an ordinary index.
Measure at production's row count before saying it scales (`#d2cua` records the same gap).
