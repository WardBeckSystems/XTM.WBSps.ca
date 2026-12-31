<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# LIGHTING (MXL VIDEO)

The studio rig, by scene and cue (XTM#206, umbrella #185). Control only: keys, rings, faders, lamps and dot-matrix
screens. From SPOG's lighting editor (scenes, cues) and wysiwyg (the floors), without the picture.

| Model | Module | Controls |
|---|---|---|
| X780 | LIGHT SCENES (2 wide) | LIVE screen, SCENE ring (the armed cue), CUE BACK / GO, FADE ring, MASTER fader |
| X781 | LIGHT CHANNELS (2 wide, one a floor) | the floor's yellow name (double-click: rename), KEY, FILL, BACK, SET faders |
| X782 | sACN OUT (2 wide) | DMX OUTPUT (lit = on, blinks while sending), packets a second, PROTOCOL (sACN or Art-Net), UNIVERSE, SLOTS, PRIORITY (sACN only), NODE (click: type the address; Art-Net needs one) |

- `web/index.ts` exports `bucket = { id: 'lighting', title: 'LIGHTING', order: 140 }` and `mount(stage)`.
- Tap plugin: `Ward-Beck-Audio-Tap/apps/x-lighting` (`GET/POST /api/lighting`), every control an IS-12 parameter
  (`lighting/…`; GO and BACK actions). The patch: one universe a floor from 101; KEY, FILL, BACK, SET at
  `address + k × slots` (DIM 1 slot, DIM+CCT 2 slots: intensity, colour temperature 3200 … 5600 K).
- Art-Net: ArtDmx to the NODE's IPv4 address only (UDP 6454), the same universe numbers; no ArtPoll discovery.
- Off until DMX OUTPUT is pressed; only the `full` and `lab` install profiles send. See the Tap's docs/SACN.md.
- What the shared files need: [INTEGRATION.md](INTEGRATION.md).

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X780 Light Scenes
- X781 Light Channels
- X782 sACN Out

### X780 Light Scenes

#### What it is for

The X780 runs the lighting of the studio by scenes. Use it during a programme to go from one look to the next with one key.

#### How it works

A scene is a level for KEY, FILL, BACK and SET. The scenes are in order, like a cue list. SCENE shows the next one. GO fades all floors to it in the FADE time and then shows the scene after it. The levels go to the lamps only when DMX OUTPUT on the X782 is on.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **LIVE** | Shows the scene that is live, or MANUAL when no scene is live. It is green during a fade. |
| 2 | **SCENE** | Picks the scene that GO takes. |
| 3 | **BACK** | Fades to the scene before the live one. |
| 4 | **GO** | Fades to the scene that SCENE shows. The key is lit during the fade. |
| 5 | **FADE** | Sets the fade time: CUT, 1, 2, 3, 5 or 10 s. It starts at 3 s. |
| 6 | **MASTER** | Dims all lamps together. It starts at full. |

#### How to go to the next scene

1. Read the name at SCENE.
2. Step SCENE if you want a different scene.
3. Pick the time at FADE.
4. Push GO.

**Result:** The rig fades to the scene, and LIVE shows its name.

#### How to make the studio dark at the end

1. Pull MASTER down slowly.
2. Leave MASTER down until the studio is clear.
3. Push MASTER up again before the next programme.

**Result:** All lamps go down together, and the scene stays the same.

#### How to correct a wrong cue

1. Set FADE to CUT or to 1 s.
2. Push BACK.
3. Step SCENE to the correct scene.
4. Push GO.

**Result:** The rig is back at the scene before.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| GO works on the face, but the lamps do not change. | DMX OUTPUT is off, or MASTER is down. | Push DMX OUTPUT on the X782, and push MASTER up. |
| One group of lamps does not follow the fade. | A person moved its fader, and the hand stops the fade. | Push GO for the next scene, or move the fader on the X781 by hand. |
| LIVE shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### X781 Light Channels

#### What it is for

The X781 sets the lamps of one studio floor by hand. Use it to build a look, to correct one lamp, or to find a lamp.

#### How it works

A floor has four zones: KEY, FILL, BACK and SET. Each zone has one fader, and below it 24 fixtures with their own faders. The output of a fixture is its own fader, times the zone, times MASTER on the X780. There is one X781 for each floor.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Floor name** | Shows the name of the floor. Double-click it to type a new one, 8 characters maximum. |
| 2 | **KEY, FILL, BACK and SET** | Open the 24 faders of the zone. Each fixture has a bump key and shows its DMX channel and universe. |
| 3 | **Zone faders** | Set the level of the zone from 0 to full. A fader that you move stops its fade. |
| 4 | **Bump keys** | Put the zone at full while you hold the key. |
| 5 | **Colour temperature** | Sets the colour from 3200 to 5600 K in steps of 100 K. The lamps get it only when SLOTS on the X782 is DIM+CCT. |

#### How to light a presenter

1. Push the KEY fader up until the face is bright.
2. Push the FILL fader up until the shadows are soft.
3. Push the BACK fader up until the hair has an edge.
4. Push the SET fader up for the background.
5. Turn the colour temperature until the lamps agree.

**Result:** The face has light from the front, with soft shadows and a clear edge.

#### How to find one lamp in the grid

1. Push the zone key to open its 24 faders.
2. Hold the bump key of the first fixture.
3. Look at the grid.
4. Go to the next fixture until the correct lamp lights.
5. Read its channel and universe.

**Result:** You know which channel controls the lamp.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The colour knob has no effect. | SLOTS is DIM, or the lamp has a fixed colour. | Set SLOTS on the X782 to DIM+CCT for lamps that take a colour temperature. |
| One fixture stays dark. | Its own fader is down, or its address is different. | Open the zone, push the fixture fader up, and compare the channel with the lamp. |
| The level jumps after GO. | The scene has its own levels for each zone. | Use the scenes of the X780 for the show, and this module for corrections. |

### X782 sACN Out

#### What it is for

The X782 sends the levels of the rig to the lamps over the network. Set it one time for the studio, then use DMX OUTPUT to put the lamps under the control of the console.

#### How it works

The output is sACN (streaming ACN, ANSI E1.31) or Art-Net. Both carry DMX (Digital Multiplex), the control signal of lighting, in universes of 512 channels. Each floor uses one universe, from the number at UNIVERSE. Nothing goes out until you push DMX OUTPUT.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Universes** | Shows the universes in use. |
| 2 | **SACN DMX OUTPUT** | Starts and stops the output. The key is lit when it is on, and blinks while it sends. With Art-Net it reads ART-NET DMX OUTPUT. |
| 3 | **Rate** | Shows the packets a second, or OFF. |
| 4 | **PROTOCOL** | Picks SACN or ART-NET. It starts at SACN. |
| 5 | **UNIVERSE** | Sets the universe of the first floor. It starts at 101. The next floor uses the next number. |
| 6 | **SLOTS** | DIM sends the level only. DIM+CCT also sends the colour temperature in a second channel. It starts at DIM+CCT. |
| 7 | **PRIORITY** | 50, 100, 150 or 200, only for sACN. The receiver follows the highest one. It starts at 100. |
| 8 | **NETWORK** | Only for sACN, with a Tap that has this control. Picks the network port for the sACN multicast. |
| 9 | **NODE** | The address of one receiver. Push it to type. Without an address, sACN shows MULTICAST. Art-Net needs an address and shows SET NODE. |

#### How to send the rig to sACN receivers

1. Set PROTOCOL to SACN.
2. Set UNIVERSE to the first universe of your lamps.
3. Set SLOTS to the type of your lamps.
4. Push SACN DMX OUTPUT.
5. Move a fader on the X781 and look at the lamp.

**Result:** The lamps follow the faders, and the rate screen shows packets.

#### How to send the rig to an Art-Net node

1. Set PROTOCOL to ART-NET.
2. Push NODE and type the address of the node.
3. Set UNIVERSE to the universe of the node.
4. Push ART-NET DMX OUTPUT.

**Result:** The node follows the console.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The key is lit, but no lamp follows. | The universe or the network port is wrong. | Compare UNIVERSE with the setting of the lamp. Then pick the correct port at NETWORK. |
| The wrong lamps light. | SLOTS does not agree with the lamps, so the channels move. | Set SLOTS to DIM for lamps with one channel. |
| NODE shows SET NODE. | Art-Net has no address to send to. | Push NODE and type the address. |
| A different desk has control of the lamps. | That desk sends with a higher priority. | Set PRIORITY higher, or stop the other desk. |

#### Good to know

- Tell the people in the studio before you push DMX OUTPUT. The lamps can go to full at once.
<!-- /made:manual -->
