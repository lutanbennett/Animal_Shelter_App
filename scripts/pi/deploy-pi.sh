#!/usr/bin/env bash
# Update the app on the Pi to the current origin/main and restart it.
#
#   ./scripts/pi/deploy-pi.sh                 # production values
#   ./scripts/pi/deploy-pi.sh --env test      # test.lannacare.org, from the TEST clone only
#   ./scripts/pi/deploy-pi.sh --env uat       # uat.lannacare.org, from the UAT clone only
#   ./scripts/pi/deploy-pi.sh --ref <sha>     # ROLLBACK: serve that commit instead
#   ./scripts/pi/deploy-pi.sh --force "why"   # emergency: past the release guard, on record
#
# uat and production ship only a written-down release, as scripts/deploy.mjs
# does for the Worker: unreleased notes empty, package.json at the newest
# release, every migration the commit carries applied. test is unguarded.
# The Pi is what serves users (the Worker answers only when it times out), so
# this is the deploy that needs the guard (docs/decisions/2026-10-02-pi-ships-releases.md).
#
# Production, test and UAT are separate clones of the repo (~/Animal_Shelter_App,
# ~/Animal_Shelter_App_test and ~/Animal_Shelter_App_uat), each with its own node_modules, .next and env file,
# because a build bakes NEXT_PUBLIC_* values in and the running service serves
# whatever .next is in its WorkingDirectory. This script refuses to run for one
# environment from the other's clone (docs/decisions/2026-10-02-pi-test-own-clone.md).
#
# The build goes into .next.new (NEXT_DIST_DIR) and is renamed over .next only once it
# has compiled and carries the right Server Actions key, so a failed build never touches what is
# served and no request sees a half-written file mid-build -- the window that poisoned
# Cloudflare's year-long cache on 2026-10-17. The last step (an EXIT trap, so it runs even if an
# earlier step failed) fetches the served stylesheet and compares it with the build
# (scripts/pi/check-assets.mjs). The restart itself takes a second or two, during
# which the Worker's fallback answers (worker/index.mjs). Run from the repo root as
# the deploy user (not the service user, which only reads the result). See docs/decisions/2026-10-18-pi-deploy-safety.md.
set -euo pipefail
# Absolute path and original arguments, kept for the re-exec below (this script cd's, and
# the argument loop shifts them away).
SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
ORIG_ARGS=("$@")
# Never run as root: this script already calls sudo for the steps that need it, and
# running all of it under sudo leaves node_modules, .next and the env file root-owned
# (docs/decisions/2026-10-06-setup-test-sudo-guard.md).
if [[ "$(id -u)" -eq 0 ]]; then
  OWNER="${SUDO_USER:-<your user>}"
  {
    echo "deploy-pi: REFUSING to run as root."
    echo "  Run it as your own user. It calls sudo itself, for the service restart only, and"
    echo "  will ask for your password there:"
    echo "    ./scripts/pi/deploy-pi.sh [--env test]"
    echo "  Run as root, everything it builds (node_modules, .next, the env file) would belong to"
    echo "  root and every later deploy would fail with EACCES."
    echo "  Already ran it under sudo? Hand the folder back, then run it again as above:"
    echo "    sudo chown -R $OWNER:$OWNER $(cd "$(dirname "$0")/../.." && pwd)"
  } >&2
  exit 2
fi
cd "$(dirname "$0")/../.."
source scripts/pi/build-lib.sh

ENV_NAME=production
SERVICE=lanna-care
REF=origin/main
FORCE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) ENV_NAME="${2:?--env needs a name}"; shift 2 ;;
    --ref) REF="${2:?--ref needs a commit}"; shift 2 ;;
    --force) FORCE="${2:?--force needs a reason}"; shift 2 ;;
    *) echo "deploy-pi: unknown argument $1"; exit 2 ;;
  esac
done
[[ "$ENV_NAME" == "test" ]] && SERVICE=lanna-care-test
[[ "$ENV_NAME" == "uat" ]] && SERVICE=lanna-care-uat

# Which clone is this? The folder name decides: ..._test is the test clone, ..._uat is the
# UAT clone and nothing else is either. A wrong pairing builds one environment's values into
# another's .next, invisibly, so stop before anything is fetched, built or restarted.
# (Until UAT had a clone of its own, --env uat from the production clone was accepted and
# would have put UAT's database in front of the shelter's staff at the next restart.)
CLONE="$(pwd)"
case "$(basename "$CLONE")" in
  *_test) CLONE_KIND=test ;;
  *_uat) CLONE_KIND=uat ;;
  *) CLONE_KIND=production ;;
