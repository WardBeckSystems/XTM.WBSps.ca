# MULTIVIEWER — lines for the shared files

These files are shared; this bucket did not edit them. Add the lines below.

## Ward-Beck-Audio-Tap/Cargo.toml — `[workspace.dependencies]`

```toml
wbs-x-mv = { path = "apps/x-mv" }
```

## Ward-Beck-Audio-Tap/host/Cargo.toml — `[dependencies]`

```toml
wbs-x-mv.workspace = true
```

## Ward-Beck-Audio-Tap/host/racks.toml — appended at the end

```toml
# MXL VIDEO ▸ MULTIVIEWER: X745 MV LAYOUT, X746 MV TILES, X747 MV TALLY IN (mxl-multiviewer's HTTP API + IS-05).
# Appended, so that the PID slots of the processes above stay as they were.
mv = ["wbs-x-mv"]
```

## XTM.WBSps.ca/tools/view-css-plugin.mjs — `VIEW_CSS`

```js
  { css: 'MXL-Video/MULTIVIEWER/web/mv.css', dir: 'MXL-Video/MULTIVIEWER/web' },
```

## XTM.WBSps.ca/src/app/video-buckets.ts

Nothing: `{ id: 'mv', folder: 'MULTIVIEWER', … }` is already in `VIDEO_BUCKETS`.

## Later (not needed to run)

- `tools/gen-types.mjs`: when the crate gets a `types.rs`.
- NOTICE: mxl-multiviewer (LeeO86, Apache-2.0) runs as its own container (web 8110, NMOS 3262, TSL 8910/8911); the
  Tap only calls its HTTP API; no code copied.
- The TALLY bucket's TSL output should default to the port X747 shows (8910).
