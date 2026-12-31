<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# ENCODE — MXL VIDEO bucket

Out to the world (XTM #204, umbrella #185). Control only: no picture. Shown in the MXL look, MXL VIDEO ▸ ENCODE.

| Model | Module | Controls | Far end |
|---|---|---|---|
| X755 | ENCODER | DESTINATION ring, PRIMARY / SECOND, AUTO + orange FAILOVER knob, DRM (SRT AES-256), ON AIR, EGRESS Mbit/s, CONNECTED lamp | mxl-srt-gateway HTTP (`:8120`) |
| X756 | MONITOR OUT | CHANNEL ring 1–4, SOURCE ring (MXL flows) + TAKE, VIDEO / AUDIO legs with lamps and OFF | mxl-webrtc-monitor (`:8100`; its receivers from `/api/v1/nmos`) and its NMOS node by IS-05 (`:3242`) |
| X757 | RECORD DESTINATION | REC, PAUSE, STOP, record TIME, SCENE ring + TAKE | OBS Studio by obs-websocket v5 (`ws://127.0.0.1:4455`) |

X758 is kept free for this bucket.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X755 Encoder
- X756 Monitor Out
- X757 Record Destination

### X755 Encoder

#### What it is for

The X755 sends a programme to a far place by SRT (Secure Reliable Transport). It can move to a second address when the first one fails, and it can encrypt the stream.

#### How it works

The mxl-srt-gateway takes a flow from MXL (Media eXchange Layer), encodes it and sends it. The module drives one of the output channels of that gateway. Each channel has two addresses, PRIMARY and SECOND, and calls one of them. The gateway must already have the channel and its source.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows an alarm only when there is a fault, such as NO TAP or NO GATEWAY. |
| 2 | **Name** | Shows the name of the channel. |
| 3 | **DESTINATION** | Picks the output channel of the gateway. It shows NO EGRESS when the gateway has none. |
| 4 | **PRIMARY** | Calls the first address. The key works only when an address is set. |
| 5 | **SECOND** | Calls the second address. The key works only when an address is set. |
| 6 | **AUTO** | When lit, the encoder goes to SECOND after PRIMARY is down for the FAILOVER time. |
| 7 | **FAILOVER** | Sets this time from 1 to 30 s. It starts at 3 s. |
| 8 | **DRM** | When lit, the stream is encrypted with AES-256 (Advanced Encryption Standard) and the passphrase of the Tap. |
| 9 | **ON AIR** | Starts and stops the channel. The key is red while the channel is on. |
| 10 | **EGRESS MBIT/S** | Shows the rate that the encoder sends. |
| 11 | **CONNECTED** | Green while the far end is connected. |

#### How to send a programme to a far end

1. Pick the channel at DESTINATION.
2. Push PRIMARY.
3. Push DRM if the far end has the same passphrase.
4. Push ON AIR.
5. Look at CONNECTED and at EGRESS MBIT/S.

**Result:** CONNECTED is green, and EGRESS MBIT/S shows a rate.

#### How to protect the link with a second address

1. Make sure that both PRIMARY and SECOND can be pushed.
2. Push PRIMARY.
3. Turn FAILOVER to the longest break that you accept.
4. Push AUTO until it is lit.

**Result:** The encoder changes to SECOND by itself when PRIMARY fails.

#### How to go back to the first address

1. Ask the far end if the first address works again.
2. Push PRIMARY.
3. Make sure that CONNECTED is green.

**Result:** The stream uses PRIMARY again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| ON AIR is lit, but CONNECTED is dark. | The far end does not listen, or a firewall stops the stream. | Ask the far end to start its receiver. Then try the other address. |
| PRIMARY or SECOND cannot be pushed. | The channel has no address for that key. | Ask an engineer to set the address in the Tap. The face has no control for it. |
| DRM does not stay on. | The Tap has no passphrase. | Ask an engineer to set the SRT passphrase of the Tap, 10 to 79 characters. |
| The alarm shows NO GATEWAY. | The mxl-srt-gateway does not answer. Its usual port is 8120. | Start the gateway. |

#### Good to know

- AUTO goes from PRIMARY to SECOND only. The operator goes back by hand.

### X756 Monitor Out

#### What it is for

The X756 sends a picture and its sound to one of four monitor channels. A person can then see the flow in a web browser.

#### How it works

The mxl-webrtc-monitor shows the flows of MXL (Media eXchange Layer) in a browser. The module connects a flow to one of its channels with NMOS (Networked Media Open Specifications). SOURCE only looks through the list. Nothing changes until you push TAKE.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows an alarm only when there is a fault, such as NO TAP or NO MONITOR. |
| 2 | **Channel name** | Shows the name of the channel. |
| 3 | **CHANNEL** | Picks the monitor channel, 1 to 4. |
| 4 | **SOURCE** | Looks through the video and audio flows of this computer. It shows NO FLOWS when there are none. |
| 5 | **TAKE** | Sends the SOURCE to the channel. A video flow goes to VIDEO, and an audio flow goes to AUDIO. |
| 6 | **VIDEO** | Shows the video flow of the channel, or OFF. |
| 7 | **VIDEO lamp** | Green while the picture arrives. |
| 8 | **VIDEO OFF** | Takes the video off the channel. |
| 9 | **AUDIO** | Shows the audio flow of the channel, or OFF. |
| 10 | **AUDIO lamp** | Green while the sound arrives. |
| 11 | **AUDIO OFF** | Takes the audio off the channel. |

#### How to put a source on a monitor channel

1. Pick the channel at CHANNEL.
2. Step SOURCE to the video flow.
3. Push TAKE.
4. Step SOURCE to the audio flow.
5. Push TAKE again.

**Result:** Both lamps are green, and the browser shows the picture with its sound.

#### How to clear a channel

1. Pick the channel at CHANNEL.
2. Push the OFF key in the VIDEO part.
3. Push the OFF key in the AUDIO part.

**Result:** VIDEO and AUDIO show OFF.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The channel shows the old picture. | You changed SOURCE, but you did not push TAKE. | Push TAKE. |
| The flow has a name, but its lamp is dark. | The flow has no signal now. | Look at the module that makes the flow. |
| The alarm shows NO MONITOR. | The mxl-webrtc-monitor does not answer. Its usual port is 8100. | Start the monitor. |

### X757 Record Destination

#### What it is for

The X757 records in OBS (Open Broadcaster Software) and picks the scene that OBS shows. Use it to control the recorder from the console.

#### How it works

The Tap speaks to OBS through its obs-websocket server. OBS makes the file on its own computer, with its own settings. The module shows what OBS reports, so a recording that a person starts in OBS shows here also.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows an alarm only when there is a fault, such as NO TAP, NO OBS or OBS DID NOT PAUSE. |
| 2 | **OBS** | The name of the recorder that this module controls. |
| 3 | **TIME** | Shows the length of the recording. |
| 4 | **Record lamp** | Red while OBS records. |
| 5 | **REC** | Starts the recording. The key is red while OBS records. |
| 6 | **PAUSE** | Holds the recording. A second push goes on. |
| 7 | **STOP** | Ends the recording and closes the file. |
| 8 | **SCENE** | Looks through the scenes of OBS. The programme does not change. |
| 9 | **TAKE** | Puts the picked SCENE on the programme of OBS. |

#### How to record a programme

1. Step SCENE to the scene that you want.
2. Push TAKE.
3. Push REC and make sure that the lamp is red.
4. Look at TIME and make sure that it counts.
5. Push STOP at the end.

**Result:** OBS writes the file in its own recording folder.

#### How to leave a break out of the recording

1. Push PAUSE at the start of the break.
2. Make sure that TIME stops.
3. Push PAUSE again at the end of the break.

**Result:** The file has no picture of the break.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The alarm shows OBS DID NOT PAUSE. | OBS cannot pause while its Recording Quality is Same as stream. | Set a different Recording Quality in the output settings of OBS. |
| The alarm shows NO OBS. | OBS does not run, its WebSocket server is off, or the password is wrong. | Start OBS, then turn on the WebSocket server in its tools menu. The usual port is 4455. |
| SCENE changes, but the picture does not. | SCENE only looks through the list. | Push TAKE. |
<!-- /made:manual -->

## How it runs

- Face: `web/index.ts` (`bucket`, `mount`), `web/api.ts`, `web/encode.css`. Reads `/api/x-encoder`,
  `/api/x-monitor-out`, `/api/x-record` each 500 ms while the bucket shows; POSTs on a press only. The SOURCE and
  SCENE rings browse; TAKE sends.
- Tap: `Ward-Beck-Audio-Tap/apps/x-encode` (crate `wbs-x-encode`), plugins `x-encoder`, `x-monitor-out`,
  `x-record`. Every control an IS-12 parameter, every lamp an IS-07 tally.
- Addresses: `WBS_MXL_SRT_GATEWAY_URL`, `WBS_MXL_WEBRTC_MONITOR_URL`, `WBS_MXL_WEBRTC_MONITOR_NMOS_URL`,
  `WBS_OBS_WEBSOCKET_URL`; secrets `WBS_SRT_PASSPHRASE`, `WBS_OBS_PASSWORD` (or POSTed). Secrets are never returned.
- Why obs-websocket: the Ward-Beck OBS plugin moves audio only; it has no record control.
- The controls follow SPOG `encoder` and `obs-recorder`; none of their graphics.

## Tests

`cargo test -p wbs-x-encode` (mock gateway, monitor, NMOS node and OBS).

## PAUSE

OBS cannot pause while its Recording Quality is "Same as stream" (its default): it answers the request and records on.
The Tap reads the record state back after PAUSE; when OBS did not pause, X757 shows OBS DID NOT PAUSE (also
`x-record/fault`) until a key that works, or until OBS is paused or stopped.
