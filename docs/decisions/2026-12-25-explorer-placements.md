# Report explorer: adoptions and fosters as the eighth subject (#xprpt t5)

Lutan chose "adoptions and fosters" on 2026-12-25. **Table found (step zero): `placement_history`** (0001), rows with `placement_type` `Adopt` or `Foster` (0371 uses the same pair; `carer_id` names the carer, `end_date is null` means open). `placements` in 0198 is something else (map rooms) and is not used. The residents subject already counts adoptions as a metric; this subject adds fosters, the open/ended split and an ended count.

Migration `0636` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0633). Subject key: `placements`.

**The approved list** (one row per placement):
- Activity asked first: `resident.record` (read), 42501 naming it. It is what `placement_history_select_perm` asks (0264) and what the residents subject asks. No new card.
- Metrics: `started` (count, bucketed on `start_date`) and `ended` (count of placements that have ended, bucketed on `end_date`). Bangkok date. Anything else raises 22023.
- Dimensions and filter fields: `placement_type` (Adopt or Foster), `species` (`residents.species`), `status` (Open if no end date, else Ended).
- Only Adopt and Foster rows: every other placement type stays out.
- **Privacy:** `carer_id` and `contacts` are never joined or selected, so no adopter or foster carer name or contact detail can reach a chart or the drawer. The drawer label is the animal's name and the kind only; rows link to `/residents/<id>`, and only for a login that can open residents.

Lao: the explorer has no Lao strings area, so Lao falls back (as for earlier subjects).

Proof: `supabase/harness/report_explorer_placements.sql` (rolled back; proves nothing about anon).
