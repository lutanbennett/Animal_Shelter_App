# A Cloudflare Worker cannot reach a machine on the Meshnet: measured, not reasoned

2026-12-20, `claude/worker-reach-probe`, backlog `#z04wr` t9. Lutan agreed a small temporary test program that day.
No address, machine name or account id appears here, on purpose (the repository is public).

## What was measured

**The target answers.** A machine on the Meshnet (this PC) opened a TCP connection to the Pi's Meshnet address on its
SSH port, which listens on every interface. Only the connection was made; nothing was sent. So a failure from Cloudflare
is not the target being down.

**One throwaway Worker**, own name, no route on any shelter domain, not in `wrangler.jsonc`, deployed to the account
the test environment uses with the wrangler sign-in already on this PC (it now holds Workers write scope; no token
was widened). Its targets were fixed in its secrets, the request chose nothing, and it returned only outcome and
milliseconds. It was called 4 times, then redeployed with two more controls and called 3 times.

| Attempt (each run 3 or more times, results identical every time) | Result |
|---|---|
| `fetch` of a public site (control) | succeeded, 2 to 5 ms |
| `fetch` of a public bare IP address (control) | succeeded, 17 to 22 ms |
| raw TCP (`connect()`) to a public non-web port (control) | connected, 29 to 60 ms |
| raw TCP to a public web port | refused, "might be trying to connect to a HTTP-based service", about 31 ms (a platform rule; use `fetch`) |
| `fetch` to the Pi's Meshnet address | "403" in 0 to 1 ms (answered by Cloudflare's edge, which refuses direct-IP web requests; the Pi was never contacted) |
| raw TCP to the Pi's Meshnet address, SSH port | "proxy request failed, cannot connect to the specified address", 0 to 1 ms |
| raw TCP to the Pi's ordinary home-network address | same error, 0 to 1 ms |
| raw TCP to the Worker's own loopback address | same error, 0 to 1 ms |

## What it does and does not establish

- **Established:** from a deployed Worker, a Meshnet address and a home-network address could not be reached by either
  route, while public controls answered in the same runs. The Worker cannot use the Meshnet or the house network as
  things stand. The claim in #1118 is now measured, not reasoned.
- **Not established:** *why*. The refusal came back in 0 to 1 ms, the same as for loopback, so it looks like the platform
  refusing private and reserved address ranges outright rather than a packet that went out and found no route. We did
  not separate those two further, and it does not matter for the decision: either way the answer is no.
- **Not tested:** a public name that points at a private address, a Cloudflare tunnel, or a VPC binding. Those are
  different routes.
- **For #z04wr t12:** the choice is no longer blocked on this claim. Self-hosting for production would mean the
  Worker cannot call the model itself; the model answers only where the Pi (which can reach the Meshnet) serves it, as
  `2026-10-30-assistant-local-model-reachable.md` already designed. The decision stays Lutan's.

## Would a tunnel be the route?

If the Worker ever had to reach a machine at the shelter, the route that fits is the one the Pi already uses: a
Cloudflare tunnel that dials out from the machine, published under a hostname the Worker calls with `fetch`, protected
by a secret header or Cloudflare Access. That works because the connection goes outward from the house. Nothing was
built or tested here, and whether to build one is not decided.

## Cleanup

The Worker was deleted and read back: the delete reported success, a request to its address returns 404, and the
account's own API answers "This Worker does not exist". No program of ours is left running.