esac
if [[ "$ENV_NAME" != "$CLONE_KIND" ]]; then
  case "$ENV_NAME" in production) WANT_FOLDER=Animal_Shelter_App ;; *) WANT_FOLDER="Animal_Shelter_App_$ENV_NAME" ;; esac
  echo "deploy-pi: REFUSING --env $ENV_NAME from $CLONE" >&2
  echo "  That is the $CLONE_KIND clone: a $ENV_NAME build would bake the wrong database into its .next," >&2
  echo "  which is what that clone's service serves. Run it from the $ENV_NAME clone instead:" >&2
  echo "    cd ~/$WANT_FOLDER && ./scripts/pi/deploy-pi.sh --env $ENV_NAME" >&2
  exit 2
fi
# Isolation: the test clone must never be able to read a production or uat secret, and the
# uat clone must never be able to read production's.
if [[ "$CLONE_KIND" == "test" ]]; then
  for f in .env.deploy.production .env.deploy.uat; do
    if [[ -e "$f" ]]; then
      echo "deploy-pi: REFUSING: $CLONE/$f exists. The test clone must not hold production or uat secrets; delete it." >&2
      exit 2
    fi
  done
fi
if [[ "$CLONE_KIND" == "uat" && -e .env.deploy.production ]]; then
  echo "deploy-pi: REFUSING: $CLONE/.env.deploy.production exists. The uat clone must not hold production secrets; delete it." >&2
  exit 2
fi
# Test and UAT builds are the ones that come and go; keep them from starving production.
NICE=()
[[ "$ENV_NAME" == "test" || "$ENV_NAME" == "uat" ]] && NICE=(nice -n 10)

if [[ -z "${DEPLOY_PI_REEXECED:-}" ]]; then   # the re-exec below runs this script again; fetch once
  echo "deploy-pi: fetching main"
  # The test clone may be put on any branch (--ref origin/claude/<feature>), so it
  # fetches them all; the production clone only ever needs main.
  if [[ "$ENV_NAME" == "test" ]]; then git fetch origin --quiet; else git fetch origin main --quiet; fi
  git checkout main --quiet
  git reset --hard "$REF" --quiet
fi

# This file is the one bash is executing, and the checkout above may have just replaced it.
# Bash reads a script incrementally, so without this the OLD text would carry on and a change
# to this script would take effect one deploy late (docs/decisions/2026-10-18-deploy-pi-reexec.md).
# So: check the new copy parses (before anything is built or swapped), then hand over to it.
# exec keeps the pid, the open log redirect and the setsid/nohup wrapper. The env guard makes
# the second run skip all of this, so it cannot loop. Only the lines ABOVE this point still
# run from the old copy; keep them few and boring.
if [[ -z "${DEPLOY_PI_REEXECED:-}" ]]; then
  if ! bash -n "$SELF"; then
    echo "deploy-pi: REFUSING: the script just checked out ($SELF) does not parse, so it cannot be run." >&2
    echo "  Nothing has been built or restarted; $SERVICE keeps serving what it has." >&2
    exit 2
  fi
  export DEPLOY_PI_REEXECED=1
  echo "deploy-pi: restarting under the script from $(git rev-parse --short HEAD)"
  exec bash "$SELF" ${ORIG_ARGS[@]+"${ORIG_ARGS[@]}"}
fi
echo "deploy-pi: at $(git rev-parse --short HEAD) — $(git log -1 --format=%s)"

# A ref CI never saw: production and uat ship only commits that are on main (every
# commit there came through a PR with CI green). A rollback to an older release is
# fine; a branch tip is not. --force records the reason and goes ahead.
if [[ "$ENV_NAME" != "test" ]] && ! git merge-base --is-ancestor HEAD origin/main 2>/dev/null; then
  if [[ -n "$FORCE" ]]; then
    echo "deploy-pi: WARNING: $(git rev-parse --short HEAD) is not on origin/main, so CI has not passed it. Forced: $FORCE" >&2
  else
    echo "deploy-pi: REFUSING: $(git rev-parse --short HEAD) is not on origin/main, so no CI run has passed it." >&2
    echo "  Production and uat serve only commits that reached main through a PR. Deploy a commit on main," >&2
    echo "  or pass --force \"why\" to go past this on the record." >&2
    exit 2
  fi
fi

# Refuses (exit 2, set -e stops here) before anything is built or restarted,
# so the running service keeps serving the build it has.
GUARD_ARGS=(--env "$ENV_NAME")
[[ -n "$FORCE" ]] && GUARD_ARGS+=(--force "$FORCE")
node scripts/pi/guard-release.mjs "${GUARD_ARGS[@]}"

# Migrations are applied from the developer's machine (CLAUDE.md), never
# here. This box has no Supabase token (and must not), so it CANNOT check that
# the database holds them: guard-release.mjs above checks the release record only.
# The schema is asserted BEFORE this script is started, on the deploy machine, by
# `node scripts/assert-schema.mjs --env <env>` (docs/release-procedure.md, section 5;
# docs/decisions/2026-11-08-guard-release-asserts.md). For test, --status just says
# where it stands.
node scripts/apply-migrations.mjs --env "$ENV_NAME" --status 2>/dev/null | tail -1 || true

