# CR-01 and CR-02 (#crmst t2, t3), 2026-12-25

**CR-01.** `jsonLdString()` and the breadcrumb block each replaced `<` with itself, so `</script>` in an admin-typed name could end the structured-data element. One helper, `jsonLdScript()` in `src/lib/site/json-ld.ts`, now escapes `<`, `>`, `&`, U+2028 and U+2029 as `\uXXXX`; every `application/ld+json` block uses it (share.ts, PublicHeader, the two platform pages). Test: `json-ld.test.mjs`.

**CR-02.** A login with no role anywhere is no longer every shelter's. `listUsersOfShelter()` lists only logins holding a role at the shelter (roles read in pages of 1,000), and `userInActingShelter()` is true only for a role held there. System status counts only requests to join this shelter. Test: `roleless-scope.test.mjs`.

**What depended on the old behaviour.** A brand-new roleless sign-in used to appear on every shelter's Security page with no action by the person. The access-requested page offered Ask to join only to a login holding a role at another shelter; now it offers it to any login without a role here, and `askToJoinShelter` accepts a login with no shelter at all. That writes the existing `shelter_access_requests` row (0567), which is how a shelter sees and approves it through the join-request actions. No migration. Nothing else read the old behaviour.

**Not done / residue:** the finding's wider fix (record the host a login signed in on) needs a schema change and is not built; an approver now sees a roleless login only after it presses Ask. The legacy approve/dismiss-by-roleless actions now refuse (not found) and the roleless list on Security is empty. Dev data: the one-shelter dev project is unaffected apart from this.
