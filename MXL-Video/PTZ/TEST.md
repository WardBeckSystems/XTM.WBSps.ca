# Test: PTZ (MXL VIDEO)

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/PTZ
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-ptz` | Against the VISCA simulator (`ptz-sim`) on 127.0.0.1: the camera list and a move that turns the head, release stops within 100 ms, the 1 s deadman, latest-wins speed, RATE, the lens and AUTO IRIS, PED / DOLLY only where the head has them, store → move → recall flies back, PATH, LOOK-AT, the subnet scan, Pelco-D over TCP, FreeD read-back, select / tally / names, TSL tally in, each camera model's positions, focus direction and iris table, a busy head. The NMOS IS-04 video senders as cameras (a mock rack: video only, the node's host, a camera matched by flow then host, add and link). Every IS-12 parameter reads a value; a camera past 8 gets its eleven parameters when it comes. |
| `node tools/check-wbs-whole.mjs` | The camera names (`xtm.ptz.names`, STATEBASE) go into the whole-console `.WBS` (scribble) and come back; the Tap's `ptz.json` rides in its `tap` section |
| Browser | The headless XTM opens at `#vbptz/mxl` (`"look": "mxl"`: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbptz` shows the stage `#vbptzStage` with X710 … X714, and no part spilling out of its module. The page never reaches the Tap (house rule): X710 says NO TAP, X711 and X713 NO CAMERA |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbptz.json](test/golden/vbptz.json) |
| `GET /api/ptz`, `/api/ptz/cameras`, `/api/ptz/nmos` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (`/api/ptz/nmos` answers 404 from a Tap built before Tap 28c23ec) |

The face against its stored snapshot only: `node tools/module-test.mjs MXL-Video/PTZ --no-rust --no-api --golden`; a
meant change of the face: the same with `--bless`, committed with the change.

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table.

## Test by hand

Start the Audio Tap (`http://localhost:8467`) and a camera: `cargo run -p wbs-ptz --bin ptz-sim -- 52381` in the
Tap's checkout (add `--pedestal` for PED / DOLLY). Open the XTM in the MXL look, VIDEO → PTZ.

1. Add the camera: `POST /api/ptz {"add": {"name": "wide", "address": "127.0.0.1"}}`, or
   `POST /api/ptz {"scan": "192.168.1.0/24"}`, or from NMOS: `GET /api/ptz/nmos`, then
   `POST /api/ptz {"add_sender": "<sender_id>"}`. Make sure that X710 shows its key with the yellow name.
   For a Sony head, name its model (`"model": "sony-brc-x400"`, `sony-brc-x1000` or `sony-ilme-fr7`; the table is in
   the Tap's `apps/x-ptz/README.md`). The simulator answers as one with `--model`.
2. Push the key: it latches alone. Drag the X711 stick right: the simulator's pan grows; let go: it stops.
3. Turn X712 ZOOM, FOCUS and IRIS: their read-back follows within 200 ms. Push AF, then AUTO: both lamps light.
4. Hold an X714 preset key 1 s (stored: lit), move the head, press the key: it flies back over the FLY time.
5. Light a tally: `POST /api/ptz {"tally": {"camera": 1, "pgm": true}}`: the key's lamp goes red. With the TALLY
   bucket: `POST /api/tally {"lamp": 1, "camera": 1}`, then a cut on the VISION MIXER lights it the same way.
6. Click the yellow name, type a new one: every other window shows it (STATEBASE), and a saved `.WBS` holds it.
7. TSL tally: `POST /api/ptz {"tsl": "0.0.0.0:8901"}` and `POST /api/ptz {"camera": 3, "tsl_address": 3}`; a
   mixer's TSL v3.1 or v5.0 tally 1 on display 3 lights key 3 red.
8. A ninth camera: `GET /api/params?module=ptz` lists `ptz/9/…` once it is added.

Last test by hand: not recorded. Not yet tried against a real robotic head.
