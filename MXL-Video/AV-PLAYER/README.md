<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# A/V PLAYER (PLAYOUT)

A playlist of picture and sound files with cue, play and next, and a short loop player held in memory: X793 A/V CUE,
X794 A/V DECK, X795 A/V PLAYLIST, X796 A/V LOOP. The Audio Tap plays it (`apps/x-player`, `GET` / `POST /api/avplayer`).

1. Put media files in `Videos/Playout` of the user that runs the Tap (or set `WBS_AVPLAYER_DIR`). The computer needs
   GStreamer (`gst-launch-1.0`, `gst-discoverer-1.0`, the base, good and libav plugins) and libmxl.
2. On X795: FILES, press each file to add it (or ALL), then FILES again.
3. Press an entry to cue it. X793 says OPENING, then READY with its length and the MATCH gain.
4. PLAY starts it on the next frame. REMAINING counts it down. With AUTO the next file follows with no gap; LOOP repeats
   the file with no gap; NEXT takes the next one now.

The picture and the sound of a file start on one frame boundary; the sound of each frame is written at the samples of
that frame. The output is the MXL flows `A/V PLAYER` (video and audio, folder `domain-wbs-avplayer`) and the engine flow
`wbs-avplayer-1` (the loop player: `wbs-avplayer-2`), which the router and the meters take.

**Limits.** Progressive output only, BT.709, stereo sound. A file of more than one hour is refused. The loop player
holds 1.5 GB of pictures at most (about 10 seconds at 1920 x 1080, 25 frames a second; set
`WBS_AVPLAYER_LOOP_BYTES`). A gain upward of MATCH stops at a true peak of -1 dBTP (X793 shows PEAK); there is no limiter. X793 shows the gain of the
file on air (AIR) and of the cued file, or that it is not matched or not measured. No file is changed.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X793 A/V Cue
- X794 A/V Deck
- X795 A/V Playlist
- X796 A/V Loop

### X793 A/V Cue

#### What it is for

The X793 shows what is on air, what is cued, and the time that remains. Watch it while you play files with the X794. It has no keys.

#### How it works

The Audio Tap opens the cued file before you need it. The CUED part shows OPENING while it does this, then READY. When the cued file starts, its name goes to the ON AIR part and the Tap cues the next file of the X795. With MATCH on, the Tap also calculates a gain that brings each file to −23 LUFS (Loudness Units relative to Full Scale).

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **State** | Shows ON AIR while a file plays and STOPPED when no file plays. It shows NO TAP when the Audio Tap does not answer. |
| 2 | **ON AIR file** | Shows the name of the file on air, in green. |
| 3 | **REMAINING** | Counts down the time to the end of the file on air, in red. |
| 4 | **CUED file** | Shows the name of the file that plays next, in yellow. |
| 5 | **Ready screen** | Shows OPENING while the Tap opens the cued file. Then it shows READY and the length. |
| 6 | **MATCH GAIN on air** | Shows AIR and the gain in dB of the file on air, or NOT MATCHED. |
| 7 | **MATCH GAIN cued** | Shows the gain that the cued file gets. PEAK means that the true peak limits the gain. NOT MEASURED means that there is no loudness value. MATCH OFF means that no gain is used. |
| 8 | **FAULT** | Shows why the last file did not open, or why there is no output. |

#### How to make sure that the next file is ready

1. Push a file in the list of the X795.
2. Read the name in the CUED part.
3. Wait until OPENING changes to READY.
4. Read the length beside READY.
5. Read FAULT and make sure that it shows no message.

**Result:** The CUED part shows the correct file and READY. PLAY on the X794 starts it on the next frame.

#### How to count down to the end of a file

1. Look at the state screen and make sure that it shows ON AIR.
2. Read the time in REMAINING.
3. Read the CUED name to see the file that follows.
4. Tell the crew when REMAINING comes to the time that you agreed.

