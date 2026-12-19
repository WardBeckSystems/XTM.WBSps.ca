<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# Meter-sACN: the lines for the shared files

Everything in this folder and in the Tap's new crates is written. These are the changes to **shared** files that were
not made (other sessions work in them). Apply them as written.

New files already in place:

- Tap: `utils/sacn/` (wbs-sacn), `apps/x-meter-sacn/` (wbs-x-meter-sacn, plugin `meter-sacn`),
  `apps/x-lighting/` (wbs-x-lighting, plugin `lighting`), `docs/SACN.md`.
- XTM: `Meter-sACN/web/{index.ts, sacn-api.ts, meter-sacn.css}`, `Meter-sACN/module.json`, `Meter-sACN/README.md`,
  `MXL-Video/LIGHTING/…` (its own INTEGRATION.md).

## 1. Tap: the workspace and the host

`Ward-Beck-Audio-Tap/Cargo.toml`, `[workspace.dependencies]`, under `# utilities` (after `wbs-sdp`):

```toml
# sACN (ANSI E1.31 streaming DMX): the packet, the CID and the sender (the meters' lamps and the LIGHTING bucket)
wbs-sacn = { path = "utils/sacn" }
```

and under `# applications`:

```toml
# METERS AS sACN: every lamp of every bar meter a DMX fixture in its colour (docs/SACN.md)
wbs-x-meter-sacn = { path = "apps/x-meter-sacn" }
# LIGHTING (MXL VIDEO): scenes, cues, KEY / FILL / BACK / SET a floor, over sACN
wbs-x-lighting = { path = "apps/x-lighting" }
```

Then, in `apps/x-meter-sacn/Cargo.toml` and `apps/x-lighting/Cargo.toml`, the path dependency may become
`wbs-sacn.workspace = true` (it works as it is).

`Ward-Beck-Audio-Tap/host/Cargo.toml`, `[dependencies]` (host/build.rs finds `plug()` in each):

```toml
wbs-x-meter-sacn.workspace = true
wbs-x-lighting.workspace = true
```

`Ward-Beck-Audio-Tap/host/racks.toml`, one process each (no fixed port, so not in `stop_first`; not `lazy`: a plugin
process cannot be lazy):

```toml
# LIGHTING over sACN (UDP 5568 out, docs/SACN.md): the meters' lamps, and the LIGHTING bucket of MXL VIDEO
meter-sacn = ["wbs-x-meter-sacn"]
lighting = ["wbs-x-lighting"]
```

Check: `cargo test -p wbs-sacn -p wbs-x-meter-sacn -p wbs-x-lighting` (33 tests) and
`cargo build --release`; `GET /api/plugins` then lists `meter-sacn` and `lighting` (kind `sacn-source`, `extra.does`,
`extra.universes`, `extra.packets_per_s`), and `--check` prints their lines
("✔ METERS AS sACN: … OFF (the SACN DMX OUTPUT key).").

## 2. The SACN DMX OUTPUT key in SETTINGS ▸ METERS

`XTM.WBSps.ca/src/app/settings-modules.ts`, at the top with the other imports:

```ts
import { mountSacnSettings } from '../../Meter-sACN/web';
```

In the M5217 BAR module (`fill: (b, m) => {`), after the `LED 22 · HOLD` column, before `return ok;`:

```ts
      // METERS AS sACN: the SACN DMX OUTPUT key and its rings (Meter-sACN/web; user, 2026-12-19: "there should be a
      // button for sacn dmx output"). Every lamp of every meter a DMX fixture, sent by the Tap (docs/SACN.md).
      col(b, 'SACN DMX', (c) => { const d = document.createElement('div'); c.append(d); mountSacnSettings(d); return true; });
```

(If the BAR module is full, the same line in a new 2-wide module `{ no: 'M5218', name: 'SACN', foot: 'METERS sACN',
units: 2, find: 'sacn dmx e1.31 lighting fixtures universe artnet lamps', page: 'METERS', fill: (b) => { … } }` — no
new model number is reserved for it; the user said it is a setting, so the BAR module is the first choice.)

## 3. The POD-22's circuit board: OUTPUT = sACN DMX (hold the model number)

User, 2026-12-19, with the board on screen: "this is where the POD 22 should export DMX", "via the SACN tap".
`mountPod22SacnOut(out, circuit)` (Meter-sACN/web/index.ts) makes the board's OUTPUT the sACN output: the red screen
says NO OUTPUT while off, SACN U<first>-<last> over the packets a second (green) while on, the SACN DMX OUTPUT key
under it, and the CIRCUIT path gains an OUT arrow to an "sACN" end while on. It takes itself out on close.

`XTM.WBSps.ca/src/modules/module-board.ts`, with the imports:

```ts
import { mountPod22SacnOut } from '../../Meter-sACN/web';
```

In `openBoard`, right after `extra?.wire?.(host);`:

```ts
  // The POD-22 exports DMX: its OUTPUT is the Tap's sACN output (Meter-sACN; user, 2026-12-19: "this is where the
  // POD 22 should export DMX", "via the SACN tap"). The POD-22 board only.
  if (/^POD-?22$/i.test(o.model)) o.stops.push(mountPod22SacnOut(host.querySelector<HTMLElement>('.pcb-out')!, host.querySelector<HTMLElement>('.pcb-circuit')));
```

(`closeBoard` already runs `o.stops`.) The board's `BoardMeters.side('out')` keeps answering NO OUTPUT for the
POD-22 (`io.out: "none"`); the mount hides that screen and the bars in the OUT section with
`.msacn-pcb-out` (meter-sacn.css), so nothing in board-meters.ts changes. Optionally, so the GUIDE and the path
name the output, `POD22.WBSps.ca/module.json`, the POD-22 entry: `"io": { "in": "audio", "out": "data" }` and a
guide line `"PUSH SACN DMX OUTPUT to send the lamps as lighting."` (with `out: "data"` the board draws its own OUT
end too; leave `"none"` if the sACN end alone should show).

