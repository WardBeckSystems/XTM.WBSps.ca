# Test: GATEWAYS (MXL VIDEO)

The GATEWAYS bucket of the MXL VIDEO set ([XTM#199](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/199), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X760 | ST 2110 In/Out | ST 2110 VIDEO IN AND OUT OF THE MXL DOMAIN |
| X761 | SRT In/Out | SRT VIDEO IN AND OUT OF THE MXL DOMAIN |
| X762 | SDI In/Out | SDI VIDEO IN AND OUT OF THE MXL DOMAIN |
| X763 | Intercom Bridge | TALKTOME TALKERS INTO THE INTERCOM |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/GATEWAYS
node tools/module-test.mjs MXL-Video/GATEWAYS --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-gateways` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbgateways/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbgateways` shows the stage `#vbgatewaysStage` with at least 4 modules, each model above, and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbgateways.json](test/golden/vbgateways.json) |
| `/api/gateways` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → GATEWAYS (or the address
   `#vbgateways/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/gateways`: the keys `links`, `st2110`, `srt`, `sdi`, `intercom`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.
