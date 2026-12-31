# VISION MIXER — MXL VIDEO BUCKET (XTM#195)

The production switcher as keys and levers. The bucket shows no picture: it is control only, in the MXL look.
It drives the **FlowXer** vision mixer through FlowXer's own HTTP API (`/api/v1`). This bucket holds no FlowXer code:
it only calls that API, so FlowXer's licence does not reach it.
Licence decision (XTM#185, 2026-12-26): FlowXer's own statement that it is Apache-2.0 is accepted. We drive it over
HTTP (HyperText Transfer Protocol) only and never redistribute its image (the image holds parts under other licences,
FFmpeg with GPL (GNU General Public License) parts among them). The face takes SPOG's kinds of controls (bus rows,
the T-bar, the keyer and DSK keys); it draws none of SPOG's pictures.

| Model | Module | Width | What it controls |
|---|---|---|---|
| X730 | PGM / PST BUSES | 3 | A PGM row and a PST row of 12 source keys, a yellow name for each source (dot keyboard), and SHIFT to page through 1-12, 13-24, MEDIA 25-28, 29-64 and M/E 2-4 (64 inputs; FlowXer itself takes 23). The red key is on air and the green key is on preset. |
| X731 | M/E TRANSITION | 2 | The T-bar, MIX / WIPE / STING, a PATTERN ring (23 SMPTE wipes), REV / FLIP, NEXT BKGD + KEY 1-4, the orange RATE knob (frames), CUT / AUTO, and the M/E 1-4 keys (the M/E the panel is on; a red dot: that M/E is in the programme). The bottom screw opens the LINK settings: the FlowXer address (dot keyboard), LINK on/off and the ONLINE lamp. |
| X732 | KEYERS | 1 | KEY 1-4 ON AIR, TIE and EDIT; MODE LIN / LUMA / PIP; a FILL ring; CLIP (black) and GAIN (Elma double-wing). |
| X743 | CHROMA KEYER | 2 | The four chroma keys of a CasparCG server (XTM#271): KEY 1-4, ON, PICK (a colour from the screen), MASK, HUE / RANGE / SOFT / SPILL, SAT / BRIGHT / KEEP, a garbage matte (LEFT, TOP, RIGHT, BOTTOM), the server's address, LINK, the video DELAY and the lamps ONLINE, SET and KEY. |
| X733 | DSK | 1 | DSK 1-2: CUT, AUTO and TIE, a FILL ring, and an orange RATE knob each. |
| X734 | AUX BUSES | 1 | 64 AUX buses, six at a time (BANK key), a source ring each. FlowXer has no aux, so each aux is an IS-05 route: the source's sender to the aux's receiver. |
| X735 | ME PRESETS / MACROS | 1 | PRESET 1-8 with STORE (FlowXer snapshots 1-8 on M/E 1, then 31-38, 41-48, 51-58), MACRO 1-8 with REC (recorded in the Tap with their timing), and a SCENE ring with RECALL / STORE (snapshots 21-28, all panels). |
| X736 | STILLS / CLIPS | 1 | A PLAYER ring (MEDIA 1-4) with PLAY, STOP, LOOP and CUE. |
| X759 | DVE BOXES | 1 | DVE (Digital Video Effects): KEY 1-4, BOX, FLY, the places (four corners, SPLIT, QUAD, FULL) and the ACROSS, DOWN and SIZE knobs, for the keyers of the M/E the panel is on. |
| X744 | VIDEO FOLLOW | 2 | The sound follows the picture (XTM#270): FOLLOW, the programme M/Es, the followed keys, and for each of 64 sources its channel, ON and OFF levels, ATTACK, RELEASE, DELAY, OVER-RUN and LOCK OUT. |
| X737 | AUDIO FOLLOW | 3 | The announcers cut their own cameras (XTM#225, #226). 8 amber GPI lamps, one per M7886 Announcer Turret of COMS (lit while that announcer talks), the turret's yellow label under each and an EDIT key each. For the GPI being edited: a SOURCE ring (OFF, TURRET 1-8, M458S 1-8, A566 1-8), CAMERA A and CAMERA B rings, a PTZ PRESET ring, THRESHOLD (black), ATTACK, RELEASE and HOLD-OFF (orange). SET A / SET B, AUTO-FOLLOW, CUT / AUTO, a WIDE ring and WIDE AFTER (orange). The FlowXer link lives under the X731's bottom screw. |

Every control is an IS-12 parameter (`vmix/...`, Tap `apps/x-vmix/src/plugin.rs`). Every source's PGM / PST state is
an IS-07 tally.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X730 PGM / PST Buses
- X731 M/E Transition
- X732 Keyers
- X743 Chroma Keyer
- X733 Downstream Keyers
- X734 Aux Buses
- X735 M/E Presets and Macros
- X736 Stills and Clips
- X759 DVE Boxes
- X737 Audio Follow
- X744 Video Follow

### X730 PGM / PST Buses

#### What it is for

The X730 selects the pictures of the vision mixer: PGM is on the air, and PST is the next one. Use PST to prepare a camera and PGM to cut to it at once.

#### How it works

The module has no picture. It sends each push through the Audio Tap to FlowXer, the program that mixes the video. The two rows work on the M/E (Mix Effect, one complete mixer) that you select on the X731. The keys show 12 sources at a time. There are 64 inputs, and then the programmes of M/E 2, 3 and 4.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PGM keys** | Put the source on the air at once. The key of the source on the air is red. |
| 2 | **SHIFT** | Goes to the next group of sources: 1-12, 13-24, MEDIA, 29-40, 41-52, 53-64 and M/E. It is lit when the first group does not show. |
| 3 | **Source names** | Show the name of the source in each column. The start names are CAM, STILL, CLIP and ME with a number. |
| 4 | **PST keys** | Put the source on preset, ready for the next transition. The key is green. |

#### How to change to camera 5 with a cut

1. Push 5 in the PST row.
2. Look at the picture of camera 5 on your preview monitor.
3. Push CUT on the X731.

**Result:** Camera 5 is on the air, and the camera before it is on PST.

#### How to use a clip as a source

1. Push SHIFT until it shows MEDIA.
2. Push C1 in the PST row.
3. Start the clip with PLAY on the X736.
4. Push AUTO on the X731.

**Result:** The clip fades in and is on the air.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key is lit, but the picture does not change. | FlowXer does not answer, or LINK is off. | Look at the link screen of the X731. It must show FLOWXER in green. |
| The link screen shows REFUSED after a push. | FlowXer does not have this input. It takes at most 23 live inputs and clip players. | Select a source that FlowXer has. |
| The M/E keys of the last group are grey. | An M/E can take only the programme of an M/E with a higher number. | Select a lower M/E on the X731 first. |

#### Good to know

- S1 and S2 are the stills, and C1 and C2 are the clips. M2 to M4 are the programmes of the other M/Es.

### X731 M/E Transition

#### What it is for

The X731 takes the preset picture to the programme: with a cut, with an automatic transition or by hand. It also selects the M/E that the panel works on, and it has the link to FlowXer.

#### How it works

NEXT tells what moves in the next transition: the background (BKGD), one or more keys, or both. CUT, AUTO or the T-bar then does the transition. When the background goes, PGM and PST change places. The Audio Tap sends each command to FlowXer over the network.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **T-BAR** | Does the transition by hand. Move it from one end to the other. The next one starts from the end where it stands. |
| 2 | **Link screen** | Shows FLOWXER in green, LINK OFF, NO TAP, or a yellow alarm when FlowXer does not answer. |
| 3 | **M/E 1 to 4** | Select the M/E that the whole panel works on. A red dot shows that the M/E is in the programme. M/E 1 is the start. |
| 4 | **MIX, WIPE, STING** | Select the transition: a dissolve, a wipe with the PATTERN, or the stinger clip of FlowXer. MIX is the start. |
| 5 | **PATTERN** | Selects one of 23 wipe patterns with BACK, NEXT or the list. It is dim while WIPE is not selected. |
| 6 | **REV** | Reverses the direction of the wipe. |
| 7 | **FLIP** | Reverses each second wipe. |
| 8 | **BKGD** | Takes the background in the next transition. It starts on. |
| 9 | **KEY 1 to KEY 4** | Take that key in the next transition: it comes on, or it goes off. |
| 10 | **RATE** | Sets the time of AUTO, from 1 to 250 frames. It starts at 25 frames, and the red screen shows it. |
| 11 | **CUT** | Takes PST to PGM at once. |
| 12 | **AUTO** | Takes PST to PGM in the time of RATE. It is lit while the transition runs. |
| 13 | **FLOWXER address** | Under the bottom screw. Holds the network address of FlowXer. Click it to write. |
| 14 | **LINK** | Under the bottom screw. Sends the keys to FlowXer. When it is off, only the Tap keeps the positions. It starts on. |
| 15 | **ONLINE** | Under the bottom screw. Lights while FlowXer answers. |
| 16 | **Bottom screw** | Opens and closes the part with the link settings. |

#### How to connect the panel to FlowXer

1. Push the bottom screw.
2. Click the address and write the address of FlowXer.
3. Push LINK until it is lit.
4. Wait until ONLINE lights.
5. Push the screw again.

**Result:** The link screen shows FLOWXER in green, and the keys show what is on the air.

#### How to dissolve to the next camera

1. Select the camera in the PST row.
2. Push MIX.
3. Turn RATE to 25 frames.
4. Make sure that only BKGD is lit at NEXT.
5. Push AUTO.

**Result:** The two pictures dissolve, and the cameras change places on PGM and PST.

#### How to bring a title on together with the next camera

1. Set the title on KEY 1 with the X732.
2. Push KEY 1 at NEXT, and leave BKGD lit.
3. Select the camera on PST.
4. Push AUTO.

**Result:** The camera and the title come on in one transition.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The link screen blinks NO MIXER. | FlowXer does not answer at the address. | Start FlowXer, and make sure that the address under the screw is correct. |
| CUT changes nothing on the picture. | BKGD and all the keys at NEXT are off. | Push BKGD. |
| You push keys, but the programme does not change. | The panel is on another M/E. | Push 1 at M/E. |

### X732 Keyers

#### What it is for

The X732 sets the four keys of an M/E: layers over the background, such as titles, logos and small pictures. Use it to select what each layer shows and to put it on the air.

#### How it works

ON AIR and TIE work on all four keys directly. MODE, FILL, CLIP and GAIN work on the key that you select at EDIT. FlowXer makes the key over the picture. The M/E keys of the X731 select which four keyers you see.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ON AIR 1 to 4** | Put the key on or off at once. |
| 2 | **TIE 1 to 4** | Take the key in the next transition of the X731. |
| 3 | **EDIT 1 to 4** | Select the key that the controls below set. EDIT 1 is the start. |
| 4 | **LIN** | Uses a fill and a key signal (linear key). |
| 5 | **LUMA** | Cuts the key from the brightness of the picture. |
| 6 | **PIP** | Shows the source as a picture in the picture. |
| 7 | **FILL** | Selects the source of the key, or NONE. It is lit in green while the key is on. |
| 8 | **CLIP** | Sets the brightness at which the key starts, from 0 to 1. It starts at 0.5. |
| 9 | **GAIN** | Sets how hard the edge of the key is, from 0 to 1. It starts at 0.5. |

#### How to put a title over the picture

1. Push EDIT 1.
2. Select the source of the title at FILL.
3. Push LIN for a source with a key signal, or LUMA for white letters on black.
4. Push ON AIR 1.
5. Turn CLIP and GAIN until the edges are clean.

**Result:** The title is over the programme.

#### How to prepare a key and bring it on later

1. Push EDIT 2 and select the source at FILL.
2. Push TIE 2.
3. Push BKGD on the X731 until it is dark.
4. Push AUTO when the key must come.

**Result:** Only the key fades in, and the background stays.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A knob or FILL changes the wrong key. | Another key is selected at EDIT. | Push EDIT of the key that you want. |
| The key is on, but you do not see it. | FILL is NONE, or CLIP is too high. | Select a source, and turn CLIP down. |
| The key goes off with the next transition. | TIE is lit, and a transition toggles a tied key. | Push TIE until it is dark. |

#### Good to know

- A key in a box is set on the X759. A key from a green screen is set on the X743.

### X743 Chroma Keyer

#### What it is for

The X743 takes one colour out of a picture, such as a green screen, so that another picture shows behind it. A separate video server does this work: CasparCG.

#### How it works

The Audio Tap sends your settings to a CasparCG server and reads them back. SET lights only when the server has the settings. The four keys belong to layers of that server. This module has no picture and no input selector: the camera must come to the server in another way. The settings are kept in the Tap when LINK is off.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **KEY 1 to 4** | Select the chroma key that the controls set. A mark shows the keys that are on. |
| 2 | **ON** | Turns the key on or off. |
| 3 | **PICK** | Takes the key colour from a point of your screen. In a browser without this function, a colour window opens. |
| 4 | **MASK** | Shows the mask of the key in place of the picture. White stays, black goes. |
| 5 | **ONLINE, SET, KEY** | ONLINE: the server answers. SET: the server has your settings. KEY: this key is on and works. |
| 6 | **HUE** | Sets the colour that goes away, 0 to 360 degrees. It starts at 120, green. |
| 7 | **RANGE** | Sets how far from HUE a colour also goes away, 0 to 1. It starts at 0.2. |
| 8 | **SOFT** | Sets the width of the soft edge, 0.01 to 1. It starts at 0.1. |
| 9 | **SPILL** | Removes the colour light on the person, for hues this near to the key colour. The range is 0 to 180 degrees, and the start is 40. |
| 10 | **SAT** | Sets the least colour that is keyed, 0 to 1. It starts at 0.2. |
| 11 | **BRIGHT** | Sets the darkest colour that is keyed, 0 to 1. It starts at 0.15. |
| 12 | **KEEP** | Sets how much colour stays where SPILL works, 0 to 1. It starts at 0.5. |
| 13 | **LEFT, TOP, RIGHT, BOTTOM** | Cut the edges of the picture away (a garbage matte), 0 to 1. They start at 0. |
| 14 | **CASPARCG** | Holds the address of the server. Click it to write. The start is this computer, port 5250. |
| 15 | **LINK** | Sends the settings to the server. It starts off. |
| 16 | **DELAY** | Holds the video delay of the keyer that you measured, 0 to 500 ms. It moves no sound now. |

#### How to connect the CasparCG server

1. Start the CasparCG server.
2. Click the CASPARCG screen and write its address and port.
3. Push LINK until it is lit.
4. Look at ONLINE.

**Result:** ONLINE is green, and the server gets the settings.

#### How to key a person before a green screen

1. Push KEY 1, then ON.
2. Push PICK and click the green in the picture.
3. Push MASK.
4. Turn RANGE until the background is black, and SOFT until the edge of the person is clean.
5. Push MASK again and turn SPILL for a natural skin.

**Result:** The other picture shows behind the person.

#### How to remove the edges of the studio

1. Look at which side shows lamps or walls.
2. Turn LEFT, TOP, RIGHT or BOTTOM until they are gone.

**Result:** Only the part with the green screen is left.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The CASPARCG screen blinks NO KEYER. | The server does not answer at this address. | Start the server and check the address and the port. |
| SET stays dark while ONLINE is lit. | You did not change this key yet, or the server did not accept the settings. | Change a setting of the key, then look at SET again. |
| Parts of the person go away. | RANGE is too wide, or the clothes have the key colour. | Turn RANGE down, or turn SAT up. |

### X733 Downstream Keyers

#### What it is for

The X733 has the two last layers of the picture, DSK 1 and DSK 2 (Downstream Keyer). Use them for a logo or a clock that must stay over all pictures and transitions.

#### How it works

A DSK comes after the background and the four keys of the X732, so it is always on top. Each one has its own source and its own time for AUTO. Thus you can fade a logo without a change of the background. FlowXer makes the layers.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **CUT** | Puts the DSK on or off at once. It is lit while the DSK is on the air. |
| 2 | **AUTO** | Fades the DSK on or off in its RATE. |
| 3 | **TIE** | Takes the DSK in the next transition of the X731. |
| 4 | **FILL 1 and FILL 2** | Select the source of the layer, or NONE. |
| 5 | **RATE** | Sets the time of AUTO, from 1 to 250 frames. |

#### How to fade a logo in

1. Select the source of the logo at FILL 1.
2. Turn RATE to 50 frames.
3. Push AUTO of DSK 1.

**Result:** The logo fades in, and CUT of DSK 1 is lit.

#### How to remove the logo together with a transition

1. Push TIE of DSK 1.
2. Push AUTO on the X731.
3. Push TIE again until it is dark.

**Result:** The logo goes off with the change of the picture, and it stays off.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| CUT is lit, but no logo shows. | FILL is NONE, or the source has no picture. | Select the source, and look at it on a monitor. |
| The logo comes and goes with each transition. | TIE is still lit. | Push TIE until it is dark. |
| The logo is not on the programme. | The panel is on another M/E, and each M/E has its own DSKs. | Push 1 at M/E on the X731. |

### X734 Aux Buses

#### What it is for

The X734 sends a source to a destination that is not the programme, such as a studio monitor or a recorder. There are 64 aux buses, and the module shows six at a time.

#### How it works

An aux bus is a route, not a mix. The Audio Tap connects the sender of the source to the receiver of the bus with NMOS (Networked Media Open Specifications) IS-05. For this, the source must have a sender, and the bus must have the address of a receiver. A pick without them is kept, but nothing is connected.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **BANK ▸** | Shows the next six buses. The text beside it tells which ones, such as 1-6. |
| 2 | **AUX 1 to AUX 6** | Select the source of the bus with BACK, NEXT or the list. NONE is the first choice. The screen is green while the route is made. |

#### How to send a camera to a studio monitor

1. Find the bus of the monitor.
2. Click its screen and pick the camera.
3. Wait until the screen is green.

**Result:** The monitor shows the camera, and the programme does not change.

#### How to go to bus 9

1. Push BANK ▸ one time.
2. Make sure that the text shows 7-12.
3. Use the third screen.

**Result:** The third screen has the name AUX 9.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen stays red after a pick. | The source has no sender, or the bus has no receiver address. | Ask the engineer to set the sender and the receiver through the API of the Audio Tap. This face cannot set them. |
| The bus that you need does not show. | Another bank is on the face. | Push BANK ▸ until its number shows. |

### X735 M/E Presets and Macros

#### What it is for

The X735 stores complete looks and brings them back with one key. It also records a sequence of pushes and plays it again. Use it for the opening of a show or a complex change.

#### How it works

A PRESET keeps one M/E: the sources, the transition, its rate, the keys that are on and the chroma keys. A SCENE keeps the whole switcher. FlowXer stores both. A MACRO is a list of your pushes with their timing. The Audio Tap records it and plays it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ME PRESET 1 to 8** | Bring back a stored look of the M/E at once. A mark shows the keys with contents. Each M/E has its own eight. |
| 2 | **STORE (ME PRESET)** | Makes the next PRESET key store the look. It is lit while it waits. |
| 3 | **MACRO 1 to 8** | Play the macro. After REC, the key starts the recording into it. |
| 4 | **REC** | Prepares a recording. The next MACRO key starts it, and a second push on REC stops it. |
| 5 | **SCENE** | Selects scene 1 to 8. |
| 6 | **RECALL** | Brings back the selected scene. |
| 7 | **STORE (SCENE)** | Stores the whole switcher in the selected scene. |

#### How to store a look and use it

1. Set the sources and the keys of the M/E.
2. Push STORE below ME PRESET.
3. Push PRESET 1.
4. Change the picture.
5. Push PRESET 1 again when you need the look.

**Result:** The M/E has the stored sources and keys again.

#### How to record a macro

1. Push REC.
2. Push MACRO 1: the recording starts.
3. Do the pushes at the speed that you want.
4. Push REC to stop.
5. Push MACRO 1 to play it.

**Result:** The switcher does the same pushes with the same timing.

#### How to keep the whole switcher at the end of a day

1. Select a free scene at SCENE.
2. Push STORE below it.
3. Select the scene the next day and push RECALL.

**Result:** All M/Es are as they were.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A PRESET key stored a look, but you wanted to recall it. | STORE was lit. | Push STORE until it is dark before you recall. |
| A PRESET does nothing useful. | It is empty, or it belongs to another M/E. | Look for the mark on the key, and select the correct M/E on the X731. |
| A MACRO key records in place of playing. | REC is lit. | Push REC to stop. |

#### Good to know

- A recall of a look or a scene changes the programme at once. Do not try it on the air.

### X736 Stills and Clips

#### What it is for

The X736 controls the four media players of the vision mixer: two stills and two clips. Use it to start a video at the correct moment.

#### How it works

FlowXer has the players and their files. PLAYER selects one, and the keys work on that one. The players are sources 25 to 28 on the buses, the group MEDIA of the X730. A player that runs is not on the air until you select it there.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PLAYER** | Selects STILL 1, STILL 2, CLIP 1 or CLIP 2. The screen shows PLAYING while it runs. |
| 2 | **PLAY** | Starts the player. It is lit while the player runs. |
| 3 | **STOP** | Stops the player. |
| 4 | **LOOP** | Makes the player start again at the end. |
| 5 | **CUE** | Stops the player at the first frame. |

#### How to play a clip into the programme

1. Select CLIP 1 at PLAYER.
2. Push CUE.
3. Push SHIFT on the X730 until it shows MEDIA.
4. Push C1 in the PST row.
5. Push PLAY, then CUT on the X731.

**Result:** The clip runs on the air from its start.

#### How to run a moving background

1. Select CLIP 2 at PLAYER.
2. Push LOOP until it is lit.
3. Push PLAY.

**Result:** The clip repeats until you push STOP.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| PLAY is lit, but the programme does not show the clip. | The player is not on PGM. | Select it on the buses of the X730. |
| The link screen of the X731 shows REFUSED. | FlowXer has no player with this number. | Ask the engineer to set four clip players in FlowXer. |
| The clip starts in the middle. | It ran before. | Push CUE before PLAY. |

### X759 DVE Boxes

#### What it is for

The X759 puts a key in a box that you can move and make smaller. DVE means Digital Video Effects. Use it for a reporter beside the presenter, or for two people side by side.

#### How it works

The module works on one of the four keys of the X732. KEY selects it, and it is the same selection as EDIT on the X732. With BOX on, FlowXer draws the key at the place and size that you set. With FLY on, AUTO moves the box in or out in place of a fade.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **KEY 1 to 4** | Select the key that the controls set. |
| 2 | **BOX** | Puts the key in a box, or shows it full. |
| 3 | **FLY** | Makes the box fly on and off when you use AUTO. |
| 4 | **Corner keys** | Put the box in the corner that the triangle shows. |
| 5 | **SPLIT** | Places the box for a picture in two halves. |
| 6 | **QUAD** | Places the box for a picture in four parts. |
| 7 | **FULL** | Makes the box as large as the picture. |
| 8 | **ACROSS** | Sets the centre of the box from left to right. 0.5 is the middle, and values under 0 or over 1 are outside the picture. |
| 9 | **DOWN** | Sets the centre of the box from top to bottom, on the same scale. |
| 10 | **SIZE** | Sets the size from 0 to 2. 1 is the whole picture. |

#### How to show a reporter in a corner

1. Push KEY 1.
2. Select the camera of the reporter at FILL on the X732.
3. Push BOX.
4. Push the key of the corner that you want.
5. Push ON AIR 1 on the X732.

**Result:** The reporter is in a small box over the programme.

#### How to move the box to an exact place

1. Push the corner key that is nearest.
2. Turn SIZE for the size.
3. Turn ACROSS and DOWN for the place.

**Result:** The box is where you want it.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The knobs move, but the picture does not change. | BOX is off, or another key is selected. | Push BOX, and look at KEY. |
| The box is not in the picture. | ACROSS or DOWN is under 0 or over 1. | Push a corner key to bring the box back. |
| AUTO fades the box and does not fly it. | FLY is off. | Push FLY. |

### X737 Audio Follow

#### What it is for

The X737 lets the voices cut the cameras: the camera of the person who talks goes on the air. Use it for a talk show with one operator, or as a display of who talks.

#### How it works

Eight detectors, GPI 1 to GPI 8 (General Purpose Interface), listen to the announcer turrets of COMS. When one talks, its lamp lights. With AUTO-FOLLOW on, its camera goes to PST and, after HOLD-OFF, to PGM. When all are quiet, the WIDE camera comes. With AUTO-FOLLOW off, only the lamps work and the director cuts.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **GPI lamps** | Light in amber while that person talks. |
| 2 | **Names** | Show the name of the turret, or of the other detector that you selected. |
| 3 | **EDIT 1 to 8** | Select the GPI that the controls below set. |
| 4 | **SOURCE** | Selects the detector: OFF, a turret, an M458S or an input of the A566. GPI 1 starts on turret 1, and so on. |
| 5 | **CAMERA A** | Selects the camera of this person in SET A. GPI 1 starts with camera 1. |
| 6 | **CAMERA B** | Selects the camera of this person in SET B. GPI 1 starts with source 9. |
| 7 | **PTZ PRESET** | Selects the position, 1 to 6, that a PTZ (pan, tilt, zoom) camera goes to before the cut. OFF is the start. |
| 8 | **Level screen** | Shows the level of the microphone of the turret, or QUIET. |
| 9 | **THRESH** | Sets the level that counts as talk, −70 to 0 dBFS. It starts at −40 dBFS. |
| 10 | **ATTACK** | Sets how long a person must talk before the lamp lights, 0 to 2000 ms. It starts at 150 ms. |
| 11 | **RELEASE** | Sets how long the lamp stays after the talk, 0 to 5000 ms. It starts at 800 ms. |
| 12 | **HOLD-OFF** | Sets the time before the camera is taken, and the least time between two cuts, 0 to 10 s. It starts at 1.5 s. |
| 13 | **SET A, SET B** | Select the set of cameras. The other set helps when a camera is OFF. SET A is the start. |
| 14 | **AUTO-FOLLOW** | Lets the voices cut the cameras. It starts off. |
| 15 | **TAKE** | Selects how the camera comes on: CUT, or AUTO in the RATE of the X731. CUT is the start. |
| 16 | **WIDE** | Selects the camera for silence. STAY keeps the last camera, and is the start. |
| 17 | **WIDE AFT** | Sets how long all must be quiet before the WIDE camera comes, 0.5 to 60 s. It starts at 5 s. |

#### How to set up a talk show with three people

1. Push EDIT 1 and select the turret and the camera of the first person.
2. Do the same with EDIT 2 and EDIT 3.
3. Set SOURCE to OFF for the GPIs that you do not use.
4. Select the total picture at WIDE.
5. Let each person talk, and look at the lamps.
6. Push AUTO-FOLLOW.

**Result:** The camera changes to the person who talks, and to WIDE in a silence.

#### How to stop short noises from cutting

1. Push EDIT of the person.
2. Look at the level screen while the person is quiet.
3. Turn THRESH over that level.
4. Turn HOLD-OFF up.

**Result:** A cough does not change the camera.

#### How to take the control back

1. Push AUTO-FOLLOW until it is dark.
2. Cut with the keys of the X730.

**Result:** The lamps still show who talks, but only you change the camera.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A lamp stays dark while the person talks. | The MIC key of the turret is off, or THRESH is too high. | Open the microphone on the turret, and turn THRESH under the level on the screen. |
| The lamp lights, but the camera does not come. | AUTO-FOLLOW is off, the talk is shorter than HOLD-OFF, or no camera is set. | Push AUTO-FOLLOW, and look at CAMERA A and HOLD-OFF. |
| The cameras change too often. | HOLD-OFF is too short. | Turn HOLD-OFF to 2 s or more. |

### X744 Video Follow

#### What it is for

The X744 lets the picture move the sound: when a camera goes on the air, its channel on the console opens. Use it when each picture has its own sound.

#### How it works

Each of the 64 sources can have one rule: a console channel, a level for on the air and a level for off the air. When the source comes into the programme, the Audio Tap moves the fader of that channel to the ON level. When it leaves, the fader goes to the OFF level. During a dissolve, the sound follows the picture.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **FOLLOW** | Turns the function on or off for all sources. It starts off, and it moves all the channels with a rule when you turn it on. |
| 2 | **LOCK OUT** | Stops the rule of the selected source, so that it moves nothing. |
| 3 | **PROGRAMME M/E 1 to 4** | Select which M/Es count as programme. M/E 1 is on at the start. |
| 4 | **K1 to K4** | Let the sources in these keys count too. They belong to the M/E of the panel, and start on. |
| 5 | **D1 and D2** | Do the same for the two downstream keyers. |
| 6 | **SOURCE** | Selects the source whose rule you see and set. |
| 7 | **CHANNEL** | Selects the console channel, 1 to 128, or NONE. NONE is the start. |
| 8 | **ON** | Sets the level on the air, −80 to +15 dB. It starts at 0 dB. |
| 9 | **OFF** | Sets the level off the air. −80 dB is off, and this is the start. |
| 10 | **ATTACK** | Sets the time of the rise, 0 to 5000 ms. It starts at 100 ms. |
| 11 | **RELEASE** | Sets the time of the fall, 0 to 5000 ms. It starts at 300 ms. |
| 12 | **DELAY** | Sets a wait before the fader moves, 0 to 2000 ms. It starts at 0 ms. |
| 13 | **OVER-RUN** | Keeps the sound on after the picture leaves, 0 to 10000 ms. It starts at 0 ms. |

#### How to let the sound of a camera follow its picture

1. Select the camera at SOURCE.
2. Select its console channel at CHANNEL.
3. Turn ON to 0 dB and OFF to −80 dB.
4. Push FOLLOW.
5. Put the camera on the air.

**Result:** The fader of the channel goes up with the picture and down after it.

#### How to keep the sound of a room under the programme

1. Select the source and its channel.
2. Turn OFF to −20 dB.
3. Turn RELEASE to 1000 ms.

**Result:** The room is loud on its own picture and quiet under the others.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The faders do not move. | FOLLOW is off, or CHANNEL is NONE. | Push FOLLOW, and select the channel of the source. |
| One channel moves, but another one does not. | LOCK OUT is lit for that source. | Select the source at SOURCE and push LOCK OUT. |
| A fader goes back after you move it by hand. | The rule moves it again at the next change of the picture. | Push LOCK OUT for the source, or set its ON level. |
<!-- /made:manual -->

## CHROMA KEYER (X743)

The outside keyer is a **CasparCG** server, run as its own program; the Tap speaks AMCP to it (port 5250) and reads
every setting back, so SET is lit only when the server itself holds the settings. No picture is on the face. The Tap side
is described in `Ward-Beck-Audio-Tap/apps/x-vmix/README.md`. The DELAY is the video latency you measured (CasparCG does
not report one); the audio delay that will follow it is XTM#274 and is not built. CasparCG takes no MXL or ST 2110
input, so the camera must reach it another way.

## AUDIO FOLLOW (X737)

Each turret's audio detector drives a GPI input of the mixer (GPI n = turret n); each GPI names the camera in front of
its announcer in SET A (camera n) and a second one in SET B (camera n + 8).

- A GPI lights while its announcer talks: the turret's mic flow `wbs-coms-mic<n>` (COMS gates it with the turret's MIC
  keys) peaks over the THRESHOLD for the ATTACK; it goes out after the RELEASE. It can follow an M458S detector or an
  A566 input's DIALOG lamp instead.
- AUTO-FOLLOW on: a GPI that lights puts its camera on PST (and recalls its PTZ PRESET); once lit for its HOLD-OFF, and
  HOLD-OFF after the last take, the camera goes to PGM by CUT or AUTO. The last announcer to start talking wins; a cough
  shorter than the HOLD-OFF does not cut. All quiet for WIDE AFTER: the WIDE camera (STAY: the last). SET B's camera
  stands in when the A camera is OFF or a PTZ still moving. AUTO-FOLLOW off: the lamps only.
- The cut goes through the mixer's own keys, so the source tallies and the TALLY bucket's `tally.cams` map light the
  PTZ keys. Each GPI is also an IS-07 tally: `vmix/gpi/<n>/on`, `vmix/gpi/<n>/program`.
- Every setting is an IS-12 parameter (`vmix/follow/...`, `vmix/gpi/<n>/...`); the picks are kept in `vmix.json` and in
  the STATEBASE (`vmix.follow`), so the whole-console `.WBS` carries them.
- POST keys: `{"gpi": n, "source": "turret-3" | "presence-1" | "automix-2" | "off"}`, `{"gpi": n, "camera_a": 3}`,
  `camera_b`, `preset`, `threshold_db`, `attack_ms`, `release_ms`, `hold_off_s`; `{"auto_follow": true}`,
  `{"follow_set": "B"}`, `{"follow_take": "auto"}`, `{"wide": 17}`, `{"wide_after_s": 5}`.

## The Tap side

Crate `wbs-x-vmix` in `Ward-Beck-Audio-Tap/apps/x-vmix` (plugin `vmix`):

```text
GET  /api/vmix         the whole state: link, sources, buses, transition, keyers, DSKs, auxes, presets, scenes,
                         macros, players
POST /api/vmix         one body of keys, e.g. {"pvw": 5}, {"cut": true}, {"auto": true}, {"lever": 0.4},
                         {"trans": "wipe", "pattern": 23}, {"key": 2, "on": true}, {"dsk": 1, "auto": true},
                         {"aux": 3, "source": 7}, {"preset": 2}, {"macro": 1, "record": true},
                         {"link": {"base": "http://host:9620/api/v1", "token": "...", "enabled": true}}
GET  /api/vmix/tally   what is on air (below)
```

Settings are kept in `vmix.json` beside the Tap log. When FlowXer answers, the Tap reads its state back every 250 ms
(`GET /console`, `GET /keyers`). When it does not, the Tap tries once a second, and the face shows NO MIXER.

### On-air state for the PTZ CAMERA SELECT lamps and the POOL MANAGER

`GET /api/vmix/tally`:

```json
{"online": true,
 "pgm": {"n": 3, "id": "cam-3", "name": "JIB"},
 "pvw": {"n": 5, "id": "cam-5", "name": "WIDE"},
 "program": [3, 20], "preview": [5], "in_transition": false}
```

`program` is every source seen on air: the PGM bus, the fills of keys and DSKs that are on, and the PST source while
a transition is part way. `preview` is the PST bus plus the fills of tied keys.

The same state is in the Tap's IS-07 store. Any process can read it with `wbs_tally::value`:

| Path | Value |
|---|---|
| `vmix/src/<n>/program` | bool, n = 1 … 67 |
| `vmix/src/<n>/preview` | bool |
| `vmix/src/<n>/name` | the source's name |
| `vmix/pgm`, `vmix/pvw` | the source number on each bus |

Each source carries an `id` (FlowXer's input id) and an optional `sender`. The sender is the NMOS sender id used for
AUX routes and for the POOL MANAGER, set with `{"source": n, "sender": "<id>"}`.

## Not yet checked against a live FlowXer

- The read-back field names (`program_input_id`, `preview_input_id`, the T-bar `lever`, the keyers' `enabled`) come
  from FlowXer's README. The reader also accepts the other likely spellings. Confirm them against `/docs` (OpenAPI) on
  a test host.
- The wipe pattern is sent as its SMPTE number. FlowXer may name its patterns some other way.
- FlowXer has MIX, WIPE and STINGER, but no DVE transition and no macro route. So the face offers no DVE transition
  (the keyers' boxes are on X759), and macros are recorded and played by the Tap.
- Four M/Es, the 64 inputs, re-entry and the boxes are tested against stand-ins only, not on a FlowXer with a GPU
  (Graphics Processing Unit), and not load tested. FlowXer takes 23 live inputs and clip players together.

## Files

- `web/index.ts`: the faces. It exports `bucket` (`vmix`, `VISION MIXER`, order 30) and `mount`.
- `web/vmix.ts`: the client for `/api/vmix`. It polls only while the bucket is on screen.
- `web/audio-follow.ts`: X737 AUDIO FOLLOW.
- `web/video-effects.ts`: X759 DVE BOXES and X744 VIDEO FOLLOW.
- `web/chroma-keyer.ts`: X743 CHROMA KEYER.
- `web/vmix.css`: the styles, all from theme tokens.
- `module.json`: one entry per module.
- `INTEGRATION.md`: the lines this bucket needs in shared files.
