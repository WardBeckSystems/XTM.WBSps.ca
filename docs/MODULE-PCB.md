# The PCB of every module: one standard

Hold the model number of any module, and its circuit board opens. Each board has the same parts in the same order, and
each module repo has the same README. This plan says what they are, where the facts come from, and who does what.

Asked by the user, 2026-12-17: "all modules need to have a click and hold on the model number to open up the PCB of the
device", with meters for the inputs and outputs, a GitHub link to the preservation society document, a link to the repo
with the core code, and a simple step guide; "in the Git repo for each module" a screenshot of the front, one in the
bucket, and "a listing of all the hooks, handles and API ins and outs the DSP has … how to use, how to build with and
how to reuse".

## Today (measured 2026-12-17, XTM 26.12.16-10)

| | |
|---|---|
| Module types with a golden face | 79 |
| Hold works for any name with a digit | 66 of 79; CLD, DA, IFB, REMT, SONIC, SPROCKETS, STATE-A-BASE, TC-R¹, TCGMXL, UDT-A, UDT-B, VU and XML-RPC have none |
| Faces with no model text at all | 44, in 12 repos: nothing to hold |
| Two different panels behind the hold | the green boards (`deep-panel.ts`: insert buckets) and the Module page (`module-page.ts`: the rest); M470R and M752R have their own |
| In / out meters on the board | insert buckets only |
| Link to the archive repo | 20 of 79 types; the others are XTM modules, or not matched |
| Link to the core code | none |
| Guide on the board | none |
| Repos with no golden face | 38 of 78 (some have no face): their faces are not counted above |

¹ TC-R (M752R now) has its own hold. The names in this table are the ones of that day: since 2026-12-17 every face has a model number.

## The standard board

The module goes to slot 1. The boards fill the rest of the bucket, always in this order:

| # | Board | Units | Holds |
|---|---|---|---|
| 1 | **IN** | 1 | One bar for each input channel. The flow's name on a screen. GAIN and DRIVE stay here where the module has them |
| 2 | **GUIDE** | 2 | What the module is for and its jobs, a job on a page, from `manual.json`. See The manual below |
| 3 | **CIRCUIT** | 3 | Filters: the measured response. Dynamics: the chart (transfer curve, operating point, gain reduction, sidechain; src/modules/dynamics, checked by tools/check-dynamics-laws.mjs). Else the module's signal path: in → stages → out. A key turns it to the BACK END: card edge, rails, straps |
| 4 | **SETTINGS** | 2 | Each setting, its exact value and range. A module with none gives its space to CIRCUIT |
| 5 | **OUT** | 1 | One bar for each output channel. DRIVE and OUTPUT stay here where the module has them |

Four keys sit at the foot of CIRCUIT on every board, in this order:

1. **ARCHIVE**: the module's document of the preservation society, on GitHub (`MODULES.<CAT>.<MODEL>-…`).
2. **CODE**: the repo and folder with the core code of this module (the DSP, not only the face).
3. **BACK END**: the card edge, and the consoles it came from.
4. **CLOSE**.

A new XTM module has no archive document. Its ARCHIVE key is dim and says `NEW MODULE`; it never opens a wrong page. When
it descends from an archive module, the key opens that one and says so: `FROM M470`. A real Ward-Beck product that has no
public document says `NOT PUBLISHED YET`, dim: it is not new.

Rules:

- **One code path.** `module-page.ts` and `deep-panel.ts` become one panel. The boards of the insert buckets, the M470R
  microphone and M752R are extra boards in it, not panels of their own.
- **Hold target:** the model number. A face with no model number holds its name at the foot (`.wbs-mod-does`). Never
  invent a model number.
  A console meter has neither: hold the case under the needle (VU, PPM), or the end of the scale (POD-22, the 5.1 strip).
- **Hold:** 0.6 s, mouse or finger. From the keyboard: focus, then Enter. Hold again, CLOSE or Escape goes back; the
  focus returns to the model number.
- **Wide modules** and views that are not a bucket of ten get the same boards in the same order, in the overlay.
- **Address:** `#<view>/<look>/<model>`, as the insert buckets have today.
- **All seven looks**, through theme tokens. Each look keeps its own board colour.
- **Nothing costs anything while closed:** the code, the card and the meters load on the first hold.

## The meters

