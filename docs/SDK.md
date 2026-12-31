# SDK (software development kit): use the application, and make a module

This page has two parts:

1. Use the application from other software.
2. Make a module.

The module rules are in [MODULE-CONTRACT.md](MODULE-CONTRACT.md). The writing and code standard is in
[DOCUMENTATION.md](DOCUMENTATION.md). The facts here come from the code of 2026-12-24. **Draft**: the commands on
this page were not run for this page.

## The parts

| Part | What it is |
|---|---|
| XTM (Ward-Beck XTM console) | The web page. Its views are bays of modules. |
| Ward-Beck Audio Tap ("the Tap") | The program that does the audio work. It has an HTTP (HyperText Transfer Protocol) API (application programming interface) on port 8467. |
| Module repository `<Name>.WBSps.ca` | One module: its face (`web/`), and its Tap plugin (`rust/`) when it has one. |

In the paths below, `Ward-Beck-Audio-Tap/` is the
[Audio Tap repository](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap).

---

# Part 1: Use the application from other software

## 1.1 Start the Tap

[DEPLOY.md](DEPLOY.md) gives the steps for each system. The short form on Linux, from the unpacked release download:

```sh
bash install.sh
```

The install profiles are in `Ward-Beck-Audio-Tap/docs/INSTALL-PROFILES.md`.

## 1.2 Who can connect

- The Tap listens on `127.0.0.1:8467`. `WBS_PORT` changes the port. `WBS_BIND` changes the address. The
  `local` profile always uses `127.0.0.1`.
- The Tap has no password on this port.
- A program or a script sends no `Origin` header. The Tap accepts it.
- A web page can connect only when its origin is a Ward-Beck site or a page of this computer.
  `WBS_ALLOW_ORIGINS` adds origins.
- The `Host` header must name this computer. `WBS_ALLOW_HOSTS` adds names.
- A refused request gets status 403.

The rules are in `Ward-Beck-Audio-Tap/utils/common/src/guard.rs`.

## 1.3 Find what the Tap has

```sh
curl -s localhost:8467/api/version            # {tap_version, site}
curl -s localhost:8467/api/plugins            # each plugin: name, endpoints, devices
curl -s 'localhost:8467/api/plugins?plugin=faders'
```

- An endpoint is `{path, get, post}`.
- A device is `{id, label, kind, on, writes, reads, endpoints, extra}`.
- The XTM shows the API of a module on a card at its bucket key. The card has a **COPY CURL** key.
- Each module README gives its paths, bodies and replies.

## 1.4 Read and set parameters

A parameter is one control of the console. It has a stable path, for example `faders/3/level`. Use parameters when
you can: the Tap checks each value.

```sh
curl -s 'localhost:8467/api/params?module=midi'
curl -s 'localhost:8467/api/params?path=faders/3'
curl -s localhost:8467/api/params -d '{"path": "midi/bank", "value": 9}'
```

`GET /api/params`:

| Query | Meaning |
|---|---|
| `module=name` | Only the parameters of one plugin |
| `path=a,b` | Only the parameters below these paths |
| `since=rev` | Only the values that changed after revision `rev` |
| `limit=n&from=i` | Pages of max. 500. `more` is the next `from`, or null |

The reply is `{rev, since, count, modules, params, more}`. Each parameter is `{path, label, module, kind, min?, max?,
unit?, step?, options?, get?, set?, on_air, value, rev}`.

| `kind` | Value in `POST /api/params` |
|---|---|
| `bool` | `true` or `false` |
| `number` | A number. The Tap limits it to `min` … `max`. |
| `enum` | One of `options`. The Tap refuses other words. |
| `text` | A string |
| `action` | No value. Send `{path}` alone. |

The reply of the POST is `{path, value, answer}`.

**Caution:** `on_air: true` means that the control can take signal off air.

## 1.5 Call a module path directly

Send the body that the module README gives:

```sh
curl -s localhost:8467/api/midi                      # read
curl -s localhost:8467/api/midi -d '{"on": true}'    # act
```

A `GET` only reads. A `POST` acts.

## 1.6 See changes as they occur

One stream carries the replies of many `GET` paths. The Tap sends a reply only when it changes.

1. Open `GET /api/stream/flow?id=<your id>`. This is a Server-Sent Events stream.
2. Send `POST /api/stream/want` with `{"id": "<your id>", "want": ["/api/midi"], "every": {"/api/midi": 500}}`.
3. Read the events. Each event is `{p, s, t, b}`: path, status, content type, body.

