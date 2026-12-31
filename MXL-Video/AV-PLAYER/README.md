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
