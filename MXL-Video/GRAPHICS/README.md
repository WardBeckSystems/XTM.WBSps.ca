<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# GRAPHICS BUCKET (MXL VIDEO)

Graphics on air, driven as keys ([XTM.WBSps.ca#202](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/202),
umbrella [#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Shown only in the MXL look, under the
VIDEO drop-up (bucket id `gfx`, order 100). Control only: the face has no picture.

| Model | Module | Controls | Drives |
|---|---|---|---|
| X770 (2 wide) | CG | TEMPLATE ring, LAYER ring 1-8, FIELD ring, field TEXT (yellow dots, dot keyboard), TAKE / NEXT / CLEAR, ON AIR lamp, STATE | an mxl-browser-source in mode `ograf`: the OGraf Server API (load, playAction, updateAction, stopAction, clear) |
| X771 | CLOCK / TIMER GFX | FACE, ZONE, STYLE rings, TIMER A / B RUN, PAGE + lamp, SHOWS readout | an mxl-browser-source showing the Tap's page `/api/gfx/page/clock`, fed by `/api/clocks` and `/api/timer` |
| X772 (2 wide) | PROMPTER | SCRIPT ring + NAME (yellow) + NEW, SIZE ring, SPEED (orange knob), PLAY, MIRROR, UPPER, HOME, LINE readout, PAGE + lamp | an mxl-browser-source showing the Tap's page `/api/gfx/page/prompter` (to the talent's monitor flow) |

X773 is reserved and unused. Each module's bottom screw opens its settings: the browser source's address and, for the
pages, the address the browser source loads this Tap from.

- TAKE: not on the layer yet → the source goes to mode `ograf`, the graphic loads with the typed fields and plays;
  on air → the fields are updated (`updateAction`); stopped → updated and played again.
- CLEAR: on air → `stopAction` (animates off); pressed again → the layer is cleared.
- TIMER A / B RUN set the Tap parameters `timer/a/running`, `timer/b/running` (the UP/DOWN TIMER, Timer.WBSps.ca).
- The prompter's read is kept in the Tap (position at 1080 lines, SPEED in px/s); the page only draws it.

## Engine

`Ward-Beck-Audio-Tap/apps/x-gfx` (crate `wbs-x-gfx`, plugin `gfx`): `GET/POST /api/gfx`, `GET /api/gfx/script`,
`GET /api/gfx/page/{clock,prompter}`; settings and scripts in `gfx.json` beside the Tap log. Every control is an
IS-12 parameter (`gfx/cg/*`, `gfx/clock/*`, `gfx/prompter/*`). Script text comes over the API
(`POST /api/gfx {"prompter": {"text": "…"}}`).

## Licences

[mxl-browser-source](https://github.com/LeeO86/mxl-browser-source) is MIT and runs as its own container; the Tap only
calls its HTTP API, no code is copied or linked. Control elements after SPOG (LikeDotAudio, ours): graphics-engine,
clock, timer, chronos, prompter; none of their drawing.

## Test

`cargo test -p wbs-x-gfx` in Ward-Beck-Audio-Tap (a mock browser source on a free port: library, layer state machine,
mode, navigation).
