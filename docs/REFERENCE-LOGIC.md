# Rules of the console

## The address

`#<view>[-<page>][+a=<view>][+b=<view>]/<look>[/<module>]`

| Part | Means |
|---|---|
| `<view>` | the view shown (the first rack in two racks) |
| `-<page>` | its page, from 2: a view with more than ten units spills to further pages |
| `+a=`, `+b=` | what the other racks show |
| `<look>` | the look: `wbs-ca`, `wbs-dark`, `mxl`, `apk`, `mccurdy-dark`, `mccurdy-light`, `wbs-uk`, `leitch`, `wireframe`, `autocad` |
| `<module>` | a module whose board (model details) is open |

## Groups and views

- The footer lists the groups in alphabetical order, `DOCUMENTATION` last.
- The schematic has an `API REFERENCE` key; the API (Application Programming Interface) reference has a `SCHEMATIC` link, and exports the entries shown (all, or those the search leaves) as CSV (comma-separated values) or JSON (JavaScript Object Notation).
- `DOCUMENTATION` opens the schematic: sheet 1 the system, sheet 2 the intercom (block diagrams), then every rack. The POOL MANAGER's `FLOW` view holds the same pools, filled with the flows of the moment.
- A group's key lists its views; a view's key shows it. In two racks, Shift + click puts it in the other rack.
- `MODE` (the `AC` lamp, or the middle of the `DR` knob) steps to the first page of the next group; with Control, the one before.
- `LAB TEST BENCH` shows in the `APK.audio` look only.
- A view's code loads the first time it shows; a view off screen stops its loops.

## Racks and pages

- A rack is ten units wide. A module's `data-rack-units` is its width.
- Blank plates fill what a rack leaves.

## Turning and moving

| Do | Gets |
|---|---|
| Drag a knob up or down | turn (200 pixels for the sweep; a 10-turn pot takes ten sweeps) |
| Drag 24 pixels on a stepped knob | one step |
| Shift, Control or a second finger while dragging | four times finer |
| Wheel | 1 % a notch, or one step |
| Double-click or double tap | the default |
| Control + click | 0 decibels (a knob or fader); a new source (an `INPUT` key) |
| Drag to a reference | it stops there and lets go: `DR` -10, 0, +10; a send `OFF` and unity; `PAN` centre; a fader unity |
| Hold a module's model number | its board: guide, circuit, settings, in and out; Escape closes |
| Rest the pointer on a control | its API (Application Programming Interface) call |

## Storage

- Settings are kept in this browser (`localStorage`); the keys are listed below.
- What the Tap runs (mixers, pods, players, lighting) is kept by the Tap.

## The Tap

- Without the Ward-Beck Audio Tap a face says `NO TAP` and its controls that need it are off.
- Every audio connection is signalled by SDP (Session Description Protocol); there is no default fallback.
