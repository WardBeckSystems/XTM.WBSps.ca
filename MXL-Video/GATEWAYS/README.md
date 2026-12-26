<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# GATEWAYS bucket (MXL VIDEO)

This bucket moves video in and out of the MXL domain, as control only (XTM #199, umbrella #185). It shows in the MXL look only, under the VIDEO drop-up. The faces carry keys, rings, knobs, lamps and dot-matrix readouts, never a picture. Each module drives one MXL function in its own container. The Tap plugin `gateways` (Ward-Beck-Audio-Tap `apps/x-gateways`, `/api/gateways`) talks to that function over its HTTP API and NMOS IS-05. The Tap never links the function's code.

| Module | Drives | Controls (each an IS-12 parameter `gateways/…`; each lamp an IS-07 tally) |
|---|---|---|
| X760 ST 2110 IN/OUT ×2 | [mxl-st2110-gateway](https://github.com/LeeO86/mxl-st2110-gateway), group n | SOURCE, which goes through the POOL MANAGER: an IN takes an SDP from DISCOVERY (`rxs:<tag>`), staged by IS-05 `transport_file` on the ST 2110 node; an OUT takes an MXL video flow (`mxl:<id>`) by IS-05 on the MXL node. Also ENABLE, 2022-7 RED, LOSS P, LOSS R |
| X761 SRT IN/OUT ×2 (2 wide) | [mxl-srt-gateway](https://github.com/LeeO86/mxl-srt-gateway), channel `wbs-srt-n` (made on first use) | IN/OUT, CALLER/LISTENER, PORT ring, HOST and PASSPHRASE (dot keyboard; the passphrase is never shown, only SET / NONE), LATENCY (orange knob, ms), ENABLE, CONNECTED, BITRATE, SOURCE (OUT: `POST …/route`) |
| X762 SDI IN/OUT ×2 | [mxl-decklink](https://github.com/LeeO86/mxl-decklink), channel n−1 | IN/OUT, FORMAT ring (DeckLink modes, AUTO for inputs), ENABLE, SIGNAL, SOURCE (OUT) |
| X763 INTERCOM BRIDGE | [mxl-talktome-bridge](https://github.com/LeeO86/mxl-talktome-bridge) | TALKER ring (the bridge's user ports), TALK, LISTEN lamp, TALLY OUT and its PGM lamp, the talker's TSL (Television Systems Limited tally protocol) index (never shared with a mapping made by hand) |

The flows: an IN's video is the gateway's own MXL flow. The POOL MANAGER's V finds it by its media type, `video/*`. The gateways derive their flow ids themselves as UUIDv5 values. The exception is mxl-decklink, which takes the stable UUID the Tap makes from `wbs-video-sdi-n`. The Tap lists the modules as the devices `wbs-video-st2110-n`, `wbs-video-srt-n` and `wbs-video-sdi-n`.

Front-end inspiration came from SPOG's `stagebox-input`, `intercom` and `ifb` editors (LikeDotAudio/APK.softapp.SPOG). Only their control elements were taken: per-port IN/OUT, a format pick, a signal lamp, the talker keys with TALK / LISTEN latches. None of their drawing was taken.

## Files

- `web/index.ts`: the face, `bucket = { id: 'gateways', title: 'GATEWAYS', order: 80 }` and `mount(stage)`
- `web/gateways.ts`: the poll and POSTs, and the SOURCE lists (`/api/mxl`, `/api/discovery`)
- `web/gateways.css`: theme tokens; the lamps' glass
- `module.json`: one entry per model
- `INTEGRATION.md`: the lines for shared files, and the install choices (images, tags, needs)

## Test

```sh
cd Ward-Beck-Audio-Tap && cargo test -p wbs-x-gateways     # 9 tests against mock functions (tiny_http); no container, no live Tap
cargo test -p wbs-x-gateways real -- --ignored --test-threads 1   # the running functions (mock NIC, mock card); see apps/x-gateways/src/real.rs
```

## What has been run

- X761 against mxl-srt-gateway 1.5.6: a caller reached a listener with a passphrase (about 18 Mbit/s).
- X760 against mxl-st2110-gateway 1.1.4 with its test-only mock NIC: ENABLE, 2022-7 RED, both SOURCE picks. No real network card, no PTP (Precision Time Protocol).
- X762 against mxl-decklink 1.0.8 with its own mock card: IN/OUT on a fresh channel, FORMAT, ENABLE, SOURCE and SIGNAL. No DeckLink card, no SDI (Serial Digital Interface) cable.
- X763 against mxl-talktome-bridge 1.1.0 and a TalkToMe 1.6.9 server: TALK, LISTEN, TALLY OUT and its programme lamp; a port's label is the TalkToMe login name. No audio was listened to.

## Licences

The four functions are MIT and run as published images. The mxl-srt-gateway image is GPL-2.0+ because of x264/x265. No code of theirs is copied or linked, so no NOTICE entry is needed. This bucket is Apache-2.0, © 2016 Tony Kuzub.
