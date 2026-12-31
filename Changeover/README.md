# M445 A/V Automatic Changeover

FILTERS, CHANGEOVER. PRIMARY and SECONDARY, each with an audio, a video and an ancillary data flow, probed all the
time; one of them on air. The Ward-Beck Audio Tap runs it (`apps/changeover`), with no page open.

- **Conditions**, each with ON, HOLD, a limit where it has one, and a place in the priority list: LOST stream,
  SILENCE, FROZEN samples (one held value), LOW LEVEL (off at the start), CLIPPING, PHASE inversion; then of the
  pictures: VIDEO LOST (the flow stops or cannot be read), BLACK (mean luma under the limit, v210 flows), VIDEO
  FROZEN (the same picture grain after grain; switch it off for still pictures), ANCILLARY LOST (off at the start).
  The Tap reads the video and ancillary data flows of both inputs itself, ten times a second, through the MXL
  (Media eXchange Layer) SDK (Software Development Kit); without libmxl they are not probed and the face says so.
- **AUTO** takes the better source. A push of PRIMARY or SECONDARY takes it and turns AUTO off.
- **RETURN**: AUTOMATIC (after the RETURN HOLD), MANUAL (PRIMARY winks when it is ready; a failure of SECONDARY still
  takes a better PRIMARY), or NONE (after the changeover nothing is taken by itself).
- **TRANSITION**: CUT (a 5 milliseconds ramp), FADE out then in, or CROSS-FADE.
- **Output**: the audio flow `wbs-changeover-out`. Video and ancillary data of the source on air go to the FOLLOW TO
  receivers through the VIDEO ROUTER (NMOS IS-05 with the MXL transport).
- **Tallies** (IS-07) under `changeover/`: primary, secondary, automatic, return_ready, alarm, and one for each
  condition of each input. LOGIC and IS-12 have the same as parameters.

Not tested on real hardware or real pictures: judged grains, a small flow written through libmxl, and a stand-in
IS-05 video and data receiver.

The model number M445 is a free number of the catalogue.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- M445 Changeover
- M445 Changeover Sources
- M445 Changeover Conditions

### M445 Changeover

#### What it is for

The M445 holds two sources of the same programme and puts one of them on air. When the source on air fails, it takes the other one. Use it for a main and a reserve line.

#### How it works

The Audio Tap checks PRIMARY and SECONDARY all the time, also when no page is open. The selected source goes into the flow wbs-changeover-out. Give this flow to your transmitter or router. In AUTO, a fault takes the better source. A push on PRIMARY or SECONDARY takes that source and switches AUTO off. Picture and ancillary data follow when you set their destinations.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows READY, ON SECONDARY, NO TAP or a fault. |
| 2 | **PRI and SEC meters** | Show the left and right level of the two sources, from −60 to 0 dBFS. |
| 3 | **Condition lamps** | Light red for each fault of a source: LOST, SILENT, FROZEN, LOW, CLIP and PHASE for sound. V LOST, BLACK and V FROZE are for picture, and A LOST is for ancillary data. |
| 4 | **PRIMARY** | Takes PRIMARY now and sets manual operation. It winks when you are on SECONDARY and PRIMARY is good again. |
| 5 | **SECONDARY** | Takes SECONDARY now and sets manual operation. |
| 6 | **AUTO** | Lets the faults take the source. It is off until you push it the first time. The Tap keeps the setting. |
| 7 | **Output screen** | Shows what is on air now. |

#### How to protect a programme line

1. Go to the footer group FILTERS and open CHANGEOVER.
2. Pick the main and the reserve flow on the SOURCES module.
3. Look at PRI and SEC: both must move.
4. Push PRIMARY, then push AUTO.
5. Give the flow wbs-changeover-out to the transmitter.

**Result:** PRIMARY is on air, and a fault takes SECONDARY by itself.

#### How to test the changeover

1. Tell the transmission control that you do a test.
2. Push AUTO.
3. Stop the primary source.
4. Look at the lamps and the alarm screen.

**Result:** A PRI lamp lights, and the screen shows ON SECONDARY.

#### How to go back to the main line

1. Wait until PRIMARY winks.
2. Listen to PRIMARY on a monitor.
3. Push PRIMARY.
4. Push AUTO again.

**Result:** PRIMARY is on air and protected again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A source fails, but nothing is taken. | AUTO is off, or the other source has the same fault or a worse one. | Push AUTO, and look at the lamps of both sources. |
| The module takes SECONDARY during a quiet part of the programme. | SILENT is too sensitive for this programme. | Make HOLD longer or LIMIT lower on the CONDITIONS module. |
| AUTO goes off by itself. | A push on PRIMARY or SECONDARY sets manual operation. | Push AUTO after you take a source by hand. |
| A screen shows NO TAP. | The Audio Tap does not run on this computer. It does all the work of this module. | Start the Ward-Beck Audio Tap. |

