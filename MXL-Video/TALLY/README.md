# TALLY — MXL VIDEO BUCKET (XTM#203)

This bucket shows who is on air, on everything that lights. The VISION MIXER's tallies go to 16 lamps, to the Tap's
IS-07 store and out as TSL UMD.

| Model | Module | Width | What it controls |
|---|---|---|---|
| X738 | TALLY MASTER | 2 | The state screen: LIVE (green), REHEARSAL (yellow), NO MIXER or NO TAP. A 4 × 4 grid of lamps, each with a yellow source name. PUSH a lamp, then use the SOURCE ring to map it. LIVE / REH / TEST ALL. |
| X739 | TSL OUT (× 8) | 1 each | The destination's yellow name (dot keyboard), ON with a SEND lamp, TSL 3.1 / 5, UDP / TCP, an ADDRESS ring (the first display address; lamp n goes to ADDRESS + n − 1), and HOST and PORT screens (dot keyboard). A send error shows as an alarm on the HOST screen. |
| X754 | CAMERA FOLLOW | 3 | The automatic camera director: AUTO, the camera and fader of each A566 microphone, the wide shot, the slate and the times. A manual cut at the switcher ends AUTO. Hidden on a Tap without it. |

The lamp colours are:

| Mode | On air | On preview |
|---|---|---|
| LIVE | red | green |
| REH (rehearsal) | amber, never red | green |

TEST ALL lights every lamp: red in LIVE, amber in REH.

## The Tap side

Crate `wbs-x-tally` in `Ward-Beck-Audio-Tap/apps/x-tally`. Its plugin is named `xtally`, because `tally` is already a
key in racks.toml.

```text
GET  /api/tally   {mode, test, map, cams, vmix, sources: [{n, name}], lamps: [{n, source, camera, name, colour}],
                   dests: [{n, name, host, port, proto, version, address, screen, on, sent, error, ok}]}
POST /api/tally   {"mode": "live"|"reh"} | {"test": true} | {"lamp": 1, "source": 3} | {"lamp": 1, "camera": 2} |
                  {"dest": 1, "host": "10.0.0.7", "port": 8900, "proto": "udp"|"tcp", "version": "3.1"|"5",
                   "address": 0, "screen": 0, "on": true, "name": "MULTIVIEWER"}
```

- **Where the tally comes from:** the VISION MIXER's IS-07 tallies (`vmix/src/<n>/program|preview|name`), read with
  `wbs_tally::value`. Neither crate depends on the other, so they work in separate Tap processes.
- **Where it goes:**
  - the IS-07 store: `tally/mode`, and `tally/lamp/<n>/program`, `…/preview` and `…/colour` (off / red / green / amber);
  - TSL to each destination that is ON, sent at each change and once a second:
    - v3.1: one 18-byte message per lamp. The ADDRESS may be 0-111, so the 16 lamps fit under 126;
    - v5.0: one packet for all 16 lamps (split at 2048 bytes). Index = ADDRESS + lamp − 1, and the colour is on RH,
      on the text and on LH;
    - TCP v5 is DLE/STX framed;
  - the PTZ cameras' keys (#203): a lamp given a camera (`{"lamp": n, "camera": c}`, IS-12 `tally/lamp/<n>/camera`,
    0 = none) sends `POST /api/ptz {"tally": {camera, pgm, pvw}}`: red or amber = PGM, green = PVW, two lamps on one
    camera both count. Changes go at once, all again every 5 s; a camera taken off the map is sent dark once.
- Settings are kept in `tally.json` beside the Tap log; the lamp → camera map is a pick, kept in STATEBASE
  (`tally.cams`: 16 camera numbers, lamp 1 first), so the whole-console `.WBS` carries it. The face has no key for
  the camera map yet: set it over the API or IS-12.

## Files

- `web/index.ts`: the faces. It exports `bucket` (`tally`, `TALLY`, order 110) and `mount`.
- `web/tally.ts`: the client for `/api/tally`.
- `web/tally.css`: the styles.
- `web/camera-follow.ts`: X754, the client of `/api/camera-follow` (the Tap's `apps/x-camera-follow` holds the rules).
- `module.json`: one entry per module.
- `INTEGRATION.md`: the lines this bucket needs in shared files.
