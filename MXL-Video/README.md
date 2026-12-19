<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# MXL VIDEO: the audio guys' take on video

Fourteen buckets of video control, under the MXL umbrella only (the MXL look, and Like.audio, where they open first).
Each folder is one bucket: `web/index.ts` (its face, X7xx modules) and a Tap plugin in
`Ward-Beck-Audio-Tap/apps/x-<bucket>` that drives the MXL functions over their own APIs (VISCA, FlowXer, NMOS IS-05,
HTTP, TSL, obs-websocket). Control only: no picture is drawn here. Issues: XTM #185 (umbrella) to #206.

## Shaped by the Like.audio SPOG (Single Pane of Glass)
[SPOG](https://github.com/LikeDotAudio/APK.softapp.SPOG) is Like.audio's own Single Pane of Glass: one screen from which
a whole broadcast plant is run (cameras, switcher, routing, replay, graphics, tally, lighting, intercom). It has shaped
this project more than any other single source. Its *idea* is the XTM's idea: every control a facility needs, on one
pane, in one language of keys, lamps and knobs. Its *catalogue* is the XTM's checklist for MXL VIDEO: each of the
fourteen video buckets (the folders here) is one SPOG module's controls, rebuilt as Ward-Beck modules over the MXL functions:

| Bucket | From SPOG |
|---|---|
| PTZ, CCU | camera-control (joystick, lens, presets; the RCP's iris, shutter, RGB gain and black) |
| VISION MIXER | the switcher (bus rows, T-bar, keyers, DSK, AUX, macros) |
| VIDEO ROUTER | routing-core (take, salvos, destinations, schedule) |
| MULTIVIEWER, TALLY | multi-viewer and the signaling editor (layouts, UMDs, TSL) |
| REPLAY / ISO | iso-recorder (angle, speed, position, mark, to air; ISO lanes) |
| GATEWAYS | the stagebox-input, intercom and IFB editors |
| CONDITIONING | signal-conditioner |
| TEST SIGNALS | the TSG's 18 pattern names |
| GRAPHICS | graphics-engine (CG, clock, prompter) |
| ENCODE | encoder and obs-recorder |
| VIDEO MEASURE | meter-input (luma, edit tempo) |
| LIGHTING | the lighting editor (scenes, cues) and the floors of its WYSIWYG |

Before video, SPOG had already given the XTM its UP/DOWN TIMER (after SPOG's dual timer), and the Like.audio look
(three APK knobs, two buckets, the micro POD-22) is where the video buckets open first. The rule kept throughout:
**SPOG gave the elements of control, never its graphics.** Every face is drawn in the Ward-Beck module language
(docs/DESIGN.md); SPOG's pictures, layouts and artwork were not taken.

Each bucket's README says which SPOG module it follows and what it took (control elements, or only names, as the TSG
patterns). SPOG belongs to Like.audio (LikeDotAudio); this folder is Apache-2.0, © 2016 Tony Kuzub.