# Memory precondition. `next build` peaks above 6 GB on this 4 GB Pi. It was killed at 4 GB RAM +
# 2 GB zram + 4 GB file swap; the live Pi carries 14 GB of FILE-backed swap and builds fine. So
# judge FILE-backed swap only (/proc/swaps, type "file"): SwapTotal also counts zram, which is
# compressed RAM and competes with the build, and once passed a Pi that could not build. Refuse
# now, before anything is touched. SWAPS is overridable for testing. docs/pi-hosting.md, "Swap".
MIN_SWAP_KB=$((13 * 1024 * 1024))   # 13 GiB of file swap; the 14 GiB (4+10) setup.sh makes passes
SWAP_KB="$(awk 'NR>1 && $2=="file" {s+=$3} END {print s+0}' "${SWAPS:-/proc/swaps}")"
if [[ "${SWAP_KB:-0}" -lt "$MIN_SWAP_KB" ]]; then
  echo "deploy-pi: this Pi has $(( ${SWAP_KB:-0} / 1024 )) MB of file-backed swap (zram does not count); the build needs about 13312 MB." >&2
  echo "  With 4 GB of file swap the build was killed; a Pi with 4 GB + 10 GB of file swap builds fine." >&2
  echo "  Add it (scripts/pi/setup.sh does, or docs/pi-hosting.md, \"Swap\"), then run this again." >&2
  if [[ -n "$FORCE" ]]; then
    echo "deploy-pi: WARNING: forced past the swap check: $FORCE" >&2
  else
    exit 2
  fi
fi

# ONE build at a time on this machine. The three clones share one 4 GiB box and a build peaks above
# 6 GB, so a second concurrent build gets the OOM killer (0.44.2: a bare "Killed"). This is a kernel
# flock on a fixed per-MACHINE path (not inside a clone): the kernel drops it when the holder dies,
# including an OOM kill, so there is never a stale lock to clear. It REFUSES rather than waits
# (docs/decisions/2026-11-11-pi-build-lock.md). Held through install, build and the manual PDFs,
# released before the swap; the fetch, the guards and the restart are not serialised.
BUILD_LOCK="${PI_BUILD_LOCK:-/tmp/lanna-pi-build.lock}"
if ! command -v flock >/dev/null 2>&1; then
  echo "deploy-pi: REFUSING: 'flock' is not installed, so the one-build-at-a-time lock cannot be taken." >&2
  echo "  Nothing was changed. It ships with Raspberry Pi OS (util-linux); install it: sudo apt install util-linux" >&2
  exit 2
fi
exec 9>>"$BUILD_LOCK"
FLOCK_RC=0; flock -n 9 || FLOCK_RC=$?
if [[ "$FLOCK_RC" -ne 0 && "$FLOCK_RC" -ne 1 ]]; then
  echo "deploy-pi: REFUSING: could not take the build lock $BUILD_LOCK (flock exit $FLOCK_RC). Nothing was changed." >&2
  exit 2
fi
if [[ "$FLOCK_RC" -eq 1 ]]; then
  echo "deploy-pi: NOT STARTING: another build is running on this Pi." >&2
  echo "  Now building: $(tr '\n' ' ' < "$BUILD_LOCK")" >&2
  echo "  The Pi has 4 GB of memory and one build needs about 6 GB, so two at once crash." >&2
  echo "  Nothing was changed; $SERVICE keeps serving. Wait for that build to print its last line," >&2
  echo "  then run this again: ./scripts/pi/deploy-pi.sh ${ORIG_ARGS[*]:-}" >&2
  exit 3