The full settings (universe, fixture, scale …) also fit the board's SETTINGS column: give the POD-22 view an
`extra.parts().settings` of `<div class="pod22-sacn"></div>` and call `mountSacnSettings` on it after the board
draws; or simply rely on SETTINGS ▸ METERS (§ 2).

## 4. The Tap page (XTM src/tap/)

`XTM.WBSps.ca/src/tap/main.ts`:

```ts
// with the imports
import { mountSacnTapFace } from '../../Meter-sACN/web';
```

In `boot()`, in the TAP bay, after the profile slot:

```ts
      <div class="wbs-contents" data-slot="sacn"></div>
```

and after `new ProfileFace(slot('profile'));`:

```ts
  // METERS AS sACN: the SACN DMX OUTPUT key (user, 2026-12-19: "the tap should talk about this", "there should be a
  // button for sacn dmx output"): lit = on, the lamp blinks and the screen shows packets / s while it sends.
  mountSacnTapFace(slot('sacn'));
```

In the file comment's list of the TAP rack, add "the METERS sACN face (SACN DMX OUTPUT)". The face imports its own CSS
(`Meter-sACN/web/meter-sacn.css`); it uses the dot-name, dot-step and LED push button CSS the page already loads
(`css/components/dot-name.css`, `WebRouter/src/web-router.css`). It opens the dot keyboard for a unicast address:
`src/views/xtm/lib/dot-keyboard.ts` is bundled with it.

## 5. The Tap README

`Ward-Beck-Audio-Tap/README.md`, the `utils/` row: after `` `sdp` (SDP / SAP / RTSP pieces), `` add

```
`sacn` (sACN, ANSI E1.31: the packet, the CID, the 44 Hz sender), 
```

After the `modules/<repo>/` row, a new row:

```
| `apps/x-meter-sacn/`, `apps/x-lighting/` | **Lighting over sACN** ([docs/SACN.md](docs/SACN.md)): every lamp of every bar meter (POD-22, micro POD-22, a needle VU as a bar) is one DMX fixture in its colour, made from the levels of all the meters 44 times a second and sent as ANSI E1.31 (multicast 239.255.x.y or unicast, UDP 5568), `/api/meter-sacn`; and the LIGHTING bucket of MXL VIDEO: scenes, CUE GO / BACK, master, KEY / FILL / BACK / SET a floor, `/api/lighting`. Off until SACN DMX OUTPUT is pressed. |
```

In "⚙️ How the core works", after the **Meters.** item:

```
- **Meters as lighting.** With SACN DMX OUTPUT on, `meter-sacn` reads the same rings the meters read and sends every
  segment of every bar as an RGB fixture (41 a bar, four bars a universe), [docs/SACN.md](docs/SACN.md).
```

## 6. The manual (Ward-Beck-Audio-Tap/docs/manual/index.html)

In "How it fits together" (`<h2 id="how">`), after its last paragraph:

```html
  <p><b>Lighting.</b> The Tap can send the meters as lighting: every lamp of every meter becomes one DMX fixture in its
  own colour, over sACN (ANSI E1.31) on the network. Press <b>SACN DMX OUTPUT</b> (SETTINGS ▸ METERS, the POD-22's
  settings, or the Tap page). Patch 41 RGB fixtures a bar in your lighting desk from universe 1. It is off until you
  press it, and only the <i>full</i> and <i>lab</i> profiles send. <a href="https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/blob/main/docs/SACN.md">The map and the settings</a>.</p>
```

In "Check that it is running" (`<h2 id="check">`), one item:

```html
    <li>Lighting: with SACN DMX OUTPUT lit, its screen shows the packets a second (about 44 for each universe while
    the meters move).</li>
```

## 7. docs/DEPLOYMENT.md

No `WBS_*` variable (so `host/tests/env-vars-documented.sh` needs nothing). In the files table (beside `osc.json`
etc.), two rows:

```
| `meter-sacn.json` | beside the log | METERS AS sACN: on / off, universe, address, mode, scale, law, colours, unlit, level, priority, destination, the meters, the CID (docs/SACN.md). |
| `lighting.json` | beside the log | LIGHTING: the floors, faders, scenes, cue, fade, master and its sACN output (docs/SACN.md). |
```

In the profile section, after the profile table:

```
  sACN (the meters' lamps and LIGHTING, docs/SACN.md) is a transmitter: it sends only in `full` and `lab`
  (`refused` in `/api/meter-sacn` and `/api/lighting` otherwise). It sends UDP 5568 **out** to 239.255.hi.lo (one
  group a universe, TTL 1) or one unicast address; it listens on nothing, so no firewall port is opened for it.
```

## 8. Installers and firewall

Nothing to open: sACN is outbound UDP only, and ufw / firewalld / the Windows firewall allow outbound by default.
`linux/tap-ports.tsv` lists ports the Tap **listens** on, so no row. One line for `linux/README.md` under the
profile table:

```
sACN (lighting, UDP 5568) only sends; a network that filters outbound multicast must let 239.255.0.0/16 : 5568 out.
```

## 9. Type check

The new folders are outside the XTM tsconfig's `include: ["src"]`; they type-check clean with a scratch tsconfig
that adds `Meter-sACN/web/**/*.ts` and `MXL-Video/LIGHTING/web/**/*.ts`. Once the imports above are in `src/`, the
normal `npx tsc --noEmit -p .` covers them.
