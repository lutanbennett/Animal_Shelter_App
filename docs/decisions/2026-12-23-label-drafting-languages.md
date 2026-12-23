# Label drafting takes a language (#mulng t8, migration 0608)

- `label_translations_for(p_lang)` and `propose_label(p_lang, table, row, column, text)` are the language-taking forms of
  `label_translations()` (0591) and `propose_label_th()` (0509, shelter stamping 0408). Same cards, same shelter scoping,
  same owners and grants. `p_lang` must be a short code; `propose_label` refuses `en`.
- **One draft row per label stays.** Its `labels` object holds one entry per language (a proposal merges in; an empty text
  removes only that language, and the row goes when nothing is left). `label_drafts.text_th` is now nullable: it is still the Thai copy.
  Approving or discarding Thai (`approve_label_th`, `discard_label_draft`) still clears the whole row, so a waiting draft in another
  language is dropped and the worker drafts it again. Approval for other languages is t9's/t10's work, not this one.
- Result columns keep their Thai names (`text_th`, `draft_text_th`) but carry the asked language.
- `runLabelDrafts` loops over the listed languages except English (`locales`), sharing one batch budget.
- **When the Thai wrappers can go:** `label_translations()` is still read by `src/lib/translations/labels.ts` and the management/review
  pages; `propose_label_th()` by the translations action. Drop each wrapper in the migration that moves its last caller (t9). The worker no longer calls either.
- Proof: `supabase/harness/mulng_t8_languages_harness.sql` (a second language drafts and reads, Thai unaffected, `en` refused);
  `lblsh_labels_harness.sql` still shows no foreign rows (the `site_content` figure is its known id-repeat artefact).
- Owners: `propose_label` is owned by rls_definer like `propose_label_th`; `label_translations_for` stays postgres like `label_translations` (reads auth.users), allow-listed in the tenancy catalogue. The Thai wrappers are security invoker, so they hold no access of their own.
