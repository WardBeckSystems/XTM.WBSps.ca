# GRAPHICS — lines needed in shared files

Built without touching shared files. These are the exact lines it needs; each says where.

## Audio Tap (Ward-Beck-Audio-Tap)

1. `Cargo.toml`, `[workspace.dependencies]`, beside the other applications (the crate is already a member through
   `apps/*`):

   ```toml
   # GRAPHICS (MXL VIDEO, XTM#202): X770 CG (OGraf), X771 CLOCK / TIMER GFX, X772 PROMPTER over mxl-browser-source
   wbs-x-gfx = { path = "apps/x-gfx" }
   ```

2. `host/Cargo.toml`, `[dependencies]`, in the plugin list, after `wbs-timer` / `wbs-clocks` (build.rs finds
   `pub use plugin::plug;`):

   ```toml
   # GRAPHICS (MXL VIDEO): /api/gfx, the clock and prompter pages (apps/x-gfx, XTM#202)
   wbs-x-gfx.workspace = true
   ```

3. `host/racks.toml`, its own process line, appended at the end (keeps the PID slots of the lines above):

   ```toml
   # MXL VIDEO ▸ GRAPHICS: CG, clock / timer graphics, prompter, driving mxl-browser-sources (apps/x-gfx, XTM#202)
   gfx = ["wbs-x-gfx"]
   ```

   No `stop_first`: it holds no port or device. Its TIMER A / B keys go through the parameter registry
   (`timer/a/running`), so it works in any process split.

4. Install choice (Tap #84): three mxl-browser-source containers (CG on `:8160`, clock on `:8161`, prompter on
   `:8162`; WEB_PORT each), on the same MXL domain; their addresses can be changed on the faces (bottom screw).
   The browser sources must reach the Tap at the "TAP AT" address (default `http://127.0.0.1:8467`; host network).

## XTM (XTM.WBSps.ca)

5. `tools/view-css-plugin.mjs`, `VIEW_CSS`:

   ```js
   { css: 'MXL-Video/GRAPHICS/web/graphics.css', dir: 'MXL-Video/GRAPHICS/web' },
   ```

6. `tsconfig.json` (if not done for another bucket): `"include": ["src", "MXL-Video/*/web"]`. Checked meanwhile with
   a scratch config extending the XTM tsconfig: no error.

7. Nothing in `src/app/*`: `src/app/video-buckets.ts` already lists `{ id: 'gfx', folder: 'GRAPHICS', … }`;
   `web/index.ts` exports `bucket = { id: 'gfx', title: 'GRAPHICS', order: 100 }` and `mount`, which puts a
   `.wbs-bay.gfx-bay` with the three modules (5 widths: 2 + 1 + 2).
