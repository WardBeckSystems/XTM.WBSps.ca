#!/bin/bash
# Deploys the XTM (Ward-Beck XTM console: xtm.wbsps.ca + ward-beck.ca) under a lock, commits the build and the WBSps.ca pointer, pushes all.
# Usage: tools/deploy-xtm.sh "<short what>" [--golden-ok "<why>"] [--ignore-ci "<why>"] [--minor "<why>"] [--threads <checks at once>] [--prune] [--no-prune] [--prune-dry-run]
# --no-local-ci: none of the checks here: the upload then needs CI (ci.yml) on HEAD to be success, or --ignore-ci "<why>".
# --minor "<why>": a minor revision: faces and looks of the changed views only (deploylib/changed_views.py), no boards,
# set-labels or performance check (minutes, not a quarter hour).
# A small change is a minor revision by itself (deploylib/minor.py: up to 12 files / 400 lines since the last full
# deploy, nothing of the build changed, a full one at least daily) when CI on HEAD is success already or --ignore-ci is
# given; --full runs every check anyway.   (commit your own source changes and submodule pointers in XTM first)
# After the check of the live sites, deploy.py lists (in the log) the server's assets that no build of the last 30 days
# used (deploylib/prune.py); --prune removes them, --prune-dry-run only lists them, --no-prune lists and removes nothing.
# deploy.py tests every module's face on the build first and stops when one differs from its golden snapshot (#149);
# --golden-ok "<why>" passes a change made on purpose, and the reason goes in the build's commit message.
# deploy.py also stops when CI (continuous integration, ci.yml) on HEAD is red (#181); --ignore-ci "<why>" uploads anyway, reason in the commit.
# A git pull or push that fails before the deploy stops it: nothing is built or uploaded. After the upload, a failed check
# of the live sites (deploy.py exit status 3) or a failed commit, pull or push ends in DEPLOY FAILED, exit status 1.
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
    --golden-ok|--ignore-ci|--minor|--threads)
      [ -n "${2:-}" ] || { echo "$1 wants the reason: tools/deploy-xtm.sh \"<short what>\" $1 \"<why>\""; exit 2; }
      gate+=("$1" "$2"); shift 2 ;;
    --full|--no-local-ci|--prune|--no-prune|--prune-dry-run) gate+=("$1"); shift ;;
    *) echo "not an option: $1"; exit 2 ;;
  esac