- One list holds max. 128 paths. `every` is in milliseconds.
- A reply larger than 256 kibibytes comes without its body (`too_big: true`).

The Tap does work only while a client needs it. An API request starts the work again.

## 1.7 History and undo

- Send the header `X-WBS-Client: <name>` with each POST. The change log records this name.
- `GET /api/params/history?since=rev&path=…` gives `{rev, changes}`.
- `POST /api/params/undo` with `{"rev": n}` undoes one change. `{}` undoes your last change. `{"redo": true}` does it
  again.
- The log keeps 5 minutes, max. 1,000 changes.
- An undo gets 409 when the value changed again. An `on_air` change needs `"arm": true`.

## 1.8 Control protocols

The Tap also speaks these protocols. Each one serves the modules of the Tap. The install profile
(`Ward-Beck-Audio-Tap/linux/tap-ports.tsv`) sets which ports are open to the local network. Port changes and switches
are in the README of each module.

| Protocol | Default port | Repository |
|---|---|---|
| NMOS (Networked Media Open Specifications) IS-04 / IS-05 | 9012 | NMOS-IS-04, NMOS-IS-05 |
| NMOS IS-07 (tallies) | 9013 | NMOS-IS-07 |
| NMOS IS-12 (control) | 9014 | NMOS-IS-12 |
| Ember+ | 9000 | Ember-Plus |
| SMPTE (Society of Motion Picture and Television Engineers) ST 2138 | 9015 | SMPTE-ST2138 |
| RPC (remote procedure call): XML (Extensible Markup Language) and JSON (JavaScript Object Notation) | 9016 | RPC |
| OSC (Open Sound Control) | 9017 UDP and TCP | OSC |
| AES70 (Audio Engineering Society control standard) | 9018 | AES70 |
| SNMP (Simple Network Management Protocol), an install option | 161 | SNMP |
| MOS (Media Object Server) | 10540–10543 | MOS |

## 1.9 MIDI (Musical Instrument Digital Interface)

There are three MIDI functions. All are in the MIDI module repository.

| Function | What it does | API |
|---|---|---|
| MIDI 1.0 layer | WBS CC (control change) and Mackie HUI (Human User Interface) move the console. Port name `WBS XTM MIDI`. | `/api/midi`, `/api/midi/analyzer` |
| Bucket MIDI (**draft**) | Each module is one MIDI channel. Tap to Tap status. | `/api/midi/buckets` |
| MIDI 2.0 (**draft**) | Each module is one MIDI 2.0 device. | `/api/midi2`, `/api/midi2/log` |

**State on 2026-12-24:** Bucket MIDI and MIDI 2.0 are in a working copy of the MIDI repository. They are not
committed. They run on Linux only. They have unit tests. They were not tested for this page.

**State on 2026-12-25:** No Audio Tap serves `/api/midi2`. The page has no MIDI 2.0 tab, and FIND says that it is not
available yet. The text below tells the design.

### MIDI 2.0

The Tap uses MIDI-CI (MIDI Capability Inquiry) messages in System Exclusive. It does not use UMP (Universal MIDI
Packet).

- One ALSA (Advanced Linux Sound Architecture) sequencer client `WBS2 <identifier>` with one port, `MIDI 2.0`.
- One device for each module with parameters. Each device has its own MUID (MIDI Unique Identifier).
- Manufacturer identifier `7D`. This is the development identifier. Nothing is registered.
- Device identity: the family is the bucket number. The model is a number made from the module name.
- Profile identifier: `7D 00 00 <bucket number> 01`.
- A Tap joins other Taps automatically. It joins other devices only after `{"discover": true}`.

| Message | Sub-ID | The Tap |
|---|---|---|
| Discovery, Invalidate MUID | `70`, `71`, `7E` | Answers and sends |
| Profile Inquiry, Set Profile On / Off, reports | `20` … `25` | A module with its profile off takes no Set |
| Property Exchange Capabilities | `30`, `31` | Answers |
| Get, Set, Subscription | `34` … `39` | See the resources below |

| Resource | Get | Set |
|---|---|---|
| `ResourceList` | The list of resources | No |
| `DeviceInfo` | `manufacturer`, `family` (bucket), `model` (module), `version` | No |
| `State` | `{"bucket", "module", "parameters": {path: value}}` | `{"parameters": {path: value}}`. A part of the list is permitted. A client can subscribe. |

API:

- `GET /api/midi2` gives `{running, control, own, heard}`.
- `GET /api/midi2/log?since=n` gives `{next, rows: [{count, way, text}]}`.
- `POST /api/midi2` takes `{"discover": true}`, `{"control": true | false}` or `{"send": "F0 7E … F7"}`.
  `control: false` stops all changes from MIDI 2.0.

