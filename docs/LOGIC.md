# LOGIC — design research (2026-12-10)

A **LOGIC** section in the XTM: a Scratch-style block canvas where the user can **see** the logic behind every key,
lamp and API call, and **change** it: flip a tally, loop, latch, delay, map a fader to a MIDI CC, turn an IS-07 event
into a key press, or an IS-12 property into a lamp.

Status (2026-12-10): **built.** The programs run in the **Tap** (`Ward-Beck-Audio-Tap/apps/logic`, `GET / POST
/api/logic`), so they keep working with every browser closed; the XTM view (`src/modules/logic/`, footer key LOGIC,
`#logic`) is the editor and viewer. Built: the canvas (Blockly 13, `zelos`), the basic blocks of §4.1, the generated
palette of §4.2 (every tally by group, TALLY IN and the WILD IS-07 senders, this Tap's `/api` paths, every IS-12 device
opened to its properties, PARAMETERS: any value of any GET path by JSON pointer, each with a MIDI out / MIDI in pair,
the Tap's MIDI ports), OFF / SIMULATE / ARMED / PANIC, MIDI LEARN, MIDI OUT for a whole tally group, the §10 examples
(GENERATE). Events: start, every, tally, MIDI, IS-07 (TALLY IN / WILD), IS-12 property, any API value. Writes: my
tallies (IS-07 sources `logic/<program>/<name>`), POST any path, IS-12 set, MIDI out. MIDI in and out are the Tap's
(midir: ALSA / CoreMIDI / WinMM). LOGIC is itself an IS-12 device (`logic`, block `/api/logic`): an IS-12 controller
with CONTROL on can arm, fire or panic it. Tested against a dry-run Tap: BLINK toggles its IS-07 tally; SIMULATE
writes nothing; MIDI out → Midi Through → MIDI in → tally; MIDI LEARN; an API value → MIDI CC → back in; TALLY IN
subscribed to an IS-07 source on the node fires a program both ways; an IS-12 property fires a program; a loop that
never ends is stopped; PANIC. **Not yet:** the one parameter registry of §5 (#28) — PARAMETERS reads values straight
from the GET answers meanwhile. Programs, mode and log are in `logic.json` beside the Tap's log; an ARMED program
stays ARMED across a restart.

| File | What |
|---|---|
| Tap `apps/logic/src/lib.rs` | the engine: store (`logic.json`), tick, events, values, statements, limits (1,000 steps, 200 deep), SIMULATE / ARMED, `/api/logic` |
| Tap `apps/logic/src/midi.rs` | MIDI in (every port) / out (one port or `*`), parse / build CC and notes |
| `src/modules/logic/inventory.ts` | tallies (`/api/is07`, deltas), WILD, IS-12 devices and objects, PARAMETERS (`readParams`); Tap address `localStorage xtm.logic.tap` (tests) |
| `src/modules/logic/blocks.ts` | block definitions, theme (Scratch hues, the theme's bay / plate / ink), palette and the generated categories |
| `src/modules/logic/engine.ts` | the link to the Tap's engine: programs, save (debounced), modes, PANIC, LEARN, log and fired blocks as deltas |
| `src/modules/logic/examples.ts` | MIC LIVE, a flow LOST, BLINK, COUNT IN, MIDI TALK, MIDI for a tally group |
| `src/modules/logic/index.ts` | the view: program keys, modes, PANIC, NAME, DELETE (asks), the canvas, status and log; Blockly loaded on first show |

---

## 1. What already exists (the parts LOGIC stands on)

| Piece | Where | What it gives LOGIC |
|---|---|---|
| **IS-07 tallies** | `NMOS-IS-07.WBSps.ca/web/tally.ts` (XTM), `…/rust/src/lib.rs` (Tap, `/api/is07`, node :9013) | Every lamp and latching key as a path → value. **6,173 live tallies** in 45 groups today, all boolean; 6,014 reported by the XTM, 159 by the Tap (`tap/sig/<flow>`: signal present). Sent as IS-07 events over WebSocket and MQTT. TALLY IN subscribes to one outside IS-07 source; WILD lists every IS-07 sender heard. |
| **IS-12 devices** | `NMOS-IS-12.WBSps.ca/rust/src/{model,server,controller}.rs` (`/api/is12`, node :9014) | One IS-12 device per Tap module (**39 today**), one `WbsApiEndpoint` worker per `/api` path (**78 blocks**: 37 get+post, 23 get-only, 18 post-only). Controller side: walks any IS-12 device heard, reads, subscribes, sets, invokes. Writes gated by CONTROL (on by default; a saved off stays off). |
| **The API card** | `src/app/api-hover.ts` (`ApiTarget`, `registerApiHover`, 17 resolvers) | Per control: module, control, value, range, `POST path` + body, the GET that reads it back. This is already "the logic of the command", one control at a time. |
| **MIDI layer** | `MIDI.WBSps.ca` (Tap plugin `wbs-midi`, `/api/midi`, `/api/midi/analyzer`; face in CONTROL ▸ MIDI) | MIDI in the Tap (2026-12-12): WBS CC map and Mackie HUI, **for the FADERS bucket** (24 channels × 11 controls, a bank of 16 or 8 at a time), its own ports `WBS XTM MIDI`, no echo back to the sender; the MIDI ANALYZER keeps five minutes of every message on every port. |
| **OSC** | `OSC.WBSps.ca` (Tap plugin `wbs-osc`, UDP and TCP :9017, `/api/osc`, `/api/osc/monitor`; face in CONTROL ▸ OSC) | Open Sound Control (2026-12-17), one more protocol of the tree: every parameter at `/` + its path, read with no argument, set with one, `/wbs/subscribe` for its changes; patterns (`/faders/*/on`, `//level`), bundles with time tags, OSCQuery. |
| **Statebase** | `Statebase.WBSps.ca`, `src/state/statebase.ts` (`/api/statebase`) | Names and picks held once in the Tap, `?since=rev` deltas. |
| **Signal paths** | Tap `plugin/src/path.rs` (`Hop`, `a=x-wbs-control`) | Every flow's chain of processes, each with the API path that controls it. |

### What is missing

1. **One parameter registry.** The three lists above describe the same controls three ways: tallies are scraped from
   the DOM and are booleans only; IS-12 exposes whole `/api` paths, not their fields; the API card knows fields but
   only for the 17 buckets that register a resolver, and only while the control is on screen.
2. **Clean names.** Scraped tally paths carry CSS and truncation noise: `router/Crosspoint matrix rack 1/RECT 10`,
   `coms/INTERCOM crosspoints, th/1 KHZ TO AUX 1`, `discovery/ABB-1 Audio Bit Buddy &/RAV`,
   `ifb/IFB 1 Headphone Interrup/OPEN0`. A tally only exists after its view has been drawn once.
3. **MIDI beyond the faders**, and MIDI with the page closed.
4. **Somewhere for logic to run when no page is open.** Today every rule lives in a page; a closed tab does nothing.

---

## 2. The idea in one picture

```
            ┌─────────────── XTM: LOGIC canvas (Blockly, Scratch look) ───────────────┐
 user ────► │  palette (generated)        workspace                     SIMULATE / ARM │
            │  ▸ EVENTS  ▸ LOGIC  ▸ TALLY  ▸ API  ▸ IS-07  ▸ IS-12  ▸ MIDI  ▸ TIME      │
            └──────────────┬──────────────────────────────────────────────────────────┘
                           │ program = JSON (Blockly serialisation), saved in the Tap
                           ▼
            ┌──────────── Tap: apps/logic (Rust) ──────────────────────────────────────┐
            │ parameter registry ◄── every module declares its parameters               │
            │ event bus: tally / parameter change, IS-07 in, IS-12 notify, MIDI in, time │
            │ interpreter: runs each ARMED program on events, tick-limited, no echo       │
            │ outputs: set parameter (= the module's own POST), new IS-07 source,         │
            │          IS-12 set / invoke, MIDI out, dot alarm, statebase                 │
            └───────────────────────────────────────────────────────────────────────────┘
```

- **The canvas is a face; the logic runs in the Tap.** Same rule as everything else (lazy off screen, the Tap holds
  state): a program keeps working with every browser closed, and the canvas only shows it.
- **Blocks are generated, not hand-written.** The palette is built from the parameter registry, the IS-07 tallies,
  the IS-12 devices heard and the MIDI ports, so a new module or a new device on the network brings its blocks with it.

---

## 3. The block editor: Blockly, Scratch look

| Option | Licence | Fit |
|---|---|---|
| **Blockly** (core library) | Apache-2.0, unchanged after its move from Google to the Raspberry Pi Foundation on 2025-11-10 | **Chosen.** Custom blocks in JSON, JSON save/load, toolbox can be rebuilt at run time (dynamic categories), themes, and the **`zelos` renderer**: the Scratch look (round hats, notches, C-shaped loops) without Scratch's code. |
| Scratch editor (`scratch-gui` / `scratch-blocks` / `scratch-vm`) | Scratch Foundation is moving the editor to **AGPL-3.0** | Rejected: AGPL would reach the XTM, and scratch-vm is built around sprites and a stage, not a plant. |
| Node-RED style flow graph (Rete.js, LiteGraph) | MIT | Good for wiring dataflow, but not "what the kids use in science class"; harder to read as sentences. Keep as a possible second view of the same program. |

**The Scratch feel, kept:**
- Hat blocks start a script (`when … `), stack blocks do things, C-blocks loop, round reporters give values,
  hexagonal predicates give true/false.
- Colour by category, from the theme tokens (`data-themes.css`), never hard-coded (views follow theme).
- Words on the blocks are the console's words (`CH ON`, `TALK`, `ON AIR`), never the code's.

---

## 4. The blocks

### 4.1 The basic logic set (hand-written, about 25 blocks)

| Category | Blocks |
|---|---|
| **EVENTS** (hats) | `when [tally] turns [on/off/changes]` · `when [parameter] changes` · `when MIDI [CC/note] [n] on [port]` · `when IS-07 [source] says [value]` · `when IS-12 [device.property] changes` · `when signal on [flow] [appears/drops] for [n] ms` · `every [n] ms` · `at timecode [hh:mm:ss:ff]` (TC100 UTC) · `when program armed` |
| **LOGIC** | `not ⟨⟩` (**flip**) · `⟨⟩ and ⟨⟩` · `⟨⟩ or ⟨⟩` · `⟨⟩ xor ⟨⟩` · compare `( ) [= ≠ < > ≤ ≥] ( )` · `latch: set [⟨⟩] reset [⟨⟩]` (SR flip-flop) · `toggle on each [⟨⟩]` (T flip-flop) · `rising edge of ⟨⟩` / `falling edge of ⟨⟩` · `⟨⟩ held for [n] ms` (debounce) · `any of [list]` / `all of [list]` |
| **CONTROL** | `if ⟨⟩ then` · `if ⟨⟩ then / else` · `repeat [n]` · `repeat until ⟨⟩` · `forever` (one pass per tick) · `wait [n] ms` · `wait until ⟨⟩` · `pulse [target] for [n] ms` · `stop this script` |
| **NUMBERS** | `( ) + − × ÷ ( )` · `scale ( ) from [a..b] to [c..d]` · `clamp` · `dB ↔ linear` · `counter [name] + [n]` · `variable [name]` |
| **OUT** | `set [parameter] to ( )` · `press [key]` · `set my tally [name] to ⟨⟩` (a new IS-07 source) · `show [text] on [module] screen` (yellow user label / dot alarm) · `log [text]` |

`forever` and `repeat` never block the Tap: the interpreter runs one pass per event or tick (default 10 ms), with a
hard step limit per pass (default 1,000) and a loop detector (a script that sets the value that triggered it, in the
same pass, is stopped and its hat shows the alarm).

### 4.2 Generated blocks

| Source | Generated as | Count today |
|---|---|---|
| **Parameter registry** (§5) | per parameter: a reporter `(FADERS 3 · LEVEL)`, a setter `set FADERS 3 · LEVEL to ( )`, a hat `when FADERS 3 · LEVEL changes` | every module's controls; the 17 `registerApiHover` resolvers give the first set |
| **IS-07 tallies** | per tally: a predicate `⟨COMS · LINE 1 · TALK⟩` and a hat; grouped by the path's first word (45 groups) | 6,173 |
| **IS-07 from outside** (WILD, TALLY IN) | per source heard: a hat `when <device> <source> says …` and a predicate; number and string events become reporters | whatever the network has |
| **IS-12 heard** (controller) | per device: a category; per property (walked with `NcObject` / class manager): reporter, setter, hat on property-changed; per method: an `invoke` stack block with its arguments as sockets | the Tap's own 39 devices + every IS-12 device heard |
| **MIDI ports** | per port: hats `when CC/note/pitch-bend`, stack `send CC/note`; **MIDI LEARN** fills the numbers by moving a control | Web MIDI ports in the page; ALSA / CoreMIDI / WinMM ports in the Tap |

The toolbox is a Blockly **dynamic category**: it is rebuilt when the registry's `rev` changes, so a module added,
an IS-12 device that appears, or a MIDI surface plugged in shows its blocks without a reload. Generated categories
are searchable (Blockly toolbox search plugin), because 6,000 blocks cannot be browsed.

---

### 4.3 The touch panel (built 2026-12-16)

The controls of the TOUCH PANEL BUILDER (`Touch-Panel-Builder.WBSps.ca`, LOGIC → TOUCH PANEL BUILDER) are blocks, in the
palette category TOUCH PANEL (user: "the buttons should become actions in the scratch"):

| Block | Field | In the Tap |
|---|---|---|
| `wbs_when_panel` | CONTROL (the id), EDGE `press` / `release` / `change` | fires from the numbered events of `GET /api/touchpanel/events?since=n`, read each 100 ms: a press that starts and ends between two reads still counts |
| `wbs_panel_value` | CONTROL | the value of the control |
| `wbs_panel_set` | CONTROL, input V | `POST /api/touchpanel {"set": {id, value}}`, only when ARMED |

CONTROL is the field `field_wbs_panel` (`field-panel.ts`): it shows the name and keeps the id, also when the Tap is away
or the control is deleted. TO LOGIC on the panel sends a block through `to-canvas.ts`.

## 5. One parameter registry (the piece everything else needs)

Each Tap module declares its parameters once, in Rust, next to its routes:

```rust
// plugin/src/params.rs (new)
pub struct Param {
    pub path: &'static str,      // "faders/3/level"   stable, lower case, no display words
    pub label: String,           // "FADERS 3 · LEVEL"  the console's words
    pub kind: Kind,              // Bool | Number { min, max, unit, step, taper } | Enum(&[..]) | Text | Action
    pub get: Read,               // "/api/faders" + JSON pointer "/channels/2/level_db"
    pub set: Option<Write>,      // POST "/api/faders" {"ch": 3, "level_db": $v}
    pub on_air: bool,            // can take signal off air: needs ARM to be driven by logic
}
```

- **One list, four views.** The registry is the source of the IS-07 tallies (booleans and numbers, with clean paths
  and labels, present before any view is drawn), the IS-12 properties (one `NcPropertyId` per parameter inside each
  module's block, instead of one opaque `/api` path), the API card (`ApiTarget` read from the registry, so all racks
  have one, not 17), and the LOGIC palette.
- **The DOM scraper stays** for lamps that are only in the page (a theme's decoration, a page-local control), under
  `xtm/…`, and marked as such.
- `GET /api/params?since=rev` lists them; changes come on the existing meter/event stream.
- The IS-07 event types follow the spec: `boolean`, `number` (with unit and scale), `string`, and `enum`.

**Status (2026-12-10, built; product audit 2.1, #28):**
- `Ward-Beck-Audio-Tap/plugin/src/params.rs`: `Param { path, label, module, kind, get: (path, pointer), set: (path,
  body with $v), on_air }`, declared in each module's `plug()` (`wbs_plugin::params::declare`). The registry reads the
  values itself with no page open (every 2 s; every 250 ms while an IS-07 / IS-12 listener or `/api/params` looks;
  at once after a POST to a path that sets one). `GET /api/params?since=rev[&module=…]`, `POST /api/params {path, value}`.
- Declared: faders (~530), coms (~2,700: every MATRIX crosspoint), headphones (Cue/HP), pods, a566, premix, stage,
  dist, sprockets, carts, ltc: about 4,000. Not yet: router (POST takes whole input lists), buckets (modules made on
  demand), microcom (session based), the hardware-output M475As (they come and go with the sound cards).
- IS-07: every parameter a tally from "tap" at its path (`faders/3/level`, a `number` with `/type` min, max, step,
  unit `dB`; enums `string/enum/<name>` with their values), there with no page open. IS-12: one `WbsBoolParameter` /
  `WbsNumberParameter` / `WbsStringParameter` / `WbsActionParameter` object per parameter in its module's device,
  role = the path with `-`, Set on `value` (or Fire) under CONTROL, notifications on change.
- XTM: the API card falls back to the registry (`src/app/params-api-card.ts`) wherever no bucket's resolver answers, so
  every bucket has a card (the parameter that fits the control, else the module's list, else the page's IS-07 tally or
  LOCAL); LOGIC's PARAMETERS lists the registry module by module (an older Tap without it: raw GET values, as before).
- Still to do: the scraper's lamps under `xtm/…`, changes on the meter/event stream instead of `?since` polling.

**The solo inputs (XTM #452, #404).**
- A listen bus of the console is a trigger. Four read-only tallies say what is active, with no page open:
  `faders/listen/pfl` (a PFL key is in), `faders/listen/afl` (an AFL key is in, or a SOLO while solo in place is off),
  `faders/listen/active` (either of these) and `faders/listen/solo_in_place` (a SOLO is lit in the solo in place mode;
  it moves no monitor).
- SOLO CLEAR is `faders/listen_clear`. It reads as a lamp: true while a SOLO, PFL or AFL key is in. Only true clears:
  write true (the POST block with `/api/faders` and `{"listen_clear": true}`) and every key goes out. A write of false
  does nothing, so a control that toggles the switch never clears.
- Each monitor module has SOLO ASSIGN: `off`, `direct` or `logic` (`headphones/solo_assign` for Cue/HP; `POST
  /api/headphones {"solo_assign": "logic"}`, with `"sink"` for another output). In `direct` the module plays PFL, else
  AFL, by itself. In `logic` an ARMED program sends one whole request with the POST block: `/api/headphones` and
  `{"solo_control": "off" | "pfl" | "afl", "solo_dim": false, "solo_mute": false}` (`"sink"` picks an output).
- The module plays the asked bus only while its trigger is on. `solo_dim` and `solo_mute` count only while a trigger
  is on, and they are joined with the MUTE and DIM keys of the operator: the keys do not change.
- Only an ARMED program may send `solo_control`: the Tap refuses each other client (400). The request is kept in
  memory, and it counts only while that program is ARMED. LOGIC names its ARMED programs for the monitor modules each
  second (the file `wbs-logic-armed` beside the rings). If the program stops, or LOGIC stops for 3 s, the module acts
  as `direct`, and its face reads `DIRECT: NO PROGRAM`. A solo is never lost.
- Read-only for a program: `headphones/solo_control` (what was asked) and `headphones/solo_by` (`off`, `direct`,
  `logic` or `fallback`).

**REWINDLE: the change log and UNDO (2026-12-12, built; product review S16, #63).**
- The registry writes each value change into one log (`plugin/src/rewindle.rs`): `{rev, path, label, old, new, at,
  who}`. The log keeps 5 minutes or 1,000 changes, whichever is less.
- Not logged: the first read of a value, and parameters with no `set` (meters, read-only values) or of kind action.
  They cannot be undone.
- Not logged either: a parameter that its module marked `without_undo()`. These are the keys of the moment: SOLO, PFL
  and AFL of each channel (`faders/<n>/solo`, `/pfl`, `/afl`), SOLO CLEAR (`faders/listen_clear`) and the mode of SOLO
  (`faders/solo_in_place`). An undo never presses one again (XTM #398). `GET /api/params` gives the mark as
  `"without_undo": true`.
- Changes to one path by one client within 1 s are one entry (a fader drag is one line).

**TWO PRESSES ON AIR (2026-12-31, #400).**
- One table in the Tap names the actions that take a second press while a show is ON AIR: `GET /api/two-presses`
  gives `{window_milliseconds: 3000, rows: [{row, label, state_of}]}` (Module-Core `plugin/src/two_presses.rs`).
  A module marks a parameter with `.two_presses("<row>")`; `GET /api/params` then gives `"two_presses": "<row>"`.
  Marked today: `faders/solo_in_place` (row `solo_mode`).
- The second press belongs to the page: `mayAct` in `src/core/two-presses.ts`. The first press arms the key (PRESS
  AGAIN in blinking green dots), the same key within the window acts. Turning a thing off takes one press. OFF AIR
  and in REHEARSE all takes one press.
- The Tap never reads the mark: `POST /api/params`, LOGIC, MIDI, OSC, Ember+ and every other control protocol act at
  once, on one message. A LOGIC program that sets a marked parameter is not asked.
- `state_of` says whose state counts: `console` (the strictest state of the shows, `shows/console/state`) or `show`
  (the show that owns the strip). The states are in #399.
- `tone_to_main`: CH ON of a channel that carries line-up tone (`faders/<n>/tone`, #403) and is assigned to a master
  or a sub-group. The Faders face asks; the parameter `faders/<n>/on` has no mark, because most channels carry no tone.
- Rows that wait for their feature: `talkback_to_main` (the talk keys of INTERCOM), `strips_to_playback`,
  `tally_test`, `fade_rehearsal`, `clock_return`.

**LINE-UP TONE AND TONE OFF (2026-12-31, #403).**
- A hop of the signal path says what it carries: `Hop.carries` (Module-Core `plugin/src/path.rs`), in
  `GET /api/graph` as `"carries": ["tone"]`. A test generator that runs marks its flow `tone`. `marked_upstream`
  walks back from a flow and gives the nearest marked flows.
- The Faders engine looks each second: `faders/<n>/tone`, `faders/group/<n>/tone` and `faders/tone` are read-only
  boolean parameters with a tally. `GET /api/faders/tone` gives `{on_console, channels, groups, left, looked}`.
- `faders/tone_off` is an action parameter, so LOGIC, a control surface and each control protocol can press it. It
  closes the channels (CH ON off) and the sub-group inputs with tone. It never stops a generator.

**THE RECEIPTS OF THE TALLIES (2026-12-31, #451).**
- A tally that has a receiver that can confirm has a second tally, `<path>/received`: true while each such receiver
  confirmed the value that the tally has now. Each receiver has its own, `<path>/received/<receiver>`. LOGIC reads
  them as any tally ("when tally", "tally is on"), and each control protocol can subscribe to them.
- The states are `none`, `cannot`, `waiting`, `received` and `not_received` (`GET /api/is07/receipts`). The wait is 1
  second at the start. A receipt for an old value does not count, and a receipt has no receipt of its own.
- The proof is `sent`, `taken` or `shown`. TSL OUT and sACN are `sent` only. A WebSocket receiver is `taken` (its
  pong). A tally lamp that reports its light, TALLY IN and the ON AIR screen are `shown`.
- `tally/device/<n>/receipt` says the receipt of tally lamp n in one word: `sent`, `waiting`, `shown` or
  `not_received`.
- A LOGIC program is not a receiver yet: what it reads is not confirmed.

**THE ON-AIR TALLIES OF THE CONSOLE (2026-12-31, #401).**
- `faders/<n>/on_air` (n = 1 to 128), `faders/group/<n>/on_air` (n = 1 to 8) and `faders/on_air` are read-only
  boolean parameters. The Faders engine works them out at each change: a strip is on air when it has a source and its
  gain to MASTER 1 or 2 is open, directly or through a sub-group. It opens at -75 dB and closes below -78 dB.
- The engine sets the tally itself, at the change (parameter mark `own_tally`), so a quick on, off, on gives three
  events. The registry's later read only repairs a tally that was lost.
- Who: the XTM sends `X-WBS-Client` (its window name, `xtm#3f2c`) with each POST, else the Tap takes the peer address.
  A change with no POST before it is `tap`; LOGIC's own sets are `logic`, and the POST block of a program is
  `logic:<program id>` (so a monitor module knows which program asked, XTM #452); an undo is `undo` with `undoes` and `by`.
- The statebase (`Statebase.WBSps.ca`, `want`) writes its key changes into the same log as `state/<key>`. A renamed
  tape or a moved placement is undoable too.
- Routes (`plugin/src/undo.rs`): `GET /api/params/history[?since=rev][&path=p]` (newest last);
  `POST /api/params/undo {rev}` (that change), `{n: 1}` (this client's last change), `{redo: true}` (this client's last
  undo back). Add `"arm": true` for an `on_air` parameter.
- An undo is refused (409) when the value changed again after that change (the answer names the newer change), when
  it was undone already, and for an `on_air` parameter without ARM.
- Limit: the registry sees changes by polling (250 ms / 2 s). Two quick changes can log as one, and `who` is a best
  guess for a change with no POST.

---

## 6. IS-07 and IS-12: in and out

**In**
- *IS-07:* TALLY IN today subscribes to **one** source. LOGIC needs **many**: the Tap keeps a subscription per
  outside source a program uses (WebSocket, or MQTT topic `x-nmos/events/1.0/{source}/{type}`), opened while an armed
  program uses it, closed after. Each heard source is a hat and a predicate (or a reporter for number / string).
- *IS-12:* the controller already walks, reads and subscribes. LOGIC asks it for property-changed notifications on
  the properties its programs use, and turns each into a hat.

**Out**
- *IS-07:* `set my tally [name]` creates a new IS-07 source on the Tap's node (`logic/<program>/<name>`), so other
  systems (a router's tally bus, a camera red light, an on-air sign) can subscribe to what the program decides.
- *IS-12:* each program is itself an IS-12 object (`WbsLogicProgram`: properties `armed`, `running`, `lastFired`;
  method `fire`), so an outside controller can arm it or fire it.
- *Generated, not hand-made:* every IS-07 or IS-12 parameter that comes in becomes blocks (§4.2); every block a
  program sets out becomes an IS-07 source or an IS-12 property.

---

## 7. MIDI for any parameter

- **Move MIDI into the Tap.** A Tap module (`apps/midi`, the `midir` crate: ALSA sequencer, CoreMIDI, WinMM) opens
  the ports, so MIDI works with the browser closed. The page's Web MIDI stays for a surface plugged into the browser's
  computer and forwards to the Tap.
- **MIDI in → any parameter:** `when CC 7 on ch 3` → `set [any parameter] to (scale value 0..127 to its range)`.
  Bool parameters: ≥ 64 = on, or note on/off. 14-bit (CC pairs, pitch bend, HUI faders) where the surface sends it.
- **Any parameter → MIDI out:** `when [parameter] changes` → `send CC/note`. Never echoed back to the port it came
  from (the rule the MIDI layer already keeps).
- **MIDI LEARN:** hold a control on the console, move a knob on the surface: the map row is written as two generated
  blocks (in and out), visible and editable on the canvas.
- **The existing WBS CC and HUI maps become two programs** shipped with LOGIC (read-only examples, copyable), so the
  MIDI card's behaviour is no longer hidden.

---

## 8. Safety: nothing goes off air by accident

- **SIMULATE first.** A new program runs against the live values but writes nothing: the canvas shows each block
  glowing as it would fire, and what it would have set.
- **ARM** to make it real, per program, with a key that stays lit while armed (if it glows it goes). Programs that set
  an `on_air` parameter need ARM; the rest run as soon as they are saved.
- **CONTROL gate:** outside IS-12 writes into LOGIC follow the IS-12 CONTROL key (on by default; a saved off stays off).
- **Undo** on the canvas (Blockly's own), and every program change kept as a version in the Tap (last 20).
- **Rate and loop limits** (§4.1), a **panic key** (disarm all), and every write a program makes is logged with the
  program's name, so "why did that change?" has an answer.

---

## 9. Where it lives in the XTM

- **Repo:** `Logic.WBSps.ca`, module repo = face + plugin: `web/` (canvas, block definitions, generators) and
  `rust/` (`apps/logic`: registry consumer, event bus, interpreter). Tap `modules/Logic.WBSps.ca`, XTM submodule.
- **Bucket:** each program is a module in a LOGIC bucket: its name on the yellow dot matrix, ARM key, a FIRED lamp, a
  SIMULATE key. Holding the model number opens its canvas (the deep-settings gesture, with a visible "HOLD: EDIT"
  hint). Buckets of ten; an empty slot is a NEW key.
- **Canvas:** opens over the buckets like SCHEMATIC does, full width, theme colours, CLOSE and Escape to leave.
- **Built (user, 2026-12-12: "this needs to be in modules"):** the LOGIC tab is one bucket of ten WBS modules: the M5200
  COMPUTER (user, 2026-12-12: "these LOGIC programs should be called M5200 computer … a listing of dot matrix and the
  scroll wheel from the monitor should shuffle the list … pages of 5 at a time to select": five red dot-matrix lines of
  eight letters, the open one green, ARMED a green ring, SIMULATE a yellow one; the M475A's wheel under them turns a
  page a 36° detent, a mouse-wheel notch or an arrow key, its LED ring lit to where the page is in the list), then three M5205: LOGIC CONTROL
  (PROGRAM NEW / NAME / GENERATE / DELETE, MODE OFF / SIMULATE / ARMED, PANIC, MIDI LEARN and OUT), LOGIC BLOCKS (the
  canvas, six wide) and LOGIC LOG (two wide). A page opened on an empty
  canvas leaves nothing in the TAP: an empty program is sent with its first edit, and the blank one a fresh browser
  makes is dropped once the TAP's programs come (headless tests had left the TAP 31 blank PROGRAM 1s).
- **"Show me the logic":** from any control's API card, a **LOGIC** key opens a read-only canvas of that control:
  `when [key] pressed → POST /api/headphones {mute: true, sink: "HDMI 2"} → lamp follows GET …/mute`, generated from
  the registry. COPY makes it an editable program.
- **Footer:** LOGIC as a view of the existing drop-up row that holds the data tools (with TIMING / ANALYZERS), not a
  new footer key; to be confirmed against `footer-dropups`.

---

## 10. Generated examples (from today's tallies)

Four programs generated from the live tally list, to ship as examples. Paths are today's scraped ones; with the
registry they become the clean ones on the right.

1. **MIC LIVE** (before 2026-12-31: ON AIR light)
   `when any of ⟨faders/*/on_air⟩ changes` → `set my tally [MIC LIVE] to ⟨any of faders/*/on_air⟩` →
   other systems subscribe to `logic/mic-live/MIC LIVE`.
   `faders/<n>/on_air` is worked out by the Audio Tap from the whole path: a source, CHANNEL ON, the fader, the
   assigns, the sub-group, the GCA and solo in place (#401). It opens at -75 dB and closes below -78 dB. The example
   fires for any channel: narrow the path to the channels that have a microphone. An older Tap has no such tally;
   the example then watches `faders/*/CH ON`, as before. A saved program stays as it is.
   The name ON AIR now means the state of the show (`shows/<slot>/state`, #399); the ON AIR light of a venue follows
   `venue/<name>/on_air` (#450), not a fader.
2. **Signal lost alarm**
   `when signal on [wbs-arena-mix] drops for 2000 ms` → `show [NO ARENA] on [ARENA] screen` (dot alarm) →
   `set my tally [ARENA LOST] to true`; `when signal appears` → clear both.
   (`tap/sig/wbs-arena-mix`)
3. **Talk flips the IFB**
   `when MIDI note 60 on [surface] pressed` → `toggle ⟨ifb/IFB 1/KEYED⟩` (needs ARM: on-air) →
   `when ⟨ifb/IFB 1/KEYED⟩ changes` → `send note 60 velocity (127 if on, else 0)` (the surface's LED follows).
   (`ifb/IFB 1 Headphone Interrup/KEYED` → `ifb/1/keyed`)
4. **Timecode rehearsal loop**
   `at timecode [10:00:00:00]` → `repeat 4` → `press [carts/PL400 1/PLAY]` → `wait until ⟨carts/PL400 1/END⟩` → end.
   (TC100 UTC, `ltc/MXL clock/TC100 TAI RUN`)
5. **A light at each of the two microphones of a channel** (XTM #429)
   `when ⟨faders/3/first/on_air⟩ changes` → `set my tally [HOST MIC A] to ⟨faders/3/first/on_air⟩`; the same with
   `faders/3/second/on_air` and `[HOST MIC B]`. Only the input in use is on air, so the light follows the pick and
   the fall back. `set [faders/3/input_pick] to [2]` changes to the spare microphone (needs ARM: on-air); read
   `faders/3/input_in_use` for the input that is heard.
6. **SOLO TO MONITOR** (built, XTM #452; `src/modules/logic/solo-program.ts`)
   `when started` and `when ⟨faders/listen/*fl⟩ changes` → `if ⟨faders/listen/pfl⟩` `POST /api/headphones
   {"solo_control": "pfl"}` → `else if ⟨faders/listen/afl⟩` the same with `"afl"` → `else` the same with `"off"`.
   See "The solo inputs" below.

---

## 11. Build order

| Step | What | Done when |
|---|---|---|
| 1 | **Parameter registry** in `plugin/` + `/api/params`; Faders and COMS declare theirs first | IS-07 shows `faders/3/level` (number) with no page open |
| 2 | IS-07 and IS-12 read from the registry (numbers, enums; per-property IS-12) | an outside IS-12 controller sets FADERS 3 level by property, not by POSTing JSON |
| 3 | `apps/logic`: event bus + interpreter for the §4.1 set, SIMULATE / ARM, limits | example 2 runs with the browser closed |
| 4 | `Logic.WBSps.ca/web`: Blockly (zelos), theme, generated toolbox, search | example 1 built by drag and drop in under 2 minutes by someone new |
| 5 | `apps/midi` (Tap) + MIDI LEARN; the WBS CC / HUI maps as shipped programs | example 3 works with a surface and the browser closed |
| 6 | IS-07 many-source subscriptions, IS-12 notifications as hats, programs as IS-12 objects | an outside IS-07 source fires a program; an outside controller arms one |
| 7 | "Show me the logic" from the API card | every control with an API card opens its read-only canvas |

---

## 12. Every tally point today (live Tap, 2026-12-10)

Read from `GET /api/is07` on the running Tap. Every one is boolean. These are the hats and predicates LOGIC can
generate on day one; the parameter registry (§5) replaces the scraped names and adds the numbers, enums and text.

| Group | Tallies | Example path (as scraped today) |
|---|---|---|
| `coms` | 2660 | `coms/INTERCOM crosspoints, th/1 KHZ TO AUX 1` |
| `fadersRoute` | 987 | `fadersRoute/M470R assignment BOT MIC/MASTER 1` |
| `compressor` | 326 | `compressor/M406B #2 Comp / De-ess/INSERT` |
| `router` | 288 | `router/Crosspoint matrix rack 1/RECT` |
| `discovery` | 285 | `discovery/ABB-1 Audio Bit Buddy &/RAV` |
| `filters` | 232 | `filters/M402B #2 Effects EQ/IR` |
| `faders` | 188 | `faders/M470F fader BOT MIC/CH ON` |
| `tap` | 159 | `tap/sig/wbs-a566-bus1` |
| `distribution` | 110 | `distribution/DA 10 Distribution/1` |
| `reverb` | 108 | `reverb/DLY-1K #2 DELAY/IN` |
| `summing` | 108 | `summing/M473 sub group 1/MASTER 1` |
| `carts` | 79 | `carts/Cart library/ADD` |
| `p160` | 70 | `p160/AutoFader #2/CROSS` |
| `sprockets` | 59 | `sprockets/M411 Recorder · TRK 1/ARM` |
| `data` | 58 | `data/CM-13 1/1/16` |
| `a566` | 56 | `a566/A566 GUEST 1/AUTO` |
| `ifb` | 56 | `ifb/IFB 1 Headphone Interrup/KEYED` |
| `ltc` | 41 | `ltc/MXL clock/TC100 TAI RUN` |
| `receivers` | 33 | `receivers/Network AMS-81 1/2/CH ON` |
| `premix` | 30 | `premix/M457 #2 input 1/INPUT 1 TO BUS A` |
| `arpeggio` | 20 | `arpeggio/CH 1 voice/-6` |
| `generators` | 20 | `generators/AES 1/2 CHANNEL B/SAME AS A` |
| `stage` | 20 | `stage/M456 STAGE/DEMO` |
| `monitor` | 11 | `monitor/Bluetooth radio/CONNECT WH-1000XM3` |
| `places` | 11 | `places/M456 RADIO BOOTH/DEMO` |
| `sports` | 11 | `sports/M456 BADMINTON/DEMO` |
| `arena` | 10 | `arena/M456 ARENA/DEMO` |
| `audience` | 10 | `audience/M456 STUDIO AUDIENCE/DEMO` |
| `bobsleigh` | 10 | `bobsleigh/M456 BOBSLEIGH/DEMO` |
| `boxing` | 10 | `boxing/M456 BOXING/DEMO` |
| `concerthall` | 10 | `concerthall/M456 CONCERT HALL/DEMO` |
| `gathering` | 10 | `gathering/M456 GATHERING/DEMO` |
| `hockey` | 10 | `hockey/M456 HOCKEY/DEMO` |
| `openfield` | 10 | `openfield/M456 OPEN FIELD/DEMO` |
| `pingpong` | 10 | `pingpong/M456 PING PONG/DEMO` |
| `stadium` | 10 | `stadium/M456 STADIUM/DEMO` |
| `studio` | 10 | `studio/M456 STUDIO/DEMO` |
| `swimming` | 10 | `swimming/M456 SWIMMING/DEMO` |
| `tennis` | 10 | `tennis/M456 TENNIS/DEMO` |
| `reftones` | 8 | `reftones/POD-33 1/BEEP L ONLY` |
| `dbfs` | 4 | `dbfs/VU/RECT` |
| `scanalyzers` | 2 | `scanalyzers/CM-1 CHORDS/SLOW` |
| `btnView` | 1 | `btnView/-/SPAN` |
| `logging` | 1 | `logging/wbs-mod/SPAN` |
| `visualizer` | 1 | `visualizer/The next rack/THE NEXT RACK` |
| **45 groups** | **6173** | 6,014 from the XTM (DOM), 159 from the Tap (`tap/sig/<flow>`) |

**What the generator does with them**
- one palette category per group (45), searchable;
- per tally: a predicate `⟨group · module · key⟩` and a hat `when … turns on / off`;
- wildcards across a group (`faders/*/CH ON`) for `any of` / `all of`, as in example 1;
- the names cleaned on the way (drop `RECT`, `RECT n`, CSS words; restore cut module names) until the registry
  supplies the real ones.

### Example 2 as Blockly JSON (what the canvas saves and the Tap runs)

```json
{ "blocks": { "blocks": [
  { "type": "wbs_when_signal", "fields": { "FLOW": "wbs-arena-mix", "EDGE": "drops", "MS": 2000 },
    "next": { "block": { "type": "wbs_show_alarm", "fields": { "MODULE": "places/ARENA", "TEXT": "NO ARENA" },
    "next": { "block": { "type": "wbs_set_my_tally", "fields": { "NAME": "ARENA LOST" },
      "inputs": { "VALUE": { "block": { "type": "logic_boolean", "fields": { "BOOL": "TRUE" } } } } } } } } },
  { "type": "wbs_when_signal", "fields": { "FLOW": "wbs-arena-mix", "EDGE": "appears", "MS": 0 },
    "next": { "block": { "type": "wbs_clear_alarm", "fields": { "MODULE": "places/ARENA" },
    "next": { "block": { "type": "wbs_set_my_tally", "fields": { "NAME": "ARENA LOST" },
      "inputs": { "VALUE": { "block": { "type": "logic_boolean", "fields": { "BOOL": "FALSE" } } } } } } } } }
] } }
```

The Tap publishes `ARENA LOST` as a new IS-07 source on its node (:9013, `logic/signal-lost/ARENA LOST`) and as an
IS-12 property of the program object, so anything on the network can follow it.

Tracked: [#37](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/37) (LOGIC, roadmap),
[#28](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/28) (parameter registry, first).

## Sources

- Blockly moved to the Raspberry Pi Foundation, licence unchanged (Apache-2.0):
  <https://www.raspberrypi.org/blog/new-home-for-blockly/>, <https://groups.google.com/g/blockly-announce/c/CmwYFqcIUEI>,
  <https://blockly.com/>
- Scratch editor moving to AGPL-3.0: <https://scratchfoundation.org/open-source-license>
- AMWA IS-07 (event types boolean / number / string / enum), IS-12 and MS-05-02 (`NcObject`, properties, methods,
  property-changed notifications): <https://specs.amwa.tv/is-07/>, <https://specs.amwa.tv/is-12/>,
  <https://specs.amwa.tv/ms-05-02/>
