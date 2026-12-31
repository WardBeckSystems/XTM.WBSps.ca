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

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X770 CG
- X771 Clock / Timer GFX
- X772 Prompter

### X770 CG

#### What it is for

The X770 puts a graphic on air, such as a name strap or a score, with the text that you type. CG means character generator.

#### How it works

The mxl-browser-source draws the graphics and gives a video flow with a fill and a key. The module loads a template on one of eight layers, fills its fields and plays it. The templates are in the OGraf format, in the library of the browser source. The mixer must put the flow over the picture.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **TEMPLATE** | Picks the graphic. The screen also shows its number of steps. |
| 2 | **LAYER** | Picks the layer, 1 to 8. It starts at 1. A layer holds one graphic. |
| 3 | **STATE** | Shows EMPTY, ON AIR, the step, or PAGE MODE. |
| 4 | **FIELD** | Picks the field of the template that TEXT fills. |
| 5 | **TEXT** | The text of the field, 64 characters maximum. Push it to type. |
| 6 | **TAKE** | Puts the graphic on air. When it is on air, TAKE puts the new text in. |
| 7 | **NEXT** | Goes to the next step of the graphic. |
| 8 | **CLEAR** | Takes the graphic off air. A second push frees the layer. |
| 9 | **ON AIR** | Red while the graphic is on air. |
| 10 | **Bottom screw** | Opens and closes the settings. |
| 11 | **BROWSER SOURCE** | Under the bottom screw. The address of the browser source of this module. The usual port is 8160. |

#### How to put a name strap on air

1. Pick the strap at TEMPLATE.
2. Pick the field for the name at FIELD.
3. Push TEXT and type the name.
4. Do the same for the other fields.
5. Push TAKE.
6. Push CLEAR to take the strap off.

**Result:** The strap is on the layer, and ON AIR is red.

#### How to change the text while it is on air

1. Pick the field at FIELD.
2. Push TEXT and type the new text.
3. Push TAKE.

**Result:** The graphic shows the new text and stays on air.

#### How to show two graphics at the same time

1. Put the first graphic on LAYER 1.
2. Step LAYER to 2.
3. Pick the second graphic at TEMPLATE.
4. Push TAKE.

**Result:** The two graphics are on air on different layers.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| STATE shows NO SOURCE. | The browser source does not answer. | Start the mxl-browser-source. Make sure that BROWSER SOURCE has the correct address. |
| The graphic is on air here, but not in the programme. | The mixer does not have the graphic flow on a key. | Route the flow of the browser source to a keyer and put the key on. |
| The new text does not show. | You typed the text, but you did not push TAKE. | Push TAKE. |
| TEMPLATE has no graphics. | The library of the browser source is empty. | Put OGraf templates in the library of the browser source. |

### X771 Clock / Timer GFX

#### What it is for

The X771 makes a graphic of a clock or of the UP/DOWN TIMERs. Use it to show the time or a countdown in the picture.

#### How it works

The Tap makes a web page with the clock. PAGE tells the browser source to show this page, and the browser source gives a video flow. The clock follows the clocks of the console, and the timers are the UP/DOWN TIMERs A and B.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SHOWS** | Shows what the graphic reads now. |
| 2 | **FACE** | CLOCK, TIMER A, TIMER B, CLOCK + TIMER A, or TIMER A + B. It starts at CLOCK. |
| 3 | **ZONE** | Picks the time zone of the clock. It starts at the local time. |
| 4 | **STYLE** | The place and the size: BUG TOP RT, BUG TOP LT, LOWER THIRD or FULL SCREEN. It starts at BUG TOP RT. |
| 5 | **TIMER A** | Starts and stops UP/DOWN TIMER A. |
| 6 | **TIMER B** | Starts and stops UP/DOWN TIMER B. |
| 7 | **PAGE** | Tells the browser source to show this graphic. |
| 8 | **PAGE lamp** | Green while the browser source shows this graphic. |
| 9 | **Bottom screw** | Opens and closes the settings. |
| 10 | **BROWSER SOURCE** | Under the bottom screw. The address of the browser source of this module. The usual port is 8161. |
| 11 | **TAP AT** | Under the bottom screw. The address at which the browser source finds this Tap. |

