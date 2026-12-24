# VLC REMOTE (MXL VIDEO)

The keys of one VLC media player: X785 VLC LINK, X786 VLC DECK, X787 VLC PLAYLIST.

1. In VLC: Preferences ▸ All ▸ Interface ▸ Main interfaces ▸ tick **Web**; set the **Lua HTTP password**; restart VLC.
   Or start it with `vlc --extraintf http --http-password <password>`.
2. On X785: click HOST, PORT (8080) and PASSWORD to type them, then push CONNECT.

The Audio Tap relays (`apps/x-vlc`, `POST /api/vlc`): a web page cannot read VLC itself. The address and the password are
kept in the browser.
