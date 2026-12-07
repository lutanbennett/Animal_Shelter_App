# A dump, export or decrypted backup is never written inside the repo (`#bkrep`)

On 2026-12-05 `backup.mjs --env production --local C:Backups`, typed in Git Bash, wrote a
production dump into the main checkout. `--local-copy` refused such a path; `--local` did not.

## The line drawn in the sweep

**Guarded: output that is the database, or a whole shelter's data.** The repository is public.

| Script | Output | Done |
|---|---|---|
| `backup.mjs` | whole database (encrypted) | `--local` and `--local-copy` guarded |
| `decrypt-backup.mjs` | whole database or shelter, **plaintext** | `--out` and the default beside the input guarded |
| `shelter-export.mjs` | one shelter (encrypted) | had its own copy of the weak test; now shared |

**Left alone: reports, lists and receipts.** Writing one into the repo is untidy, and some are
meant to land there (`.local/`).

| Script | Why left |
|---|---|
| `check-backup-encryption.mjs` | writes nothing; its `--local` argument moved to the temp folder so the guard does not stop it first |
| `acceptance-matrix.mjs` | acceptance report built from the repo |
| `build-card-report.mjs`, `build-card-sheet.mjs` | card definitions; default is `.local/` |
| `check-resident-sections.mjs` | before/after page probes from a dev server |
| `check-translations-unlisted.mjs` and its test | `--dir` is read only |
| `draft-label-thai.mjs` | field labels, no records |
| `kennel-tags.mjs` | resident names and codes for printing |
| `list-thai-added.mjs` | app wording |

**Not in the brief's list, and left:** the receipts of `fix-residents.mjs`, `correct-resident.mjs`
and `load-residents.mjs` can hold real rows. Their defaults are the Desktop or `.local/` (or no
receipt), but `--receipt <path in the repo>` is accepted. They are not a dump; a follow-up if wanted.
The other writers in `scripts/` were not each reviewed (the sweep was the brief's list plus the
scripts that handle backups and exports).

## How the guard decides

`scripts/lib/outside-repo.mjs`.

- **Every worktree, not just the script's own.** The script may come from one checkout while the
  shell sits in another. Without git it falls back to the script's checkout.
- **The old test was holed.** `!rel.startsWith("..") && !rel.includes(":")` let through an in-repo
  folder named `..x`, and on Linux one holding a `:`. The `:` was there for another Windows drive;
  `isAbsolute(rel)` says that exactly.
- Links are followed for the part of the path that exists.
- It runs before any environment file, network call or database connection.
- Any other git repository is not covered: only this one is public through our own `git add`.

`Backups/` is also in `.gitignore`, for other tools. No `Backups` path was tracked.
