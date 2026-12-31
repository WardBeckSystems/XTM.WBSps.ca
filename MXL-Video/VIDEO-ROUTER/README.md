# VIDEO ROUTER — MXL VIDEO bucket (#vrouter)

Routes video the way the ROUTER routes sound: NMOS IS-05 with the MXL transport (BCP-007-03 `transport_params`
`mxl_domain_id`, `mxl_flow_id`). Control only; no picture. XTM.WBSps.ca#196.

| Model | Module | What it does |
|---|---|---|
| X740 (2 wide) | VIDEO X/Y | DESTINATION ring (rooms → monitors, the MXL receivers the IS-04 rack found), yellow NAME, NOW, SOURCE (POOL MANAGER, video flows only), 8 source keys a page, FOLLOW (audio twin in the same take), TAKE |
| X741 | SALVOS | 8 salvo keys (lit = stored), STORE / CLEAR, orange SCHEDULE knob 0–60 s; FIRE sends every PATCH with one `activate_scheduled_absolute` TAI time (immediate retry if a receiver refuses scheduling) |
| X742 (2 wide) | FABRIC MIRRORS | mxl-fabrics-agent of this host, then a row a host: LINK lamp, LAG ms, MIRROR EAGER / LAZY |

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X740 Video X/Y
- X741 Salvos
- X742 Fabric Mirrors

### X740 Video X/Y

#### What it is for

The X740 sends a video flow to a monitor or to another receiver. Use it as you use a router panel: pick the destination, pick the source, and take.

#### How it works

The destinations are the video receivers that the network announces with NMOS (Networked Media Open Specifications). The sources are the video flows in MXL (Media eXchange Layer) on this computer. A pick changes nothing. TAKE sends the connection to the receiver, and NOW shows what the receiver takes.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **DESTINATION** | Picks the monitor. The list has the rooms first, then the monitors. |
| 2 | **NAME** | The yellow name of the monitor, 8 characters maximum. Push it to type. |
| 3 | **NOW** | Shows the source of the monitor now. It can show NOTHING, PICK A MONITOR, NO MXL RECEIVERS or REFUSED. |
| 4 | **SOURCE** | Shows the picked source. Push it for the POOL MANAGER, the list of all flows. |
| 5 | **SOURCES** | Eight sources for each page. Push one to pick it. |
| 6 | **BACK and NEXT** | Turn the page of the sources. |
| 7 | **FOLLOW** | When lit, the sound of the source goes to the audio receiver of the same monitor. It is off at first. |
| 8 | **TAKE** | Makes the connection. The key is lit while the pick is different from NOW. |

#### How to send a camera to a monitor

1. Pick the monitor at DESTINATION.
2. Push the key of the camera in SOURCES.
3. Push FOLLOW if the sound must go also.
4. Push TAKE.
5. Read NOW.

**Result:** NOW shows the camera, and TAKE is dark.

#### How to give a monitor a short name

1. Pick the monitor at DESTINATION.
2. Push NAME.
3. Type the name and confirm it.

**Result:** The router and its lists show the name.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The monitor keeps the old picture. | You picked a source, but you did not push TAKE. | Push TAKE while it is lit. |
| NOW shows NO MXL RECEIVERS. | No receiver announces itself on the network. | Start the monitor or the multiviewer. Make sure that it uses the same NMOS registry. |
| NOW shows REFUSED. | The receiver did not accept the flow. | Pick a source with a format that the monitor accepts. |
| The picture changes, but the sound does not. | FOLLOW is dark, or the monitor has no audio receiver. | Push FOLLOW, then push TAKE again. |

### X741 Salvos

#### What it is for

The X741 changes many routes with one push. Use it to set up the monitors for a show, or to go back to a known state.

#### How it works

A salvo is a copy of all routes that the receivers have when you store it. When you fire it, the Tap sends all connections with the same switch time, so the monitors change together. SCHEDULE sets how long after the push they change. The Tap needs 1 s or more to send them.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SALVO screen** | Shows READY, STORE TO?, CLEAR?, the count down, or the result: SENT and the number, or FAILED. |
| 2 | **SALVO 1 to 8** | Push a lit key to fire the salvo. A lit key holds one. |
| 3 | **STORE** | Arms the store. The next key keeps the present routes. |
| 4 | **CLEAR** | Arms the clear. The next key becomes empty. |
| 5 | **SCHEDULE** | Sets the time from the push to the change, from 0 to 60 s. |
| 6 | **SCHEDULE screen** | Shows NOW, or the number of seconds. |

#### How to store the monitors of a show

1. Set each route with the X740.
2. Push STORE.
3. Push an empty salvo key.

**Result:** The key is lit and holds each route.

#### How to change all monitors at one time

1. Turn SCHEDULE to 5 s.
2. Push the lit key of the salvo.
3. Watch the count down.
4. Read the result on the screen.

