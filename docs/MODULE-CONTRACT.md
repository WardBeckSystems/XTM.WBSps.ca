# WBS module contract

Each XTM (Ward-Beck XTM console) sub tab is a **bay of WBS (Ward-Beck Systems) modules and nothing else**. Examples:
Discovery, Routing, Receivers, Hardware, Ref Tones, Spitters, Arpeggio, Transmitters, Timing. The reasons are in
`DESIGN.md`. The meter rules are in `METERS.md`. How to use the application and how to make a module: [SDK.md](SDK.md).

A view does not style itself. It writes the markup below, and `css/components/wbs-modules.css` draws it.

- XTM views call the typed renderer `src/modules/wbs-module.ts`.
- A repository that cannot import it (Generators, WebRouter, the web pages of the Audio Tap) writes the same markup.

## A module's repo: face and plugin together

A bucket with an engine in the Audio Tap ("the Tap") is one public repository, `<Name>.WBSps.ca`, with both halves.
The user, 2026-12-07: "the gui and the rust go together hand in hand".

| Folder | Holds | Mounted as |
|---|---|---|
| `web/` | The face | `<Name>.WBSps.ca/` in the XTM |
| `rust/` | The Tap plugin: one crate, or `rust/<crate>/` for more than one | `modules/<Name>.WBSps.ca/` in the Tap |

The Tap builds the plugin in its workspace against its `plugin/` contract. Change both halves in one repository. Then
move both submodule pointers (XTM and Tap).

Examples:

- COMS, Sprockets, Cart-Library (also the engine of the PL400s), P160, PreMix, Faders, LTC.
- PLACE.STAGE: `rust/stage` and `rust/venues` for the PLACE.* repositories (Arena, Stadium, Studio, Gathering,
  StudioAudience, ConcertHall, OpenField; Bobsleigh, Tennis, PingPong, Hockey, Boxing, Swimming). The picked sports
  and places have their field data in PLACE.SPORTS / PLACE.PLACES.WBSps.ca. `src/modules/venue/pick.ts` draws them.
- Distribution: it gives the outputs of its distribution amplifiers to the Discovery service of the Tap to announce.
- Microcom-Simulator: the MicroCOM matrix engine (`rust/`) beside the simulator that it mirrors. Its face is MICROCOM
  III of COMS.
- Monitor: `rust/headphones` for the M475As, and `rust/bluetooth`.
- Generators: the same, as `Generators/` in the Tap.

What a plugin needs from another plugin goes through the `plugin/` services of the Tap, never through a crate
dependency. A helper that two plugins share is a Tap `utils/` crate (for example `wbs-sdp`).

## The files of a module

| File | Contents |
|---|---|
| `module.json` | The card of each face: model, name, view, engine plugin and device, inputs and outputs, guide ([SDK.md](SDK.md) §2.2, [MODULE-PCB.md](MODULE-PCB.md)) |
| `midi/profile.json`, `midi/README.md` | The MIDI (Musical Instrument Digital Interface) 2.0 profile. Generated; see below. |
| `README.md`, `TEST.md`, `LICENSE`, `NOTICE` | [DOCUMENTATION.md](DOCUMENTATION.md) §3 |
| `test/module-test.json`, `test/golden/<view>.json` | The module test and the face snapshots |

## Tests

