# The export's leak guard: two failures, and where it now runs (#locwv, #xchkf)

**1. `shelter_export_requests` is unscoped, and was never recorded as such.** It has no `shelter_id`; its column is
`subject_shelter_id` (0487, for 0485's reason). Commit c19298109 added its `exportTreatment: none` line and not its record under
`tables`. So the naming was right and the record was missing. The recorded reason: it is a job record about a shelter, not the
shelter's content; row security is on with no policy and no right for anon or authenticated; and it holds download-link hashes
and file paths, which do not belong in a shelter's export. The same omission had `check-tenancy-shared-tables.mjs` red in the
nightly run on dev and production.

**2. The "interpolated filter" was a false match.** The line is the `--plain-for-request` permission look-up
(`subject_shelter_id = '<id>'`), not a row filter; the request id is validated as a uuid by `plainRefusal` first and the
shelter id comes from the database. Both patterns are now anchored with `\b`. The broader rule also ended
`|| /shelter_id is distinct from/.test(cli)`, which is true of the CLI today (its proof step), so that rule could never fail.
The escape is removed: `is distinct from` never matched `shelter_id\s*=` anyway.

**3. Where it runs: `npm run lint`.** It is offline and needs no secret, and lint is run by both `gates.mjs` and CI's `check`
job, which is where the other script checks live. A documents-only PR skips it; the registry is JSON, so editing it does not
count as documents-only. The script already exited 1 when not clean; nothing about its exit code changed.
