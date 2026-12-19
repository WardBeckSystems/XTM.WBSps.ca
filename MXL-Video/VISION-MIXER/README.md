# VISION MIXER — MXL VIDEO BUCKET (XTM#195)

The production switcher as keys and levers. The bucket shows no picture: it is control only, in the MXL look.
It drives the **FlowXer** vision mixer through FlowXer's own HTTP API (`/api/v1`). This bucket holds no FlowXer code:
it only calls that API, so FlowXer's licence does not reach it. The face takes SPOG's kinds of controls (bus rows,
the T-bar, the keyer and DSK keys); it draws none of SPOG's pictures.

| Model | Module | Width | What it controls |
|---|---|---|---|
| X730 | PGM / PST BUSES | 3 | A PGM row and a PST row of 12 source keys, a yellow name for each source (dot keyboard), and SHIFT to page through 1-12, 13-24 and MEDIA 25-28. The red key is on air and the green key is on preset. |
| X731 | M/E TRANSITION | 2 | The T-bar, MIX / WIPE / STING, a PATTERN ring (23 SMPTE wipes), REV / FLIP, NEXT BKGD + KEY 1-4, the orange RATE knob (frames), and CUT / AUTO. The bottom screw opens the LINK settings: the FlowXer address (dot keyboard), LINK on/off and the ONLINE lamp. |
| X732 | KEYERS | 1 | KEY 1-4 ON AIR, TIE and EDIT; MODE LIN / LUMA / PIP; a FILL ring; CLIP (black) and GAIN (Elma double-wing). |
| X733 | DSK | 1 | DSK 1-2: CUT, AUTO and TIE, a FILL ring, and an orange RATE knob each. |
| X734 | AUX BUSES | 1 | AUX 1-6, a source ring each. FlowXer has no aux, so each aux is an IS-05 route: the source's sender to the aux's receiver. |
| X735 | ME PRESETS / MACROS | 1 | PRESET 1-8 with STORE (FlowXer snapshots 1-8), MACRO 1-8 with REC (recorded in the Tap with their timing), and a SCENE ring with RECALL / STORE (snapshots 21-28, all panels). |
| X736 | STILLS / CLIPS | 1 | A PLAYER ring (MEDIA 1-4) with PLAY, STOP, LOOP and CUE. |
| X737 | — | — | Reserved. The FlowXer link lives under the X731's bottom screw. |

Every control is an IS-12 parameter (`vmix/...`, Tap `apps/x-vmix/src/plugin.rs`). Every source's PGM / PST state is
an IS-07 tally.

## The Tap side

Crate `wbs-x-vmix` in `Ward-Beck-Audio-Tap/apps/x-vmix` (plugin `vmix`):

```text
GET  /api/vmix         the whole state: link, sources, buses, transition, keyers, DSKs, auxes, presets, scenes,
                         macros, players
POST /api/vmix         one body of keys, e.g. {"pvw": 5}, {"cut": true}, {"auto": true}, {"lever": 0.4},
                         {"trans": "wipe", "pattern": 23}, {"key": 2, "on": true}, {"dsk": 1, "auto": true},
                         {"aux": 3, "source": 7}, {"preset": 2}, {"macro": 1, "record": true},
                         {"link": {"base": "http://host:9620/api/v1", "token": "...", "enabled": true}}
GET  /api/vmix/tally   what is on air (below)
```

Settings are kept in `vmix.json` beside the Tap log. When FlowXer answers, the Tap reads its state back every 250 ms
(`GET /console`, `GET /keyers`). When it does not, the Tap tries once a second, and the face shows NO MIXER.

### On-air state for the PTZ CAMERA SELECT lamps and the POOL MANAGER

`GET /api/vmix/tally`:

```json
{"online": true,
 "pgm": {"n": 3, "id": "cam-3", "name": "JIB"},
 "pvw": {"n": 5, "id": "cam-5", "name": "WIDE"},
 "program": [3, 20], "preview": [5], "in_transition": false}
```

`program` is every source seen on air: the PGM bus, the fills of keys and DSKs that are on, and the PST source while
a transition is part way. `preview` is the PST bus plus the fills of tied keys.

The same state is in the Tap's IS-07 store. Any process can read it with `wbs_tally::value`:

| Path | Value |
|---|---|
| `vmix/src/<n>/program` | bool, n = 1 … 28 |
| `vmix/src/<n>/preview` | bool |
| `vmix/src/<n>/name` | the source's name |
| `vmix/pgm`, `vmix/pvw` | the source number on each bus |

Each source carries an `id` (FlowXer's input id) and an optional `sender`. The sender is the NMOS sender id used for
AUX routes and for the POOL MANAGER, set with `{"source": n, "sender": "<id>"}`.

## Not yet checked against a live FlowXer

- The read-back field names (`program_input_id`, `preview_input_id`, the T-bar `lever`, the keyers' `enabled`) come
  from FlowXer's README. The reader also accepts the other likely spellings. Confirm them against `/docs` (OpenAPI) on
  a test host.
- The wipe pattern is sent as its SMPTE number. FlowXer may name its patterns some other way.
- FlowXer has MIX, WIPE and STINGER, but no DVE transition and no macro route. So the face offers no DVE, and macros
  are recorded and played by the Tap.

## Files

- `web/index.ts`: the faces. It exports `bucket` (`vmix`, `VISION MIXER`, order 30) and `mount`.
- `web/vmix.ts`: the client for `/api/vmix`. It polls only while the bucket is on screen.
- `web/vmix.css`: the styles, all from theme tokens.
- `module.json`: one entry per module.
- `INTEGRATION.md`: the lines this bucket needs in shared files.
