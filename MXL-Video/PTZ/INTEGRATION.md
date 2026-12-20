# PTZ — lines needed in shared files

The PTZ bucket was built without touching shared files. These are the exact lines it needs; each says where.

## Audio Tap (Ward-Beck-Audio-Tap)

1. `Cargo.toml`, `[workspace.dependencies]`, beside the other applications:

   ```toml
   # PTZ (MXL VIDEO, XTM#187/#188): robotic cameras over VISCA over IP, Pelco-D, FreeD read-back
   wbs-ptz = { path = "apps/x-ptz" }
   ```

   (The crate is already a member through `apps/*`; this line lets the host name it.)

2. `host/Cargo.toml`, `[dependencies]`, in the plugin list (build.rs finds `pub use plugin::plug;` in its lib.rs):

   ```toml
   # PTZ (MXL VIDEO): the robotic camera engine, /api/ptz (apps/x-ptz, XTM#188)
   wbs-ptz.workspace = true
   ```

3. `host/racks.toml`, its own process line, so that the install can leave it out (Tap #84), after the other
   control lines:

   ```toml
   # MXL VIDEO ▸ PTZ: the robotic cameras (apps/x-ptz, XTM#188)
   ptz = ["wbs-ptz"]
   ```

   and, only when FreeD read-back is turned on (`WBS_PTZ_FREED`, a fixed UDP port), add `"ptz"` to `stop_first`.

4. Install choice (Tap #84): FreeD read-back listens only when the environment has
   `WBS_PTZ_FREED=0.0.0.0:40000` (or after `POST /api/ptz {"freed": "0.0.0.0:40000"}`). The camera list, presets,
   FLY time and pick are kept in `ptz.json` beside the Tap log.

## XTM (XTM.WBSps.ca)

5. `tools/view-css-plugin.mjs`, `VIEW_CSS` (so `ptz.css` loads with the bucket's code, not at launch):

   ```js
   { css: 'MXL-Video/PTZ/web/ptz.css', dir: 'MXL-Video/PTZ/web' },
   ```

6. `tsconfig.json`: `"include": ["src"]` does not reach `MXL-Video/` (the faces load through `import.meta.glob` in
   `src/app/video-buckets.ts`, which `tsc` does not follow). Add the video folders so CI type-checks them:

   ```json
   "include": ["src", "MXL-Video/*/web"]
   ```

   Checked meanwhile with a scratch config (`extends` the XTM tsconfig, `include` this folder, `noUnusedLocals`):
   no error in `MXL-Video/PTZ/web`.

7. Nothing else in `src/app/*`: `src/app/video-buckets.ts` already lists `{ id: 'ptz', folder: 'PTZ', … }` and
   mounts `web/index.ts` (`bucket`, `mount`) into the `vbptzStage` the first time it shows. `mount` puts a
   `.wbs-bay.ptz-bay` in the stage and the five modules in it (8 module widths: 1 + 2 + 2 + 1 + 2).

## Other buckets and the POOL MANAGER

8. POOL MANAGER, "C" group: `GET /api/ptz/cameras` →

   ```json
   {"cameras": [{"id": "cam-1", "n": 1, "name": "WIDE", "protocol": "visca", "address": "10.0.0.20",
                 "flow_id": "<NMOS/MXL video flow id or null>", "online": true, "pgm": false, "pvw": true}]}
   ```

   A camera's `flow_id` is set by `POST /api/ptz {"camera": 1, "flow_id": "<id>"}` (the GATEWAYS bucket, or by hand).

9. TALLY bucket (#203): light a camera key's lamp with
   `POST /api/ptz {"tally": {"camera": 3, "pgm": true, "pvw": false}}` (red PGM wins over green PVW). The TALLY
   plugin sends these itself for each lamp given a camera (`POST /api/tally {"lamp": 1, "camera": 3}`, IS-12
   `tally/lamp/<n>/camera`); the lamp → camera map is kept in STATEBASE (`tally.cams`, apps/x-tally/src/cams.rs).

10. LOOK-AT reads the placement through `src/modules/venue/current.ts` (`placement().xy(n)`, `.z(n)`): x −1 … 1,
    y the place's depth, z −1 … 1. The camera's own spot in those units:
    `POST /api/ptz {"camera": 1, "place": {"x": 0, "y": -5, "z": 0.3, "heading": 0}}` (heading in degrees, 0 = +y).

11. STATEBASE: the yellow labels are `xtm.ptz.names` (`{"<n>": "NAME"}`), shared by the `.names` rule of
    `Statebase.WBSps.ca/web/statebase.ts`; nothing to add. The whole-console `.WBS` (config-whole.ts) carries both:
    `xtm.ptz.names` in its scribble group (from this browser's mirror of STATEBASE) and `ptz.json` in its tap section
    (`/api/settings` reads every `<app>.json` beside the Tap log); `tools/check-wbs-whole.mjs` checks the round trip.

## Not done here

- A headless view check and golden face files: `tools/module-test.mjs` opens the XTM in its default look, where the
  video buckets step back to ROUTER (TEST.md).
- `tools/gen-types.mjs` typed API (XTM #22): the face writes its own `PtzStatus` / `PtzCam` interfaces
  (`web/state.ts`), mirroring `apps/x-ptz/src/api.rs`.
- A real robotic pedestal / track protocol: PED / DOLLY speak the WBS VISCA extension (`81 01 06 50`, inquiry
  `81 09 06 51`; `apps/x-ptz/src/visca.rs`) that the simulator answers; a real pedestal needs its own driver or a
  bridge. FreeD position read-back for them works.
- A face key for the NMOS sender list: `/api/ptz/nmos` and `{add_sender}` are API only, as the scan and the add are.
