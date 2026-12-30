# Lighting as flows: lights are receivers, the console is a controller

Status: **design, not built**. From the owner, 2026-12-29: "think about lighting and sacn and flows of lighting more like
IS-12 and think of lights as receivers and console and controls and tally as the flow tally to the lighting
departments", and "each venue needs a few universes".

NMOS is Networked Media Open Specifications. sACN (Streaming Architecture for Control Networks) carries DMX (Digital
Multiplex lighting control).

## 1. The picture

| Thing | In NMOS terms | Today |
|---|---|---|
| One sACN or Art-Net universe going out | A sender, with its flow | Settings of one plugin |
| A fixture, a fixture group, a PTZ rig, a tally light | A receiver | A row in a fixed patch |
| The console, a lighting desk, LOGIC | A controller: it connects receivers to flows (IS-05) | Only its own faders |
| A level, a colour temperature, a scene, a cue | A property of a control object (IS-12) | IS-12 parameters exist |
| Tally: on air, preview | A flow of its own, offered to the lighting department | A slot in the PTZ frame; lamps in the TALLY bucket |

Sources of DMX today: LIGHTING (`/api/lighting`), the meters (`/api/sacn`) and PTZ (`/api/ptz`, `dmx`). Each claims its
universes so that two do not write one.

## 2. Venues and universes

A venue holds several universes. A universe has one purpose, so that a department can take one and leave the others.

| Universe of a venue | Carries |
|---|---|
| `base + 0 … n` | Light, one universe a floor or a truss |
| `base + 10` | Camera rigs: PTZ heads, pedestals, dollies |
| `base + 20` | Tally: one slot a camera, a microphone or a room |
| `base + 30` | Meters and house indicators |

- `base` is per venue (for example 101, 201, 301). The console refuses two venues that overlap.
- Changing the venue on screen changes what you edit, not what transmits. Each venue's output is its own switch.

## 3. Tally to the lighting department

- One universe per venue, read-only for the department: they merge or patch it as they wish.
- Slot = tally number. Value: 255 programme, 128 preview, 0 dark (as the PTZ frame today).
- Sent at sACN priority 100 by default, so a desk at a higher priority can override.
- The same state stays an IS-07 event and tally, for controllers that read events and not DMX.

## 4. Health

A receiver has a state ([MASTER-GUIDE.md](MASTER-GUIDE.md)): a venue holds universes, a universe holds fixtures.

| State | Colour |
|---|---|
| Frames leave, and the node answers | Green |
| Frames leave, nothing answers (multicast cannot tell) | Yellow |
| A universe is claimed by another source | Orange |
| Refused, or the output fails | Red |

## The IS-12 object tree

IS-12 is the NMOS control protocol: a tree of objects, each with a role, properties, methods and change events.

```
root
└─ lighting
   └─ venue (one object a venue)                 properties: name, base, enabled
      ├─ universe (one a universe)               number, purpose, priority, destination, state, claimed_by
      │  └─ receiver (a fixture, group or rig)   address, slot_count, connected_flow, level, health
      └─ tally                                   universe, programme, preview (read-only for the lighting department)
```

- A controller (the console, a desk, LOGIC) sets properties and connects receivers; it never writes DMX slots itself.
- A property change is an IS-12 notification, so every face, the POOL MANAGER and the lighting department see it at once.
- Today's flat parameters (`ptz/dmx`, the LIGHTING settings) become properties of `universe` and `receiver` objects.

## 5. Order of work

1. A venue list, each with its `base` and its universes (replaces the single `universe` of LIGHTING and PTZ).
2. The tally universe: the cheapest step, and the lighting department can use it at once.
3. Each universe as an IS-04 sender; fixtures and rigs as receivers.
4. IS-05 connection of a receiver to a universe and an address; the POOL MANAGER lists them.

## 6. To decide

- Does a venue come from PLACEMENT (the venue picked there), or from a list of its own?
- Are fixtures real NMOS receivers that other controllers can connect, or only the console's own patch shown that way?
  DMX fixtures do not speak NMOS, so the Audio Tap would have to answer for them.