A MIDI 2.0 Set does not ask for ARM, also for an `on_air` parameter.

---

# Part 2: Make a module

Read [MODULE-CONTRACT.md](MODULE-CONTRACT.md) first. Copy the nearest module repository as your start.

## 2.1 The files

```
<Name>.WBSps.ca/
├── module.json              the card of each face
├── web/                     the face (TypeScript and CSS (Cascading Style Sheets))
├── rust/                    the Tap plugin (only when the module needs the Tap)
│   ├── Cargo.toml, build.rs
│   ├── src/                 lib.rs, plugin.rs, types.rs, body.rs, api_tests.rs
│   ├── schema/              <name>.schema.json, <name>-post.schema.json
│   └── examples/use_it.rs
├── midi/                    profile.json, README.md (generated)
├── test/                    module-test.json, golden/<view>.json
├── docs/                    front.png, bucket.png, pcb.png
└── README.md, TEST.md, LICENSE, NOTICE
```

## 2.2 The card: `module.json`

`{"modules": [ card, … ]}`, one card for each face.

| Key | Holds |
|---|---|
| `model` | The model number on the face, or null |
| `name`, `foot`, `does` | Name; foot text when one model has more than one face; a few words |
| `view` | The XTM view that shows it |
| `archive`, `from` | The source module in the archive, or null |
| `core` | `{repo, path, crate}`: the code that does the work |
| `engine` | `{plugin, device}`: the entry of `GET /api/plugins`, or null |
| `io` | `{in, out}`: `audio`, `data` or `none` |
| `guide` | 3 to 7 steps. Each step has max. 8 words and starts with a verb. |

The full rules are in the top comment of `tools/build-module-cards.mjs` and `tools/check-module-cards.mjs`.

## 2.3 The face

