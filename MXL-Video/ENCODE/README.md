<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# ENCODE — MXL VIDEO bucket

Out to the world (XTM #204, umbrella #185). Control only: no picture. Shown in the MXL look, MXL VIDEO ▸ ENCODE.

| Model | Module | Controls | Far end |
|---|---|---|---|
| X755 | ENCODER | DESTINATION ring, PRIMARY / SECOND, AUTO + orange FAILOVER knob, DRM (SRT AES-256), ON AIR, EGRESS Mbit/s, CONNECTED lamp | mxl-srt-gateway HTTP (`:8120`) |
| X756 | MONITOR OUT | CHANNEL ring 1–4, SOURCE ring (MXL flows) + TAKE, VIDEO / AUDIO legs with lamps and OFF | mxl-webrtc-monitor (`:8100`; its receivers from `/api/v1/nmos`) and its NMOS node by IS-05 (`:3242`) |
| X757 | RECORD DESTINATION | REC, PAUSE, STOP, record TIME, SCENE ring + TAKE | OBS Studio by obs-websocket v5 (`ws://127.0.0.1:4455`) |

X758 is kept free for this bucket.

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
