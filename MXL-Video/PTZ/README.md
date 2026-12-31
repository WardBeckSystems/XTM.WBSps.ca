# PTZ — the first MXL VIDEO bucket

Robotic cameras: move them, frame them, recall them. Shown only in the MXL look (and through Like.audio), under the
footer drop-up VIDEO. Umbrella: WardBeckSystems/XTM.WBSps.ca #185; this bucket #187, its modules #188 … #193.

**Control only.** No picture, no preview: keys, knobs, faders, lamps and dot-matrix readouts. The cameras' video
reaches the console as MXL flows through the GATEWAYS bucket; PTZ drives the heads.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X710 PTZ Camera Select
- X711 PTZ Joystick
- X712 PTZ Lens
- X713 PTZ Ped / Dolly
- X714 PTZ Presets

### X710 PTZ Camera Select

#### What it is for

The X710 picks the robotic camera that the other PTZ modules move. PTZ means pan, tilt and zoom. Use it also to add a camera to the console.

#### How it works

The Tap speaks to each camera over the network with VISCA (Video System Control Architecture). The X711 to the X714 always work on the camera that is lit here. The lamps show the tally of each camera, so you can see that a camera is on air before you move it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows NO CAMERAS, NO TAP, or the camera that is OFFLINE. |
| 2 | **Camera keys** | Pick the camera, 1 to 8. One key is lit. |
| 3 | **Camera names** | Show the name of each camera. Push a name to type a new one. |
| 4 | **Tally lamps** | Red when the camera is on programme, green when it is on preview. |
| 5 | **BANK** | Only with more than eight cameras. Goes to the next eight cameras. |
| 6 | **ADD** | Adds a camera. Type its network address. |
| 7 | **SCAN** | Looks for VISCA cameras on one network of 254 addresses, and adds the new ones. |
| 8 | **DEL** | Removes the camera that is lit. Push it two times in 3 s. |
| 9 | **MODEL** | Picks the model of the camera: STANDARD, BRC-X400, BRC-X1000 or ILME-FR7. The model sets how its positions are sent. |

#### How to add a camera

1. Turn on the camera and find its network address.
2. Make sure that VISCA over IP is on in the menu of the camera.
3. Push ADD and type the address.
4. Pick the camera and set MODEL.
5. Push its name and type a new one.

**Result:** The camera has a key, and the alarm screen shows no OFFLINE.

#### How to find all cameras of a studio

1. Push SCAN.
2. Type the network, for example 192.168.1.0/24.
3. Wait until the new cameras show.
4. Give each camera a name.

**Result:** Each new camera has a key.

#### How to take control of a camera safely

1. Look at the tally lamp of the camera.
2. Wait until the lamp is not red.
3. Push the camera key.

**Result:** The stick, the lens and the presets work on this camera.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The alarm shows that a camera is OFFLINE. | The camera has no power, or its address changed. | Look at the camera and its cable. If the address is new, remove the camera and add it again. |
| SCAN finds nothing. | The cameras are on a different network, or VISCA is off in the camera. | Type the network of the cameras. Turn VISCA over IP on in the camera menu. |
| The camera moves to a wrong position. | MODEL is not the model of the camera. | Pick the correct MODEL, then store the presets again. |

#### Good to know

- The usual VISCA port is 52381.

### X711 PTZ Joystick

#### What it is for

The X711 pans and tilts the camera that is lit on the X710. Use it to frame a shot by hand.

#### How it works

The stick sets a speed, not a position. The camera moves while the stick is away from its centre and stops when you let go. RATE changes the speed of the full stick.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Position** | Shows the pan and the tilt that the camera reports, or NO CAMERA. |
| 2 | **Stick** | Drag it left or right for pan, and up or down for tilt. Further from the centre is faster. The arrow keys also work after you click it. |
| 3 | **RATE** | Sets the speed from 0.1 to 2 times. It starts at 1. |
| 4 | **STOP** | Stops each movement of this camera, also zoom, pedestal and dolly. |

#### How to frame a shot

1. Pick the camera on the X710.
2. Drag the stick in the direction of the subject.
3. Move the stick back to the centre when you are near.
4. Let go of the stick.
5. Use small movements for the last correction.

**Result:** The camera has the frame that you want and stands still.

#### How to make a slow movement on air

1. Turn RATE down to approximately 0.3.
2. Drag the stick to one side and hold it.
3. Move the stick slowly back to the centre to stop.

**Result:** The camera moves slowly and evenly.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The stick moves, but the camera does not. | The wrong camera is picked, or the camera is OFFLINE. | Look at the lit key and the alarm on the X710. |
| The movement is too fast to control. | RATE is too high for a long lens. | Turn RATE down. |
| The screen shows NO CAMERA. | No camera is in the list. | Push ADD on the X710. |

#### Good to know

- If the console stops sending, the Tap stops the camera after 1 s.

