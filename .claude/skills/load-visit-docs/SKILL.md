---
name: load-visit-docs
description: Load vet visit documents (doctor's reports) from a folder into the app: read each, match the resident, find or create the clinic visit, attach as a report. Asks about anything ambiguous.
---
1. `node scripts/load-visit-docs.mjs scan --dir <folder>`; read each file yourself.
2. Judge each: `visit-report` (filed here), `invoice` (Bills inbox, `load-bills-inbox.mjs`), `blood-test` (`/upload-blood-work`), `other`. Say which in your plan summary.
3. `lookup --name <n> --date <d>` per file; ask the user about any doubt (which animal, which visit, which clinic, the date).
4. Write plan.json (shape in the script header, `read.text` = every word), run `load` dry, show it, then `--apply`. Re-running is safe.
