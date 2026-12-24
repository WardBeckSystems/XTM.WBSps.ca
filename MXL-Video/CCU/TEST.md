# Test: CCU (MXL VIDEO)

The CCU bucket of the MXL VIDEO set ([XTM#194](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/194), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X720 | CCU Master | PAINTS A CAMERA: IRIS, BLACK, GAIN, GAMMA, SHUTTER |
| X721 | CCU RGB Gain | WHITE BALANCE: R, G, B GAIN AND AUTO WB |
| X722 | CCU RGB Black | BLACK BALANCE: R, G, B BLACK |
| X723 | CCU Functions | BARS, GAMUT CLIP, SATURATION, SCENES 1-4 |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/CCU
node tools/module-test.mjs MXL-Video/CCU --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-ccu` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbccu/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbccu` shows the stage `#vbccuStage` with at least 4 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbccu.json](test/golden/vbccu.json) |
| `/api/ccu` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → CCU (or the address
   `#vbccu/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/ccu`: the keys `rcps`, `cams`
4. FUNCTIONS, bottom screw: CAMERA MODEL steps STANDARD, BRC-X400, BRC-X1000, ILME-FR7; with a VISCA address, BARS and
   GAMMA are lit (not dimmed) on a BRC-X400.
5. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
6. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.
