# No archival strategy yet: the space is empty, and the lever is photo size (#starc)

**Decided 2026-12-09: Lutan answered "wait".** Nothing is built, deleted, moved or resized. Look again if a shelter passes
25 GB, half its allocation; "uploads" and "shrink" below were not chosen. Follows
`2026-12-07-archival-strategy-options.md`, which had no production figures. Figures:
`docs/storage-measurement-2026-12-09.md` (shelter `lanna`; `trial-1` not measured).

## Finding

- The account is **99.7% empty** (1,223.3 MB of 409,600 MB). The shelter is at 2.2% of its 50 GB.
- Nothing is old: 1,129.5 MB of 1,134.3 MB is under a year; one file (2.4 MB) is over five years. An age rule has
  almost nothing to act on.
- **220 photos over 1600px hold 1,002.9 MB, 88% of the bytes.** Size of picture, not age or death, is what matters.
- Moving a dead resident's folder to `Residents/Deceased/` frees **nothing**.

## Each candidate, priced

| Candidate | Reclaims | Costs or destroys |
|---|---|---|
| Shrink the 220 large photos to 1600px | about 0.9 GB (**estimate**, below) | Full-size originals, for good. Keeping them in the same account reclaims nothing. Needs new code. |
| Delete extra copies no record points at | at most 2.2 MB | At least 80 of the 102 must be home screen icons (582 unreferenced files, 560 of them icons), whose use is not established. |
| Merge the 4 extra copies that are in use | 31.6 MB | Needs new code. Delete one today and its record shows a broken file; sharing one file means deleting one record trashes the other's. |
| Empty Drive trash | 42.6 MB, account-wide | Nothing deleted recently can be got back. A press in Google, not an app feature. It empties itself after 30 days. |
| Export deceased residents and remove | 4.6 MB (at most 8.2 MB with their Medical folder) | The app's pictures and attachments for those animals break; the export holds the only copy; a real export is still to be built. **This is not the answer.** |
| Age rule | at most 2.4 MB for "over 5 years" | The animals' records, medical ones included. |
| A colder Google tier | 0 | There is none for Drive (established 2026-12-07, sources in that file). The Pi is a cache, not a tier. |

### The shrink estimate

Assumes JPEG at about quality 80 to 85, longer side 1600px. **No photo was re-encoded**, so this is not a measurement.
The 723 photos already at 1600px or less total 35.7 MB; taking out the 10.2 MB of icons (assumed to be among them) leaves
about 0.16 MB each. Allowing 0.16 to 0.5 MB for a shrunk photo, 220 of them come to 35 to 110 MB, so the reclaim is
**roughly 890 to 970 MB**. Re-encoding a sample of real photos would settle it.

What is lost: the ability to zoom or print large. The app's picture sizes stop at 1200px (`PHOTO_WIDTHS`), but a request
with no size serves the original. A medical photo may need its detail, so a shrink rule would have to say what it skips.

The space does not necessarily come back at once. Google typically keeps a replaced file's earlier version for 30 days
(<https://developers.google.com/workspace/drive/api/guides/manage-revisions>, read 2026-12-09; the page does not say
whether that version counts against storage).

## The choice

| Answer | Means | Reclaims |
|---|---|---|
| **wait** (recommended) | Build nothing. Look again if a shelter passes 25 GB, half its allocation. | 0 |
| **uploads** | Shrink new photos as they are uploaded. Existing ones untouched; new full-size originals are never kept. | 0 today; slows growth |
| **shrink** | The same, and also shrink the 220 existing photos. Originals gone for good. | about 0.9 GB |

**Recommendation: wait.** The largest prize is under 1 GB of 400 GB, and it is paid for with the animals' original
pictures. Even if a year's uploads matched everything under a year old today (about 1.1 GB, which includes the initial
load), the 50 GB allocation would last decades.

**Anything but "wait" destroys picture detail and is his decision, not a session's.**
