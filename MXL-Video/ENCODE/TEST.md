# Test: ENCODE (MXL VIDEO)

The ENCODE bucket of the MXL VIDEO set ([XTM#204](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/204), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X755 | Encoder | SENDS THE PROGRAMME OUT BY SRT, WITH FAILOVER AND ENCRYPTION |
| X756 | Monitor Out | ROUTES A FLOW TO A MONITOR CHANNEL (IS-05) |
| X757 | Record Destination | RECORDS IN OBS AND PICKS ITS SCENE |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/ENCODE
node tools/module-test.mjs MXL-Video/ENCODE --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-encode` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbencode/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbencode` shows the stage `#vbencodeStage` with at least 3 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbencode.json](test/golden/vbencode.json) |
| `/api/x-encoder`, `/api/x-monitor-out`, `/api/x-record` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → ENCODE (or the address
   `#vbencode/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/x-encoder`: the keys `link`, `dests`, `state`, `on_air`
   - `GET /api/x-monitor-out`: the keys `link`, `channel`, `channels`, `sources`
   - `GET /api/x-record`: the keys `link`, `recording`, `timecode`, `scenes`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.
