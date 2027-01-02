# Ward-Beck Systems XTM-4 & POD-22 — Standalone Broadcast Metering Bucket

[![CI](https://github.com/WardBeckSystems/XTM.WBSps.ca/actions/workflows/ci.yml/badge.svg)](https://github.com/WardBeckSystems/XTM.WBSps.ca/actions/workflows/ci.yml)

This is the XTM console: the **Ward-Beck Systems XTM-4 Extended Range Test Meter** and the **POD-22 Stereo Loudness
Meter** in one equipment rack, with The Bucket (3U modules) below them. The page runs in your browser.

The two meters read the same audio input. The input can be a sound card, a microphone, a browser tab, a generator or a
flow from the Audio Tap.

| Read this | For |
|---|---|
| [docs/DEPLOY.md](docs/DEPLOY.md) | How to install, build, release and deploy. |
| [docs/SDK.md](docs/SDK.md) | The SDK (software development kit): how to use the application from your own program. |
| [docs/REFERENCE.md](docs/REFERENCE.md) | Every bucket, module, control, address and storage key. |
| [docs/MANUAL.md](docs/MANUAL.md) | The manual of the modules that the XTM draws itself. Each module repository has its manual at the top of its README. In the console: `?` on a module. |
| [TEST.md](TEST.md) | How to test. |
| [SBOM.md](SBOM.md) | The SBOM (software bill of materials). |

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

### 1. Hardware and ballistics that agree with the originals
Each dial shape and each ballistic curve follows a specified broadcast instrument or standard.

- **Movements and faceplates of each period.** You can select the Ward-Beck M405 (S4 vintage dial), McCurdy SA14023
  (red 0–100 % modulation scale), Simpson 42V400C (Ampex teardrop) and Sifam Director 14 (AL29 tapered wand). The MXL
  (Media eXchange Layer) look has its own panel meters in sixteen housings, with a PHASE (COS φ) meter and a Lissajous
  phase meter in the centre. Chassis finishes and lamp colours also change.
- **IEC (International Electrotechnical Commission) and ANSI (American National Standards Institute) ballistics.** The
  meters model overshoot and unequal attack and release: ANSI C16.5-1942 VU (Volume Unit), BBC BS 4297 PPM (Peak
  Programme Meter) Type II, DIN 45406 Type I, Nordic N9, and the Ward-Beck M433 / M434 scales.
- **Design style guides.** Vector drawings give the industrial design rules of the instruments.

### 2. Broadcast loudness measurement in the browser
- **Analog and digital measurement together.** A K-weighted loudness engine (ITU-R BS.1770-4 / EBU R128) shows
  momentary, short-term and integrated LUFS (Loudness Units relative to Full Scale), LRA (loudness range) and phase.
- **Scope and logs.** The loudness scope has an adjustable logarithmic time axis. You can save a `.WBS` profile and
  export telemetry to a CSV (Comma-Separated Values) file.
- **Routing.** The WBS Web Router is a crosspoint matrix with test generators (POD-33, M452S Bit Spitter). The
  Ward-Beck Audio Tap brings the computer audio to the meters with no tab-share banner.

### 3. A tribute to the broadcast engineering history of Toronto
The project keeps the Ward-Beck Systems and McCurdy Radio Industries designs alive as an open instrument and archive.

### 4. Shaped by the Like.audio SPOG (Single Pane of Glass)
[SPOG](https://github.com/LikeDotAudio/APK.softapp.SPOG) is Like.audio's own Single Pane of Glass: one screen from which
a whole broadcast plant is run (cameras, switcher, routing, replay, graphics, tally, lighting, intercom). It has shaped
this project more than any other single source. Its *idea* is the XTM's idea: every control a facility needs, on one
pane, in one language of keys, lamps and knobs. Its *catalogue* is the XTM's checklist for MXL VIDEO: each of the
fourteen video buckets in the table (SUB MODULE - MXL-Video.WBSps.ca/) has the controls of SPOG modules, rebuilt as Ward-Beck modules over the MXL functions:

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
(three knobs, two buckets, the micro POD-22) is where the video buckets open first. The rule kept throughout:
**SPOG gave the elements of control, never its graphics.** Every face is drawn in the Ward-Beck module language
(docs/DESIGN.md); SPOG's pictures, layouts and artwork were not taken.

---

## The console

Below the meters is **The Bucket**: a rack of 3U Ward-Beck modules, ten units wide. The
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) does the audio work and answers on
`http://localhost:8467`. Without the Tap, a module that needs it shows `NO TAP`.

The footer lists the groups in alphabetical order, with `DOCUMENTATION` last. Settings are on the gear.

| Group | Contents |
|---|---|
| ANALYZERS | Loudness, data, scanalyzers, Nielsen, Norcy, time code readers, presence |
| CAPTIONING | ANC (ancillary data), SCTE (Society of Cable Telecommunications Engineers) cues |
| CLOCKS | Leitch clocks |
| CONSOLE | Fader route, EQ (equalizer), faders, channel path, snapshots, preservationalists (members only) |
| EFFECTS | Reverb, long delay, CLD |
| SHOWS | Sports controller, game |
| INPUTS | Browser, routing, receivers |
| INTERCOM | Intercom, crew |
| KEY PANELS | Line panel tabs |
| LAB TEST BENCH | Bench instruments and the lab manager (APK.audio look only) |
| LOGIC | Logic, Touch Panel Builder, remote, Stream Deck |
| MIXERS | AutoFader, radio mixer, pre-mix, A566, matrix |
| MOIP (media over IP) | NDI, WebRTC, codec |
| MONITORING | Monitoring, cinema, IFB (interruptible foldback), loudspeakers, crossover |
| MXL | MXL explorer, DMF, CBC |
| NMOS (Networked Media Open Specifications) | Discovery: discovery and RAV2SAP, IS-04, NMOS explorer. Standards: IS-05, IS-07, IS-12, BCP-008. Control: Ember+, SNMP (Simple Network Management Protocol), SMPTE ST 2138, AES70, OSC (Open Sound Control), MOS (Media Object Server), MIDI (Musical Instrument Digital Interface), RPC (remote procedure call). Software: VLC remote, companions |
| OUTPUTS | Distribution, transmitters |
| PERFORMERS | Import, editor and performer groups (APK.audio look only) |
| PLACEMENT | Venues, sports, places |
| PLAYOUT | Carousel, paging, carts, audience, laugh box |
| FILTERS | Filters (equalisers, noise reduction), echo and feedback cancellers, shuffler |
| DYNAMICS | Compressor (limiter, de-esser, gate), level (limiters, levelers, expanders), trim |
| RECORDING | Sprockets, State-a-Base, logging |
| SUMMING | Summing, summing EQ and compressor, GCA |
| SYNCH | LTC (linear time code), Time Frame, timing (PTP, Precision Time Protocol; NTP, Network Time Protocol) |
| TIMERS | Timer, up/down timers, ganged delay |
| TONES | Reference tones, spitters, arpeggio |
| TURRETS | Speaker timing, announcers |
| VIDEO | OBS (Open Broadcaster Software) and the MXL video buckets |
| DOCUMENTATION | Reference, schematic |

The looks are `wbs-ca`, `wbs-dark`, `mxl`, `apk`, `wbs-uk`, `leitch`, `wireframe`, `autocad`,
`mccurdy-dark` and `mccurdy-light`. Each look has one file in `css/themes/`.

Many modules have their own repository, which is a submodule here. For the design rules, read:

- [docs/DESIGN.md](docs/DESIGN.md): the design rules and their reasons.
- [docs/MODULE-CONTRACT.md](docs/MODULE-CONTRACT.md): the markup of each module.
- [docs/METERS.md](docs/METERS.md): the meters.
- [docs/CTRL-CLICK.md](docs/CTRL-CLICK.md): Ctrl / ⌘ + click.
- [docs/MASTER-GUIDE.md](docs/MASTER-GUIDE.md): states, colour before pulse before blink, lists and data entry.
- [docs/LIGHTING-AS-RECEIVERS.md](docs/LIGHTING-AS-RECEIVERS.md): design: venues, universes and lights as receivers.

---

## MIDI 2.0

- The **MIDI 2.0** bucket of the M5202 module ([MIDI.WBSps.ca/README.md](MIDI.WBSps.ca/README.md)) is not available yet:
  no Audio Tap serves `/api/midi2`. The page has no MIDI 2.0 tab, and FIND says that it is not available yet.
- A module repository keeps its MIDI 2.0 profile in `midi/profile.json` and `midi/README.md`
  (example: [Trim](Trim.WBSps.ca/midi/README.md)).
- The profiles are **drafts**. They use the development manufacturer identifier `7D`. Nothing is registered with the
  MIDI Association.
- `midi2_profiles.py` of [WBSps.ca-Site-building-tools](https://github.com/WardBeckSystems/WBSps.ca-Site-building-tools) writes these files. Do not edit them by hand.
- Two submodules have no profile: `Carousel-Player.WBSps.ca` and `Rosetta.WBSps.ca`.

---

## 1. Quick Start

**Use it with no installation:** open <https://xtm.wbsps.ca>.

**Install the Audio Tap and the XTM on your computer:** follow [docs/DEPLOY.md](docs/DEPLOY.md).

**Run the last deployed build from a clone**, with no Node.js:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Then open <http://localhost:8080>.

Or run `./run.sh` (it starts `server.py`): it serves the same `dist/` folder to this computer only, and opens your
browser.

**Develop** (Node.js 24, and a clone with `--recurse-submodules`):

```sh
npm ci
npm run dev       # development server (Vite)
npm run build     # theme and language checks, WebAssembly, bundle into dist/
```

**Deploy** (maintainers only): the procedure is in [docs/DEPLOY.md](docs/DEPLOY.md). `deploy.py` runs the checks on
this computer and stops the upload when one fails. It also stops when the GitHub CI (continuous integration) run of the
commit is red. When the checks do not all run here, that run must be a success. `--ignore-ci "reason"` uploads anyway.

---

## 2. Audio inputs

- The meters have four **INPUT** keys. Press the small arrow on a key (or hold the key, or right-click it) to select its input.
- The list has sound cards, the buses of the Audio Tap, MXL flows, NMOS nodes, a browser tab, the generators (POD-33,
  Bit Buddy) and a network receiver.
- Before the browser asks for a microphone or a shared tab, the page tells you why.
- To measure the computer audio, use the Audio Tap. A shared browser tab or screen also works.
- **Settings** (the gear) has the audio input device, the system audio mode, the high-pass filter, the termination
  load and the monitor overload protection.

---

## 3. Front panel and keyboard

| Panel key | Keyboard | Function |
|---|---|---|
| `MODE` | `M` | Shows the next bucket below the meters. With Ctrl or ⌘, the previous bucket. |
| Hold `MODE` | `H` | Enters or leaves `SETUP` (high-pass filter, termination). On the screen: hold the middle of the large knob. |
| `SOURCE` | `S` | Selects the next INPUT. |
| `UP` / `DOWN` | `U` / `D`, arrow keys | Changes the sensitivity (reference level) in 1 dB steps. In `SETUP`, sets the filter or the termination. |
| Power | `P` | Sets the meter power on or off. |
|  | `T` | Opens the clock. |
| `DARK` (footer) |  | Shows the console in the wireframe look: thin lines on black. Push it again for the look before. |
| Hold `DARK` | `B` | Makes the screen black; the audio and the control go on. The held key and `Shift` + `B` act on all windows of the console, `B` on this one. Any touch or key lights the screen again, and presses nothing. |
| `MANUAL` (footer) | `?` | Opens the manual of the module under the pointer; elsewhere, a `?` on each module to pick one. |

Every key and hidden gesture is listed in the product too: type `keys` in FIND (KEYS AND GESTURES).

---

## 4. Meter ballistics

### 1. Moving-coil VU meter (ANSI C16.5 / IEC 60268-17)
The needle is a second-order mass, spring and damper system:
$$H_{needle}(s) = \frac{\omega_0^2}{s^2 + 2\zeta \omega_0 s + \omega_0^2}$$
- **Simpson:** $f_0 = 2.16\text{ Hz}$, $\zeta = 0.815$ (approximately $300\text{ ms}$ to 99 %, 1–1.5 % overshoot).
- **Sifam:** $f_0 = 2.40\text{ Hz}$, $\zeta = 0.85$ (taut band, a little quicker).
- The default reference is $0\text{ VU} = -18\text{ dBFS}$.

### 2. Peak Program Meter (quasi-peak)
| Standard | Attack | Release |
|---|---|---|
| DIN 45406 (Type I) | 10 ms | −20 dB in 1.5 s |
| BBC BS 4297 / IEC 60268-10 Type II, Ward-Beck M433 / M434 Scales 2 and 3 | 10 ms | −24 dB in 2.8 s |
| Nordic N9 | 5 ms | −20 dB in 2.0 s |
| Fast digital quasi-peak | 1 ms | −20 dB in 1.0 s |

### 3. Normalized Pearson Phase Correlation Engine
The meter calculates the normalized correlation of the left (A) and right (B) channels:
$$r = \frac{\sum (L \cdot R)}{\sqrt{\sum L^2 \cdot \sum R^2} + \epsilon}$$
- A $300\text{ ms}$ exponential average smooths the value.
- Eight LEDs show the value from $-1.0$ (opposite phase, amber-red) to $+1.0$ (mono, green).

---

## 5. Files

Each top folder and file has one job. The rules for the code are in [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md).
The tests are in [TEST.md](TEST.md).

| Folder or file | Its job |
|---|---|
| `index.html` | The page: the meter bridge, The Bucket, the footer, the settings drawer and the GUIDES side bar. |
| `src/main.ts`, `src/app.ts` | The start-up: `main.ts` loads the page, `app.ts` makes the buckets and starts each feature of `src/app/`. |
| `src/app/` | The page shell: the fit of The Bucket (`rack-ratio.ts`, `rack-blanks.ts`), the bucket switcher (`lower-unit-switcher.ts`), the API hover (`api-hover.ts`), the input keys, the settings drawer, the telemetry and the CSV export. See the table below. |
| `src/audio/` | The Web Audio engine: ballistics, loudness, phase, inserts and sources (sound card, tab, MXL flow). |
| `src/config/` | The saved configuration: storage, consent and the `.WBS` file of the whole console. `browser-stores.ts` lists what the browser keeps, and what cannot be made again. |
| `src/core/` | Small shared parts: names for form fields, the hook of calls to the local Tap, one stream for all Tap requests (`tap-flow.ts`). |
| `src/dsp/` | The loader of the WebAssembly meter DSP (`meter-dsp.wasm`). |
| `src/meters/` | Shell re-exports of the shared meters (for example the micro POD-22), so that module faces do not import a meter repository. |
| `src/models/` | The XTM-4 firmware state and its EEPROM copy. |
| `src/modules/` | The shell library of the WBS modules: the module renderer, insert buckets, deep settings, the visible-only loop. |
| `src/state/` | The shell's door to the STATEBASE client (names and selections kept in the Tap). |
| `src/styleguide/` | The control library (`controls.html`). |
| `src/tap/` | The page that the Audio Tap serves at `/tap`. |
| `src/time/` | The clock and NTP time. |
| `src/types/` | The global types (`globals.d.ts`) and the telemetry types of the meters (`telemetry.ts`). |
| `src/views/` | The buckets: POD-22, loudness scope, data eye, discovery, timing, logging, and `xtm/` (the XTM-4 faces, meters, dot-matrix screens). |
| `css/` | `components/` (parts with no theme) and `themes/` (one file for each theme). |
| `assembly/` | The AssemblyScript meter engine (WebAssembly). |
| `public/` | Static files served beside `index.html`: icons, the WebAssembly builds, guides, `testimonials.json`, `microphones.json`. |
| `docs/` | DEPLOY, SDK, REFERENCE, DESIGN, DOCUMENTATION, LOGIC, METERS, MODULE-CONTRACT, MODULE-PCB, CTRL-CLICK, PERFORMANCE, SPORTS-PLAN and `companions/`. |
| `deploylib/` | The parts of `deploy.py`: version, module revisions, gates, parallel checks, changed views, Google Drive, FTPS (FTP over TLS) upload. |
| `SUB MODULE - Lab-Bench.WBSps.ca/`, `SUB MODULE - Performers.WBSps.ca/`, `SUB MODULE - Meter-sACN.WBSps.ca/`, `SUB MODULE - Norcy-Analyzer.WBSps.ca/`, `SUB MODULE - MXL-Video.WBSps.ca/` | Submodules also: faces with no Ward-Beck module card, or with more than one module. Each has its own README. |
| `microphones/` | The microphone catalogue and drawings of the M470R, and their renderer ([README](microphones/README.md)). |
| `tools/` | Checks and builds: `modular-check.mjs` (no module imports another module), `module-test.mjs` (the test of each module repository), `check-themes.mjs`, `check-looks.mjs` (each control in the same place in each look), `check-places.mjs`, `plugin-faces.mjs`, `build-mics.mjs`, `build-web-dsp.sh`, `stamp-copyright.mjs`, `bridge-audio.sh`. |
| `<Name>.WBSps.ca/`, `WebRouter/` | Submodules: one public repository for each module or bucket (see `.gitmodules`). |
| `server.py`, `run.sh` | A local server for `dist/`, for this computer only (see Quick Start). |
| `deploy.py`, `deploy.sh` | Increment the version, build, run the checks and upload. |
| `dist/` | The build output. |

The files of `src/app/`:

| File | Its job |
|---|---|
| `api-hover.ts` | The API hover card of each control (shell library for the module faces). |
| `app-context.ts` | The context (model, audio engine, buckets) that each feature file gets. |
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
| `lower-unit-switcher.ts` | The switcher of The Bucket (the footer menus and tabs). |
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
| `after-paint.ts` | Runs a task after the browser paints the next frame. |
| `browser-stores-face.ts` | ONLY HERE on the MEMORY module: what is kept only in this browser, with its size. |
| `announce.ts` | The spoken messages for a screen reader. |
| `audio-notice.ts` | The notice before the browser asks for audio capture. |
| `bench-buckets.ts`, `bench-devices.ts` | The LAB TEST BENCH buckets, and one bucket for each connected instrument. |
| `captioner-feed.ts`, `captions-feed.ts` | The shell access to the captioning modules. |
| `cup-hours.ts` | The coffee cup counter: one cup for each hour of use. |
| `footer-buckets.ts` | The keys that show or hide each footer group. |
| `frame-batch.ts` | One layout read phase and one write phase for each frame. |
| `google-link.ts` | The gear lamp that shows the source of the page files. |
| `lazy-mount.ts`, `view-wait.ts` | Builds a bucket when it first shows, with its wait message. |
| `led-ring.ts` | The LED rings of the Ward-Beck.com knobs. |
| `like-dials.ts` | The Like.audio meter bar and input selector. |
| `logo-loop.ts` | The loop of look logos in the footer. |
| `member-mode.ts`, `member-touch.ts` | Member mode, also on touch screens. |
| `module-pop.ts` | Opens a module or its bucket in its own window. |
| `mos-feed.ts`, `timer-feed.ts` | The MOS events and the timer counts from other modules. |
| `needle-options.ts` | The needle type and colour settings. |
| `newer-tap.ts`, `no-tap.ts` | The messages NEEDS A NEWER AUDIO TAP and NO TAP. |
| `performer-buckets.ts` | The PERFORMERS buckets. |
| `rewindle.ts` | Undo and redo of parameter changes in the Tap. |
| `settings-modules.ts` | The settings, shown as buckets of modules. |
| `site-update.ts`, `version-prompt.ts` | The prompts for a new XTM and a Tap restart. |
| `skinny.ts` | The layout of a tall, narrow window. |
| `stream-levels.ts` | Writes a level stream into the meter levels. |
| `tap-choice.ts`, `tap-choice-face.ts`, `tap-modules.ts` | The selection of Tap modules, and the hidden buckets. |
| `tap-faces.ts`, `test-mode-key.ts` | The sound server, profile and TEST MODE controls in settings. |
| `video-buckets.ts` | The MXL video buckets. |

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

## Reference documents

- [docs/CAPTURE.md](docs/CAPTURE.md): CAPTURE: the automation editor, its research and what is built
- [docs/LOGIC.md](docs/LOGIC.md): LOGIC — design research (2026-12-10)
- [docs/MODULE-PCB.md](docs/MODULE-PCB.md): The PCB of every module: one standard
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md): Performance plan
- [docs/REFERENCE-LOGIC.md](docs/REFERENCE-LOGIC.md): Rules of the console
- [docs/SHOW-TAKEOVER-WIP.md](docs/SHOW-TAKEOVER-WIP.md): Show takeover: per-show crew, intercom and console set-up (work in progress, 2026-12-25)
- [docs/SPORTS-PLAN.md](docs/SPORTS-PLAN.md): SPORTS — plan for the sport modules (prototype)
- [docs/companions/BUSINESS-CASE.md](docs/companions/BUSINESS-CASE.md): COMPANIONS: audit and business case
- [docs/companions/INDEX.md](docs/companions/INDEX.md): Companion plugin index and credits (catalogue of 2026-12-24)

## No connection or affiliation

This is an independent project. It has **no connection to, affiliation with, sponsorship by or endorsement from** any
company, broadcaster, standards body or project named in it, including CBC/Radio-Canada, Nielsen, the Linux Foundation and the EBU (MXL), AMWA (NMOS), SMPTE, the AES (AES67), Google (Chrome, Blockly), Apple, Microsoft and GitHub.

Those names, and any trademarks they carry, belong to their owners. They are used here only to say what this software
works with, reads or follows (a format, a protocol, a standard, a test set), which is a description, not a claim of any
relationship. Nothing here is a product of those organisations, and they do not support it: questions go to this
repository's issues, never to them.

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
