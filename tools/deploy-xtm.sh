#!/bin/bash
# Deploys the XTM (Ward-Beck XTM console: xtm.wbsps.ca + ward-beck.ca) under a lock, commits the build and the WBSps.ca pointer, pushes all.
# Usage: tools/deploy-xtm.sh "<short what>" [--golden-ok "<why>"] [--ignore-ci "<why>"] [--minor "<why>"]
# --no-local-ci: with --minor, no checks at all: build and upload.
# --minor "<why>": a minor revision: no module faces, looks, boards, set-labels or performance check (minutes, not a quarter hour).
# A small change is a minor revision by itself (deploylib/minor.py: up to 12 files / 400 lines since the last full
# deploy, nothing of the build changed, a full one at least daily); --full runs every check anyway.   (commit your own source changes and submodule pointers in XTM first)
# deploy.py tests every module's face on the build first and stops when one differs from its golden snapshot (#149);
# --golden-ok "<why>" passes a change made on purpose, and the reason goes in the build's commit message.
# deploy.py also stops unless CI (continuous integration, ci.yml) on HEAD is success (#181); --ignore-ci "<why>" uploads anyway, reason in the commit.
set -uo pipefail
# Lock and per-run logs live in a durable cache folder (they used to sit in a session scratchpad, #147)
deploy_cache=${XTM_DEPLOY_LOGS:-${XDG_CACHE_HOME:-$HOME/.cache}/xtm-deploy}
mkdir -p "$deploy_cache"
xtm_folder=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
workspace_folder=$(dirname "$xtm_folder")
export PATH=~/.nvm/versions/node/v24.11.1/bin:$PATH
what=${1:-update}
gate=()
shift $(( $# > 0 ? 1 : 0 ))
while [ $# -gt 0 ]; do
  case "$1" in
    --golden-ok|--ignore-ci|--minor)
      [ -n "${2:-}" ] || { echo "$1 wants the reason: tools/deploy-xtm.sh \"<short what>\" $1 \"<why>\""; exit 2; }
      gate+=("$1" "$2"); shift 2 ;;
    --full|--no-local-ci) gate+=("$1"); shift ;;
    *) echo "not an option: $1"; exit 2 ;;
  esac
done
attribution="Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
exec 9>$deploy_cache/deploy.lock
flock 9
cd $xtm_folder || exit 1
git pull -q --rebase --autostash && git push -q origin HEAD && (git push -q local HEAD 2>/dev/null || true)
log_file=$deploy_cache/deploy-$(date +%H%M%S)-$$.log
message_file=${log_file%.log}.msg
# 45 minutes: the module tests of 91 repositories come before the upload
timeout 2700 python3 deploy.py "${gate[@]}" --message-file "$message_file" > $log_file 2>&1 || { echo "DEPLOY FAILED (log $log_file):"; grep -iE "error|✘|❌|failed" $log_file | cut -c1-400 | tail -15; exit 1; }
grep -q "Deployment Complete" $log_file || { echo "DEPLOY DID NOT COMPLETE (log $log_file)"; grep -iE "error|✘|failed" $log_file | head -15; exit 1; }
cp $log_file $deploy_cache/deploy-last.log
version=$(python3 -c "import json;print(json.load(open('dist/version.json'))['version'])")
why=$(cat "$message_file")
git commit -q -m "Build $version (deployed)

${why:+$why

}$attribution" -- dist/assets dist/index.html dist/version.json index.html package.json package-lock.json
git pull -q --rebase --autostash; git push -q origin HEAD; git push -q local HEAD 2>/dev/null || true
cd "$workspace_folder"
git commit -q -m "Submodule pointer: XTM $version deployed ($what)

$attribution" -- XTM.WBSps.ca
git pull -q --rebase --autostash && git push -q
# Local copy: the site the Tap serves at / (WBS_SITE), swapped in like linux/install.sh does (site.new → site, old kept as site.prev)
local_site_folder=$HOME/.local/share/ward-beck-audio-tap
if [ -d "$local_site_folder/site" ]; then
  rm -rf "$local_site_folder/site.new"
  rsync -a --delete "$xtm_folder/dist/" "$local_site_folder/site.new/"
  printf '{"xtm_version":"%s","xtm_commit":"%s","built":"%s"}\n' "$version" "$(git -C $xtm_folder rev-parse HEAD)" "$(date -u +%FT%TZ)" > "$local_site_folder/site.new/site-version.json"
  rm -rf "$local_site_folder/site.prev"; mv "$local_site_folder/site" "$local_site_folder/site.prev"; mv "$local_site_folder/site.new" "$local_site_folder/site"
  echo "LOCAL SITE $version ($local_site_folder/site)"
fi
echo "DEPLOYED $version"
