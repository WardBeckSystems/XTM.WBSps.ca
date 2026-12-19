# VIDEO ROUTER — lines for the shared files

These files are shared; this bucket did not edit them. Add the lines below.

## Ward-Beck-Audio-Tap/Cargo.toml — `[workspace.dependencies]`

```toml
wbs-x-vrouter = { path = "apps/x-vrouter" }
```

## Ward-Beck-Audio-Tap/host/Cargo.toml — `[dependencies]`

```toml
wbs-x-vrouter.workspace = true
```

(host/build.rs registers every dependency with `pub use plugin::plug;`; the crate has it.)

## Ward-Beck-Audio-Tap/host/racks.toml — appended at the end

```toml
# MXL VIDEO ▸ VIDEO ROUTER: X740 VIDEO X/Y, X741 SALVOS, X742 FABRIC MIRRORS (IS-05 with the MXL transport). Appended,
# so that the PID slots of the processes above stay as they were.
vrouter = ["wbs-x-vrouter"]
```

## XTM.WBSps.ca/tools/view-css-plugin.mjs — `VIEW_CSS`

```js
  { css: 'MXL-Video/VIDEO-ROUTER/web/vrouter.css', dir: 'MXL-Video/VIDEO-ROUTER/web' },
```

Without it the face draws with the shared module CSS only (keys, screens, knobs) but loses its grid layout.

## XTM.WBSps.ca/src/app/video-buckets.ts

Nothing: `{ id: 'vrouter', folder: 'VIDEO-ROUTER', … }` is already in `VIDEO_BUCKETS`; the key shows now that
`web/index.ts` exists.

## Later (not needed to run)

- `tools/gen-types.mjs`: when the crate gets a `types.rs`, add it so `web/vrouter.ts` can import generated types.
- NOTICE: mxl-fabrics-agent (Apache-2.0) is only called over HTTP (port 8095, `/api/v1/peers`, `/replications`,
  `/config`); no code copied.
