# Drive AI terms: the staging order, where arrival lives, and invoices already in Drive (#wsadd parts 0, 3, 4)

> **SUPERSEDED 2026-12-18:** The staging order, arrival folder and the ban on models reading Drive copies are dropped; only the Drive REST guard stays. See `2026-12-18-drive-ai-rules-relaxed.md`. The text below is kept as history.

Follows `2026-12-08-drive-ai-terms-rules.md`. **Everything below rests on a deliberately conservative reading of the
rules we wrote, not on Google's words: the Addendum has still not been read.** Nothing enforces before 2027-02-01.

Lutan settled the architecture on 2026-12-09 and it is not reopened here: Drive stays primary, the Pi mirror stays a
cache, and the AI-read path uses the staging shape (arrive locally, extract from local bytes, write to Postgres, only
then push the original to Drive, no model in that step).

## Part 0: the Addendum text, tried again, still unread

- `workspace.google.com/terms/ai-tools-addendum.html` returned 404 on 2026-12-09 (in the built-in browser). The three
  URLs that 404'd on 2026-12-08 were not retried.
- The Admin console route (`admin.google.com/ac/companyprofile/legal`) was tried: it sits behind a Google sign-in. Signing
  in to a Workspace admin account is not something this stream may do. **Still to do, and only Lutan's hands can:** open
  that page as a super admin on the shelter's Workspace, and the same for the `cooperjaidee` project's API usage page.
- **Result: unobtainable from here.** It was not found to say AI may not process anything that has ever been in Workspace,
  so nothing here reopens Drive-primary.

## Part 3: the contradiction, and what changed

`/api/uploads/stage` stores the file in Drive **before** the person says what it is, and the design's own reason was that
a model would later read that stored file to guess the type. That is Drive first, model second. **Today no model runs
there** (`suggestDocumentType` returns null and production has no model), so nothing breaks the rule now. What was broken
was the *design*: the seam was documented as reading the file by its Drive id.

**Changed in this PR:**

- The seam is now `suggestDocumentType(arrivalId)` and its comment says a model may read only the arrival copy.
- The stage route says no model may read its copy and that a model must not be switched on until the arrival step below
  exists.
- `check-drive-ai-boundary` gained two order rules (below).

**Not changed, on purpose:** the stage route still writes to Drive first, because the whole filing flow
(`registerStagedUpload`, `/api/uploads/[id]/attach`, `document_uploads.drive_file_id NOT NULL`, the orphan sweep) moves a
file that is already in Drive by reference. **Making arrival real is a second phase this stream's band did not price**
(see "The arrival step").

### Where staging lives: the Pi, on its system disk, not on the mirror

Established on 2026-12-09 by reading the Pi over `ssh lanna-pi-mesh`:

| | Device | Size / free | Encrypted | Holds |
| --- | --- | --- | --- | --- |
| `/` | `nvme0n1p2` | 938G / **871G** | no | the system |
| `/mnt/lanna-mirror` | `/dev/mapper/lanna-mirror` (USB, LUKS) | 1.8T / 1.7T | yes, `noauto` | the Drive mirror, only |

So the arrival folder is **`/var/lib/lanna-arrival/<shelters.key>/`** on the NVMe: a different device and filesystem from
the mirror, so it cannot sit inside it, and it stays available when the USB is locked after a power cut. Owned by the
service user, mode 0700. Not encrypted at rest (the mirror is); it holds files for minutes to days, so the reasonable
mitigation is deleting each arrival copy as soon as it has reached Drive, with a sweep for the leftovers.

**Why not this PC:** Lutan's reason stands, it is a build machine. **Why not the Worker:** it has no disk, so when the Pi
is down there is no arrival folder and **no model suggestion at all**; the person simply picks the type, which is what
happens today, and the file goes to Drive after the pick with no model near it. That degrades safely.

**Provably separate, and held by the check:** no file may name both `ARRIVAL_DIR`/`lanna-arrival` and
`MIRROR_DEST`/`lanna-mirror`, so no single reader reaches both. The mirror script is untouched.

### The arrival step (the unpriced second phase, said in those words)

Not built: the Pi's own Next server (not the Worker) accepts the upload into `ARRIVAL_DIR`, returns an arrival id, the
model reads that file, the person's pick files it (pushing to Drive write-only, then deleting the copy). It needs a
`document_uploads` change (a row can exist before a Drive id does, so `drive_file_id` must allow null or the arrival
needs its own table), a rework of `attach`, an arrival sweep, and a way for a request that landed on the Worker to reach
the Pi. That is a migration plus a rework of the filing flow: its own stream, after Lutan chooses to switch a model on.

## Part 4: invoices already in Drive

**A model may not read them, including a copy a person exports or downloads.** A copy of a Drive file is Drive-sourced
(Lutan's reading, 2026-12-09, and the rules file's). Until the Addendum is read, what is allowed is what involves no
model: a person opening and typing the figures into the bill form, and deterministic parsing such as the existing CSV bill
import. Anything that would read the *content* with a model waits for the text. New invoices go through the arrival step
once it exists. This is the probably-correct answer the brief invited, and it costs nothing today.

## What the check now catches, and what it cannot

- **Catches:** a `suggest*`, `extract*`, `classify*` or `guess*` function declared or called with a Drive file id as its
  first argument; any file naming both the arrival folder and the mirror. Proven with a scratch file that failed it.
- **Cannot catch:** the *order* in general. It does not know a route wrote to Drive before a model call, a caller passing
  Drive bytes under another name, or a model reading `/api/documents`. **A reviewer must check by hand, in any PR that
  touches `src/app/api/uploads/` or switches a model on, that the bytes the model reads were never in Google.** An
  order check that followed data flow would false-positive on the stage route, which writes to Drive legitimately today.

## No OCR

There is none. The model reads the PDF or photo directly (`#xtrac`: lab values 120/120, bill totals 24/24). Nothing here
adds one.

## Unknown

The Addendum's definition of derived data, any retention cap, and whether plain structured fields count. The arrival
folder's cost and the Worker-to-Pi hop are unbuilt, so unmeasured.
