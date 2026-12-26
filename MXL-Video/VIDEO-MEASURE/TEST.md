# Test: VIDEO MEASURE (MXL VIDEO)

The VIDEO MEASURE bucket of the MXL VIDEO set ([XTM#205](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/205), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X775 | Video Input Meter | AVG LUMA, EDITS AND EDIT TEMPO, AS NUMBERS |
| X776 | Scope Setup | MODE AND SOURCE OF THE MXL SCOPE |
| X777 | Video Signal Probe | BLACK, FREEZE AND LOSS ALARMS, WITH AUDIO'S |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/VIDEO-MEASURE
node tools/module-test.mjs MXL-Video/VIDEO-MEASURE --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-vmeasure` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbvmeasure/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbvmeasure` shows the stage `#vbvmeasureStage` with at least 3 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbvmeasure.json](test/golden/vbvmeasure.json) |
| `/api/vmeasure` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → VIDEO MEASURE (or the address
   `#vbvmeasure/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/vmeasure`: the keys `sources`, `meter`, `scope`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.
