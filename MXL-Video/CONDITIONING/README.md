# CONDITIONING — MXL VIDEO BUCKET

Make remote video house-ready (XTM#200, umbrella XTM#185), under the MXL look only. Control only — no picture.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X725 Frame Sync
- X726 Colour Correct
- X727 Frame Rate
- X728 Scaler
- X729 Dynamic Range

### X725 Frame Sync

#### What it is for

The X725 delays and levels one incoming video feed. Use it for a remote feed that arrives early, or that has the wrong gain, black or colour.

#### How it works

The module sends its settings to one channel of the mxl-color-corrector. The corrector reads the feed from MXL (Media eXchange Layer) and writes a new flow. The gain and the colour change at once. DELAY changes only when the corrector starts again. The corrector has no control for REFERENCE and HUE, so the Tap holds those values.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the name of the unit, 8 characters maximum. Push it to type a new one. |
| 2 | **State** | Shows RUNNING, WHOLE GRAIN, HOLDING, NO SIGNAL, UNSUPPORTED, WAITING or NO CHANNEL. |
| 3 | **BYPASS** | When lit, the feed goes through with no correction. |
| 4 | **REFERENCE** | HOUSE, INPUT or FREE RUN. The control is off, because this corrector has no reference. |
| 5 | **DELAY** | Sets the delay from 0 to 1000 ms. It starts at 0. WAITS shows until the corrector starts again. The delay is always full frames. |
| 6 | **GAIN** | Sets the video gain from 50 to 150 %. It starts at 100 %. |
| 7 | **BLACK** | Sets the black level from −50 to +50 %. It starts at 0. |
| 8 | **SAT** | Sets the colour saturation from 0 to 200 %. It starts at 100 %. |
| 9 | **HUE** | Shows a hue from −180 to +180°. The Tap holds it, and the picture does not change. |
| 10 | **Bottom screw** | Opens and closes the settings of the unit. |
| 11 | **CC CHANNEL** | Under the bottom screw. The channel of the corrector that this unit controls, 1 to 16. |

#### How to level a remote feed

1. Make sure that the state screen shows RUNNING.
2. Put BYPASS out.
3. Turn BLACK until the dark parts are correct.
4. Turn GAIN until the whites are correct.
5. Turn SAT until the colour is correct.
6. Push BYPASS to compare, then push it again.

**Result:** The feed has the same brightness and colour as the local pictures.

#### How to delay a feed that is early

1. Turn DELAY to the time that you need.
2. Read the number of frames that the screen shows.
3. Go to the X727 and push APPLY two times when the feed is not on air.
4. Wait until WAITS is gone.

**Result:** The picture arrives later by the time that you set.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| DELAY turns, but the picture is not later. | The corrector reads the delay only when it starts. | Push APPLY two times on the X727. The picture stops for a short time. |
| The state screen shows NO SIGNAL. | No feed arrives on the channel of this unit. | Route the feed to the corrector, or set the correct CC CHANNEL. |
| The state screen shows an alarm such as NO CORRECTOR. | The mxl-color-corrector does not answer at its address. | Start the corrector. Make sure that the address under the bottom screw of the X727 is correct. |

#### Good to know

- The two units control channels 1 and 2 at first.

### X726 Colour Correct

#### What it is for

The X726 corrects the gain, black level and saturation of a flow, and keeps its levels legal. Use it on a picture that must go to air inside the limits.

#### How it works

The module sends its settings to one channel of the mxl-color-corrector. The corrector makes a new flow, and the source flow does not change. CLIP limits the levels of the output. GAMUT CLIP limits the red, green and blue levels.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the name of the unit, 8 characters maximum. Push it to type a new one. |
| 2 | **State** | Shows what the corrector does on this channel, such as RUNNING or NO SIGNAL. |
| 3 | **BYPASS** | When lit, the picture goes through with no correction. |
| 4 | **GAMUT CLIP** | Keeps red, green and blue inside their range. |
| 5 | **CLIP** | LEGAL keeps luma at 64 to 940 and colour at 64 to 960. EXTENDED keeps both at 4 to 1019. OFF does not clip. |
| 6 | **GAIN** | Sets the gain from 0 to 200 %. It starts at 100 %. |
| 7 | **PEDESTAL** | Sets the black level from −100 to +100 %. It starts at 0. |
| 8 | **SATURATION** | Sets the colour saturation from 0 to 200 %. It starts at 100 %. |
| 9 | **SIMD** | The processor instructions that the corrector uses, only on the first unit. AUTO is the usual choice. It changes when the corrector starts again. |
| 10 | **Bottom screw** | Opens and closes the settings of the unit. |
| 11 | **CC CHANNEL** | Under the bottom screw. The channel of the corrector that this unit controls, 1 to 16. |

#### How to make a picture legal for air

1. Set CLIP to LEGAL.
2. Push GAMUT CLIP until it is lit.
3. Measure the corrected flow with the X775.
4. Turn GAIN down if LEGAL on the X775 shows many samples above the limit.

**Result:** The levels of the output stay inside the legal range.

#### How to compare the picture before and after

1. Look at the corrected flow on a monitor.
2. Push BYPASS and look at the picture.
3. Push BYPASS again to put it out.

**Result:** You see how much the correction changes.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The bright parts look flat. | GAIN is too high, and CLIP cuts the whites. | Turn GAIN down until you see detail in the whites. |
| The knobs turn, but the picture does not change. | BYPASS is lit, or you look at the source flow. | Put BYPASS out. Pick the output flow of the corrector on the monitor. |
| The state screen shows an alarm such as NO CORRECTOR. | The mxl-color-corrector does not answer at its address. | Start the corrector. Make sure that the address under the bottom screw of the X727 is correct. |

#### Good to know

- The two units control channels 3 and 4 at first.
- A double-click on a knob sets it back.

### X727 Frame Rate

#### What it is for

The X727 changes the frame rate of a 1080p or 1080i flow. Use it when a feed has the frame rate of a different country. It also restarts the functions of this bucket.

#### How it works

The module controls the mxl-frame-rate-converter. The mode MOTION calculates new pictures between the real ones. The converter reads TARGET RATE and DELAY only at its start, so these settings show WAITS until you push APPLY. An interlaced input also becomes progressive.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the name of the unit, 8 characters maximum. Push it to type a new one. |
| 2 | **State** | Shows the conversion that runs, or an alarm. |
| 3 | **TARGET RATE** | The output rate, from 23.98 to 60 pictures a second. It starts at 50 P. The screen is green when the converter runs at this rate. |
| 4 | **MOTION, BLEND and NEAREST** | Pick how the new pictures are made: calculated movement, a mix of two pictures, or the nearest picture. The change is immediate. |
| 5 | **DEINT** | Lights when the converter makes progressive pictures from an interlaced input. |
| 6 | **GPU** | Lights when the converter uses a graphics processor. Without one, MOTION blends instead. |
| 7 | **RESTART** | Lights when a setting waits for a restart. |
| 8 | **APPLY** | Restarts the functions that have a setting that waits. Push it two times in 4 s. It shows CONFIRM, then APPLYING. |
| 9 | **DELAY** | Sets the time through the converter, from 40 to 200 ms. It starts at 50 ms. It changes at the restart. |
| 10 | **Bottom screw** | Opens and closes the settings. |
| 11 | **COLOUR CORRECTOR** | Under the bottom screw. The address of the mxl-color-corrector. The usual port is 8140. |
| 12 | **FRAME RATE CONVERTER** | Under the bottom screw. The address of the mxl-frame-rate-converter. The usual port is 8200. |
| 13 | **READ OFFSET** | Under the bottom screw. Shows the delay of the frame syncs in frames. |
| 14 | **RESEND** | Under the bottom screw. Sends the settings of each unit again, after a function had a restart. |

#### How to change a feed to the house rate

1. Pick the house rate at TARGET RATE.
2. Push MOTION for sport and camera movement.
3. Look at the RESTART lamp.
4. Make sure that the feed is not on air.
5. Push APPLY, then push it again while it shows CONFIRM.
6. Wait until the RESTART lamp is dark.

**Result:** The state screen shows the new rate, and TARGET RATE is green.

#### How to remove marks from moving objects

1. Look at the converted picture during fast movement.
2. Push BLEND if MOTION leaves marks round objects.
3. Push NEAREST if a mix of two pictures is not acceptable.

**Result:** The picture has no torn edges.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| TARGET RATE is red, and the output keeps the old rate. | The new rate waits for a restart. | Push APPLY two times when the feed is not on air. |
| APPLY is dead. | Nothing waits, or this computer has no restart program. | If RESTART is lit, ask the engineer to restart the converter by hand. |
| MOTION looks the same as BLEND. | The GPU lamp is dark. The converter blends when it has no graphics processor. | Install the Audio Tap again and choose the line motion in its list (or use --with motion). This needs an NVIDIA graphics processor of the RTX 20 series or newer and the NVIDIA Container Toolkit. An older graphics processor, such as a GTX 10 series, cannot do MOTION. |
| The state screen shows NO CONVERTER. | The mxl-frame-rate-converter does not answer. | Start it, and make sure that its address under the bottom screw is correct. |

#### Good to know

- APPLY stops the picture for a short time. The restart also affects the frame syncs when their settings wait.

### X728 Scaler

#### What it is for

The X728 cuts a part out of a picture and scales it to a new size. Use it to make a vertical or square picture for social media, or to change the raster of a feed.

#### How it works

The Tap itself does this work. It reads one video flow, cuts the crop, scales it, and writes a new flow. RATE and SCAN can also change the frame rate and make the output interlaced. The knobs work in pixels of the input.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **State** | Shows NO TAP, BYPASSED, STARTING, RUNNING, or the delay in ms. |
| 2 | **ENGAGE** | Starts or stops the scaler. When it is lit, the new flow exists. |
| 3 | **RATIO** | The shape of the crop: 16:9, 9:16, 4:5, 1:1 or FREE. It starts at 16:9. |
| 4 | **RASTER** | The size of the output: AS INPUT, HD 1080, HD 720, UHD, VERTICAL, PORTRAIT or SQUARE. |
| 5 | **RATE** | The rate of the output: AS INPUT, or 23.98 to 60. With INTERLACED it is the number of fields a second. |
| 6 | **SCAN** | AS INPUT, PROGRESSIVE or INTERLACED. INTERLACED needs a rate of 50 or 59.94. |
| 7 | **X** | Moves the crop to the left or right, in pixels. |
| 8 | **Y** | Moves the crop up or down, in pixels. |
| 9 | **WIDTH** | Sets the width of the crop in pixels. RATIO then goes to FREE. |
| 10 | **HEIGHT** | Sets the height of the crop in pixels. RATIO then goes to FREE. |
| 11 | **PRESET 1 to 6** | Bring back a stored setting. A lit key holds one. The two scalers use the same presets. |
| 12 | **STORE** | Arms the store. The next preset key keeps the crop, raster, rate and scan. |
| 13 | **Bottom screw** | Opens and closes the INPUT ring. |
| 14 | **INPUT** | Under the bottom screw. The video flow that the scaler takes. |

#### How to make a vertical picture for a telephone

1. Push the bottom screw and pick the flow at INPUT.
2. Set RATIO to 9:16.
3. Set RASTER to VERTICAL.
4. Push ENGAGE.
5. Turn X until the person is in the middle of the crop.

**Result:** A new vertical flow is available to each source list.

#### How to store a crop for the next programme

1. Set the crop, the raster, the rate and the scan.
2. Push STORE.
3. Push a preset key.
4. Push the same key later to bring the setting back.

**Result:** One push brings the crop back on each of the two units.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The knobs do not turn. | The unit has no input. | Push the bottom screw and pick a flow at INPUT. |
| The state shows INTERLACED NEEDS 50 OR 59.94. | SCAN is INTERLACED, but RATE is a different rate. | Set RATE to 50 or 59.94. |
| The sound is early after the scaler. | The scaler adds a delay to the picture. | Set GANGED DELAY to follow ALIGNMENT 2, and pass the sound through it. |

#### Good to know

- A stored preset does not keep the input.

### X729 Dynamic Range

#### What it is for

The X729 converts a picture between HDR (High Dynamic Range) and SDR (Standard Dynamic Range). Use it when a source and the programme do not have the same dynamic range.

#### How it works

The Tap reads one flow and writes a new one. It uses a table that follows a report of the ITU (International Telecommunication Union). The label of the flow says what the input is. If the input does not fit DIRECTION, the picture goes through with no change and WARN lights.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **State** | Shows OFF, STARTING, RUNNING, BYPASSED, or the delay in ms. |
| 2 | **CONV** | Lights while the unit converts. |
| 3 | **ENGAGE** | Starts or stops the converter. |
| 4 | **WARN** | Lights when the input does not fit DIRECTION. |
| 5 | **DIRECTION** | HDR to SDR, SDR to PQ (Perceptual Quantizer) or SDR to HLG (Hybrid Log-Gamma). It starts at HDR to SDR. |
| 6 | **TABLE** | BT.2390 bends the bright parts softly. BT.2408 uses a fixed scale. It starts at BT.2390. |
| 7 | **GAIN** | Changes the light before the conversion, from −12 to +12 dB in steps of 0.5 dB. It starts at 0. |
| 8 | **KNEE** | Sets where BT.2390 starts to bend the bright parts, from 0.5 to 2. A higher value starts lower. The start value is 0.5. |
| 9 | **PEAK** | Tells the unit the peak light of the HDR input, from 400 to 4000 cd/m². It starts at 1000. |
| 10 | **PRESET 1 to 6** | Bring back a stored setting. A lit key holds one. The two units use the same presets. |
| 11 | **STORE** | Arms the store. The next preset key keeps the setting. |
| 12 | **Bottom screw** | Opens and closes the INPUT ring. |
| 13 | **INPUT** | Under the bottom screw. The video flow that the unit takes. |

#### How to put an HDR camera into an SDR programme

1. Push the bottom screw and pick the camera at INPUT.
2. Set DIRECTION to HDR to SDR.
3. Set PEAK to the peak light of the camera.
4. Push ENGAGE.
5. Turn GAIN until the skin has the correct brightness.
6. Turn KNEE until you see detail in the bright parts.

**Result:** CONV is lit, and the new SDR flow is available to each source list.

#### How to make an HLG picture from an SDR source

1. Pick the SDR source at INPUT.
2. Set DIRECTION to SDR to HLG.
3. Set TABLE to BT.2408.
4. Push ENGAGE.
5. Make sure that CONV is lit and WARN is dark.

**Result:** The new flow has the HLG label.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| WARN is lit, and the state shows BYPASSED. | The input is already converted, has a different HDR type, or has no known label. | Pick the correct DIRECTION, or correct the label at the source. |
| The bright parts are flat white. | PEAK is lower than the real peak of the input, or GAIN is too high. | Set PEAK to the value of the camera, and turn GAIN down. |
| ENGAGE is lit, but there is no output. | The input flow is gone. | Start the source again, or pick a different flow at INPUT. |

#### Good to know

- The input must be a progressive flow.
- The unit runs on Linux and macOS.
<!-- /made:manual -->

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
