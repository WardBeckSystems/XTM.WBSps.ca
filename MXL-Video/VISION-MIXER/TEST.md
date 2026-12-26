# Test: VISION MIXER (MXL VIDEO)

The VISION MIXER bucket of the MXL VIDEO set ([XTM#195](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/195), umbrella
[XTM#185](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/185)). Its modules:

| Model | Name | Does |
|---|---|---|
| X730 | PGM / PST Buses | PICKS THE PROGRAMME AND THE PRESET SOURCE |
| X731 | M/E Transition | TAKES THE PRESET TO AIR: CUT, AUTO OR THE T-BAR |
| X732 | Keyers | PUTS FOUR KEYS OVER THE PICTURE |
| X743 | Chroma Keyer | KEYS A COLOUR OUT OF THE PICTURE |
| X733 | Downstream Keyers | PUTS TWO KEYS OVER EVERYTHING |
| X734 | Aux Buses | SENDS ANY SOURCE TO ANY OF 64 AUX OUTPUTS |
| X735 | M/E Presets and Macros | STORES AND RECALLS SETTINGS, RUNS MACROS |
| X736 | Stills and Clips | PLAYS THE STILLS AND CLIPS OF THE MEDIA SOURCES |
| X759 | DVE Boxes | PUTS A KEY IN A BOX AND MOVES IT |
| X744 | Video Follow | MOVES THE FADERS WITH THE PICTURE |
| X737 | Audio Follow | CUTS TO THE CAMERA OF THE ANNOUNCER WHO TALKS |

## Automated test

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs MXL-Video/VISION-MIXER
node tools/module-test.mjs MXL-Video/VISION-MIXER --no-rust --no-api --golden   # the face against its stored snapshot
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| Links | Each link in the Markdown files of this folder goes to a file that git tracks, and each `#anchor` goes to a heading |
| `cargo test -p wbs-x-vmix` | The Tap plugin's own tests, in the Audio Tap's checkout |
| Browser | The headless XTM opens at `#vbvmix/mxl` (the MXL look: the video buckets close in any other look). The page must wear the MXL look; the VIDEO key `vbvmix` shows the stage `#vbvmixStage` with at least 6 modules on its first tab, each model above (X735, X736 and X759 on the second tab, X737 and X744 on the third), and no part spilling out of its module. The page never reaches the Tap (house rule): the face shows its no-Tap state |
| Golden (`--golden`) | Each showing module's model, number of keys, lit keys and dot-matrix text, taken twice 1 s apart, against [test/golden/vbvmix.json](test/golden/vbvmix.json) |
| `/api/vmix` (only when the Tap answers on :8467) | 200 JSON replies with the listed keys (GET only) |

Exit 0: each check passed or was skipped. A failure shows the reason below the summary table. A meant change of the
face: write the snapshot again with `--bless` and commit it with the change.

## Test by hand

1. Start the Audio Tap (`http://localhost:8467`). Open the XTM in the MXL look, VIDEO → VISION MIXER (or the address
   `#vbvmix/mxl`).
2. Each module above shows, nothing reaches past its edges, and the screens say what the Tap says (no NO TAP).
3. The Tap answers:
   - `GET /api/vmix`: the keys `online`, `sources`, `pgm`, `pvw`, `trans`, `keyers`, `dsks`, `auxes`, `follow`
4. Stop the Tap: within a few seconds the face's screens say NO TAP and its keys do nothing.
5. X737 AUDIO FOLLOW (#225, #226): open turret 1's MIC in COMS and talk: GPI 1 lights amber, `vmix/gpi/1/on` goes
   true in IS-07. Talk at turret 2: GPI 2 lights, GPI 1 goes out after its RELEASE. AUTO-FOLLOW on: turret 1 talking
   puts camera 1 on PST, then on PGM after the HOLD-OFF; turret 2 → camera 2; SET B → turret 1 cuts to camera 9.
   AUTO-FOLLOW off: the lamps light, nothing cuts.
6. X743 CHROMA KEYER (XTM#271), with a CasparCG server on a layer that is not on air: type its address, LINK: ONLINE
   lights. Play a green screen on channel 1 layer 10, KEY 1, ON: SET and KEY light and the green goes. PICK the screen
   colour; MASK shows the matte; the matte knobs cut the edges in. Stop the server: ONLINE goes out and the screen says
   NO KEYER.
7. Switch to another look (for example Ward-Beck.ca): VIDEO goes, and the address steps back to ROUTER.

Last test by hand: not recorded. Not yet tried against real gear.
