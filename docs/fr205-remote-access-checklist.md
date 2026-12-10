# FR205 VPN server as the way in to the Pi and the build laptop: checklist and test

Backlog item `#fr2vp`. Written 2026-12-10 from a chat with Lutan, who asked whether the build laptop
could sit behind the FR205 so that he can remote into it, and the Pi, the way Meshnet does today.
**Values (addresses, the DDNS name, keys, device names) go in the Desktop network notes, not here:
the repo is public (`CLAUDE.md`, "Writing about the house network").**

## The question, and the shape of the answer

Today Meshnet is the only way in from outside, and it is NordVPN's. Moving off Nord removes it. The
FR205 already fronts the Pi on its own subnet, so the plan is to make the FR205 the VPN server:
the travelling device dials in, gets an address on the FR205's LAN, and reaches the Pi and the build
laptop (both moved behind the FR205) by their ordinary LAN addresses. **No third-party account.**

**This opens ONE inbound UDP port to the internet, where today nothing is opened except the
source-restricted SSH forward.** Say so in the decision file; do not hide it. WireGuard does not answer
packets that fail authentication, which is why it is the preferred protocol over OpenVPN or IPsec.

**What this does not do:** reach a device that is itself away from home and dialling in (the roaming
laptop has no address the home side can use). If that is wanted, it needs peer-to-peer routing on
the VPN or a mesh product (Tailscale). Out of scope here, and noted so nobody assumes it works.

## Phase 0: can it work at all? (one session, Lutan's hands; stop here if either fails)

- [ ] **0.1 The FR205 offers a VPN server.** In its admin page (or Omada controller), is there a
      WireGuard server? If only OpenVPN or IPsec, say which; that changes the exposure statement.
      Note the firmware version (no value in the repo; Desktop notes).
- [ ] **0.2 Not behind CGNAT.** Compare the WAN address the main home router shows with what an
      external "what is my IP" site reports. **Different = CGNAT = inbound forwarding cannot work;
      stop and use Tailscale instead.**
- [ ] **0.3 Dynamic address.** Does the ISP address change? If yes, a dynamic DNS name is part of the
      build (0.4). Check how the FR205 or the main router can keep one updated.
- [ ] **0.4 The double NAT.** The FR205's WAN side sits behind the main home router, which sits behind
      the ISP router (which cannot be inspected). A UDP forward is needed through **both**. Establish
      the main router's can do it (the ISP router may need its questions put to the ISP, as the
      as-built already notes).

## Phase 1: decisions to record (one decision file: `docs/decisions/<date>-fr205-vpn-server.md`)

- [ ] **1.1 Protocol:** WireGuard (recommended), else OpenVPN/IPsec with the wider exposure written out.
- [ ] **1.2 What may the VPN clients reach?** Recommended: the Pi's SSH port and the build laptop's
      remote-access port **only**, by firewall rule, not the whole subnet. Nothing about the house network.
- [ ] **1.3 Do the Pi and the build laptop talk to each other?** Today the Pi is alone on its subnet
      and cannot start connections to the home network. Decide whether the build laptop may reach the
      Pi, and write the rule on purpose.
- [ ] **1.4 What does the build laptop lose by leaving the house network?** List what it reaches
      upstream today (shared files, the PC, the local model machine, Remote Control). Each is either
      allowed through by a rule or consciously dropped. **Nothing is assumed.**
- [ ] **1.5 Second way in.** Record whether this is the main route or the backup to Tailscale. Neither
      should be the single point of failure while Lutan is in Chiang Mai.

## Phase 2: build (a stream, with Lutan on the router pages)

- [ ] **2.1** Move the build laptop onto the FR205's LAN side; confirm it still builds and deploys.
- [ ] **2.2** Create the VPN server on the FR205, one peer per device (laptop, phone), one key each.
      **Keys are never written in the repo or pasted in chat.**
- [ ] **2.3** Firewall rules from 1.2 and 1.3, default deny between the VPN and everything else.
- [ ] **2.4** The UDP forward through the main router (and the ISP router if 0.4 says so).
- [ ] **2.5** Dynamic DNS if 0.3 says so.
- [ ] **2.6** Remote access on the build laptop that works **with nobody signed in** and survives a
      restart (the PC's remote session only starts after someone signs in; the same limit applies
      here). Sleep off while plugged in.
- [ ] **2.7** Add an SSH alias for the Pi and the laptop (name only in the repo; value in the Desktop notes).

## Phase 3: tests (the proof is a run from a DIFFERENT network, not from home)

The 2026-11-10 Meshnet run was taken from the home network, so it never proved a remote path
(`docs/as-built-2026-11-13.md`). Do not repeat that.

- [ ] **3.1** From a phone hotspot (not the home Wi-Fi), bring the VPN up on the laptop. Handshake shows.
- [ ] **3.2** SSH to the Pi by its LAN address over the VPN. Prints the Pi's hostname.
- [ ] **3.3** Remote into the build laptop over the VPN. A desktop or shell opens, signed in or not.
- [ ] **3.4** A **negative** test: from the VPN, try to reach a house-network device and a port that
      1.2 did not allow. **Both must fail.** A VPN that reaches everything is the fault, not the feature.
- [ ] **3.5** A **negative** test from the open internet: scan the forwarded UDP port with no key.
      No reply. Nothing else on the WAN address answers.
- [ ] **3.6** Restart the build laptop, leave it at the sign-in screen, repeat 3.3. Say what happens.
- [ ] **3.7** Reconnect after the home address changes (or simulate by renewing the lease), 2.5 healthy.
- [ ] **3.8** A real release step over the VPN: `ssh <the alias> 'cd ~/Animal_Shelter_App && ./scripts/pi/deploy-pi.sh --plan'`
      or the equivalent read-only command, to show the path carries the work, not just a ping.
- [ ] **3.9** Phone: SSH or the remote client works from the phone over the VPN (the open item from
      2026-11-06 that was never retried).

## Phase 4: cutover and cleanup

- [ ] **4.1** Leave Meshnet running for at least a week of real use beside it.
- [ ] **4.2** Update, in one PR: `docs/release-procedure.md` (the `lanna-pi-mesh` section),
      `docs/as-built-2026-11-13.md` (ways in, containment picture, marks), and the DNS-blackout
      decision's note that the Pi is reachable only over Meshnet (`2026-11-27-deploy-dns-blackout.md`).
- [ ] **4.3** Once Nord is cancelled, re-run the DNS measurement in `#dnsgp`: the NordLynx adapter
      that suspected of causing the blackout is gone, so the deploy should no longer need the retry.
- [ ] **4.4** Turn Meshnet off, remove the Pi's Nord install, cancel the Nord account.
- [ ] **4.5** Re-run `node scripts/check-production.mjs` and the hard-coded-security check: this adds
      no role rule and no card, but the network picture must still read the same.

## Rollback

Keep Meshnet until 4.4. If any Phase 3 negative test fails, **take the forward down at the router first**,
then work out why; a half-working VPN with a port open is worse than none. Moving the build laptop back
is a cable.
