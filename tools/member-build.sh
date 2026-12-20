#!/usr/bin/env bash
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
#
# member-build.sh: a member's own build (XTM (Ward-Beck XTM console) #184): the XTM page and the Audio Tap with only the modules of a recipe.
#
# The recipe (build.wbs.json, DOWNLOAD in PRESERVATIONALISTS ▸ BUILD; tools/member-recipe.mjs says the format) names
# the buckets, modules, looks and languages. This script:
#   1. builds the page with WBS_RECIPE (vite.config.ts, tools/member-build-plugin.mjs) into OUT/xtm, and the whole
#      page into OUT/.full-xtm, then prints both dist/assets totals and the saving;
#   2. builds the Tap with `cargo build --release --no-default-features --features vendors,core,<crates>` (the Tap's
#      host/Cargo.toml [features]) into its own target folder (never the Tap's target/, which the running Tap uses),
#      copies the binary to OUT/, and checks with `cargo tree` that no plugin crate outside the recipe is in it;
#   3. runs tools/module-test.mjs --only <the chosen module repositories> on the member page (no Tap API (Application Programming Interface): the running Tap is
#      the full one).
#
# Reads:   the recipe; the XTM's sources; the Tap's checkout ($WBS_TAP, default ../Ward-Beck-Audio-Tap)
# Writes:  OUT (default member-builds/<console name>-<version>/: xtm/, .full-xtm/, ward-beck-audio-tap,
#          build.wbs.json, sizes.txt); the Tap's cargo builds into member-builds/.tap-target/ (shared by member builds)
# Status:  active
# Rerun:   safe: OUT is replaced; the cargo target is kept (a second build is quick)
# Needs:   node 22+ (the XTM's node_modules), cargo, Chrome (the module tests' pages)
#
# Usage:
#     tools/member-build.sh --help
#     tools/member-build.sh build.wbs.json                   # page, Tap, tests
#     tools/member-build.sh build.wbs.json --no-tap          # the page only (and its tests)
#     tools/member-build.sh build.wbs.json --no-test         # no module tests
#     tools/member-build.sh build.wbs.json --out /tmp/mine   # another output folder
#     tools/member-build.sh build.wbs.json -- --no-rust      # options after -- go to tools/module-test.mjs
#
# Related: tools/member-recipe.mjs, tools/member-build-plugin.mjs, vite.config.ts, tools/module-test.mjs,
#          src/views/members/member-build.ts, the Tap's host/Cargo.toml and host/build.rs
set -euo pipefail

XTM="$(cd "$(dirname "$0")/.." && pwd)"
TAP="${WBS_TAP:-$XTM/../Ward-Beck-Audio-Tap}"
NODE="$(command -v node || ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | tail -1 || true)"
[ -x "$NODE" ] || { echo "member-build: no node (22+) found" >&2; exit 2; }
VITE="$XTM/node_modules/vite/bin/vite.js"

usage() { sed -n '3,33p' "$0" | sed 's/^# \{0,1\}//'; }
RECIPE="" OUT="" TAPBUILD=1 TEST=1 MT_ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --no-tap) TAPBUILD=0 ;;
    --no-test) TEST=0 ;;
    --out) OUT="$2"; shift ;;
    --) shift; MT_ARGS=("$@"); break ;;
    -*) echo "member-build: unknown option $1" >&2; exit 2 ;;
    *) RECIPE="$1" ;;
  esac
  shift
done
[ -n "$RECIPE" ] || { usage; exit 2; }
RECIPE="$(cd "$(dirname "$RECIPE")" && pwd)/$(basename "$RECIPE")"
recipe() { "$NODE" "$XTM/tools/member-recipe.mjs" "$RECIPE" "$@"; }
NAME="$(recipe --name)"
VERSION="$("$NODE" -p "require('$XTM/package.json').version")"
OUT="${OUT:-$XTM/member-builds/$NAME-$VERSION}"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
cp "$RECIPE" "$OUT/build.wbs.json"
SIZES="$OUT/sizes.txt"
: > "$SIZES"
say() { echo "$*" | tee -a "$SIZES"; }
bytes() { du -sb "$1" | cut -f1; }
kilobytes() { awk -v byteCount="$1" 'BEGIN { printf "%.1f kB", byteCount / 1000 }'; }

say "member build $NAME-$VERSION (recipe $RECIPE)"

