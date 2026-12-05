# 2026-12-05 — New accounts, keys and domains go under `cooperjaidee09`; nothing live moves (`#acctm`, option a)

**Status: option (a) ADOPTED as the standing rule by this stream, on the item's own recommendation. Options (b) and (c) are
NOT decided and remain Lutan's one-word answer.** This stream moved nothing and changed no setting anywhere.

## Why this exists

Lutan, 2026-12-03, while adding the Resend sending domain: he asked to consider moving the estate onto a `cooperjaidee09`
account instead of his personal one, and the GitHub repository with it.

The reason is not tidiness. A mission that recovers its costs (`#pcost`) ends up owning domains, a mail relay, databases and a
public repository. Today most of them are reachable only through one person's personal Google login. If that login is lost,
locked or contested, the shelter's system goes with it and nobody else can get it back. The pattern already exists on the
Google side: a `CooperJaidee` account owns the `cooperjaidee` Cloud project and three OAuth clients
(`docs/google-cloud-inventory.md`).

## The rule (option a)

**Anything created from 2026-12-05 is created under the `cooperjaidee09` account:** a new service account, a new API key or
token, a new domain, a new relay, a new Supabase or Cloudflare or Resend or GitHub resource. **Nothing that exists today is
moved by this rule.** It costs nothing, stops the problem growing, and is reversible. It is also the prerequisite to (b) and
(c), not an alternative to them: moving things later is smaller the fewer things have piled up.

Where the rule lives: `docs/google-cloud-inventory.md`, section "Who owns what", as the item asked. It is deliberately not in
`CLAUDE.md` and not a check script (see "Why no check" below).

## What stays open, with the costs, so nobody re-derives them

- **(b) GitHub as well.** One press; issues, PRs and stars come across and redirects keep every clone working. **The six
  Actions secrets do NOT transfer** (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_ACCESS_TOKEN_PROD`, `SUPABASE_CANARY_TOKEN`,
  `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, `TEST_SUPABASE_SERVICE_ROLE_KEY`), so CI is red until they are re-added by hand.
  Do it deliberately, never in the middle of a release.
- **(c) Everything, Cloudflare and Supabase included.** A Cloudflare zone can move between accounts; **Workers and Pages
  projects cannot**. They are redeployed under the new account: a new account id, new API tokens in `.env.deploy.*`, the DNS
  routes rebuilt, the live site in the middle of it, and Resend's domain verified again. That is a planned outage, not a
  settings change.
- **Either way: do not move anything during a release, and not the Cloudflare account while a sending domain is mid-verification.**

## What reading established (2026-12-05), and what it did not

| Question | Answer | How |
|---|---|---|
| Who owns the **UAT** Supabase project | The second Supabase account, `lutan.bennett1` | Repo: `docs/decisions/2026-11-06-uat-own-database.md`, `docs/uat-finalisation.md` |
| Who owns the **dev** and **production** Supabase projects | **Not established.** Only inferable: the free plan allows two projects per account, and UAT needed a second account to be the third, so these two share one | Nothing in the repo names the account |
| Who owns the **Pi's Cloudflare tunnel** | **Not established.** The tunnel is created by `cloudflared tunnel login` from the Pi (`docs/pi-hosting.md`), which binds it to the Cloudflare account of the zone chosen then; the zones are on the account named for the personal login, so that is the likely owner | Inference from the repo, not a reading of the account |

**What Lutan would look at, if he wants the two gaps closed** (a read, nothing to change): (1) supabase.com, signed in as each
of his Supabase logins in turn, the **organisation switcher at the top left** and the **projects list**: which login lists
`Lanna Care For Animals` (production) and the dev project. (2) dash.cloudflare.com, **Zero Trust, Networks, Tunnels**: the
tunnel named `pi-tunnel-lannacare`, with the **account name shown at the top left** while it is open. Neither needs a press.

## Why no check script

A check could not enforce "created under `cooperjaidee09`": the repository cannot see who owns a Cloudflare, Resend or Supabase
resource, only the names in environment files. A check that always passes is worse than a documented rule, so none was written.
If someone argues otherwise, the case to make is a specific readable signal, not the rule in general.

## Public-repository rule

No account ids, tokens, tunnel ids or addresses are written here. The account **names** used are the ones already public in the
backlog item. Values, if ever needed, go in the Desktop notes.
