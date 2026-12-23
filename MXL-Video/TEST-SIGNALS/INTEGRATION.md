<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# TEST SIGNALS: integration

These are the exact lines for files that other buckets share. They were not edited here (XTM #185, #201).

## Ward-Beck Audio Tap

`Cargo.toml` (workspace root), in `[workspace.dependencies]`:

```toml
wbs-x-tsig = { path = "apps/x-tsig" }
```

`host/Cargo.toml`, in `[dependencies]`:

```toml
# MXL VIDEO ▸ TEST SIGNALS (XTM #201): TSG, test player, AV sync; mxl-test-player and mxl-avsync in their own containers
wbs-x-tsig.workspace = true
```

`host/racks.toml`: add this line at the end, so the PID slots of the processes above it keep their numbers. It gives the bucket one process, which an install can leave out.

```toml
# MXL VIDEO ▸ TEST SIGNALS (XTM #201): drives mxl-test-player and mxl-avsync over HTTP + NMOS IS-05 (apps/x-tsig).
# Appended, so that the PID slots of the processes above stay as they were.
tsig = ["wbs-x-tsig"]
```

`Cargo.lock` changes the first time the workspace builds with `apps/x-tsig`. Every dependency is already in the workspace.

The Tap's audio test signals stay as they are and are not duplicated. These are the Ward-Beck Test Signals domain (`apps/mxl/src/testsignals.rs`) and `Generators/`. `apps/x-tsig` makes no signal of its own: it only drives the two video functions.

## XTM

- `src/app/video-buckets.ts` already lists `{ id: 'tsig', folder: 'TEST-SIGNALS', … }`. Its glob loads `MXL-Video/TEST-SIGNALS/web/index.ts`, which exports `bucket = { id: 'tsig', title: 'TEST SIGNALS', order: 90 }` and `mount(stage)`. No change is needed.
- `tsconfig.json`: to type-check the bucket directly, add `"MXL-Video/*/web"` to `include`. GATEWAYS needs the same line.
- `css/themes/*` needs no change.

## Install choices (Ward-Beck-Audio-Tap #84)

The Tap's `tsig.json`, beside the Tap log, holds the URLs below. You can also change them with `POST /api/tsig {"urls": {…}}`.

| Module | Image (pinned) | Ports the Tap expects | Needs |
|---|---|---|---|
| X765 TSG + X766 TEST PLAYER (one container) | `ghcr.io/leeo86/mxl-test-player:1.3.4` | `WEB_PORT=8130`, `NMOS_PORT=3282` | `/Volumes/mxl` tmpfs, `/data/library` (the clips), `/config`, `PLAYER_OUTPUTS=2`, a fixed `NMOS_SEED` (stable flow ids), `NMOS_DNS_SD=false`. No devices |
| X767 AV SYNC GENERATOR | `ghcr.io/leeo86/mxl-avsync:2.2.1` (`AVSYNC_ROLE=generator`) | `WEB_PORT=8180` | `/Volumes/mxl`, `/config`, `MXL_OUTPUT_DOMAIN_DIR=/Volumes/mxl/avsync-gen`. No devices |
| X768 AV SYNC ANALYZER | `ghcr.io/leeo86/mxl-avsync:2.2.1` (`AVSYNC_ROLE=analyzer`) | `WEB_PORT=8181`, `NMOS_PORT=3333` | `NMOS_ENABLE=true`, because ANALYZE routes its receivers by IS-05. `/Volumes/mxl`, `/config`. LATENCY also needs a locked clock: `AVSYNC_PTP_SOCKET=/var/run/ptp4l` with host networking, or the kernel clock |

Compose sketch: the installer fills in the values; this sketch was not run here.

```yaml
services:
  mxl-test-player:
    image: ghcr.io/leeo86/mxl-test-player:1.3.4
    network_mode: host
    user: "1000:1000"
    volumes: [/Volumes/mxl:/Volumes/mxl, ./player-library:/data/library, ./player:/config]
    environment: { WEB_PORT: "8130", NMOS_PORT: "3282", PLAYER_OUTPUTS: "2", PLAYER_FORMAT: 1080p50, NMOS_SEED: wbs-test-player, NMOS_DNS_SD: "false", MXL_DOMAIN_SCAN_PATH: /Volumes/mxl }
  mxl-avsync-generator:
    image: ghcr.io/leeo86/mxl-avsync:2.2.1
    network_mode: host
    user: "1000:1000"
    volumes: [/Volumes/mxl:/Volumes/mxl, ./avsync-gen:/config]
    environment: { AVSYNC_ROLE: generator, AVSYNC_VIDEO_FORMAT: 1080p50, WEB_PORT: "8180", NMOS_PORT: "3332", NMOS_ENABLE: "false", NMOS_DNS_SD: "false", NMOS_SEED: wbs-avsync-gen, MXL_DOMAIN_SCAN_PATH: /Volumes/mxl, MXL_OUTPUT_DOMAIN_DIR: /Volumes/mxl/avsync-gen }
  mxl-avsync-analyzer:
    image: ghcr.io/leeo86/mxl-avsync:2.2.1
    network_mode: host
    user: "1000:1000"
    volumes: [/Volumes/mxl:/Volumes/mxl, ./avsync-ana:/config]
    environment: { AVSYNC_ROLE: analyzer, WEB_PORT: "8181", NMOS_PORT: "3333", NMOS_ENABLE: "true", NMOS_DNS_SD: "false", NMOS_SEED: wbs-avsync-ana, MXL_DOMAIN_SCAN_PATH: /Volumes/mxl, MXL_OUTPUT_DOMAIN_DIR: /Volumes/mxl/avsync-ana }
```