The Tap already says what each device reads and writes: `GET /api/plugins` → `devices[].reads` / `.writes` (466 of 748
devices name a flow today). The card names the device; the board meters those flows.

- A meter is read only while its board is open and on screen. Closing it drops the want.
- Looking must not change the audio: no new flow, no route, no setting.
- More than 8 channels: pages of 8, with BACK / NEXT.
- A module with control or data only (tallies, timecode, RPC) shows messages in and out instead of level.
- Real states, in words: `NO TAP`, `NOT ROUTED`, `SILENT`. A meter at rest never pretends to be a signal.
- A device that does audio and names no flow is a fault in its `devices()`: fix it there, so that BCP-008 and the signal
  map are right too.

## The short steps of a card

Simplified Technical English. In `module.json` only. The README, the GUIDE board and the help show the manual, not these steps.

- 3 to 7 steps. One action in a step. 8 words at most.
- Start with the verb: PICK, SET, TURN, PUSH, HOLD, WATCH.
- Use the words that are on the face, in capitals.
- Last step: what you see or hear when it works.
- The same action has the same sentence on each module:
  - The RECEIVER drawer stays open and covers the foot of the face. So it opens, picks and closes in three steps:
    `PUSH the bottom screw.`, `PICK the source at RECEIVER.` and `PUSH the screw again to close it.` With a KEY, between
    them: `PICK the microphone at KEY, below it.`
  - A key that can be lit already: `PUSH IN until it lights.` Never only `PUSH IN`: one push can turn it off.
  - A processor that shows its work on the face ends with that: `WATCH the COMP lamp.` Else the sound is heard only where its
    new flow is picked: `LISTEN to the .Equalized flow at an M470W.` The word after the point is the Tap's (`word()` in
    `apps/racks`).
  - A meter: `HOLD input key 1 to open the list.` and `PICK a source with music.` A meter that reads a tone takes the
    POD-33 on key 4: `HOLD input key 4 to open the list.`, `PICK the first POD-33 in the list.`,
    `TURN LEVEL on that POD-33 to −18.`
  - A knob whose name is a verb (PUSH, PICK) stands in quotes: `TURN "PUSH" for front and back.`
- No maker or product names of others, in a step or on a face: the function (`SPEECH`, not the name of the engine).
- A step can name another module by its number (`PUSH ON at the M7886 beside it.`): the words on that face count too.

Example, M425 TRIM:

1. PUSH the bottom screw.
2. PICK the source at RECEIVER.
3. PUSH the screw again to close it.
4. PICK a channel, or ALL.
5. TURN GAIN to line up the level.
6. PUSH Ø to flip the polarity.
7. WATCH the VU. 0 VU is −20 dBFS.

## One source: `module.json`

Each module repo gets one file, `module.json`. The board, the README and the checks all read it, so they cannot disagree.

```json
{
  "modules": [{
    "model": "M425",
    "name": "Trim Module",
    "does": "GAIN, MUTE AND POLARITY",
    "view": "trim",
    "archive": null,
    "from": null,
    "core": { "repo": "WardBeckSystems/M425-Trim.WBSps.ca", "path": "rust/src", "crate": "wbs-m425" },
    "engine": { "plugin": "racks", "device": "m425*" },
    "io": { "in": "audio", "out": "audio" },
    "guide": ["PUSH the bottom screw.", "PICK the source at RECEIVER.", "PUSH the screw again to close it."]
  }]
}
```

- `archive`: the key in `public/module-lineage.json`. `from`: the archive module that it descends from.
  - A product that is no console module (a POD, an AMS) is not in that file. Then `archive` (or `from`) is the folder of the
    product, `{ "repo": "WardBeckSystems/PRODUCTS.PODS", "path": "POD16" }`, or a page, `{ "page": "https://wbsps.ca/…" }`.
    The key shows the last part of the path, without `.html`: `POD16`.
  - Only a target that anybody can open. A private repo is none: look for the public page of the same product.
  - A product with no public document: `"archive": "unpublished"`. The key reads `NOT PUBLISHED YET`.
  - Only when the archive proves that it was a product. No proof: `null` (`NEW MODULE`). Never guess.
- `engine.device`: a glob on the ids of the devices, or a list when the module has more than one kind: `["ch*", "bus*"]`.
  - `data-bs-flow` on the face wins over `engine.device`: it is the id of the flow that this face shows and changes. The board
    meters that flow. Why: the M452S SET and its pair modules have one card (device `bit-spitter-8`), and the user picks the
    number of channels on the face (`wbs-flow-bit-spitter-16`).
