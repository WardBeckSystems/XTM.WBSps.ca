# VISION MIXER — MXL VIDEO BUCKET (XTM#195)

The production switcher as keys and levers. The bucket shows no picture: it is control only, in the MXL look.
It drives the **FlowXer** vision mixer through FlowXer's own HTTP API (`/api/v1`). This bucket holds no FlowXer code:
it only calls that API, so FlowXer's licence does not reach it.
Licence decision (XTM#185, 2026-12-26): FlowXer's own statement that it is Apache-2.0 is accepted. We drive it over
HTTP (HyperText Transfer Protocol) only and never redistribute its image (the image holds parts under other licences,
FFmpeg with GPL (GNU General Public License) parts among them). The face takes SPOG's kinds of controls (bus rows,
the T-bar, the keyer and DSK keys); it draws none of SPOG's pictures.

| Model | Module | Width | What it controls |
|---|---|---|---|
| X730 | PGM / PST BUSES | 3 | A PGM row and a PST row of 12 source keys, a yellow name for each source (dot keyboard), and SHIFT to page through 1-12, 13-24, MEDIA 25-28, 29-64 and M/E 2-4 (64 inputs; FlowXer itself takes 23). The red key is on air and the green key is on preset. |
| X731 | M/E TRANSITION | 2 | The T-bar, MIX / WIPE / STING, a PATTERN ring (23 SMPTE wipes), REV / FLIP, NEXT BKGD + KEY 1-4, the orange RATE knob (frames), CUT / AUTO, and the M/E 1-4 keys (the M/E the panel is on; a red dot: that M/E is in the programme). The bottom screw opens the LINK settings: the FlowXer address (dot keyboard), LINK on/off and the ONLINE lamp. |
| X732 | KEYERS | 1 | KEY 1-4 ON AIR, TIE and EDIT; MODE LIN / LUMA / PIP; a FILL ring; CLIP (black) and GAIN (Elma double-wing). |
| X743 | CHROMA KEYER | 2 | The four chroma keys of a CasparCG server (XTM#271): KEY 1-4, ON, PICK (a colour from the screen), MASK, HUE / RANGE / SOFT / SPILL, SAT / BRIGHT / KEEP, a garbage matte (LEFT, TOP, RIGHT, BOTTOM), the server's address, LINK, the video DELAY and the lamps ONLINE, SET and KEY. |
| X733 | DSK | 1 | DSK 1-2: CUT, AUTO and TIE, a FILL ring, and an orange RATE knob each. |
| X734 | AUX BUSES | 1 | 64 AUX buses, six at a time (BANK key), a source ring each. FlowXer has no aux, so each aux is an IS-05 route: the source's sender to the aux's receiver. |
| X735 | ME PRESETS / MACROS | 1 | PRESET 1-8 with STORE (FlowXer snapshots 1-8 on M/E 1, then 31-38, 41-48, 51-58), MACRO 1-8 with REC (recorded in the Tap with their timing), and a SCENE ring with RECALL / STORE (snapshots 21-28, all panels). |
| X736 | STILLS / CLIPS | 1 | A PLAYER ring (MEDIA 1-4) with PLAY, STOP, LOOP and CUE. |
| X759 | DVE BOXES | 1 | DVE (Digital Video Effects): KEY 1-4, BOX, FLY, the places (four corners, SPLIT, QUAD, FULL) and the ACROSS, DOWN and SIZE knobs, for the keyers of the M/E the panel is on. |
| X744 | VIDEO FOLLOW | 2 | The sound follows the picture (XTM#270): FOLLOW, the programme M/Es, the followed keys, and for each of 64 sources its channel, ON and OFF levels, ATTACK, RELEASE, DELAY, OVER-RUN and LOCK OUT. |
| X737 | AUDIO FOLLOW | 3 | The announcers cut their own cameras (XTM#225, #226). 8 amber GPI lamps, one per M7886 Announcer Turret of COMS (lit while that announcer talks), the turret's yellow label under each and an EDIT key each. For the GPI being edited: a SOURCE ring (OFF, TURRET 1-8, M458S 1-8, A566 1-8), CAMERA A and CAMERA B rings, a PTZ PRESET ring, THRESHOLD (black), ATTACK, RELEASE and HOLD-OFF (orange). SET A / SET B, AUTO-FOLLOW, CUT / AUTO, a WIDE ring and WIDE AFTER (orange). The FlowXer link lives under the X731's bottom screw. |

Every control is an IS-12 parameter (`vmix/...`, Tap `apps/x-vmix/src/plugin.rs`). Every source's PGM / PST state is
an IS-07 tally.

## CHROMA KEYER (X743)

The outside keyer is a **CasparCG** server, run as its own program; the Tap speaks AMCP to it (port 5250) and reads
every setting back, so SET is lit only when the server itself holds the settings. No picture is on the face. The Tap side
is described in `Ward-Beck-Audio-Tap/apps/x-vmix/README.md`. The DELAY is the video latency you measured (CasparCG does
not report one); the audio delay that will follow it is XTM#274 and is not built. CasparCG takes no MXL or ST 2110
input, so the camera must reach it another way.

## AUDIO FOLLOW (X737)

Each turret's audio detector drives a GPI input of the mixer (GPI n = turret n); each GPI names the camera in front of
its announcer in SET A (camera n) and a second one in SET B (camera n + 8).

- A GPI lights while its announcer talks: the turret's mic flow `wbs-coms-mic<n>` (COMS gates it with the turret's MIC
  keys) peaks over the THRESHOLD for the ATTACK; it goes out after the RELEASE. It can follow an M458S detector or an
  A566 input's DIALOG lamp instead.
- AUTO-FOLLOW on: a GPI that lights puts its camera on PST (and recalls its PTZ PRESET); once lit for its HOLD-OFF, and
  HOLD-OFF after the last take, the camera goes to PGM by CUT or AUTO. The last announcer to start talking wins; a cough
  shorter than the HOLD-OFF does not cut. All quiet for WIDE AFTER: the WIDE camera (STAY: the last). SET B's camera
  stands in when the A camera is OFF or a PTZ still moving. AUTO-FOLLOW off: the lamps only.
- The cut goes through the mixer's own keys, so the source tallies and the TALLY bucket's `tally.cams` map light the
  PTZ keys. Each GPI is also an IS-07 tally: `vmix/gpi/<n>/on`, `vmix/gpi/<n>/program`.
- Every setting is an IS-12 parameter (`vmix/follow/...`, `vmix/gpi/<n>/...`); the picks are kept in `vmix.json` and in
  the STATEBASE (`vmix.follow`), so the whole-console `.WBS` carries them.
- POST keys: `{"gpi": n, "source": "turret-3" | "presence-1" | "automix-2" | "off"}`, `{"gpi": n, "camera_a": 3}`,
  `camera_b`, `preset`, `threshold_db`, `attack_ms`, `release_ms`, `hold_off_s`; `{"auto_follow": true}`,
  `{"follow_set": "B"}`, `{"follow_take": "auto"}`, `{"wide": 17}`, `{"wide_after_s": 5}`.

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
| `vmix/src/<n>/program` | bool, n = 1 … 67 |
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
- FlowXer has MIX, WIPE and STINGER, but no DVE transition and no macro route. So the face offers no DVE transition
  (the keyers' boxes are on X759), and macros are recorded and played by the Tap.
- Four M/Es, the 64 inputs, re-entry and the boxes are tested against stand-ins only, not on a FlowXer with a GPU
  (Graphics Processing Unit), and not load tested. FlowXer takes 23 live inputs and clip players together.

## Files

- `web/index.ts`: the faces. It exports `bucket` (`vmix`, `VISION MIXER`, order 30) and `mount`.
- `web/vmix.ts`: the client for `/api/vmix`. It polls only while the bucket is on screen.
- `web/audio-follow.ts`: X737 AUDIO FOLLOW.
- `web/video-effects.ts`: X759 DVE BOXES and X744 VIDEO FOLLOW.
- `web/chroma-keyer.ts`: X743 CHROMA KEYER.
- `web/vmix.css`: the styles, all from theme tokens.
- `module.json`: one entry per module.
- `INTEGRATION.md`: the lines this bucket needs in shared files.
