#!/bin/bash
# Deploys the XTM (xtm.wbsps.ca + ward-beck.ca) under a lock, commits the build and the WBSps.ca pointer, pushes all.
# Usage: tools/deploy-xtm.sh "<short what>" [--golden-ok "<why>"]   (commit your own source changes and submodule pointers in XTM first)
# deploy.py tests every module's face on the build first and stops when one differs from its golden snapshot (#149);
# --golden-ok "<why>" passes a change made on purpose, and the reason goes in the build's commit message.
set -uo pipefail
# Lock and per-run logs live in a durable cache folder (they used to sit in a session scratchpad, #147)
S=${XTM_DEPLOY_LOGS:-${XDG_CACHE_HOME:-$HOME/.cache}/xtm-deploy}
mkdir -p "$S"
X=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
W=$(dirname "$X")
export PATH=~/.nvm/versions/node/v24.11.1/bin:$PATH
what=${1:-update}
gate=()
if [ "${2:-}" = --golden-ok ]; then
  [ -n "${3:-}" ] || { echo '--golden-ok wants the reason: tools/deploy-xtm.sh "<short what>" --golden-ok "<why>"'; exit 2; }
  gate=(--golden-ok "$3")
elif [ $# -gt 1 ]; then echo "not an option: $2"; exit 2
fi
T="Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
exec 9>$S/deploy.lock
flock 9
cd $X || exit 1
git pull -q --rebase --autostash && git push -q origin HEAD && (git push -q local HEAD 2>/dev/null || true)
LOG=$S/deploy-$(date +%H%M%S)-$$.log
MSG=${LOG%.log}.msg
# 45 min: the module tests of 91 repos come before the upload
timeout 2700 python3 deploy.py "${gate[@]}" --message-file "$MSG" > $LOG 2>&1 || { echo "DEPLOY FAILED (log $LOG):"; grep -iE "error|✘|❌|failed" $LOG | cut -c1-400 | tail -15; exit 1; }
grep -q "Deployment Complete" $LOG || { echo "DEPLOY DID NOT COMPLETE (log $LOG)"; grep -iE "error|✘|failed" $LOG | head -15; exit 1; }
cp $LOG $S/deploy-last.log
v=$(python3 -c "import json;print(json.load(open('dist/version.json'))['version'])")
why=$(cat "$MSG")
git commit -q -m "Build $v (deployed)

${why:+$why

}$T" -- dist/assets dist/index.html dist/version.json index.html package.json package-lock.json
git pull -q --rebase --autostash; git push -q origin HEAD; git push -q local HEAD 2>/dev/null || true
cd $W
git commit -q -m "Submodule pointer: XTM $v deployed ($what)

$T" -- XTM.WBSps.ca
git pull -q --rebase --autostash && git push -q
# Local copy: the site the Tap serves at / (WBS_SITE), swapped in like linux/install.sh does (site.new → site, old kept as site.prev)
L=$HOME/.local/share/ward-beck-audio-tap
if [ -d "$L/site" ]; then
  rm -rf "$L/site.new"
  rsync -a --delete "$X/dist/" "$L/site.new/"
  printf '{"xtm_version":"%s","xtm_commit":"%s","built":"%s"}\n' "$v" "$(git -C $X rev-parse HEAD)" "$(date -u +%FT%TZ)" > "$L/site.new/site-version.json"
  rm -rf "$L/site.prev"; mv "$L/site" "$L/site.prev"; mv "$L/site.new" "$L/site"
  echo "LOCAL SITE $v ($L/site)"
fi
echo "DEPLOYED $v"
