# MULTIVIEWER — MXL VIDEO bucket (#mv)

Lays out the monitor wall. The picture is made by [mxl-multiviewer](https://github.com/LeeO86/mxl-multiviewer)
(Apache-2.0) in its own container; the Tap talks to its HTTP API (port 8110) and routes its inputs with NMOS IS-05
(MXL transport). Control only. XTM.WBSps.ca#197.

| Model | Module | What it does |
|---|---|---|
| X745 (2 wide) | MV LAYOUT | the multiviewer (its address), HEAD 1–4, LAYOUT ring (the book's layouts), MEMORY 1–8 (stored as layouts `WBS-n`) + STORE |
| X746 (2 wide) | MV TILES | TILE ring 1…32, yellow UMD (typed; empty = the IS-04 name), SIGNAL + TALLY L/R lamps, NOW, SOURCE (POOL MANAGER, video flows only) + 8 source keys, AUDIO BARS |
| X747 | MV TALLY IN | TSL ON, UDP PORT ring (TCP = next port), RESTART alarm when the multiviewer must restart |

## Files

- `web/index.ts` — the face (`bucket = { id: 'mv', title: 'MULTIVIEWER', order: 50 }`, `mount(stage)`)
- `web/mv.ts` — state + the Tap calls (`tapBase()` only)
- `web/mv.css` — layout (theme tokens)
- `module.json` — the three modules
- Tap crate: `Ward-Beck-Audio-Tap/apps/x-mv` (`wbs-x-mv`, plugin `mv`)

## Tap API

| Call | Body / answer |
|---|---|
| `GET /api/mv` | `{url, nmos, ok, error, label, max_inputs, outputs, head, tile, layouts[], layout, memories[8], tiles[], tsl{enable,udp_port,tcp_port}, restart}` |
| `POST /api/mv` | `{url, nmos?}` `{head}` `{tile}` `{layout}` `{store:n}` `{recall:n}` `{route:{source, domain?, tile?}}` `{umd:{text, tile?}}` `{bars:{on, tile?}}` `{tsl:bool}` `{tsl_port}` |
| `GET /api/mv/keys` | the light values the parameter registry reads (no network) |

Multiviewer calls used: `GET /api/v1/info|outputs|layouts|inputs|config`, `PUT /api/v1/outputs/{h}`,
`PUT /api/v1/layouts/{name}`, `PUT /api/v1/config`. Tile routes: IS-05 PATCH of the multiviewer's input receiver
(`info.receivers[n].video`) at its connection API (from the IS-04 rack, else `http://<host>:3262/x-nmos/connection/v1.1`).

Parameters: `mv/head`, `mv/layout`, `mv/tile`, `mv/tsl`, `mv/tsl_port`, `mv/url`, `mv/memory/{1-8}/stored|store|recall`.

## Tests

```sh
cd Ward-Beck-Audio-Tap && cargo test -p wbs-x-mv   # a stateful mock multiviewer + mock IS-05 node
```

## IS-05

The tiles' IS-05 PATCHes go through the Tap's one IS-05 writer, `utils/is05-writer` (crate `wbs-is05-writer`), shared
with the VIDEO ROUTER (#197); the Tap's NMOS-IS-05 module only reads.

## Not yet

- Typed schemas (`types.rs` + `tools/gen-types.mjs`).
- UMD names kept in the multiviewer's layout book, not in STATEBASE.

Control elements after SPOG's multi-viewer and signaling editor. Apache-2.0, © 2016 Tony Kuzub.
