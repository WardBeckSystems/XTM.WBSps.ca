# Test: LIGHTING (MXL VIDEO)

The LIGHTING bucket of the MXL VIDEO set ([XTM#206](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/206), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X780 | Light Scenes | THE RIG BY SCENE AND CUE |
| X781 | Light Channels | KEY, FILL, BACK AND SET OF ONE FLOOR |
| X782 | sACN Out | THE RIG SENT AS sACN OR Art-Net, ONE UNIVERSE A FLOOR |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/LIGHTING
node tools/module-test.mjs MXL-Video/LIGHTING --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-lighting` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vblighting/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vblighting` shows the stage `#vblightingStage` with at least 3 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vblighting.json](test/golden/vblighting.json) |
| `/api/lighting` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → LIGHTING (or the address
   `#vblighting/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/lighting`: the keys `scenes`, `live`, `armed`, `fade_s`, `master`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.

Last end-to-end test: 2026-12-24, on the same kind of sealed test host: the NODE address typed on the face, PROTOCOL to
ART-NET and back with ArtDmx read on the wire, the MASTER fader, a bump key, and one fader of the 24 (it moved only its
fixture).

Before that: 2026-12-23, on a sealed test host (its own network, no sound devices): the face in headless Chrome
on a test Tap, a sACN receiver reading the wire. CUE GO / BACK, the faders, the colour temperature knob, the SCENE, FADE,
UNIVERSE, SLOTS and PRIORITY rings and SACN DMX OUTPUT all reached the wire or the Tap. No lighting node or desk was used.
