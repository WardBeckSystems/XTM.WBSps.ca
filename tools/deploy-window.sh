#!/bin/bash
# Runs tools/deploy-xtm.sh in a terminal window of its own, outside the editor (user, 2026-12-19: "launches the deploy
# in a new terminal outside of visual studio all the time"). The window shows every step, stays open at the end, and
# lives on if the editor or the session that started it closes. Same arguments as deploy-xtm.sh.
# Usage: tools/deploy-window.sh "<short what>" [--golden-ok "<why>"] [--ignore-ci "<why>"]
# The result line (DEPLOYED <version> / DEPLOY FAILED …) also goes to ~/.cache/xtm-deploy/deploy-last.result, for a
# session that waits on it; the whole output to ~/.cache/xtm-deploy/deploy-window.out.
set -u
X=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
S=${XDG_CACHE_HOME:-$HOME/.cache}/xtm-deploy
mkdir -p "$S"
rm -f "$S/deploy-last.result"
args=$(printf '%q ' "$@")
inner="cd $(printf '%q' "$X") && { tools/deploy-xtm.sh $args 2>&1 | tee $S/deploy-window.out; };
r=\$(grep -E '^DEPLOYED|DEPLOY FAILED|DEPLOY DID NOT' $S/deploy-window.out | tail -1);
echo \"\${r:-FAILED (no result line)}\" > $S/deploy-last.result;
echo; echo \"──── \${r:-no result line} ────\"; read -rp 'Press Enter to close this window. ' _"
if command -v gnome-terminal >/dev/null; then
  setsid gnome-terminal --title="XTM DEPLOY" -- bash -lc "$inner" >/dev/null 2>&1 < /dev/null &
elif command -v x-terminal-emulator >/dev/null; then
  setsid x-terminal-emulator -T "XTM DEPLOY" -e bash -lc "$inner" >/dev/null 2>&1 < /dev/null &
else
  echo "no terminal found (gnome-terminal / x-terminal-emulator)"; exit 1
fi
echo "XTM DEPLOY opened in its own window; result: $S/deploy-last.result"
