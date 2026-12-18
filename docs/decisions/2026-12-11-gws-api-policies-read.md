# GWS API Policies and Google APIs ToS read; every Drive caller classified (#wsadd tasks 1 and 2)

**A dated reading (2026-12-11), not a standing guarantee.** Public pages only; nobody signed in, no console touched, no terms accepted.
Nothing here changes a rule, the `drive-ai-boundary` check or any caller. Changes are Lutan's decisions (see "For Lutan").
The pages were read by a fetch agent and summarised; section numbers are the pages' own. Not tested against a lawyer.

## What was read

| Page | URL | Page's own date |
| --- | --- | --- |
| Workspace user data and developer policy (the "GWS API Policies") | https://developers.google.com/workspace/workspace-api-user-data-developer-policy | none shown |
| Workspace terms (pointer page, no rules of its own) | https://developers.google.com/workspace/terms | December 15, 2021 |
| Google APIs Terms of Service | https://developers.google.com/terms | November 9, 2021 |

**Neither page mentions the Workspace AI Tools Addendum.** The Addendum incorporates them, they do not point back. The Drive API
Terms / Drive Program Policies that the policy page links were not fetched: **not established**.

## What they require of a tool like ours

- **Copies and caches.** ToS 5(e)(1) bars building databases or "permanent copies" of API content and keeping cached copies longer than the
  cache header allows; ToS 8(b) on termination requires deleting cached or stored content that was permitted by the cache header. The policy
  page repeats the cache-header point in its Limited Use note. Whether Drive file bytes carry a usable cache header, and whether a
  user-authorised backup mirror counts as a "permanent copy", is **not established**. This is the clause that bears on the Pi mirror.
- **Machine learning.** The policy page bars using user data to create, train or improve an ML model, except that user's own personalised
  model. It has no other AI-specific clause, and nothing says a model may not read a stored file. It does ask for protection against prompt
  injection and granular confirmation of agentic tool invocation.
- **Limited use.** Use user data only for the user-facing feature it was requested for; humans read it only under listed exceptions;
  public disclosure statement. Drive scopes that read content without file-by-file consent are "restricted" (security assessment may apply).
