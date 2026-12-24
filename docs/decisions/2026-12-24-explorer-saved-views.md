# 2026-12-24 — Saved explorer views and the shelter-wide card (#xprpt t4, migration 0622)

- **The card is `share_explorer_views`**, holding one yes/no activity, `reports.explorer_share`. It is the only thing that lets a login write a `scope = 'shelter'` row; the insert, update and delete policies on `saved_dashboard_views` ask `has_permission('reports.explorer_share')` for those rows. Personal rows are unchanged (own rows, no card). Given to no role.
- **Any holder may rename or delete any shelter view**, not only its author: a shelter view belongs to the shelter. The author stays recorded in `owner_id`.
- **Reading is unchanged**: any login sees shelter views in the list. What a view *shows* is still gated per subject by `explorer_totals()`; the page checks the subject's card first and, when it is not held, says so in a sentence instead of drawing an empty chart.
- **Opening a view** is `?view=<id>`: the saved chartType, subject, dimension, metric, time_grain, from and to replace the address's. Any control then rewrites the address as before, so the view id applies only on the first load. Filters are saved as an empty list because the page has no filter control yet (t5 is batch 3's).
- **Buttons** follow the cards: the "Everyone in the shelter" choice and shelter rename/delete are drawn only when `can(perms, "reports.explorer_share")`, the activity the policies ask.
- The registry reasons for the 0618 policy records were updated: they said shelter writes were refused to everyone.
