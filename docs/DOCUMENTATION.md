# Documentation and modularity standard

The whole console, control by control: [REFERENCE.md](REFERENCE.md) (in the app: DOCUMENTATION ▸ REFERENCE). After a change to a face, a key or a storage name, run `npx vite build && node tools/build-reference.mjs`; `npm run check:reference` tells when a storage key or a Tap address is missing.

This standard applies to every Ward-Beck repository: the XTM, the Tap, Plugin-Core and each module repository
(`<Name>.WBSps.ca`). Write all comments and documents in ASD-STE100 Simplified Technical English (STE).

To use the application from other software, or to make a module: [SDK.md](SDK.md) (software development kit).
The module rules: [MODULE-CONTRACT.md](MODULE-CONTRACT.md).

## 1. Write in STE

| Rule | Do | Do not |
|---|---|---|
| One topic in each sentence | "The receiver writes the frame into the ring." | "The receiver writes the frame into the ring and, when the format changes, which happens…" |
| Sentence length | Max. 20 words for an instruction, max. 25 words for a description | Long sentences with many clauses |
| Active voice | "The Tap opens the device." | "The device is opened by the Tap." |
| Present tense, simple verbs | "This function sends the block." | "This function will be sending the block." |
| One word, one meaning | Use the same term each time (*flow*, *ring*, *module*, *plugin*, *face*) | *flow* in one line, *stream* in the next, for the same thing |
| Articles | "Set the level of the channel." | "Set level of channel." |
| Instructions start with a verb | "Install the NDI runtime." | "The NDI runtime should be installed." |
| No idioms, no jokes, no filler | "This value is 0 when no device is found." | "Basically this just kind of zeroes out." |
| Units and numbers | "48 kHz", "−20 dBFS", "100 ms" | "48k-ish", "a short time" |
| Lists | One item = one fact, in a list | Facts in a long paragraph |

Keep these as they are: code, paths, API paths, crate and file names, model numbers, product names, the user's words
in quotation marks (with their date). A quotation keeps the user's spelling, typos included.

## 2. Every function has a WHY

Each function, method, type and module (file) has a doc comment. The comment has two parts:

1. **What** – one sentence: what it does.
2. **Why** – one or two sentences: why the system needs it. Give the problem that it solves, the user request
   (quote and date if known) or the part that calls it.

Add these when they apply: inputs and outputs that are not clear from the types, units, errors, side effects
(files, network, threads, audio), and limits (for example, "Linux only").

Rust:

```rust
/// Writes one NDI audio frame into the receiver's MXL flow.
///
/// Why: the MXL pool is the only path from a receiver to the router and the meters. Without this
/// write, NDI audio cannot reach any other module.
fn write_frame(&mut self, frame: &Audio) { … }
```

TypeScript:

```ts
/**
 * Polls GET /api/ndi each 100 ms while the NDI rack shows.
 *
 * Why: the face must show the senders' and receivers' state and levels. The poll stops when the rack
 * is hidden, so that hidden views do not load the Tap ("lazy off screen").
 */
```

**Short form.** A constant, a trait-impl method or a small item can use one line: `/// What. Why: …`.

**Fields.** A struct field or an interface member gets a comment only when its meaning, unit or limit is not clear
from its name and type. Fields that mirror a C or wire structure need no comment.

A file starts with a module comment: what the file holds, why it is a separate file, and which files use it. The
crate root (`lib.rs`) and the face's entry (`web/index.ts`) give the user request instead of "why it is a separate
file".

Inline comments explain a decision that the code cannot show (a limit, an order, a workaround). They do not repeat
the code.

## 3. Every repository has these files

| File | Contents |
|---|---|
| `README.md` | What the module is, where it shows in the XTM, each control on its face, its API (`GET`/`POST` paths and fields), its files, its licence |
| `TEST.md` | The automated test command, what it checks, a short procedure for a test by hand, and a "Last test by hand" line (date, what was checked, result) |
| `test/module-test.json` | The view, the selectors, the crates and the API keys that `tools/module-test.mjs` checks |
| `test/golden/<view>.json` | The snapshot of each view's modules that `tools/module-test.mjs --golden` compares (`--bless` writes it) |
| `module.json` | The card of each face ([SDK.md](SDK.md) §2.2) |
| `manual.json` | The manual of each module: the README and the help in the console are made from it ([MODULE-PCB.md](MODULE-PCB.md)) |
| `midi/profile.json`, `midi/README.md` | The MIDI (Musical Instrument Digital Interface) 2.0 profile. Generated: do not edit by hand |
| `LICENSE`, `NOTICE` | Apache 2.0, © 2016 Tony Kuzub, contributor and maintainer |

The README has a **Files** table: each source file and its one job.

## 4. Modularity

1. **A repository stands alone.** A module's face (`web/`) and plugin (`rust/`) import only the shell:
   - TypeScript: the XTM `src/` libraries (`src/modules/*`, `src/views/xtm/lib/*`, `src/app/api-hover`, and
     `src/meters/*`, the shell's re-exports of the shared meters).
     A face does not import another module's `web/`.
   - Rust: `wbs-plugin`, `utils/*` (`wbs-mxl`, `wbs-rackio`, `wbs-common`, `wbs-log` …) and the module's own
     library crates. A plugin does not depend on another plugin.
   - Shared code goes into a shell library, not into a module that another module then imports.
2. **One job in each file.** Split by job, not by type: a file that does two jobs is split into two files; one
   job with several small types stays one file. Each file has a small public API
   (only what other files use is `pub` / `export`). A file over approx. 600 lines is a sign that it does too much.
3. **Tests enforce it.**
   - Rust: `host/tests/modular.rs` (no plugin depends on another plugin).
   - TypeScript: `tools/modular-check.mjs` (no module `web/` imports another module's `web/`).
   - An exception is a written list in the test, with the reason.

## 5. How to apply it to a repository

Do not change behaviour. A rename, a move or a split keeps the public API. A defect found during the edit goes into
an issue in the repository, not into the same commit.


1. Read the whole repository first.
2. Rewrite every comment in STE. Keep the facts and the user quotations. Add the WHY to each function.
3. Split files that do more than one job. Keep the public API and the behaviour the same.
4. Update `README.md` and `TEST.md` to this standard.
5. Build and test: `cargo test -p <crate>` and `cargo clippy -p <crate>`; `npx tsc --noEmit -p .` in the XTM.
6. Commit only the files of that repository, with `git commit -- <paths>`.
