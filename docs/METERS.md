# How the XTM meters are built

The XTM's needles, bars and dials, and the rules they are built by. Read this before adding or changing a meter.

## Rules

1. **Never reinvent a meter.** A VU anywhere in the XTM (a router strip, a transmitter card, a deep-settings IN / OUT
   VU) is the console's own meter in miniature: `meterArt()` in `src/app.ts`, drawn with WebRouter's
   `renderArtMeterPair` / `artTemplate`. An N-channel bar meter is a micro POD-22 (below). Never hand-draw a new face.
2. **One movement, many faces.** The ballistics are the audio engine's; a face is only an engraving and a housing
   around the same needle law. A new housing turns or widens the law; it never brings its own ballistics.
3. **True standards, not smoothing.** VU is a second-order moving coil, PPM a quasi-peak integrator with an
   exponential release, both to their published time constants (below).
4. **0 VU = −18 dBFS** everywhere (`VU_AVERAGE_SCALE` in `ballistics/vu.ts`, POD-33 tones, the micro POD-22 scale).
5. **The theme picks the face.** Each theme wears its own meters (Ward-Beck M405, McCurdy, Simpson, Sifam, MXL); a
   theme's meter rules live only in its file in `css/themes/`. In MXL the theme wins over a face saved in a console
   (EEPROM or a loaded profile): MXL always shows its own meters, and the saved face stays saved for the other themes.
6. **Art over readouts.** A meter shows the level; it does not also print it. Faults go to the dot matrix
   (`setDotAlarm`), never as a paragraph beside a meter.
7. **N channels.** Every metering point shows as many bars as its source has (1 … 64; 5.1 is the everyday case);
   only the edges (sound cards, the two-needle VUs) stay stereo, with the channel bars beside them.
8. **Lazy.** Nothing is drawn for a meter that is not on screen; a needle is written only when its angle moved.
9. **One writer of the levels.** `engine.currentLevels` has one writer at a time. While an MXL feed meters
   (`engine.mxlFeed`), only the engine's block processor writes it (`wasm-levels.ts` or `js-levels.ts`); the TAP's
   level stream (`device-selector.ts`) writes it only when no feed meters. The two paths give the same values,
   RMS included (`block-rms.ts`), and the ballistics and the loudness use the rate of the samples they get
   (`meterRate`: the feed's rate during a feed, else the context's rate). The page load never sets the
   sensitivity: the model keeps it, and the knobs only draw it. Test: `tools/check-meter-rms.mjs`.

## Where things are

| | |
|---|---|
| VU movement | `src/audio/engine/ballistics/vu.ts`: ANSI C16.5 moving coil, a second-order mass-spring-damper by the bilinear transform. Simpson f0 2.16 Hz, ζ 0.815; Sifam f0 2.40 Hz, ζ 0.85 (`engine/types.ts` `createVuCoeffs`); presets in `src/audio/ballistics-library.ts` |
| PPM ballistics | `src/audio/engine/ballistics/ppm-standards.ts`: DIN 45406 (10 ms, −20 dB in 1.5 s), BBC BS 4297 / IEC 60268-10 Type II and the Ward-Beck M433 / M434 Scales 2 and 3 (10 ms, −24 dB in 2.8 s), Nordic N9 (5 ms, −20 dB in 2.0 s), fast digital quasi-peak (1 ms, −20 dB in 1.0 s) |
| Phase | `src/audio/engine/phase-correlation.ts`: correlation r, and the side (LEAD / LAG) from the sign of mean L·dR/dt (`phaseSideBlock`) |
| The needle law | `src/views/xtm/lib/scale-math.ts` (`vuAngle`, `ppmAngle`, `restAngle`): ±45° about the pivot |
| Needles per frame | `src/views/xtm/runtime/needles.ts`: `rotate(angle × data-gain)` on `xtm_needle_N`, skipped when unchanged |
| Round-window shell | `src/views/xtm/meter/meter-shell.ts` (face plate, lamp bloom, engraving, logos, needle, `chamber.ts` recess and bezel, `shatter.ts` glass) |
| VU faces | `src/views/xtm/faces/vu/` (Ward-Beck M405, McCurdy, Simpson, Sifam, standard), shared scale `vu-scale.ts` |
| PPM faces | `src/views/xtm/faces/ppm/` (Scale 2 / 3 and Type II, DIN Type I, Nordic, fast peak, McCurdy PGM) |
| MXL meters | `src/views/xtm/meter/mxl-variants.ts` (housings, scale options), `mxl-square.ts` (VU / PPM), `mxl-phase.ts` (PHASE, COS φ), `mxl-lissajous.ts` (LISSAJOUS) |
| Bars | `src/views/pod22-view.ts` (POD-22), `src/views/pod22-micro.ts` (micro POD-22: `Pod22Micro`, `Pod22Rack8`), `src/views/surround-pods.ts` (the 5.1 strip) |