**Result:** You know the time of the end, and you know what follows.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The state screen shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. The screens fill again by themselves. |
| FAULT shows INSTALL A NEWER AUDIO TAP. | The Audio Tap that runs has no A/V player. | Install a newer Ward-Beck Audio Tap. |
| The cued file does not become READY and FAULT shows a message. | The Tap cannot open the file, for example because it is longer than 1 hour. | Read the message, correct the file, and cue it again. |
| The gain screen shows PEAK and a quiet file stays quiet. | More gain would put the true peak above −1 dBTP. The player has no limiter. | Use a file with lower peaks, or raise the level later in the chain. |

#### Good to know

- MATCH never changes the file on the disk. The gain is set when the file starts, so the level does not step.

### X794 A/V Deck

#### What it is for

The X794 plays the files of the X795 to air. Picture and sound start on the same frame. Use it to run a programme from files, one at a time or as a list.

#### How it works

The deck makes one video flow and one stereo audio flow in MXL (Media eXchange Layer), both named A/V PLAYER. The sound also goes to the Tap engine. PLAY puts the cued file on air. Then the Tap cues the next file, and AUTO, LOOP and REPEAT say what follows. When nothing plays, the output is black and silence.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PLAY** | Starts the cued file on the next frame. With no file cued, it takes the next file of the list. The key is green. |
| 2 | **NEXT** | Goes to the next file now, before the end of the file on air. It also leaves a file that LOOP repeats. |
| 3 | **STOP** | Stops the file on air at once. The output is black and silence. The key is red. |
| 4 | **AUTO** | When lit, the next file follows by itself without a gap. It is on at first. |
| 5 | **LOOP** | When lit, the file on air starts again at its end without a gap. It is off at first. |
| 6 | **REPEAT** | When lit, the list starts again after its last file. It is off at first. |
| 7 | **MATCH** | When lit, each file that starts is brought to −23 LUFS (Loudness Units relative to Full Scale). It is on at first. |
| 8 | **FORMAT** | Shows the picture format and frame rate of the output. Push the screen for the next format. This works only while nothing is on air. The first format is 1920x1080p25. |

#### How to play a list without gaps

1. Fill the list on the X795 and cue the first file.
2. Push AUTO until it is lit.
3. Make sure that LOOP and REPEAT are dark.
4. Wait until the X793 shows READY.
5. Push PLAY.

**Result:** The files play one after the other, and the output goes to black after the last one.

#### How to play one file and then stop

1. Push AUTO until it is dark.
2. Cue the file on the X795.
3. Push PLAY when the X793 shows READY.
4. Push PLAY again when you want the next file.

**Result:** The file plays to its end. The next file is cued, but it does not start.

#### How to take the output to another module

1. Go to the module that must take the signal.
2. Open its source list.
3. Pick the video or audio flow with the name A/V PLAYER.

**Result:** The other module gets the picture or the sound of the deck.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| PLAY does nothing. | The list is empty, or the Tap still opens the file. | Add a file on the X795, and wait for READY on the X793. |
| The FORMAT screen does not change. | A file is on air on the deck or on the X796 loop. | Push STOP on both modules, then push FORMAT. |
| Black shows between two files with AUTO lit. | The next file was not open at the end of the last one. | Cue files earlier. The next file starts as soon as it is open. |
| No picture arrives, and the X793 shows a fault. | The Tap cannot write MXL flows on this computer, for example because libmxl is missing. | Read the FAULT screen of the X793 and install what it asks for. |

#### Good to know

- The output is progressive, with BT.709 colour and stereo sound.
- A change of format opens the cued file again.

### X795 A/V Playlist

#### What it is for

The X795 holds the list of files that the X794 plays. Use it to add files, to take files out, and to cue one.

#### How it works