Each module repository carries its test (user, 2026-12-09: "a test procedure for the module and a link check as
well"):

- `TEST.md`: the automated command and a procedure by hand.
- `test/module-test.json`: what `tools/module-test.mjs` checks (views and their modules, Rust crates, API keys that
  it reads with GET only).
- `.github/workflows/links.yml`: a weekly check of the Markdown links.

Run `node tools/module-test.mjs <Repo>` or `node tools/module-test.mjs --all` in the XTM. The browser part of the test
keeps the page away from the Tap.

- `module-interface.json`: what the module takes from outside its folder. `test/run.mjs`: the tests from a clone of
  the module alone. `test/results/`: the report of the last real run ([SDK.md, Test a module](SDK.md#test-a-module)).

Golden files (XTM #24) make a change to the sound or the face show as a named difference.

- Sound: a Rust engine has `tests/golden.rs` and `tests/golden/<case>.json`. The Tap crate `wbs-golden` sends an
  impulse and a 1 kHz staircase in. It compares the first samples, the third-octave bands, the energy and the step
  levels. After a meant change, run `WBS_GOLDEN_BLESS=1 cargo test -p <crate> --test golden`.
- Face: `test/golden/<view>.json` holds, for each module of each view: the model, the number of keys, the lit keys and
  the dot-matrix text. CI (continuous integration) runs `module-test.mjs --golden`. `--bless` writes the files again.

## Typed API: one state schema from Rust to the face (XTM #22)

The Rust crate of a module types the `/api/<module>` reply and POST body one time. The face does not write its own
interfaces for them. A field that Rust renames then fails the type check at each place where the face reads it.

Done: Faders and COMS (the pattern), PreMix, CLD, Timer, A566, ANC, Captioner. The list is `SCHEMAS` in
`tools/gen-types.mjs`. A new or changed module follows these five steps:

1. `rust/src/types.rs`: structs with `#[derive(Serialize, JsonSchema)]` for the GET reply. Use the keys exactly as
   sent.
   - A key that is sent only sometimes is `Option<T>` with `#[serde(skip_serializing_if = "Option::is_none")]`.
   - A key that is always sent, and can be null, is `OrNull<T>` as in Timer (`T | null`).
   - Doc comments become the TypeScript JSDoc.
   - `status()` builds these structs. Do not use `json!` for the reply.
2. `rust/src/body.rs`: types with `#[derive(Deserialize, JsonSchema)]` for the POST body, and a `parse()`.
   - `parse()` is as tolerant as `post()` was (truthy switches, limited numbers, the same error texts).
   - `parse()` reads the whole body before anything changes. `post()` applies only its result.
3. `rust/src/api_tests.rs`: `same_json_as_before`, `typed_bodies_parse_back`, and the tests `schema_is_current` and
   `post_schema_is_current`. The last two compare `schemars::schema_for!` with `rust/schema/<name>.schema.json` and
   `<name>-post.schema.json` (`option_add_null_type = false` for the body). After a meant change, run
   `WBS_SCHEMA_BLESS=1 cargo test -p <crate> schema_is_current` and commit the schemas.
4. Add the repository and its two schema files to `SCHEMAS` in `tools/gen-types.mjs`. Run
   `node tools/gen-types.mjs`. It writes `<Repo>/web/api-types.ts` (generated, committed). The tool stops on a JSON
   (JavaScript Object Notation) Schema shape that it does not know.
5. The face removes its hand-written interfaces and exports the generated types with the old names. `set()` takes the
   typed POST body. The CI of the XTM runs `node tools/gen-types.mjs --check`, then `npx tsc --noEmit`.

To prove it: rename one Rust field (Faders `sens_db`). The tests of the crate fail until you bless the schemas. After
`gen-types`, `tsc` fails at each line of the face that reads the old name. Put the name back.

## MIDI 2.0 profiles

Each module repository has `midi/profile.json` and `midi/README.md`. `midi2_profiles.py` of [WBSps.ca-Site-building-tools](https://github.com/WardBeckSystems/WBSps.ca-Site-building-tools)
writes them from `module.json` and from `GET /api/params` of a running Tap. Do not edit them by hand. Run the
tool again after a change to a card or to a parameter.

- Status: **draft**, development manufacturer identifier `7D`. Nothing is registered.
- One entry for each engine plugin of the cards: bucket, profile identifier `7D 00 00 <bucket> 01`, resources
  `ResourceList`, `DeviceInfo`, `State`, and the parameters.
- A control is in the profile only when the plugin declares it as a parameter.

The MIDI 2.0 device in the Tap is a draft too ([SDK.md](SDK.md) §1.9).

## Faces drawn by the plugins

The VST3 (Virtual Studio Technology) / CLAP (CLever Audio Plug-in) plugins of the FILTERS and COMPRESSOR modules
(M404, M462, M462A, M462B, M402B, M464, M406B, M466, M467) show the face of this page (user, 2026-12-11: "the VST
plugins do not look anything like the website"). After a change to one of their `InsertFace.panel`s:

1. Run `node tools/plugin-faces.mjs`. It writes `face.json` into `SOFTWARE/plugin` of the module repository.
   `--check` tells which files are stale.
2. Commit the file in that repository. `wbs-panel` of Ward-Beck-Plugin-Core draws it with egui.

## The Tap page

The Tap page (`tap.html`, `src/tap/`; XTM.WBSps.ca#48) uses the same markup. Its buckets are WBS modules and nothing
else, in one file (`npm run build:tap`). See `DESIGN.md` § The Tap page bucket. The Tap serves the page at `/tap`, and
at `/` when it has no site (Ward-Beck-Audio-Tap `docs/INSTALL-PROFILES.md`).

A face does not know that it is on the Tap page. Only `src/tap/main.ts` picks the faces and mounts each one in its
slot. Thus the list is in one place.

| Slot | Face | Home | Reads |
|---|---|---|---|
| `tx8` | TX-8 transmitters (one bank, the first eight) | `WebRouter/src/tx8.ts` | `/api/aes67` |
| — | M452S Bit Spitter SET | `Generators.WBSps.ca/web/views/bit-spitter-set-panel.ts` | `/api/bitspitters`, `/api/bitspitter/…` |
| — | ARP (arpeggio) | `Generators.WBSps.ca/web/views/arpeggio-panel.ts` | `/api/arpeggio` |
| `sound` | Sound server | `WebRouter/src/sound-face.ts` | `/api/sound` |
| `profile` | Profile (a key for each profile, POST on a push) | `WebRouter/src/profile-face.ts` | `/api/profile` |
| `sacn` | Meters as sACN (Streaming Architecture for Control Networks) | `SUB MODULE - Meter-sACN.WBSps.ca/web` | See that module |
| `checks`, `cbc` | CBC (Canadian Broadcasting Corporation) checks and the four CBC faces | `src/tap/cbc-checks.ts`, `src/tap/cbc-apps.ts` | `/api/cbc/…` |
| (third rack) | OBS (Open Broadcaster Software) channel meters | `Ward-Beck-OBS-Plugin/web/meters` | See that module |

A face that goes on this page must also:

- Ask the Tap only through `tapBase()` (`src/core/tap-base.ts`): the origin of the page, nothing else.
- Need no CSS (Cascading Style Sheets) but the theme (`css/themes/wbs-ca.css`) and the module CSS that
  `src/tap/main.ts` imports. Never `css/xtm.css`. Import its own CSS file there too.
- Read the Tap only while it shows (lazy off screen), and POST only on a click.
- Keep the model slot empty until the owner gives the model number.

`node tools/check-tap-page.mjs` builds the file. It fails when the TAP or CBC bucket does not have a face, when the
file is larger than 1.5 MB, or when the page asks another origin. The self-test of the Tap checks the embedded page for
`data-wbs-tap-rack`.

## Markup

```html
<div class="wbs-bay">                                  <!-- The Rack: modules flush top and bottom, no rails -->
  <section class="wbs-mod" data-…>                     <!-- one module -->
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>MODEL</span></div>  <!-- brand by theme, real model no. -->
    <div class="wbs-mod-meter">…svg / canvas…</div>    <!-- the meter, at the top -->
    <div class="wbs-mod-label">Designation</div>       <!-- white strip, black lettering -->
    <div class="wbs-mod-grp" data-title="LEVEL">       <!-- engraved legend -->
      <div class="wbs-keys" style="--wbs-keys:3">
        <button class="wbs-key active" aria-pressed="true">-18</button>  <!-- latching push button -->
      </div>
    </div>
    <div class="wbs-mod-grp" data-title="SOURCE">      <!-- a group of choices: ONE scribble strip -->
      <div class="wbs-sels">
        <button class="wbs-sel active"><span>Sweep</span></button>       <!-- a line, its key beside it -->
      </div>
    </div>
    <div class="wbs-mod-does">What it does</div>        <!-- at the foot, on the screw's line (foot-title.ts) -->
  </section>
  <i class="wbs-spacer"></i>                           <!-- narrow blank module between sections -->
</div>
```

**A control names its parameter** (XTM #442). A control that sets a parameter of the Audio Tap's registry says which
one: `data-parameter="faders/3/pan"` on the control or on a parent that holds only that control. The path is the
registry's (`GET /api/params`), never a made one. A key that only turns a page of the face (a bank, a view) carries
`data-view-key` and no `data-parameter`. Why: TOUCH THE CONTROL of the OWN CONTROLS bucket copies a control only when
it is sure which parameter it is, and the API card shows that parameter and not a guess from the control's words. A
face without it still works where its rack registers a card (`registerApiHover`) whose call fits exactly one `set`
of the registry; a knob's card gives the range of its face in `range_limits`. The Faders faces are the pattern
(`web/parameter-names.ts` and its test against `tools/module-readme/facts.json`).

## Rules

1. **Only modules.** No panel header, title, subtitle, status line or details text. A control that was in a header goes
   onto a module (POD-33: the REF name is its power key).
2. **Side by side, no gaps, no padding.** A `wbs-spacer` divides sections.
3. **Never a scroll bar.** The bay fits its tab. Modules become less tall. What the bank cannot hold goes to another tab
   (`receivers 2`).
4. **One width, one ratio.** Each module is a 3U panel, 1.6 wide × 5.25 tall. It is drawn at 175 × 574.2 px and zoomed
   together (`src/app/rack-ratio.ts`). A wide module is a whole number of widths (`--rack-units` / `data-rack-units`),
   only where the content needs it. Ten modules make a bucket. A bucket divides only at its centre.
5. **The meter is at the top.** Its width is the width of the module less 10 %.
6. **Latching push buttons** (`wbs-key`, drawn as wink switches) for each choice. Lit (`active`) means latched. Use
   short labels. Put the long name in the title.
7. **Use all the space.** No empty module face. Shrink or spread the modules.
8. **Theme tokens.** The bucket uses the materials of the console in each theme: extrusions
   `--wbs-rail-hi/mid/lo/line`, empty bay `--wbs-bay-bg`, face `--wbs-plate` (`--wbs-plate-v` on spacers), lettering
   `--wbs-ink`, legends `--wbs-legend` (`css/themes/<theme>.css`). No hex colours in the module styles of a view.
9. **One row pitch, one strip for each group.**
   - Each choice line and key row is on `--wbs-row` (default 22 px).
   - A group of choices is one scribble strip (`wbs-sels`: one white card, one border, thin rules between lines), with
     the column of latching keys beside it. A list with no keys is `wbs-lines`.
   - `wbs-sels wbs-sels-dm` draws the lines as red dot-matrix screens (six letters, one size). The key is the selector.
     The picked line is green (Generators `strip()`).
   - Rows do not stretch. Groups are `--wbs-grp-gap` apart. The space that is left stays at the foot.
   - A bay that is too short makes `--wbs-row` smaller for the whole bay (`fitBays`, `src/modules/wbs-module.ts`),
     never for one group. Meters and wheels become smaller before the pitch does.
10. **Off is grey.** A group of a function that is off gets `wbs-dim`. In POD-33, LEVEL Off dims the rest. The LEVEL
    keys stay, so that you can turn it on again.
11. **Screens are red dot matrix** (`src/views/xtm/lib/dot-*.ts`, `css/components/dot-name.css`): min. 10 px for each
    character. A long one-of-N list is a setting ring (`dot-step.ts`: two rows, BACK / NEXT, click for the list). A
    screen that takes a name opens the square-key keyboard (`dot-keyboard.ts`). A fault is `setDotAlarm`.
12. **A model number on each face**, top right. A module with a network port shows the port (M9875). The name is at the
    foot. The brand at the top left comes from the theme (`--mod-brand`).
13. **Settings are in the bottom screw.** The key groups of a screen module (data tab, CM-8 … CM-13: SHOW / HEAT /
    EXAG / SPEED, ACROSS / UP / DEPTH) are put away, and the screen fills the face. The screw below the name is a button
    (`.viz-cfg-screw`, `Visualizers.WBSps.ca/web/index.ts`). It shows and hides them, and is lit while they show (user,
    2026-12-06: "all this shows up when you press the bottom screw"). The buckets hide their RECEIVER in the same way
    (`receiverScrew`).
14. **Each lamp and key is an IS-07 tally** (`NMOS-IS-07.WBSps.ca/web/tally.ts`; NMOS is Networked Media Open
    Specifications; user, 2026-12-09: "all channel on lights … and selection switches to become IS-07 tally events").
    - A lamp has a `data-…-lamp` attribute or a `…lamp` / `…led` class. It lights with `lit` (`lit-green`, `on`,
      `active`, `live`).
    - A latching key is a `button[aria-pressed]` (a switch: `[aria-checked]`).
    - A selection key lights with one of those classes. Its state is also its `aria-pressed`, so a screen reader can
      tell which one is lit. A router crosspoint has `connected` and `aria-pressed="true"` together (XTM#52).
    - The tally name comes from the view, the `aria-label` of the module and the words on the control. Keep them short.
    - Never draw a lamp as a colour with no class. It is then not a tally.
15. **Each API path of a module is an IS-12 object** (`NMOS-IS-12.WBSps.ca`; user, 2026-12-09: "all the configuration
    advertisements for all the API blocks that are the module").
    - Each Tap module is an IS-12 device. Each `/api` path of its plugin is a WbsApiEndpoint object: `value` is the GET
      reply, and `Post` sends a body.
    - `rust/build.rs` reads the paths. Write them as string literals in `get` / `post`. A path that ends in `/` is a
      prefix and is not listed.
    - A GET never acts, because controllers read each value.
    - A protocol or finder plugin is not served (`PROTOCOLS` in `plugin/src/lib.rs`).
    - The same objects, with the same object identifiers, are Ember+ elements (`Ember-Plus.WBSps.ca`, :9000; user,
      2026-12-12), with the router as a matrix and the IS-05 receivers. A new path appears in both with no more work.
16. **The NMOS tabs share one toolkit key and one row style** (user, 2026-12-09: "install and launch docker to install
    the NMOS toolkit … a button an an IS-12 and IS-07 module", "an NMOS-04 and 05 rack... each needs a listing of all
    things found"). The NMOS TOOLKIT key is `mountToolkit(el)` from `NMOS-IS-04.WBSps.ca/web/toolkit.ts`, never a copy.
    A face that draws its module again mounts the key again. The NMOS tabs of the Discovery bay run IS-04, IS-05, IS-07
    and IS-12. IS-04 (N9012) and IS-05 (N705) list in modules of 8 rows with BACK / NEXT (`nmosModule`, `nmosRow`).
    Only the page that shows is read.
17. **Everything has a BCP-008 traffic light** (BCP is Best Current Practice; `NMOS-BCP-008.WBSps.ca`; user,
    2026-12-12: "generate a statuse for each reciver each transmitter", "and each module", "also what rack is on
    screen").
    - The GENERATOR of the Tap gives each router destination, MXL (Media eXchange Layer) flow and Tap module a status
      monitor, served as IS-12 objects.
    - The health of a module comes from `Plugin::devices()`: what each device that is on `writes` and `reads`. List
      them truthfully.
    - `startRackReport()` (`web/rack-report.ts`) reports the bucket on screen: the lit footer key, the modules that
      show (`.wbs-mod-does`) and the dot alarms (`setDotAlarm`).
    - An alarm on a module raises the light of its bucket. Thus a fault on a face is a dot alarm, not only a colour.
18. **Each control is a parameter** (`wbs_plugin::params`, [LOGIC.md](LOGIC.md) §5). The API, LOGIC, the protocols and
    the MIDI 2.0 profile read this list. Mark a control that can take signal off air with `on_air()`. Mark a listen
    key or a clear key with `without_undo()`: its changes are not in the change log (REWINDLE), and no snapshot holds it.

19. **A module behaves as the master guide says** ([MASTER-GUIDE.md](MASTER-GUIDE.md); user, 2026-12-29): states, states
    of states, lists and lists of lists (`src/modules/module-behaviour.ts`). `node tools/check-behaviour.mjs` fails when a
    module moves away from it.
    Colour says the function, inverted dots say error or offline (`setSign`, `data-sign`), and a leading `:` says that
    a window can be changed (XTM #428). A module paints no health colour, inverts no window and draws no `:` of its
    own. A key that is on for only some of its parts is partly on: `litOf` and `aria-pressed="mixed"`
    (`src/modules/partly-lit.ts`, XTM #409). `npm run test:window-signs` and `npm run test:partly-lit` hold both.

20. **A listen key and a talk key are held keys** ([MASTER-GUIDE.md](MASTER-GUIDE.md) §6): a tap latches, a hold is
    momentary. Use `tapOrHold` of `src/core/tap-or-hold.ts`; write no press, release or timer code of your own for
    such a key. Give the key `touch-action: none` in the style sheet.

## Where a job runs

The work of a module runs where its deadline permits (GPU (graphics processing unit) Offload Audit, 2026-12-13
(2026|59)). Measurements and reasons:
[Ward-Beck-Audio-Tap `docs/GPU.md`](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/blob/main/docs/GPU.md) §5–6.

- On the measured computer, the p99 (99th percentile) time of the GPU is 1–20 ms (mix 256², 1 ms block: 13.06 / 6.76 /
  15.17 ms with no Tap / Tap `one` / Tap `racks`). Thus **no 1 ms job uses the GPU**.
- The GPU draws the faces (WebGL). Keep a 2D canvas fallback.
- The Tap can later analyse many flows on the GPU. Keep the CPU (central processing unit) path, and use it when
  `Gpu::new()` gives no GPU.

| Module or job | Deadline | Runs on |
|---|---|---|
| Router (ROUTER buckets, RTR) | 1 ms, each block | CPU |
| COMS (INTERCOM: M451, M494 lines, IFB M7889, MATRIX M712M) | 1 ms, each block | CPU |
| MICROCOM | 1 ms, each block | CPU |
| Faders (AUTOFADER P160, M470F strips, A566 automixer) | 1 ms, each block | CPU |
| STAGE | 1 ms, each block | CPU |
| Inserts (FILTERS, COMPRESSOR, ECHO M705C and every other insert bucket) | 1 ms, each block | CPU |
| M466S noise reduction | 5.3 ms hop (5–21 ms late by design) | CPU with an FFT library; GPU allowed only as a batch of ≥ 64 channels at 20 ms, with the CPU fallback |
| M705E echo canceller | 5.3 ms hop | CPU with an FFT library; GPU allowed only as a batch of ≥ 64 channels at 20 ms, with the CPU fallback |
| SCANALYZERS (Song Glide CM-1…4 and the rest of the bucket) | 20–100 ms; a late frame is dropped | GPU allowed, with the CPU fallback |
| CM-8…13 visualizers (2D / 3D / 4D / 5D / EXAMINER / SPHERE) | 20–100 ms; a late frame is dropped | GPU allowed, with the CPU fallback |
| BPM (`/api/bpm`, 5 s tempo) | 20–100 ms frames; a late frame is dropped | GPU allowed, with the CPU fallback |
| Watermark detection | 20–100 ms; a late frame is dropped | GPU allowed, with the CPU fallback |
| MXL-Explorer meters (loudness, peak) | 100 ms block, 200 ms bars | CPU; GPU allowed from about 1000 channels, with the CPU fallback |
| Self-Test, file analysis | none (offline) | GPU allowed (5–20× the CPU's FFT throughput), with the CPU fallback |
| Drawing the faces (browser) | one display frame | GPU allowed (WebGL), with a 2D canvas fallback |

A new module uses the row of its deadline. No real-time path waits for the GPU. The desktop, the browser and video
share the GPU, and a stall stops a result for 10–1000 ms.

## The circuit board

Hold the model number of a module (`.wbs-mod-top > span:last-child`) for 0.6 s, or push Enter on it. Its circuit board
opens (`src/modules/module-board.ts`; user, 2026-12-04 and 2026-12-10). For a face with no model number, use the name
at its foot.

- The board shows IN · GUIDE · CIRCUIT · SETTINGS · OUT.
- It has the keys ARCHIVE, CODE, BACK END (the card edge and the consoles that it came from) and CLOSE.
- The standard is [MODULE-PCB.md](MODULE-PCB.md).

A new face needs nothing more. Its board comes from its card (`module.json`), from the `devices()` of the Tap and from
`public/module-lineage.json` (`tools/module_lineage.py` of WBSps.ca). A face with more to show (a curve, a drawing,
levels that it has) gives it with `boardSource()` (`src/modules/board-parts.ts`). It never makes its own panel.
`npm run test:module-pcb -- --dir <build>` checks each module.