## A face

A face is SVG engraved about the pivot with the `FaceContext` it is given (`faces/face-types.ts`): `polar(angle, radius)` and
`arc(...)` place every tick and number, and `ink` colours them. Because a face only ever asks `P` and `arc`, the same
engraving prints on the round window, a quadrant or a 270° dial: the housing hands it a polar function that is
already turned, widened and scaled. Add a face by adding a file to `faces/vu/` or `faces/ppm/` and registering it in
that folder's `index.ts`; never by copying a shell.

## The MXL meters

The MXL theme's meters are panel meters with an MXL blue face, white lettering, and the MXL logo on the dial.
Sixteen housings (`MXL_VARIANTS`), all worn at once by the four VU / PPM meters and the COS φ meter:

| Housing | Types | Pivot, sweep |
|---|---|---|
| round | L120, L96, L80 | middle, about 240° |
| bend | L96-L / -R, L80-L / -R | a round dial with a corner pivot, 90°, bending left or right |
| DIN square | F96, F72, F48 | middle, 232°; the quadrant's bezel and sloped blue inner frame round a face as wide as its window |
| quadrant | F96A, F72A (flush zero screw), F72B (raised cover plate), each also mirrored (-R) | a corner, 90° from horizontal (rest) to vertical (full scale) |

- **How a housing changes the law.** The ±45° law is multiplied by `data-gain` = sweep / 90 and turned by `turn`
  (−45° for a quadrant, +45° mirrored). "Same ballistics, just rotated." Anything that copies meter 0 (`meterArt`,
  the phase meter) must apply the gain too.
- **Clicks.** The MXL logo steps every MXL meter to the next housing (kept per browser, `xtm.mxl.meter.v2`; F72B
  first). A meter's caption steps its scale: VU the sweep of the round and DIN meters (own, 90, 120, 270°), PPM the
  PPM standard, PHASE (COS φ) its range (full −1 … 1 … −1, or power factor .5 LEAD … 1 … .5 LAG).
- **Face colours.** VU and COS φ: MXL blue (`#2654b4` → `#142f72`). PPM: a darker navy (`#183c88` → `#0b1f50`),
  so the PPM reads apart from the VU beside it (`faceStops`, `mxl-square.ts`). Unpowered faces are dimmer.
- **Needles.** VU a white flat pointer, PPM yellow.
- **The centre unit** (`shell/center-console.ts`): a wide plate (x 982 … 2218). LISSAJOUS in its middle and PHASE
  left of it, both the VU / PPM meters' size; right of them the VFD at 0.68 over MONITOR and HP
  (`css/themes/mxl.css`), then the MODE / SOURCE / DOWN / UP keys in a column down the right edge at 0.55
  (`renderButtons(place)`).
- **Size and place.** Every MXL meter is `MXL_FULL` (396, the unit's full height; `mxl-square.ts` G = 0.43). No
  LEFT / RIGHT frames: the four VU / PPM meters sit evenly either side of the plate (centres 261, 720 | 2480, 2939;
  `MXL_SHIFT`, `skins/wbs/frames.ts`). A wrapper `<g>` carries the move, so the meters keep their own coordinates
  (needles about `MX`, `meterArt`); Dual Meter mode clears it.
- **PHASE** (captioned PHASE, a COS φ dial). A stereo correlation is cos φ, so the dial reads it straight: 1 (in
  phase) at the middle, LEAD left, LAG right, −1 at both ends in red. It is always centred: where the VU / PPM
  meters wear a quadrant or a bend, it wears the DIN square or the round dial of the same size.
- **LISSAJOUS** wears PHASE's housing, with no movement (no zero screw). L against R turned 45° (after LikeDotAudio's
  APK.softapp.TEST.AUDIO.Goniometer): mono stands up M, L or R alone lean to their diagonal, out of phase lies
  along S. The trace is the engine's `lissajousBlock` (256 L, R pairs a block, `phase-correlation.ts`), drawn as
  white dots; a gain that drops at once and rises slowly holds the loudest point at 0.8 of the ring (at most
  +40 dB); the last four frames stay on, dimmer each frame (the phosphor). Its caption is plain lettering.

