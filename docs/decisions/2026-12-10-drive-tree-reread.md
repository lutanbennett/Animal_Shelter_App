# 2026-12-10: the shelter's Drive tree, re-read (#drtre)

## The reading

**Source: a LIVE Drive listing, taken 2026-12-10**, with `node scripts/drive-tree-reading.mjs --env production`
(root folder "Production", on the platform account). It is read-only: its only calls are the token mint and
`files.list` GETs. Counts are recursive per top-level folder; MB is the sum of Drive's byte sizes.

| Top-level folder | Sub-folders | Files | MB |
|---|---|---|---|
| Projects | 17 | 163 | 989.1 |
| Residents | 320 | 237 | 167.5 |
| Admin | 12 | 35 | 30.4 |
| Home screen icons (not the shelter's: `#icnlf`) | 2 | 560 | 10.7 |
| Product site (ours: `#pdsit`) | 0 | 2 | 3.2 |
| Bills | 3 | 7 | 1.9 |
| Memes | 0 | 3 | 1.5 |
| Website | 1 | 9 | 1.0 |
| Medications | 1 | 3 | 0.1 |
| **Total** | **356** | **1,019** | **1,205.4** |

**Cross-check against the move map** (`PRODUCTION-lanna-foundation-to-cooperjaidee-2026-12-06.jsonl`, counts only,
2026-12-06): every folder matches exactly except `Admin`, which has 35 files live against 31 in the map, so four files
were added in the four days since. The map has no sizes, so the MB column exists only from the live listing.

## What it changed in the item

- The item's "`Projects` holds 18 folders, 0 files" is wrong two ways: it holds **17 sub-folders** (the 18 counted the
  folder itself) and **163 files, 989.1 MB**. `Projects` is the **largest area by far**, 82% of the bytes.
- **Conclusion (2) is deleted.** It inferred "a feature creates folders it never fills, or the content was removed and
  the shells left" from the empty-shell reading. There are no empty shells to explain.
- The earlier 2026-12-09 walk quoted 943.3 MB for `Projects`; today's 989.1 MB is a different, later reading, not a
  contradiction, but the two should not be quoted side by side without their dates.
- Conclusions (1) and (3) stand. The renames remain blocked behind `#acctm`, which is still not done.

## What remains unsafe to rename, and why

Unchanged from `docs/drive-folder-convention.md`: the app finds most folders by NAME through `findOrCreateFolder()`,
so renaming any fixed name in `src/lib/google/drive-folders.ts` (`Residents`, `Projects`, `Website`, `Bills`,
`Medications`, `Memes`, ...) does not fail; it silently makes a fresh empty folder beside the real one. Given the
reading, `Projects` (989 MB) and `Residents` (320 sub-folders) are where that silent split would cost most.
Nothing was renamed, moved or written by this stream.

## Left behind

`scripts/drive-tree-reading.mjs` is the tracked way to take this reading again (`--env test|uat|production`). It needs
that environment's `.env.deploy.<env>` in the working directory, which a worktree does not get by default.
