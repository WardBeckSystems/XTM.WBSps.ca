# CCU — MXL VIDEO BUCKET

Camera shading for eight cameras: the RCP side of SPOG's camera-control, under the MXL look only (XTM#194, umbrella
XTM#185). Control only — no picture, no preview, no scope: the camera and the MXL function keep their own pictures.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X720 CCU Master
- X721 CCU RGB Gain
- X722 CCU RGB Black
- X723 CCU Functions

### X720 CCU Master

#### What it is for

The X720 picks the camera of its panel and sets the exposure and the master levels. Use it to match the brightness of the cameras.

#### How it works

The CCU (Camera Control Unit) bucket has eight cameras and two panels. Each panel paints one camera, and the X721, X722 and X723 beside it follow the same choice. The Tap sends a control to the camera with VISCA (Video System Control Architecture) when the camera takes it. If not, it sends the control to the mxl-color-corrector on the flow. A control that has no link stays in the Tap, and its knob is dim.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **CAM** | Picks the camera that this panel paints, 1 to 8. Push the screen for the list. |
| 2 | **Camera name** | Shows the name of the camera, 8 characters maximum. Push it to type a new name. It shows an alarm when a send fails. |
| 3 | **IRIS** | Sets the iris from closed to open. The screen shows F1.8 to F15.8. It starts near F8.0. |
| 4 | **SHUTTER** | Sets the shutter time from 1/50 to 1/1000 s. It starts at 1/50 s. The knob is orange because it sets a time. |
| 5 | **GAMMA** | Sets the gamma from −100 to +100. It starts at 0. Only some camera models take it. |
| 6 | **M.BLACK** | Sets the master black from −100 to +100 %. It starts at 0. |
| 7 | **M.GAIN** | Sets the master gain from −100 to +100 %. It starts at 0. |

#### How to match one camera to another

1. Put the reference camera on panel A with CAM.
2. Put the other camera on panel B with CAM.
3. Look at both pictures on the monitor wall.
4. Turn IRIS of the second camera until the whites match.
5. Turn M.BLACK until the dark parts match.
6. Turn M.GAIN only when IRIS cannot give more light.

**Result:** The two cameras have the same brightness in the blacks and in the whites.

#### How to name a camera

1. Push BACK or NEXT at CAM to find the camera.
2. Push the yellow name.
3. Type the name, 8 characters maximum.
4. Confirm the name on the keyboard.

**Result:** The yellow screen shows the name on each module of the panel that uses the camera.

#### How to set a control back to its start value

1. Point at the knob.
2. Double-click the knob.
3. Read the screen below it.

**Result:** The knob is at its start value, and the Tap sends that value.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The knob is dim, and the picture does not change. | No link takes this control. The Tap holds the value. | Set the VISCA address or the COLOUR CORRECTOR address on the X723. |
| The yellow name shows an alarm. | The Tap cannot reach the camera or the colour corrector. | Look at the cable, the power and the address on the X723. Then push RESEND. |
| The screen shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

#### Good to know

- There are two panels, A and B. Panel A starts on camera 1, and panel B starts on camera 2.
- IRIS and SHUTTER need a camera with VISCA. A colour corrector cannot do them.

### X721 CCU RGB Gain

#### What it is for

The X721 sets the white balance of the camera that CAM on the X720 shows. Use it when white looks blue, orange or green.

#### How it works

Each knob changes the gain of one colour. R and B go to the camera with VISCA (Video System Control Architecture) when it has an address. G goes to the colour corrector on the flow. AUTO WB tells the camera to balance itself one time on what it sees.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **R** | Sets the red gain from −100 to +100 %. It starts at 0. |
| 2 | **G** | Sets the green gain from −100 to +100 %. It starts at 0. |
| 3 | **B** | Sets the blue gain from −100 to +100 %. It starts at 0. |
| 4 | **AUTO WB** | Starts one white balance in the camera. It works only with a VISCA address. |

#### How to balance a camera on a white card

1. Pick the camera at CAM on the X720.
2. Ask the operator to fill the picture with a white card.
3. Push AUTO WB.
4. Look at the card on a monitor.
5. Turn R or B for a small correction.

**Result:** The card looks white, and the camera keeps the balance.

#### How to balance by hand on a scope

1. Route the camera to the scope with the X776.
2. Pick RGB PARADE at MODE on the X776.
3. Point the camera at a white card.
4. Turn R until red is level with green.
5. Turn B until blue is level with green.

**Result:** The three colours have the same level on white.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| AUTO WB does not work. | The camera has no VISCA address. | Type the address on the X723, under the bottom screw. Without VISCA, use R, G and B. |
| G is dim, but R and B work. | The camera takes R and B, but green gain needs the colour corrector. | Type the COLOUR CORRECTOR address on the X723, or balance with R and B only. |
| The wrong camera changes colour. | The other panel, or CAM on the X720, is on a different camera. | Read the yellow name on the X720 before you turn a knob. |

