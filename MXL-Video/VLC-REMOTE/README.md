# VLC REMOTE (MXL VIDEO)

The keys of one VLC media player: X785 VLC LINK, X786 VLC DECK, X787 VLC PLAYLIST.

1. In VLC: Preferences ▸ All ▸ Interface ▸ Main interfaces ▸ tick **Web**; set the **Lua HTTP password**; restart VLC.
   Or start it with `vlc --extraintf http --http-password <password>`.
2. On X785: click HOST, PORT (8080) and PASSWORD to type them, then push CONNECT.

The Audio Tap relays (`apps/x-vlc`, `POST /api/vlc`): a web page cannot read VLC itself. The address and the password are
kept in the browser.

**Cue, take and countdown.** While CUE (X787) is lit, a press on a file cues it: the name shows yellow, and on the CUED
screen of X785. TAKE plays it. The REMAINING screen of the deck counts the playing file down on red dot matrix.

**Limits.** This rack is not frame accurate and not loudness matched: the web interface of VLC has no timed start and no
loudness control to a target. VLC loads a cued file at TAKE, not before. For loudness-matched sound, play the file from
CARTS with MATCH on. A playout that starts picture and sound on one frame needs another video player
(WardBeckSystems/XTM.WBSps.ca#284).

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X785 VLC Link
- X786 VLC Deck
- X787 VLC Playlist

### X785 VLC Link

#### What it is for

The X785 connects this bucket to one VLC media player, on this computer or on another one. Do this first: the deck and the playlist work only with a link.

#### How it works

VLC has a web interface. The Audio Tap talks to it for you, because a web page cannot do that itself. You give the address, the port and the password of that interface. This browser keeps them. The sound and the picture stay on the computer with VLC.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **State screen** | Shows OFF, PLAYING, PAUSED or STOPPED, or a fault such as NO TAP. NEW TAP means that the Audio Tap is too old. |
| 2 | **HOST** | Holds the address of the computer with VLC. Click it to write. The start is 127.0.0.1, this computer. |
| 3 | **PORT** | Holds the port of the web interface. The start is 8080. |
| 4 | **PASSWORD** | Holds the password that you set in VLC. The screen shows stars. |
| 5 | **CONNECT** | Starts or stops the link. It is lit while the link is wanted. |
| 6 | **CUED** | Shows the name of the file that waits for TAKE. |
| 7 | **Limits** | Tell you that the start is not frame accurate and that the loudness is not matched. |

#### How to connect VLC for the first time

1. Open the preferences of VLC and show all settings.
2. Turn on Web at the main interfaces.
3. Set the Lua HTTP password.
4. Start VLC again.
5. Click PASSWORD and write the same password.
6. Push CONNECT.

**Result:** The state screen is green and shows what VLC does.

#### How to work a VLC on another computer

1. Prepare VLC on that computer in the same way.
2. Click HOST and write its address.
3. Push CONNECT.

**Result:** The deck shows the file of the other computer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The state screen is yellow and shows a fault. | VLC does not answer, or the password is wrong. | Make sure that VLC runs with the Web interface, and write the password again. |
| The state screen shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| The state screen shows NEW TAP. | This Tap has no function for VLC. | Install a newer Audio Tap. |

### X786 VLC Deck

#### What it is for

The X786 has the keys of a player: play, pause, stop, move and volume. Use it to run a file in VLC without a hand on that computer.

#### How it works

Each key sends a command to VLC through the Audio Tap. The screens read VLC again each second, so they are up to one second late. The volume is the volume of VLC itself. For a sound at an exact moment or with matched loudness, use the CARTS bucket.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Title** | Shows the name of the file. |
| 2 | **Time** | Shows the position and the length of the file. |
| 3 | **REMAINING** | Counts down to the end of the file. |
| 4 | **PREV** | Goes to the file before. |
| 5 | **PLAY** | Plays the file. It is green while VLC plays. |
| 6 | **PAUSE** | Stops at this position. A second push continues. |
| 7 | **STOP** | Stops the file. |
| 8 | **NEXT** | Goes to the file after. |
| 9 | **SEEK -60 S to +60 S** | Move 60 s or 10 s back or forward. |
| 10 | **VOLUME screen** | Shows the volume of VLC in per cent. 100 % is the normal level. |
| 11 | **DOWN and UP** | Change the volume by 5 %. The range is 0 to 200 %. |
| 12 | **MUTE** | Sets the volume to 0, and back to its last value. It is lit at 0. |
| 13 | **SHUFFLE** | Plays the files in any order. |
| 14 | **LOOP** | Starts the playlist again at its end. |
| 15 | **REPEAT** | Plays the same file again and again. |
| 16 | **FULL** | Shows the picture on the whole screen of the computer with VLC. |

#### How to play a file and stop before its end

1. Start the file on the X787.
2. Look at REMAINING.
3. Push PAUSE at the point that you want.

**Result:** VLC stands at this position, and PAUSE is lit.

#### How to show a video to an audience

1. Push FULL.
2. Push LOOP and REPEAT until they are dark.
3. Push PLAY.
4. Push UP or DOWN for the volume.

**Result:** The video fills the screen and runs one time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screens show only lines. | There is no link to VLC. | Push CONNECT on the X785. |
| VLC plays, but there is no sound. | MUTE is lit, or the volume of that computer is down. | Push MUTE, then look at the computer with VLC. |
| The same file starts again and again. | REPEAT is lit. | Push REPEAT until it is dark. |

### X787 VLC Playlist

#### What it is for

The X787 shows the playlist of VLC and starts a file with one push. With CUE you can select the next file first and start it later.

#### How it works

The list comes from VLC. Make it there: this module cannot add files. Eight names show at a time. A green name plays, a yellow name is cued, and the others are red. The module reads the list again each five seconds. VLC opens a cued file only at TAKE, so the start is not immediate.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **File names** | Play the file when you push the name. While CUE is lit, a push only cues the file. |
| 2 | **Page screen** | Shows the page, the number of pages and the number of files. |
| 3 | **CUE** | Changes a push on a name from play to cue. It stays lit until you push it again. |
| 4 | **TAKE** | Plays the cued file. It is lit while a file is cued. |
| 5 | **BACK** | Shows the eight files before. |
| 6 | **NEXT** | Shows the eight files after. |

#### How to cue a file and start it on a sign

1. Push CUE until it is lit.
2. Push the name of the file: it is now yellow.
3. Wait for the sign.
4. Push TAKE.

**Result:** The file plays, its name is green, and the CUED screen of the X785 is empty.

#### How to play a file at once

1. Make sure that CUE is dark.
2. Push BACK or NEXT until the name shows.
3. Push the name.

**Result:** VLC plays the file and leaves the one before.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The list is empty. | VLC has no files in its playlist, or there is no link. | Add the files in VLC, and look at CONNECT on the X785. |
| A push on a name does not play the file. | CUE is lit. | Push TAKE, or push CUE until it is dark. |
| The cued file is gone. | Somebody removed it from the playlist, or the link stopped. | Look at the state screen of the X785, then cue the file again. |
<!-- /made:manual -->
