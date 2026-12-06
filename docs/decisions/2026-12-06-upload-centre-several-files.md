# Add a file takes several files at once (#mupld)

**Route check.** `src/app/api/uploads/stage/route.ts` stores exactly one file and returns one `driveFileId`; the item's claim holds, so the
server is untouched and the client loops. Each file's success or failure is therefore its own.

**One answer for the batch (the item's recommendation, built as written).** The type, photo folder, date taken and clinic visit apply to
every chosen file. The real cases are several pages of one bill or several photos of one resident. A file of another kind is a second
press of Add a file; per-file correction already exists in the Bills inbox. Several files are stored one after another (not in parallel),
so a flaky connection fails one file and not all of them. A single chosen file still stages early, exactly as before.

**Blood-work reports stay one at a time.** Each opens its own form with the file on it, so several would need several forms. Choosing
more than one with that type shows a message asking for a single file. This is the one place the batch rule does not apply.

**Partial failure is reported per file.** The result lists the files that did not go through, each with its own reason, says how many
landed ("7 of 9 files were added"), and offers "Try the ones that failed again", which puts only the failures back in the form with the
same type and answers. Each landed file keeps its own "That was the wrong type" button.

**Counted strings.** The app's plural pattern is a function of `n` in the dictionary (`n === 1 ? … : …`). Added `doneBills`, `donePhotos`,
`doneReports`, `filesChosen`, `partial`, in `en.ts` and `th.ts` (Thai has no plural form). The singular `doneBill`, `donePhoto`,
`doneReport` are used when exactly one file landed. A hint (`multipleHint`) says several can be chosen, in both languages.

**Cards unchanged.** No card, nothing under `src/lib/permissions/`. The types offered are still only those the login's cards allow, and
the stage route and each type's own route still ask their own activity. No control was added; no ungated control found on this sheet.
