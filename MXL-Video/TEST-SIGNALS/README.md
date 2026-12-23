<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# TEST SIGNALS bucket (MXL VIDEO)

This bucket gives known video for lining up, as control only (XTM #201, umbrella #185). These are the console's video generators. It shows in the MXL look only, under the VIDEO drop-up. The faces carry no picture. The Tap plugin `tsig` (Ward-Beck-Audio-Tap `apps/x-tsig`, `/api/tsig`) drives the two MXL functions in their own containers over HTTP and NMOS IS-05.

| Module | Drives | Controls (each an IS-12 parameter `tsig/…`; each lamp an IS-07 tally) |
|---|---|---|
| X765 TSG | [mxl-test-player](https://github.com/LeeO86/mxl-test-player) output 1 | PATTERN ring, IDENT, ON AIR lamp key, OUT 1 / 2. The PATTERN ring uses SPOG's 18 catalogue names (`src/domain/tsg/patterns`), each sent as the player's nearest pattern; HDR names go as SDR, because the player is BT.709. IDENT is typed on the dot keyboard and burnt into the picture |
| X766 TEST PLAYER | mxl-test-player output 1 / 2 | OUT 1 / 2, CLIP ring (the player's library), FORMAT ring, AUDIO CH ring, PLAY, LOOP; shows the time left |
| X767 AV SYNC GENERATOR | [mxl-avsync](https://github.com/LeeO86/mxl-avsync), role generator | GENERATE, OFFSET (orange knob, ±500 ms), MUTE; FORMAT is a readout, because the generator takes it only at container start (`AVSYNC_VIDEO_FORMAT`) |
| X768 AV SYNC ANALYZER | mxl-avsync, role analyzer | ANALYZE picks a video flow through the POOL MANAGER. The Tap connects the analyzer's two receivers by IS-05: the video, and the audio beside it in the same domain. Shows OFFSET and LATENCY in ms on red dot matrix, and a PASS / WARN / FAIL lamp |

The video is the functions' own MXL flows, with UUIDs taken from their NMOS seed. The POOL MANAGER's V finds them by media type. The Tap names the outputs it drives `WBS TSG 1` and `WBS PLAYER 2` (the flow label keeps the id). It lists the generators as the devices `wbs-tsg-1`, `wbs-vgen-player-2` and `wbs-vgen-avsync`.

The Tap's audio test signals stay as they are: the Ward-Beck Test Signals domain, Generators, and the REF TONES / GENERATORS faces. This bucket makes no signal itself.

## Files

- `web/index.ts`: the face, `bucket = { id: 'tsig', title: 'TEST SIGNALS', order: 90 }` and `mount(stage)`
- `web/tsig.ts`: the poll and POSTs, and ANALYZE's list of video flows (`/api/mxl`)
- `web/tsig.css`: theme tokens; the PASS lamp's glass
- `module.json`: one entry per model
- `INTEGRATION.md`: the lines for shared files, and the install choices

## Test

```sh
cd Ward-Beck-Audio-Tap && cargo test -p wbs-x-tsig     # 8 tests against mock functions (tiny_http); no container, no live Tap
cargo test -p wbs-x-tsig real -- --ignored   # running mxl-test-player 1.3.4 and mxl-avsync 2.2.1; see apps/x-tsig/src/real.rs
```

## Licences

mxl-test-player and mxl-avsync are MIT and run as published images; no code of theirs is copied or linked. SPOG belongs to LikeDotAudio (ours); only its pattern ids and names were taken. This bucket is Apache-2.0, © 2016 Tony Kuzub.
