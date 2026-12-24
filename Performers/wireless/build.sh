#!/bin/sh
# Builds the wireless report parsers for the browser into ../web/wireless (committed).
set -e
cd "$(dirname "$0")"
wasm-pack build --release --target web --out-dir ../web/wireless --out-name wireless --no-pack
rm -f ../web/wireless/.gitignore
