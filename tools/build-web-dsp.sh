#!/bin/sh
# Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio
# The FILTERS / COMPRESSOR racks' DSP: the Ward-Beck module DSPs (Rust) as WebAssembly, from
# Ward-Beck-Plugin-Core's web-dsp crate (beside this repo in WBSps.ca), into public/wbs-web-dsp.wasm.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
core="$here/../Ward-Beck-Plugin-Core"
(cd "$core" && cargo build -p wbs-web-dsp --release --target wasm32-unknown-unknown)
cp "$core/target/wasm32-unknown-unknown/release/wbs_web_dsp.wasm" "$here/public/wbs-web-dsp.wasm"
echo "public/wbs-web-dsp.wasm: $(wc -c < "$here/public/wbs-web-dsp.wasm") bytes"
