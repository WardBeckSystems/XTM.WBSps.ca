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

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X765 TSG
- X766 Test Player
- X767 AV Sync Generator
- X768 AV Sync Analyzer

### X765 TSG

#### What it is for

The X765 gives a known test picture, such as colour bars. TSG means test signal generator. Use it to line up monitors and to test a video path before the show.

#### How it works

The mxl-test-player draws the picture and writes it as a flow in MXL (Media eXchange Layer). The flow has the name WBS TSG and the number of the output. The module picks the pattern and types the ident in the picture. The player has two outputs, and the X766 can use the same ones.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IDENT** | The text in the picture, 16 characters maximum. Push it to type. |
| 2 | **ON AIR** | Starts and stops the pattern. |
| 3 | **PATTERN** | Picks the picture. It starts at the EBU colour bars. |
| 4 | **OUT 1 and OUT 2** | Pick the output of the player. It starts at OUT 1. |
| 5 | **Format** | Shows the format of the output. |
| 6 | **SDR ONLY** | Lights when the pattern has HDR (High Dynamic Range) in its name. The player sends the nearest SDR (Standard Dynamic Range) picture. |

#### How to line up a monitor

1. Push OUT 1.
2. Step PATTERN to colour bars.
3. Push ON AIR.
4. Route the flow WBS TSG 1 to the monitor.
5. Adjust the monitor.

**Result:** The monitor shows the bars with correct brightness and colour.

#### How to follow a path through the system

1. Push IDENT and type the name of your room.
2. Push ON AIR.
3. Route the flow into the path.
4. Read the ident at the end of the path.

**Result:** You know that the picture at the end is yours.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The module shows a pattern, but there is no picture. | ON AIR is dark, or the X766 uses the same output for a clip. | Push ON AIR, and give the X766 the other output. |
| SDR ONLY is lit. | The player cannot make HDR. | Do not use this picture to line up an HDR monitor. |
| The module is grey. | The mxl-test-player does not answer. Its usual port is 8130. | Start the mxl-test-player. |

### X766 Test Player

#### What it is for

The X766 plays a test clip or a still picture with its sound. Use it to test movement, lip sync or a sound path with material that you know.

#### How it works

The clips are in the library of the mxl-test-player. The module picks a clip, a format and the number of audio channels, and the player writes the flows in MXL (Media eXchange Layer). It starts on output 2, so the X765 can use output 1.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OUT 1 and OUT 2** | Pick the output of the player. It starts at OUT 2. |
| 2 | **CLIP** | Picks a clip of the library. PATTERN means that no clip is picked. |
| 3 | **FORMAT** | Picks the format of the output. |
| 4 | **AUDIO CH** | Picks the number of audio channels. |
| 5 | **PLAY** | Starts and stops the clip. |
| 6 | **LOOP** | When lit, the clip starts again at its end. |
| 7 | **Time left** | Shows the time to the end of the clip. |

#### How to play a clip into the system

1. Push OUT 2.
2. Step CLIP to the clip.
3. Set FORMAT to the format of your system.
4. Set AUDIO CH to the number of channels that you need.
5. Push PLAY.

**Result:** The flow WBS PLAYER 2 has the clip.

#### How to leave a moving picture on for a long test

1. Step CLIP to a clip with movement.
2. Push LOOP until it is lit.
3. Push PLAY.

**Result:** The clip repeats until you stop it.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| CLIP shows only PATTERN. | The library of the player is empty. | Put clips in the media folder of the mxl-test-player. |
| The pattern of the X765 disappears. | The two modules use the same output. | Push the other OUT key on one of them. |
| The clip stops at its end. | LOOP is dark. | Push LOOP until it is lit. |

### X767 AV Sync Generator

#### What it is for

The X767 makes a flash and a beep at the same moment. Use it at the start of a path, and measure at the end with the X768.

#### How it works

The generator of mxl-avsync writes a video flow and an audio flow in MXL (Media eXchange Layer). OFFSET moves the beep against the flash, so you can test how a path or a meter reacts to a known error. The format is set when the generator starts, not on the face.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **GENERATE** | Starts and stops the signal. |
| 2 | **OFFSET** | Moves the sound against the picture, from −500 to +500 ms. It starts at 0. A double-click sets it back. |
| 3 | **MUTE** | When lit, there is a flash but no beep. |
| 4 | **Format** | Shows the format of the signal. You cannot change it here. |

#### How to test a path for lip sync

1. Double-click OFFSET to set it to 0.
2. Push GENERATE.
3. Send the video and the audio through the path.
4. Pick the video at the end of the path on the X768.
5. Read OFFSET on the X768.

**Result:** The X768 shows the error that the path adds.

#### How to test a meter with a known error

1. Push GENERATE.
2. Turn OFFSET to 40 ms.
3. Read the meter.
4. Set OFFSET back to 0.

**Result:** The meter shows the error that you set.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The path seems to have an error of a round number. | OFFSET is not at 0 from a test before. | Double-click OFFSET. |
| There is a flash but no beep. | MUTE is lit. | Push MUTE to put it out. |
| The module is grey. | The generator of mxl-avsync does not answer. Its usual port is 8180. | Start the generator. |

### X768 AV Sync Analyzer

#### What it is for

The X768 measures if the sound comes at the same time as the picture. Use it at the end of a path that carries the signal of the X767.

#### How it works

The analyzer of mxl-avsync looks for the flash and the beep of the generator. When you pick a video flow, the Tap also connects the audio flow beside it. The module cannot measure a normal programme.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ANALYZE** | Picks the video flow to measure. |
| 2 | **Result** | Green for PASS, amber for WARN and red for FAIL. INVALID means that the signal of the generator is not there. |
| 3 | **OFFSET** | Shows the time between sound and picture in ms. Plus means that the sound is late. |
| 4 | **LATENCY** | Shows the time from the generator to here in ms. It needs a locked clock at both ends. |

#### How to measure the lip sync of a path

1. Start the X767 at the start of the path, with its OFFSET at 0.
2. Push the ANALYZE screen and pick the video at the end of the path.
3. Wait until the lamp has a colour.
4. Read OFFSET.

**Result:** The lamp gives the result, and OFFSET gives the error in ms.

#### How to correct a late picture

1. Read OFFSET. Minus means that the sound is early.
2. Delay the sound by the same number of ms.
3. Read OFFSET again.

**Result:** OFFSET is near 0, and the lamp is green.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The lamp shows INVALID. | The flow does not have the flash and the beep. | Push GENERATE on the X767, and make sure that its MUTE is out. |
| LATENCY shows no number. | The two computers do not have the same locked clock. | Lock both to the same clock. OFFSET is correct without it. |
| The sound is not measured. | There is no audio flow beside the picked video. | Pick a video flow that has its audio in the same domain. |
<!-- /made:manual -->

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
