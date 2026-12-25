# Software Bill of Materials (SBOM) — XTM.WBSps.ca

This file lists the third-party packages and the module repositories of the XTM.

- **Version:** `26.12.24-11`
- **License:** `Apache-2.0`
- **Date:** 2026-12-24
- **Total components:** `360`

## How this list was made

- `generate_sbom.py` in the WBSps.ca workspace read the committed files. npm read `package-lock.json` only, so the list
  includes the optional packages for all systems. One build installs only some of them.
- The crate list comes from `Performers/wireless/Cargo.lock` (`cargo metadata`, offline).
- A submodule licence comes from the `LICENSE` file of the submodule.
- **`sbom.cdx.json` (CycloneDX 1.5) is old.** It is for version `26.12.20-2`, with 180 components. Generate it again
  before you give it to another party.
- The Audio Tap is a different program. Its crates and native libraries are not in this list.

## Direct npm dependencies

| Package | Use |
|---|---|
| `blockly` | Block logic editor |
| `js-yaml` | YAML (YAML Ain't Markup Language) files |
| `jspdf`, `svg2pdf.js` | PDF (Portable Document Format) export |
| `assemblyscript` | Development: builds the meter WebAssembly |
| `typescript`, `@types/js-yaml` | Development: types |
| `vite` | Development: build and development server |

## Ecosystem Breakdown

| Ecosystem | Components |
| --- | ---: |
| `npm` | 141 |
| `cargo` | 130 |
| `git-submodule` | 89 |

## License Summary

| License | Components |
| --- | ---: |
| `Apache-2.0` | 115 |
| `MIT` | 109 |
| `MIT OR Apache-2.0` | 63 |
| `MPL-2.0` | 16 |
| `UNSPECIFIED` | 9 |
| `MIT/Apache-2.0` | 8 |
| `ISC` | 4 |
| `Apache-2.0 OR MIT` | 4 |
| `MIT-0` | 2 |
| `BSD-2-Clause` | 2 |
| `BSD-3-Clause` | 2 |
| `Unlicense OR MIT` | 2 |
| `Unlicense/MIT` | 2 |
| `MIT / Apache-2.0` | 2 |
| `Apache-2.0/MIT` | 2 |
| `(MIT OR Apache-2.0) AND Unicode-3.0` | 2 |
| `BSD-2-Clause OR Apache-2.0 OR MIT` | 2 |
| `PSF-2.0` | 1 |
| `(MPL-2.0 OR Apache-2.0)` | 1 |
| `BlueOak-1.0.0` | 1 |
| `CC0-1.0` | 1 |
| `(MIT AND Zlib)` | 1 |
| `0BSD` | 1 |
| `0BSD OR MIT OR Apache-2.0` | 1 |
| `(Apache-2.0 OR MIT) AND BSD-3-Clause` | 1 |
| `MIT OR Zlib OR Apache-2.0` | 1 |
| `MIT OR Apache-2.0 OR LGPL-2.1-or-later` | 1 |
| `Apache-2.0 OR BSL-1.0` | 1 |
| `Zlib OR Apache-2.0 OR MIT` | 1 |
| `Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT` | 1 |
| `Zlib` | 1 |

## npm Packages (141)

| Component | Version | License |
| --- | --- | --- |
| `@asamuzakjp/css-color` | `5.1.11` | `MIT` |
| `@asamuzakjp/dom-selector` | `7.1.1` | `MIT` |
| `@asamuzakjp/generational-cache` | `1.0.1` | `MIT` |
| `@asamuzakjp/nwsapi` | `2.3.9` | `MIT` |
| `@babel/runtime` | `7.29.17` | `MIT` |
| `@bramus/specificity` | `2.4.5` | `MIT` |
| `@csstools/color-helpers` | `6.1.3` | `MIT-0` |
| `@csstools/css-calc` | `3.4.4` | `MIT` |
| `@csstools/css-color-parser` | `4.2.8` | `MIT` |
| `@csstools/css-parser-algorithms` | `4.0.3` | `MIT` |
| `@csstools/css-syntax-patches-for-csstree` | `1.1.17` | `MIT-0` |
| `@csstools/css-tokenizer` | `4.0.3` | `MIT` |
| `@emnapi/core` | `2.0.0-beta.2` | `MIT` |
| `@emnapi/runtime` | `2.0.0-beta.2` | `MIT` |
| `@emnapi/wasi-threads` | `2.2.0` | `MIT` |
| `@exodus/bytes` | `1.16.0` | `MIT` |
| `@napi-rs/wasm-runtime` | `1.2.6` | `MIT` |
| `@oxc-project/types` | `0.156.0` | `MIT` |
| `@rolldown/binding-android-arm-eabi` | `1.2.19` | `MIT` |
| `@rolldown/binding-android-arm64` | `1.2.19` | `MIT` |
| `@rolldown/binding-darwin-arm64` | `1.2.19` | `MIT` |
| `@rolldown/binding-darwin-x64` | `1.2.19` | `MIT` |
| `@rolldown/binding-freebsd-x64` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-arm-gnueabihf` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-arm64-gnu` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-arm64-musl` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-ppc64-gnu` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-s390x-gnu` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-x64-gnu` | `1.2.19` | `MIT` |
| `@rolldown/binding-linux-x64-musl` | `1.2.19` | `MIT` |
| `@rolldown/binding-openharmony-arm64` | `1.2.19` | `MIT` |
| `@rolldown/binding-wasm32-wasi` | `1.2.19` | `MIT` |
| `@rolldown/binding-win32-arm64-msvc` | `1.2.19` | `MIT` |
| `@rolldown/binding-win32-x64-msvc` | `1.2.19` | `MIT` |
| `@rolldown/pluginutils` | `1.1.1` | `MIT` |
| `@tybys/wasm-util` | `0.10.5` | `MIT` |
| `@types/js-yaml` | `4.0.9` | `MIT` |
| `@types/pako` | `2.0.4` | `MIT` |
| `@types/raf` | `3.4.3` | `MIT` |
| `@types/trusted-types` | `2.0.7` | `MIT` |
| `@typescript/typescript-aix-ppc64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-darwin-arm64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-darwin-x64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-freebsd-arm64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-freebsd-x64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-arm` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-arm64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-loong64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-mips64el` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-ppc64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-riscv64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-s390x` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-linux-x64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-netbsd-arm64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-netbsd-x64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-openbsd-arm64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-openbsd-x64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-sunos-x64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-win32-arm64` | `7.0.2` | `Apache-2.0` |
| `@typescript/typescript-win32-x64` | `7.0.2` | `Apache-2.0` |
| `argparse` | `3.0.4` | `PSF-2.0` |
| `assemblyscript` | `0.28.20` | `Apache-2.0` |
| `base64-arraybuffer` | `1.0.2` | `MIT` |
| `bidi-js` | `1.1.0` | `MIT` |
| `binaryen` | `131.0.0-nightly.20260721` | `Apache-2.0` |
| `blockly` | `13.5.1` | `Apache-2.0` |
| `canvg` | `3.0.11` | `MIT` |
| `core-js` | `3.51.0` | `MIT` |
| `css-line-break` | `2.1.0` | `MIT` |
| `css-tree` | `3.2.1` | `MIT` |
| `cssesc` | `3.0.0` | `MIT` |
| `data-urls` | `7.0.0` | `MIT` |
| `decimal.js` | `10.6.0` | `MIT` |
| `detect-libc` | `2.1.2` | `Apache-2.0` |
| `dompurify` | `3.5.1` | `(MPL-2.0 OR Apache-2.0)` |
| `entities` | `9.0.0` | `BSD-2-Clause` |
| `fast-png` | `6.4.0` | `MIT` |
| `fdir` | `6.5.0` | `MIT` |
| `fflate` | `0.8.4` | `MIT` |
| `font-family-papandreou` | `0.2.0-patch2` | `MIT` |
| `fsevents` | `2.3.3` | `MIT` |
| `html-encoding-sniffer` | `6.0.0` | `MIT` |
| `html2canvas` | `1.4.1` | `MIT` |
| `iobuffer` | `5.4.0` | `MIT` |
| `is-potential-custom-element-name` | `1.0.1` | `MIT` |
| `js-yaml` | `5.5.0` | `MIT` |
| `jsdom` | `29.1.1` | `MIT` |
| `jspdf` | `4.2.1` | `MIT` |
| `lightningcss` | `1.33.0` | `MPL-2.0` |
| `lightningcss-android-arm64` | `1.33.0` | `MPL-2.0` |
| `lightningcss-darwin-arm64` | `1.33.0` | `MPL-2.0` |
| `lightningcss-darwin-x64` | `1.33.0` | `MPL-2.0` |
| `lightningcss-freebsd-x64` | `1.33.0` | `MPL-2.0` |
| `lightningcss-linux-arm-gnueabihf` | `1.33.0` | `MPL-2.0` |
| `lightningcss-linux-arm64-gnu` | `1.33.0` | `MPL-2.0` |
| `lightningcss-linux-arm64-musl` | `1.33.0` | `MPL-2.0` |
| `lightningcss-linux-x64-gnu` | `1.33.0` | `MPL-2.0` |
| `lightningcss-linux-x64-musl` | `1.33.0` | `MPL-2.0` |
| `lightningcss-win32-arm64-msvc` | `1.33.0` | `MPL-2.0` |
| `lightningcss-win32-x64-msvc` | `1.33.0` | `MPL-2.0` |
| `long` | `5.3.2` | `Apache-2.0` |
| `lru-cache` | `11.6.0` | `BlueOak-1.0.0` |
| `mdn-data` | `2.27.1` | `CC0-1.0` |
| `nanoid` | `3.3.20` | `MIT` |
| `pako` | `2.2.0` | `(MIT AND Zlib)` |
| `parse5` | `8.1.1` | `MIT` |
| `performance-now` | `2.1.0` | `MIT` |
| `picocolors` | `1.1.1` | `ISC` |
| `picomatch` | `4.0.7` | `MIT` |
| `postcss` | `8.5.33` | `MIT` |
| `punycode` | `2.3.1` | `MIT` |
| `raf` | `3.4.1` | `MIT` |
| `regenerator-runtime` | `0.13.11` | `MIT` |
| `require-from-string` | `2.0.2` | `MIT` |
| `rgbcolor` | `1.0.1` | `UNSPECIFIED` |
| `rolldown` | `1.2.19` | `MIT` |
| `saxes` | `6.0.0` | `ISC` |
| `source-map-js` | `1.2.2` | `BSD-3-Clause` |
| `specificity` | `0.4.1` | `MIT` |
| `stackblur-canvas` | `2.7.0` | `MIT` |
| `svg-pathdata` | `6.0.3` | `MIT` |
| `svg2pdf.js` | `2.9.0` | `MIT` |
| `svgpath` | `2.7.1` | `MIT` |
| `symbol-tree` | `3.2.4` | `MIT` |
| `text-segmentation` | `1.0.3` | `MIT` |
| `tinyglobby` | `0.2.17` | `MIT` |
| `tldts` | `7.6.6` | `MIT` |
| `tldts-core` | `7.6.6` | `MIT` |
| `tough-cookie` | `6.1.0` | `BSD-3-Clause` |
| `tr46` | `6.0.0` | `MIT` |
| `tslib` | `2.9.1` | `0BSD` |
| `typescript` | `7.0.2` | `Apache-2.0` |
| `undici` | `7.30.5` | `MIT` |
| `utrie` | `1.0.2` | `MIT` |
| `vite` | `8.3.8` | `MIT` |
| `w3c-xmlserializer` | `5.0.0` | `MIT` |
| `webidl-conversions` | `8.0.1` | `BSD-2-Clause` |
| `whatwg-mimetype` | `5.0.0` | `MIT` |
| `whatwg-url` | `16.0.1` | `MIT` |
| `xml-name-validator` | `5.0.0` | `Apache-2.0` |
| `xmlchars` | `2.2.0` | `MIT` |

## Cargo Crates (130)

| Component | Version | License |
| --- | --- | --- |
| `adler2` | `2.0.1` | `0BSD OR MIT OR Apache-2.0` |
| `adobe-cmap-parser` | `0.4.1` | `MIT` |
| `ahash` | `0.8.17` | `MIT OR Apache-2.0` |
| `apkaudio-wireless-csv` | `2.0.0` | `UNSPECIFIED` |
| `apkaudio-wireless-ias` | `2.0.0` | `UNSPECIFIED` |
| `apkaudio-wireless-kernel` | `2.0.0` | `UNSPECIFIED` |
| `apkaudio-wireless-soundbase` | `2.0.0` | `UNSPECIFIED` |
| `apkaudio-wireless-soundbase-pdf` | `2.0.0` | `UNSPECIFIED` |
| `apkaudio-wireless-wwb` | `2.0.0` | `UNSPECIFIED` |
| `autocfg` | `1.5.2` | `Apache-2.0 OR MIT` |
| `bitflags` | `2.13.2` | `MIT OR Apache-2.0` |
| `block-buffer` | `0.10.4` | `MIT OR Apache-2.0` |
| `bumpalo` | `3.20.4` | `MIT OR Apache-2.0` |
| `byteorder` | `1.5.1` | `Unlicense OR MIT` |
| `cfg-if` | `1.0.5` | `MIT OR Apache-2.0` |
| `core_detect` | `1.0.0` | `MIT/Apache-2.0` |
| `crc32fast` | `1.5.6` | `MIT OR Apache-2.0` |
| `crossbeam-utils` | `0.8.23` | `MIT OR Apache-2.0` |
| `crypto-common` | `0.1.7` | `MIT OR Apache-2.0` |
| `cssparser` | `0.31.2` | `MPL-2.0` |
| `cssparser-macros` | `0.6.1` | `MPL-2.0` |
| `csv` | `1.4.0` | `Unlicense/MIT` |
| `csv-core` | `0.1.13` | `Unlicense/MIT` |
| `deranged` | `0.5.9` | `MIT OR Apache-2.0` |
| `derive_more` | `0.99.20` | `MIT` |
| `digest` | `0.10.7` | `MIT OR Apache-2.0` |
| `dtoa` | `1.0.11` | `MIT OR Apache-2.0` |
| `dtoa-short` | `0.3.5` | `MPL-2.0` |
| `ego-tree` | `0.6.3` | `ISC` |
| `encoding_rs` | `0.8.44` | `(Apache-2.0 OR MIT) AND BSD-3-Clause` |
| `equivalent` | `1.0.3` | `Apache-2.0 OR MIT` |
| `euclid` | `0.20.14` | `MIT / Apache-2.0` |
| `flate2` | `1.1.11` | `MIT OR Apache-2.0` |
| `futf` | `0.1.5` | `MIT / Apache-2.0` |
| `fxhash` | `0.2.1` | `Apache-2.0/MIT` |
| `generic-array` | `0.14.7` | `MIT` |
| `getopts` | `0.2.24` | `MIT OR Apache-2.0` |
| `getrandom` | `0.2.17` | `MIT OR Apache-2.0` |
| `getrandom` | `0.4.4` | `MIT OR Apache-2.0` |
| `hashbrown` | `0.17.2` | `MIT OR Apache-2.0` |
| `html5ever` | `0.26.0` | `MIT OR Apache-2.0` |
| `indexmap` | `2.15.0` | `Apache-2.0 OR MIT` |
| `itoa` | `1.0.19` | `MIT OR Apache-2.0` |
| `js-sys` | `0.3.107` | `MIT OR Apache-2.0` |
| `libc` | `0.2.192` | `MIT OR Apache-2.0` |
| `lock_api` | `0.4.14` | `MIT OR Apache-2.0` |
| `log` | `0.4.35` | `MIT OR Apache-2.0` |
| `lopdf` | `0.34.0` | `MIT` |
| `mac` | `0.1.1` | `MIT/Apache-2.0` |
| `markup5ever` | `0.11.0` | `MIT OR Apache-2.0` |
| `md-5` | `0.10.6` | `MIT OR Apache-2.0` |
| `memchr` | `2.8.4` | `Unlicense OR MIT` |
| `minimal-lexical` | `0.2.1` | `MIT/Apache-2.0` |
| `miniz_oxide` | `0.9.1` | `MIT OR Zlib OR Apache-2.0` |
| `multiversion_no_op` | `1.0.0` | `Apache-2.0 OR MIT` |
| `new_debug_unreachable` | `1.0.6` | `MIT` |
| `nom` | `7.1.3` | `MIT` |
| `num-conv` | `0.2.2` | `MIT OR Apache-2.0` |
| `num-traits` | `0.2.19` | `MIT OR Apache-2.0` |
| `once_cell` | `1.21.4` | `MIT OR Apache-2.0` |
| `parking_lot` | `0.12.5` | `MIT OR Apache-2.0` |
| `parking_lot_core` | `0.9.12` | `MIT OR Apache-2.0` |
| `pdf-extract` | `0.7.12` | `MIT` |
| `performers-wireless` | `1.0.0` | `Apache-2.0` |
| `phf` | `0.10.1` | `MIT` |
| `phf` | `0.11.3` | `MIT` |
| `phf_codegen` | `0.10.0` | `MIT` |
| `phf_generator` | `0.10.0` | `MIT` |
| `phf_generator` | `0.11.3` | `MIT` |
| `phf_macros` | `0.11.3` | `MIT` |
| `phf_shared` | `0.10.0` | `MIT` |
| `phf_shared` | `0.11.3` | `MIT` |
| `pom` | `1.1.0` | `MIT` |
| `postscript` | `0.14.1` | `Apache-2.0/MIT` |
| `powerfmt` | `0.2.1` | `MIT OR Apache-2.0` |
| `ppv-lite86` | `0.2.21` | `MIT OR Apache-2.0` |
| `precomputed-hash` | `0.1.1` | `MIT` |
| `proc-macro2` | `1.0.107` | `MIT OR Apache-2.0` |
| `quote` | `1.0.47` | `MIT OR Apache-2.0` |
| `r-efi` | `7.2.0` | `MIT OR Apache-2.0 OR LGPL-2.1-or-later` |
| `rand` | `0.8.8` | `MIT OR Apache-2.0` |
| `rand_chacha` | `0.3.1` | `MIT OR Apache-2.0` |
| `rand_core` | `0.6.4` | `MIT OR Apache-2.0` |
| `rangemap` | `1.10.0` | `MIT/Apache-2.0` |
| `redox_syscall` | `0.5.18` | `MIT` |
| `rustversion` | `1.0.23` | `MIT OR Apache-2.0` |
| `ryu` | `1.0.23` | `Apache-2.0 OR BSL-1.0` |
| `scopeguard` | `1.2.0` | `MIT OR Apache-2.0` |
| `scraper` | `0.18.1` | `ISC` |
| `selectors` | `0.25.0` | `MPL-2.0` |
| `serde` | `1.0.230` | `MIT OR Apache-2.0` |
| `serde_core` | `1.0.230` | `MIT OR Apache-2.0` |
| `serde_derive` | `1.0.230` | `MIT OR Apache-2.0` |
| `serde_json` | `1.0.157` | `MIT OR Apache-2.0` |
| `servo_arc` | `0.3.0` | `MIT/Apache-2.0` |
| `simd-adler32` | `0.3.10` | `MIT` |
| `simdutf8` | `0.1.5` | `MIT OR Apache-2.0` |
| `siphasher` | `0.3.11` | `MIT/Apache-2.0` |
| `siphasher` | `1.0.6` | `MIT OR Apache-2.0` |
| `smallvec` | `1.16.7` | `MIT OR Apache-2.0` |
| `stable_deref_trait` | `1.2.1` | `MIT OR Apache-2.0` |
| `string_cache` | `0.8.9` | `MIT OR Apache-2.0` |
| `string_cache_codegen` | `0.5.4` | `MIT OR Apache-2.0` |
| `syn` | `1.0.109` | `MIT OR Apache-2.0` |
| `syn` | `2.0.119` | `MIT OR Apache-2.0` |
| `syn` | `3.0.10` | `MIT OR Apache-2.0` |
| `tendril` | `0.4.3` | `MIT/Apache-2.0` |
| `time` | `0.3.55` | `MIT OR Apache-2.0` |
| `time-core` | `0.1.9` | `MIT OR Apache-2.0` |
| `time-macros` | `0.2.32` | `MIT OR Apache-2.0` |
| `tinyvec` | `1.13.3` | `Zlib OR Apache-2.0 OR MIT` |
| `type1-encoding-parser` | `0.1.1` | `MIT` |
| `typenum` | `1.20.1` | `MIT OR Apache-2.0` |
| `unicode-ident` | `1.0.27` | `(MIT OR Apache-2.0) AND Unicode-3.0` |
| `unicode-normalization` | `0.1.26` | `(MIT OR Apache-2.0) AND Unicode-3.0` |
| `unicode-width` | `0.2.3` | `MIT OR Apache-2.0` |
| `utf-8` | `0.7.6` | `MIT OR Apache-2.0` |
| `version_check` | `0.9.5` | `MIT/Apache-2.0` |
| `wasi` | `0.11.1+wasi-snapshot-preview1` | `Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT` |
| `wasm-bindgen` | `0.2.130` | `MIT OR Apache-2.0` |
| `wasm-bindgen-macro` | `0.2.130` | `MIT OR Apache-2.0` |
| `wasm-bindgen-macro-support` | `0.2.130` | `MIT OR Apache-2.0` |
| `wasm-bindgen-shared` | `0.2.130` | `MIT OR Apache-2.0` |
| `weezl` | `0.1.12` | `MIT OR Apache-2.0` |
| `windows-link` | `0.2.1` | `MIT OR Apache-2.0` |
| `zerocopy` | `0.8.66` | `BSD-2-Clause OR Apache-2.0 OR MIT` |
| `zerocopy-derive` | `0.8.66` | `BSD-2-Clause OR Apache-2.0 OR MIT` |
| `zip` | `0.6.6` | `MIT` |
| `zlib-rs` | `0.6.10` | `Zlib` |
| `zmij` | `1.0.23` | `MIT` |

## Git Submodules (89)

The version is the commit that this repository records.

| Component | Version | License |
| --- | --- | --- |
| `A566.WBSps.ca` | `7d04e532df80` | `Apache-2.0` |
| `AES70.WBSps.ca` | `b70fecdb39b8` | `Apache-2.0` |
| `Ambient-Compensator.WBSps.ca` | `d9e191757cfe` | `Apache-2.0` |
| `ANC.WBSps.ca` | `ac49e4b444b9` | `Apache-2.0` |
| `Audio-Flux-Capacitor.WBSps.ca` | `9e2edb6fac71` | `Apache-2.0` |
| `B-Chain-EQ.WBSps.ca` | `bddb64f22b8f` | `Apache-2.0` |
| `Browser.WBSps.ca` | `de531c208f19` | `Apache-2.0` |
| `Captioner.WBSps.ca` | `3d60c1e9a91d` | `Apache-2.0` |
| `Carousel-Player.WBSps.ca` | `5f93c4f829fc` | `Apache-2.0` |
| `Cart-Library.WBSps.ca` | `cf8e5622dab7` | `Apache-2.0` |
| `Channel-Shuffler.WBSps.ca` | `2a6952a6986d` | `Apache-2.0` |
| `Channels.WBSps.ca` | `30ffd1e1514a` | `Apache-2.0` |
| `Cinema-Processor.WBSps.ca` | `c28b794b5da0` | `Apache-2.0` |
| `CLD.WBSps.ca` | `0adc4de44789` | `Apache-2.0` |
| `Codec-Link.WBSps.ca` | `fc519b242919` | `Apache-2.0` |
| `Compressor.WBSps.ca` | `f7afc100084a` | `Apache-2.0` |
| `Computer.WBSps.ca` | `95ba2cc2042a` | `Apache-2.0` |
| `COMS.WBSps.ca` | `dcdecd0ea2de` | `Apache-2.0` |
| `Crossover.WBSps.ca` | `e28d45ad0317` | `Apache-2.0` |
| `DIST.WBSps.ca` | `8a3bcfea15cc` | `Apache-2.0` |
| `Distribution.WBSps.ca` | `cb4b193000d4` | `Apache-2.0` |
| `Echo.WBSps.ca` | `e6c5d448ca18` | `Apache-2.0` |
| `Ember-Plus.WBSps.ca` | `fac1acc135e4` | `Apache-2.0` |
| `Expander.WBSps.ca` | `48e1c156d46a` | `Apache-2.0` |
| `Faders.WBSps.ca` | `021c0d3a2b99` | `Apache-2.0` |
| `Feedback-Suppressor.WBSps.ca` | `5de7b3a53f32` | `Apache-2.0` |
| `Filters.WBSps.ca` | `d61af8d5861c` | `Apache-2.0` |
| `FIR-Filter.WBSps.ca` | `f96e0cce3420` | `Apache-2.0` |
| `Flanger.WBSps.ca` | `11fd6b349bbb` | `Apache-2.0` |
| `Frequency-Shifter.WBSps.ca` | `56df249a0abb` | `Apache-2.0` |
| `Generators.WBSps.ca` | `da731ff73ea6` | `Apache-2.0` |
| `Graphic-EQ.WBSps.ca` | `75121d9776ff` | `Apache-2.0` |
| `Leveler.WBSps.ca` | `926cfa8ed019` | `Apache-2.0` |
| `Long-Delay.WBSps.ca` | `6a6630b881b4` | `Apache-2.0` |
| `Loop-Player.WBSps.ca` | `5c301e130406` | `Apache-2.0` |
| `Loudness.WBSps.ca` | `e9d558076535` | `Apache-2.0` |
| `LTC.WBSps.ca` | `887af174f0a9` | `Apache-2.0` |
| `M460-Router.WBSps.ca` | `40df1d2f2957` | `UNSPECIFIED` |
| `Matrix-Mixer.WBSps.ca` | `dcbee30b6b82` | `Apache-2.0` |
| `Microphones.Like.audio` | `bcc709e08bc2` | `UNSPECIFIED` |
| `MIDI.WBSps.ca` | `827723b75a4d` | `Apache-2.0` |
| `Monitor.WBSps.ca` | `c60d0188b6ea` | `Apache-2.0` |
| `MOS.WBSps.ca` | `40cc30d599bf` | `Apache-2.0` |
| `Multi-Tap-Echo.WBSps.ca` | `a6c61adf8f9c` | `Apache-2.0` |
| `MXL-Explorer.WBSps.ca` | `5e5d281004e1` | `Apache-2.0` |
| `NDI.WBSps.ca` | `2ebc33cc8705` | `Apache-2.0` |
| `NMOS-BCP-008.WBSps.ca` | `a160da8254de` | `Apache-2.0` |
| `NMOS-Explorer.WBSps.ca` | `c9d82436e1c7` | `Apache-2.0` |
| `NMOS-IS-04.WBSps.ca` | `9ff94b9b6462` | `Apache-2.0` |
| `NMOS-IS-05.WBSps.ca` | `7f5a153792a5` | `Apache-2.0` |
| `NMOS-IS-07.WBSps.ca` | `a7053d396426` | `Apache-2.0` |
| `NMOS-IS-12.WBSps.ca` | `97db02e6545b` | `Apache-2.0` |
| `OSC.WBSps.ca` | `2ea71a04f9bb` | `Apache-2.0` |
| `P160.WBSps.ca` | `245598889702` | `Apache-2.0` |
| `Paging-Router.WBSps.ca` | `8a347fe68796` | `Apache-2.0` |
| `Parametric-EQ.WBSps.ca` | `607e6e362bf1` | `Apache-2.0` |
| `Peppermint.WBSps.ca` | `3761f9f6e8ee` | `Apache-2.0` |
| `Phase.WBSps.ca` | `a143c17a5b89` | `Apache-2.0` |
| `Pitch-Shifter.WBSps.ca` | `f56dde84eec6` | `Apache-2.0` |
| `PL400.WBSps.ca` | `bf33825740c6` | `Apache-2.0` |
| `Placements.WBSps.ca` | `591ad938ab0d` | `Apache-2.0` |
| `POD22.WBSps.ca` | `3c82ac8338b7` | `Apache-2.0` |
| `PPM.WBSps.ca` | `b369d0fe97f2` | `Apache-2.0` |
| `PreMix.WBSps.ca` | `1e75f79129f3` | `Apache-2.0` |
| `Reverb.WBSps.ca` | `66e5834fe10a` | `Apache-2.0` |
| `RMS-Limiter.WBSps.ca` | `cd91f00596cc` | `Apache-2.0` |
| `Rosetta.WBSps.ca` | `594f492708bc` | `Apache-2.0` |
| `RPC.WBSps.ca` | `5c2729aa1bf6` | `Apache-2.0` |
| `RTA.WBSps.ca` | `e00f2ee1d954` | `Apache-2.0` |
| `Scanalyzers.WBSps.ca` | `0bb4ed8c7a4a` | `Apache-2.0` |
| `Signal-Presence.WBSps.ca` | `3b9acd2389cf` | `Apache-2.0` |
| `SMPTE-ST2138.WBSps.ca` | `db4b57c51032` | `Apache-2.0` |
| `SNMP.WBSps.ca` | `cc8405192301` | `Apache-2.0` |
| `Sprockets.WBSps.ca` | `4b73f81254fc` | `Apache-2.0` |
| `Statebase.WBSps.ca` | `cb94f1c3b4f9` | `Apache-2.0` |
| `Status.WBSps.ca` | `73cc15823e1f` | `Apache-2.0` |
| `Stream-Deck.WBSps.ca` | `2a5224a64e70` | `Apache-2.0` |
| `Studio-Clock.WBSps.ca` | `e24d77745984` | `Apache-2.0` |
| `Time-Frame.WBSps.ca` | `f1b4b34946aa` | `Apache-2.0` |
| `Timer.WBSps.ca` | `f6746e6802b9` | `Apache-2.0` |
| `Touch-Panel-Builder.WBSps.ca` | `5fee0e8370b8` | `Apache-2.0` |
| `Transfer-Function.WBSps.ca` | `2100fe79c447` | `Apache-2.0` |
| `Trim.WBSps.ca` | `314f379942c4` | `Apache-2.0` |
| `Variable-Filter.WBSps.ca` | `3788daceecba` | `Apache-2.0` |
| `Visualizers.WBSps.ca` | `4d61040835a1` | `Apache-2.0` |
| `VU.WBSps.ca` | `073f4d8bed3f` | `Apache-2.0` |
| `Ward-Beck-OBS-Plugin` | `ccbb11685725` | `Apache-2.0` |
| `WebRouter` | `d9c7e324e832` | `Apache-2.0` |
| `WebRTC.WBSps.ca` | `3440153cbed5` | `Apache-2.0` |
