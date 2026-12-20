# New blood test, procedure and maintenance job forms hold a file (2026-12-20, #hldrs t2)

- `FileDropZone` takes `holds` (default false) and counts `storage.holding` as usable only then, as `AttachmentUploader` does. Only the three forms pass it; the outing, delivery and bill forms stay greyed.
- `useDeferredUploads().upload` returns `{ failed, held }` and a held file has its own `held` status: badge "Kept", never "Uploaded".
- After Save with any held file the form stays on the progress panel, which says the files are kept and filed when Drive is connected again, with the Continue link. Retry retries only failed files. The procedure form still asks the microchip question first.
- A full or expired holding area answers 503 with its own sentence (already in the routes); the record stays saved and that file shows as failed. A Drive never connected leaves the control greyed.
- Delivery forms: the bill route (`/api/bills/new`) already answers `held: true` when Drive is disconnected. Not switched on here.
