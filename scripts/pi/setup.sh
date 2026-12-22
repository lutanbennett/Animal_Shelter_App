#!/usr/bin/env bash
# One-time setup of a Raspberry Pi (Debian 12 "bookworm" or 13 "trixie", 64-bit) as the
# app's origin behind a Cloudflare Tunnel. docs/pi-hosting.md walks through
# the parts that happen in the Cloudflare dashboard; this does the box.
#
#   git clone https://github.com/lutanbennett/Animal_Shelter_App.git ~/Animal_Shelter_App
#   cd ~/Animal_Shelter_App && ./scripts/pi/setup.sh <tunnel-id>
#
# Before running: copy .env.deploy.production (only that one — NOT .env.local, which
# holds the Supabase token that must never be on the Pi) into the repo root (never commit it), and have the tunnel's credentials JSON from
# `cloudflared tunnel create` (or the dashboard) ready for step 4.
#
# Idempotent — re-run after a change to the unit or the tunnel config. On a Pi set up before
# 2026-10-22 it also moves the app from your user to lannacare-app (docs/pi-hosting.md, "Moving the app to its own user").
set -euo pipefail
# Never run as root: this script already calls sudo for the steps that need it, and
# running all of it under sudo leaves node_modules, .next and the env file root-owned
# (docs/decisions/2026-10-06-setup-test-sudo-guard.md).
if [[ "$(id -u)" -eq 0 ]]; then
  OWNER="${SUDO_USER:-<your user>}"
  {
    echo "setup: REFUSING to run as root."
    echo "  Run it as your own user. It calls sudo itself, for the apt and systemd steps only, and"
    echo "  will ask for your password there:"
    echo "    cd ~/Animal_Shelter_App && ./scripts/pi/setup.sh <tunnel-id>"
    echo "  Run as root, everything it builds (node_modules, .next, the env file) would belong to"
    echo "  root and every later deploy would fail with EACCES."
    echo "  Already ran it under sudo? Hand the folder back, then run it again as above:"
    echo "    sudo chown -R $OWNER:$OWNER $(cd "$(dirname "$0")/../.." && pwd)"
  } >&2
  exit 2
fi
cd "$(dirname "$0")/../.."
REPO="$(pwd)"
RUN_USER="$(id -un)"
TUNNEL_ID="${1:-}"
if [[ -z "$TUNNEL_ID" ]]; then
  echo "usage: $0 <tunnel-id>   (from 'cloudflared tunnel create lanna-care' or the Zero Trust dashboard)"; exit 2
fi
[[ -f .env.deploy.production ]] || { echo "setup: .env.deploy.production is missing — copy it from the dev machine first"; exit 2; }
if [[ -f .env.local ]]; then
  echo "setup: note — .env.local is present. The production Pi does not need it (put the Drive values in .env.deploy.production); delete it unless this is a deliberate exception." >&2
fi