done
# pull with rebase in the current folder; conflicts left by --autostash do not fail git pull, so they are looked for here
pull_rebase() {
  git pull -q --rebase --autostash || { echo "git pull failed in $PWD"; return 1; }
  [ -z "$(git diff --name-only --diff-filter=U)" ] || { echo "conflicts in $PWD after git pull (uncommitted changes are also kept in git stash)"; return 1; }
}
# records the uploaded build: commit and push in XTM, then the pointer in the workspace, only once XTM is pushed
record_build() {
  # a commit of paths takes only files git knows: the build's new hashed assets are added first
  git add -A -- dist/assets || { echo "git add of dist/assets failed in $PWD"; return 1; }
  # the revisions that this build carries (deploylib/revisions.py)
  local revisions=()
  [ ! -f public/module-revisions.json ] || { revisions=(public/module-revisions.json); git add -- "${revisions[@]}"; } || return 1
  git commit -q -m "Build $version (deployed)

${why:+$why

}" -- dist/assets dist/index.html dist/version.json index.html package.json package-lock.json "${revisions[@]}" || { echo "the build commit failed in $PWD"; return 1; }
  pull_rebase || return 1
  git push -q origin HEAD || { echo "git push failed in $PWD"; return 1; }
  git push -q local HEAD 2>/dev/null || true
  cd "$workspace_folder" || return 1
  # the submodule by the name of its folder: the workspace renamed it (it was XTM.WBSps.ca)
  local pointer
  pointer=$(basename "$xtm_folder")
  # nothing to commit when the pointer is recorded already
  git diff --quiet --ignore-submodules=dirty HEAD -- "$pointer" || git commit -q -m "Submodule pointer: XTM $version deployed ($what)" -- "$pointer" || { echo "the pointer commit failed in $PWD"; return 1; }
  pull_rebase || return 1
  git push -q || { echo "git push failed in $PWD"; return 1; }
}
# the new and changed test results go into each module repository (failures as failures). One job, after the checks;
# it never fails the deploy
store_results() {
  cd "$xtm_folder" || return 0
  timeout 900 node tools/publish-results.mjs 2>&1 | tee -a "$log_file" || echo "test results not stored (see $log_file)"
}
exec 9>"$deploy_cache/deploy.lock"
flock 9
cd "$xtm_folder" || exit 1
pull_rebase && git push -q origin HEAD || { echo "DEPLOY FAILED: git pull or push in $xtm_folder; nothing built or uploaded"; exit 1; }
git push -q local HEAD 2>/dev/null || true
log_file=$deploy_cache/deploy-$(date +%H%M%S)-$$.log
message_file=${log_file%.log}.msg
# 45 minutes: the module tests of 91 repositories come before the upload
timeout 2700 python3 deploy.py "${gate[@]}" --message-file "$message_file" > "$log_file" 2>&1
deploy_status=$?
# 3: uploaded, but the check of the live sites failed (CHECK_AFTER_UPLOAD_FAILED in deploy.py)
if [ $deploy_status -ne 0 ] && [ $deploy_status -ne 3 ]; then
  echo "DEPLOY FAILED (log $log_file):"; grep -iE "error|✘|❌|failed" "$log_file" | cut -c1-400 | tail -15
  store_results; exit 1
fi
if [ $deploy_status -eq 0 ]; then
  grep -q "Deployment Complete" "$log_file" || { echo "DEPLOY DID NOT COMPLETE (log $log_file)"; grep -iE "error|✘|failed" "$log_file" | head -15; exit 1; }
fi
cp "$log_file" "$deploy_cache/deploy-last.log"
version=$(python3 -c "import json;print(json.load(open('dist/version.json'))['version'])")
why=$(cat "$message_file")
recorded=yes
record_build || recorded=no
store_results
# Local copy: the site the Tap serves at / (WBS_SITE), swapped in like linux/install.sh does (site.new → site, old kept as site.prev)
local_site_folder=$HOME/.local/share/ward-beck-audio-tap
if [ -d "$local_site_folder/site" ]; then
  rm -rf "$local_site_folder/site.new"
  rsync -a --delete "$xtm_folder/dist/" "$local_site_folder/site.new/"
  printf '{"xtm_version":"%s","xtm_commit":"%s","built":"%s"}\n' "$version" "$(git -C "$xtm_folder" rev-parse HEAD)" "$(date -u +%FT%TZ)" > "$local_site_folder/site.new/site-version.json"
  rm -rf "$local_site_folder/site.prev"; mv "$local_site_folder/site" "$local_site_folder/site.prev"; mv "$local_site_folder/site.new" "$local_site_folder/site"
  rm -rf "$local_site_folder/site.prev"   # no earlier build is kept (user, 2026-12-25)
  echo "LOCAL SITE $version ($local_site_folder/site)"
fi
# the lines below start with DEPLOY FAILED: the deploy window (tools/deploy-tui.py) takes its result line from them
failed=no
if [ $deploy_status -eq 3 ]; then
  grep -E "✗|⚠|❌" "$log_file" | cut -c1-400 | tail -15
  echo "DEPLOY FAILED the check after the upload: $version is on the server (log $log_file)"; failed=yes
fi
if [ $recorded = no ]; then
  echo "DEPLOY FAILED to record the build: $version is on the server, but its commit, pull or push did not finish"; failed=yes
fi
[ $failed = no ] || exit 1
echo "DEPLOYED $version"
