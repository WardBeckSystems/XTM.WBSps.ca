# VIDEO MEASURE — lines needed in shared files

Built without touching shared files. These are the exact lines it needs; each says where.

## Audio Tap (Ward-Beck-Audio-Tap)

1. `Cargo.toml`, `[workspace.dependencies]` (the crate is already a member through `apps/*`):

   ```toml
   # VIDEO MEASURE (MXL VIDEO, XTM#205): X775 VIDEO INPUT METER, X776 SCOPE SETUP over mxl-scopes (metrics, IS-05)
   wbs-x-vmeasure = { path = "apps/x-vmeasure" }
   ```

2. `host/Cargo.toml`, `[dependencies]`, in the plugin list after `wbs-mxl-app` (it asks the MXL service for the video
   flows):

   ```toml
   # VIDEO MEASURE (MXL VIDEO): /api/vmeasure (apps/x-vmeasure, XTM#205)
   wbs-x-vmeasure.workspace = true
   ```

3. `host/racks.toml`, appended at the end:

   ```toml
   # MXL VIDEO ▸ VIDEO MEASURE: the video input meter and scope setup, reading mxl-scopes (apps/x-vmeasure, XTM#205)
   vmeasure = ["wbs-x-vmeasure"]
   ```

   No `stop_first`. In a split Tap its SOURCE list needs `services::mxl().scan_all_domains()` from the engine
   process; if the rack stand-in for the MXL service gives no scan, the list is empty (picks by flow id + domain
   still work over the API).

4. Install choice (Tap #84): two mxl-scopes containers on the MXL domain: the meter's (`:8171`, mode luma) and the
   operator's (`:8170`, its output to the MULTIVIEWER). Addresses can be changed on the faces (bottom screw).

## XTM (XTM.WBSps.ca)

5. `tools/view-css-plugin.mjs`, `VIEW_CSS`:

   ```js
   { css: 'MXL-Video/VIDEO-MEASURE/web/video-measure.css', dir: 'MXL-Video/VIDEO-MEASURE/web' },
   ```

6. `tsconfig.json` (if not done for another bucket): `"include": ["src", "MXL-Video/*/web"]`.

7. Nothing in `src/app/*`: `video-buckets.ts` already lists `{ id: 'vmeasure', folder: 'VIDEO-MEASURE', … }`;
   `web/index.ts` exports `bucket = { id: 'vmeasure', title: 'VIDEO MEASURE', order: 130 }` and `mount` (a
   `.wbs-bay.vms-bay`, 3 widths: 2 + 1).
