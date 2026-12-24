# COMPANIONS: audit and business case

2026-12-24. Question: can the Ward-Beck Audio Tap use the plugin library of
[Bitfocus Companion](https://github.com/bitfocus/companion) with **no Companion**, only the mechanism that wraps and
reads the plugins?

**Answer: yes for device connections.** Built and tested: `apps/x-companions` in the Audio Tap, and the COMPANIONS rack
under PROTOCOLS.

## What the library is

| Measure | Value |
|---|---|
| Connection plugins in the catalogue | 947 (904 have a release to download) |
| Surface plugins (hardware that presses keys, such as [Behringer WING](https://github.com/bitfocus/companion-surface-behringer-wing)) | 22 (18 have a release) |
| Module API 1 / API 2, of the connections captured | 695–696 (77 %) / 209 (23 %) |
| Licence | MIT or ISC, except 7: 1 LGPL-3.0, 2 GPL-2.0, 4 GPL-3.0 |
| Size of the whole library, packed | 159 MB |

Every plugin and its authors: [INDEX.md](INDEX.md).

## How they are wrapped

| Plugin | What runs it | Companion code used |
|---|---|---|
| API 2 | Bitfocus's published [`@companion-module/host`](https://github.com/bitfocus/companion-module-base) 1.2.1 (MIT), called by our `wrapper.mjs` | the package only |
| API 1 | the plugin starts itself; our `manager.mjs` answers its JSON messages over Node's child-process channel | none |

The Tap's contract stays ours: `POST /api/companions` with `import`, `start`, `stop`, `remove`, `configure`, `action`,
`capture`, `status`.

## Code audit (random sample: 124 of the connections, newest release, read and not run)

| Finding | Plugins | Note |
|---|---|---|
| Checksum matched the catalogue | 124 | SHA-256 |
| Uses the network (UDP / TCP) | 124 / 115 | the bundled SDK contains both, so this does not tell plugins apart |
| Reads or writes files | 102 | also mostly the bundled SDK |
| Opens a listening port | 33 | |
| Can start other programs (`child_process`) | 18 | refused by our sandbox |
| `eval` / `new Function` | 7 | |
| Worker threads | 6 | refused |
| Native code | 2 | refused |
| Declares a runtime of Node 26 / 22 / 18 | 55 / 53 / 16 | we run the Node that is installed; tested on 24 |

This is a text scan, not a review: it finds what a plugin can reach for, not what it does.

## Proof

| Test | Result |
|---|---|
| Bitfocus `videolan-vlc` 2.7.2 (API 1), from the rack, against a stand-in VLC | `pl_play`, `pl_pause`, `pl_stop`, `pl_next` received |
| Bitfocus `generic-osc` 3.0.0 (API 2) | `/xtm/test 7` received over UDP |

No real device was used. Two plugins were run; the other 900 have not been.

## Value

| Gain | Cost or risk |
|---|---|
| About 900 device drivers without writing them | each one is third-party code that runs on the user's computer |
| The maintenance stays with their authors | Bitfocus can change the catalogue, the API or the terms; no terms for third-party use of the catalogue API were found |
| MIT wrapper, maintained by Bitfocus | it covers API 2 only; API 1 (77 %) depends on our own reading of the protocol |
| The same plugins a Companion user already knows | users may expect all of Companion: buttons, feedbacks, presets |

## Safety built in

- A plugin is imported only when the user asks, from the Bitfocus catalogue, and only when its SHA-256 matches.
- It runs in its own process under Node's permission model: it reads its own folder, writes nothing, starts no programs,
  workers or native code, and gets none of the Tap's environment.
- **The network is not restricted.** A hostile plugin could send data out.
- `/api/companions` accepts requests from the Tap's own computer only.

## Licences and credit

- The Tap ships no plugin. `install.sh --companions` or CAPTURE ALL downloads them from Bitfocus to the user's computer
  and writes `CREDITS.md` with every author, licence and source.
- Redistributing the library ourselves would need the licence texts, and the source of the 7 GPL / LGPL plugins.
- "Companion" and "Bitfocus" are their owner's names: say "runs plugins written for Companion", never that it is
  Companion or endorsed.

## Not done

- Surface plugins are captured but not run (their wrapper is `@companion-surface/host`, MIT).
- Feedbacks, presets, variables inside option text, shared UDP sockets, network discovery, custom config panels.
- One instance of each plugin.
- Windows installer option.

## Recommendation

1. Keep it optional and name it experimental.
2. Test and mark the plugins that matter to broadcast audio (mixers, routers, intercom) before promising them.
3. Before any commercial use of the catalogue, ask Bitfocus (william@bitfocus.io, from their licence file) about
   third-party use of their catalogue API.
4. Add surface support only if a surface is wanted, the WING first.
