# VIDEO ROUTER — MXL VIDEO bucket (#vrouter)

Routes video the way the ROUTER routes sound: NMOS IS-05 with the MXL transport (BCP-007-03 `transport_params`
`mxl_domain_id`, `mxl_flow_id`). Control only; no picture. XTM.WBSps.ca#196.

| Model | Module | What it does |
|---|---|---|
| X740 (2 wide) | VIDEO X/Y | DESTINATION ring (rooms → monitors, the MXL receivers the IS-04 rack found), yellow NAME, NOW, SOURCE (POOL MANAGER, video flows only), 8 source keys a page, FOLLOW (audio twin in the same take), TAKE |
| X741 | SALVOS | 8 salvo keys (lit = stored), STORE / CLEAR, orange SCHEDULE knob 0–60 s; FIRE sends every PATCH with one `activate_scheduled_absolute` TAI time (immediate retry if a receiver refuses scheduling) |
| X742 (2 wide) | FABRIC MIRRORS | mxl-fabrics-agent of this host, then a row a host: LINK lamp, LAG ms, MIRROR EAGER / LAZY |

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
