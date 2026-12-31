# Master guide: how every module behaves

One behaviour for all modules. The markup and the looks are in [MODULE-CONTRACT.md](MODULE-CONTRACT.md). The pictures
and the display audit are in [DISPLAY-GRAMMAR.html](DISPLAY-GRAMMAR.html). The code of this guide is
[`src/modules/module-behaviour.ts`](../src/modules/module-behaviour.ts).

## 1. A state

Each thing on a face has a state. Four questions, four signals. Do not use one signal for two questions.

| Question | Signal | Values |
|---|---|---|
| Is it healthy? | Hue | See the table below |
| Can I change it? | Polarity | Inverted bits: yes. Plain: a read-out. Keys do not change |
| Is colour not enough? | Motion | Steady, then pulse, then blink (below) |
| Is the name longer than the window? | Scroll | No urgency |

| Health | Hue | Meaning | Quick read |
|---|---|---|---|
| `dead` | Red | Dead / faulted / hard stop / off-air | Nothing passing; needs intervention |
| `degraded` | Orange | Degraded / marginal / standby / busy | Alive, but not healthy or not at full state |
| `caution` | Yellow | Caution / advisory / pending / non-fatal alert | Watch it; usually still passing traffic |
| `nominal` | Green | Nominal / locked / passing | Good to go |
| `off` | Grey | Turned off by the user | Not a fault |

### Colour first, then pulse, then blink

Use the four colours first. Add motion only when two states have the same colour and the user must tell them apart.

| Motion | Looks | Says |
|---|---|---|
| Steady | Still | The colour says it all |
| Pulse | Smooth fade, 1 s | In progress. Watch |
| Blink | On and off, 0.5 s | Act now |
| Fast blink | On and off, 0.25 s | Hard fault. Act at once |

| Colour | Steady | Pulse | Blink |
|---|---|---|---|
| Green | Locked, passing | Armed, about to go | Confirm now |
| Yellow | Caution | Pending | Your cue |
| Orange | Standby, degraded | Switching, recovering | Override wants you |
| Red | Dead, off-air | Coming back | Latched fault (fast) |

A parent shows its colour first. Its motion comes only from the parts of that colour (`motionOf`, `MOTION_CLASS`).

- A fault says its words. Colour alone is not enough.
- A pulse and a blink stop under `prefers-reduced-motion`.
- Dot screens have no orange ink yet: a degraded screen is yellow and says why.

## 2. A state of states

A state can hold states: a stream holds its legs, a module its channels, a rack its modules. The parent shows one
health, made from its parts (`healthOf`). A module does not make its own rule.

| Parts | Parent |
|---|---|
| Ordinary | The worst part, never better than the parent's own health |
| Redundant: all good | Green |
| Redundant: one dead, one or more good | Orange |
| Redundant: all dead | Red |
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

The user must be able to go down: a click on a parent that is not green shows the part that made it so.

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
- A picked entry that is gone stays on the window and is red. The module does not take another one by itself.
- A list draws again only when it is closed.

## 4. The contract of a module

1. Give each thing that can fail a `ModuleState`, and show `healthOf` of it: `LAMP_HUE` for a lamp, `DOT_INK` for a screen.
2. Give nested things as `parts`. Set `redundant` when one good part keeps the signal.
3. Give a list of lists as a `ChoiceTree`.
4. Never call `prompt()`. Do not add a native text field for a name.
5. Colour first. Pulse smoothly at 1 s; blink at 0.5 s or 0.25 s only. Both stop under reduced motion.
6. Take the colours from `--health-nominal`, `--health-caution`, `--health-degraded` and `--health-dead`.

### How the site binds them

| Rule | Bound by |
|---|---|
| Health colours | `--health-*` in `css/components/wbs-modules.css`; lit lamps read them |
| Motion | `.health-pulse`, `.health-blink`, `.health-fast-blink`; the check holds each module's blink rates |
| A typed field draws inverted | One rule in `css/components/wbs-modules.css`, for every field in the console |
| No `prompt()` | The check |
| All of the above stays | `npm run check:behaviour`, first in `test:units`, which CI runs |

## 5. Where the modules stand

[`module-behaviour.json`](module-behaviour.json) holds each module: its lists, lists of lists, rings and keyboards, if it
uses the contract, and its debts.

```bash
node tools/check-behaviour.mjs            # fails when a debt grew
node tools/check-behaviour.mjs --update   # after a module paid a debt
```

The check reads source text. It does not see which colour a screen shows when it runs, so rules 1 to 3 are checked
by review.

Open: red is still the ink of names on most screens. Under this guide red means dead.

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
