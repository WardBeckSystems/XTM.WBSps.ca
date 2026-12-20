# Test: REPLAY / ISO (MXL VIDEO)

The REPLAY / ISO bucket of the MXL VIDEO set ([XTM#198](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/198), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X750 | Replay Control | PLAYS BACK A REPLAY CHANNEL: ANGLE, SPEED, POSITION, MARKS, TO AIR |
| X751 | ISO Record | RECORDS EACH CAMERA TO DISK |
| X752 | Clips / Playlist | MAKES CLIPS AND PLAYS THEM IN LISTS |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/REPLAY
node tools/module-test.mjs MXL-Video/REPLAY --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-replay` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbreplay/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbreplay` shows the stage `#vbreplayStage` with at least 3 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbreplay.json](test/golden/vbreplay.json) |
| `/api/x-replay`, `/api/x-iso`, `/api/x-clips` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → REPLAY / ISO (or the address
   `#vbreplay/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/x-replay`: the keys `link`, `channel`, `channels`, `angle`, `speed`, `position`
   - `GET /api/x-iso`: the keys `link`, `cameras`
   - `GET /api/x-clips`: the keys `link`, `clips`, `playlists`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.