## Bars: the micro POD-22

Every N-channel bar meter is the POD-22 stood on end and drawn small (`pod22-micro.ts`): the POD-22's scale,
colours, ballistics and peak hold, with only the shell new. Bars go in pairs, each pair a set (1 px within a pair,
6 px between pairs), the scale small beside each pair, channel numbers at the foot: the transmitters'
`.rc-tx-bars` / `.rc-tx-pair` are the model ("those meters, those speeds, sizing and spacing"). Mono and stereo
transmitters keep the VU (stereo adds the green PHASE needle); wider flows show a bar per channel in its place.
Don't make a new bar style. The AMS-81 keeps its bar beside each fader.
The M452S Bit Spitter modules wear the 5.1 strip's pairs (`new Pod22Rack8(host, 8, true)`: wide bars, PK +6 0 -6
-12 -36 on both sides of each pair, at their own aspect, not stretched; user, 2026-12-06).
On a module the bars have no card: the plate shows through, the scale and channel legends in the plate's silkscreen
ink (`--wbs-ink`: light on dark plates, dark on paper), so they take every theme (user, 2026-12-06: "white silkscreen on
transparent"; `css/components/wbs-modules.css`). The big POD-22 strip keeps its theme face.

**Fader strips (M470F, M470R, M473), by theme** (user, 2026-12-09: "these meter should be the ams81 ones"; "in the Ward
Beck.ca mode and the Mccurdy.ca mode these Vertical vu meters should be the vertical vu needle meter... and into the
other views .com and mxl it should be a bar graph from ams81"): `Faders.WBSps.ca/web/strip-meter.ts` draws both. Ward-Beck.ca
and McCurdy.ca (`--strip-meter: vu` in their theme files) show one vertical VU at its one size, the loudest channel
(0 VU = −18 dBFS), the fader in the 100 px left of it; every other theme shows the AMS-81's bars, one per channel.
Only the one shown is driven.

## Housings in The Bucket

Bucket modules carry a meter at the top, the module's width less 10 % (`docs/MODULE-CONTRACT.md`). The deep settings
of a FILTERS or COMPRESSOR module put an IN VU and an OUT VU, each a module of its own, at either end of the panel;
they are the console's VU in miniature like every other.

## Checking a meter

- Look at it in every theme (`node tools/check-themes.mjs` checks the theme files; it does not look).
- Tone at 0 VU (POD-33, 1 kHz at −18 dBFS) must sit on 0 on every VU face.
- Step the MXL logo through all sixteen housings and the captions through their scales: the needle must rest on the
  scale's start and track the engraving.
- Headless screenshots: never click ENGAGE / POWER / START (the clicks reach the live Audio Tap).

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).

## Masking tape on a meter's black (2026-12-08)

A click on the black of a meter's case (under the window) sticks on a piece of masking tape and writes on it
(`src/modules/masking-tape.ts` `chinHtml` / `chinClick`); written empty it comes off. Where:

- Main meters, Ward-Beck.ca bezel: the skirt left of the zero screw (`meter-shell.ts` `meterChin`, store `xtm.meters`).
- Router output meters: right of the output's name; taped, the tape takes the name's place (`WebRouter/src/output-module.ts`, store `xtm.router`).
- POD-33 REF modules: the meter on top carries `REF n` on tape (store `xtm.pod33`); the red LEVEL (dBFS) knob is the REF's on / off.

## Loudness scope fills (2026-12-10)

User: "make the phases solid and the loudness solid all the way to zero … they should stack on top of one another".
Momentary loudness is filled solid down to the floor at the back; the level traces go over it, then the loudness line;
the phase band (−46 … −60 dBFS) is filled solid from 0° up to its trace, on top. Silence has no phase (sits at 0°).
Solid colours per theme: `fillLufsSolid`, `fillPhaseSolid` in `Loudness.WBSps.ca/web/dbfs/palette-*.ts`. McCurdy paper:
the scope's background is opaque (the wood behind it made the traces hard to read); other themes stay translucent.
