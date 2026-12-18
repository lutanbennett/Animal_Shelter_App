# Two production checks changed to ask the current question

Date: 2026-12-18. Stories #nwsgn (t6) and #trsav (t11).

**Sign-ups.** Public sign-up was shut on production on 2026-12-17 (#nwsgn t4/t5), so the rule in
`check-deployed-hosts.mjs` was backwards. It now fails production when sign-ups are allowed, or when the setting cannot
be read (an unreadable setting proves nothing). Test and UAT only report.

**Translations.** `translations-by-shelter` failed on any other shelter's open row, a normal state since 0522. It now
asks the view. A Management API query carries no claims or headers, which `is_trusted_caller()` reads as trusted, so
the view would return every row and the check would always fail. The harness therefore gained an optional
`asHostRequest` (a SELECT giving a shelter id) that sets the request headers and claims, transaction-locally, before
the check's SELECT. The check SQL itself still passes `assertSelectOnly`.

The view is asked as the shelter behind lannacareforanimals.org, falling back to the shelter keyed `lanna` (dev has no
row for that host). It asks as one shelter only, which is enough to see the filter go missing.
