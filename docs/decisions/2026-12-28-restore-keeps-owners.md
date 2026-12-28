# 2026-12-28: a Supabase restore keeps the backup's owners and makes rls_definer first (#rsrcp)

**Decision.** README "Restoring into a Supabase project" now creates the `rls_definer` role before the
`public`/`private` restore, drops `--no-owner` from that restore, and checks the owners afterwards.

**Source of truth.** The role's attributes and grants: migration `0375`. Who owns each object: the
backup itself, which records it. The README does not list objects to re-own, so it cannot fall behind a
later migration. `restore-rehearsal.mjs` (`PREP_SQL`, #2885) is a second copy of the role's attributes
for a local server; it restores with `--no-owner` because it proves completeness, not access, and it
does not check owners.

**Proof.** Local PostgreSQL 17, stand-ins for what Supabase provides (`postgres` not a superuser but
`BYPASSRLS`; `auth`, `storage`, `cron` stubs). "Production" was all 654 migrations plus two made-up
shelters, one Admin login and a few residents each; dumped with the backup's schemas. Each recipe was
run into its own empty server, then queried with `request.jwt.claims` set (roles `authenticated`
and `anon`) and the `x-shelter-id` header.

| | source | old recipe | new recipe |
|---|---|---|---|
| definer functions owned by rls_definer / not | 156 / 83 | 0 / 239 | 156 / 83 |
| pg_restore errors | n/a | 167 | 0 |
| restore-grants.mjs | n/a | fails: role does not exist, rolled back | 2174 statements, none missing or extra |
| login of shelter A, own header: residents / view rows | 3 / 3 | 3 / **5** | 3 / 3 |
| same login, shelter B's header: table / view rows | 0 / 0 | **2 / 5** | 0 / 0 |
| anon, own header: own / other public cards | 3 / 0 | 3 / 0 | 3 / 0 |

**Not proved.** A real Supabase project: its own `auth` schema, the pooler, its platform roles and
signing in. No production or UAT data was used.