echo "== 1. Node 22 (NodeSource) and build tools"
if ! command -v node >/dev/null || [[ "$(node -e 'process.stdout.write(process.versions.node.split(".")[0])')" -lt 22 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo apt-get install -y git curl
node --version && npm --version
# Node is now here, so the guard can run: refuse before anything is built or started.
node scripts/pi/check-no-forbidden.mjs

echo "== 2. cloudflared (Cloudflare's apt repo, arm64)"
if ! command -v cloudflared >/dev/null; then
  sudo mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
  echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main" \
    | sudo tee /etc/apt/sources.list.d/cloudflared.list >/dev/null
  sudo apt-get update && sudo apt-get install -y cloudflared
fi
cloudflared --version

echo "== 2a. cloudflared keeps itself up to date (copied from the live Pi, 2026-10-27)"
# unattended-upgrades only takes Debian's own origins; this adds Cloudflare's apt repo (its Origin/Label from InRelease).
sudo tee /etc/apt/apt.conf.d/52unattended-upgrades-cloudflared >/dev/null <<'EOF'
Unattended-Upgrade::Origins-Pattern { "origin=cloudflared,label=cloudflared"; };
EOF
# The package's postinst does NOT restart the tunnel, so a path unit restarts it when the binary changes.
sudo tee /etc/systemd/system/cloudflared-restart.service >/dev/null <<'EOF'
[Unit]
Description=Restart cloudflared after its binary is replaced

[Service]
Type=oneshot
ExecStart=/usr/bin/systemctl try-restart cloudflared.service
EOF
sudo tee /etc/systemd/system/cloudflared-restart.path >/dev/null <<'EOF'
[Unit]
Description=Watch the cloudflared binary

[Path]
PathChanged=/usr/bin/cloudflared

[Install]
WantedBy=multi-user.target
EOF
# After a POWER CUT cloudflared starts the instant the network is "online" but before names resolve, fails on
# "dial udp <router>:53: network is unreachable", and systemd retries 5 s later (docs/pi-hosting.md, "After a power cut").
# `cloudflared service install` writes its own unit (step 5), so this is a DROP-IN, not an edit. Two parts:
#  - ExecStartPre waits (bounded: 15 x 1 s, then starts anyway, so it can never hang the boot) until a Cloudflare
#    tunnel name resolves, so the first attempt succeeds. The leading "-" and the final "exit 0" mean it cannot fail the unit.
#    No "$" in it on purpose: systemd expands "$VAR" in ExecStart lines.
#  - RestartSec=1s is the backstop if the first attempt still fails for any other reason.
# cloudflared is ONE service for all three clones (test and UAT ride the same tunnel), so only this script installs it.
sudo mkdir -p /etc/systemd/system/cloudflared.service.d
sudo tee /etc/systemd/system/cloudflared.service.d/10-wait-for-dns.conf >/dev/null <<'EOF'
[Service]
ExecStartPre=-/bin/sh -c 'for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do getent hosts region1.v2.argotunnel.com >/dev/null && exit 0; sleep 1; done; exit 0'
RestartSec=1s
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now cloudflared-restart.path

echo "== 2b. Swap: 14 GB of FILE-backed swap beside the Pi's zram, so 'next build' can finish"
# `next build` peaks above 6 GB on this 4 GB Pi. 4 GB RAM + 2 GB zram + one 4 GB file killed the
# 0.59.3 build; the live Pi carries 4 GB (/swapfile2) + 10 GB (/swapfile3) of FILE-backed swap and
# builds fine, which is the measured floor. zram is compressed RAM and does not count.
# deploy-pi.sh judges the file-backed total from /proc/swaps. docs/pi-hosting.md, "Swap".
ensure_swapfile() {  # <path> <size>; idempotent: creates, enables, records in fstab only if missing
  local f="$1" size="$2"
  if ! swapon --show=NAME --noheadings | grep -qx "$f"; then
    if [[ ! -f "$f" ]]; then
      sudo fallocate -l "$size" "$f"
      sudo chmod 600 "$f"
      sudo mkswap "$f"
    fi
    sudo swapon "$f"
  fi
  grep -q "^$f " /etc/fstab || echo "$f none swap sw,pri=200 0 0" | sudo tee -a /etc/fstab >/dev/null
}
ensure_swapfile /swapfile2 4G
ensure_swapfile /swapfile3 10G
swapon --show

echo "== 2c. Persistent journal, so a reboot's cause survives the reboot"
# Raspberry Pi OS ships /usr/lib/systemd/journald.conf.d/40-rpi-volatile-storage.conf with
# Storage=volatile, to spare an SD card from write wear. This Pi boots from NVMe, so that
# does not apply - and the cost is real: on 2026-11-11 the box rebooted in the middle of a
# release and there was NO record of why, because the whole journal lived in /run (tmpfs)
# and is erased at every boot. Backlog #pm4kz; release record docs/releases/2026-11-11-0-44-2.md.
#
# A drop-in in /etc numbered 99- sorts after the vendor's 40-, so it wins, and the vendor
# file is left ALONE: a package update can replace it without silently undoing this. Note
# that `systemd-analyze cat-config systemd/journald.conf` then prints BOTH Storage lines,
# volatile first and persistent second; the later one wins, so the volatile line is not a fault.
#
# SystemMaxUse is set because the default is 10% of the filesystem - about 93 GB here.
sudo mkdir -p /etc/systemd/journald.conf.d
sudo tee /etc/systemd/journald.conf.d/99-lanna-persistent-journal.conf >/dev/null <<'EOF'
# Overrides Raspberry Pi OS's 40-rpi-volatile-storage.conf. See scripts/pi/setup.sh, step 2c.
[Journal]
Storage=persistent
SystemMaxUse=500M
EOF
# journald creates the machine-id subdirectory itself, but the parent must exist and be
# group-writable by systemd-journal.
sudo install -d -m 2755 -o root -g systemd-journal /var/log/journal
sudo systemctl restart systemd-journald
sudo journalctl --flush
# Assert it rather than assume it: journalctl must now read from disk, not from /run.
if journalctl --header 2>/dev/null | grep -q '^File path: /var/log/journal/'; then
  echo "setup: journal is persistent ($(journalctl --disk-usage 2>/dev/null))"
else
  echo "setup: WARNING - the journal is still in /run, so a reboot will erase it. Check" >&2
  echo "       'systemd-analyze cat-config systemd/journald.conf' for a later Storage= line." >&2
fi

echo "== 3. The app: dependencies, env file, first build"
npm ci --no-audit --no-fund
node scripts/pi/write-env.mjs --env production
npm run build

echo "== 4. systemd: lanna-care.service, running as its own user"
# The app runs as lannacare-app, not as you: it can read the build and its env file and write its
# caches, and cannot open your backups or .env.deploy.production. If the new arrangement does not
# come up, the old unit is put back (scripts/pi/service-lib.sh).
source scripts/pi/service-lib.sh
SVC_USER=lannacare-app
ensure_service_user "$SVC_USER"
node scripts/pi/write-env.mjs --env production   # again, now the group exists, so the service can read it
prepare_service_files "$SVC_USER" "$REPO" "$HOME/photo-cache" no
install_unit scripts/pi/lanna-care.service lanna-care "$SVC_USER" "$REPO" "$HOME/photo-cache"   http://127.0.0.1:3000/ lannacareforanimals.org "$(grep -s "^ORIGIN_KEY=" .env.production.local | cut -d= -f2-)"

echo "== 5. cloudflared as a service"
sudo mkdir -p /etc/cloudflared
if [[ ! -f "/etc/cloudflared/$TUNNEL_ID.json" ]]; then
  if [[ -f "$HOME/.cloudflared/$TUNNEL_ID.json" ]]; then
    sudo cp "$HOME/.cloudflared/$TUNNEL_ID.json" /etc/cloudflared/
  else
    echo "setup: put the tunnel credentials at /etc/cloudflared/$TUNNEL_ID.json (from 'cloudflared tunnel login' + 'cloudflared tunnel create'), then re-run"; exit 2
  fi
fi
sed -e "s|__TUNNEL_ID__|$TUNNEL_ID|g" scripts/pi/cloudflared-config.yml | sudo tee /etc/cloudflared/config.yml >/dev/null
sudo chmod 600 /etc/cloudflared/*.json
# `cloudflared service install` writes its own unit pointing at /etc/cloudflared/config.yml.
sudo cloudflared service install 2>/dev/null || true
sudo systemctl enable --now cloudflared
sudo systemctl restart cloudflared
sleep 3
sudo systemctl is-active --quiet cloudflared && echo "cloudflared connected (journalctl -u cloudflared -n 20 to see the edge locations)"

echo "== 6. Unattended security updates"
sudo apt-get install -y unattended-upgrades
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== 7. Daily database backup (03:00 Bangkok time)"
# Needs postgresql-client-17 and .env.deploy.production with BACKUP_AGE_RECIPIENT (docs/pi-hosting.md, Backups on this Pi).
# Drive uses the backup's own BACKUP_GOOGLE_OAUTH_* token; the R2 copy runs when BACKUP_R2_* is in that file.
# Removes dumps older than 14 days, never the newest five, and nothing unless the day's upload succeeded.
mkdir -p "$HOME/backups/lannacare" && chmod 700 "$HOME/backups" "$HOME/backups/lannacare"   # closed to the app user (own-user split)
BACKUP_CRON="0 3 * * * cd $HOME/Animal_Shelter_App && node scripts/backup.mjs --env production --keep-days 14 --local-copy $HOME/backups/lannacare >> $HOME/backups/backup.log 2>&1"
( crontab -l 2>/dev/null | grep -v 'scripts/backup.mjs' ; echo "$BACKUP_CRON" ) | crontab -
crontab -l | grep 'scripts/backup.mjs'

echo
echo "Done on the Pi. Now in Cloudflare (docs/pi-hosting.md, 'Cloudflare side'):"
echo "  - route pi.lannacare.org to tunnel $TUNNEL_ID (cloudflared tunnel route dns $TUNNEL_ID pi.lannacare.org)"
echo "  - WAF rule requiring the x-origin-key header on that hostname"
echo "  - ORIGIN_KEY in .env.deploy.production, ORIGIN_HOST=pi.lannacare.org in wrangler.jsonc, then 'npm run deploy:prod -- --secrets'"
