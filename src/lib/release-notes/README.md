# Release notes, one file per stream

A PR a shelter user would notice adds **`<your-slug>.json`** here (since 2027-01-02, stream-flow), instead of a line
in `unreleased` in `../releases.ts`. Two streams never touch the same file, so they never conflict.

```json
[
  "A plain line is for everyone.",
  { "text": "A line for whoever holds one of these cards.", "cards": ["suppliers"] },
  { "text": "A line for Admin only.", "admin": true }
]
```

The tags are the same as `ReleaseNote` in `../releases.ts`. Until a release is cut these files are unreleased
notes: `/releases` shows them, production deploy refuses while any exist, and `check-test-plan.mjs` counts them for
the release-notes line. `scripts/cut-release.mjs` collects them (after any old `unreleased` lines, in file-name
order) into the new release and deletes them. Decision: `docs/decisions/2027-01-02-stream-flow.md`.