- `io`: `audio`, `data` or `none`.
- `model` is null for a face with no model number; then `name` is the text at its foot.
- `homage` is only for a face with `data-homage` (the maker's model number that it is an homage to); the two must agree.
- `foot`: the text at the foot of the face, when more than one face has the same model number.
- **Which card a face has** (`cardFor` in `tools/build-module-cards.mjs`; the board uses the same rule, in this order):
  1. The cards with its model number. None: the cards with the number without its copy at the end (`DA 3` → `DA`).
  2. The face has `data-card` (on the module element, beside its class): the card of these with that `name`, and no other.
     Every face whose foot the user can change has it (the page name of the M5203 and the M5204).
  3. Else the card whose `foot` is the text at the foot (numbers at its end left out), the one of the same `view` first.
  4. Else the card without `foot`.
- A repo with no face (a library, a catalogue) has `"modules": []` and a `"why"`, or stands by name in `NO_FACE` of
  `tools/build-module-cards.mjs` with its reason.
- `tools/build-module-cards.mjs` joins all of them into `public/module-cards.json`, which the board fetches on the first hold.
- `tools/check-module-cards.mjs` fails in CI when a face has no card, a card has no face, a link has no target, or a guide
  breaks the rule above. With a build (`--dir`) it also opens each drawer: a step that names a control under it, while no step
  closed it, is a fault.

## The manual: `manual.json`

The manual is the whole story of a module: what it is for, how it works, each control, how-to tasks from start to end,
and what to do when something is wrong. One source, three places, the same words in the same order
(`src/modules/manual-text.ts` gives the order to all):

- **The README** of the repository, under **Manual**, before the pictures (*made*, between `<!-- made:manual -->`). The modules
  that the XTM draws itself are in [MANUAL.md](MANUAL.md).
- **The GUIDE board** (`src/modules/board-guide.ts`): what the module is for, then a how-to task on each page.
- **The help in the console.** Put the pointer on a module and press `?`, or push MANUAL in the footer (a `?` comes on each
  module) or MANUAL on the GUIDE board. The panel stands beside the module, and the module stays live. Each control has the
  number of its line. A step lights the control that it names. The hover card of a control has the same line too.

| | |
|---|---|
| Write | `<repository>/manual.json`, beside `module.json`; for the XTM itself `docs/manuals/*.json`. Simplified Technical English |
| Make | `npm run build:manuals`: the READMEs. The build puts the same `manual.json` files into the help; the XTM keeps no copy |
| Check | `npm run test:manuals`: each card has a manual, no text is too long, README and help are the same |
| Check the faces | `node tools/check-manuals.mjs --dir BUILD [--views trim,cld]`: each control that a manual names is on the face |

A control that the closed face does not show has `where` ("In the drawer under the bottom screw"). `match` tells the help
how to find a control whose label is not its name.

## The revision of each module

The deploy gives every module its revision (`tools/module-revisions.mjs`, called by `deploylib/revisions.py`). Nobody writes
one by hand. The GUIDE board shows it under the steps, and the module catalogue of PRESERVATIONALISTS shows it in one line.

| On the board | Meaning |
|---|---|
| REVISION | Goes up when the module's own files change. A change of shared code does not count: it has its own revision (`shared`). |
| SINCE | The hours since the deploy gave the revision. The browser works them out. A module older than the ledger starts with the last commit of its files. |
| BUILT | The site version of the first deploy that carried it. Its commit is in the hint. |
| STRENGTH | The points that are proven for this revision, of five. |
| SURVIVED | The later deploys without a new revision. |

The five points: BUILD (a deploy built it), TESTS (`rust` or `checks` of `module-test.mjs`), FACE (the golden snapshot),
TAP (`api` of `module-test.mjs`, with a running Tap) and TIME (it survived 5 later deploys). Only a stored pass of exactly
these files gives a point. A skipped check gives none, and a failure takes the point away. TESTS and TAP are
results of the whole repository of the module; FACE needs a snapshot that shows the module. A new revision starts at zero.

- Each card is one module, so a variant has its own revision. The own files of a card: the head of `tools/module-revisions.mjs`.
  `node tools/module-revisions.mjs files M462` lists them.
- The ledger is `public/module-revisions.json`, with the earlier revisions of each module. A deploy that stops, and a dry
  run, put it back.
- The deploy gives the new revisions by itself, before the build. So a changed module never stops a deploy. After the
  checks the deploy looks again: it stops only when a file of a module changed while it ran (the build would not be the
  revision that the ledger names). No option passes this.
- What the tool cannot read is a note in the log and stops nothing: a repository that is not checked out (its modules
  keep their revisions), a card with no file of its own, two cards with one key.
- Between two deploys the ledger in the repository is the one of the last deploy. No check of `npm test` compares it
  with the files, so a commit that changes a module needs no change of the ledger.
- The engines of the Audio Tap are not counted yet: a change there gives no new revision here.
- A face that the XTM draws itself needs its files in `SHELL_FACES` of `tools/module-revisions.mjs`, unless `core` names
  them. Until then its revision follows its card only, and the deploy says so in a note.

## The README of each module repo

The same headings in the same order. The parts marked *made* are written by `tools/module-readme.mjs` between markers; the
text that a person wrote stays.

| Heading | Holds | |
|---|---|---|
| (top) | What it is, in two lines. Links: live module, archive document, core code | *made* |
| **Manual** | What it is for, how it works, the controls, how-to tasks, faults: from `manual.json` | *made* |
| **Front** | `docs/front.png`: the module alone, close up | *made* |
| **In its bucket** | `docs/bucket.png`: the whole bucket around it | *made* |
| **Its board** | `docs/pcb.png`: the hold panel | *made* |
| **How to use** | Where to open the module. The steps are in the manual | *made* |
| **Controls** | Each key, knob and screen | by hand, kept |
| **Ins and outs** | Audio flows in and out with channels and rate; NMOS, OSC / RPC names where it has them | *made* |
| **API** | Each route (GET / POST), with an example body and answer | *made* |
| **Parameters** | Path, label, kind, range, unit, step (from `/api/params`) | *made* |
| **Hooks and handles** | DSP: the public Rust items (`new`, `process`, `set`, `settings`, `meters`), the insert id, latency. Face: the exported functions and `data-*` hooks | *made* |
| **Build with it** | The Cargo line, a 10 line example that compiles, the build and test commands | example by hand, compiled in the test |
| **Reuse it** | As a crate, as an insert (Tap, WebAssembly), as a plugin (VST3 / CLAP), as a face; the licence | *made* |
| **Test** | `TEST.md` | kept |

- Pictures come from headless Chrome with the Tap blocked, in the Ward-Beck.ca look, so every run gives the same picture.
- Routes and parameters come from a test Tap, never from the live one, and hold no names, addresses or settings of a user.
- `node tools/module-readme.mjs --all --check` fails when a README is out of date. `npm run test:module-readme` tests the tool itself.
- A made part of another tool (`made:blocks`, the block diagrams) stays directly under the title.

## The work

| Issue | Job | Needs |
|---|---|---|
| Organizer | Keeps the standard, the order, the pilot, the review and the checklist of all repos | |
| 1 | Cards: `module.json` in every repo, the builder, the check in CI | |
| 2 | The board: one panel for every hold, the four keys, every look | 1 |
| 3 | Meters: IN and OUT on every board; `devices()` made right in the Tap | 1, 2 |
| 4 | Guides: the steps for every module | 1 |
| 5 | Repos: pictures, hooks, API, build and reuse in every README | 1, 2, 4 |

**Pilot first.** Five modules of five kinds go through all the jobs before the others start: **M462** (an insert with an
archive document), **M470F** (a console strip, its own engine), **M425** (a new module), **CLD** (no digit in its name then; M423C now) and
**RPC** (data, no audio). What the pilot teaches is written here; then the rest goes in batches of about ten repos.

## Done when

- `check-module-cards.mjs` finds every face, and no exception without a reason.
- A headless run holds the model number of every module in every view and gets the five boards in order, a guide, and working
  ARCHIVE (or `NEW MODULE`) and CODE keys; in all seven looks for the pilot, in two looks for the rest.
- With a test tone routed, IN and OUT move on each audio module; with nothing routed they rest and say so.
- `module-readme.mjs --check` passes in every module repo.
- The launch budgets in `docs/PERFORMANCE.md` do not move.
