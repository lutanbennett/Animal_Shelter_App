# #mrhub t6: Medical settings on one page

No shape was drawn for this one; the layout follows the medicines-and-food hub (#2972). Choices:

- **Address `/admin/medical-settings`.** The vaccination, procedure and blood test lists, each with an Add form folded under it,
  and the same rename, edit, merge and delete tables as before. A line says which vaccination types have no price.
- **One gate.** All three old pages and their actions ask `reference.types` edit, so the new page does; there is no
  per-part hiding to draw.
- **The old pages are kept** (list and add pages). Their addresses keep working, the Settings tiles and subject-hub tiles
  give way to Medical settings, and each list page links to it. The "Edit reference lists" home card still opens blood
  test types, which links across.
- **Each list is loaded by one function** (`load.ts` beside each table), used by its old page and the new one.
- **Not gathered:** medicines (already on Medicines and food), diets and units (stock set-up), origins (not medical).
