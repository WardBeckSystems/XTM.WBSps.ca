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

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X760 ST 2110 In/Out
- X761 SRT In/Out
- X762 SDI In/Out
- X763 Intercom Bridge

### X760 ST 2110 In/Out

#### What it is for

The X760 brings an ST 2110 video stream into the system, or sends a video flow out as ST 2110. Use it to connect to a studio network with IP (Internet Protocol) video.

#### How it works

The module controls one group of the ST 2110 gateway. IN takes a stream from the network and writes a flow in MXL (Media eXchange Layer). OUT reads an MXL flow and sends the stream. The direction and the addresses are set in the gateway, not here. For an IN, the list of sources comes from DISCOVERY.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the name of the group in the gateway, or an alarm. |
| 2 | **IN and OUT** | Lamps that show the direction of the group. You cannot push them. |
| 3 | **SOURCE** | Picks what the group takes: a stream for an IN, or an MXL video flow for an OUT. |
| 4 | **ENABLE** | Starts and stops the group. |
| 5 | **2022-7** | When lit, the group uses two network paths, P and R (SMPTE ST 2022-7). One path can then fail without a break. |
| 6 | **LOSS P** | Red when packets were lost on path P in the last second. |
| 7 | **LOSS R** | Red when packets were lost on path R in the last second. |
| 8 | **State** | Shows what the group does now, as the gateway reports it. |

#### How to bring a camera in from the ST 2110 network

1. Find a module that has IN lit.
2. Push the SOURCE screen and pick the stream of the camera.
3. Push ENABLE.
4. Make sure that LOSS P stays dark.

**Result:** The camera is an MXL video flow in each source list.

#### How to send a flow to the ST 2110 network

1. Find a module that has OUT lit.
2. Push the SOURCE screen and pick the video flow.
3. Push 2022-7 if the network has two paths.
4. Push ENABLE.

**Result:** The stream is on the network.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The module is grey. | The ST 2110 gateway does not answer. Its usual port is 8220. | Start the gateway. |
| LOSS P or LOSS R is red. | The network loses packets on that path. | Look at the cable, the switch and the load of that path. |
| The SOURCE list of an IN does not have the stream. | DISCOVERY did not find the description of the stream. | Go to DISCOVERY and make sure that the sender announces itself. |
| ENABLE and SOURCE do nothing. | The gateway has no group for this module. | Make the group in the gateway. |

#### Good to know

- 2022-7 needs a second network path that is set in the gateway.

### X761 SRT In/Out

#### What it is for

The X761 brings video in from a far place, or sends it there, by SRT (Secure Reliable Transport). Use it for a link over the internet.

#### How it works

The module makes and controls one channel of the mxl-srt-gateway. IN writes the picture and the sound as flows in MXL (Media eXchange Layer). OUT sends an MXL flow. One end of the link must be CALLER, and the other end must be LISTEN. LATENCY is the buffer that gives time to send lost packets again.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IN and OUT** | Pick the direction of the channel. |
| 2 | **CALLER and LISTEN** | CALLER calls the far end. LISTEN waits for a call. |
| 3 | **PORT** | Picks the port, 9000 to 9015. |
| 4 | **HOST** | The address of the far end, only for a CALLER. Push it to type. It shows LISTENS for a LISTEN. |
| 5 | **PASSPHRASE** | The word that encrypts the stream. Push it to type 10 or more characters. It shows SET or NONE. |
| 6 | **LATENCY** | Sets the buffer from 20 to 2000 ms. It starts at 200 ms. |
| 7 | **ENABLE** | Starts and stops the channel. |
| 8 | **CONNECTED** | Lights while the far end is connected. |
| 9 | **Bitrate screen** | Shows the rate of the stream, or the state of the channel. |
| 10 | **SOURCE** | Picks the video flow that an OUT sends. It is dim for an IN. |

#### How to receive a feed from a far reporter

1. Push IN and LISTEN.
2. Pick a free port at PORT.
3. Tell the reporter your address, the port and the passphrase.
4. Type the same passphrase at PASSPHRASE.
5. Push ENABLE.
6. Wait until CONNECTED lights.

**Result:** CONNECTED is lit, and the feed is a video flow in each source list.

#### How to send a programme to a far end

1. Push OUT and CALLER.
2. Type the address of the far end at HOST.
3. Pick the port that the far end gave you.
4. Push the SOURCE screen and pick the video flow.
5. Push ENABLE.

**Result:** CONNECTED is lit, and the bitrate screen shows a rate.

