# Test: XTM

## Automated test

Run these commands in this folder:

```sh
npm test                                   # node tools/modular-check.mjs
npx tsc --noEmit -p .                      # the types
npm run check:themes                       # the themes
node Rosetta.WBSps.ca/tools/check-rosetta.mjs   # the languages
npx vite build --outDir /tmp/build --emptyOutDir
node tools/module-test.mjs --all --no-rust --no-api --build /tmp/build --scratch /tmp/module-test
node tools/check-looks.mjs --dir /tmp/build   # the looks
```

The CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs the same checks on each push to `main`, except
`npm test`.

| Check | What it checks |
|---|---|
| `npm test` (`tools/modular-check.mjs`) | No module repository imports another module repository. A module face imports only the shell (`src/`). See [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) §4. |
| `npx tsc --noEmit -p .` | The types of `src/` and of each module face. |
| `npm run check:themes` | Each theme stays in its own file (`tools/check-themes.mjs`). |
| `check-rosetta.mjs` | The languages of the Rosetta Stone. |
| `vite build` | The page builds. |
| `tools/module-test.mjs --all` | For each module repository: its links, and its view in a headless browser (from its `test/module-test.json`). With the Tap, without `--no-rust --no-api`, it also runs the crates' `cargo test` and reads the API keys. |
| `tools/check-looks.mjs` | In a headless browser with no Tap: each control of each view is in the same place in each look as in wbs-ca (moved or resized at most 4 px). `tools/check-looks.allow.json` lists the meant differences, each with its reason. Also: LOSS OF SIGNAL is at least 4.5 : 1 in each look, and the side menus fit the same each time (`--check refit --reduced-motion`). |

## Test by hand

1. Run `npm run dev` and open the page. Make sure that the meter bridge and The Bucket show, with no error in the console.
2. Open each footer drop-up. Make sure that each bucket fits the window: ten modules across, with whole blank panels
   and no half modules.
3. Make the window narrow and high. Make sure that a bucket of ten shows as two rows of five.
4. Keep the pointer on a bucket key. Make sure that the key glows, the text card comes, and then the API card with a
   COPY CURL key under the pointer.
5. Hold INPUT 1 (or right-click it). Make sure that the picker shows. Select an input and make sure that the needles move.
6. Turn off the Tap. Make sure that the buckets show NO TAP and that the page shows no NO SOUND prompt.

Last test by hand: not recorded yet.