**Result:** All monitors change together, and the screen shows SENT.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows FAILED with a number. | Some receivers did not answer or did not accept the flow. | Look at these monitors, then fire the salvo again. |
| One monitor changes before the others. | Its receiver does not accept a switch time, so the Tap changes it at once. | Set SCHEDULE to NOW to make the difference small. |
| A key does nothing. | The key is dark, so the salvo is empty. | Set the routes, push STORE, then push the key. |

#### Good to know

- A salvo changes each receiver that it holds, also a monitor that a person changed after the store.

### X742 Fabric Mirrors

#### What it is for

The X742 shows if the computers of the system share their flows, and how late the copies are. Use it when a flow from another computer does not arrive.

#### How it works

The mxl-fabrics-agent copies flows in MXL (Media eXchange Layer) from one computer to another over a fast network. Each row is one computer. EAGER copies each flow at once. LAZY copies a flow only when a module asks for it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **AGENT** | The address of the agent of this computer. Push it to type. It shows NO AGENT when it does not answer. |
| 2 | **Host names** | Six computers for each page. A yellow name with a star is this computer. |
| 3 | **LINK** | Green when the link to the computer is up, red when it is down. |
| 4 | **LAG MS** | Shows how late the copies are, in ms. |
| 5 | **MIRROR** | Lit for EAGER, dark for LAZY. |
| 6 | **BACK and NEXT** | Turn the page. |

#### How to make sure that two computers share their flows

1. Read AGENT and type the address if it shows NO AGENT.
2. Find the two computers in the rows.
3. Look at LINK of each one.
4. Read LAG MS for some seconds.

**Result:** LINK is green on both rows, and LAG MS is small and steady.

#### How to have a flow ready before you need it

1. Find the row of the computer.
2. Push MIRROR until it is lit.
3. Look at LAG MS and make sure that it stays steady.

**Result:** The flows of that computer are copied all the time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| AGENT shows NO AGENT. | The mxl-fabrics-agent does not run, or the address is wrong. | Start the agent, then type its address. |
| LINK is red. | The computer is off, or the network between the two is broken. | Look at the computer, its cable and the switch. |
| LAG MS goes up all the time. | The network has too many flows to copy. | Push MIRROR to go to LAZY, so that only the flows in use are copied. |
<!-- /made:manual -->

## Files

- `web/index.ts` — the face (`bucket = { id: 'vrouter', title: 'VIDEO ROUTER', order: 40 }`, `mount(stage)`)
- `web/vrouter.ts` — state + the Tap calls (`tapBase()` only)
- `web/vrouter.css` — layout (theme tokens)
- `module.json` — the three modules
- Tap crate: `Ward-Beck-Audio-Tap/apps/x-vrouter` (`wbs-x-vrouter`, plugin `vrouter`)

## Tap API

| Call | Body / answer |
|---|---|
| `GET /api/vrouter` | `{follow, schedule_s, dest, source, dests[], sources[], salvos[8], pending, last, reading}` |
| `POST /api/vrouter` | `{dest}` `{source}` `{follow}` `{schedule_s}` `{alias:{id,name}}` `{take:true}` or `{take:{dest,source,follow}}` `{store:n, name?}` `{clear:n}` `{fire:n}` |
| `GET /api/vrouter/fabric` | `{agent, ok, error, rows:[{host_id, me, up, link_up, link_error, lag_ms, replications, mode, api}]}` |
| `POST /api/vrouter/fabric` | `{agent}` or `{host_id, mode:"eager"\|"lazy"}` (PUT `MIRROR_MODE` on that agent) |
| `GET /api/vrouter/keys` | the light values the parameter registry reads (no network) |

Parameters (IS-07 / IS-12 / Ember+ / OSC): `vrouter/follow`, `vrouter/schedule_s`, `vrouter/dest`, `vrouter/source`,
`vrouter/take`, `vrouter/fabric/agent`, `vrouter/salvo/{1-8}/stored|store|fire`.

Lazy: the receivers, flows and fabric are read only while a face asked in the last 10 s.

## Tests

```sh
cd Ward-Beck-Audio-Tap && cargo test -p wbs-x-vrouter   # mock IS-04/IS-05 nodes and a mock fabrics agent
```

## Names

The monitors' yellow names live in STATEBASE (`xtm.vrouter.names`, `{"<receiver id>": "NAME"}`, shared with every
window by the `.names` rule and carried by the whole-console `.WBS`); the crate's `vrouter.json` keeps a copy as
`alias` for the API. A name set over the API alone shows until STATEBASE has one.

## Not yet

- Typed schemas (`types.rs` + `tools/gen-types.mjs`): the web types are written by hand in `web/vrouter.ts`.

Control elements after SPOG (routing-core take / salvo, Routes/Destinations, Routes/Schedule). Apache-2.0, © 2016 Tony Kuzub.
