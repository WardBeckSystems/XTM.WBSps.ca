# Test: XTM

## Before you start

- Install Node.js 24 and clone with `--recurse-submodules`. Then run `npm ci`.
- The module tests use `qc_links.py` and `screenshot.mjs` from `../tools/` (a private repository) and Google Chrome or
  Chromium.

## Automated test

Run these commands in this folder:

```sh
npm test                                   # test:units, then test:module-cards
node tools/gen-types.mjs --check           # the API types
npx tsc --noEmit -p .                      # the TypeScript types
npm run check:themes                       # the themes
node Rosetta.WBSps.ca/tools/check-rosetta.mjs   # the languages
npm run check:reference                    # storage keys and Tap addresses in docs/REFERENCE.md
npx vite build --outDir /tmp/build --emptyOutDir
node tools/module-test.mjs --all --no-rust --no-api --golden --build /tmp/build --scratch /tmp/module-test
node tools/check-looks.mjs --dir /tmp/build
npm run test:module-pcb -- --dir /tmp/build --looks wbs-ca
npm run test:built-console -- --dir /tmp/build     # trimmers, footer logos, two tabs, in a real browser
npm run test:drive-load -- --dir /tmp/build        # the files from Google Drive, and the site's own copy when Drive fails
```

| Check | What it checks |
|---|---|
| `npm run test:units` | The list of unit checks in [package.json](package.json), for example the module imports, meter maths and layout. |
| `node tools/check-download-links.mjs --online` | Each download link of the pages and documents answers 200. Run it before a deploy. `test:units` checks only the names. |
| `npm run test:module-cards` | Each module face has a card, and each guide obeys its rule. |
| `gen-types.mjs --check` | The TypeScript API types agree with the Rust JSON (JavaScript Object Notation) schemas. |
| `tsc --noEmit` | The types of `src/` and of each module face. |
| `check:themes` | Each theme stays in its own file. |
| `check-rosetta.mjs` | The languages of the Rosetta Stone. |
| `check:reference` | No storage key or Tap address is missing from the reference. CI does not run it. |
| `vite build` | The page builds. |
| `module-test.mjs` | For each module repository: its links, and its views in a headless browser. `--golden` compares the faces with their snapshots. Without `--no-rust --no-api`, it also runs `cargo test` in the Audio Tap checkout and reads the API of a running Tap. |
| `check-looks.mjs` | Each control is in the same place in each look. [tools/check-looks.allow.json](tools/check-looks.allow.json) lists the permitted differences. |
| `test:module-pcb` | The circuit board of each module. |
| `test:built-console` | What only a real browser can tell. One part: no footer logo changes a meter or a language that the operator chose. |
| `test:drive-load` | A real browser takes the files of a build from a stand-in for Google Drive and checks each one. When the stand-in refuses, gives a wrong file, is blocked or gives no answer, the console still loads from the site, and SETTINGS says why. |
| `test:crawler-files` | `robots.txt`, `sitemap.xml`, `llms.txt` and the head of the page: what a search engine reads, and the links to the archive. In `test:units`. |

`deploy.py` stores each pass of the module views, the looks and the module cards, and does not run one again while the
files that its page loaded are unchanged (`tools/proofs.mjs`, [docs/SDK.md](docs/SDK.md#test-a-module)). `--full` runs
all of them.

The CI (continuous integration) file [.github/workflows/ci.yml](.github/workflows/ci.yml) runs on each push to
`main` and on each pull request. It also checks the set labels, the MONITORING key, missing input, the waiting bucket
and the launch performance. `deploy.py` runs these checks on the deploy computer
([docs/DEPLOY.md](docs/DEPLOY.md)).

No test in this repository checks the MIDI 2.0 profiles against the code. The Rust engines have their tests in the
[Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap). To test a program that uses the API, read
[docs/SDK.md](docs/SDK.md).

## Test by hand

1. Run `npm run dev` and open the address that it prints. Make sure that the meter bridge and The Bucket show, with no error in the console.
2. Open each footer drop-up. Make sure that each bucket fits the window: ten units across, with whole blank panels
   and no half modules.
3. Make the window narrow and high. Make sure that a bucket of ten shows as two rows of five.
4. Keep the pointer on a bucket key. Make sure that the key glows, the text card comes, and then the API card with a
   COPY CURL key under the pointer.
5. Hold INPUT 1 (or right-click it). Make sure that the picker shows. Select an input and make sure that the needles move.
6. Turn off the Tap. Make sure that the buckets show NO TAP and that the page shows no NO SOUND prompt.
7. DARK (#448; `node tools/check-screen-dark.mjs` cannot prove real touches). On a touch screen press DARK, then
   tap where ON and a fader are, twenty times: CHANGES must stay empty. Repeat in Chrome, Firefox and Safari, with
   the full screen refused, and on two screens with a hold of DARK. Leave sound, a recording, an automation pass and a
   tone running dark for ten minutes: all go on. Stop the Tap while dark: one small red lamp. Try a screen reader
   (SHOW THE SCREEN).
8. The meter bridge (#454). Fill the cup, open PRESERVATIONALISTS. Give each of two monitors a bridge with different
   parts (`+ BRIDGE`, a `+`, a part); SAVE, reload, OPEN the console: both bridges are there. Press SHOW and ACTIVE:
   each bridge runs on its own monitor. PUBLISH, open the link on a computer with one screen: the folded window shows
   each monitor with its bridge. Open a link from before: unchanged. Unplug a screen and press SCAN once: the monitor
   stays, with a line that says what is not here; plug it in and press SCAN. Try a phone and every look. Open three
   windows with four meters each and watch the processor load.
9. A and B of an equaliser (#445; needs a Tap with the pairs). Put a low tone, then speech, then music through an
   M462B with a strong boost on A and a strong cut on B. Press the A / B key slowly, then fast: no click. Check each of
   the ten equaliser faces in each look: the key is on the panel and covers nothing. On the circuit board press COPY
   once (nothing happens), twice (A and B are the same). STORE a snapshot, change both settings, RECALL, UNDO RECALL.
   Recall 24 channels at once and watch the processor load. Try touch and the keyboard.

Last test by hand: not recorded yet.
