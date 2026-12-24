# CCU — MXL VIDEO BUCKET

Camera shading for eight cameras: the RCP side of SPOG's camera-control, under the MXL look only (XTM#194, umbrella
XTM#185). Control only — no picture, no preview, no scope: the camera and the MXL function keep their own pictures.

## The bucket (ten wide)

Two RCPs, A and B, five units each; each paints the camera its CAM ring picks.

| Model | Module | Controls |
|---|---|---|
| X720 | CCU MASTER (2 units) | CAM ring, the camera's yellow label, IRIS, SHUTTER (orange: a time), GAMMA, M.BLACK, M.GAIN (Elma double wing) |
| X721 | RGB GAIN | R, G, B gain (Elma double wing), AUTO WB |
| X722 | RGB BLACK | R, G, B black |
| X723 | CCU FUNCTIONS | BARS, GAMUT CLIP, SAT (double wing), SCENE 1-4 + STORE; the bottom screw: VISCA address, camera model, colour-corrector address and channel, RESEND |

## Where a control goes

The Tap plugin (`Ward-Beck-Audio-Tap/apps/x-ccu`, crate `wbs-x-ccu`, plugin `ccu`) sends each value to the camera's
head over VISCA where the camera has that control, else onto the camera's MXL flow through the
[mxl-color-corrector](https://github.com/LeeO86/mxl-color-corrector) (MIT; its own container; `PATCH
/api/v1/channels/{n}/controls`), else holds it (the knob is dimmed). Table: `apps/x-ccu/src/route.rs`.

| Control | VISCA (first) | colour corrector (else) |
|---|---|---|
| IRIS, SHUTTER | iris, shutter (AE manual first) | — |
| M.GAIN | gain | `gain` = 100 + M.GAIN |
| M.BLACK | — | `pedestal` |
| R / B GAIN | R / B gain (WB manual first) | `white.r` / `white.b` |
| G GAIN | — | `white.g` |
| R / G / B BLACK | — | `black.r/g/b` |
| SAT | colour gain | `saturation` |
| GAMUT CLIP | — | `rgb_clip` |
| GAMMA, BARS | held | held |
| AUTO WB | one-push WB | — |

## Camera models

The bottom screw of FUNCTIONS names each camera's model. With `STANDARD` the table above holds. A named model sends the
commands of its maker's command list (`apps/x-ccu/src/head.rs`):

| Model | At the camera (VISCA) | Not in its command list (colour corrector, else held) |
|---|---|---|
| BRC-X400 | IRIS, SHUTTER, M.GAIN, M.BLACK, GAMMA, R / B GAIN, SAT, BARS, AUTO WB | G GAIN, R / G / B BLACK, GAMUT CLIP |
| BRC-X1000 | as BRC-X400 without BARS | BARS, G GAIN, R / G / B BLACK, GAMUT CLIP |
| ILME-FR7 | M.BLACK, R / B BLACK, R / B GAIN, BARS, AUTO WB (WB SET into Memory A) | IRIS, SHUTTER, M.GAIN, GAMMA, SAT, G GAIN, G BLACK, GAMUT CLIP |

On a BRC model M.GAIN 0 is 0 dB. SHUTTER uses the 59.94 Hz positions of the lists. No model was tried on a camera.

## API

- `GET /api/ccu` → `{rcps: [{id, cam}], cams: [{n, name, paint, link, scenes, via, fault}]}`
- `POST /api/ccu` → `{"cam": 1, "set": {"iris": 60}}`, `{"cam": 1, "auto_wb": true}`, `{"cam": 1, "scene": 2, "store": true}`,
  `{"cam": 1, "name": "WIDE"}`, `{"cam": 1, "link": {"visca": "10.0.0.20:52381", "cc": "http://127.0.0.1:8140", "cc_channel": 1}}`,
  `{"cam": 1, "link": {"model": "sony-brc-x400"}}`,
  `{"rcp": "A", "pick": 3}`, `{"cam": 1, "resend": true}`
- Parameters (IS-12, IS-07, LOGIC): `ccu/<cam>/<control>`, `ccu/<cam>/auto_wb`, `ccu/<cam>/scene/<s>/recall|store`,
  `ccu/<cam>/name`, `ccu/rcp/<a|b>/cam` (194 in all).

## Files

- `web/index.ts` the face (`bucket = { id: 'ccu', title: 'CCU', order: 20 }`, `mount(stage)`), `web/knob.ts` the
  knobs, `web/ccu.css`, `web/api-types.ts` (generated from `apps/x-ccu/schema/`).
- `module.json` the four modules' cards. `INTEGRATION.md` the lines for the shared files.

## Test

```sh
cd Ward-Beck-Audio-Tap && cargo test -p wbs-x-ccu        # 26 tests: VISCA bytes, routes, a mock corrector, schemas
```

Licences: the XTM and the Tap are Apache-2.0; the mxl-color-corrector is MIT and is only driven over HTTP (never
linked). SPOG (LikeDotAudio, ours) gave the control elements only.