#### Good to know

- A double-click on a knob sets it back to 0.

### X722 CCU RGB Black

#### What it is for

The X722 sets the black balance of the camera that CAM on the X720 shows. Use it when the dark parts of the picture have a colour.

#### How it works

Each knob moves the black level of one colour. For most cameras the Tap sends the values to the mxl-color-corrector, which changes the flow. When the CAMERA MODEL is ILME-FR7, red and blue go to the camera.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **R** | Sets the red black from −100 to +100 %. It starts at 0. |
| 2 | **G** | Sets the green black from −100 to +100 %. It starts at 0. |
| 3 | **B** | Sets the blue black from −100 to +100 %. It starts at 0. |

#### How to make the blacks neutral

1. Close the lens cap, or turn IRIS on the X720 to closed.
2. Look at the picture on an RGB PARADE scope.
3. Turn R until red is level with green.
4. Turn B until blue is level with green.
5. Open the iris again.

**Result:** The dark parts are grey or black, without a colour.

#### How to correct a colour in the shadows

1. Point the camera at the scene.
2. Look for the colour in the dark parts.
3. Turn the knob of that colour down a little.
4. Compare the picture with the other cameras.

**Result:** The shadows of the scene look neutral.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The three knobs are dim. | The camera has no colour corrector link. | Push the bottom screw of the X723 and type the COLOUR CORRECTOR address. |
| The knobs turn, but the picture on air does not change. | The corrector works on a different channel, or the air path takes the flow before the corrector. | Set CC CHANNEL on the X723 to the channel of this camera. Take the corrected flow to air. |
| The whites also have a colour. | The white balance is not correct. Black balance does not repair it. | Balance the whites on the X721 first, then come back. |

#### Good to know

- A double-click on a knob sets it back to 0.

### X723 CCU Functions

#### What it is for

The X723 has the other camera functions: bars, gamut clip, saturation and four stored scenes. Under its bottom screw are the links from the camera to the console.

#### How it works

The keys work on the camera that CAM on the X720 shows. A scene is a copy of the full paint of one camera. The links say where the Tap sends the paint: to the camera with VISCA (Video System Control Architecture), to a colour corrector, or to both.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **BARS** | Puts the colour bars of the camera on or off. Only some camera models take it. |
| 2 | **GAMUT CLIP** | Keeps the red, green and blue levels inside the legal gamut. The colour corrector does this. |
| 3 | **SAT** | Sets the colour saturation from 0 to 200 %. It starts at 100 %. |
| 4 | **SCENE 1 to SCENE 4** | Bring back a stored paint. A lit key holds a scene. |
| 5 | **STORE** | Arms the store. The next SCENE key then keeps the paint of this camera. |
| 6 | **Bottom screw** | Opens and closes the links of the camera. |
| 7 | **VISCA** | Under the bottom screw. The address of the camera. The usual port is 52381. |
| 8 | **COLOUR CORRECTOR** | Under the bottom screw. The address of the mxl-color-corrector that works on the flow of the camera. The usual port is 8140. |
| 9 | **CAMERA MODEL** | Under the bottom screw. STANDARD, BRC-X400, BRC-X1000 or ILME-FR7. A named model takes more controls at the camera. |
| 10 | **CC CHANNEL** | Under the bottom screw. The channel of the corrector for this camera, 1 to 16. It starts at the camera number. |
| 11 | **RESEND** | Under the bottom screw. Sends the full paint again, for example after the camera had no power. |

#### How to connect a camera

1. Pick the camera at CAM on the X720.
2. Push the bottom screw.
3. Push the VISCA screen and type the address of the camera.
4. Pick the CAMERA MODEL.
5. Type the COLOUR CORRECTOR address if you use one.
6. Push RESEND, then push the screw again.

**Result:** The knobs of the panel are bright, and the camera follows them.

#### How to keep the look of a scene and bring it back

1. Paint the camera for the scene.
2. Push STORE.
3. Push the SCENE key that you want.
4. Push the same SCENE key later to bring the paint back.

**Result:** The camera has the stored paint again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| BARS does nothing. | The CAMERA MODEL is STANDARD, and there is no common VISCA command for bars. | Pick the correct CAMERA MODEL. If the model is not in the list, use the camera menu. |
| A SCENE key does nothing. | The scene is empty for this camera. Each camera has its own four scenes. | Paint the camera, push STORE, then push the SCENE key. |
| The camera has a different picture after a power cut. | The camera lost the paint, but the Tap still has it. | Push the bottom screw, then RESEND. |

#### Good to know

- A stored scene belongs to the camera, not to the panel. Panel A and panel B see the same scenes.
<!-- /made:manual -->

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
