<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# REPLAY / ISO — MXL VIDEO bucket

Instant replay and ISO record as keys, a lever and lamps (XTM #198, umbrella #185). Control only: no picture.
Shown in the MXL look, MXL VIDEO ▸ REPLAY / ISO.

| Model | Module | Controls |
|---|---|---|
| X750 | REPLAY CONTROL (2 wide) | LSM channel ring, ANGLE (one key per camera), SPEED 25/50/75/100, POSITION lever (top = live, bottom = WINDOW s back), orange WINDOW knob, MARK IN/OUT, PLAY, LIVE, TO AIR |
| X751 | ISO RECORD | REC per camera (red), its yellow name and frames lamp, REC ALL, STOP ALL, DISK LEFT, RESTART lamp |
| X752 | CLIPS / PLAYLIST | CLIP ring, MAKE, SHOT, ADD (to list); PLAYLIST ring, CUE, PLAY, NEXT; time LEFT |

X753 is kept free for this bucket.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X750 Replay Control
- X751 ISO Record
- X752 Clips / Playlist

### X750 Replay Control

#### What it is for

The X750 plays back what a camera saw some seconds ago, at normal speed or in slow motion. Use it for an instant replay in sport.

#### How it works

The mxl-replay records the cameras that are set to record on the X751. The module drives one of its replay channels, LSM A to LSM D (Live Slow Motion). The lever goes back in time. The marks IN and OUT say which part is the replay. TO AIR starts the replay, but the vision mixer must take the channel to air.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows NO TAP or NO REPLAY when there is a fault. |
| 2 | **Channel name** | Shows the replay channel. |
| 3 | **Timecode** | Shows the time of the picture that the channel plays. |
| 4 | **State** | Shows the state and the speed. |
| 5 | **CHANNEL** | Picks the replay channel, LSM A to LSM D. |
| 6 | **ANGLE** | Picks the camera. The time stays the same. |
| 7 | **SPEED %** | 25, 50, 75 or 100 % of the real speed. It starts at 100. |
| 8 | **MARK IN** | Marks the start of the replay at the present position. |
| 9 | **MARK OUT** | Marks the end of the replay at the present position. |
| 10 | **PLAY** | Plays or stops at the lit speed. |
| 11 | **LIVE** | Goes back to the live picture. |
| 12 | **TO AIR** | Goes to the IN mark and plays at the lit speed. The key is red. |
| 13 | **POSITION** | The top is live, and the bottom is WINDOW back. A move stops the picture at that time. |
| 14 | **WINDOW** | Sets the travel of the lever from 5 to 600 s. It starts at 60 s. |

#### How to play a goal again in slow motion

1. Pull POSITION down until you see the start of the action.
2. Push MARK IN.
3. Push PLAY, then push MARK OUT at the end of the action.
4. Push 50 at SPEED %.
5. Take the replay channel to preview on the vision mixer.
6. Push TO AIR and cut to the channel.

**Result:** The replay rolls from the IN mark at half speed, and the mixer has it on air.

#### How to show the same moment from another camera

1. Stop the picture at the moment that you want.
2. Push a different ANGLE key.
3. Push PLAY.

**Result:** The new camera shows the same moment.

#### How to find a moment exactly

1. Turn WINDOW down to approximately 10 s.
2. Move POSITION to the moment.
3. Push MARK IN.

**Result:** Small movements of the lever give small steps in time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The viewers do not see the replay. | TO AIR only rolls the replay. The mixer still has another source on air. | Cut to the replay channel on the vision mixer. |
| An angle has no picture for that time. | That camera was not recorded. | Push REC for the camera on the X751. |
| The lever does not go far enough back. | WINDOW is too short. | Turn WINDOW up. |
| The alarm shows NO REPLAY. | The mxl-replay does not answer. Its usual port is 8150. | Start the mxl-replay. |

#### Good to know

- Push LIVE after each replay, so that the channel is ready for the next one.

### X751 ISO Record

#### What it is for

The X751 records each camera to its own file. ISO means isolated: one recording for each camera. Use it for replays and for a later edit.

#### How it works

The mxl-replay writes the files on its own disk. A change of a REC key takes effect when the mxl-replay starts the next time. The amber RESTART lamp then lights. The time left comes from the free disk space and the rate at which the replay writes now.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows NO TAP or NO REPLAY when there is a fault. |
| 2 | **REC** | Only with a Tap and a replay that has cameras. One key for each camera. It is red when the camera is set to record. |
| 3 | **Camera names and lamps** | Only with a Tap and a replay that has cameras. The name of each camera, and a red lamp while its frames arrive. |
| 4 | **REC ALL** | Sets each camera to record. |
| 5 | **STOP ALL** | Sets no camera to record. |
| 6 | **DISK LEFT** | Shows the hours and minutes that fit on the disk. |
| 7 | **RESTART** | Amber when a change waits for a restart of the replay. |

#### How to record all cameras for a show

1. Push REC ALL some time before the show.
2. Look at the RESTART lamp.
3. Restart the mxl-replay if the lamp is amber.
4. Make sure that each camera lamp is red.
5. Read DISK LEFT and compare it with the length of the show.

**Result:** Each REC key is red, and each red lamp shows frames.

#### How to record one more camera

1. Push REC of the camera.
2. Wait for a moment when you need no replay.
3. Restart the mxl-replay.
4. Look at the lamp of the camera.

**Result:** The camera records, and RESTART is dark.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| REC is red, but the lamp of the camera is dark. | No frames arrive, or the change waits for a restart. | Look at RESTART first. Then look at the camera. |
| DISK LEFT is too short. | The disk is almost full, or too many cameras record. | Remove old recordings on the replay computer, or record fewer cameras. |
| The module shows no camera. | The Tap or the replay does not answer, or the replay has no inputs. | Read the alarm screen, then start what is missing. |

#### Good to know

- Do not restart the mxl-replay during a show. The replays stop until it runs again.

### X752 Clips / Playlist

#### What it is for

The X752 keeps replays as clips and plays them, one at a time or as a list. Use it to make the best moments for half time.

#### How it works

A clip is the part between IN and OUT on the X750, on the camera of that moment. The clips and the lists are in the mxl-replay. They play on the channel that the X750 shows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Alarm screen** | Shows NO TAP or NO REPLAY when there is a fault. |
| 2 | **CLIP** | Picks a clip. It shows NO CLIPS when there are none. |
| 3 | **MAKE** | Makes a clip from the IN and OUT marks of the channel. |
| 4 | **SHOT** | The first push cues the clip on the channel. The second push plays it. |
| 5 | **ADD** | Puts the clip at the end of the playlist. It makes a list when there is none. |
| 6 | **PLAYLIST** | Picks a playlist. It shows NO LISTS when there are none. |
| 7 | **CUE** | Puts the first clip of the list on the channel and waits. |
| 8 | **PLAY** | Plays the list. |
| 9 | **NEXT** | Plays the clip that waits. |
| 10 | **LEFT** | Shows the time to the end of the list. |

#### How to keep a replay as a clip

1. Set MARK IN and MARK OUT on the X750.
2. Push MAKE.
3. Step CLIP to the new clip.

**Result:** The new clip is in the CLIP list.

#### How to play the best moments as a list

1. Step CLIP to the first clip and push ADD.
2. Do this for each other clip, in order.
3. Push CUE.
4. Take the replay channel to air on the vision mixer.
5. Push PLAY.

**Result:** The clips play one after the other, and LEFT counts down.

#### How to play one clip

1. Step CLIP to the clip.
2. Push SHOT to cue it.
3. Push SHOT again to play it.

**Result:** The clip plays on the channel.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| MAKE does nothing. | The channel has no IN or no OUT mark. | Set MARK IN and MARK OUT on the X750, then push MAKE. |
| The list stops after a clip. | That entry waits for the operator. | Push NEXT. |
| The clip plays on the wrong channel. | The X750 shows a different channel. | Pick the channel at CHANNEL on the X750. |
<!-- /made:manual -->

## How it runs

- Face: `web/index.ts` (`bucket`, `mount`), `web/api.ts`, `web/replay.css`. Reads `/api/x-replay`, `/api/x-iso`,
  `/api/x-clips` each 500 ms while the bucket shows; POSTs on a press only.
- Tap: `Ward-Beck-Audio-Tap/apps/x-replay` (crate `wbs-x-replay`), three plugins `x-replay`, `x-iso`, `x-clips`.
  Every control is an IS-12 parameter, every lamp (bool) an IS-07 tally.
- Far end: [mxl-replay](https://github.com/LeeO86/mxl-replay) (GPL-3.0) as its own process, spoken to over its HTTP
  API only (default `http://127.0.0.1:8150`; `WBS_MXL_REPLAY_URL` or `POST /api/x-replay {"url": …}`). None of its
  code is copied, linked or translated.
- The controls follow SPOG `iso-recorder` (replay angle / speed / position / mark / play / to air; ISO lanes; RECORD
  ALL; disk); none of its graphics.

## Tests

`cargo test -p wbs-x-replay` (mock HTTP far end; 10 tests). Against a running mxl-replay 1.9.1:
`WBS_REAL_REPLAY_URL=http://… cargo test -p wbs-x-replay real -- --ignored`.

A REC key takes effect when mxl-replay next starts (the RESTART lamp says so). DISK LEFT is worked out from the free
bytes and the write rate of the far end's `/metrics`.
