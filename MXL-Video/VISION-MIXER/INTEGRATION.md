# VISION MIXER — lines needed in shared files

This bucket was built without touching any shared file. Below are the exact lines it needs, and where each one goes.

## Audio Tap (Ward-Beck-Audio-Tap)

1. In `Cargo.toml`, under `[workspace.dependencies]`, beside the other applications:

   ```toml
   # VISION MIXER (MXL VIDEO, XTM#195): the FlowXer vision mixer over its HTTP API
   wbs-x-vmix = { path = "apps/x-vmix" }
   ```

   The crate is already a workspace member through `apps/*`. This line lets the host name it.

2. In `host/Cargo.toml`, under `[dependencies]`, in the plugin list. The host's build.rs finds
   `pub use plugin::plug;` in the crate's lib.rs.

   ```toml
   # VISION MIXER (MXL VIDEO): PGM/PST, M/E, keyers, DSKs, aux, presets, macros, players; /api/vmix (apps/x-vmix, XTM#195)
   wbs-x-vmix.workspace = true
   ```

3. In `host/racks.toml`, give it its own process line, so that an install can leave it out:

   ```toml
   # MXL VIDEO ▸ VISION MIXER: the FlowXer link and the on-air tallies (apps/x-vmix, XTM#195)
   vmix = ["wbs-x-vmix"]
   ```

   It does not need to go in `stop_first`, because it listens on no fixed port. It is only an HTTP client of FlowXer
   and of the IS-05 receivers.

## XTM (XTM.WBSps.ca)

4. `src/app/video-buckets.ts`: nothing to add. It already lists `{ id: 'vmix', folder: 'VISION-MIXER' }` and mounts
   `web/index.ts` (`bucket`, `mount`) the first time the bucket shows.

5. `web/index.ts` imports `./vmix.css` itself, so the CSS loads with the bucket's code. If the owner prefers the
   shared list instead, add this to `tools/view-css-plugin.mjs`, `VIEW_CSS`, and the face's own import may then go:

   ```js
   { css: 'MXL-Video/VISION-MIXER/web/vmix.css', dir: 'MXL-Video/VISION-MIXER/web' },
   ```

6. `tsconfig.json`: `"include": ["src"]` does not reach `MXL-Video/`. Add the video folders so that CI type-checks them:

   ```json
   "include": ["src", "MXL-Video/*/web"]
   ```

   Until then, the faces were checked with a scratch config that `extends` the XTM tsconfig and includes
   `src/*.d.ts` and this folder. It found no errors.

7. Optional, in `css/themes/mxl.css`: the PGM key's red as theme tokens. The face falls back to these same values
   when the tokens are not set.

   ```css
   body.theme-mxl { --vm-red: #e0281b; --vm-red-hi: #ff6b5e; --vm-red-lo: #8f1209; }
   ```

## Other buckets

8. **PTZ (X710 CAMERA SELECT lamps).** Read `GET /api/vmix/tally`, or the IS-07 values `vmix/src/<n>/program` and
   `vmix/src/<n>/preview` with `wbs_tally::value`. The PTZ bucket's own way in is
   `POST /api/ptz {"tally": {"camera": c, "pgm": …, "pvw": …}}`. A small relay that maps mixer source n to camera c
   is not built yet; its owner should decide where that map lives (PTZ or TALLY).

9. **POOL MANAGER.** Read `GET /api/vmix/tally` for `pgm` / `pvw` (`{n, id, name}`), and `GET /api/vmix` `sources[]`
   for each source's `sender` (its NMOS sender id).
