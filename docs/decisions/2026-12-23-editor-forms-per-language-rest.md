# #mulng t11: the rest of the editor forms take one field per listed language (14 of 16)

Continues `2026-12-23-editor-forms-per-language.md` (t9, 18 forms). Same pattern: `labelValuesFromForm` / `withLabelValues` in the
action, `LabelInputs` in the form, so a language the form does not list is never erased.

- **Step zero:** every converted form already wrote a `labels` jsonb; none wrote a bare `_th` column, so no migration.
- **Done (14):** diets (AddButtons both buttons, IngredientDetail, RecipeDetail), facility-map MapEditor (new room + room details),
  who-does-what (FeaturesPanel, CardBoard add group, CreateRoleForm), FixedOutgoingsEditor, projects (FolderGrid, FolderView, both
  forms), UnitsPanel (unit conversions), setup DefaultRoles, MemeForm (one caption box per language), SiteSettingsForm (every paired
  field and the contact address; the action folds `labels:<column>` patch entries into `site_content.labels`, as it did `_th` ones).
- **Positional `nameTh` arguments** (`addRoom`, `saveRoomDetails`, `addGroup`, `addFeature`, `renameFeature`, `createRole`) became a
  `LabelValues` argument. No permission check was touched; the card-system screens are unchanged apart from the extra inputs.
- **Left (2): FaqEditor and ProductContentEditor.** Their Thai is not typed in the form at all (it is approved on Management ->
  Translations, #ptxlq) and is read from `platform_content.th`, a `_th` column with no per-language store. That needs a schema
  slot, so they stay for the planner (t11 stays open for them).
- `LabelInputs` gained `rows` (a textarea for prose fields) and exports `languageName`.
- **Proof:** driven on dev, see the PR body. Only Thai is listed today, so a second language is untested end to end.
