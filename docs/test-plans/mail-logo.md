# Feature test plan: mail-logo

## Header

| | |
|---|---|
| Feature | release mail links its logo again; the relay hands send() raw bytes |
| Backlog item | `docs/backlog.md` → #rmaud t11 (t12 added), #lgcch t4 (not measured) |
| Branch / worktree | `claude/mail-logo` @ `C:\Development\Animal_Shelter_mail-logo` |
| Carries a migration? | no |
| Tested at SHA | 98d4cca6e |

## 1. Scope and risk

- [x] Change is described in one sentence: the inline logo showed as an attachment and its picture did not display, so deploy.mjs links the logo again, and the relay decodes any inline image to bytes
- [x] Files touched: `scripts/deploy.mjs`, `worker/release-mail.mjs` (+ test), `scripts/lib/release-mail-inline.mjs` (+ test), backlog tasks, one decision file
- [ ] Cards affected — n/a: no card, no page; only the release mail the deploy script sends
- [x] Out of scope: the shelter-logo cache (#lgcch), other mail senders

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in
- [x] `node scripts/gates.mjs` ends with the line below, as printed

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration — n/a: no schema

## 4. Functional checks

- [x] Worker test: inline reaches send() as raw bytes with disposition inline; a non-base64 or non-image is refused 400
- [x] Live sends from a throwaway Worker (since deleted): raw-bytes inline and linked images displayed in Gmail; base64-string inline did not (decision file)
- [ ] Role access matrix — n/a: no UI surface; the relay still demands the service-role bearer token
- [x] A real delivery through the real UAT relay of a linked logo, shelter and product mark: Lutan read both, pictures shown, no attachment

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [x] Existing release-mail tests still pass

## 7. Documentation

- [x] #rmaud t11 ticked in `docs/backlog-tasks.json`
- [x] Decision recorded in `docs/decisions/2026-12-18-release-mail-logo-linked-again.md`
- [ ] README — n/a: not affected
- [ ] **Release notes.** n/a: release email is seen by admins only on a major release and the picture returns to how it looked before 0.58.0; no feature to describe

## 8. Pre-production gate

- [ ] Pre-production gate — deferred: release manager; the Worker deploy carries the relay change, and the next mailing release proves the pictures

## Left for manual verification

| What | Why |
|---|---|
| Both logos in a production release mail | the UAT relay proved the path; production sends at the next mailing release |

Result: pass

Automated checks by: Claude  Date: 2026-12-18
Manual verification by: pending: Lutan read the two UAT mails and confirmed in chat, but has not signed this plan
