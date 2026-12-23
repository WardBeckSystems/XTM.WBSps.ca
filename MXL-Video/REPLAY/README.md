<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# REPLAY / ISO — MXL VIDEO bucket

Instant replay and ISO record as keys, a lever and lamps (XTM #198, umbrella #185). Control only: no picture.
Shown in the MXL look, MXL VIDEO ▸ REPLAY / ISO.

| Model | Module | Controls |
|---|---|---|
| X750 | REPLAY CONTROL (2 wide) | LSM channel ring, ANGLE (one key per camera), SPEED 25/50/75/100, POSITION lever (top = live, bottom = WINDOW s back), orange WINDOW knob, MARK IN/OUT, PLAY, LIVE, TO AIR |
| X751 | ISO RECORD | REC per camera (red), its yellow name and frames lamp, REC ALL, STOP ALL, DISK LEFT, RESTART lamp |
| X752 | CLIPS / PLAYLIST | CLIP ring, MAKE, SHOT, ADD (to list); PLAYLIST ring, CUE, PLAY, NEXT; time LEFT |

X753 is kept free for this bucket.

## How it runs

- Face: `web/index.ts` (`bucket`, `mount`), `web/api.ts`, `web/replay.css`. Reads `/api/x-replay`, `/api/x-iso`,
  `/api/x-clips` each 500 ms while the bucket shows; POSTs on a press only.
- Tap: `Ward-Beck-Audio-Tap/apps/x-replay` (crate `wbs-x-replay`), three plugins `x-replay`, `x-iso`, `x-clips`.
  Every control is an IS-12 parameter, every lamp (bool) an IS-07 tally.
- Far end: [mxl-replay](https://github.com/LeeO86/mxl-replay) (GPL-3.0) as its own process, spoken to over its HTTP
  API only (default `http://127.0.0.1:8150`; `WBS_MXL_REPLAY_URL` or `POST /api/x-replay {"url": …}`). None of its
  code is copied, linked or translated.
- The controls follow SPOG `iso-recorder` (replay angle / speed / position / mark / play / to air; ISO lanes; RECORD
  ALL; disk); none of its graphics.

## Tests

`cargo test -p wbs-x-replay` (mock HTTP far end; 10 tests). Against a running mxl-replay 1.9.1:
`WBS_REAL_REPLAY_URL=http://… cargo test -p wbs-x-replay real -- --ignored`.

A REC key takes effect when mxl-replay next starts (the RESTART lamp says so). DISK LEFT is worked out from the free
bytes and the write rate of the far end's `/metrics`.