#### How to put a clock in the corner of the picture

1. Set FACE to CLOCK.
2. Set ZONE to the time zone of the programme.
3. Set STYLE to BUG TOP RT or BUG TOP LT.
4. Push PAGE.
5. Put the flow of the browser source on a key of the mixer.

**Result:** The browser source gives a flow with the clock. The PAGE lamp is green.

#### How to show a countdown

1. Set the time on UP/DOWN TIMER A.
2. Set FACE to TIMER A.
3. Push PAGE.
4. Push TIMER A when the count must start.

**Result:** The timer counts in the picture.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| SHOWS counts, but the picture stays empty. | The browser source does not show this page. | Push PAGE and make sure that its lamp is green. |
| PAGE is lit, but the page is not found. | The browser source runs on a different computer and cannot find the Tap. | Type the network address of the Tap computer at TAP AT, then push PAGE. |
| The timer in the picture does not move. | The UP/DOWN TIMER is stopped. | Push TIMER A or TIMER B. |

### X772 Prompter

#### What it is for

The X772 shows a script to the talent and moves it up at the speed that you set. Use it for a prompter with a glass in front of the camera, or for a floor monitor.

#### How it works

The Tap keeps the scripts and the place in the text. It makes a web page, and the browser source shows that page on the flow for the monitor of the talent. PLAY moves the text. The speed is in pixels a second for a picture of 1080 lines.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **NAME** | The name of the script, 16 characters maximum. Push it to type a new one. |
| 2 | **SCRIPT** | Picks the script. |
| 3 | **NEW** | Makes a new script. Type its name. |
| 4 | **LOAD** | Opens a box for the text of this script. Paste the text, or push FILE to read a text file. KEEP stores it. |
| 5 | **SIZE** | Sets the size of the letters, in pixels for a picture of 1080 lines. It starts at 34. |
| 6 | **SPEED** | Sets the speed from 0 to 300 pixels a second, in steps of 5. It starts at 40. |
| 7 | **LINE** | Shows the line that is read now, and the number of lines. |
| 8 | **PLAY** | Starts and stops the movement of the text. |
| 9 | **MIRROR** | Turns the picture left to right for a glass. |
| 10 | **UPPER** | Shows the text in capitals. It is on at first. |
| 11 | **HOME** | Goes back to the top of the script. |
| 12 | **PAGE** | Tells the browser source to show the prompter. |
| 13 | **PAGE lamp** | Green while the browser source shows the prompter. |
| 14 | **Bottom screw** | Opens and closes the settings. |
| 15 | **BROWSER SOURCE** | Under the bottom screw. The address of the browser source of this module. The usual port is 8162. |
| 16 | **TAP AT** | Under the bottom screw. The address at which the browser source finds this Tap. |

#### How to load a script

1. Push NEW and type a name.
2. Push LOAD.
3. Paste the text, or push FILE and pick a text file.
4. Push KEEP.

**Result:** LINE shows the number of lines of the script.

#### How to prompt for a presenter

1. Pick the script at SCRIPT.
2. Push MIRROR if the monitor is below a glass.
3. Push PAGE.
4. Push HOME.
5. Push PLAY when the presenter starts.
6. Turn SPEED to follow the voice.

**Result:** The text moves at the speed of the presenter.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The text reads from right to left. | MIRROR does not agree with the monitor. | Push MIRROR. A glass needs it, but a monitor without a glass does not. |
| PLAY is lit, but the text does not move. | SPEED is at 0, or the script is at its end. | Turn SPEED up, or push HOME. |
| The monitor does not show the script. | The browser source does not show the page, or cannot find the Tap. | Push PAGE. If the lamp stays dark, correct BROWSER SOURCE and TAP AT. |

#### Good to know

- A script holds 200000 characters. A file must be plain text.
<!-- /made:manual -->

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
