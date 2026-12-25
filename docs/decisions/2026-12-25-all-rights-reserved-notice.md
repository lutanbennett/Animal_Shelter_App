# 2026-12-25: the code carries an "all rights reserved" notice

**Decided by Lutan, 2026-12-25**, after asking whether a public repository means anyone can download and use the code. He was offered four options (leave it, a notice, an open licence, make it private), read the draft wording, and answered *"Yes, my name is right, add it"*.

- **The repository had no licence of any kind.** GitHub reported `license: null`. With none, normal copyright applies and nobody has permission to use the code beyond viewing and forking on GitHub. The notice does not change that position; it makes it obvious.
- **It is not an open licence, on purpose.** Do not add one, or a licence badge, without asking him.
- **The copyright line is his own name**, confirmed by him. If a company or the shelter comes to own the work, the line changes.
- **The contact route is a GitHub issue with no details in it**, so no email address is published.
- **Third-party parts keep their own licences.** The fonts' licence files stay in `public/fonts`.
- **The repository stays public**: private would cap the free CI minutes (`2026-11-01-hardware-identifiers-in-a-public-repo.md`).
- **The file is `LICENSE.md`, not `LICENSE`.** GitHub finds either, and `check-docs-only.mjs` counts root markdown as documents, so this change does not run the build jobs.

This is plain English and not legal advice. A lawyer should read it if shelters start paying.