- **Security.** Encrypt user data and OAuth tokens at rest and in transit.
- **Deletion and revocation.** Honour user requests to delete their data (policy, opening principles); ToS 8(a)/(b) on termination.
- **Systematic access and limits.** ToS 5(e)(1) (scraping), 4(a)(4) (do not disrupt), 2(d) (Google's limits, do not circumvent), 3(a) (Google may suspend without notice).
- **Backup.** The policy page's Drive scope list bars "backup of user or app content from a developer's app or project to Drive". **Not read in context here**, only reported; see "For Lutan".

## Drive callers, classified

"AI-driven" means: run, or its output read, by an AI session as part of the work. The Addendum's own test (item 1, "is or is driven by")
is quoted in `#wsadd`; I did not re-read the Addendum today. **A script a Claude session runs is a judgement call, and I mark it so.**

| Caller | What it does | AI-driven? | Decided by |
| --- | --- | --- | --- |
| `src/lib/google/drive.ts`, `drive-client.ts`, `serve-photo.ts`, `stream-video.ts`, and the ~58 `src/` files that import them (photos, documents, uploads, website, memes, archive, bills, site) | read and write Drive for a signed-in person's request | **No** (fixed code; `drive-ai-boundary` proves no assistant, model-calling or extraction file reaches it) | Addendum item 2 (a) applies; item 1 does not |
| `src/lib/archive/archive-deceased-resident.ts` via the assistant's death write | moves a folder, downloads a photo, uploads two PDFs after a person confirms | **No**, but it is the one allowed import edge from the assistant | rules file exception; nothing reaches a model |
| `src/app/residents/[id]/archive-files/page.tsx` | lists/reads a resident's archived files for a person | No | as the first row |
| `scripts/pi/drive-mirror.mjs` (nightly timer) | walks every open shelter's whole tree into the Pi mirror | **No** | Addendum 2 (a), (d), (e); ToS 5(e)(1), 8(b) |
| `scripts/pi/drive-export.mjs`, `shelter-export-job.mjs` | exports for a shelter on request (read from their names and the Pi layout; **bodies not read today**) | No (**not established**) | not established |
| `scripts/upload-blood-work.mjs` | `stage` copies inbox reports down; later steps write the database and move the Drive file | **Judgement call: yes in practice.** The script is deterministic, but the `/upload-blood-work` skill has a Claude session run it and read its copies | Addendum item 1 "driven by"; session reads only local copies (skill lines 13-18) |
| `scripts/load-bills-inbox.mjs` | reads a Drive folder, attaches photos in place | Same shape as above; **whether a session runs it is not established** | item 1 |
| `scripts/sync-home-icons.mjs` | uploads icons to the platform folder at each release; Claude runs it per `docs/release-procedure.md` | **Judgement call: yes in practice** (writes only, no user data read) | item 1; 2 (a) |
| `scripts/drive-sharing.mjs`, `measure-storage.mjs`, `drive-tree-reading.mjs`, `report-staged-orphans.mjs`, `backfill-file-sizes.mjs`, `check-backup-reach.mjs`, `check-drive-token.mjs`, `google-drive-verify.mjs` | read-only reports (metadata, sizes, permissions); `drive-sharing --remove/--restore` writes permissions | Run by hand or by a session; **not established which** | item 1 if a session runs them; they read metadata, not file bytes |
| `scripts/drive-copy-tree.mjs`, `drive-partition-tree.mjs`, `drive-move-to-platform-account.mjs`, `drive-move-to-shelter-account.mjs`, `platform-content-to-platform-folder.mjs` | one-off copies/moves inside Drive | Run by a person's command; session involvement **not established** | item 1 if a session runs them |
| `scripts/backup.mjs` | uploads an age-encrypted database dump to Drive | No (timer or hand) | policy page "backup ... to Drive" line, **unread in context** |
| `scripts/reset-test-data.mjs` | clears the TEST Drive tree | Run by a session on request; test data only | item 1, low stakes |
| `src/lib/clinics/calendar-sync.ts`, `scripts/lib/connect-shelter-calendar.mjs` | matched my grep on `googleapis` but are **Calendar**, not Drive | n/a | out of scope |
| `.claude/skills/upload-blood-work/SKILL.md` | tells the session to touch no Drive connector | **AI** by definition, and reaches no Drive | `drive-ai-boundary` skill rule |

**Could not classify, and why:** whether a given script is "AI-driven" turns on who runs it, which a repository cannot say. The rows marked
"not established" need Lutan's account of who runs them, or the Addendum's wording on a script a session merely launches.
The `scripts/pi/drive-export.mjs` and `shelter-export-job.mjs` bodies were not read.

## For Lutan (reported, not changed)

1. **The three rules and the check still stand against what was read.** Nothing read says a model may not read a stored file, and
   nothing contradicts rule 1, 2 or 3. They remain cheap insurance, as the `#wsadd` option (a) says.
2. **The mirror is the real exposure, and the ToS strengthens it.** ToS 5(e)(1) and 8(b), not only Addendum 2(d), speak to a permanent
   full copy surviving a shelter's departure. `drive-mirror.mjs` keeps a closed shelter's copy. Whether that breaches either text depends on the
   cache-header reading above, which is **not established**.
3. **Backup to Drive.** `backup.mjs` puts a dump in Drive. The policy page reportedly lists "backup ... to Drive" as a barred use of a Drive scope;
   the context of that line is unread. Worth one careful read before any conclusion.
4. **"AI-driven" is wider than the blood-work script.** Any script a Claude session runs is arguably driven by an AI Harness. Item 1 of the
   Addendum then asks for a Google MCP path. This is the access-path question `#wsadd` already carries; the table above is its input.

## 2026-12-18: the Drive documents, the backup line in context, and who runs each script (#wsadd task 4)

**A dated reading.** Public pages only, read by a fetch agent and summarised. Not tested against a lawyer. No code or rule changed.

### What was read

| Page | URL | Page's own date |
| --- | --- | --- |
| Drive API Terms of Service | https://developers.google.com/drive/api/terms | July 8, 2022 |
| Drive Program Policies ("Abuse Program Policies & Enforcement") | https://support.google.com/docs/answer/148505 | no single date; sections 2019 to 2025 |
| The policy page's Drive-scope section, again | https://developers.google.com/workspace/workspace-api-user-data-developer-policy | none shown |

### The "backup to Drive" line, in context

- It is in the Drive API Terms themselves, not only the policy page. Under customer implementation, several uses of the Drive API need
  Google's **express prior written consent**, among them "backup of user or app content from a developer's app or project to Drive".
  The policy page repeats it in its list of what is not allowed for Drive scopes.
- **It is not limited to restricted scopes**, and neither page exempts `drive.file`.
- **The other direction is approved.** Both pages allow apps that give local sync or automatic backup *of users' Drive files*
  (listed for restricted scopes). The Pi mirror is that shape.
- **`scripts/backup.mjs` is the barred shape on the plain words:** it uploads an encrypted dump of the app's database to Drive.
  No consent from Google is recorded anywhere in this repository. Encryption does not change what is uploaded. What Google would do
  about it is not established; the APIs ToS 3(a) lets them suspend without notice, and the account involved also matters to the photos.
  This finding is new, and is `wsadd.t8`.

### What else the two Drive documents say

- **Neither mentions** AI or machine learning, caching or local copies, retention or deletion after disconnecting, or scripts
  as such. They add nothing on a model reading a stored file, and nothing new about the mirror's retention.
- Both bar using Drive as a content delivery network (terms: "CDN replacement"; policies: Content Distribution). Public website
  pictures are read from Drive through the app. Whether that is the barred shape is **not established**; reported, not examined.
- Program Policies: an account unused for two years may have content deleted; repeated abuse or copyright breaches can disable it.
- Restricted scopes need verification and a security assessment. `scripts/google-oauth-setup.mjs:79` asks for the full `drive`
  scope (restricted); the shelter connect flow asks for `drive.file` (`src/lib/google/shelter-google-connect-decide.ts:18`).
  Which scope each live token holds was not checked.

### Who runs each script marked "not established"

Read from the code, the repository's records, and the Pi (`crontab -l`, `systemctl list-timers`, 2026-12-18, read only).
"By hand" means no timer, cron, CI step, skill or other script starts it; **who typed the command on a given day is not something
the repository records**, and a Claude session can type any of them unless the row says otherwise.

| Script | Who runs it, where, triggered how | Evidence |
| --- | --- | --- |
| `scripts/pi/drive-export.mjs` | **Nothing runs it on its own and it calls no Drive API.** It is the file-type rule `drive-mirror.mjs` imports, so it runs inside the nightly mirror: no AI | `scripts/pi/drive-mirror.mjs:34` |
| `scripts/pi/shelter-export-job.mjs` | **A systemd timer on the Pi, every 10 minutes, production.** Acts only on a product administrator's request. No AI. **It calls no Drive API** (database and storage bucket only) | `shelter-export-job.timer:7`, `.service:12`, its header line 19; timer seen active |
| `scripts/backup.mjs` | **The Pi's cron, 03:00 daily, production.** No AI. The weekly Windows task in `backup-schedule.ps1` was not found on this PC today | `scripts/pi/setup.sh:198`, `scheduled-jobs.json:35`; crontab read |
| `scripts/load-bills-inbox.mjs` | By hand, with `--folder` and `--as`. No skill runs it; `load-visit-docs` names it as where invoices go, so **a session running that skill may** | its header; `.claude/skills/load-visit-docs/SKILL.md:6` |
| `drive-tree-reading.mjs` | By hand. **A Claude stream has run it**, test and production | `docs/test-plans/drive-tree-reread.md:52` |
| `report-staged-orphans.mjs` | By hand. A stream's dev reading is recorded. The daily sweep in the Worker is other code | `docs/decisions/2026-12-06-staged-orphan-sweep.md:17` |
| `check-drive-token.mjs`, `google-drive-verify.mjs` | By hand, on a local env file (setup and fault finding) | their headers; `README.md:58` |
| `drive-sharing.mjs`, `measure-storage.mjs`, `backfill-file-sizes.mjs`, `check-backup-reach.mjs` | By hand; no automation found | their headers; no hit in cron, timers, `package.json`, `.github` or skills |
| `drive-move-to-shelter-account.mjs`, `drive-move-to-platform-account.mjs`, `platform-content-to-platform-folder.mjs` | By hand, one-off. **A production write needs a sentence typed at the keyboard**, so a person | `:105`, `:161-163`, `:75` respectively |
| `drive-copy-tree.mjs`, `drive-partition-tree.mjs` | By hand, one-off cutover tools; no keyboard guard | their headers |

**So:** nothing that runs on a timer is AI-driven. The session-run cases are the ones already marked yes (`upload-blood-work.mjs`,
`sync-home-icons.mjs`, at `docs/release-procedure.md:1246`), plus `drive-tree-reading.mjs`, `report-staged-orphans.mjs` and
possibly `load-bills-inbox.mjs`. Whether Addendum item 1 reaches a script a session merely launches is still not established.

**Noticed, not changed:** the Pi's live cron line has no `--shared-drive-token`, but `setup.sh:198` writes one, so re-running
setup would change the line.
