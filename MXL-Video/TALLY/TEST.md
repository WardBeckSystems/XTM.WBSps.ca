# Test: TALLY (MXL VIDEO)

The TALLY bucket of the MXL VIDEO set ([XTM#203](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/203), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X738 | Tally Master | LIGHTS THE TALLIES FROM THE VISION MIXER |
| X739 | TSL Output | SENDS THE TALLIES AS TSL UMD |
| X754 | Camera Follow | CUTS THE SWITCHER TO THE PERSON WHO TALKS |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/TALLY
node tools/module-test.mjs MXL-Video/TALLY --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-tally`, `cargo test -p wbs-x-camera-follow` | The Tap plugins' own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbtally/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbtally` shows the stage `#vbtallyStage` with at least 9 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbtally.json](test/golden/vbtally.json) |
| `/api/tally`, `/api/camera-follow` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → TALLY (or the address
   `#vbtally/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/tally`: the keys `mode`, `map`, `sources`, `lamps`, `dests`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.
6. On X738, pick lamp 1 and turn the SHOW ring to a show. Put that show in REHEARSE on the S750: make sure that lamp 1
   is amber on programme and that the other lamps stay red. Push REH: make sure that the shows that are OFF AIR go to
   REHEARSE, and that a show that is ON AIR stays ON AIR.
7. On X749, pick a lamp and push VENUE until it follows `venue arena`. Put a show of the arena ON AIR: make sure that
   the lamp is red with every microphone closed, and that it goes dark only when the show is OFF AIR. Make sure that
   it is amber in REHEARSE. Pull the network of the lamp during the show: with V FAIL PGM it stays red. Steps 6 and 7
   are not tested with real lamps.

Last test by hand: not recorded. Not yet tried against real gear.
