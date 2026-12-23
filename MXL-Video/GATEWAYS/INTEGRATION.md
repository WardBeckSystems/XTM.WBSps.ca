<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# GATEWAYS: integration

These are the exact lines for files that other buckets share. They were not edited here (XTM #185, #199).

## Ward-Beck Audio Tap

`Cargo.toml` (workspace root), in `[workspace.dependencies]`:

```toml
wbs-x-gateways = { path = "apps/x-gateways" }
```

`host/Cargo.toml`, in `[dependencies]`:

```toml
# MXL VIDEO ▸ GATEWAYS (XTM #199): ST 2110 / SRT / SDI / intercom bridge, each MXL function in its own container
wbs-x-gateways.workspace = true
```

`host/racks.toml`: add this line at the end, so the PID slots of the processes above it keep their numbers. It gives the bucket one process, which an install can leave out.

```toml
# MXL VIDEO ▸ GATEWAYS (XTM #199): drives mxl-st2110-gateway, mxl-srt-gateway, mxl-decklink, mxl-talktome-bridge over
# HTTP + NMOS IS-05 (apps/x-gateways). Appended, so that the PID slots of the processes above stay as they were.
gateways = ["wbs-x-gateways"]
```

`Cargo.lock` changes the first time the workspace builds with `apps/x-gateways`. The crate's dependencies are already in the workspace: `serde`, `serde_json`, `ureq`, `wbs-log`, `wbs-plugin`, and `tiny_http` for tests only.

## XTM

- `src/app/video-buckets.ts` already lists `{ id: 'gateways', folder: 'GATEWAYS', … }`. Its glob loads `MXL-Video/GATEWAYS/web/index.ts`, which exports `bucket = { id: 'gateways', title: 'GATEWAYS', order: 80 }` and `mount(stage)`. No change is needed.
- `tsconfig.json`: its `include` is `["src"]`, so `MXL-Video/` is only checked through the glob import. To check it directly:

  ```json
  "include": ["src", "MXL-Video/*/web"]
  ```

- `css/themes/*` needs no change. The face uses only the theme tokens, `.wr-ams-btn` (web-router.css) and its own `gateways.css`, which `index.ts` imports.

## Install choices (Ward-Beck-Audio-Tap #84)

Each function is one install choice. The installer writes a Compose service only for the functions whose module was picked. They all share the existing `/Volumes/mxl` tmpfs and the TAI clock. The Tap's `gateways.json`, beside the Tap log, holds the URLs below. You can also change them with `POST /api/gateways {"urls": {…}}`.

| Module | Image (pinned) | Ports the Tap expects | Needs |
|---|---|---|---|
| X760 ST 2110 IN/OUT | `ghcr.io/leeo86/mxl-st2110-gateway:1.1.4` | `NMOS_PORT=8220`: web, REST and the MXL NMOS node. 8221: the ST 2110 node, where SDPs are staged | Lab profile only: Intel E810/E830 NIC with DPDK (`vfio-pci`), `intel_iommu=on iommu=pt`, hugepages, `/dev/vfio`, `/dev/hugepages`, `network_mode: host`, `cap_add [IPC_LOCK, SYS_NICE]`, memlock unlimited, PTP-disciplined CLOCK_TAI, config at `/config/gateway.json` |
| X761 SRT IN/OUT | `ghcr.io/leeo86/mxl-srt-gateway:1.5.6` | `WEB_PORT=8120`, SRT 9000-9099 (`SRT_PORT_RANGE`) | `network_mode: host`, `/etc/mxl-srt-gateway:/config`. The image is GPL-2.0+ because it bundles x264/x265: ship it as published. NVIDIA GPU is optional (`DECODER`/`ENCODER`) |
| X762 SDI IN/OUT | `ghcr.io/leeo86/mxl-decklink:1.0.8` | `WEB_PORT=8230`, `NMOS_PORT=3212` | A Blackmagic DeckLink card with Desktop Video installed on the host, `/dev/blackmagic`, `libDeckLinkAPI.so` mounted read-only (`DECKLINK_LIB_MODE=hostmount`), `MXL_DECKLINK_CARD_INDEX`, `MXL_DOMAIN_PATH` |
| X763 INTERCOM BRIDGE | `ghcr.io/leeo86/mxl-talktome-bridge:1.1.0` | `WEB_PORT=8210`, TSL 8930/udp and 8931/tcp | A TalkToMe server (`TALKTOME_URL`), its companion API key in `/run/secrets/talktome-api-key`, `TSL_ENABLE=true` for TALLY OUT, `network_mode: host` |

The Tap's default ports for X760 (8220, 8221) and X762 (8230) are its own, so that one host can also run the colour corrector (8140) and the replay server (8150).

Compose sketch: the installer fills in the values; this sketch was not run here.

```yaml
services:
  mxl-st2110-gateway:   # lab profile only
    image: ghcr.io/leeo86/mxl-st2110-gateway:1.1.4
    network_mode: host
    user: "0:1000"
    cap_add: [IPC_LOCK, SYS_NICE]
    ulimits: { memlock: -1 }
    devices: [/dev/vfio]
    volumes: [/dev/hugepages:/dev/hugepages, /Volumes/mxl:/Volumes/mxl, ./st2110:/config]
    environment: { NMOS_PORT: "8220", NMOS_SEED: wbs-st2110, MXL_DOMAIN_SCAN_PATH: /Volumes/mxl, MXL_OUTPUT_DOMAIN_DIR: /Volumes/mxl/st2110gw }
  mxl-srt-gateway:
    image: ghcr.io/leeo86/mxl-srt-gateway:1.5.6
    network_mode: host
    volumes: [/Volumes/mxl:/Volumes/mxl, /etc/mxl-srt-gateway:/config]
    environment: { WEB_PORT: "8120", NMOS_SEED: wbs-srt, MXL_DOMAIN_SCAN_PATH: /Volumes/mxl, MXL_OUTPUT_DOMAIN_DIR: /Volumes/mxl/srtgw, SRTGW_CONFIG_FILE: /config/gateway.json }
  mxl-decklink:
    image: ghcr.io/leeo86/mxl-decklink:1.0.8
    network_mode: host
    user: "1000:1000"
    group_add: [video]
    devices: [/dev/blackmagic:/dev/blackmagic]
    volumes: [/Volumes/mxl:/Volumes/mxl, /usr/lib/x86_64-linux-gnu/libDeckLinkAPI.so:/usr/lib/libDeckLinkAPI.so:ro, ./decklink:/config]
    environment: { WEB_PORT: "8230", NMOS_PORT: "3212", DECKLINK_LIB_MODE: hostmount, MXL_DECKLINK_CARD_INDEX: "0", MXL_DOMAIN_PATH: /Volumes/mxl/decklink, MXL_CONFIG_FILE: /config/mxl-decklink.json }
  mxl-talktome-bridge:
    image: ghcr.io/leeo86/mxl-talktome-bridge:1.1.0
    network_mode: host
    user: "1000:1000"
    volumes: [/Volumes/mxl:/Volumes/mxl, ./talktome:/config, ./talktome-api-key:/run/secrets/talktome-api-key:ro]
    environment: { WEB_PORT: "8210", TALKTOME_URL: "https://<talktome host>", TALKTOME_API_KEY_FILE: /run/secrets/talktome-api-key, TSL_ENABLE: "true", NMOS_SEED: wbs-talktome, MXL_DOMAIN_SCAN_PATH: /Volumes/mxl }
```
