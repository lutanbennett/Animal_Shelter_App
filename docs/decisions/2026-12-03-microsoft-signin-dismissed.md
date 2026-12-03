# Microsoft sign-in is dismissed: the only route to a tenant converts to a paid subscription

**Lutan, 2026-12-03, shown the sign-up page and asked directly: "Drop Microsoft".**

This closes `#othsg`. The code stays, the provider stays off, and the tick that could never do anything
is no longer drawn. **Nothing about the Microsoft side had ever been written down in the repo** — not
the Outlook account, not last night's blocked attempt, not tonight's — so this file is the record for
all three.

## What was measured, and by whom

**The experiment Lutan chose on 2026-12-01 was run on 2026-12-03 and it is answered: it asks for
payment.** He opened the Entra ID P2 *Try for free* sign-up
(`https://signup.microsoft.com/get-started/signup?products=FAF849AB-BD30-42B2-856C-8F1EDC230CE9`, the
only link Microsoft's own documentation gives) in a private window, and stopped on the first page
without entering anything. That page says, in Microsoft's own layout:

- the sign-up's third step is **"Add payment, confirm & complete order"**;
- **Microsoft Entra ID P2, $10.50 user/month, Pay Monthly, 1-year subscription**;
- **payment due today $0.00**, and then: the trial ends **3 January 2027**, after which *"it will become
  a 1-year paid subscription"*, with no charge only if cancelled before that date and a seven-day
  pro-rated refund window after it.

**So it is not a free trial that lapses. It is a paid annual subscription with a month's grace and a
diary date**, and that is a materially worse answer than "it asks for a card", which is what the item
anticipated. It fails the zero-paid-dependencies rule on the thing itself, not on a verification charge.

**Nothing was entered and no account was created.** The window was closed on the first page.

## Why this was never about the code

The code shipped on 2026-11-30 (PR #1948) and is untouched by this decision:

- `SIGN_IN_PROVIDERS` in `src/lib/auth/sign-in-providers.ts` is `["google", "azure"]`; the `provider:`
  literal became a choice, which was one of `#othsg`'s own *done when* conditions and is met.
- `offeredSignInProviders()` reads `/auth/v1/settings` live, so the Microsoft button is drawn only where
  the Azure provider is actually switched on. **Measured on dev, 2026-12-03: `google=true`,
  `azure=false`, `email=true`.**
- The floor in `offeredFor()` keeps Google whatever else happens, so none of this can take away the one
  way into production.

**The obstacle was never ours.** A personal Microsoft account lives in Microsoft's shared tenant, which
has no directory anyone can administer (`AADSTS50020`, seen 2026-11-30), and an app registration must
live in a tenant. Getting a tenant is the only thing that costs, and now we know what it costs.

## The three options, and why (c) won

They were put to him as (a) try the card-free route, (b) accept a card on a free Azure account,
(c) drop Microsoft. **(a) was tried and is now answered. He chose (c).**

**The reason (c) is cheap now and would not have been a month ago: the emailed sign-in link exists.**
`#39ov2` shipped and the mail comes from `cooperjaidee.org` on production, proved by a delivered mail in
Resend's own log (2026-12-03). When `#othsg` was written, Microsoft was the only answer for a shelter on
neither Google nor a Microsoft tenant; it no longer is. **Microsoft would now be a second, tidier door
into a building that already has two**, and nobody has asked for it — the question came from Lutan
himself, reasonably, as *"some shelters may be running outlook and not gmail"*.

## What changed in the app, and the one trap in it

Settings → Sign-in buttons drew a Microsoft tick on every environment, under the words *"Microsoft
sign-in is not switched on for this system **yet**"*. That *yet* was honest while a tenant was a week
away. It is not honest now, and a tickable box that cannot change anything is the kind of control that
teaches people the screen is lying to them.

**The row is now drawn only where the provider exists** (`SignInButtonsForm.tsx`), and the wording is
deleted from both dictionaries. It returns on its own if Azure is ever switched on, because the row is
keyed on the live `environmentProviders()` read, not on a flag anyone has to remember to flip.

**THE TRAP, WHICH IS WHY THIS IS NOT A ONE-LINE CHANGE.** `storedChoice()` stores `null` — meaning
*every button* — only when **both** `google` and `azure` are in the posted choice. A hidden checkbox
posts nothing. So simply removing the row would mean that the first time anyone pressed **Save** on a
shelter sitting at the `null` default, it would silently become the explicit list `["google"]` — and the
comment on that very line says `null` exists *"so a provider added later shows without anyone choosing
again"*. The shelter would have quietly opted out of every future provider by pressing Save on an
unrelated screen. **So where the row is hidden, the stored value is carried through in a hidden field**,
and `null` stays `null`.

## Loose ends, named rather than left

- **`cooperjaidee@outlook.com` exists** — created 2026-11-30 as the project's Microsoft account, with
  two-step verification and its password in Lutan's manager. **It is now used by nothing.** It costs
  nothing to leave, and closing it is his call, not a task anyone needs to do. It is recorded here
  because an account nobody remembers creating is worse than one written down.
- **Whether a Microsoft sign-in can reach the second step (`aal2`) was never established**, and `#othsg`
  asked for it to be read rather than assumed. **It still has not been read, and now cannot be**: it
  needs a working Microsoft sign-in, which needs a tenant. Recorded as not established, not as fine.
- **One card-free route remains untried:** the Microsoft 365 Developer Program's *"free renewable
  Microsoft 365 E5 instant sandbox"*, named on `learn.microsoft.com/entra/fundamentals/get-started-premium`.
  **Its own page says "if qualified" and never says it yields an administrable tenant**, so it is written
  down as the thing to try if Microsoft ever matters more than it does today — not as a plan, and not as
  a backlog item, because nobody is waiting on it.

## What would reopen this

A shelter that says it cannot use Google and will not use an emailed link. Then the cost is being
weighed against a customer rather than against a maybe, and $10.50 a month may well be the right answer.
**The work to resume is two dashboard steps, both deliberately Lutan's so no client secret passes
through a chat, a commit, a PR or a test plan:** register an application named `CooperJaidee Sign-in
(dev)` in Entra (multitenant plus personal accounts, redirect URI
`https://qxkmhwybjggxvsfxsxbd.supabase.co/auth/v1/callback`, optional claims `email` and `xms_edov`,
secret described `supabase-dev`), then switch the Azure provider on in the dev Supabase project.
**NEVER edit or re-save the Google provider while doing it** — Google sign-in is the only way into
production, no member of staff has a password, and the stored secret cannot be read back, so a wrong
write there locks out the whole shelter.
