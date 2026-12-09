# `labels jsonb` added beside every `_th` column (0506), `#mulng` migration 1

Specification: `docs/decisions/2026-12-08-two-language-assumptions.md`, item 1. Nothing reads `labels` yet; this file only makes it exist and keeps it equal to `_th`.

- **Tables (24):** every table in `translatable_labels` read live from dev (23 tables, 37 pairs) **plus `rounds`**, the one inventory pair with no registry row. `label_drafts.text_th` and `platform_content.th` are left out, as specified (migration 2 and the last migration). The inventory (`docs/two-language-assumptions.md`, 41 pairs) and the registry otherwise agree: 41 = 37 registered + `rounds` + `label_drafts` + `platform_content`. Residents' `thai_name` is not a pair.
- **Key is the English column's name** (`name`, `label`, `caption_en` for memes, `breed`, ...), as the public views emit it. One column per table, so `site_content` holds 13 keys.
- **Both written in one statement: `_th` wins.** The app writes `_th` today, so its write must be what a reader of `labels` sees. Only one side changed: it is copied to the other. `_th` set to null removes `labels.<col>.th`; other languages' keys are never touched.
- **The trigger is named `aa_labels_sync`** so it runs first among the BEFORE triggers; `text_approval_stamp` and `memes_stamp` then compare the final `_th`.
- **Backfill switches the table's own triggers off for its one statement** (and back on, only those that were on). Left on, it would have written an audit row, a `label_sources` row and possibly a queued translation for every row, and the deceased lock could refuse residents. It never overwrites an existing `labels` value.
- **Grants: nothing to add.** None of these tables has column-level grants; the `_th` columns are covered by table-level grants, which cover a new column too.
- **Still to come:** migration 2 (live callers: `propose_label_th`, `label_translations`, `record_label_sources`), the code streams, and the drop of `_th` and this trigger.
