# Approving a Thai draft keeps other languages' waiting drafts (#mulng t12, 0625)

`approve_label_th` deleted the whole `label_drafts` row after approving Thai, so a waiting draft in another language was lost.
Writing the harness showed a second path doing the same: the `record_label_sources` trigger on every label table deletes the draft
when its Thai goes live, and that fires inside the approval's own update, so fixing only the function would have changed nothing.

0625 fixes both: remove only `'th'` from `labels`, delete the row only when `labels = '{}'` and `text_th is null` (the shape 0608 uses).
Bodies are the latest ones (0509 for both; 0576 only granted access), `create or replace` keeps owner, grants and the card check.
Proof: `supabase/harness/mulng_approve_keeps_drafts_harness.sql` (rolled back; authenticated login, proves nothing about anon).