### X712 PTZ Lens

#### What it is for

The X712 controls the zoom, the focus and the iris of the camera that is lit on the X710.

#### How it works

The rocker sets a zoom speed, and the knobs set a position. AF and AUTO give the focus and the iris to the camera. The knobs follow the values that the camera reports.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ZOOM rocker** | Drag it toward W for wide or T for tele. Further is faster. Let go to stop. |
| 2 | **ZOOM position** | Sets the zoom from 0 % (wide) to 100 % (tele). |
| 3 | **FOCUS** | Sets the focus from 0 to 100 %. |
| 4 | **AF** | When lit, the camera focuses itself. |
| 5 | **IRIS** | Sets the iris from F/1.8 to F/15.8. A turn puts AUTO out. |
| 6 | **AUTO** | When lit, the camera sets its own exposure. |

#### How to set a sharp focus

1. Put AF out.
2. Drag the rocker to T until the subject fills the picture.
3. Turn FOCUS until the eyes are sharp.
4. Drag the rocker to W until you have your shot.

**Result:** The subject is sharp in a close shot and in a wide shot.

#### How to set the exposure by hand

1. Push AUTO until it is lit.
2. Wait until the picture is steady.
3. Turn IRIS a little. AUTO goes out.
4. Turn IRIS until the picture is correct.

**Result:** The brightness does not change when a person moves through the shot.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The focus moves during the shot. | AF is lit, and the camera follows an object in front. | Push AF to put it out, then turn FOCUS. |
| IRIS turns back by itself. | AUTO is lit again. | Push AUTO to put it out, then turn IRIS. |
| The numbers do not follow the lens. | The camera does not report its position. | Use the picture. Make sure that the camera is not OFFLINE on the X710. |

#### Good to know

- A double-click on a knob sets it to its start value: FOCUS 50 %, IRIS F/5.6.

### X713 PTZ Ped / Dolly

#### What it is for

The X713 raises a camera pedestal and moves a dolly on its track. It can also send the movement of the camera as DMX (Digital Multiplex) to other equipment.

#### How it works

The two faders set a speed. They go back to the centre when you let go, and the movement stops. The heights and the track positions come from the head when it reports them. DMX goes out as sACN (streaming ACN), with eight slots for each camera.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Position** | Shows the height H and the track position X in mm. It shows NO PED, NO DOLLY, DMX ONLY, ASKING or NO CAMERA when there is no value. |
| 2 | **PED** | Drag it up or down from the centre to raise or lower the camera. |
| 3 | **DOLLY** | Drag it up to go in, or down to go out. |
| 4 | **DMX** | When lit, the Tap sends PAN, TILT, ZOOM, FOCUS, PED, DOLLY, IRIS and TALLY as DMX. |
| 5 | **UNIVERSE and ADDRESS** | The DMX universe and the first address. Push it to type. It starts at universe 201, address 1. |

#### How to raise a camera to eye height

1. Pick the camera on the X710.
2. Make sure that no person is near the pedestal.
3. Drag PED up a little from the centre.
4. Let go at the correct height.
5. Read H on the screen.

**Result:** The camera is at the new height and stands still.

#### How to move a dolly that listens to DMX

1. Set the dolly to a universe and an address.
2. Push the patch screen and type the same universe and address.
3. Push DMX until it is lit.
4. Drag DOLLY a little and look at the dolly.

**Result:** The dolly follows the DOLLY fader.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NO PED or NO DOLLY. | The head of this camera does not have that axis. | Use a different camera, or control the axis with DMX. |
| The faders do nothing on the DMX equipment. | DMX is off, or the universe or address is different. | Push DMX, then compare the patch screen with the equipment. |
| The screen shows ASKING. | The Tap waits for the first answer of the head. | Wait some seconds. If it stays, look at the camera on the X710. |

### X714 PTZ Presets

#### What it is for

The X714 keeps six shots of the camera that is lit on the X710 and goes back to them. Use it for shots that you need more than one time.

#### How it works

A preset holds the pan, the tilt and the zoom of one camera. The Tap flies the camera to it in the FLY time. PATH runs all stored shots in order. LOOK-AT aims at a position of the PLACEMENT, the plan of the people in the studio.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Presets 1 to 6** | Push a key to fly to the shot. Hold it for 1 s to store the shot. A lit key holds one. |
| 2 | **SAVE** | Arms the store. The next preset key keeps the shot. |
| 3 | **PATH** | Runs the stored shots 1 to 6. A second push stops it. |
| 4 | **FLY** | Sets the time of the movement from 0 to 10 s. It starts at 2 s. At 0 it shows CUT. |
| 5 | **LOOK-AT** | Picks a position of the placement, 1 to 16. |
| 6 | **AIM** | Turns the camera to the LOOK-AT position. |

#### How to store a shot and go back to it

