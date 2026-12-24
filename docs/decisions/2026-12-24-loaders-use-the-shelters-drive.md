# The two document loaders filed into the wrong Google account

**2026-12-24, found while preparing the first production run of `/load-visit-docs` (#vdocl t2).**

- **Measured:** `load-visit-docs.mjs` and `upload-blood-work.mjs` signed in with the environment's `GOOGLE_OAUTH_*`. On
  production that is the old foundation account, which gets a 404 for the root folder the app uses. A shelter's account has
  lived in the database since `0404`. For an animal with a Drive folder the load would have failed; for one without, it
  would have made a folder on the old account, which the app cannot open.
- **Now both ask what the app asks** (`decideCredentials`, `decideRootFolder`), through `scripts/lib/shelter-drive.mjs`.
  There is no fallback to the environment's account unless the shelter is marked as using it.
- **The Blood Work inbox stays on the old account**, so that is the one place its credentials are still used. A report is
  now downloaded and uploaded across accounts, not copied inside one.
- **A blood test plan may name a file on this PC** (`file.path`) in place of an inbox file. The Director sends reports over
  Messenger, and putting them in a Drive folder first added a step and nothing else.
- **A dry run on production now opens the animal's Drive folder.** Before, a rehearsal passed without touching Drive.
- **If the database refuses, the uploaded file goes to the trash.** The visit loader used to leave it behind.
- **Found, not fixed:** `scripts/load-bills-inbox.mjs` still uses the environment's account and attaches files in place, so on
  production it would attach files the app cannot open. Fix it the same way before `#blimp` t67 uses it.