#### How to make a bad link steady

1. Turn LATENCY up one step.
2. Look at the picture for some minutes.
3. Turn LATENCY up again if there are more breaks.

**Result:** The picture has no breaks.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| CONNECTED stays dark. | Both ends are CALLER or both are LISTEN, or a firewall closes the port. | Set one end to each mode. Ask the network engineer to open the UDP port. |
| The far end calls, but the link does not come up. | The passphrases are different. | Type the same passphrase at both ends. |
| The picture breaks up. | The network loses packets, and LATENCY is too short. | Turn LATENCY up. A longer way needs a longer buffer. |
| The module is grey. | The mxl-srt-gateway does not answer. Its usual port is 8120. | Start the gateway. |

#### Good to know

- OUT also sends the sound that belongs to the picked video flow, when there is one.

### X762 SDI In/Out

#### What it is for

The X762 connects one SDI (Serial Digital Interface) socket of a DeckLink card to the system. Use it to bring in a camera by cable, or to feed a monitor or a recorder.

#### How it works

The module controls one channel of mxl-decklink. IN locks to the signal on the cable and writes a flow in MXL (Media eXchange Layer). OUT reads an MXL video flow and sends it on the cable. An input can find its own format, but an output needs a format.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IN and OUT** | Pick the direction of the socket. |
| 2 | **FORMAT** | Picks the video format. AUTO is only for an input. An output starts at 1080p50. |
| 3 | **ENABLE** | Starts and stops the channel. |
| 4 | **SIGNAL** | Lights while an input is locked to a signal. |
| 5 | **SOURCE** | Picks the video flow that an OUT sends. |
| 6 | **State** | Shows the state or the format of the channel. |

#### How to bring in a camera by cable

1. Connect the cable to the socket.
2. Push IN.
3. Set FORMAT to AUTO.
4. Push ENABLE.
5. Look at SIGNAL.

**Result:** SIGNAL is lit, and the camera is a flow with the name WBS SDI and the number.

#### How to feed a monitor

1. Push OUT.
2. Set FORMAT to a format that the monitor accepts and that agrees with the flow.
3. Push the SOURCE screen and pick the flow.
4. Push ENABLE.

**Result:** The monitor shows the flow.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| SIGNAL stays dark on an input. | No signal arrives, or FORMAT is not the format of the camera. | Look at the cable and set FORMAT to AUTO. |
| An output gives no picture. | SOURCE is empty, or the monitor does not accept the format. | Pick a flow at SOURCE. Then try a different FORMAT. |
| The module is grey. | mxl-decklink does not answer. Its usual port is 8230. | Start mxl-decklink on the computer that has the card. |

#### Good to know

- A change from IN to OUT takes the camera flow away from each module that uses it.

### X763 Intercom Bridge

#### What it is for

The X763 opens the microphone of a TalkToMe user into the intercom and gives that user a tally. Use it for a person who talks from a telephone or a web browser.

#### How it works

The mxl-talktome-bridge connects the users of TalkToMe to the intercom. The module controls one user at a time, the TALKER. TALLY OUT gives this user a number in TSL (Television Systems Limited, the tally protocol). The user keeps the same number after TALLY OUT is off.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **TALKER** | Picks the user, or NONE. |
| 2 | **TALK** | When lit, the user talks into the intercom. |
| 3 | **LISTEN** | Lights while a person hears the user. |
| 4 | **TALLY OUT** | When lit, the user gets a tally. |
| 5 | **PGM** | Lights while the tally of the user is on programme. |
| 6 | **TSL number** | Shows the TSL number of the user. |

#### How to let a user talk on the intercom

1. Ask the user to log in to TalkToMe.
2. Step TALKER to the name of the user.
3. Push TALK.
4. Push TALK again when the call is done.

**Result:** The intercom hears the user, and LISTEN lights.

#### How to give a camera operator a tally

1. Step TALKER to the operator.
2. Push TALLY OUT.
3. Read the TSL number.
4. Set the tally source to send the tally of that camera on this number.

**Result:** PGM lights here, and the user sees the tally, when the camera is on programme.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| TALKER shows only NONE. | No user is logged in to the bridge. | Ask the user to log in, then look again. |
| TALK is lit, but LISTEN is dark. | No person or panel takes the audio of the user. | Route the talker to an intercom channel. |
| The module is grey. | The mxl-talktome-bridge does not answer. Its usual port is 8210. | Start the bridge. |
<!-- /made:manual -->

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