# ── 1. the page ──
cd "$XTM"
echo "building the page (WBS_RECIPE) into $OUT/xtm …"
WBS_RECIPE="$RECIPE" "$NODE" "$VITE" build --outDir "$OUT/xtm" --emptyOutDir --logLevel warn
echo "building the whole page into $OUT/.full-xtm (the measure) …"
env -u WBS_RECIPE "$NODE" "$VITE" build --outDir "$OUT/.full-xtm" --emptyOutDir --logLevel warn
MEMBER_BYTES=$(bytes "$OUT/xtm/assets") FULL_BYTES=$(bytes "$OUT/.full-xtm/assets")
say "page  dist/assets: member $(kilobytes "$MEMBER_BYTES") ($(ls "$OUT/xtm/assets" | wc -l) files), full $(kilobytes "$FULL_BYTES") ($(ls "$OUT/.full-xtm/assets" | wc -l) files): $(awk -v member="$MEMBER_BYTES" -v full="$FULL_BYTES" 'BEGIN { printf "%.0f%% smaller", 100 * (full - member) / full }')"
say "page  whole folder: member $(kilobytes "$(bytes "$OUT/xtm")"), full $(kilobytes "$(bytes "$OUT/.full-xtm")")"
[ "$MEMBER_BYTES" -lt "$FULL_BYTES" ] || { say "FAIL: the member page is not smaller than the full one"; exit 1; }

# ── 2. the Tap ──
if [ "$TAPBUILD" = 1 ]; then
  [ -f "$TAP/host/Cargo.toml" ] || { echo "member-build: no Tap checkout at $TAP (set WBS_TAP, or --no-tap)" >&2; exit 2; }
  FEATURES="$(recipe --features)"
  TARGET="$XTM/member-builds/.tap-target"
  say "tap   features: $FEATURES"
  echo "building the Tap (cargo build --release, its own target $TARGET; the first build takes a while) …"
  (cd "$TAP" && cargo build --release -p ward-beck-audio-tap --no-default-features --features "$FEATURES" --target-dir "$TARGET")
  cp "$TARGET/release/ward-beck-audio-tap" "$OUT/ward-beck-audio-tap"
  # the plugin crates in the binary: the host's direct wbs-* dependencies (a plugin never depends on another, host/tests/modular.rs)
  IN="$(cd "$TAP" && cargo tree -p ward-beck-audio-tap --no-default-features --features "$FEATURES" -e normal --depth 1 --prefix none \
    | awk '{print $1}' | sort -u)"
  ALL="$("$NODE" -e "import('$XTM/tools/member-recipe.mjs').then((recipeModule) => console.log(recipeModule.tapFeatures('$TAP').plugins.join('\n')))")"
  WANT="$(echo "$FEATURES" | tr ',' '\n')"
  CORE="$("$NODE" -e "import('$XTM/tools/member-recipe.mjs').then((recipeModule) => console.log(recipeModule.tapFeatures('$TAP').core.join('\n')))")"
  HAVE=0 STRAY=()
  while read -r crate; do
    if echo "$IN" | grep -qx "$crate"; then
      HAVE=$((HAVE + 1))
      echo "$WANT"$'\n'"$CORE" | grep -qx "$crate" || STRAY+=("$crate")
    fi
  done <<< "$ALL"
  say "tap   plugin crates: $HAVE of $(echo "$ALL" | wc -l) (cargo tree); not chosen and in: ${STRAY[*]:-none}"
  FULLBIN="$TAP/target/release/ward-beck-audio-tap"
  say "tap   binary: member $(kilobytes "$(bytes "$OUT/ward-beck-audio-tap")")$( [ -f "$FULLBIN" ] && echo ", full $(kilobytes "$(bytes "$FULLBIN")") ($FULLBIN)")"
  say "tap   idle CPU: not measured here (the member Tap would need ports of its own beside the running Tap)"
  [ ${#STRAY[@]} -eq 0 ] || { say "FAIL: plugin crates outside the recipe are in the Tap"; exit 1; }
fi

# ── 3. the chosen modules' tests ──
if [ "$TEST" = 1 ]; then
  MODULE_REPOSITORIES="$(recipe --repos)"
  say "test  module repos: ${MODULE_REPOSITORIES:-none}"
  if [ -n "$MODULE_REPOSITORIES" ]; then
    "$NODE" "$XTM/tools/module-test.mjs" --only "$MODULE_REPOSITORIES" --build "$OUT/xtm" --no-api --scratch "$OUT/.module-test" "${MT_ARGS[@]}"
  fi
fi
say "done: $OUT"
