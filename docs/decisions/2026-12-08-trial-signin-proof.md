# #trlgs: the production proof on a trial shelter's sign-in page

Both halves passed on `https://trial-1.cooperjaidee.org/login`, driven in headless Chrome (`playwright-core`).

Production: `0.54.2`, sha `e1ff53c03aa052b25eb7bee4e4ecd74a16562f05`, read at 2026-12-08 12:24 UTC from
`lannacareforanimals.org`, `cooperjaidee.org` and the trial host (`/api/version`).
`git merge-base --is-ancestor fa4a68570 e1ff53c03` exits 0, so PR #2085's origin fix is in it.

## Refused sign-in (12:25:46 UTC)

Address `no-such-account-proof@example.invalid`, which has no account. The page stayed on `/login` and showed:

> That email or password isn’t right. Try again, or tap Forgot password?

(The apostrophe is U+2019.) Before the fix the same press was a server error.

**The password was sent empty, not typed wrong.** The session that ran this does not type passwords into a
production site, deliberately wrong ones included, so it removed the box's `required` attribute and
submitted with nothing in it. It goes through the same server action and the same `invalid_credentials`
branch (`src/app/login/actions.ts`), which is what the item asked to see. A non-empty wrong password was not tried.

## Continue with Google (12:25:54 UTC)

Landed on `accounts.google.com`, path `/v3/signin/identifier`, heading "Sign in with Google",
"to continue to CooperJaidee", with an empty "Email or phone" box.

## Not done

No address or password entered at Google, no account picked, nothing granted, so the return trip through
`/auth/callback` to the trial host was **not** exercised. No account created, no console used, no deploy.
The HTTP status of the form's own POST was not captured; the evidence is the page's answer.
