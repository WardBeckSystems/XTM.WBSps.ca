# CONDITIONING — MXL VIDEO BUCKET

Make remote video house-ready (XTM#200, umbrella XTM#185), under the MXL look only. Control only — no picture.

## The bucket (ten wide)

| Model | Module | Controls | Drives |
|---|---|---|---|
| X725 | FRAME SYNC 1, 2 (2 units each) | BYPASS, REFERENCE ring, DELAY (orange), GAIN + SAT (Elma double wing), BLACK, HUE; bottom screw: corrector channel | mxl-color-corrector, channels 1-2 |
| X726 | COLOUR CORRECT 1, 2 (2 units each) | BYPASS, GAMUT CLIP, CLIP ring, GAIN + SATURATION (double wing), PEDESTAL; SIMD ring on the first; bottom screw: channel | mxl-color-corrector, channels 3-4 |
| X727 | FRAME RATE (2 units) | TARGET RATE ring, MOTION / BLEND / NEAREST, DELAY (orange); lamps DEINT, GPU, RESTART; APPLY (push twice); bottom screw: both functions' addresses, RESEND | mxl-frame-rate-converter |
| X728 | SCALER 1, 2 (2 units each) | RATIO (16:9, 9:16, 4:5, 1:1, FREE), output RASTER, frame RATE and SCAN (progressive or interlaced) rings (the INPUT ring is behind the bottom screw); X, Y, WIDTH, HEIGHT; ENGAGE; presets 1-6 (STORE, then a number). The Tap runs it as a GStreamer program; needs `gst-launch-1.0`, the MXL GStreamer plugin and libmxl; v210 input, progressive or interlaced | the Tap's own (`/api/conditioning/scaler`) |
| X729 | DYNAMIC RANGE 1, 2 (2 units each) | DIRECTION (HDR to SDR, SDR to PQ, SDR to HLG) and TABLE (BT.2390 roll-off, BT.2408 direct) rings; GAIN, KNEE, source PEAK; ENGAGE; lamps CONV, WARN; presets 1-6; the INPUT ring is behind the bottom screw. A process of the Tap reads and writes the grains with libmxl (Linux and macOS); progressive v210 input | the Tap's own (`/api/conditioning/dynamic_range`) |

X728 is reserved and unused.

## How

The Tap plugin (`Ward-Beck-Audio-Tap/apps/x-conditioning`, crate `wbs-x-conditioning`, plugin `conditioning`):

- FRAME SYNC → `PATCH {cc}/api/v1/channels/{ch}/controls` `{bypass, gain, pedestal = BLACK, saturation = SAT}`;
  DELAY → the corrector's `CC_READ_OFFSET_GRAINS` at its next start (`read_offset_grains`); REFERENCE and HUE held.
- COLOUR CORRECT → the same PATCH with `{bypass, gain, pedestal, saturation, rgb_clip, clip}`.
- FRAME RATE → `PUT {frc}/api/v1/config` `{"FRC_MODE"}` (at once), `{"FRC_OUTPUT_RATE"}`, `{"FRC_DELAY_MS"}` (at its
  restart: RESTART lamp).
- What is read only at a start (DELAY, SIMD, TARGET RATE, the converter's DELAY) says WAITS beside the control. APPLY,
  pushed twice, runs the installer's program (`WBS_CONDITIONING_APPLY`, the Tap's `linux/conditioning/apply.sh`) for
  each function that waits; without one the key is dead and says why. REFERENCE and HUE are held: they take no input.
- A poll every 2 s reads `GET {cc}/api/v1/channels`, `{cc}/api/v1/status` (simd) and `{frc}/api/v1/status`; GET
  /api/conditioning never reaches a function.

Faults are the yellow dot alarm on the unit's label: NO CORRECTOR / NO CONVERTER, NO CHANNEL, NO SIGNAL,
FORMAT MISMATCH, or the function's own error text.

## API

- `GET /api/conditioning` → `{fs: [{unit, grains, live?, fault}], cc: [{unit, live?, fault}], frc: {unit, live?, restart,
  fault}, links, cc_up, frc_up, simd_running, read_offset_grains, cc_restart, applying, apply_fault, apply_available}`
- `GET` / `POST /api/conditioning/scaler` → the scaler: `{"unit": "sc1", "set": {"input": "<flow id>", "ratio": "9:16", "raster": "1080x1920", "rate": "50/1", "engaged": true}}`, `{"unit": "sc1", "store": 1}`, `{"unit": "sc1", "recall": 1}`
- `GET` / `POST /api/conditioning/dynamic_range` → the converter: `{"unit": "dr1", "set": {"input": "<flow id>", "direction": "SDR>PQ", "table": "BT.2390", "gain": 0, "knee": 0.5, "peak": 1000, "engaged": true}}`, `store` and `recall` as for the scaler
- `POST /api/conditioning` → `{"unit": "fs1", "set": {"gain": 104}}` (units `fs1 fs2 cc1 cc2 frc`), `{"unit": "cc2", "name": "TRUCK"}`,
  `{"links": {"cc": "http://10.0.0.5:8140", "frc": "…", "simd": "avx2"}}`, `{"resend": true}`,
  `{"apply": true}`
- Parameters: `conditioning/<unit>/<control>`, `conditioning/frc/restart` (read only), `conditioning/simd`.

## Files

`web/index.ts` (`bucket = { id: 'conditioning', title: 'CONDITIONING', order: 70 }`, `mount(stage)`), `web/knob.ts`,
`web/conditioning.css`, `web/api-types.ts` (generated from `apps/x-conditioning/schema/`), `module.json`,
`INTEGRATION.md`.

## Test

```sh
cd Ward-Beck-Audio-Tap && cargo test -p wbs-x-conditioning   # 14 tests: mappings, mock corrector + converter, schemas
cargo test -p wbs-x-conditioning real -- --ignored   # running colour corrector 1.2.5 and frame rate converter 1.0.0: WBS_REAL_CC_URL, WBS_REAL_FRC_URL
```

Licences: the mxl-color-corrector and the mxl-frame-rate-converter are MIT and run as their own containers, driven
over HTTP only (never linked). SPOG's signal-conditioner gave the control elements only.