- Write the markup of [MODULE-CONTRACT.md](MODULE-CONTRACT.md#markup). Use `src/modules/wbs-module.ts`.
- Get the Tap address from `tapBase()` (`src/core/tap-base.ts`). Do not write `localhost:8467`.
- Read the Tap only while the face shows. Send a POST only after a user action.
- Import only the XTM `src/` libraries. Do not import the `web/` folder of another module.

## 2.4 The plugin

The contract is the crate `wbs-plugin` (`Ward-Beck-Audio-Tap/plugin/src/lib.rs`).

| `Plugin` method | Use |
|---|---|
| `name` | The short name. Required. |
| `get`, `post` | Your `/api/…` paths. Return `None` for a path that is not yours. |
| `post_bytes`, `egress` | Audio from and to a page |
| `start`, `boot`, `check` | Start work; start text; self-test for `--check` |
| `devices` | Each device with the flows that it `writes` and `reads` |
| `endpoints` | Write `wbs_plugin::endpoints!();` |
| `quiet_post` | A POST that is only a report |

The smallest form:

```rust
use wbs_plugin::{json_reply, Plugin, RouteResult};

struct Example;

impl Plugin for Example {
    wbs_plugin::endpoints!();
    fn name(&self) -> &'static str {
        "example"
    }
    fn get(&self, path: &str, _query: &str) -> Option<RouteResult> {
        (path == "/api/example").then(|| Ok(json_reply(&serde_json::json!({"on": false}))))
    }
}

pub fn plug() {
    wbs_plugin::register(&Example);
}
```

`build.rs` is `fn main() { wbs_plugin_build::endpoints(); }`. It reads the paths from the source. Thus write each
path as a string literal.

Declare each control as a parameter in `plug()`:

```rust
use wbs_plugin::params::{self, Param};

params::declare(vec![Param::boolean("example", "example/on", "EXAMPLE · ON")
    .read("/api/example", "/on")
    .write("/api/example", r#"{"on": $v}"#)]);
```

- `read` is a `GET` path and a JSON pointer into its reply.
- `write` is a `POST` path and a body. `$v` is the value.
- Add `.on_air()` when the control can take signal off air.
- A declared parameter goes to the API, LOGIC, IS-07, IS-12, ST 2138, Ember+ and OSC with no more work.

A plugin does not depend on another plugin. Ask another application through `wbs_plugin::services`.

## 2.5 Add the module to the Tap

1. Add the repository as the submodule `modules/<Name>.WBSps.ca`.
2. In `Cargo.toml`, add the crate to `members` and to `[workspace.dependencies]`.
3. In `host/Cargo.toml`, add the optional dependency. Add it to the feature `plugins`.
4. In `host/racks.toml`, name the process of the plugin. A crate with no line goes into the first process.

`host/build.rs` calls `plug()` of each plugin. Do not change the host source.

## 2.6 Add the face to the XTM

1. Add the repository as a submodule in the XTM root.
2. Mount the face in its view. A new view needs a `LowerUnitMode` and a `STAGES` entry
   (`src/app/lower-unit-switcher.ts`).
3. Run `node tools/build-module-cards.mjs`.

## 2.7 Typed schemas

The Rust structs are the only definition of a reply and a body. The five steps are in
[MODULE-CONTRACT.md](MODULE-CONTRACT.md#typed-api-one-state-schema-from-rust-to-the-face-xtm-22).

```sh
WBS_SCHEMA_BLESS=1 cargo test -p <crate> schema_is_current    # in the Tap: write the schemas
node tools/gen-types.mjs                                      # in the XTM: write web/api-types.ts
node tools/gen-types.mjs --check
```

## 2.8 MIDI 2.0 profile

`midi/profile.json` and `midi/README.md` are generated. Do not edit them by hand. The generator is
`midi2_profiles.py` of [WBSps.ca-Site-building-tools](https://github.com/WardBeckSystems/WBSps.ca-Site-building-tools), the
`PRIVATE - SITE BUILDING TOOLS` folder of the WBSps.ca workspace. It reads `module.json` and `GET /api/params` of a running Tap.

```sh
python3 "PRIVATE - SITE BUILDING TOOLS/midi2_profiles.py" --dry-run
python3 "PRIVATE - SITE BUILDING TOOLS/midi2_profiles.py"
```

A profile holds, for each plugin of the card: `bucket`, `bucket_identifier`, `profile_identifier`, `resources`, and
the parameter paths with their kind and range. The profile is a **draft**.

A new plugin needs a bucket. The bucket table is in three places. Keep them the same:

- `midi2_profiles.py` of the site building tools (`PLUGIN_BUCKETS`)
- `rust/src/bucket_midi.rs` of the MIDI module (`bucket_of`)
- `rust/src/midi2_node.rs` of the MIDI module (the list of bucket names)

A plugin that is not in the table goes into CONTROL (`x-…` plugins: MXL (Media eXchange Layer)).

## 2.9 Test

| Command | Where | What it checks |
|---|---|---|
| `cargo test -p <crate>`, `cargo clippy -p <crate>` | Tap | The plugin and its schemas |
| `node tools/module-test.mjs <Name>.WBSps.ca` | XTM | Links, crates, the views in a headless browser, API keys |
| `node tools/module-test.mjs <Name>.WBSps.ca --golden` | XTM | The face against `test/golden/` |
| `npx tsc --noEmit -p .` | XTM | The types |
| `npm run test:modular` | XTM | No face imports another face |
| `npm run test:module-cards` | XTM | The cards and guides |
| `node tools/module-revisions.mjs --check` | XTM | Each module has the revision of its files. After a change it fails until the next deploy, which gives the revision |

`module-test.mjs` blocks the Tap in its browser. Its `api` check reads a running Tap with `GET` only.
To test from a clone of the module alone, and for the report format, read [Test a module](#test-a-module).
`TEST.md` gives the command and a procedure by hand.

## Test a module

This section is for the author of a module, inside or outside Ward-Beck Systems. A module repository holds its
sources, its tests (`test/module-test.json`), its stored faces (`test/golden/`), what it takes from outside
(`module-interface.json`) and its test results (`test/results/`).

### From a clone of the module alone

Needs: Node 24, git, Chrome or Chromium (`CHROME` names another), and `cargo` for a Rust crate.

```sh
git clone https://github.com/WardBeckSystems/<repository>.git module
cd module
node test/run.mjs
```

The command fetches the shell (this repository) at the commit in `module-interface.json`, one time, into
`~/.cache/xtm-shell/` (about 800 MB (megabytes); the first run takes a few minutes, later runs under one). It puts your clone in the place of the module,
builds, tests, and writes `test/results/` in your clone. Exit 0: no check failed. Read `test/results/RESULTS.md`:
a check that did not run says SKIPPED, with the reason. SKIPPED is not a pass.

- A Rust crate that Cargo can build by itself (no `workspace = true` key) is tested from the clone. A crate that uses
  the Audio Tap workspace is SKIPPED here: it is tested in the Audio Tap.
- The API (application programming interface) checks need a running Tap. They are SKIPPED.
- The built-in link check reads relative paths only.
- A meant change of a face: `node test/run.mjs --bless`, then commit `test/golden/`.
- The shell is one program: the build holds every module's face, not only yours. A new module that the shell does not
  list yet cannot be tested this way; add it to the shell first (2.6).

In a checkout of this repository, the same tests are
`node tools/module-test.mjs <repository> --golden --write-results`.

### `module-interface.json` (format 1, interface version 1)

What the module takes from outside its own folder. `node tools/module-interface.mjs --write <repository>` makes it;
`--check` fails when the module takes something that it does not declare; `--audit` lists every module.

| Key | What it holds |
|---|---|
| `format`, `interfaceVersion` | The version of this file, and of what the shell gives a module |
| `path` | The module's folder in the shell |
| `shell.repository`, `shell.commit` | The one shared dependency: the shell and its test tools, at one commit |
| `takes.shell` | The files of the shell that the module imports, and the shell's check scripts that it names |
| `takes.otherModules` | Imports of other modules. Aim: none |
| `takes.packages`, `takes.gitCrates`, `takes.audioTapWorkspace` | npm packages, Rust crates from git, crates of the Audio Tap workspace |
| `takes.outside` | Paths outside the shell's checkout. Aim: none |
| `selfContained`, `notYet` | True when the module imports no other module, needs no Tap workspace and has tests; if not, why |

To use a newer shell, change `shell.commit`, run the tests and commit both.

### The test report (format 1)

`test/results/proof.json` is written only by a real run; `test/results/RESULTS.md` is the same for a person.
Do not edit them. Commit them.

```json
{ "format": 1,
  "units": { "face": { "status": "pass", "date": "…", "fingerprint": "…", "shellCommit": "…", "moduleCommit": "…",
                       "tools": { "node": "24.11", "chrome": "…", "vite": "…" }, "dependencies": "<name of a set>" } },
  "sets": { "<name of a set>": ["index.html", "src/…", "Trim.WBSps.ca/web/index.ts"] } }
```

| Unit | What it is | Reused by a deploy |
|---|---|---|
| `face` | The module's views in a headless page, and their stored faces | Yes |
| `look <check> <look> <view>` | The view in one look (`tools/check-looks.mjs`) | Yes |
| `cards <look> <view>` | The module cards of the view (`tools/check-module-cards.mjs`) | Yes |
| `links`, `rust`, `checks`, `api`, `golden`, `tests` | Recorded as they ran | No |

`status` is `pass`, `fail` or `skipped`. `fingerprint` is one SHA-256 over the check's tools and the files in the
unit's set: the files that the page loaded, found from the build. A deploy reuses a unit only when its status is
`pass` and the fingerprint of today's files is the same. It never reuses a failure. `deploy.py --full` reuses nothing.
A record changes only when its fingerprint or its result changes. `test/results/` is in no set, so a committed report
does not change its own fingerprint.

A deploy keeps its results in `~/.local/state/xtm-proofs/` (no clean-up removes them). After its checks,
`tools/deploy-xtm.sh` runs `tools/publish-results.mjs`: each new or changed result goes into the module's
`test/results/`, in one commit of those files only, pushed to its default branch, never forced. The XTM pointer moves
only when the module was at that branch's tip. A refused push is printed and does not fail the deploy. An unchanged
result writes nothing. `node tools/publish-results.mjs --dry-run` says what it would do.

### CI (continuous integration)

Copy [templates/module-run.mjs](templates/module-run.mjs) to `test/run.mjs` and
[templates/module-test.yml](templates/module-test.yml) to `.github/workflows/module-test.yml`. CI keeps the report as an
artifact; it commits nothing.

## 2.10 Documents

Write `README.md` and `TEST.md` to [DOCUMENTATION.md](DOCUMENTATION.md). `tools/module-readme.mjs <Name>` writes the
parts of the README between the `<!-- made:… -->` marks.

## 2.11 Build and deploy

| What | Command | Where |
|---|---|---|
| Tap | `cargo build --release`, then `linux/install.sh` | Tap |
| XTM page | `npm ci`, then `npm run build` | XTM |
| One-file Tap page | `npm run build:tap` | XTM |
| Publish the XTM site | `./deploy.sh` (the owner only; it needs the server account) | XTM |

For all build, install and deploy steps, read [DEPLOY.md](DEPLOY.md).

A change to a module needs two submodule pointers: one in the XTM and one in the Tap.

## Plugins from other people (Bucket Builder SDK)

The repository `Bucket-Builder-SDK.WBSps.ca` is a separate **draft**. Its gateway controls a plugin over one
WebSocket. Its README states that the XTM and the Tap do not connect to it yet.
