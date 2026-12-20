#!/bin/bash
# Runs tools/deploy-xtm.sh in a terminal window of its own, outside the editor (user, 2026-12-19: "launches the deploy
# in a new terminal outside of visual studio all the time"). The window shows every step, stays open at the end, and
# lives on if the editor or the session that started it closes. Same arguments as deploy-xtm.sh.
# Usage: tools/deploy-window.sh "<short what>" [--golden-ok "<why>"] [--ignore-ci "<why>"] [--minor "<why>"]
# The window is the task screen, tools/deploy-tui.py. The result line (DEPLOYED <version> / DEPLOY FAILED …) goes to
# ~/.cache/xtm-deploy/deploy-last.result, for a session that waits on it; the whole output to deploy-window.out.
set -u
X=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
S=${XDG_CACHE_HOME:-$HOME/.cache}/xtm-deploy
mkdir -p "$S"
rm -f "$S/deploy-last.result"
args=$(printf '%q ' "$@")
# the task screen (tools/deploy-tui.py): the tasks live, S restarts the sound card, the links; it writes the result
inner="cd $(printf '%q' "$X") && python3 tools/deploy-tui.py $args; read -rp 'Press Enter to close this window. ' _"
if command -v gnome-terminal >/dev/null; then
  setsid gnome-terminal --title="XTM DEPLOY" --geometry=120x46 -- bash -lc "$inner" >/dev/null 2>&1 < /dev/null &
elif command -v x-terminal-emulator >/dev/null; then
  setsid x-terminal-emulator -T "XTM DEPLOY" -e bash -lc "$inner" >/dev/null 2>&1 < /dev/null &
else
  echo "no terminal found (gnome-terminal / x-terminal-emulator)"; exit 1
fi
echo "XTM DEPLOY opened in its own window; result: $S/deploy-last.result"
