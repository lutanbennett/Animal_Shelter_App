# Upload controls are disabled when photo storage is not connected (#upbtn)

## What Lutan decided

Disabled, not hidden (2026-12-13). On 2026-12-16, while this was being built, he settled t3: *"I want them greyed out if the
drive is disconnected as well as if it's never been connected."* The brief had asked for never-connected only.

## How the app knows

`src/lib/google/photo-storage.ts`, asked once per request by the root layout:

- **Never connected** (no live credentials row and the shelter does not use the environment's Google settings): two database reads.
- **Disconnected:** `checkDriveConnection()`, the Settings page's own check. Only its `notConnected` answers count (Google
  refuses the token, no root folder, or a trashed one).
- **A check that fails for another reason** (Google down or slow past 3 s, a database error, no shelter) leaves uploads enabled,
  so a passing fault does not grey out the app.
- Google's answer is kept for **60 seconds** per shelter per server. So after connecting or breaking storage, the controls can
  lag by up to a minute, and after a long-lived page is open they update on the next full load.

The cost: at most one token mint and one folder read per shelter per minute per server, on whichever request comes first.

## Shape

A context (`src/components/PhotoStorage.tsx`) rather than a prop threaded through 28 components. Its default is **unusable**, so a
tree with no provider fails safe. `canConnect` adds a link to Settings, Google connection, only for a login that page admits
(`perms.isAdmin`, its own check). It grants nothing; card checks and server checks are unchanged.

## Deliberately left alone (not shelter Drive uploads)

| File | Why |
|---|---|
| `admin/facility-map/PlanUpload.tsx` | stored in Supabase Storage |
| `services/report-animal/ReportForm.tsx` | stored in Supabase Storage |
| `admin/setup/import/ImportSheet.tsx`, `bills/import/ImportBills.tsx` | a CSV is read, not stored |
| `memes/make/UploadPicker.tsx` | the picture stays in the browser |
| `platform/content/ProductContentEditor.tsx`, `ProductContentMirror.tsx` | the platform's own Google account |

## Not done

The record forms that would *require* a document are `#nodoc`'s; they can ask `usePhotoStorage()`.
