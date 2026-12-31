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

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### E1.31 Meters sACN

#### What it is for

This module sends the lamps of the meters as stage lights. Use it to show the level of the programme on LED strips or fixtures in the room.

#### How it works

sACN (Streaming ACN, ANSI E1.31) carries DMX lighting data over the network. The Audio Tap makes one bar for each channel of each meter. Each lamp of a bar becomes one fixture in its own colour. The first bar starts at UNIVERSE and ADDRESS, and the others follow. Four standard bars with RGB fixtures fit in one universe. A bar keeps its address when a source comes or goes.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Universe label** | Shows the universes in use, in yellow, or NO BARS. |
| 2 | **SACN DMX OUTPUT** | Turns the output on or off. The key lights while it is on, and its lamp blinks while packets go. It starts off. |
| 3 | **Rate screen** | Shows the packets each second, OFF, NO TAP or a fault. |
| 4 | **UNIVERSE** | Sets the universe of the first bar, 1 to 63999. It starts at 1. Click the screen to type a number. |
| 5 | **ADDRESS** | Sets the DMX address of the first bar, 1 to 512. It starts at 1. |
| 6 | **LIMIT** | Sets the most universes that it can use, 1 to 1024. It starts at 64. |
| 7 | **FIXTURE** | Selects RGB (3 channels), RGBW (4 channels) or DIMMER (1 channel) for each lamp. |
| 8 | **SCALE** | Selects the length of a bar: STD 41, EXT 57 or WIDE 16 fixtures. |
| 9 | **LAW** | Selects how the bar moves: POD-22, VU or PPM. |
| 10 | **UNLIT** | Sets the light of a lamp that is off: 0, 5, 10 or 25 %. |
| 11 | **LEVEL** | Sets the brightness of all lamps, 0 to 100 %. It starts at 100 %. |
| 12 | **COLOURS** | Selects CLASSIC (green, amber, orange, red) or MXL (blue for green, purple for yellow). |
| 13 | **PRIORITY** | Sets the priority of the output, 0 to 200. It starts at 100. The highest priority wins a universe. |
| 14 | **DEST** | Selects MULTICAST, which all lights can hear, or UNICAST to one address that you type. |
| 15 | **NETWORK** | Selects the network connection for the multicast. SYSTEM lets the computer select. |
| 16 | **METER** | Steps through the flows that can be a bar. |
| 17 | **PICK** | Puts the flow of METER in the list to send, or takes it out. |
| 18 | **DEFAULT** | Sends the buses of the console and the outputs of the router. |
| 19 | **ALL** | Sends every meter. |
| 20 | **RE-ADDRESS** | Gives all bars new addresses, from the first address. You must then patch the lights again. |
| 21 | **Not patched line** | Shows how many bars have no address. |

#### How to show the main meter on a strip of lights

1. Set the lights to 41 RGB fixtures, from universe 1 and address 1.
2. Step METER to the main bus of the console and push PICK.
3. Push RE-ADDRESS to put this bar at the first address.
4. Push SACN DMX OUTPUT until it lights.
5. Play music.

**Result:** The strip moves with the meter, with the quiet lamps at address 1.

#### How to send to one light controller only

1. Step DEST to UNICAST.
2. Type the IP address of the controller.
3. Push SACN DMX OUTPUT until it lights.
4. Read the Rate screen.

**Result:** The Rate screen shows packets each second, and only that controller gets them.

#### How to use the output with a lighting desk

1. Ask the operator of the desk which universes are free.
2. Click UNIVERSE and type the first free universe.
3. Set LIMIT to the number of free universes.
4. Set PRIORITY lower than the desk, or higher when the meters must win.

**Result:** The meters use only the universes that you set.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The Rate screen shows packets, but the lights stay dark. | The multicast goes out on the wrong network connection, or the light has a different universe. | Select the correct connection at NETWORK, and compare UNIVERSE and ADDRESS with the light. |
| A line says that bars are not patched. | The bars need more universes than LIMIT, or the module LIGHTING uses some of them. | Turn LIMIT up, pick fewer meters, or move UNIVERSE. |
| The colours are wrong. | FIXTURE does not agree with the type of the light. | Select RGB, RGBW or DIMMER as the light needs it. |
| The Rate screen shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

#### Good to know

- The same SACN DMX OUTPUT key is also on the circuit board of the POD-22.
<!-- /made:manual -->

## The map (default STD × RGB)

One bar per channel of every metered flow; 41 fixtures a bar (bottom first, PK last), 3 channels a fixture; four
bars a universe at addresses 1, 124, 247, 370; a bar never crosses a universe. The full table, the laws, the
patching and the wire are in the Tap's [docs/SACN.md](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/blob/main/docs/SACN.md).

## Where the work is

- Tap plugin: `Ward-Beck-Audio-Tap/apps/x-meter-sacn` (`/api/meter-sacn`), sender `utils/sacn`.
- The segments and colours are the POD-22's own (`POD22.WBSps.ca/web/pod22/scale.ts`, `colors.ts`); the Tap's test
  `mirrors_the_face` fails if the two differ.
- What the shared files need: [INTEGRATION.md](INTEGRATION.md).
