# Shrink large photos in the browser before upload (#shrnk t1)

2026-12-28. One step, `src/lib/uploads/shrink-photo.ts`, redraws a photo longer than 2,560 px on its
longest side as JPEG quality 85 (PNG and WebP keep their type), and sends it only if that is smaller.
Any failure sends the original. The full-size original of a shrunk photo is not kept (decided on the item).

- **Opt-in, never opt-out.** `AttachmentUploader` and `useDeferredUploads` take `shrink`, default false, so
  a new bill or paperwork screen that says nothing sends the file whole.
- **The Medical photo folder and the Head of Medical's uploader are not shrunk.** The task says bills and
  medical paperwork go unchanged, and a photo filed as Medical can be either a wound or a printout. The
  server cannot tell them apart, so both stay whole.
- **The upload centre is not shrunk** (nobody has said what the file is when it is sent). Emailed photos do
  not pass through a screen.
- **The date.** Nothing in the app reads a date from inside a photo: `date_taken` comes from the form or
  the server's "today", `taken_at` from the database. The redraw would still strip the camera's date from
  the stored copy, and `scripts/measure-storage.mjs` reads it from Drive, so `DateTimeOriginal` is written
  back into the shrunk JPEG and `lastModified` is kept. Location and every other hidden field are dropped.
- **HEIC** is converted to JPEG where the browser can draw it, and otherwise sent unchanged.
