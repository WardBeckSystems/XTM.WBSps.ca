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
