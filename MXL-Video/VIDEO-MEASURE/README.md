<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# VIDEO MEASURE BUCKET (MXL VIDEO)

Numbers, not pictures ([XTM.WBSps.ca#205](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/205), umbrella
[#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Shown only in the MXL look, under the VIDEO
drop-up (bucket id `vmeasure`, order 130). No scope trace and no picture: the scope keeps its own.

| Model | Module | Controls and readouts | Drives |
|---|---|---|---|
| X775 (2 wide) | VIDEO INPUT METER | SOURCE ring, INPUT (state / format), SENS ring, RESET; AVG LUMA %, LOW · HIGH, EDITS, EDIT TEMPO (cuts a minute), LEGAL (below / above, %) | an mxl-scopes: its Prometheus `/metrics` read each 200 ms, its receiver routed over NMOS IS-05 |
| X776 | SCOPE SETUP | SOURCE ring, MODE ring (luma, YCbCr / RGB / YRGB parades, overlays, vectorscope), SPLIT, STATE | an mxl-scopes: `PATCH /api/v1/scope`, IS-05 |

Each module's bottom screw opens its settings: the address of its mxl-scopes (defaults: meter `127.0.0.1:8171`,
scope `127.0.0.1:8170`). The SOURCE list is the video flows of this machine's MXL domains.

EDITS: a jump of the scope's mean luma of at least SENS % between two reads (200 ms) is a cut, with a 0.4 s hold-off;
EDIT TEMPO is cuts a minute over the last 40 (SPOG meter-input). SPOG diffs a whole histogram in the browser; the Tap
has only the mean, so a cut between two shots of the same brightness is not counted.

## Engine

`Ward-Beck-Audio-Tap/apps/x-vmeasure` (crate `wbs-x-vmeasure`, plugin `vmeasure`): `GET/POST /api/vmeasure`; bases and
SENS in `vmeasure.json` beside the Tap log. Every control and readout is an IS-12 parameter (`vmeasure/meter/*`,
`vmeasure/scope/*`).

## Licences

[mxl-scopes](https://github.com/LeeO86/mxl-scopes) is MIT and runs as its own container; the Tap only calls its HTTP
API, its metrics and its NMOS Connection API. Control elements after SPOG (LikeDotAudio, ours) meter-input.

## Test

`cargo test -p wbs-x-vmeasure` in Ward-Beck-Audio-Tap (a Prometheus parser test and a mock mxl-scopes on a free port:
metrics, IS-05 route, mode / split).
