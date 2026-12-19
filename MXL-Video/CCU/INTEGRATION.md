# CCU — lines needed in shared files

The CCU bucket (XTM#194) was built without touching shared files. These are the exact lines it needs; each says where.

## Audio Tap (Ward-Beck-Audio-Tap)

1. `Cargo.toml`, `[workspace.dependencies]`, beside the other applications:

   ```toml
   # CCU (MXL VIDEO, XTM#194): camera shading over VISCA, else on the flow through the mxl-color-corrector (HTTP)
   wbs-x-ccu = { path = "apps/x-ccu" }
   ```

   (The crate is already a member through `apps/*`; this line lets the host name it.)

2. `host/Cargo.toml`, `[dependencies]`, in the plugin list (build.rs finds `pub use plugin::plug;` in its lib.rs):

   ```toml
   # CCU (MXL VIDEO): camera shading, /api/ccu (apps/x-ccu, XTM#194)
   wbs-x-ccu.workspace = true
   ```

3. `host/racks.toml`, its own process line, so that the install can leave it out (Tap #84):

   ```toml
   # MXL VIDEO ▸ CCU: camera shading (apps/x-ccu, XTM#194)
   ccu = ["wbs-x-ccu"]
   ```

4. `Cargo.lock` gains the `wbs-x-ccu` package when the workspace builds (cargo did it while testing; commit it with the
   crate).

## XTM (XTM.WBSps.ca)

1. `src/app/video-buckets.ts` already lists `{ id: 'ccu', folder: 'CCU', … }` and loads `MXL-Video/CCU/web/index.ts`
   by its glob: nothing to add.

2. `tools/gen-types.mjs`, `SCHEMAS`: the tool reads `<repo>/rust/schema/` and writes `<repo>/web/api-types.ts`. The
   CCU's schemas are in the Tap (`apps/x-ccu/schema/`), not under this folder. Either copy them here as
   `MXL-Video/CCU/rust/schema/` (or a symlink) and add

   ```js
   'MXL-Video/CCU': ['ccu.schema.json', 'ccu-post.schema.json'],
   ```

   or teach the tool a second root for the Tap's `apps/`. `web/api-types.ts` was generated with the tool's own
   converter from those schemas (a scratch copy of the tool with only this entry), so it is current today.

3. `tsconfig.json`, `include`: `MXL-Video` is not under `src`, so `npx tsc --noEmit -p .` does not check this face
   yet. Add:

   ```json
   "include": ["src", "MXL-Video/*/web"]
   ```

   (Checked meanwhile with a scratch tsconfig that extends the XTM's and includes `src/**/*.d.ts` and this folder:
   no errors.)

4. `css/themes/*` — nothing needed. One wish: an Elma cap in blue (`#ir-cap-blue` in `KNOB_DEFS`,
   `src/modules/insert-panel.ts`, and `'blue'` in `Cap`, `src/modules/insert-face.ts`), so that B GAIN and B BLACK wear a
   blue cap beside the red and green ones. Until then they wear black.

## Not done here (needs a device or a decision)

- **GAMMA and BARS are held in the Tap.** The mxl-color-corrector 1.x has no gamma and no bars, and VISCA has no
  command common to most cameras for either (Sony BRC: gamma select only; bars are per maker). Add per-maker VISCA in
  `apps/x-ccu/src/visca.rs` + a row in `route.rs` once a camera is on the bench.
- **VISCA replies are not read** (UDP, no ACK wait): a wrong address shows only as a camera that does not change.
  The PTZ crate (apps/x-ptz) has its own VISCA; the two could share a `utils/visca` crate later (no application may
  depend on another).
- **STATEBASE**: the camera names and scenes are kept in the Tap's own `ccu.json` (beside the log). Moving the
  names into STATEBASE (Statebase.WBSps.ca) and the whole state into the `.WBS` console file needs those modules'
  hooks.
- **IS-07 tallies** come from the face's markup (latched keys `aria-pressed`, lamps): nothing else to wire.
- **TEST.md / test/module-test.json** of the module-repo pattern are not written (this is a folder, not yet a repo).
