# Master guide: how every module behaves

One behaviour for all modules. The markup and the looks are in [MODULE-CONTRACT.md](MODULE-CONTRACT.md). The pictures
and the display audit are in [DISPLAY-GRAMMAR.html](DISPLAY-GRAMMAR.html). The code of this guide is
[`src/modules/module-behaviour.ts`](../src/modules/module-behaviour.ts).

## 1. A state

Each thing on a face has a state. Five questions, five signals. Do not use one signal for two questions.

| Question | Signal | Values |
|---|---|---|
| What is it? | Colour | The colour of its function. See the table below |
| Is it in error or offline? | Inverted dots | Inverted: yes. Nothing else inverts a window |
| Can I change it? | A leading `:` | With `:`: yes. Without: a read-out. Keys do not change |
| Must I watch or act? | Motion | Steady, then pulse, then blink (below) |
| Is the name longer than the window? | Scroll | No urgency |

This is the rule of 2026-12-31 (XTM #428). It replaces the rule of 2026-12-29, where a window that could be changed was
inverted and the colour said the health.

### Colour says the function

Colour guides the eye: it says what a thing is. It does not say how healthy the thing is.

| Function | `data-function` | Token | Default shade |
|---|---|---|---|
| Input | `input` | `--function-input` | `#2e9e5b` |
| Equalizer, filter | `equalizer` | `--function-equalizer` | `#4a8fe0` |
| Dynamics | `dynamics` | `--function-dynamics` | `#e0668a` |
| Effects | `effects` | `--function-effects` | `#c04fb8` |
| Auxiliary send | `auxiliary` | `--function-auxiliary` | `#b9a3ff` |
| Group | `group` | `--function-group` | `#f08a24` |
| Main output | `main` | `--function-main` | `#f2ead8` |
| Monitor, meter | `monitor` | `--function-monitor` | `#3fb6c8` |
| Communication | `communication` | `--function-communication` | `#f3b13a` |
| System (clock, tally, control, network) | `system` | `--function-system` | `#8d9095` |

- One table for every face: [`src/core/functions.ts`](../src/core/functions.ts) and
  [`css/components/function-colours.css`](../css/components/function-colours.css). No module keeps a copy.
- Each stage gets the function of its footer group (`functionOfView`). A face or one control declares its own with
  `data-function`, for example an AUX send on a channel strip. The nearest declaration counts.
- The name dots (red) and the label dots (yellow) of a dot screen take the colour. A typed field takes it too.
- Yellow no longer means "a label of the user". The `:` says that a window can be changed.
- A green screen is a live setting, and a blue screen is Bluetooth. They keep their colour.
- A screen that declares its type of signal (`data-signal-type`, [`src/core/signal-types.ts`](../src/core/signal-types.ts))
  keeps the colour of that type.
- Each look chooses its own shades. The looks `wireframe`, `autocad` and `mccurdy-light` keep one ink.
- The listen keys have their own tokens: `--function-pfl`, `--function-afl` and `--function-solo` (XTM #398).
- The ON AIR light and the tally red are not in the table. Practice outside the console sets them (XTM #450).

### Inverted dots: error or offline, and nothing else

A sign says how a thing is. It goes on a window, on its control or on its lamp, never on a whole module:
`setSign(element, signOf(state))` writes `data-sign`.

| Health (`healthOf`) | Sign (`signOf`) | Window | Lamp |
|---|---|---|---|
| `nominal`, `off` | `plain` | The function colour | As it is |
| `caution`, `degraded` | `watch` | Plain, with a pulse and words | Pulse |
| `dead`, and each dead part is `away` | `offline` | Inverted, steady | Lens unlit, rim lit |
| `dead` | `error` | Inverted, a double edge, a blink, and words | The rim with a second edge, blinking |

- An inverted window is one solid field in its colour, with the letters cut out. The colour stays, so it still says
  where the fault is.
- Offline is a thing that is not there: a source that went away (GONE), no Audio Tap (NO TAP). Error is a thing that is
  there and failed: a refused key, a fault that `setDotAlarm` shows.
- The double edge tells an error from offline in a grey picture and with reduced motion.
- `data-seen` stops only the blink of an error that the user acknowledged. The window stays inverted until the fault
  is gone.
- Nothing picked is not offline. Silence is not a fault. A list that is not loaded yet is not a fault. All three stay
  plain.
- Caution and degraded are not errors. They stay plain, in the function colour, with a pulse and words.
- With no fault, no window on the console is inverted, in any look.

### A leading `:` means it can be changed

A window that the user can type in, pick from or step starts with `:`. A window without it is a read-out.

- The `:` is two extra columns of dots at the left edge: one column of dots, one blank. The window grows by the two
  columns, so no name loses a letter.
- The `:` is the background of the screen (`leadStyle`, `src/app/window-lead.ts`). It adds no element to the page.
- The `:` is drawn, not typed. It is never part of the name, the alias, the copied text or the text for a screen reader.
- It stands still while a long name scrolls. It inverts with the window.
- A control that is disabled, and a window that says NO TAP, have no `:`.
- Keys keep their look. They are plainly keys.
- A typed field has the same `:`, dark glass and letters in the function colour. It is not inverted.
- [`src/app/editable-screens.ts`](../src/app/editable-screens.ts) finds each such window by itself. A module writes
  nothing for it.

### Colour first, then pulse, then blink

Add motion only when the colour and the sign cannot say it.

| Motion | Looks | Says |
|---|---|---|
| Steady | Still | Nothing to do |
| Pulse | Smooth fade, 1 s | In progress. Watch |
| Blink | On and off, 0.5 s | Act now |
| Fast blink | On and off, 0.25 s | Hard fault. Act at once |

A parent shows its sign first. Its motion comes only from the parts of that health (`motionOf`, `MOTION_CLASS`).

- A fault says its words. A sign alone is not enough.
- A pulse and a blink stop under `prefers-reduced-motion`.

## 2. A state of states

A state can hold states: a stream holds its legs, a module its channels, a rack its modules. The parent shows one
health, made from its parts (`healthOf`). A module does not make its own rule.

| Parts | Parent |
|---|---|
| Ordinary | The worst part, never better than the parent's own health |
| Redundant: all good | Nominal: plain |
| Redundant: one dead, one or more good | Degraded: a watch |
| Redundant: all dead | Dead: error, or offline when each leg is away |
| Off | Does not count; all off is off |

```text
rack
└─ module                 health = worst of its channels
   ├─ channel 1           health = worst of its parts
   │  └─ stream           redundant: true
   │     ├─ red leg       nominal
   │     └─ blue leg      dead          → stream degraded → channel → module → rack
   └─ channel 2           off           → does not count
```

The user must be able to go down: a click on a parent that is not plain shows the part that made it so.

### Some on, some off

A key or a lamp that speaks for many things can be on for only some of them: TALK to all lines, SAFE for the selected
tracks, a bucket of modules. It must not look on, and it must not look off. It is **partly on** (XTM #409).

| Parts | `litOf` | Look | `aria-pressed` |
|---|---|---|---|
| None on, or no parts | `false` | Off | `false` |
| Some on | `'partly'` | Lit in its own colour, with the upper left corner cut away | `mixed` |
| All on | `true` | On | `true` |

- The code is [`src/modules/partly-lit.ts`](../src/modules/partly-lit.ts): `litOf`, `pressedOf`, `litClass`,
  `partlyTitle` and `setLit`. `key()` and `selector()` take `on: 'partly'`.
- The look is one rule in `css/components/wbs-modules.css`, for `[aria-pressed="mixed"]`, `[aria-checked="mixed"]` and
  `.partly`. The cut is a shape, so it reads without colour and without motion.
- It is steady and never inverted: inverted dots mean error or offline. It keeps the colour of the control.
- The tooltip says PARTLY and the count: `TALK to all: PARTLY, 3 of 5`.
- A partly lit element never has the class `active` or `lit`. Other code reads those as on.
- A press on a partly lit key turns all parts on. The next press turns all off.
- The page works the state out from the parts. Nothing is stored, and no parameter gets a third value.
- `healthOf` says how well the parts work. `litOf` says how many are on. They are two questions.

A state that changes what the operator hears, and that is easy to leave on, has a mark in the footer too. The
listening checks of the monitor (MONO, CUT L, CUT R, Ø R) light `CHECK: CUT L` there, from each view, and a press
clears each check (`src/app/monitor-check-mark.ts`; the NORMAL key of the control room module does the same).

## 3. A list, and a list of lists

| Size and shape | Control | Code |
|---|---|---|
| Two to four states | One key each | `wbs-keys` |
| One of many, in an order | A ring with BACK and NEXT; click the screen for the list | `dot-step.ts` |
| One of many | A picker window | `<select>` in `.routing-unit`, drawn by `dot-select.ts` |
| A list of lists | A picker with the path as its heading (`CARD 1 / SDI`) | `flattenChoices`, then `openDotMenu` |
| A long list of streams | STREAM MANAGER or POOL MANAGER, with find | `dot-select.ts` opens them |
| A name | The dot keyboard | `dot-keyboard.ts` |

Rules for each list:

- The window shows the picked entry before, during and after the pick.
- Escape keeps the old entry.
- An entry that is not allowed stays in the list, disabled, and its title says why.
- A picked entry that is gone stays on the window, and the window is offline (inverted). The module does not take
  another one by itself.
- A picker of flows follows one rule for a missing source (`src/modules/flow-options.ts`, #444). The window shows the
  last known name and `GONE`, never the id; with no known name it shows `SOURCE GONE`. The id is in the tooltip. Before
  the list of the Tap is read, nothing is gone. The list keeps the pick after NONE (`heldPick`, `heldOption`). A flow
  that the picker's own filter hides is not gone. When the source returns, GONE goes by itself; no face sends a request.
- A list without the pick focuses itself, not its first row, and in a long list Enter with nothing typed picks
  nothing: Enter never erases a pick.
- `tools/check-behaviour.mjs` names the pickers of each module that follow the rule (`flowPickers`), and counts the
  places with their own search of a flow list (`ownFlowPicks`, a debt that may only fall).
- A list draws again only when it is closed.

## 4. The contract of a module

1. Give each thing that can fail a `ModuleState`. Show `signOf` of it with `setSign`, on its window or its lamp. Set
   `away` on a dead thing that is not there.
2. Give nested things as `parts`. Set `redundant` when one good part keeps the signal.
3. Give a list of lists as a `ChoiceTree`.
4. Never call `prompt()`. Do not add a native text field for a name.
5. Colour says the function. Do not paint a health colour. Take the colour from `--function-ink`, and declare
   `data-function` where a face has more than one function.
6. Do not invert a window yourself, and do not draw a `:` yourself. The shared sheet does both.
7. Pulse smoothly at 1 s; blink at 0.5 s or 0.25 s only. Both stop under reduced motion.
8. Show a key that is on for only some of its parts with `litOf` and `aria-pressed="mixed"`.

### How the site binds them

| Rule | Bound by |
|---|---|
| Function colours | `--function-*` in `css/base/tokens.css`; `css/components/function-colours.css` |
| Signs | `[data-sign]` in `css/components/function-colours.css`; `setSign` writes it |
| The leading `:` | `src/app/editable-screens.ts` and `css/components/dot-name.css`; one rule in `css/components/wbs-modules.css` for each typed field |
| Partly on | One rule in `css/components/wbs-modules.css`; `src/modules/partly-lit.ts` |
| Motion | `.health-pulse`, `.health-blink`, `.health-fast-blink`; the check holds each module's blink rates |
| No `prompt()` | The check |
| Inverted means error or offline; `:` means it can be changed | `npm run test:window-signs` |
| Partly on has one look | `npm run test:partly-lit` |
| All of the above stays | `npm run check:behaviour`, `test:window-signs` and `test:partly-lit` are in `test:units` |

## 5. Where the modules stand

[`module-behaviour.json`](module-behaviour.json) holds each module: its lists, lists of lists, rings and keyboards, if it
uses the contract, and its debts.

```bash
node tools/check-behaviour.mjs            # fails when a debt grew
node tools/check-behaviour.mjs --update   # after a module paid a debt
```

The check reads source text. It does not see what a screen shows when it runs, so rules 1 to 3 are checked by review.
The debt `ownStateColours` counts the places where a module still paints a health colour of its own (`--health-*`,
`LAMP_HUE`, `DOT_INK`). It may only fall.

Open: the module faces still hold health colours of their own in their style sheets, lamp by lamp. They go bucket by
bucket (XTM #428, step 9).

## 6. Keys that listen or talk: a tap latches, a hold is momentary

One rule for every listen key (SOLO, PFL, AFL) and every talk key. One helper applies it:
`tapOrHold(root, keyAt)` in [`src/core/tap-or-hold.ts`](../src/core/tap-or-hold.ts). The border between a tap and a
hold is `TAP_LIMIT_MILLISECONDS`, 300 ms. The Stream Deck keeps the same rule and the same time (key mode
`tap_or_hold`).

| Case | Result |
|---|---|
| A dark key goes down | On at once |
| Let go within 300 ms | Stays on; nothing more is sent |
| Let go later | Off |
| A lit key, or a `hold_only` key: let go after any time | Off |
| Pointer cancelled, page hidden or closed | Off at once; a key that was latched before stays on |
| Space or Enter | The same; repeats are ignored |
| The window loses the focus | Ends a keyboard press only |
| A click without a pointer (a screen reader) | `tap_or_hold`: turns over. `hold_only`: nothing |
| A second finger on the same key | Ignored |

The TALK row in the footer (four talk groups of the intercom, XTM #435) is under this rule: `mountTalkRow(host)` of
the COMS module, placed by `src/app/talk-row.ts`. It moves to the meter bridge when that exists.

The lamp is lit both ways. The tooltip says "TAP: STAYS ON · HOLD: WHILE HELD".

| Manner | Keys |
|---|---|
| `tap_or_hold` | SOLO, PFL and AFL of a strip, of the M524A and of the M460 page. OPERATOR, PRODUCER and the destination keys of the M451. TALK, the `to` and `from` keys, TALK ALL and LISTEN ALL of the line panels |
| `hold_only` | TALKBACK of a turret, TALK of a page station. A tap must not leave a microphone open |
| A click, as before | SOLO SAFE (a setting), SOLO CLEAR, S/OFF and P/OFF (they clear), MIC ON / OFF, SLATE, PARTY, NDI, CUE |

Each listen key is on its own. PFL held over a latched AFL: the monitor plays PFL, then returns to AFL. A key that
something else put out during the hold (SOLO CLEAR, a change of the SOLO mode) stays out at the release.

A listen key is never saved, is in no snapshot and is not in the change log: its parameter is marked
`without_undo()`.

Other holds are on other controls, so nothing clashes: a hold on a model number opens the circuit board, a hold on
an INPUT key or on the screen of an M7887 opens its list.

```bash
node tools/check-tap-or-hold.mjs   # each row of the table, with 299 and 301 ms, for each listen key
```

## 7. DARK: the first touch only wakes

DARK blanks the screens for a dark studio (XTM #448). The audio, the control, the timers and the meters' history go
on; only the drawing stops. **The first touch or key of a dark screen lights it and presses nothing.**

| Action | Result |
|---|---|
| A press of DARK (footer, beside CHANGES) | The wireframe look, where each control still works; the next press gives the look before |
| Key `B` | This window goes dark, when no pointer and no key is down |
| A hold of 600 ms, or `Shift` + `B` | Each console window of this browser goes dark: pop-outs, the automation editor, the studio clock's window |
| Finger, pen or mouse button down; the wheel; any key | Lit at once |
| The rest of that gesture: up, click, double click, menu, key repeat | Swallowed |
| All fingers and keys up, then 400 ms | The next touch works |
| Mouse movement | Nothing |
| A screen reader presses SHOW THE SCREEN; the system leaves the full screen | Lit |
| MIDI, a Stream Deck, control protocols, LOGIC | Act as always; the screen stays dark |
| A new fault (today: the Audio Tap does not answer) | One small, dim, steady red lamp low in the corner; it goes when the fault goes |
| A reload | The window comes back dark; a reload that the page itself owes (a new version) waits until it is lit |

Windows that went dark together are lit together. A window darkened alone is lit alone. The state belongs to the
window (`sessionStorage`, `xtm.dark`): the Audio Tap, snapshots and `.WBS` files do not hold it, and a new window
opens lit.

For the code: DARK never pretends that the page is hidden. `onShown` and `ShownTimer` are not touched; every
`ShownFrames` loop pauses (`pauseFrames`, `src/modules/visible-loop.ts`), and the main frame loop leaves out its
drawing (`framesPaused`). A module that draws in a loop of its own asks `framesPaused()` first. The waking guard is
`html/boot/dark-guard.js`: its window listeners are set in the page head, before all others. State, cover and
channel: `src/core/screen-dark.ts`; the key: `src/app/dark-key.ts`.

Limits:

- A page cannot switch a backlight off: an LCD (Liquid Crystal Display) still glows.
- A window darkened by "all" from another window keeps its title bar: full screen needs a press in the window itself.
- Other computers and other browsers do not follow.
- DARK takes the focus, so a half-typed field is committed.

```bash
node tools/check-screen-dark.mjs   # each row of the table on a stand-in page
```

## 8. The meter bridge: one for each screen, managed in the builder

A monitor of the PRESERVATIONALISTS builder can have one meter bridge above its two rows (XTM #454; model M5219).
The bridge is cut into 12 columns. A cell takes some columns and holds one **part**.

| Part | Shows | Reads |
|---|---|---|
| `meters` | One pair of meters on one flow | `GET /api/mxl/rings` |
| `source` | INPUT 1 to 4 for the meters of its bridge | Its four settings |
| `monitor` | MUTE, DIM, MONO of one M475A | `/api/headphones` |
| `hear` | HEAR 1 to 4 and loudspeakers A / B (XTM #436) | `/api/headphones` |
| `talk` | The TALK row of the intercom (XTM #435) | `/api/coms/talk-groups` |
| `clock` | The time of day | This computer |
| `timer` | Timer A or B | The timer module |
| `dark` | The DARK key (section 7) | Nothing |

In the builder:

| Action | Result |
|---|---|
| `+ BRIDGE` over a monitor | A bridge of 15 % of the monitor; the rows are lower, so they get more slots |
| `− BRIDGE`, pressed twice | The bridge and its parts go. **No module is lost** |
| `+` on a free column | BRIDGE PARTS: a pick goes there, as wide as the part usually is or as the room allows |
| A press of a part (Enter, Space) | Its width, its settings, the bridge's height (10 to 30 %), TAKE OUT |
| A drag of a part; arrow left / right | It moves, also to the bridge of another monitor; onto another part, the two change places; without room it goes back |
| `×`, Delete, Backspace | The part is taken out |
| SCAN with fewer monitors | First `MONITOR 2 IS NOT HERE: 12 MODULES`; only a second press removes it |
| RESET | The rows are loaded again; the bridge stays |
| SHOW, ACTIVE, a published link | The bridge runs live on its own monitor; in the one folded window each monitor keeps its bridge |
| BUILD | The recipe names the parts that the bridges use (`"bridge": ["meters", "clock"]`), so a build has only those |

Rules:

- **INPUT 1 to 4 of a bridge never changes sound.** It picks which of four flows the meters of that bridge show. The
  pressed number is kept for each monitor in the browser (`xtm.bridge.inputs`), not in the layout.
- A key of a part lights only from the Tap's answer. With no Tap the meters rest, the keys are off and the part says
  NO TAP. No value is invented.
- A part is one `mount` function (`MountPart`, `src/app/bridge/bridge-parts.ts`): it draws itself in the host it is
  given and gives back the function that stops it. It has no element `id`, so the same part can be in the footer
  and on two bridges. The TALK row is the same code in both places.
- All the meters of a window share one read of the Tap, ten times a second, and none while the window is hidden
  (`src/app/bridge/meter-feed.ts`).
- Running parts stay through a redraw of the window.

Stored data, optional on each monitor of the layout (`xtm.members.screens`, a saved console, a published link):

```json
"bridge": {"height": 15, "cells": [
  {"column": 0, "width": 4, "part": "meters", "settings": {"flow": "source"}},
  {"column": 4, "width": 2, "part": "clock"}]}
```

| Stored | Read as |
|---|---|
| No `bridge` field | No bridge: a console or a link from before opens unchanged |
| A bad or overlapping cell | Left out |
| A part that this version does not know | Kept; its cell reads `NOT IN THIS VERSION` |
| A layout with a bridge on an older page | Shown without its bridge; the field is dropped at that page's next edit |

The bridge has no Tap plugin. Like the other meter views it reports the first meter of each of the first four bridges
to the Tap, as the page inputs `inputs/views/bridge-1` to `bridge-4`: `source`, `state` (signal on) and `level_db`.
A Tap from before the bridge refuses the report; nothing else changes.

The look: in the Like.audio layout the bridge has the metal of the separators at its edges; the wireframe look has
none. The page without the builder keeps its meter area at the top.

Not built yet: the part `status` (the status line, XTM #421). A layout that names it keeps it.

```bash
node tools/check-screen-layout.mjs    # slots, fit, scan, stored data, place and move
node tools/check-bridge-parts.mjs     # each part, the live bridge, the feed, the editor by pointer and keyboard
node tools/check-member-bridge.mjs    # the parts in a member's build
```

## 9. A and B settings of an equaliser

Each equaliser (M402B, M402G, M462, M462A, M462B, M462D, M462N, M462P, M462S, M462T) has two settings, A and B
(XTM #445). The Audio Tap keeps both and changes between them with no click.

| Where | Control | Result |
|---|---|---|
| The face, right end of the IN row | A square white key that shows `A` or `B` | A press uses the other letter |
| The circuit board (hold the model number), SETTINGS | `A`, `B` | That letter |
| The circuit board, SETTINGS | `COPY A → B` | Two presses: the setting in use goes over the other one |

Rules:

- A setting is every control of the module, its input and output stage, and its IN key. B can be in while A is out.
- The first press of B makes B as a copy of A: the sound does not change until you turn a control.
- The knobs always show and set the setting in use. The other one is changed only by COPY or by a recall.
- The change: 40 milliseconds of the old sound while the new filters settle, then a crossfade of 20 milliseconds.
  With no source, or with both settings out, it is direct.
- The key shows only when the Tap tells of the pair (`pair` in `GET /api/racks`). With no Tap, an older Tap, or
  another model there is no key. The page never keeps a B of its own.
- Two windows show the same letter; the last press wins.
- One press is one line of CHANGES and one UNDO (the parameter `racks/<id>/pair` `covers` its module).
- A snapshot keeps both settings and the letter (part `eq`). A snapshot from before writes into the setting in use.
- The automation's view of the Tap journal shows the press, and the controls that changed with it.
- A channel preset and COPY of a strip read and write the setting in use only.

The rack places the key (`src/modules/insert-pair.ts`), so a face needs no code for it. A face whose IN row is full
names another place with `pairAt` (the McCurdy EQ155 and EQ150).

The Tap's side, the addresses and the stored forms: Audio Tap `docs/HTTP-API.md`, "A and B settings of an equaliser".

```bash
node tools/check-equaliser-pair.mjs    # the key, its place on the ten faces, the board, an older Tap
```

