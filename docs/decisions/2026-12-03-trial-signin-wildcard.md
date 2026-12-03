# 2026-12-03 — #trlgs: trial hosts need a Redirect URLs entry, and one subdomain wildcard covers every trial

**Stream:** `trial-signin-hosts`. **Changed no auth setting anywhere.** Nothing was written to production or to any Google provider.

## Cause (read by the planner, 2026-12-03)

Production's Redirect URLs list holds six exact `/auth/callback` entries and no `trial-*` address and no wildcard; `site_url` is
`https://cooperjaidee.org`. The sign-in action builds `redirectTo` from the request's own host, so `trial-1` asks to return to
`https://trial-1.cooperjaidee.org/auth/callback`, which is not listed, and Supabase sends the browser to `site_url` instead.
My own production read was refused from this worktree (`.env.deploy.production` is not here), so the list is the planner's
reading, not mine.

## The wildcard question: answered YES, on documentation, NOT proven on dev

- **Evidence I have (documentation strength):** Supabase's redirect-URL guide (https://supabase.com/docs/guides/auth/redirect-urls,
  fetched 2026-12-03) says wildcards may be used "to support preview URLs", and its own examples put them in the **host**:
  `https://**--my_org.netlify.app/**` and `https://*-<team-or-account-slug>.vercel.app/**`. Its table: `*` matches any run of
  non-separator characters, `**` any characters, and **`.` and `/` are the separators**. The feature came in with
  supabase/auth PR #334 (2022) for per-branch preview subdomains.
- **What that means for the pattern:** `*` does not cross a dot, so `https://trial-*.cooperjaidee.org/auth/callback` matches
  `trial-1.cooperjaidee.org` and cannot match `evil.cooperjaidee.org` or `trial-1.evil.org`. The docs give no literal
  `https://*.domain/*` example, so the narrow `trial-*` form is the one closest to a documented shape.
- **Evidence I do not have:** a dev-project proof. Supabase does not reject an unlisted address when sign-in *starts*
  (`2026-12-02-trial-google-signin.md` measured three hosts all answering `302`); the check happens on the way back from Google,
  which needs a real Google login I cannot script. So a dev test would need a real sign-in on a real trial host, not a quick
  probe. Confidence: **high that it is accepted, not certain.** The first real trial sign-in after Lutan adds it is the proof.
- Free plan: the docs mention no plan restriction.

## Shape that follows: ONE entry, once

Not one edit per shelter. For Lutan to paste, character for character, into the **production** Supabase dashboard →
Authentication → URL Configuration → **Redirect URLs** (add only; do not touch Sign In / Providers → Google):

```
https://trial-*.cooperjaidee.org/auth/callback
```

Adding a line is additive and cannot lock anyone out. If the trial domain is not `cooperjaidee.org`, read the real one from
`/platform/shelters` and substitute it. I hand this over and do not add it. **If trials later come to live on a second domain,
that domain needs its own line.**

## For the planner to file (#sndbt / #noscr)

Without that entry, every shelter the one-press button makes is **a shelter nobody can Google-sign-in to**. With the single
wildcard line it is a one-time step, so `#sndbt` stays one press **after** it. Until then the press should say so, or
`check-deployed-hosts.mjs` should flag an asserted trial host with no matching entry (not built here: the check only knows the hosts
it is told to assert, and `shelter-short-number` and `deploy-plan-mail` own neighbouring files this batch).
Non-trial shelters on their own hostnames still need an exact or wildcard entry each, which is `#noscr`'s question.

## Still open, and not claimed

A server error page was reported, and the callback route turns its anticipated failures into `/login?error=`, so a 500 is not fully
explained by an unlisted address. `#trlgs` stays open; its Proof (a `trial-*` entry on production and a trial sign-in landing in
the app) needs Lutan's dashboard. If it still errors after the entry, the one production Worker log line for that request settles it.

## Re-read by the finishing session (2026-12-03)

`node scripts/check-deployed-hosts.mjs --env production` (read-only) gave the same six exact `/auth/callback` entries, no `trial-*`
entry, `site_url` `https://cooperjaidee.org`, Google enabled on the CooperJaidee client. So the cause stands on my own reading, not
only the planner's. `#trlgs` now reads `waiting:lutan`: the one thing left is his dashboard line.
