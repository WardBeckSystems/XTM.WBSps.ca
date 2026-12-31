# LIGHTING PLACEMENT

The lighting rig in a studio in three dimensions, lit at its live levels and colour temperatures (`GET /api/lighting`, the Audio Tap's `apps/x-lighting`).

| Module | Does |
|---|---|
| X783 LIGHT STUDIO | drag a fixture to move it (Shift: up and down), drag its ring to aim it, drag the room to look round, wheel to come closer |
| X784 LIGHT FIXTURE | the picked fixture: channel, universe, fader, bump |

Where the fixtures hang is kept in the browser. The levels are the desk's (the `LIGHTING` bucket).

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### X783 Light Studio

#### What it is for

The X783 shows the lighting rig in a studio in three dimensions. Use it to plan where the lamps hang and what they light.

#### How it works

The room is 12 m wide and 10 m deep. The lamps have the levels and colours of the LIGHTING modules at this moment. The place and the aim of each lamp are only a drawing in this browser. They do not move a real lamp.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Studio picture** | Shows the room and its lamps. Drag a lamp to move it, or drag it with Shift for its height. Drag its orange ring to aim it. Drag the room to look round, and turn the wheel to come closer. |
| 2 | **STUDIO** | Shows the next studio, one for each lighting floor. |
| 3 | **FRONT** | Looks from the cameras again. |
| 4 | **RE-HANG** | Puts each lamp of this studio back at its first place. The key is red. |

#### How to place and aim a lamp

1. Push STUDIO until you see the correct studio.
2. Drag the lamp to its place in the grid.
3. Hold Shift and drag the lamp to set its height.
4. Drag the orange ring to the person that the lamp must light.

**Result:** The picture shows the light at the new place.

#### How to look at the plan from all sides

1. Drag the room to look from the side.
2. Turn the wheel to come closer.
3. Push FRONT to go back to the cameras.

**Result:** You know which lamps can be in the picture of a camera.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The room is dark. | All levels are down. | Go to the LIGHTING page and push the zone faders and MASTER up. |
| The lamps are at different places on another computer. | The places are kept in each browser. | Place the lamps again on that computer. |
| The real lamp does not move. | The picture is a plan. It does not control motors. | Move the real lamp by hand. |

#### Good to know

- RE-HANG removes your placement of this studio. There is no way back.
- The height goes from 0.3 to 5 m.

### X784 Light Fixture

#### What it is for

The X784 controls the lamp that you picked in the X783. Use it to set one lamp while you look at the studio.

#### How it works

The module works on one of the 24 fixtures of a zone. The fader is the same fixture fader as in the X781, so the level goes to the real lamp. The zone fader and MASTER also change the light.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the zone and the number of the lamp. |
| 2 | **Patch** | Shows the studio, the DMX channel and the universe of the lamp. It shows NO TAP when the Audio Tap does not answer. |
| 3 | **LEVEL** | Sets the level of the lamp from 0 to full. |
| 4 | **BUMP** | Puts the lamp at full while you hold the key. |
| 5 | **HEIGHT** | Shows the height of the lamp in the plan, in metres. |

#### How to set the level of one lamp

1. Push the lamp in the picture of the X783.
2. Read the name to make sure that it is the correct lamp.
3. Move LEVEL.

**Result:** The lamp has the new level in the picture and in the studio.

#### How to find the lamp in the real studio

1. Pick the lamp in the X783.
2. Hold BUMP and look at the grid.
3. Read the channel and the universe.

**Result:** You see which lamp the plan shows.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| BUMP does nothing in the studio. | DMX OUTPUT on the X782 is off. | Push DMX OUTPUT on the X782. |
| LEVEL is up, but the lamp stays dark. | The zone fader or MASTER is down. | Push the zone fader on the X781 and MASTER on the X780 up. |
| The patch shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
<!-- /made:manual -->
