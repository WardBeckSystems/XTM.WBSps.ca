# PTZ — the first MXL VIDEO bucket

Robotic cameras: move them, frame them, recall them. Shown only in the MXL look (and through Like.audio), under the
footer drop-up VIDEO. Umbrella: WardBeckSystems/XTM.WBSps.ca #185; this bucket #187, its modules #188 … #193.

**Control only.** No picture, no preview: keys, knobs, faders, lamps and dot-matrix readouts. The cameras' video
reaches the console as MXL flows through the GATEWAYS bucket; PTZ drives the heads.

## The modules

| Model | Module | Controls |
|---|---|---|
| X710 | CAMERA SELECT | 8 latching keys (one lit), yellow label each (dot keyboard), tally lamp red PGM / green PVW, BANK ring past 8 |
| X711 | JOYSTICK | pan / tilt stick (deflection = speed, let go = stop, arrows while focused), RATE 0.1 … 2× (orange), STOP |
| X712 | LENS | ZOOM rocker (speed) + ZOOM position 0 … 100 %, FOCUS + AF, IRIS f/1.8 … f/15.8 + AUTO |
| X713 | PED / DOLLY | two centre-detent speed faders; only for a head that has them, else the screen says so |
| X714 | PRESETS | 6 keys (press = fly to, hold 1 s = store, lit = stored), SAVE, FLY 0 … 10 s (orange), PATH, LOOK-AT ring + AIM |

X715 and X716 are kept for this bucket.

## The engine

The Audio Tap's `apps/x-ptz` (crate `wbs-ptz`, plugin `ptz`): VISCA over IP (UDP 52381), Pelco-D (TCP serial server
or a serial device), FreeD D1 in for read-back; one worker per camera, latest-wins velocity, a 1 s deadman, presets in
the head and in `ptz.json`, a Tap-side fly-to, PATH, LOOK-AT, tallies. `cargo run -p wbs-ptz --bin ptz-sim` is a VISCA
camera for the bench.

```text
GET  /api/ptz[?watch=1]        the bucket (watch=1: a face shows, the heads are read back every 200 ms)
GET  /api/ptz/cameras          id, name, protocol, address, flow_id: the POOL MANAGER's "C" group
POST /api/ptz                  select, fly_s, path, add, remove, camera settings, tally, scan, freed
POST /api/ptz/<n>/move         speeds, stop, positions, autoiris, autofocus, rate
POST /api/ptz/<n>/preset/<k>   recall; {store: true}; {clear: true}
POST /api/ptz/<n>/look_at      {x, y, z} of the placement
```

Each control is an IS-12 parameter (`ptz/camera`, `ptz/fly`, `ptz/path`, `ptz/<n>/pan|tilt|zoom|focus|iris|ped|dolly|rate|preset|autoiris|autofocus`
for cameras 1 … 8); each key and lamp an IS-07 tally (`aria-pressed`, `.ir-led.lit`).

## Files

- `web/index.ts` — the bucket (`bucket`, `mount`) and the five modules
- `web/controls.ts` — the knobs (one drag law), the spring stick / rocker / faders
- `web/state.ts` — the poll of `/api/ptz` and the POSTs; the yellow labels in STATEBASE (`xtm.ptz.names`)
- `web/ptz.css` — theme tokens only
- `module.json` — the module cards
- `INTEGRATION.md` — the lines this bucket needs in shared files

Licence: Apache-2.0, © 2016 Tony Kuzub. SPOG (LikeDotAudio) gave the control elements only.