### M445 Changeover Sources

#### What it is for

This module tells the M445 which flows are PRIMARY and SECONDARY, and how it goes from one to the other.

#### How it works

Each source has an audio flow, and it can have a picture flow and an ancillary data flow. The audio switches inside the M445. For picture and ancillary data, the M445 tells the video router which source its destination must take. RETURN tells what occurs when PRIMARY is good again.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PRIMARY AUDIO, VIDEO and ANCILLARY** | Pick the flows of the main source. A click opens the list. |
| 2 | **SECONDARY AUDIO, VIDEO and ANCILLARY** | Pick the flows of the reserve source. |
| 3 | **VIDEO DESTINATION** | Picks the picture receiver that follows the changeover. |
| 4 | **ANCILLARY DESTINATION** | Picks the receiver of captions and cues that follows. |
| 5 | **TRANSITION** | Selects CUT, FADE OUT IN or CROSS-FADE. It starts at CROSS-FADE. |
| 6 | **TRANSITION TIME** | Sets the time of the fade, from 0.1 to 5 S. It starts at 0.5 S. A CUT does not use it. |
| 7 | **RETURN** | AUTO goes back to PRIMARY after the hold. MANUAL waits for you, and is the start value. NONE takes nothing after the first changeover. |
| 8 | **RETURN HOLD** | Sets how long PRIMARY must be good before it can return, from 0 to 120 S. It starts at 10 S. |

#### How to set the two sources

1. Click the PRIMARY AUDIO screen and pick the main flow.
2. Click the SECONDARY AUDIO screen and pick the reserve flow.
3. Look at the PRI and SEC meters of the main module.

**Result:** Both screens are green with the names, and both meters move.

#### How to let the picture follow the sound

1. Pick the picture flow of each source at VIDEO.
2. Pick the receiver at VIDEO DESTINATION.
3. Push SECONDARY, then PRIMARY, on the main module.

**Result:** The picture changes together with the sound.

#### How to select how the programme returns

1. Click RETURN and pick AUTO, MANUAL or NONE.
2. Click RETURN HOLD and pick a time.

**Result:** With AUTO, the main line returns after it was good for that time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A meter stays still after you picked a flow. | The flow has no sound or its sender stopped. | Look at the flow in the MXL EXPLORER, then start its sender. |
| The sound changes, but the picture does not. | VIDEO DESTINATION is empty, or one source has no picture flow. | Pick both picture flows and the destination. |
| The programme goes to PRIMARY and SECONDARY again and again. | RETURN is AUTO and the main line is not stable. | Make RETURN HOLD longer, or pick MANUAL. |
| A screen shows NO TAP. | The Audio Tap does not run on this computer. It does all the work of this module. | Start the Ward-Beck Audio Tap. |

### M445 Changeover Conditions

#### What it is for

This module decides what is a fault. Set it for your type of programme, so that quiet music does not cause a changeover.

#### How it works

Each row is one condition. A condition is true when it lasts longer than its HOLD time. The row at the top is the most important. When both sources have a fault, AUTO takes the source with the less important one. A condition ends after 1 s without the fault.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PRIORITY names** | A push moves the condition one place up. The top row is the most important. |
| 2 | **ON** | Uses the condition or ignores it. LOW and A LOST start off; all others start on. |
| 3 | **HOLD** | Sets how long the fault must last, from 0 to 120 S. LOST and V LOST start at 0.5 S, SILENT at 3 S and V FROZE at 5 S. LOW starts at 10 S. |
| 4 | **LIMIT** | Sets the level that counts as a fault. SILENT goes from −90 to −20 dBFS and starts at −60. LOW starts at −40 dBFS, CLIP at −1 dBTP, PHASE at −0.8 and BLACK at 3 %. |

#### How to set the silence detector for quiet music

1. Find the row SILENT.
2. Click HOLD and pick 10 S.
3. Click LIMIT and pick a lower level.
4. Play the quietest part of the programme.

**Result:** The SILENT lamp of the main module stays dark.

#### How to ignore the picture for a radio programme

1. Push ON on the rows V LOST, BLACK and V FROZE until each is out.
2. Look at the lamps of the main module.

**Result:** A picture fault does not take the source.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The changeover is too late. | HOLD is long. | Pick a shorter HOLD for that condition. |
| A lamp lights, but AUTO does not take the other source. | The other source has a more important fault. | Look at both columns of lamps and the order of the rows. |
| LIMIT shows nothing on a row. | LOST, FROZEN and the other yes-or-no conditions have no level. | Set only HOLD on these rows. |
| A screen shows NO TAP. | The Audio Tap does not run on this computer. It does all the work of this module. | Start the Ward-Beck Audio Tap. |
<!-- /made:manual -->
