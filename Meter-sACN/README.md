<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# Meters sACN

Every lamp of every meter as a DMX fixture in its own colour, sent by the Ward-Beck Audio Tap as sACN (ANSI E1.31).

> "in the pod 22, I would like the ability to express this as SACN lighting", "the number of lights as fixtures",
> "each is a COLOUR", "AND THE DMX gets generated for all the VU meters", "there should be a button for sacn dmx
> output" (user, 2026-12-19)

Not a module: a key and its settings where the meters are set.

| Export (`web/index.ts`) | Where |
|---|---|
| `mountSacnKey(el)` / `sacnKeyHtml()` + `bindSacnKey(root)` | the **SACN DMX OUTPUT** key alone: square LED push button, lit = on, lamp blinks while packets go, a dot screen of packets a second (OFF / NO TAP / a fault) |
| `mountSacnSettings(el)` | the key and the rings UNIVERSE, ADDRESS, LIMIT (the universe limit), FIXTURE, SCALE, LAW, UNLIT, LEVEL, COLOURS, PRIORITY, DEST, NETWORK (the multicast's network interface), the meter list, RE-ADDRESS, the count of bars not patched and the yellow label of the universes in use (the Tap page) |
| `mountPod22SacnOut(out, circuit)` | the POD-22's circuit board: OUTPUT = sACN DMX, the CIRCUIT path ends in "sACN" while on |
| `mountSacnTapFace(el)` | one module for the Tap page |

The key writes the Tap parameter `meter-sacn/enabled` through `POST /api/params`; the rings `POST /api/meter-sacn`.
One poll (1 s) is shared by every mount on screen (`web/sacn-api.ts`). Default **off**.
The settings also hold the **meter list**: the **METER** ring steps through every born audio flow of the Tap
(`GET /api/meter-sacn/flows`), **PICK** puts it in `meters` or takes it out. With no list, **DEFAULT** lights the
console's buses and the router's outputs, **ALL** every meter (`every_flow`). A bar keeps its DMX address when flows
come and go and when the list changes; **RE-ADDRESS** lays the bars out afresh. A click on the UNIVERSE, ADDRESS or
LIMIT screen types the number.

## The map (default STD × RGB)

One bar per channel of every metered flow; 41 fixtures a bar (bottom first, PK last), 3 channels a fixture; four
bars a universe at addresses 1, 124, 247, 370; a bar never crosses a universe. The full table, the laws, the
patching and the wire are in the Tap's [docs/SACN.md](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/blob/main/docs/SACN.md).

## Where the work is

- Tap plugin: `Ward-Beck-Audio-Tap/apps/x-meter-sacn` (`/api/meter-sacn`), sender `utils/sacn`.
- The segments and colours are the POD-22's own (`POD22.WBSps.ca/web/pod22/scale.ts`, `colors.ts`); the Tap's test
  `mirrors_the_face` fails if the two differ.
- What the shared files need: [INTEGRATION.md](INTEGRATION.md).
