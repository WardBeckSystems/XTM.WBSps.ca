<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# VIDEO MEASURE BUCKET (MXL VIDEO)

Numbers, not pictures ([XTM.WBSps.ca#205](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/205), umbrella
[#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Shown only in the MXL look, under the VIDEO
drop-up (bucket id `vmeasure`, order 130). No scope trace and no picture: the scope keeps its own.

| Model | Module | Controls and readouts | Drives |
|---|---|---|---|
| X775 (2 wide) | VIDEO INPUT METER | SOURCE ring, INPUT (state / format), SENS ring, RESET; AVG LUMA %, LOW · HIGH, EDITS and EDIT TEMPO (cuts a minute), both estimates (EDITS · EST, TEMPO · EST), LEGAL (below / above, %) | an mxl-scopes: its Prometheus `/metrics` read each 200 ms, its receiver routed over NMOS IS-05 |
| X777 (2 wide) | VIDEO SIGNAL PROBE | a lamp and a HOLD ring for BLACK, FREEZE and LOSS; BLACK LEVEL and RETURN rings; ALARMS: one list of video and audio alarms | the X775's scope, the MULTIVIEWER's alarms, the M458S Signal Presence's alarms |
| X776 | SCOPE SETUP | SOURCE ring, MODE ring (luma, YCbCr / RGB / YRGB parades, overlays, vectorscope), SPLIT, STATE | an mxl-scopes: `PATCH /api/v1/scope`, IS-05 |

Each module's bottom screw opens its settings: the address of its mxl-scopes (defaults: meter `127.0.0.1:8171`,
scope `127.0.0.1:8170`). The SOURCE list is the video flows of this machine's MXL domains.

EDITS: a jump of the scope's mean luma of at least SENS % between two reads (200 ms) is a cut, with a 0.4 s hold-off;
EDIT TEMPO is cuts a minute over the last 40 (SPOG meter-input). SPOG diffs a whole histogram in the browser; the Tap
has only the mean, so a cut between two shots of the same brightness is not counted.
So both numbers are estimates and the face says so (EDITS · EST, TEMPO · EST): dissolves are missed too, and a flash can
count twice. mxl-scopes exports no frame hash or histogram that would make the count exact.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X775 Video Input Meter
- X776 Scope Setup
- X777 Video Signal Probe

### X775 Video Input Meter

#### What it is for

The X775 gives the brightness, the legal levels and the number of cuts of a picture, as numbers. Use it to compare feeds and to find levels that are not legal.

#### How it works

An mxl-scopes function measures the flow, and the module reads its numbers. EDITS counts a cut when the average brightness jumps by SENS or more. It cannot see a cut between two pictures of the same brightness. So EDITS and TEMPO are estimates, and the face shows EST.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SOURCE** | Picks the video flow to measure. |
| 2 | **INPUT** | Shows the format, or NO ROUTE, WAITING, HOLDING, NO SIGNAL, FORMAT? or NO SCOPE. |
| 3 | **SENS** | Sets the jump that counts as a cut, from 2 to 50 % of luma. It starts at 8 %. |
| 4 | **RESET** | Starts EDITS, TEMPO, LOW and HIGH again. |
| 5 | **AVG LUMA** | Shows the average brightness of the picture in %. |
| 6 | **LOW · HIGH** | Shows the lowest and the highest average since RESET. |
| 7 | **EDITS · EST** | Shows the estimated number of cuts since RESET. |
| 8 | **TEMPO · EST** | Shows the estimated number of cuts a minute, over the last 40 cuts. |
| 9 | **LEGAL** | Shows the share of samples below level 64 and above level 940. |
| 10 | **Bottom screw** | Opens and closes the settings. |
| 11 | **SCOPES AT** | Under the bottom screw. The address of the mxl-scopes of this module. The usual port is 8171. |

#### How to compare the brightness of two feeds

1. Step SOURCE to the first feed.
2. Read AVG LUMA.
3. Step SOURCE to the second feed.
4. Read AVG LUMA again and compare.

**Result:** You know which feed is brighter, and by how much.

#### How to find levels that are not legal

1. Step SOURCE to the feed.
2. Push RESET.
3. Look at LEGAL during bright and dark scenes.
4. Correct the feed with the X726 if the numbers stay high.

**Result:** LEGAL shows if the picture goes below or above the limits.

#### How to count the cuts of a programme

1. Step SOURCE to the programme.
2. Set SENS to 8 %.
3. Push RESET at the start.
4. Read EDITS and TEMPO at the end.

**Result:** EDITS and TEMPO give an estimate of the edit.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| INPUT shows NO SCOPE. | The mxl-scopes function does not answer. | Start it, and make sure that SCOPES AT has the correct address. |
| EDITS counts when there is no cut. | SENS is too low, and a flash or a fast move counts. | Turn SENS up. |
| EDITS misses cuts. | The pictures have almost the same brightness, or the change is a dissolve. | Turn SENS down. Some cuts stay invisible to this method. |

#### Good to know

- The X777 guards the picture that you pick here.

### X776 Scope Setup

#### What it is for

The X776 sets what the video scope shows. Use it to look at a waveform or a vectorscope while you match cameras.

#### How it works

A second mxl-scopes function draws the scope as a video flow of its own. The module picks its source and its mode. The face has no scope picture. Look at the scope on the multiviewer.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SOURCE** | Picks the video flow that the scope measures. |
| 2 | **MODE** | LUMA WAVEFORM, three PARADE modes, two OVERLAY modes, or VECTOR SCOPE. |
| 3 | **SPLIT** | Shows the vectorscope beside the mode that you picked. |
| 4 | **STATE** | Shows the format of the source, or a fault such as NO SCOPE. |
| 5 | **Bottom screw** | Opens and closes the settings. |
| 6 | **SCOPES AT** | Under the bottom screw. The address of the mxl-scopes of this module. The usual port is 8170. |

#### How to put a scope on the monitor wall

1. Step SOURCE to the picture that you want to measure.
2. Step MODE to LUMA WAVEFORM.
3. Go to the X746 and pick a tile.
4. Pick the flow of the scope as the source of the tile.

**Result:** A tile of the wall shows the scope of your source.

#### How to match the colour of two cameras

1. Step MODE to RGB PARADE.
2. Push SPLIT for the vectorscope.
3. Step SOURCE to the first camera and look at the shape.
4. Step SOURCE to the second camera.
5. Correct the second camera on the CCU page.

**Result:** The two cameras have the same shape on the scope.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The face shows no scope. | The module is a control only. | Put the scope flow on a tile of the multiviewer. |
| STATE shows NO SCOPE. | The mxl-scopes function does not answer. | Start it, and make sure that SCOPES AT has the correct address. |
| The scope is empty. | The source has no signal. | Pick a different SOURCE, or start the source. |

### X777 Video Signal Probe

#### What it is for

The X777 gives an alarm when a picture is black, stands still or is gone. Use it to guard a programme when nobody looks at it.

#### How it works

The probe guards the picture that you pick at SOURCE on the X775. BLACK comes from the average brightness, and LOSS comes from the state of the input. FREEZE comes from the multiviewer, so the same flow must also be on a multiviewer input. The Tap does this work also when no page is open. The list also shows the audio alarms of the Signal Presence module.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **BLACK** | Lights when the picture is darker than BLACK LEVEL for the HOLD time. |
| 2 | **BLACK HOLD** | Sets this time from 0 to 60 s. It starts at 2 s. |
| 3 | **FREEZE** | Lights when the picture stands still for the HOLD time. A dim lamp means that the probe cannot tell. |
| 4 | **FREEZE HOLD** | Sets this time from 0 to 60 s. It starts at 2 s. |
| 5 | **LOSS** | Lights when no picture arrives for the HOLD time. |
| 6 | **LOSS HOLD** | Sets this time from 0 to 60 s. It starts at 1 s. |
| 7 | **BLACK LEVEL** | Sets the average brightness below which a picture is black, from 1 to 20 %. It starts at 3 %. |
| 8 | **RETURN** | Sets how long the picture must be good before the alarm ends, from 0 to 60 s. It starts at 2 s. |
| 9 | **ALARMS** | Shows NONE, or the number of alarms now. |
| 10 | **Alarm list** | Three lines with the latest video and audio alarms. |

#### How to guard a programme

1. Pick the programme at SOURCE on the X775.
2. Put the same flow on an input of the multiviewer.
3. Set each HOLD longer than the normal black between programmes.
4. Make sure that no lamp is dim.

**Result:** The lamps are dark while the picture is good.

#### How to test the alarm

1. Pick a test source on the X775, not the programme.
2. Make that source black.
3. Count the seconds until BLACK lights.
4. Bring the picture back.

**Result:** BLACK lights after the HOLD time and goes out after RETURN.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| FREEZE is dim. | The flow is not on an input of the multiviewer. | Put the flow on a tile with the X746. |
| BLACK lights during a dark scene. | BLACK LEVEL is too high, or the HOLD time is too short. | Set BLACK LEVEL lower and BLACK HOLD longer. |
| FREEZE lights on a title or a photograph. | A still picture is not different from a frozen one. | Set FREEZE HOLD longer than your longest still. |
| All three lamps are dim. | The X775 has no source, or its scope does not answer. | Look at INPUT on the X775. |
<!-- /made:manual -->

## VIDEO SIGNAL PROBE

The probe guards the picture that the X775 meters ([XTM.WBSps.ca#285](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/285)).
BLACK comes from the scope's average luma, FREEZE from the multiviewer's `freeze` alarm on the input that carries the
same flow, LOSS from the scope's input state and the multiviewer's `no_signal`. Each raises its alarm and tally
(IS-07) after its HOLD time and clears after RETURN. A dim lamp cannot tell now (FREEZE needs the source on a
multiviewer input). The Tap judges, whether a page looks or not. Encoding artefacts are not scored: that needs an
outside analyser, not yet chosen.

## Engine

`Ward-Beck-Audio-Tap/apps/x-vmeasure` (crate `wbs-x-vmeasure`, plugin `vmeasure`): `GET/POST /api/vmeasure`; bases and
SENS in `vmeasure.json` beside the Tap log. Every control and readout is an IS-12 parameter (`vmeasure/meter/*`,
`vmeasure/scope/*`, `vmeasure/probe/*`).

## Licences

[mxl-scopes](https://github.com/LeeO86/mxl-scopes) is MIT and runs as its own container; the Tap only calls its HTTP
API, its metrics and its NMOS Connection API. Control elements after SPOG (LikeDotAudio, ours) meter-input.

## Test

`cargo test -p wbs-x-vmeasure` in Ward-Beck-Audio-Tap (a Prometheus parser test and a mock mxl-scopes on a free port:
metrics, IS-05 route, mode / split).
