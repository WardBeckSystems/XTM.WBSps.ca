<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# REPLAY — lines needed in shared files

Built without touching shared files (XTM #198). Exact lines, and where they go.

## Audio Tap (Ward-Beck-Audio-Tap)

1. `Cargo.toml`, `[workspace.dependencies]`, beside the other applications:

   ```toml
   # MXL VIDEO ▸ REPLAY (XTM#198): mxl-replay (LeeO86, GPL-3.0, HTTP only)
   wbs-x-replay = { path = "apps/x-replay" }
   ```

2. `host/Cargo.toml`, `[dependencies]`, in the plugin list (build.rs finds `pub fn plug()` in its lib.rs):

   ```toml
   wbs-x-replay.workspace = true
   ```

3. `host/racks.toml`, its own process line after the other control lines (not in `stop_first`: it holds no
   port or device):

   ```toml
   # MXL VIDEO ▸ REPLAY (apps/x-replay, XTM#198)
   x-replay = ["wbs-x-replay"]
   ```

4. `Cargo.lock` gains the crate (its dependencies are all in the lock already) on the first build in the Tap.
   Environment: `WBS_MXL_REPLAY_URL` (default `http://127.0.0.1:8150`); settings kept in `x-replay.json` beside the Tap log.

## XTM (XTM.WBSps.ca)

5. `tools/view-css-plugin.mjs`, `VIEW_CSS` (so the css loads with the bucket's code, not at launch):

   ```js
   { css: 'MXL-Video/REPLAY/web/replay.css', dir: 'MXL-Video/REPLAY/web' },
   ```

6. `tsconfig.json`: `"include": ["src", "MXL-Video/*/web"]` (as PTZ asks). Checked meanwhile with a scratch config
   extending the XTM tsconfig over `src/vite-env.d.ts` + this folder: no error.

7. `tools/gen-types.mjs` (#22): the schemas are in the Tap crate, `apps/x-replay/schema/` (x-replay.schema.json, x-iso.schema.json, x-clips.schema.json (+ -post)), not in
   `<repo>/rust/schema/`. To generate `web/api.ts` instead of the hand-written one, teach SCHEMAS a path pair, e.g.
   `'MXL-Video/REPLAY': { dir: '../Ward-Beck-Audio-Tap/apps/x-replay/schema', out: 'web/api-types.ts' }`.

8. Nothing in `src/app/*`: `src/app/video-buckets.ts` already lists `{ id: 'replay', folder: 'REPLAY' }` and mounts
   `web/index.ts`.

## Not done here

- `test/module-test.json` / `TEST.md` / golden faces (tools/module-test.mjs).
- Live test against a real far end: the tests use mock HTTP / WebSocket far ends only.
