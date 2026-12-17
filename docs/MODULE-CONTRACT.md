# WBS module contract

Every XTM sub tab (Discovery, Routing, Receivers, Hardware, Ref Tones, Spitters, Arpeggio, Transmitters, Timing, …)
is a **bay of WBS modules and nothing else** (why: `DESIGN.md`; meters: `METERS.md`). A view does not style itself: it writes this markup and
`css/components/wbs-modules.css` draws it. XTM views call the typed renderer `src/modules/wbs-module.ts`;
repos that cannot import it (Generators, WebRouter, the Tap's web pages) write the same markup.

## A module's repo: face and plugin together

A bucket with an engine in the Audio Tap is one public repo, `<Name>.WBSps.ca`, holding both halves (user, 2026-12-07:
"the gui and the rust go together hand in hand"): `web/` is its face, mounted here as `<Name>.WBSps.ca/`; `rust/` is
its Tap plugin (one crate, or `rust/<crate>/` for more than one), mounted in the Tap as `modules/<Name>.WBSps.ca/`
and built in the Tap's workspace against its `plugin/` contract. Change both in the one repo, then move both
pointers (XTM and Tap). So far: COMS, Sprockets, Cart-Library (the PL400s' engine too), P160, PreMix, Faders, LTC,
PLACE.STAGE (`rust/stage` + `rust/venues` for the PLACE.* repos: Arena, Stadium, Studio, Gathering, StudioAudience, ConcertHall, OpenField and the sports Bobsleigh, Tennis, PingPong, Hockey, Boxing, Swimming; the picked Sports and Places, their fields data in PLACE.SPORTS / PLACE.PLACES.WBSps.ca, drawn by src/modules/venue/pick.ts), Distribution (it hands its
DAs' outputs to the Tap's Discovery to announce, through Discovery's service), Microcom-Simulator (the MicroCOM matrix
engine, `rust/`, beside the simulator it mirrors; its face is COMS's MICROCOM III), Monitor (`rust/headphones` for
the M475As, `rust/bluetooth`); Generators the same, as
`Generators/` in the Tap. What a plugin needs from another goes through the Tap's `plugin/` services, never a crate
dependency; helpers two plugins share are a Tap `utils/` crate (`wbs-sdp`).

Every module repo carries its test (user, 2026-12-09: "a test procedure for the module and a link check as well"):
`TEST.md` (the automated command and a procedure by hand), `test/module-test.json` (what `tools/module-test.mjs`
checks: views and their modules, the Rust crates, GET-only API keys) and `.github/workflows/links.yml` (its Markdown
links, weekly). Run `node tools/module-test.mjs <Repo>|--all`; the browser part blocks every write to the Tap.

Golden files (XTM #24): a change to the sound or the face is meant to show as a named difference.
- The sound: a Rust engine keeps `tests/golden.rs` and `tests/golden/<case>.json` (the Tap crate `wbs-golden`: an
  impulse and a 1 kHz staircase in, the first samples, the third-octave bands, the energy and the step levels
  compared). `WBS_GOLDEN_BLESS=1 cargo test -p <crate> --test golden` writes them again after a meant change.
- The face: `test/golden/<view>.json`, the model, the key count, the lit keys and the dot-matrix text of each module of
  each listed view, with the Tap blocked in the page. CI runs `module-test.mjs --golden`; `--bless` writes them again.

### Typed API: one state schema from Rust to the face (XTM #22)

A module's `/api/<module>` reply and POST body are typed once, in its Rust crate; the face never writes its own
interfaces for them. Why: a field renamed in Rust then fails the type check at every place the face reads it, not at
run time on a console. Done so far: Faders and COMS (the pattern), PreMix, CLD, Timer, A566. A new or changed module
follows the same five steps:

1. `rust/src/types.rs`: `#[derive(Serialize, JsonSchema)]` structs for the GET reply, keys exactly as sent. A key
   sent only sometimes is `Option<T>` with `#[serde(skip_serializing_if = "Option::is_none")]` (optional in the
   schema); a key always sent, sometimes null, is Timer's `OrNull<T>` (required, `T | null`). Doc comments become the
   TypeScript JSDoc. `status()` builds these structs and `serde_json::to_value`s them; no `json!` for the reply.
2. `rust/src/body.rs`: the POST body as `#[derive(Deserialize, JsonSchema)]` types and a `parse()` that is as loose
   as `post()` was (truthy switches, clamped numbers, the same error texts) and reads the whole body before anything
   changes. `post()` applies only what `parse()` returns.
3. `rust/src/api_tests.rs`: `same_json_as_before` (the typed reply gives the old JSON text, a default and a changed
   state), `typed_bodies_parse_back`, and the drift tests `schema_is_current` / `post_schema_is_current`, which
   compare `schemars::schema_for!` with the committed `rust/schema/<name>.schema.json` and
   `<name>-post.schema.json` (`option_add_null_type = false` for the body: a key not sent is no change). After a meant
   change: `WBS_SCHEMA_BLESS=1 cargo test -p <crate> schema_is_current` (the filter matches both), commit the schemas.
   Tap CI (`cargo test`) goes red when a struct changes and its schema is not committed.
4. Add the repo and its two schema files to `SCHEMAS` in `tools/gen-types.mjs`, run `node tools/gen-types.mjs`: it
   writes `<Repo>/web/api-types.ts` (GENERATED, committed). The converter is in the tool (no npm package) and stops
   on any JSON Schema shape it does not know, so nothing is quietly typed `unknown`.
5. The face drops its hand-written interfaces and re-exports the generated ones under the old names (other XTM files
   keep compiling); `set()` takes the typed POST body. XTM CI runs `node tools/gen-types.mjs --check` before
   `npx tsc --noEmit`: the committed TypeScript must match the committed schemas, and the faces must type-check.

The rename test proves it: rename one Rust field (Faders `sens_db`), and the crate's tests fail until re-blessed;
after `gen-types`, `tsc` fails at each face line that reads the old name. Put it back.

The VST3 / CLAP plugins of the FILTERS and COMPRESSOR modules (M404, M462, M462A, M462B, M402B, M464, M406B, M466,
M467) wear the face drawn here (user, 2026-12-11: "the VST plugins do not look anything like the website"): after a
change to one of their `InsertFace.panel`s, run `node tools/plugin-faces.mjs` to write its `face.json` into the module
repo's `SOFTWARE/plugin` (`--check`: tell which are stale), and commit it there; Ward-Beck-Plugin-Core's `wbs-panel`
draws it with egui.

The Tap page (`tap.html`, `src/tap/`; XTM.WBSps.ca#48) wears the same markup: its TAP and CBC buckets are WBS modules
and nothing else, built into one file (`npm run build:tap`). See `DESIGN.md` § The Tap page bucket.

### The Tap page

The Tap serves this page at `/tap` (and at `/` when it has no site; Ward-Beck-Audio-Tap `docs/INSTALL-PROFILES.md`).
A face does not say by itself that it is on the Tap page: `src/tap/main.ts` alone picks the faces and mounts each one
in its slot, so the list is in one place.

| Slot | Face | Home | Reads |
|---|---|---|---|
| `tx8` | TX-8 transmitters (one bank, the first eight) | `WebRouter/src/tx8.ts` | `/api/aes67` |
| — | M452S Bit Spitter SET | `Generators.WBSps.ca/web/views/bit-spitter-set-panel.ts` | `/api/bitspitters`, `/api/bitspitter/…` |
| — | ARP (arpeggio) | `Generators.WBSps.ca/web/views/arpeggio-panel.ts` | `/api/arpeggio` |
| `sound` | Sound server | `WebRouter/src/sound-face.ts` | `/api/sound` |
| `profile` | Profile (a key per profile, POST on a push) | `WebRouter/src/profile-face.ts` | `/api/profile` |
| `checks`, `cbc` | CBC checks and the four CBC faces | `src/tap/cbc-checks.ts`, `src/tap/cbc-apps.ts` | `/api/cbc/…` |

A face that goes on this page must also:

- Ask the Tap only through `tapBase()` (`src/core/tap-base.ts`): the page's own origin, nothing else.
- Need no CSS but the theme (`css/themes/wbs-ca.css`) and the module CSS that `src/tap/main.ts` imports; never
  `css/xtm.css`. Its own CSS file is imported there too.
- Read the Tap only while it shows (lazy off screen), and POST only on a click.
- Leave the model slot empty until the owner gives the model number.

`node tools/check-tap-page.mjs` builds the one file and fails when the TAP or CBC bucket misses a face, the file grows
past 1.5 MB, or the page asks another origin. The Tap's self-test checks the embedded page for `data-wbs-tap-rack`.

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

## Rules

1. **Only modules.** No panel header, title, subtitle, status line or details text. A control that lived in a
   header moves onto a module (POD-33: the REF name is its power key).
2. **Side by side, no gaps, no padding.** A `wbs-spacer` separates sections.
3. **Never a scroll bar.** The bay fits its tab; modules are less tall rather than scroll. What the whole bank
   cannot hold spills to another tab (`receivers 2`), never to a scroll bar.
4. **One width, one ratio.** Every module is a 3U panel, 1.6 wide × 5.25 tall, drawn at 175 × 574.2 px and zoomed
   together (`src/app/rack-ratio.ts`). A wide module is a whole number of widths (`--rack-units` /
   `data-rack-units`), only where the content needs it. Ten modules make a bucket; it splits only at its centre.
5. **The meter at the top**, the module's width less 10 %.
6. **Latching push buttons** (`wbs-key`, drawn as wink switches) for every choice; lit (`active`) = latched. Short
   labels; the long name goes in the title.
7. **Make the most of the space**: no empty module face; shrink or spread the modules instead.
8. **Theme tokens**: the bucket wears the console's materials in every theme — extrusions `--wbs-rail-hi/mid/lo/line`,
   the empty bay `--wbs-bay-bg`, the face `--wbs-plate` (`--wbs-plate-v` on spacers), lettering `--wbs-ink`, legends
   `--wbs-legend` (css/themes/<theme>.css). No hex colours in a view's module styles.
9. **One row pitch, one strip per group.** Every choice line and key row sits on `--wbs-row` (22 px,
   css/themes/<theme>.css). A group of choices is one scribble strip (`wbs-sels`: one white card, one
   border, thin rules between its lines) with the column of latching keys beside it; a list with no keys is
   `wbs-lines`. `wbs-sels wbs-sels-dm` draws the lines as red dot-matrix screens (six letters, one size
   everywhere) instead of the white card, the key the selector, the picked line green (the generators' lists,
   Generators `strip()`). Rows never stretch: groups are `--wbs-grp-gap` apart and what is left stays at the module's
   foot. A bay too short shrinks `--wbs-row` for the whole bay (`fitBays`, src/modules/wbs-module.ts), never
   one group; meters and wheels give way before the pitch does.
10. **Off greys out**: a group whose function is switched off gets `wbs-dim` (POD-33: LEVEL Off dims the rest; the
   LEVEL keys stay as they are, to turn it back on).

11. **Screens are red dot matrix** (`src/views/xtm/lib/dot-*.ts`, `css/components/dot-name.css`): at least 10 px a
   character. A long one-of-N list is a setting ring (`dot-step.ts`: two rows, BACK / NEXT, click for the list); a
   nameable screen opens the square-key keyboard (`dot-keyboard.ts`); a fault is `setDotAlarm`.
12. **A model number on every face**, top right (a module with a network port has the port: M9875); its name at the foot; the brand top left comes from the theme (`--mod-brand`).
13. **Settings in the bottom screw**: a screen module's key groups (the data tab's CM-8 … CM-13: SHOW / HEAT / EXAG /
   SPEED, ACROSS / UP / DEPTH) are put away and the screen fills the face; the screw under the module's name is a
   button (`.viz-cfg-screw`, Visualizers.WBSps.ca/web/index.ts) that brings them out and puts them away, lit while
   they are out (user, 2026-12-06: "all this shows up when you press the bottom screw"). The buckets hide their
   RECEIVER the same way (`rxScrew`).
14. **Every lamp and key is an IS-07 tally** (NMOS-IS-07.WBSps.ca/web/tally.ts; user, 2026-12-09: "all channel on
   lights … and selection switches to become IS-07 tally events"). So the reporter sees them: a lamp carries a
   `data-…-lamp` attribute or a `…lamp` / `…led` class and lights with `lit` (`lit-green`, `on`, `active`, `live`); a
   latching key is a `button[aria-pressed]` (a switch `[aria-checked]`); a selection key lights with one of those
   classes. Its tally is named from its view, its module's `aria-label` and the words on it, so keep them short. Never
   draw a lamp as a bare colour with no class: it would not be a tally.
   A selection key's state is also its `aria-pressed` (a router crosspoint: `connected` and `aria-pressed="true"`
   together, written only when it changes; XTM#52), so a screen reader hears which one is lit.
15. **Every Tap route is an IS-12 block** (NMOS-IS-12.WBSps.ca; user, 2026-12-09: "all the configuration
   advertisements for all the API blocks that are the module"). Each Tap plugin is an IS-12 device, and each `/api`
   path its plugin answers is a WbsApiEndpoint object in it: `value` is what GET answers, and `Post` sends a body.
   `rust/build.rs` reads the paths, so write them as string literals in the plugin's `get` / `post` (a path ending
   in `/` is a prefix and isn't listed). A GET must never act: controllers read every value. The same objects, at the
   same oids, are Ember+ elements of the WBS Ember tree (Ember-Plus.WBSps.ca, :9000; user, 2026-12-12), with the
   router as a matrix and the IS-05 receivers: a new route is in both without more work.
16. **The NMOS tabs share one toolkit key and one row style** (user, 2026-12-09: "install and launch docker to install
   the NMOS toolkit … a button an an IS-12 and IS-07 module", "an NMOS-04 and 05 rack... each needs a listing of all
   things found"). The NMOS TOOLKIT key is `mountToolkit(el)` from `NMOS-IS-04.WBSps.ca/web/toolkit.ts`, never a copy;
   a face that redraws its module mounts it again after each drawing (keys that leave the page are dropped). The
   Discovery bay's NMOS tabs run IS-04, IS-05, IS-07, IS-12; IS-04 (N9012) and IS-05 (N705) list in modules of 8 rows with BACK / NEXT
   (`nmosModule`, `nmosRow`), and only the page shown is read.
17. **Everything has a BCP-008 traffic light** (NMOS-BCP-008.WBSps.ca; user, 2026-12-12: "generate a statuse for each
   reciver each transmitter", "and each module", "also what rack is on screen"). The Tap's GENERATOR gives every router
   destination, MXL flow and Tap module a status monitor, served as IS-12 objects. A module's health comes from its
   `Plugin::devices()`: what each device that is on `writes` and `reads`, so list them truthfully. The bucket on screen is
   told by `startRackReport()` (`web/rack-report.ts`): the footer key lit, the modules showing (`.wbs-mod-does`), and the
   dot alarms showing (`setDotAlarm`). An alarm on a module raises its bucket's light, so a fault on a face must be a dot
   alarm, not a colour alone.

## Where a job runs

A module's work runs where its deadline allows (GPU Offload Audit, 2026-12-13 (2026|59); measures and reasons:
[Ward-Beck-Audio-Tap `docs/GPU.md`](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/blob/main/docs/GPU.md) §5–6).
On this machine the GPU's p99 is 1–20 ms (mix 256², 1 ms block: 13.06 / 6.76 / 15.17 ms with no Tap / Tap `one` /
Tap `racks`), so **no GPU path is in any 1 ms job**. The GPU draws the faces now (WebGL, which must keep a 2D canvas fallback);
in the Tap it may later analyse many flows, always with the CPU path kept and used when `Gpu::new()` gives none.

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

A new module takes the row of its deadline. No real-time path waits on the GPU: the desktop, the browser and video
share it, and a stall stops a result for 10–1000 ms.

## The Module page

Every module's model number (`.wbs-mod-top > span:last-child`) **held** (0.6 s) opens its Module page
(`src/modules/module-page.ts`, user 2026-12-10): the back end (its card edge, every contact from the module repo's
`RTO.json`, rails, straps, a back photo where the archive has one), its page and repo on the WBSps.ca archive, the
console series it came from and every console it is found in. A model number with a hold of its own (`data-hold`:
deep settings, the M470R microphone, M752R) keeps it, and that panel carries a `[data-module-page="<model>"]` key
(BACK END) instead. Data: `public/module-lineage.json`, written by WBSps.ca `tools/module_lineage.py`; rerun it when
module or console repos change. Nothing to add per module: a new face with a model number gets its page.

Next: one standard board for every module (meters, guide, archive and code links) and one README for every module repo:
[MODULE-PCB.md](MODULE-PCB.md).

## Hooks

A view keeps its own data-* attributes on modules and keys for its listeners; the contract classes are only
for the look. Extra hook classes ride along (`cls`).
