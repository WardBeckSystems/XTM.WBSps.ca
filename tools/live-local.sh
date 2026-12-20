#!/bin/bash
# Puts the working tree's XTM live on this machine at once: builds it (not into dist/: that is the deploy's) and swaps it
# into the site the Tap serves at http://localhost:8467/ (WBS_SITE), as deploy-xtm.sh and linux/install.sh do (site.new →
# site, the old one kept as site.prev). Nothing is uploaded, committed or version-bumped.
# User, 2026-12-17: "each build change should be doing live work locally". Run it after every change you build.
# Usage: tools/live-local.sh
set -euo pipefail
xtm_folder=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
live_cache=${XDG_CACHE_HOME:-$HOME/.cache}/xtm-live
local_site_folder=$HOME/.local/share/ward-beck-audio-tap
export PATH=~/.nvm/versions/node/v24.11.1/bin:$PATH
mkdir -p "$live_cache"
# one at a time, and never while a deploy swaps the same site (deploy-xtm.sh holds this lock)
exec 9>"${XDG_CACHE_HOME:-$HOME/.cache}/xtm-deploy/deploy.lock" 2>/dev/null || exec 9>"$live_cache/live.lock"
flock 9
cd "$xtm_folder"
npx vite build --outDir "$live_cache/build" --emptyOutDir --logLevel warn
[ -d "$local_site_folder/site" ] || { echo "no local site at $local_site_folder/site (Tap not installed)"; exit 1; }
version=$(node -p "require('./package.json').version")
commit_state=$(git rev-parse HEAD)$(git diff --quiet HEAD -- . ':!dist' 2>/dev/null || echo '+changes')
rm -rf "$local_site_folder/site.new"
rsync -a --delete "$live_cache/build/" "$local_site_folder/site.new/"
printf '{"xtm_version":"%s","xtm_commit":"%s","built":"%s","local":true}\n' "$version" "$commit_state" "$(date -u +%FT%TZ)" > "$local_site_folder/site.new/site-version.json"
rm -rf "$local_site_folder/site.prev"; mv "$local_site_folder/site" "$local_site_folder/site.prev"; mv "$local_site_folder/site.new" "$local_site_folder/site"
echo "LIVE LOCALLY: $version ($commit_state) at http://localhost:8467/"
