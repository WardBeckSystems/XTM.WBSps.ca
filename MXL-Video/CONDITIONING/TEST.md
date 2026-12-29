# Test: CONDITIONING (MXL VIDEO)

The CONDITIONING bucket of the MXL VIDEO set ([XTM#200](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/200), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X725 | Frame Sync | SYNCS, DELAYS AND LEVELS A REMOTE FEED |
| X726 | Colour Correct | GAIN, PEDESTAL, SATURATION AND CLIPS ON A FLOW |
| X727 | Frame Rate | CONVERTS THE FRAME RATE, DEINTERLACES |
| X728 | Scaler | CUTS A RATIO OR A RECTANGLE AND SCALES IT |
| X729 | Dynamic Range | CONVERTS BETWEEN HDR AND SDR PICTURES |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/CONDITIONING
node tools/module-test.mjs MXL-Video/CONDITIONING --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-conditioning` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbconditioning/mxl` (the MXL look). The page must wear the MXL look; the VIDEO key `vbconditioning` shows the stage `#vbconditioningStage` with at least 3 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbconditioning.json](test/golden/vbconditioning.json) |
| `/api/conditioning` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

X728 is on the second tab of the bay, which the checks above do not show. Its own test opens that tab on a built XTM,
with a stand-in for the Tap's scaler (CI runs it): every key and knob is on its module, and the RATE and SCAN rings and preset 1
send and say the frame rate, also with a Tap that has no rate or scan setting.

```sh
npx vite build --outDir /tmp/build --emptyOutDir
npm run test:scaler-face -- --dir /tmp/build
```

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → CONDITIONING (or the address
   `#vbconditioning/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/conditioning`: the keys `fs`, `cc`, `frc`, `links`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Tried 2026-12-28 on a test host: the built faces in headless Chrome drove a sealed test Audio Tap, the real
mxl-color-corrector 1.2.5 and mxl-frame-rate-converter 1.0.0 with live MXL flows from mxl-test-player 1.3.4, and APPLY
restarted both containers. MOTION was not tried: it needs a supported GPU
([XTM#388](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/388)). Not yet tried against real cameras.