1. Frame the shot with the X711 and the X712.
2. Push SAVE.
3. Push a preset key and make sure that it lights.
4. Push the same key later to fly to the shot.

**Result:** The camera is back in the shot.

#### How to make a slow move on air

1. Store the first shot and the last shot on two keys.
2. Set FLY to 0 and push the first key.
3. Set FLY to 8 s.
4. Take the camera on air and push the second key.

**Result:** The camera goes to the second shot in one even movement.

#### How to aim a camera at a seat

1. Put the camera and the people in the PLACEMENT.
2. Step LOOK-AT to the seat.
3. Push AIM.
4. Correct the zoom on the X712.

**Result:** The camera looks at the position.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A preset key goes to a wrong shot. | A person held the key for 1 s, and that stored the present shot. | Frame the correct shot and store it again. |
| AIM does nothing. | The camera or the position is not in the PLACEMENT. | Add both to the PLACEMENT, then push AIM. |
| The camera jumps to the shot. | FLY is at CUT. | Turn FLY up. |
| PATH does not start. | No preset is stored for this camera. | Store two or more shots. |
<!-- /made:manual -->

## The modules

| Model | Module | Controls |
|---|---|---|
| X710 | CAMERA SELECT | 8 latching keys (one lit), yellow label each (dot keyboard), tally lamp red PGM / green PVW, BANK ring past 8, ADD (type the address), SCAN (a /24), DEL (press twice), MODEL ring of the selected camera |
| X711 | JOYSTICK | pan / tilt stick (deflection = speed, let go = stop, arrows while focused), RATE 0.1 … 2× (orange), STOP |
| X712 | LENS | ZOOM rocker (speed) + ZOOM position 0 … 100 %, FOCUS + AF, IRIS f/1.8 … f/15.8 + AUTO |
| X713 | PED / DOLLY | two centre-detent speed faders, always shown; DMX key (sACN out, 8 slots a camera: PAN TILT ZOOM FOCUS PED DOLLY IRIS TALLY) and its UNIVERSE/ADDRESS screen |
| X714 | PRESETS | 6 keys (press = fly to, hold 1 s = store, lit = stored), SAVE, FLY 0 … 10 s (orange), PATH, LOOK-AT ring + AIM |

X715 and X716 are kept for this bucket.

## The engine

The Audio Tap's `apps/x-ptz` (crate `wbs-ptz`, plugin `ptz`): VISCA over IP (UDP 52381), Pelco-D (TCP serial server
or a serial device), FreeD D1 in for read-back; one worker per camera, latest-wins velocity, a 1 s deadman, presets in
the head and in `ptz.json`, a Tap-side fly-to, PATH, LOOK-AT, tallies. `cargo run -p wbs-ptz --bin ptz-sim` is a VISCA
camera for the bench.

```text
GET  /api/ptz[?watch=1]        the bucket (watch=1: a face shows, the heads are read back every 200 ms)
GET  /api/ptz/cameras          id, name, protocol, address, flow_id: the POOL MANAGER's "C" group
GET  /api/ptz/nmos             the NMOS IS-04 video senders, each with the camera that drives it (or null)
POST /api/ptz                  select, fly_s, path, add, add_sender (an IS-04 sender), remove, camera settings, tally,
                               scan, freed
POST /api/ptz/<n>/move         speeds, stop, positions, autoiris, autofocus, rate
POST /api/ptz/<n>/preset/<k>   recall; {store: true}; {clear: true}
POST /api/ptz/<n>/look_at      {x, y, z} of the placement
```

Each control is an IS-12 parameter (`ptz/camera`, `ptz/fly`, `ptz/path`, `ptz/<n>/pan|tilt|zoom|focus|iris|ped|dolly|rate|preset|autoiris|autofocus`
for cameras 1 … 8, and for each camera past 8 once it comes); each key and lamp an IS-07 tally (`aria-pressed`,
`.ir-led.lit`).

Cameras come from three places: the VISCA subnet scan, a manual add, and the NMOS IS-04 video senders (`/api/ptz/nmos`:
the sender's node host as the address, its flow as the camera's flow; a sender on a known camera's host only gives
that camera its flow). Nothing is added by itself.

## Files

- `web/index.ts` — the bucket (`bucket`, `mount`) and the five modules
- `web/controls.ts` — the knobs (one drag law), the spring stick / rocker / faders
- `web/state.ts` — the poll of `/api/ptz` and the POSTs; the yellow labels in STATEBASE (`xtm.ptz.names`)
- `web/ptz.css` — theme tokens only
- `module.json` — the module cards
- `INTEGRATION.md` — the lines this bucket needs in shared files
- `TEST.md`, `test/module-test.json` — the bucket's test (`node tools/module-test.mjs MXL-Video/PTZ`)

Licence: Apache-2.0, © 2016 Tony Kuzub. SPOG (LikeDotAudio) gave the control elements only.
