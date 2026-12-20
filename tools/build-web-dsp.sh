#!/bin/sh
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
# The FILTERS / COMPRESSOR racks' DSP (Digital Signal Processing): the Ward-Beck module DSPs (Rust) as WebAssembly, from
# Ward-Beck-Plugin-Core's web-dsp crate (beside this repository in WBSps.ca), into public/wbs-web-dsp.wasm.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
core="$here/../Ward-Beck-Plugin-Core"
(cd "$core" && cargo build -p wbs-web-dsp --release --target wasm32-unknown-unknown)
cp "$core/target/wasm32-unknown-unknown/release/wbs_web_dsp.wasm" "$here/public/wbs-web-dsp.wasm"
echo "public/wbs-web-dsp.wasm: $(wc -c < "$here/public/wbs-web-dsp.wasm") bytes"
