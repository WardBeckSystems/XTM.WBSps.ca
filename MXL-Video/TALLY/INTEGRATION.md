# TALLY — lines needed in shared files

This bucket was built without touching any shared file. Below are the exact lines it needs, and where each one goes.

## Audio Tap (Ward-Beck-Audio-Tap)

1. In `Cargo.toml`, under `[workspace.dependencies]`:

   ```toml
   # TALLY (MXL VIDEO, XTM#203): tally master, TSL UMD v3.1 / v5 out
   wbs-x-tally = { path = "apps/x-tally" }
   ```

2. In `host/Cargo.toml`, under `[dependencies]`, in the plugin list:

   ```toml
   # TALLY (MXL VIDEO): LIVE / REH, the lamp map, TSL out; /api/tally (apps/x-tally, XTM#203)
   wbs-x-tally.workspace = true
   ```

3. In `host/racks.toml`, give it its own process line. The key must be `xtally`, because `tally` is already a key
   there (`tally = "is07"`). The plugin is also named `xtally`.

   ```toml
   # MXL VIDEO ▸ TALLY: the tally master and the TSL outputs (apps/x-tally, XTM#203)
   xtally = ["wbs-x-tally"]
   ```

   It does not need to go in `stop_first`, because it only sends (UDP from any port, TCP out) and listens on nothing.

## XTM (XTM.WBSps.ca)

4. `src/app/video-buckets.ts`: nothing to add. It already lists `{ id: 'tally', folder: 'TALLY' }`.

5. `web/index.ts` imports `./tally.css` itself. Or, if the owner prefers, add to `tools/view-css-plugin.mjs`, `VIEW_CSS`:

   ```js
   { css: 'MXL-Video/TALLY/web/tally.css', dir: 'MXL-Video/TALLY/web' },
   ```

6. `tsconfig.json`: the same line as VISION-MIXER/INTEGRATION.md, so that CI type-checks the faces:
   `"include": ["src", "MXL-Video/*/web"]`.

7. Optional, in `css/themes/mxl.css`: the rehearsal amber as a theme token (`--tally-amber`). The face falls back to this value.

   ```css
   body.theme-mxl { --tally-amber: #fbbf24; }
   ```

## Order of processes

The TALLY reads the VISION MIXER only through the IS-07 store (`vmix/src/<n>/…`). It does not matter which of the two
starts first, or whether they run in the same process.
