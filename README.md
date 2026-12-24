# Ward-Beck Systems XTM-4 & POD-22 — Standalone Broadcast Metering Bucket

[![CI](https://github.com/WardBeckSystems/XTM.WBSps.ca/actions/workflows/ci.yml/badge.svg)](https://github.com/WardBeckSystems/XTM.WBSps.ca/actions/workflows/ci.yml)

A standalone, broadcast-accurate implementation of the **Ward-Beck Systems XTM-4 Extended Range Test Meter** paired with the **POD-22 Stereo Loudness Meter** in a unified equipment rack.

Both units share the exact same live audio input stream captured from your computer's sound cards (inputs, line-ins, microphones, USB audio interfaces) or system audio outputs ("listen to whatever is playing").

```
=================================================================================================
 [XTM-4 Extended Range Test Meter - 2RU]
  - Dual Illuminated Moving-Coil Meters: Left & Right pairs (VU + PPM)
  - 8-Character Dot-Matrix Alphanumeric Display
  - 8-Segment Horizontal Phase Correlation Bar
  - Sub-Audible High-Pass Filter & Line Termination Switching
-------------------------------------------------------------------------------------------------
 [POD-22 Stereo Loudness Meter - 1RU]
  - Dual 41-Segment High-Resolution LED Bargraphs (Channel L and Channel R)
  - Peak-Over-Average Display (VU bar with floating PPM Peak Hold dot)
  - 7-Segment Vertical Phase Correlation Bar (-1.0 to +1.0)
  - Broadcast 0 VU Alignment Markers & Digital Tallies (LOCK, COM, 44.1K/48K/96K, ERROR)
=================================================================================================
```

---

## What makes it different

### 1. Obsessive hardware and ballistics authenticity
Most browser audio meters draw a generic needle or bargraph. Here, both the physical dial geometry and the underlying mathematical ballistics are modelled after specific broadcast standards.

- **Era-specific movements and faceplates.** Switches between distinct hardware movements: the Ward-Beck M405 (S4 vintage dial), McCurdy SA14023 (red 0–100 % modulation scale), Simpson 42V400C (Ampex teardrop) and Sifam Director 14 (AL29 tapered wand). The MXL theme wears its own panel meters in sixteen housings (round, bent, DIN and quadrant), with a PHASE (COS φ) meter and a Lissajous phase meter in the centre. Alongside them, authentic chassis finishes (vintage champagne anodized, McCurdy studio slate, ATS-100 cream enamel) and filament / halogen backlight colour temperatures.
- **True IEC and ANSI ballistics curves.** Models mechanical overshoot and asymmetric decay curves rather than simple RMS smoothing: ANSI C16.5-1942 300 ms VU with 1–1.5 % overshoot, BBC BS 4297 PPM Type II, DIN 45406 Type I, Nordic N9, and the Ward-Beck M433 / M434 scales.
- **Built-in industrial design styleguides.** Interactive vector blueprints and hardware styleguides (XTM-4, the M600 modular bucket grid, the DR fluted Bakelite vernier attenuator physics, and the faceted 6-point McCurdy cartouche) document the industrial design rules behind the instruments.

### 2. Broadcast-grade DSP and loudness telemetry in a zero-install PWA
- **Simultaneous analog and digital compliance.** An ITU-R BS.1770-4 / EBU R128 K-weighted loudness engine (Momentary, Short-Term and Integrated LUFS, LRA, and L+R / L−R phase telemetry) runs directly alongside the vintage VU / PPM needles and a POD-22 extended mastering bargraph (−100 dBFS to +22 dB).
- **Super-transient scope warping.** A configurable logarithmic time-warp axis (β = 8 up to β = 120 for ultra-high transient focus) running at up to 240 FPS, plus `.WBS` YAML profile portability and automated `.CSV` telemetry logging.
- **Crosspoint routing and OS audio bridging.** A 9 × 10 web crosspoint matrix (the WBS Web Router, with virtual test-point insertion and generators such as the POD-33 tone generator and the M452S Bit Spitter) and an OS audio bridge (the Ward-Beck Audio Tap) meter system audio cleanly, without browser tab-capture banners.

### 3. A living tribute to Toronto's broadcast engineering heritage
Rather than letting the Ward-Beck Systems and McCurdy Radio Industries legacies disappear after manufacturing ceased, the site repurposes their domain names into an open, interactive instrument and living archive, bridging Toronto's classic analog broadcast console era with modern IP / digital loudness workflows.

### 4. Shaped by the Like.audio SPOG (Single Pane of Glass)
[SPOG](https://github.com/LikeDotAudio/APK.softapp.SPOG) is Like.audio's own Single Pane of Glass: one screen from which
a whole broadcast plant is run (cameras, switcher, routing, replay, graphics, tally, lighting, intercom). It has shaped
this project more than any other single source. Its *idea* is the XTM's idea: every control a facility needs, on one
pane, in one language of keys, lamps and knobs. Its *catalogue* is the XTM's checklist for MXL VIDEO: each of the
fourteen video buckets (MXL-Video/) is one SPOG module's controls, rebuilt as Ward-Beck modules over the MXL functions:

| Bucket | From SPOG |
|---|---|
| PTZ, CCU | camera-control (joystick, lens, presets; the RCP's iris, shutter, RGB gain and black) |
| VISION MIXER | the switcher (bus rows, T-bar, keyers, DSK, AUX, macros) |
| VIDEO ROUTER | routing-core (take, salvos, destinations, schedule) |
| MULTIVIEWER, TALLY | multi-viewer and the signaling editor (layouts, UMDs, TSL) |
| REPLAY / ISO | iso-recorder (angle, speed, position, mark, to air; ISO lanes) |
| GATEWAYS | the stagebox-input, intercom and IFB editors |
| CONDITIONING | signal-conditioner |
| TEST SIGNALS | the TSG's 18 pattern names |
| GRAPHICS | graphics-engine (CG, clock, prompter) |
| ENCODE | encoder and obs-recorder |
| VIDEO MEASURE | meter-input (luma, edit tempo) |
| LIGHTING | the lighting editor (scenes, cues) and the floors of its WYSIWYG |

Before video, SPOG had already given the XTM its UP/DOWN TIMER (after SPOG's dual timer), and the Like.audio look
(three APK knobs, two buckets, the micro POD-22) is where the video buckets open first. The rule kept throughout:
**SPOG gave the elements of control, never its graphics.** Every face is drawn in the Ward-Beck module language
(docs/DESIGN.md); SPOG's pictures, layouts and artwork were not taken.

---

## The console

Under the meter bridge and the POD-22 is **The Bucket**: frames of ten 3U Ward-Beck modules, one bucket per view. The
work is done by the [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) (`localhost:8467`);
without it the buckets are drawn but nothing is lit.

The footer has 24 groups and 107 views (settings are on the cog):

```
XTM
├── ANALYZERS (6)      Loudness, Data, Scanalyzers, Nielsen, Norcy, Presence
├── CONSOLE (6)        Faders Route, EQ, Faders, CH Path, Snapshots, Preservationalists*
├── CONTROL (6)        NMOS Explorer, Stream Deck, RPC, OBS, SCTE, Remote
│   └── protocol tabs  NMOS IS-12, IS-07, BCP-008, Ember+, SNMP, SMPTE ST 2138,
│                      MIDI, OSC, AES70, MOS, MIDI 2.0
├── EFFECTS (3)        Reverb, Long Delay, CLD
├── GAMES (2)          Sports Controller, Game
├── INPUTS (3)         Browser, Routing, Receivers
├── INTERCOM (2)       Intercom, Crew
├── LOGIC (2)          Logic, Touch Panel Builder
├── MIXERS (6)         AutoFader, Radio Mixer, Pre-Mix, M460, A566, Matrix
├── MOIP (5)           Discovery, ANC, NDI, WebRTC†, Codec†
├── MONITORING (5)     Monitoring, Cinema, IFB, Loudspeakers, Crossover
├── MXL (3)            MXL Explorer, DMF, CBC
├── OUTPUTS (2)        Distribution, Transmitters
├── PANELS (0)         filled at run time
├── PLACEMENT (16)
│   ├── venues         Stage, Arena, Stadium, Studio, Gathering, Audience, Concert Hall, Open Field
│   ├── sports         Ping Pong, Hockey, Boxing, Tennis, Swimming, Bobsleigh
│   └── catalogues     Sports, Places
├── PLAYOUT (4)        Paging, Carts, Audience, Laff Box
├── PROCESSING (6)     Filters, Compressor, Echo, Level, Trim, Shuffler
├── RECORDING (3)      Sprockets, State-a-Base, Logging
├── SUMMING (3)        Summing, Summing EQ · Comp, GCA
├── TIMING (5)         LTC, Timer, Leitch Clocks, Time Frame, Timing (PTP / NTP)
├── TONES (3)          Ref Tones, Spitters, Arpeggio
├── TURRETS (1)        Speaker Timing, plus announcer turret tabs
├── VIDEO (14)         PTZ, CCU, Vision Mixer, Video Router, Multiviewer, Replay / ISO,
│                      Conditioning, Gateways, Test Signals, Graphics, Tally, Encode,
│                      Video Measure, Lighting          (MXL and Like.audio looks only)
└── DOCUMENTATION (1)  Schematic

* members only    † only when its module repository is in the build
```

Many modules have their own public repo, a submodule here. How it is built:

- [docs/DESIGN.md](docs/DESIGN.md): the design rules and why (show don't tell, if it glows it goes, buckets of ten,
  themes, N channels, be lazy).
- [docs/MODULE-CONTRACT.md](docs/MODULE-CONTRACT.md): the markup every module is made of.
- [docs/METERS.md](docs/METERS.md): how the meters are built (ballistics, faces, the sixteen MXL housings, the micro
  POD-22).
- [docs/CTRL-CLICK.md](docs/CTRL-CLICK.md): Ctrl / ⌘ + click.

Five themes, one file each in `css/themes/`: Ward-Beck.ca, Ward-Beck.com, MXL, McCurdyRadio.ca, McCurdyRadio.com.

---

## 1. Quick Start

Run the included local server launcher from the terminal:

```bash
cd XTM.WBSps.ca
./run.sh
```

Or using Python directly:

```bash
python3 server.py
```

For development, `npm run dev` (Vite); `npm run build` checks the themes, builds the WebAssembly and bundles to
`dist/`; `python3 deploy.py` bumps the version, builds, tests every module's face against its golden snapshot
(a face that differs stops the deploy; `--golden-ok "why"` passes a change made on purpose) and uploads over FTPS with the
server's certificate checked (`FTP_HOST` is the name on the certificate). It uploads only when CI (`ci.yml`) on HEAD is
green: red or not pushed stops it with the run's link, a run still going is waited for (`--ci-wait`, 30 min), and
`--ignore-ci "why"` uploads anyway with the reason in the build's commit message. Each release is also kept on
Google Drive in its own folder, `releases/<date> <time> v<version>/`, never overwritten (`--drive-only` sends `dist/` again).

The server binds to `http://localhost:8080` and opens your default web browser automatically. Running over `http://localhost` ensures full access to audio devices and system audio capture without browser permission restrictions.

---

## 2. Audio Capture & Soundcard Features

### A. Listen to Sound Card (Input / Line-In / Microphone)
- Click **`🎤 Listen to Soundcard`** in the top bar or initial prompt banner.
- The browser prompts for permission to use your sound card / audio input.
- Once granted, the **Soundcard Input** dropdown dynamically lists all available audio hardware devices on your system (e.g. built-in analog stereo line-in, USB audio interfaces, audio loopback sinks).
- Selecting any device immediately switches the active audio feed without reloading.

### B. Listen to Computer Output (System Audio / "Listen to whatever...")
- Click **`🔊 Listen to Computer Output`**.
- The browser displays the sharing dialog. Select **Entire Screen**, **Window**, or **Tab**, and ensure **"Share audio" / "System audio"** is checked.
- Whatever audio is playing on your computer (media player, DAW, YouTube, browser, etc.) is captured and metered directly by the XTM needles.

### C. Input Gain / Trim & Safe Monitoring
- **Input Gain / Trim:** $-24\text{ dB}$ to $+24\text{ dB}$ slider with fine precision calibration.
- **Listen Through (Monitor):** Allows you to hear the input signal through your headphones or monitor speakers. Muted by default to prevent acoustic feedback when a microphone is selected.
- **Signal Generator:** Built-in test generator supporting $1\text{ kHz}$ reference sine tone, $400\text{ Hz}$ sine tone, pink noise, and $20\text{ Hz}\text{–}20\text{ kHz}$ logarithmic sweep.

---

## 3. Physical Hardware Emulation & Controls

The visualizer renders the authentic CorelDRAW silkscreen artwork and PIC16F874 firmware state:

```
+-----------------------------------------------------------------------------------------------+
| [Ch A VU]   [Ch A PPM]       [Phase LEDs]        [Dot-Matrix Display]     [Ch B VU]   [Ch B PPM] |
|                              [-1 ... +1]         [   A1 +04   ]                               |
|                                                  [MODE][SRC][DN][UP]                          |
|                                                  (CHA) (CHB) (AES) (HDST)                     |
+-----------------------------------------------------------------------------------------------+
```

### Front Panel Buttons & Shortcuts
- **`MODE` (Key `M`):** Cycles input domain between **Analog (`A`)**, **Digital AES (`D`)**, and **SDI (`S`)**.
  - **Hold `MODE` for 3s (Key `H`):** Enters the **`SETUP`** menu to toggle High-Pass Filtering and Termination.
- **`SOURCE` (Key `S`):**
  - In Analog mode: toggles between Front TRS jacks (`A0`) and Rear XLR-3F inputs (`A1`).
  - In AES mode: toggles between Front AES jack (`D0`) and Rear XLR/BNC (`D1`).
  - In SDI mode: cycles embedded audio channel pairs $1\text{ through }8$.
  - In SETUP mode: toggles between `HP` and `TERM` configuration menus.
- **`DOWN` / `UP` (Keys `D` / `U`):** Steps the calibration reference level down or up in $1\text{ dB}$ increments (from $-60\text{ dBu}$ to $+30\text{ dBu}$). In SETUP mode, switches HP filter out/in or termination HZ/LZ.
- **Power (Key `P` or Space):** Switches mains power on/off. When powered off, needles fall to rest, display and lamps extinguish.
- **Flip View (Key `R`):** Flips between the Front Panel bucket view and Rear Panel connector layout (rear XLRs, BNCs, and IEC inlet).

---

## 4. DSP & Electromechanical Ballistics Specification

### 1. Moving-Coil VU Meter (ANSI C16.5 / IEC 60268-17)
Simulated via a continuous 2nd-order electromechanical mass-spring-damper differential equation transformed via bilinear transform:
$$H_{needle}(s) = \frac{\omega_0^2}{s^2 + 2\zeta \omega_0 s + \omega_0^2}$$
- **Simpson:** $f_0 = 2.16\text{ Hz}$, $\zeta = 0.815$ (about $300\text{ ms}$ to 99 %, 1–1.5 % overshoot).
- **Sifam:** $f_0 = 2.40\text{ Hz}$, $\zeta = 0.85$ (taut band, a little quicker).
- $0\text{ VU} = -18\text{ dBFS}$.

### 2. Peak Program Meter (quasi-peak)
| Standard | Attack | Release |
|---|---|---|
| DIN 45406 (Type I) | 10 ms | −20 dB in 1.5 s |
| BBC BS 4297 / IEC 60268-10 Type II, Ward-Beck M433 / M434 Scales 2 and 3 | 10 ms | −24 dB in 2.8 s |
| Nordic N9 | 5 ms | −20 dB in 2.0 s |
| Fast digital quasi-peak | 1 ms | −20 dB in 1.0 s |

### 3. Normalized Pearson Phase Correlation Engine
Calculates the real-time normalized cross-correlation between Left (Channel A) and Right (Channel B):
$$r = \frac{\sum (L \cdot R)}{\sqrt{\sum L^2 \cdot \sum R^2} + \epsilon}$$
- Integrated with a $300\text{ ms}$ exponential moving average.
- Drives the 8 discrete glowing phase LEDs from $-1.0$ (anti-phase / amber-red) to $+1.0$ (pure mono in-phase / bright green).

---

## 5. Files

Each top folder and file has one job. The rules for the code are in [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md).
The tests are in [TEST.md](TEST.md).

| Folder or file | Its job |
|---|---|
| `index.html` | The page: the meter bridge, The Bucket, the footer, the settings drawer and the GUIDES side bar. |
| `src/main.ts`, `src/app.ts` | The start-up: `main.ts` loads the page, `app.ts` makes the views and starts each feature of `src/app/`. |
| `src/app/` | The page shell: the fit of The Bucket (`rack-ratio.ts`, `rack-blanks.ts`), the view switcher (`lower-unit-switcher.ts`), the API hover (`api-hover.ts`), the input keys, the settings drawer, the telemetry and the CSV export. See the table below. |
| `src/audio/` | The Web Audio engine: ballistics, loudness, phase, inserts and sources (sound card, tab, MXL flow). |
| `src/config/` | The saved configuration: storage, consent and the `.WBS` file of the whole console. |
| `src/core/` | Small shared parts: names for form fields, the hook of calls to the local Tap, one stream for all Tap requests (`tap-flow.ts`). |
| `src/dsp/` | The loader of the WebAssembly meter DSP (`meter-dsp.wasm`). |
| `src/meters/` | Shell re-exports of the shared meters (for example the micro POD-22), so that module faces do not import a meter repository. |
| `src/models/` | The XTM-4 firmware state and its EEPROM copy. |
| `src/modules/` | The shell library of the WBS modules: the module renderer, insert buckets, deep settings, the visible-only loop. |
| `src/state/` | The shell's door to the STATEBASE client (names and selections kept in the Tap). |
| `src/styleguide/` | The control library (`controls.html`). |
| `src/time/` | The clock and NTP time. |
| `src/types/` | The global types (`globals.d.ts`) and the telemetry types of the meters (`telemetry.ts`). |
| `src/views/` | The views: POD-22, loudness scope, data eye, discovery, timing, logging, and `xtm/` (the XTM-4 faces, meters, dot-matrix screens). |
| `css/` | `components/` (parts with no theme) and `themes/` (one file for each theme). |
| `assembly/` | The AssemblyScript meter engine (WebAssembly). |
| `public/` | Static files served beside `index.html`: icons, the WebAssembly builds, guides, `testimonials.json`, `microphones.json`. |
| `docs/` | DESIGN, DOCUMENTATION, LOGIC, METERS, MODULE-CONTRACT, CTRL-CLICK, PERFORMANCE. |
| `tools/` | Checks and builds: `modular-check.mjs` (no module imports another module), `module-test.mjs` (the test of each module repository), `check-themes.mjs`, `check-looks.mjs` (each control in the same place in each look), `check-places.mjs`, `plugin-faces.mjs`, `build-mics.mjs`, `build-web-dsp.sh`, `stamp-copyright.mjs`, `bridge-audio.sh`. |
| `<Name>.WBSps.ca/`, `WebRouter/`, `Microphones.Like.audio/` | Submodules: one public repository for each module or bucket (see `.gitmodules`). |
| `server.py`, `run.sh` | The local server. |
| `deploy.py`, `deploy.sh` | Increment the version, build, test the modules' faces (golden snapshots) and upload. |
| `dist/` | The build output. |

The files of `src/app/`:

| File | Its job |
|---|---|
| `api-hover.ts` | The API hover card of each control (shell library for the module faces). |
| `app-context.ts` | The context (model, audio engine, views) that each feature file gets. |
| `audio-sync.ts`, `audio-sync-core.ts` | The sync of the MODE / SOURCE selection to the audio engine, and its routing rules. |
| `bpm-feed.ts` | The tempo feed from the Tap (`/api/bpm`). |
| `banner-place.ts` | The place of the bottom banners: above the footer, one above the other. |
| `consent-banner.ts` | The storage consent banner. |
| `csv-export.ts`, `csv-format.ts`, `download-csv.ts` | The CSV export keys, the CSV text and the browser download. |
| `device-selector.ts`, `mic-watchdog.ts` | The input-device list and its selection; the watch of a refused microphone. |
| `dom-refs.ts` | The drawer controls that more than one file uses. |
| `filter-term.ts`, `input-monitor.ts`, `vfd-metric.ts`, `pod22-options.ts` | Groups of drawer controls. |
| `frame-loop.ts` | The frame loop that draws all the meters. |
| `gesture-hints.ts` | The hints of the hidden gestures, and their keyboard keys. |
| `input-assign.ts`, `input-picker.ts` | The INPUT 1-4 assignments and their playback; the picker list. |
| `keyboard-shortcuts.ts` | The keyboard shortcuts of the meter. |
| `lamp-memory.ts`, `lamp-mode.ts` | The lamp and dial-background controls; the lamp rules of each theme. |
| `lower-unit-switcher.ts` | The view switcher of The Bucket (the footer drop-ups and tabs). |
| `meters-preview.ts` | The live preview in the "Display for Meters" card. |
| `model-bindings.ts` | The connections of the model to the engine, the drawer and the front-panel keys. |
| `monitor-seam.ts` | The edges between monitors in a window on more than one monitor. |
| `no-sound.ts` | The NO SOUND prompt (`/api/sound`). |
| `params.ts`, `params-api-card.ts` | The client of the Tap's parameter registry (`/api/params`), and the API card from it. |
| `pwa-install.ts`, `service-worker.ts`, `update-check.ts` | The install banner, the service worker and the update notice. |
| `rack-pan.ts` | The grab and pan of a bucket that is larger than the screen. |
| `rack-ratio.ts`, `rack-blanks.ts` | The fit of The Bucket; its blank panels. |
| `settings-drawer.ts` | The start-up hook of the settings drawer (empty). |
| `telemetry-log.ts`, `telemetry-entry.ts` | The telemetry and transient logs; their records. |
| `testimonials.ts` | The testimonials card of the GUIDES side bar. |
| `ui-scale.ts` | The scale of the page chrome (`--ui-z`). |
| `watermark-feed.ts` | The Nielsen watermark feed from the Tap (`/api/watermark`). |
| `wbs-profile.ts` | The saved configuration and the `.WBS` file. |
| `xtm-face-api.ts` | The API cards of the XTM-4 style logo and the McCurdy range switch. |

The folders of `src/views/xtm/` (the XTM-4 panel). Each file starts with a comment that gives its job and its users.

| Folder | Its job |
|---|---|
| `lib/` | The shell library for the module faces: the dot-matrix screens (`dot-matrix.ts`, `font-5x7.ts`, `dot-name.ts`, `dot-select.ts`, `stream-manager.ts`, `lazy-options.ts`, `dot-keyboard.ts`, `dot-step.ts`), the dial helpers (`svg.ts`, `needle.ts`, `scale-math.ts`), `seven-seg.ts` and `wbs-logo.ts`. |
| `layout/` | The positions of the panel: `wbs-layout.ts` (all skins) and `mccurdy-layout.ts`. |
| `shell/` | The SVG of the panel: `build-shell.ts` (the order of the parts), `defs.ts` (the shared `<defs>`), `center-console.ts` (the centre console) and `console-api.ts` (the API card of its keys). |
| `meter/` | One meter movement: `meter-shell.ts`, `chamber.ts` (recess and bezel), `shatter.ts` (broken glass), `meter-chin.ts` (masking tape), and the MXL panel meter (`mxl-square.ts`, `mxl-variants.ts`). |
| `faces/` | `face-types.ts`: the types of the VU and PPM faces in their repositories. |
| `runtime/` | The work at each frame: `needles.ts`, `vfd.ts`, `buttons.ts`, `signal.ts`, and the pointer input (`pointer.ts`). |
| `skins/` | The look of each theme: `lamps/` (the dial lamps), `dial-palette.ts`, `wbs/` (Ward-Beck.com and .ca) and `mccurdy/` (McCurdyRadio.com and .ca). |
| `controls/` | The knobs, switches and jacks of the panels, and the MONITOR / HP knob (`monitor-knob.ts`). |

---

## No connection or affiliation

This is an independent project. It has **no connection to, affiliation with, sponsorship by or endorsement from** any
company, broadcaster, standards body or project named in it, including CBC/Radio-Canada, Nielsen, the Linux Foundation and the EBU (MXL), AMWA (NMOS), SMPTE, the AES (AES67), Google (Chrome, Blockly), Apple, Microsoft and GitHub.

Those names, and any trademarks they carry, belong to their owners. They are used here only to say what this software
works with, reads or follows (a format, a protocol, a standard, a test set), which is a description, not a claim of any
relationship. Nothing here is a product of those organisations, and they do not support it: questions go to this
repository's issues, never to them.

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
