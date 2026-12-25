# Bill 96 on production is ONE line of the whole total: the script splits it

Bill 639 was applied on production on 2026-12-25. Bill 96 holds a single line of its whole total with no description, so `scripts/correct-bill-lines.mjs` now handles only bill 96 and accepts either that one line (split into six, line 1 Medicine, line 3 Vet appointment, the rest keeping the line's own type and resident/visit link) or the six lines (descriptions only). Totals never change. Apply is `--apply --confirm 1`. Proved on dev with a one-line fixture, then removed.
