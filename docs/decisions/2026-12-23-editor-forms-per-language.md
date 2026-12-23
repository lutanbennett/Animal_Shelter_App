# #mulng t9: editor forms take one field per listed language (first 18 of 34)

- **Shared pieces.** `src/lib/i18n/labels.ts` gained `labelLocales` (every listed language but the default), `labelValuesOf`,
  `labelValuesFromForm`, `withLabelValues` and `labelDisplay`; `src/components/LabelInputs.tsx` renders one input per listed
  language (named `label.<column>.<lang>`, controlled or not, `bare` for a table cell). Actions read or accept `LabelValues`
  and merge with `withLabelValues`, so a language the form does not list is never erased.
- **Step zero:** every converted form already wrote the `labels` jsonb (0506), none a bare `_th` column, so no migration.
- **Done (18):** zones (create, table), enclosures (create, table; name and description), medications, units, procedure types,
  immunization types, blood test types, clinics (each create + table), EditResidentForm and AdoptionProfileFields (breed, colour).
  `readThaiBreedColour` now reads every listed language (name kept for its callers).
- **Left (16)** are in task `mulng.t11`: they pass Thai as a positional `nameTh` argument or sit inside bespoke editors (MapEditor,
  who-does-what, diets, website, FAQ, product content, projects, fixed outgoings, DefaultRoles, MemeForm, UnitsPanel).
- **Known wrinkle:** table column headings still use the dictionary's "Name (Thai)" text; the third language's dictionary (t10) fixes that.
  Per-field labels come from `Intl.DisplayNames`, so they are right already.
- **Buttons follow cards:** no action's activity check was touched.
- **Proof:** driven on dev (headless Chrome): zone create, zone row edit and the resident edit form each saved a Thai value, reloaded and read it back.
  Only Thai is listed today, so a second listed language is untested end to end.
