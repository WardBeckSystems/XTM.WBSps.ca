# MULTIVIEWER — MXL VIDEO bucket (#mv)

Lays out the monitor wall. The picture is made by [mxl-multiviewer](https://github.com/LeeO86/mxl-multiviewer)
(Apache-2.0) in its own container; the Tap talks to its HTTP API (port 8110) and routes its inputs with NMOS IS-05
(MXL transport). Control only. XTM.WBSps.ca#197.

| Model | Module | What it does |
|---|---|---|
| X745 (2 wide) | MV LAYOUT | the multiviewer (its address), HEAD 1–4, LAYOUT ring (the book's layouts), MEMORY 1–8 (stored as layouts `WBS-n`) + STORE |
| X746 (2 wide) | MV TILES | TILE ring 1…32, yellow UMD (typed; empty = the IS-04 name), SIGNAL + TALLY L/R lamps, NOW, SOURCE (POOL MANAGER, video flows only) + 8 source keys, AUDIO BARS |
| X747 | MV TALLY IN | TSL ON, UDP PORT ring (TCP = next port), RESTART alarm when the multiviewer must restart |

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X745 MV Layout
- X746 MV Tiles
- X747 MV Tally In

### X745 MV Layout

#### What it is for

The X745 picks how the monitor wall is divided. Use it to change from one large picture to many small ones, and to keep the layouts of a show.

#### How it works

The mxl-multiviewer makes the picture of the wall. The module tells it which layout to show on each of its outputs, called heads. The layouts come from the book of the multiviewer. The eight memories are also kept in that book.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **MULTIVIEWER** | The address of the multiviewer. Push it to type. The usual port is 8110. It shows an alarm when the multiviewer does not answer. |
| 2 | **HEAD 1 to HEAD 4** | Pick the output that LAYOUT and the memories change. |
| 3 | **LAYOUT** | Picks the layout of this head, for example 2x2 or 1+5. The wall changes at once. |
| 4 | **MEMORY 1 to 8** | Bring back a stored layout. A lit key holds one. |
| 5 | **STORE** | Arms the store. The next MEMORY key keeps the layout of this head. |

#### How to change the layout of a monitor

1. Push the HEAD key of the monitor.
2. Push the LAYOUT screen to see the list.
3. Pick the layout.

**Result:** The monitor shows the new layout.

#### How to keep a layout and bring it back

1. Set the layout and the names of the tiles.
2. Push STORE.
3. Push a MEMORY key.
4. Push the same key when you need the layout again.

**Result:** One push gives you the same wall again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| LAYOUT has no list. | The multiviewer does not answer. | Start the mxl-multiviewer, then type its correct address at MULTIVIEWER. |
| The wrong monitor changes. | A different HEAD is picked. | Push the correct HEAD key, then pick the layout. |
| A MEMORY key does nothing. | The memory is empty. | Push STORE, then the MEMORY key, to fill it. |

### X746 MV Tiles

#### What it is for

The X746 sets what each tile of the monitor wall shows: the source, the name and the audio bars. It also shows the signal and the tally of the tile.

#### How it works

The multiviewer has 32 inputs. Tile n shows input n in each layout that has it. The module connects a video flow to that input with NMOS (Networked Media Open Specifications). Without a typed name, the tile shows the name that the source announces.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **TILE** | Picks the tile, 1 to 32. |
| 2 | **UMD** | The name below the picture (Under-Monitor Display), 16 characters maximum. Push it to type. An empty text gives the name of the source. |
| 3 | **SIGNAL** | Green while the picture arrives. Red when a source is routed but no picture arrives. |
| 4 | **TALLY L** | Shows the left tally of the tile. |
| 5 | **TALLY R** | Shows the right tally of the tile. |
| 6 | **NOW** | Shows the source that the tile takes now. |
| 7 | **SOURCE** | Push it to pick a video flow in the POOL MANAGER, the list of all flows. |
| 8 | **SOURCES** | Eight sources for each page. Push one to send it to the tile at once. |
| 9 | **BACK and NEXT** | Turn the page of the sources. |
| 10 | **AUDIO BARS** | Shows audio meters on the tile. It works only when the tile is on the layout. |

#### How to put a camera on a tile

1. Step TILE to the number of the tile.
2. Push NEXT until you see the camera in SOURCES.
3. Push the key of the camera.
4. Look at SIGNAL.

**Result:** The tile shows the camera, and SIGNAL is green.

#### How to give a tile its own name

1. Step TILE to the tile.
2. Push UMD.
3. Type the name and confirm it.

**Result:** The wall shows the name below the picture.

#### How to show the sound of a source

1. Step TILE to the tile.
2. Make sure that the layout of the head has this tile.
3. Push AUDIO BARS until it is lit.

**Result:** The tile shows bars that follow the sound.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| SIGNAL is red. | The flow is routed, but its sender is stopped. | Start the source, or pick a different one. |
| AUDIO BARS does not work. | The tile is not on the layout that the head shows. | Pick a layout with more tiles on the X745. |
| The tally lamps stay dark. | The multiviewer does not receive TSL. | Set the X747 and one TSL output of the TALLY page to the same port. |
| SOURCES is empty. | This computer has no video flow. | Start a source, for example the TSG of the TEST SIGNALS page. |

### X747 MV Tally In

#### What it is for

The X747 lets the monitor wall show which source is on air. Use it one time, when you connect the tally to the multiviewer.

#### How it works

The multiviewer listens for TSL (Television Systems Limited, the tally protocol) version 5. The TALLY page sends it. The multiviewer reads its TSL settings only at its start, so it needs a restart after each change here.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **TSL ON** | When lit, the multiviewer listens for tallies. |
| 2 | **PORT** | Picks the UDP port on which it listens. The usual port is 8910. |
| 3 | **TCP** | Shows the TCP port, which is always the next number. |
| 4 | **STATE** | Shows LISTENING, OFF or RESTART MV. |

#### How to connect the tally to the wall

1. Push TSL ON until it is lit.
2. Read the number at PORT.
3. Restart the multiviewer when STATE shows RESTART MV.
4. Open the TALLY page and pick a free TSL output.
5. Type the address of the multiviewer and this port there.
6. Push ON and 5 on the TSL output.

**Result:** A tile gets a red mark when its source is on air.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| STATE shows RESTART MV. | The multiviewer still uses its old settings. | Restart the multiviewer. The wall is dark for a short time. |
| STATE shows LISTENING, but no tile has a tally. | The TSL output has a different port, a different version, or the wrong address numbers. | Set version 5, the same port, and the ADDRESS that agrees with the tiles. |
| The module shows no state. | The multiviewer does not answer. | Look at the MULTIVIEWER screen of the X745. |
<!-- /made:manual -->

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
