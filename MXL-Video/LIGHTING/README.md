<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# LIGHTING (MXL VIDEO)

The studio rig, by scene and cue (XTM#206, umbrella #185). Control only: keys, rings, faders, lamps and dot-matrix
screens. From SPOG's lighting editor (scenes, cues) and wysiwyg (the floors), without the picture.

| Model | Module | Controls |
|---|---|---|
| X780 | LIGHT SCENES (2 wide) | LIVE screen, SCENE ring (the armed cue), CUE BACK / GO, FADE ring, MASTER fader |
| X781 | LIGHT CHANNELS (2 wide, one a floor) | the floor's yellow name (double-click: rename), KEY, FILL, BACK, SET faders |
| X782 | sACN OUT (2 wide) | DMX OUTPUT (lit = on, blinks while sending), packets a second, PROTOCOL (sACN or Art-Net), UNIVERSE, SLOTS, PRIORITY (sACN only), NODE (click: type the address; Art-Net needs one) |

- `web/index.ts` exports `bucket = { id: 'lighting', title: 'LIGHTING', order: 140 }` and `mount(stage)`.
- Tap plugin: `Ward-Beck-Audio-Tap/apps/x-lighting` (`GET/POST /api/lighting`), every control an IS-12 parameter
  (`lighting/…`; GO and BACK actions). The patch: one universe a floor from 101; KEY, FILL, BACK, SET at
  `address + k × slots` (DIM 1 slot, DIM+CCT 2 slots: intensity, colour temperature 3200 … 5600 K).
- Art-Net: ArtDmx to the NODE's IPv4 address only (UDP 6454), the same universe numbers; no ArtPoll discovery.
- Off until DMX OUTPUT is pressed; only the `full` and `lab` install profiles send. See the Tap's docs/SACN.md.
- What the shared files need: [INTEGRATION.md](INTEGRATION.md).