The Tap reads the media folder of the user that runs it: Videos/Playout, and folders to two levels below it. The eight rows show the playlist, or the folder while FILES is lit. A push on a row cues that file or adds it. The Tap saves the list.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Rows** | Eight file names for each page. Yellow is cued, green is on air, red is each other file. Push a row to cue it. While FILES is lit, a push adds the file. |
| 2 | **Page screen** | Shows the page, the number of pages and the number of files. |
| 3 | **FILES** | When lit, the rows show the media folder, not the playlist. |
| 4 | **ALL** | Adds each file of the media folder to the end of the list. |
| 5 | **REMOVE** | When lit, a push on a row takes that file out of the list. The key is red. The file on the disk stays. |
| 6 | **BACK and NEXT** | Turn the page. |
| 7 | **SCAN** | Reads the media folder again. Use it after you copy new files there. |

#### How to make a list from the media folder

1. Copy the files to Videos/Playout on the computer that runs the Tap.
2. Push SCAN.
3. Push FILES until it is lit.
4. Push each file in the order that you want.
5. Push FILES again to see the list.

**Result:** The list shows your files in the order in which you pushed them.

#### How to cue a file

1. Make sure that FILES and REMOVE are dark.
2. Push BACK or NEXT to find the page.
3. Push the row of the file.

**Result:** The name is yellow, and the X793 shows it in its CUED part.

#### How to take a file out of the list

1. Make sure that FILES is dark.
2. Push REMOVE until it is lit.
3. Push the row of the file.
4. Push REMOVE again to put it out.

**Result:** The file is gone from the list, but not from the disk.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A new file does not show in FILES. | The Tap read the folder before the copy, or the file is too deep in the folders. | Put the file in Videos/Playout, not more than two folders deep. Then push SCAN. |
| A push on a row takes the file out of the list. | REMOVE is lit. | Push REMOVE to put it out, then add the file again with FILES. |
| A push on a row adds a file but does not cue it. | FILES is lit. | Push FILES to put it out, then push the row. |

#### Good to know

- The list holds 500 files, and the folder view shows 1000.
- An engineer can set a different media folder with WBS\_AVPLAYER\_DIR.

### X796 A/V Loop

#### What it is for

The X796 repeats one short clip from memory. Use it for a moving background, a holding picture or an ident that must not stop.

#### How it works

LOAD reads the whole clip into memory, up to 1.5 GB. That is approximately 10 s of 1920 × 1080 at 25 frames a second. The clip then repeats without a gap. The loop has its own video and audio output, apart from the X794, but it uses the same format and MATCH.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **State** | Shows LOOPING while the clip plays, and STOPPED when it does not. |
| 2 | **FILE** | Shows the file that LOAD takes. Push the screen for the next file of the media folder. |
| 3 | **LOAD** | Reads the file into memory. The key is lit while a clip loads or waits there. |
| 4 | **PLAY** | Starts the loop. |
| 5 | **STOP** | Stops the loop. The output is black and silence. The clip stays in memory, back at its start. |
| 6 | **REMAINING** | Counts down to the end of this pass of the clip. |
| 7 | **FAULT** | Shows why the clip did not load. |

#### How to run a background loop

1. Copy the clip to Videos/Playout and push SCAN on the X795.
2. Push the FILE screen until it shows the clip.
3. Push LOAD.
4. Wait until LOAD is lit and FAULT shows no message.
5. Push PLAY.

**Result:** The clip repeats until you push STOP.

#### How to change to a different clip

1. Push STOP.
2. Push the FILE screen until it shows the new clip.
3. Push LOAD.
4. Push PLAY.

**Result:** The new clip repeats.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| FAULT shows a message after LOAD. | The clip is too long for the memory limit, or the Tap cannot read it. | Cut the clip shorter, or set a smaller FORMAT on the X794. Then push LOAD again. |
| PLAY does nothing. | No clip is in memory. | Push LOAD first, then PLAY. |
| The clip that you want is not in the FILE list. | The file is not in the media folder, or the Tap has not read the folder again. | Copy the file to the folder and push SCAN on the X795. |

#### Good to know

- A change of FORMAT on the X794 takes the clip out of memory. Load it again after the change.
<!-- /made:manual -->