fi
echo "$ENV_NAME from $CLONE (pid $$) since $(date '+%H:%M:%S %d %b')" > "$BUILD_LOCK"
node scripts/pi/write-env.mjs --env "$ENV_NAME"
"${NICE[@]}" npm ci --no-audit --no-fund 9>&-   # devDependencies too: next build needs TypeScript and Tailwind
# Build into .next.new and rename it into place, so the folder the service serves is never
# rewritten under live requests (next.config.ts reads NEXT_DIST_DIR, and type-checks .next.new's own
# route types through tsconfig.next-new.json, never the live .next/types: a release that deleted a
# page used to fail on them, docs/decisions/2026-10-31-pi-build-checks-its-own-types.md). The old build keeps serving,
# untouched, until the swap; a failed build just deletes .next.new. The cache is seeded from the
# old build so the build is not slower; bound it first: a 4.4 GB one starved a 4 GB Pi
# (docs/decisions/2026-10-19-pi-build-cache-bound.md). Ceiling 1024 MB.
prune_build_cache .next/cache 1024
rm -rf .next.new .next.prev
[[ -d .next/cache ]] && mkdir .next.new && cp -a .next/cache .next.new/cache
abandon_build() {
  echo "deploy-pi: BUILD FAILED — discarding .next.new; .next was never touched and $SERVICE keeps serving the old version." >&2
  echo "  (Check the served version with /api/version: a git-updated clone is not a deployed clone.)" >&2
  rm -rf .next.new
}
# A heap cap for the build: Node's own default is too small here. Why: build_node_options, in build-lib.sh.
NODE_OPTIONS="$(build_node_options)" NEXT_DIST_DIR=.next.new "${NICE[@]}" npm run build 9>&- && BUILD_RC=0 || BUILD_RC=$?
if [[ "$BUILD_RC" -ne 0 ]]; then abandon_build; report_build_failure "$BUILD_RC"; exit 1; fi
# The build must carry this environment's Server Actions key, the one the Worker
# builds with, or forms rendered by one are rejected by the other. Stops before
# the restart, so the running service keeps serving what it has. Compare the
# fingerprint with the one `npm run deploy:*` prints on the dev machine.
NEXT_DIST_DIR=.next.new node scripts/actions-key.mjs --env "$ENV_NAME" --built || { abandon_build; exit 1; }

# The full manual PDFs (one per language) are drawn once here, so /manual/pdf serves a file instead of
# laying the manual out on every press (30-100 s; the Worker died on it with error 1102). They go in
# .manual-pdf/, outside public/, and are written file-by-file via rename. Stops before the swap on
# failure, so the old version and its old manual keep serving
# (docs/decisions/2026-11-05-manual-pdf-prebuilt.md).
"${NICE[@]}" node scripts/build-manual-pdf.mjs 9>&- || { echo "deploy-pi: building the manual PDFs failed; nothing swapped." >&2; abandon_build; exit 1; }

exec 9>&-   # the memory-hungry part is over: the next clone's build may start while this one swaps

HOST=lannacareforanimals.org   # the live site since the 2026-11-06 cutover
[[ "$ENV_NAME" == "uat" ]] && HOST=uat.lannacare.org
[[ "$ENV_NAME" == "test" ]] && HOST=test.lannacare.org

[[ -d .next.new ]] || { echo "deploy-pi: the build reported success but .next.new is missing; nothing swapped, $SERVICE keeps serving the old version." >&2; exit 1; }

# From here a build is live, so the stylesheet check must run however this script ends: it is the
# one check that finds a poisoned edge cache (a year of unstyled pages for whoever hits it), and
# an earlier failing step used to exit before it (0.37.1). Its own failure sets the exit status.
ASSETS_DONE=""
run_asset_check() {
  local rc=$?
  trap - EXIT
  if [[ -z "$ASSETS_DONE" ]]; then
    ASSETS_DONE=1
    echo "deploy-pi: asset check (runs even when an earlier step failed; exit status so far $rc)"
    node scripts/pi/check-assets.mjs --url "https://$HOST/" --dir .next || { [[ "$rc" -eq 0 ]] && rc=1; }
  fi
  exit "$rc"
}
trap run_asset_check EXIT

# The swap: two renames, so .next is absent for microseconds instead of for a whole build.
mv .next .next.prev 2>/dev/null || true
mv .next.new .next
sudo systemctl restart "$SERVICE"
sleep 3
LOCAL_PORT=3000; [[ "$ENV_NAME" == "test" ]] && LOCAL_PORT=3001; [[ "$ENV_NAME" == "uat" ]] && LOCAL_PORT=3002
# Production refuses a request without the Worker's x-origin-key (403 Forbidden), so the probe presents it.
check_served_version "http://localhost:$LOCAL_PORT/api/version" "$(node -p "require(\"./package.json\").version")" "$(origin_key_from .env.production.local)" || {
  echo "deploy-pi: the previous build is kept in .next.prev; roll back with: rm -rf .next && mv .next.prev .next && sudo systemctl restart $SERVICE" >&2
  exit 1
}
sudo systemctl is-active --quiet "$SERVICE" && echo "deploy-pi: $SERVICE running" || {
  echo "deploy-pi: $SERVICE failed to start — journalctl -u $SERVICE -n 50"; exit 1;
}
rm -rf .next.prev

# The public site through Cloudflare should now come from here.
echo -n "deploy-pi: https://$HOST/ served by: "
curl -s -D - -o /dev/null "https://$HOST/?deploy=$(date +%s)" | grep -i x-lanna-served-by | tr -d '\r' || echo "(no header — Worker not deployed?)"

# The asset check runs from the EXIT trap above, so it also runs when a step before this one fails.
