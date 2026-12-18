# Google Workspace AI terms: the rules we carry now (#wsadd)

> **SUPERSEDED 2026-12-18:** Rules 1-2 and the "never from the Pi mirror" line are relaxed; the check now guards only the Drive REST API (item 1). See `2026-12-18-drive-ai-rules-relaxed.md`. The text below is kept as history.

Google's notice (2026-12-07) says the Workspace AI Tools Addendum applies from 2027-02-01. Cost is probably none: the
Drive access here is low-volume server code. The point is keeping AI away from Drive-sourced bytes.

## Three rules

1. **The `#fchat` index holds database fields only.** No embeddings, extracted text or summaries of Drive file
   contents, until the Addendum has been read.
2. **The assistant never fetches, lists or opens Drive files itself.**
3. **Nothing enforces before 2027-02-01.** This is preparation, not a deadline.

## The shape for anything extracted from a file

Stage the file locally, extract from the local bytes, write to Postgres, and only then have app code push the original
to Drive, write-only, with no model in that step. **Never extract from Drive, and never from the Pi mirror**, which is a
copy that came out of Drive through the API.

## What holds it

`scripts/check-drive-ai-boundary.mjs` (CI job `drive-ai-boundary`). It follows imports from the assistant's folders,
every file that calls a model and every file with "extract" in its path, and fails if any reaches `drive.ts`,
`serve-photo.ts`, `mirror-read.ts`, a `scripts/pi/drive-*` script, a Drive REST URL or the mirror's path.

**One exception.** Confirming a death in the assistant runs `archiveDeceasedResident`, as the deceased page does: it
moves the resident's folder, downloads the profile photo for the summary PDF and uploads two files. A person
confirms it, it is fixed code, and nothing it reads reaches a model. The check allows that one import edge only.

**What it does not catch:**

- **Skills and agents.** It reads `src/`, `worker/` and `scripts/`, not `.claude/skills/`, and cannot see a session
  using the Drive connector.
- A model or extractor handed Drive bytes by its caller, or fetching them from our own `/api/photos` or
  `/api/documents` routes.
- A new Drive reader written elsewhere with its URL built from pieces, or a new module outside the list above that
  uses a client passed to it.
- A model call it does not recognise: a new endpoint shape in a file not named "extract".
- Rule 1: nothing inspects what the index stores.

## Found while checking: one path already breaks the shape

`.claude/skills/upload-blood-work/SKILL.md` has the session **read each lab report from the Drive inbox** through the
Drive connector (`read_file_content`, `download_file_content`) and take the fields from it. That is an AI agent
extracting from Drive. The item recorded only the script's Drive REST calls. Not changed here: it belongs to stage 2,
which has to move where the report is read as well as how the files are moved.

## Where Drive bytes are read today (stage 1)

| Code | Reads | Run by |
| --- | --- | --- |
| `src/lib/photos/serve-photo.ts`, `api/documents/[fileId]`, `google/stream-video.ts` | bytes, to show a person | a request |
| `src/lib/archive/archive-deceased-resident.ts` | profile photo | a confirmed death |
| `scripts/pi/drive-mirror.mjs` | everything, to the mirror | timer |
| `scripts/drive-move-*.mjs`, `platform-content-to-platform-folder.mjs` | bytes, to copy them | a person's command |
| `/upload-blood-work` skill | report contents | **an AI agent** |

`scripts/backfill-file-sizes.mjs` lists metadata only. The bill import reads an uploaded CSV, not Drive.

## Not decided

- Whether plain structured fields (supplier, amount, date) count as derived data. Do not design around the reported
  30-day cap before reading the text.
- The upload path, the local staging drive, and how invoices already in Drive are exported.

## The Addendum text

**Not read.** One pass on 2026-12-08: `workspace.google.com/terms/`, `workspace.google.com/terms/ai-tools-addendum/`
and `developers.google.com/workspace/ai-tools-addendum` returned 404; `developers.google.com/workspace/terms` loaded
but is the 2021 terms page and does not carry or link it. It may sit behind the Google Admin console (not checked).
