<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# ENCODE — lines needed in shared files

Built without touching shared files (XTM #204). Exact lines, and where they go.

## Audio Tap (Ward-Beck-Audio-Tap)

1. `Cargo.toml`, `[workspace.dependencies]`, beside the other applications:

   ```toml
   # MXL VIDEO ▸ ENCODE (XTM#204): mxl-srt-gateway, mxl-webrtc-monitor (+ NMOS IS-05), OBS obs-websocket
   wbs-x-encode = { path = "apps/x-encode" }
   ```

2. `host/Cargo.toml`, `[dependencies]`, in the plugin list (build.rs finds `pub fn plug()` in its lib.rs):

   ```toml
   wbs-x-encode.workspace = true
   ```

3. `host/racks.toml`, its own process line after the other control lines (not in `stop_first`: it holds no
   port or device):

   ```toml
   # MXL VIDEO ▸ ENCODE (apps/x-encode, XTM#204)
   x-encode = ["wbs-x-encode"]
   ```

4. `Cargo.lock` gains the crate (its dependencies are all in the lock already) on the first build in the Tap.
   Environment: `WBS_MXL_SRT_GATEWAY_URL` (:8120), `WBS_MXL_WEBRTC_MONITOR_URL` (:8100), `WBS_MXL_WEBRTC_MONITOR_NMOS_URL` (:3242), `WBS_OBS_WEBSOCKET_URL` (ws://127.0.0.1:4455), `WBS_SRT_PASSPHRASE`, `WBS_OBS_PASSWORD`; settings kept in `x-encode.json` beside the Tap log (secrets included: the file is the Tap user's).

## XTM (XTM.WBSps.ca)

5. `tools/view-css-plugin.mjs`, `VIEW_CSS` (so the css loads with the bucket's code, not at launch):

   ```js
   { css: 'MXL-Video/ENCODE/web/encode.css', dir: 'MXL-Video/ENCODE/web' },
   ```

6. `tsconfig.json`: `"include": ["src", "MXL-Video/*/web"]` (as PTZ asks). Checked meanwhile with a scratch config
   extending the XTM tsconfig over `src/vite-env.d.ts` + this folder: no error.

7. `tools/gen-types.mjs` (#22): the schemas are in the Tap crate, `apps/x-encode/schema/` (x-encoder.schema.json, x-monitor-out.schema.json, x-record.schema.json (+ -post)), not in
   `<repo>/rust/schema/`. To generate `web/api.ts` instead of the hand-written one, teach SCHEMAS a path pair, e.g.
   `'MXL-Video/ENCODE': { dir: '../Ward-Beck-Audio-Tap/apps/x-encode/schema', out: 'web/api-types.ts' }`.

8. Nothing in `src/app/*`: `src/app/video-buckets.ts` already lists `{ id: 'encode', folder: 'ENCODE' }` and mounts
   `web/index.ts`.

## Not done here

- `test/module-test.json` / `TEST.md` / golden faces (tools/module-test.mjs).
- Live test against a real far end: the tests use mock HTTP / WebSocket far ends only.
