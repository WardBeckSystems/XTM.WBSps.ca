# XTM design rules

How the XTM looks and behaves, and why. Each rule came from a correction while the XTM was built (2026-11 to 2026-12).
`MODULE-CONTRACT.md` is the markup that carries these rules; `METERS.md` is how the meters are built.

## The idea

The XTM is a Ward-Beck console you can open in a browser: an XTM-4 meter bridge and a POD-22 on top, and below them
**The Bucket**, a frame of 3U Ward-Beck modules. Everything is a module with its real model number, lettered and lit
the way the hardware was. The work is done by the Ward-Beck Audio Tap (`localhost:8467`); the XTM is its face.
The Tap address comes only from `tapBase()` (`src/core/tap-base.ts`): the page's own origin when a Tap served it,
else `http://localhost:8467`. `node tools/modular-check.mjs` fails on any other literal Tap address (#47).

## 1. Show, don't tell

1. **Less is more.** Every fact has one place. Never show the same thing twice; no badge restating a title, no
   readout restating a lamp, no suffix repeated down a list.
2. **Art and lamps over readouts.** The panel art, the LEDs and the needles carry the state; explanations go in a
   tooltip. Icons over words on keys, the full name in the title.
3. **If it glows, it goes.** Lit (green) means live and on screen. The selected input glows everywhere it shows: its
   key, its ring, the big eye. Nothing glows for decoration. Screens are green while their stream is live, blue for
   Bluetooth.
4. **Faults are seen across the room.** A fault is two lines of big dot matrix, inverted and blinking, in the colour
   of the function of its face (`setDotAlarm`, `src/views/xtm/lib/dot-name.ts`; the sign `error`); the explanation
   only as its tooltip. A screen reader announces it once per alarm (its text a `role="alert"` node, never re-inserted
   while it blinks).
   A module whose Tap is away says **NO TAP** on its name screen, inverted and steady (the sign `offline`; the
   sentence only as a tooltip; XTM#54); an alarm still wins over it.
   A press on any screen that says NO TAP opens SETTINGS at DOWNLOADS, with the key of this computer's system lit (no
   key on a phone or an unknown system). `src/app/no-tap.ts` finds these screens in every
   view, so a module only writes NO TAP and never its own link (#151).
   A key that the Tap refuses (409 `{"refused"}`, for example TEST MODE off) carries the alarm on the key itself:
   **TEST MODE** over the key until the Tap refuses nothing (`keyRefused` / `paintRefused`,
   `src/views/xtm/lib/refused-key.ts`; Ward-Beck-Audio-Tap #10).
5. **No needless content.** No headers, subtitles, status lines or details text. A control that lived in a header
   moves onto a module.
6. **Colour says the function; inverted dots say error or offline; a leading `:` says it can be changed** (XTM #428,
   owner, 2026-12-31). Colour guides the eye: input, equalizer, dynamics, effects, auxiliary, group, main, monitor,
   communication, system. One table: `src/core/functions.ts` and `css/components/function-colours.css`
   (`data-function`, `--function-*`). A window is inverted only while it is in error or offline (`data-sign`), and
   keeps its colour, so it still says where the fault is. A window that can be changed starts with `:`, two extra
   columns of dots; a window without it is a read-out. Yellow no longer means a label of the user. The full rule is
   [MASTER-GUIDE.md](MASTER-GUIDE.md) section 1; `npm run test:window-signs` holds it.
7. **Partly on has its own look** (XTM #409). A key or a lamp that is on for only some of its parts is lit with its
   upper left corner cut away, says PARTLY in its tooltip, and has `aria-pressed="mixed"`
   (`src/modules/partly-lit.ts`; [MASTER-GUIDE.md](MASTER-GUIDE.md) section 2).

## 2. Modules

1. **Only modules.** Every view below the POD-22 is a bay of Ward-Beck modules and nothing else (`MODULE-CONTRACT.md`).
2. **Lettering.** Brand top left by theme (WBS, MXL, BWB on British Ward Beck, nothing on McCurdy), the model number top right (every face has one,
   since 2026-12-17: a module with a network port has the port, M9875), what it does at the foot, on the screw's line: one line centred on the 3/4; too long, split either side of the screw on the 1/4 and 3/4 (" / " is the split; src/modules/foot-title.ts, 2026-12-06). The name is always whole, never "…": a half still too long closes the space between its letters, then takes smaller ones (tools/check-module-cards.mjs --dir fails on a name that is cut). Readouts are dot matrix, their names silk-screened in legend ink (the data tab's HUD).
3. **Hardware.** Mini black Robertson cheese-head screws in an aluminium-edged hole (`--wbs-screw`); never Phillips
   or slotted. Ward-Beck is Canadian.
4. **Keys are wink switches.** Out: two shutter blades meeting at a slit, the legend etched grey. Latched: the
   shutters open on the green core, the legend white. One look at a row of keys says what is in.
5. **Screens are dot matrix, in the colour of their function** (red before XTM #428; section 1 rule 6). Pickers,
   names and values sit on 5 × 7 dot-matrix screens, never under 10 px a character. One that can be changed starts
   with `:`. A long one-of-N list becomes a **setting ring**: a two-row screen with BACK / NEXT that loop round, a
   click on the screen for the whole list (`dot-step.ts`). A nameable screen opens a QWERTY of square white keys
   when clicked (`dot-keyboard.ts`). A pick of ten or more streams opens as the **STREAM MANAGER**
   (`stream-manager.ts`, user, 2026-12-06): families (same first 4–6 characters) under a heading that folds; an
   output (`<source>.EQUALIZED`, `.COMPRESSED`, `.GATED.COMPRESSED` …) indented under its source, named by what was
   done and the module that did it; typing anywhere in the open list filters it. **Dot matrix is a fixed width, always** (user, 2026-12-06): every character the
   same cell everywhere, never narrowed to fit. A key label is shortened to the screen's cells (`fitDots`: PRO,
   CONSMR, NONAUD, SAME A, PH 180, INVAL, 44.1K); a longer name shows its start and scrolls.
   **MXL: the intercom is blue** (user, 2026-12-10): in the MXL theme every red of INTERCOM (COMS screens, the lamps
   in the keys, TX lamps, the live-line ring) is the MXL's blue `#3aa8ff`; yellow names and green RX lamps stay
   (css/themes/mxl.css, "INTERCOM in blue").
6. **Meters at the top**, the module's width less 10 %. Never a new meter face (`METERS.md`).
7. **Hold the model number** of a FILTERS or COMPRESSOR module to see inside it: the module moves to the first place
   and the rest of the bucket becomes its deep settings, modules of PCB green: IN VU · PREAMP · its measured curve (3)
   · SETTINGS (3) · OUT VU. The curve is measured on the module's own DSP, not drawn from a formula.
8. **Without the Tap** a bucket is still drawn in colour, nothing lit, with a note that it needs the Ward-Beck Audio
   Tap; never greyed out. **Always hunting** (user, 2026-12-10): while the tab is online and in view the lit input is
   applied again the moment the Tap answers; with no Tap the first click or key asks for a tab to share
   (`huntInput`, `src/app/input-assign.ts`). Every Tap request says `targetAddressSpace: 'loopback'` (Chrome's Local
   Network Access), and a flow that failed is tried again after 15 s (`src/core/local-network.ts`).
9. **400-series knobs** (style guide, user, 2026-12-07; `panelKnobSvg` in `src/modules/insert-rack.ts`). Moulded
   black Bakelite lit from the top left, no flutes: skirt `#3c4047 → #1d1f23 → #0b0c0e`, black cap
   `#4d525a → #22252a → #101215`, crevice strokes `#08090b`, index and pointer lines `#f3f5f8`. **Non-winged**: base,
   stepped bevel (0.8), raised cap (0.68), the index line from the centre to the cap's edge. **Winged** (`wing`): the
   outer ring of a concentric switch, a tapered tab each side (`#15171a → #3a3d43 → #0e0f12`), the white pointer on the
   reading tab, a moulded rib on the other, a recessed collar (0.7) for the small knob on it (`onRing`, same `at`:
   only its cap takes the pointer). Line ticks and legends in the silkscreen ink, Helvetica 700, a true minus `−`,
   sub-legends a size down (`small`). The M402B's dial (B 402-04-005): gain 0 at the bottom, "+ 0 −", boost up the left
   to 10 at −30°, cut up the right to 15 at +30° (`arc`), the frequencies small round the bottom arc, the band's name
   over the top.
10. **Knobs: one drag law** (user, 2026-12-13, with a picture of the DR knob: every knob poor on a touch screen and
   too quick with the mouse; drag up and down with a finger, more movement for a change). Every knob turns through
   `src/modules/knob-drag.ts` (`knobDrag`, `knobDragTravel`, `wheelNotches` / `wheelTurn` / `wheelTravel`, `installKnobLaw`);
   no bucket keeps its own copy. It changes only how the hand maps to the value, never the value or what is stored.
   - **Drag**, mouse, pen and finger alike: up or right turns clockwise, down or left anticlockwise.
   - **200 px for the whole sweep** (it was 160 px in the buckets, 14 px a step on the DR, 3 px a dB on the browser
     monitor). A **stepped knob** (a selector like the DR, a word knob, any linear knob of 12 positions or fewer, an
     endless encoder) moves **one step for each 24 px**, counted from where it last stepped, so a hand resting on the
     edge never chatters.
   - **Fine:** Shift or Ctrl held, or a second finger resting anywhere: 4× finer (800 px a sweep, 96 px a step).
     CTRL + click on the press is still the reset (`ctrl-reset.ts`); Ctrl pressed during a drag is fine.
   - **No jump:** a press turns nothing until it has moved 4 px, and the turn counts from there. A tap
     changes nothing; nothing jumps to the finger. A drag is not a click (the click after it is eaten).
   - **Wheel:** one notch is 1 % of the range (at least the knob's own step; a quarter with Shift / Ctrl), or one
     step of a stepped knob. A touch pad's small deltas add up to notches.
   - **Touch:** `touch-action: none` on the knobs only (the page still scrolls elsewhere), pointer capture,
     `pointercancel` ends the drag like `pointerup`. A **double tap** is the knob's double-click: its reset to its
     default where it has one.
   - **Touch screen (finger or pen):** a touch on a fader or a smooth knob opens a full-screen bar graph
     (`src/modules/touch-bar.ts`): the top of the screen is 100 %, the bottom 0 %. The opening touch changes nothing.
   - **Keys** stay each knob's own (the arrows a step).
   - **Single click:** a click that did not turn shows a − and a + key beside the knob, one step a click
     (`src/modules/knob-step-keys.ts`), so that no knob needs a drag (WCAG (Web Content Accessibility Guidelines)
     2.5.7). Escape, a press elsewhere or the wheel closes them.
   - **Elma knobs** (AMS-81, M470F pans and sends, A566, matrix, cinema processor, loudspeakers) are an invisible
     range over the art: `installKnobLaw` drives them by the law (no native sideways slide, no jump to the finger)
     and gives them the wheel. The endless wheels (headphone level, M475A and deck pages, deck knobs) take the same
     drag.

## 3. The Bucket

1. **Everything is a ratio.** A module is a 3U panel, 1.6 wide × 5.25 tall, all one width; a wide module is a whole
   number of widths (`--rack-units`). Drawn at 175 × 574.2 px and zoomed together (`src/app/rack-ratio.ts`).
2. **Ten to a bucket.** (The word is BUCKET, never bucket: "consoles are not made of racks... they are made of buckets", user, 2026-12-16.
   Code names, API paths and saved keys keep `rack`.) A bucket is ten modules wide; fill a short bucket with copies or natural additions. Except
   COMPRESSOR and FILTERS: two buckets of eight each (user, 2026-12-06), four of the same pair a bucket (COMPRESSOR
   M466 + M467 ×4, twice; FILTERS M464 + M462 ×4, then M404 + M462A ×4), the second bucket starting on
   `data-rack-break="rack"` (InsertFace.rackBreak; blanks fill the row before it, so on screen it starts a row too).
   COMPRESSOR buckets: four M466 + M467 pairs then two M406B Compressor/Limiter (de-ess) each, ten wide (2026-12-06).
   COMPRESSOR buckets: bucket 1 four M466 + M466M meter, bucket 2 four M466 + M467 gate, each ending M406B + M406M meter (2026-12-06). A meter module (InsertFace.follows) has no DSP: it reads the module beside it, its keys kept in the browser.
   FILTERS bucket 2 ends with two M462B (ten); bucket 3 is M404 + M402B ×4 (the M402B Effects Equalizer, 2026-12-06). Blank panels are blank modules with their own screws.
   Every bucket is left anchored: the modules from its left edge, whole blank modules after them on the right, what
   is under a module's width plain panel at the right end; a full row gets no blank. Monitoring too (its old sticky east,
   `data-rack-align="east"`, is still in `rack-ratio.ts` but no bucket wears it).
3. **Split only at the centre.** A narrow window (a phone) shows a bucket as two rows of five, never 6 + 4.
4. **Fill the bank.** Ten is a minimum, not a cap: a short bank holds as many modules as fit across. Only what the
   whole bank cannot hold spills to another tab (`receivers 2`, `#receivers-2`).
5. **No rails, no padding, no gaps, never a scroll bar.** Modules stand flush against the POD-22 and the footer,
   their tops and bottoms always in view; a 2 px line in the footer's colour marks the top of The Bucket.
6. **The window decides the layout, by geometry, not breakpoints.**
   - Quadrants: 2400 px wide and up, or 1600 wide and so short the meters would take half the height: meters |
     loudness on top, two buckets below (click a tab: the left bucket; Shift + click: the right one). In the meters'
     column the POD-22 sits right under the meters and the 5.1 strip below the POD-22, never beside it. The two
     buckets wear one module height and meet flush at the split.
   - Over two monitors: split at the seam; meters and buckets never straddle it (`src/app/monitor-seam.ts`).
   - Small (a phone, a tablet: touch with a short side under 1100 px; or any window under 600 px tall): the meter
     bridge and the POD-22 across the top (upright and sideways), the loudness scope below and the footer bar (logos,
     cog, tabs) always at the foot (`css/components/small.css`). A bucket picked in the footer takes the loudness's
     place (`html.xtm-small-rack`): upright it fills what is left under the POD-22; sideways the meters scroll away
     and the bucket has the whole height, its modules' tops and bottoms whole.
   - Under 420 px tall: the meter bridge alone, as tall as the window.
   - Ctrl / ⌘ + click a footer tab: that bucket alone in its own window.
   - A bucket wider or taller than the screen: a drag on the aluminium (a module's top strip, trims and foot, a blank)
     pans it under the hand (`src/app/rack-pan.ts`); keys, knobs, screens and screws keep their clicks.
7. **The footer** holds the views in its drop-ups (`src/app/lower-unit-switcher.ts` `GROUPS` is the one list; the order
   is in the footer note further down: INPUTS · OUTPUTS · CONSOLE · PLACEMENT · FILTERS · DYNAMICS · MIXERS · EFFECTS · MONITORING,
   then INTERCOM · TURRETS · PANELS · TIMING · CAPTURE · MOIP · NMOS · TONES · ANALYZERS · LOGIC · DOCUMENTATION, last). A new
   view joins a group. **A group's key keeps its name** (product review 2.3): the view open in it is a small second line
   under the name (none when it says the same). The first press after another group returns to the view last open in
   this one (kept per browser, `xtm.group.last.v1`) and opens the group's list (#314); a
   press while the list shows steps on to the next view or tab, round. With the list shut again (a click elsewhere,
   Escape), a press steps to the view's next tab, and on its last tab opens the list. (PLACEMENT keeps its own cycle of
   maps.) (APK.audio's two buckets keep their pairs: each press routes the next pair.)
   **FIND** (product review 2.4): the last key on the bar (across the top of the cog's page), a box over every view's
   name, its group, its tooltip and the model numbers the tooltip names; each hit says its group, a click or Enter opens
   it. A view's tooltip names the standards and models in it, so FIND finds them ("AES67": receivers, transmitters,
   distribution, Discovery, DMF). FIND is also at the head of the Settings page (the cog), always, whatever the
   footer's rows (on two rows the bar hides its own): the same search (`makeFind`), focused when the page opens, Esc
   clears it, Esc again leaves the box, a third closes Settings (product review S6, XTM#55). **GUIDES**, the right-edge side bar, shows only on the SETTINGS page (user, 2026-12-10: never over the buckets); its first card is MANUAL, the Tap's manual on GitHub Pages (`wardbecksystems.github.io/Ward-Beck-Audio-Tap/manual/kit.html`, the kit page first) in a new tab (product review S2, XTM#61); Settings is
   controls only.
   **One name per concept** (product review 2.5), on faces, tooltips, the Tap's manual and here; ids and addresses
   stay as they were:

   | Concept | Its name | Id / address | Not |
   |---|---|---|---|
   | the network receivers | RECEIVERS (view; its tabs RECEIVERS / RX 1-8 / RX 9-16, named before it is first shown, XTM#58), RX-8 (the module), RX 1-8 (its lines), S482 (the AUDIO MONITOR module of each line in the RECEIVERS tab), CH 8 (the router input it plays on) | `receivers` | "Network and MoIP flows", CH 9 / CH 10 |
   | the signal-flow view | DMF | `pipeline` | "MXL", "DATA CONSOLE" |
   | the transmitters | TRANSMITTERS (view), X67-n (each) | `mxl` (opens the view only; the MXL skin is `?mode=mxl` or `#<view>/mxl`) | |
   | the intercom | INTERCOM | `coms` | |
   | the AutoFaders | AUTOFADER | `p160` | TURRET (a TURRET is an M7886 announcer turret, in INTERCOM) |
   **Hidden views** (2026-12-12): no footer key, no FIND entry, never picked to fill a quadrant; only the address opens
   one (lower-unit-switcher.ts `HIDDEN`). `#m4000`: the IMS LANTIME M4000 time code bucket, from the PRIVATE
   IMS-M4000.WBSps.ca, a git-ignored clone at the XTM root (never a submodule: public CI cannot fetch it), found with
   `import.meta.glob`, so a build without the clone has no such view; deploy.py's build (FTPS) carries it.
   `#meinberg2` (2026-12-16, the same repo): CELL-GNSS 300 and SYS-CLK 100, the phone's GNSS time, its 1PPS and the
   comparison with NTP; the MEINBERG badge of each bucket opens the other.
   **TIMER** (TIMING, 2026-12-12; Timer.WBSps.ca): the UP/DOWN TIMER after the SPOG dual timer, two modules two wide,
   M752U-A and M752U-B: a red dot-matrix screen (the count, "-" while counting down, the colons blinking at 10 / 5 s; over it
   UP / DN, the rate and what the last key did, never the count twice) over a 4 × 5 keypad of the INTERCOM modules' black
   keys, the SHIFT legend small over each, lamps in SHIFT / INPUT / PRESET / START/STOP. The TAP runs both (wbs-timer,
   /api/timer) and sends each as LTC on wbs-ltc-timer-a / -b: up runs forward, down each frame one less, stopped the one
   frame, INPUT the time of day; M752R reads them.
   **LTC** (SCIENCE, 2026-12-06): seven timecode modules TC24 TC25 TC29 TC30 TC59 TC60 TC100 (29.97 / 59.94 drop
   frame), three generators each — UTC (the NTP-disciplined clock, frame 00 on the second, lamp lit while NTP is
   synchronized), COMPUTER TIME (local time), OFFSET (UTC plus a zone offset picked on its red screen) — each its
   own mono 48 kHz transmitter from the TAP (LTC.WBSps.ca/rust, groups .161 … .181), running while its RUN key (a square lamp
   key like the M490's CH ON) is lit. The timecodes in three colours of dot matrix (UTC green, COMPUTER TIME blue,
   OFFSET yellow), shown only while the generator runs; TC100 UTC always runs (its RUN lit and locked) and M752R reads it when nothing else is picked; first in the bucket the MXL clock (TAI at 100 fps, the 48 kHz sample index, LEAP 37 s): everything recorded carries TC UTC 100 from it (SPROCKETS files named and foldered on the local clock), the other generators are for convenience; the model is M752G on every generator (TCG24 … TCG100 and TCGMXL until 2026-12-17; TAI always runs too), the foot tells the rate, SMPTE LTC | GEN <rate>; the PRE-MIX bucket in MIX: two M457 4×2 pre-mixers (four modules wide: a red input selector, SENSITIVITY, MIXER LEVEL, signal lamp, A / B per input) and the M457A master, their summing point (MIX / EXT, a red EXTERNAL selector, MASTER LEVEL, VU), Tap PreMix.WBSps.ca/rust; the vertical VU one size on every module, the M466M / M467's (vuSize, fitVuMeters for wide modules); every footer logo push a full reset to that theme as it starts (its stored meter, MXL's housing / sweep / COS φ forgotten); the transmitters by group (a group starts its module, its name yellow and the user's, each transmitter's yellow name the user's and where it comes from in silkscreen under it); legends white silkscreen (the theme's ink). **M752R** beside them (2026-12-06), the reader: a red receiver pick (the
   started LTC first, then every flow), what it reads on green dot matrix with LOCK / DF / CF / PAR lamps, the rate and
   user bits, and the 80 bits of each word as a 16 × 5 dot grid (sync word amber); the TAP decodes (reader.rs). Its raw AUDIO (scope + level) only in the circuit weeds: hold M752R to show it, hold again to hide it. Its POP OUT
   key opens `/tcr`: what it reads alone, one dot-matrix screen as wide as the window (SVG, scales to a wall),
   green while it reads, red when the timecode is lost.

### The listen keys (the standard, XTM #398)

Each strip has four keys: SOLO, PFL (pre-fader listen), AFL (after-fader listen) and SOLO SAFE.

- **PFL and AFL change only what the operator hears.** They are two listen buses of their own (`wbs-faders-pfl`,
  `wbs-faders-afl`). MASTER, SUB, AUX and the tracks are the same with and without them, sample for sample.
- **SOLO has one mode for the console**, `solo_in_place`. Off (the start): SOLO goes onto the AFL bus and the programme
  does not change. On: MASTER and SUB carry only the soloed and the SOLO SAFE strips, and the key reads SIP in red.
  The mode and the place of PFL (`pfl_point`) are on the circuit board of the Cue/HP monitor module.
- **A change of the mode puts every SOLO out first**, so it never cuts a strip from the programme by itself.
- **The keys are of the moment.** A lit SOLO, PFL or AFL is not saved, so a restart never comes back with strips cut.
  No snapshot holds a listen key, the mode or the PFL place. None is in the change log: an undo never presses one
  (`without_undo()`).
- **The monitor modules have the solo inputs.** Each M475A shows PFL and AFL beside its INPUT. A lamp is amber while
  a key holds that bus active (its trigger), and green while the module plays it. The monitor goes back to its source
  when the last key goes out.
- **SOLO ASSIGN says if a module obeys the solo inputs** (XTM #452): OFF, DIRECT or LOGIC, on the circuit board of
  each M475A. DIRECT: the module plays PFL, else AFL, by itself. LOGIC: an ARMED program says what it plays, and may
  ask for DIM or MUTE; these are joined with the keys of the operator, which never change. With no ARMED program the
  module acts as DIRECT and reads `DIRECT: NO PROGRAM`. At the start the Cue/HP module is DIRECT and each other
  output is OFF. One rule decides for every monitor module (`solo_now`, Module-Core `utils/rackio/src/listen.rs`).
  The SOLO IN key on the front turns SOLO ASSIGN to OFF or to DIRECT.
- **SOLO CLEAR is one action** (XTM #404): `POST /api/faders {"listen_clear": true}` puts every SOLO, PFL and AFL out
  under one lock. Each door to it is lit while one of them is on, and names the channels in its tooltip: SOLO CLEAR
  on each M475A, S/OFF on the M524A, SOLO CLEAR on the M460 in the console, and a key of the Stream-Deck. P/OFF on the
  M524A puts out PFL and AFL only. SOLO SAFE and the mode of SOLO never change.
- **A tap latches, a hold is momentary** ([MASTER-GUIDE.md](MASTER-GUIDE.md) §6).
- The parameters: `faders/<n>/solo`, `/pfl`, `/afl`, `/solo_safe`; `faders/solo_in_place` (marked `on_air`);
  `faders/pfl_point`; `faders/listen_clear`; the read-only triggers `faders/listen/pfl`, `/afl`, `/active` and
  `/solo_in_place`; `headphones/solo_assign`, and the read-only `headphones/solo_control` and `headphones/solo_by`.
  The two presses for turning solo in place on while a show is ON AIR are
  the work of XTM #400; LOGIC and the control protocols act at once.

### FADERS (MIX)

Ten M470F fader modules (Faders.WBSps.ca; TAP Faders.WBSps.ca/rust, /api/faders), 1-8 mono, 9-10 stereo (2026-12-06). Each has two
pages, turned by the key at its foot: FADER (the red input selector, PAN / BAL, the AMS-81's P&G fader with the channel's
meter bars, the fader as tall as the module allows; SOLO bottom left, CH ON bottom right, the page key between) and ROUTE (the M470C's MASTER 1 · 2 and SUB 1-6 assigns, the pan between each pair; the M470A's four
AUX sends, PRE lit = before the fader). The ROUTE page is the M470R (the assignment module; the fader page is the M470F; AUX 1-4 stacked top down): M1 · M2 and SUB 1-8 as the M470A's tall
wink keys, names silkscreened outside (odd left, even right, the highest pair on top), the shutter's halves parting
left and right over a yellow lamp; M1 and M2 red. Then SENS (the input trim, ±20 dB), then
the AUX sends two by two (AUX 4 · 3 over AUX 2 · 1), each as the M520's, an ON key over a PRE / PST key left of its knob.
Both modules carry the insert enables FLT and COMP over the name: hard-wired over MXL, SENS → FILTER (CH 1-8 M404 …
M404.8, ST 9 / 10 M464, M464.2) → COMPRESSOR (CH 1-8 M466 … M466.8, ST 9 / 10 M406B, M406B.2) → fader (faders.ts filtId / compId).
Hold the M470R's model number (0.6 s): the M470R goes to bucket position 1 and the rest of the bucket is its microphone
(Faders.WBSps.ca/web/mic-panel.ts, 2026-12-06), PCB green as a module's deep settings: MIC (5 units, the mic in
silk screen with its polar pattern over it) and SET (4: MAKER · MODEL rings with BACK / NEXT, a click on the screen lists
them all; TYPE and PATTERN screens, PATTERN a ring when the mic has more than one, cardioid first). The catalogue is the
microphones/ folder (from recordinghacks.com, see microphones/README.md: 1,962 mics, 205 makers): `node tools/build-mics.mjs` → public/microphones.json,
fetched when a mic panel first opens; its body/ and pattern/ SVGs, with render.ts, draw the picture. A channel's mic is
kept in the browser (xtm.faders.mics). Address #faders/<skin>/m470r.<n>; CLOSE, Escape or holding again: back to the bucket.
A gooseneck mic (body gooseneck: podium, lectern, talkback) is live (gooseneck.ts): a chain of segments on a desk
flange that sags slowly under its own weight (about 80 s from standing to the desk), the pattern riding the capsule;
drag it and the neck bends after the hand (FABRIK, a coil's tightest bend per joint), let go and it sags again.
Each M470F has a yellow name screen over its foot keys (dot keyboard, localStorage xtm.faders.names). With two buckets showing (APK.audio, quadrants), ROUTE opens the FADER ROUTE bucket (all ten on their ROUTE page, column
for column) in the other bucket: up top when the faders are at the bottom, and the other way round; FADER there puts that
bucket back. The TAP transmits FADERS MASTER (2 ch), SUB 1-6 and AUX 1-4.

**AUX SENDS** (XTM #431): a bucket of its own (view `auxiliarysends`, stage `auxiliarySendsStage`, group CONSOLE), so
the channel faders never change their job. Eight M470S strips a bank, each with one fader: the send of its channel to
the auxiliary bus that the M479S picks (`data-mf-send`, never `data-mf="lvl"`; it writes only `{ch, aux, …}` and never
moves the map). The face is read from across the room: a band and the caps in `--function-auxiliary` (fallback
`#b9a3ff`), `A3` on each cap, a screen `AUX 3`, and a scale of its own class (`send-scale`, true decibels, 0 three
quarters up) that every look shows. The picked bus is a view of one window (`sessionStorage`
`xtm.window.auxiliarysends.v1`, never in a `.WBS` file). The SENDS key of the M470B sends `xtm-auxiliary-sends`;
`src/app/switcher/auxiliary-sends-turn.ts` (pure) picks the bucket: with one bucket it turns, with two the other bucket
turns and FADERS stays, and SENDS on the lit key gives the bucket back. The view is in `CONSOLE_BANKED`, so its bank
moves with FADERS; `keepLastView` leaves it out, so a new start never opens on it. A touch on the printed `A3` of an
M470R or `AUX 3` of an M479 (`data-auxiliary-open`) opens it on that bus.

**OWN CONTROLS** (XTM #442): one module, the M5206, in a bucket of its own (view `owncontrols`, stage
`ownControlsStage`, group CONSOLE; built when it first shows). Eight free knobs and eight free keys; a place holds a
*copy* of a parameter of the Audio Tap's registry, so the source stays where it is. The choices are in
`xtm.own-controls.v1` (`src/core/own-controls.ts`, pure: a list that is not sure gives free places), in each browser,
and the console file carries them. TOUCH THE CONTROL (`src/app/control-pick.ts`): a clear shield over the racks (below
the footer, so the bucket menu still works) takes the press; the control under it is found with `elementsFromPoint`,
so nothing moves and nothing is sent. A key that only turns a page (`data-view-key`, a bank key) is passed on. The
parameter comes from `data-parameter` on the control (the Faders faces write it: `web/parameter-names.ts`), else from
the call of the control's API card when exactly one parameter has that call
(`src/core/parameter-of-control.ts`); never from a guess: a control that is not sure says why and the picking goes
on. A knob takes a number or a choice, a key a switch or an action. Values: `src/core/parameter-link.ts` reads
`GET /api/params?path=<parents>&since=<revision>` four times a second while the bucket shows, reads all again after a
failed read or a lower revision, and sends one `POST /api/params` for each path at a time. A knob turns from where it
is (the page-wide knob law) and a reading never moves it in the hand; a frequency turns in equal musical steps. A
`momentary` parameter is a held key (`tapOrHold`, `hold_only`). A source that is gone: the place keeps its name,
shows OFFLINE and cannot be pressed. A Tap without `/api/params`: UPDATE THIS AUDIO TAP. Checks:
`npm run test:own-controls` (pure) and `node tools/check-own-controls-bucket.mjs --dir <build>`.

**Pinned strips** (XTM #441): one to four strips stay in a PINS bucket at the right end of the console bucket while
the banks change. The PIN key of the M470B fills it (a list: the pinned strips, then the channels of that bank). The
bucket is a stage of its own (`pinnedStage`), not a view: no menu key, no address. `src/app/switcher/pinned-dock.ts`
stands it right of FADERS, or else of FADER ROUTE, or else of the console equalisers; that host keeps its box and gives
up a padding (`data-rack-reserve`), so the side panel stays right of the pins, and console buckets stacked with the
host give up the same room. `pinnedLayout` (`src/app/rack-lay.ts`, pure) gives the width and `data-rack-least`: the
modules get a little smaller in place of a bank lost. A pinned strip is the normal M470F of its channel, so it and the
strip in its bank are one channel; its ROUTE key is its home bank (a press turns the console there), its EQ key is
UNPIN. The list is a view, like the bank: one for each window (`sessionStorage` `xtm.window.pinned.v1`, never in a
`.WBS` file), and the last list of a main window starts a new window (`localStorage` `xtm.pinned.start.v1`). No bucket
with nothing pinned, in another view, for one module in its own window, or below 700 pixels of width.

**A held fader** (XTM #440): while a GCA master is off, or at the 70 mark (−55 dB) or below, the pages do not move the
faders of its channels. The cap is dim, the range is read only (never `disabled`: the keyboard reaches it and hears
why), and the first try of each touch says why at the foot, with a GCAS key. The rule lives in the page (Faders
`web/group-state.ts`, pure; `FadersView.send`): the Tap refuses nothing, so a surface, a control protocol, a recall
and the automation still move a held channel. A sign in the corner of the GCA key, and on the channel's number on the
M470G, shows a bar (held), ▲ (fader plus master over +15 dB) or ▼ (the sum at −80 dB or less): steady, in the group
function's colour, because it is no fault.

**The fader cap** (user, 2026-12-16): one drawing for every P&G fader (M470F, SUMMING, GCA, AUTOFADER, AMS-81),
`PG_CAP` in `src/modules/pg-fader.ts`, its colours in `css/components/pg-fader.css`; never a second cap drawn elsewhere.
- **Sides:** cupped a little for the fingers, `)(`: 4.5 of the cap's 80.5 units in at the middle.
- **Top and bottom:** flat and straight, never a curved highlight ("not a finger nail"). Each end face falls sharply to the
  panel: a hard edge, then a short face going dark. No bright line on that edge: it reads as one more groove.
- **From the middle out:** the middle line, three grooves, the sharp fall. Both halves the same.
- **The scale, on every fader** (user, 2026-12-16: "across all things 0 is the top and -15 is unity and the starting
  point"): 0 at the top, −15 is unity and where a fader starts, ∞ at the bottom; so 15 dB in hand. Ctrl + click: back to
  −15 (the factory setting). In the TAP and its API the level is the gain: 0 dB = unity, +15 the top (`FADER_RANGE`; the
  taper in `faders.ts FADER_TAPER`, `PG_UNITY` in `pg-fader.ts`, the MIDI layer's `TAPER`).
- **Middle line:** always 3 × a groove's thickness (6 units to 2), centred on the mark; white, but thick black on the white cap.
- **Colour:** the channel's masking tape (`data-cap`): masking = cream, then white, yellow, red, orange, green, blue, violet;
  no tape colour on the module = black. The AMS-81's caps take the swim lanes' colours, its pair's hand in the S482's eye:
  1/2 red, 3/4 green, 5/6 blue, 7/8 orange (`--eye-hand1…4`; user, 2026-12-16). No dust or grime.
- **Ward-Beck.com: the Renaissance R2K's faders** (`css/themes/wbs-com.css`; from the R201 silk screen): no dB figures. A
  green taper left of the slot, its right edge straight, down to a point at off; FULL over it; the unity mark a green line
  across the slot and the taper, black inside the taper (`--pgf-ref`), with the word REF where there is room. The cap under masking tape is black there; a coloured tape still colours it.

### Loudness as modules

The loudness scope is modules (2026-12-06): a VU module (the M466M / M467 vertical VU, the louder side), the SCALE
module (as wide as the scale's margin) and the LOUDNESS module (the rest). The scope's one canvas runs under the SCALE
and LOUDNESS frames; their tops, feet, screws and aluminium trim are drawn over it (css/components/dbfs-modules.css).
The VU module is one module wide with two edgewise VUs, L and R; the graph's background is translucent over the
module plate; no aluminium trim on these modules. In the APK layout the console meters stay drawn (invisible) so their
copies keep each theme's look; only the APK theme makes them bare and white. The
edgewise VU's dial logo follows the theme (WBS, McCurdy badge, MXL). In APK the meters' black ink is white.

### Transmitters by group, packed into the bucket

The transmitters (X67) go by group (ROUTER, TONES, SPITTERS, TEST, LTC, FILTERS, DYNAMICS, PRE-MIX, STAGE, CARTS,
FADERS …). The next group fills the empty space the one before it leaves (2026-12-06), so a bucket is never a group and
blanks; a group starts a new tab only when the rest of the tab can't hold it whole (rack-ratio.ts data-rack-group).
Each tab is named for the groups on it, TONES · SPITTERS · TEST (data-rack-page-names). With two buckets showing, a
transmitters page brings what feeds its first group into the other bucket: ROUTER the router, TONES the tones, SPITTERS and TEST the generators, LTC the LTC
generators, FILTERS / DYNAMICS their buckets, PRE-MIX, STAGE, FADERS, TURRET, SPROCKET theirs (TX_SOURCE, lower-unit-switcher.ts).

### ROUTER: two buckets, eight inputs, sixteen outputs

The router is two buckets (2026-12-08: "this should also be 8 inputs … route those 8 to the top meters in one rack and
then another set of top meters in the second rack", "16 buttons so 8 and 8", "X 2", "but with 8 inputs total", "and
then each module chooses one of those 8"). Each bucket's inputs are the RX-8 + MP8 (was M498; two modules, the RX-8's screens and the MP8's meters: the eight inputs' screens down the RX-8; the MP8's VUs in a zigzag from
under the head's screw to over the foot's, overlapping, as big as half the module's width, each input's yellow alias on its
VU's bezel, "larger and overlapping", "the Dot Matrix that is yellow should be on top of the meter bezel"; 2026-12-08: "spaced out", "larger meters", "8 meters using the space")
and eight output modules (POD02), one output each: its meter on top, under it a key per input, one lit (an output takes
one input; the lit key again clears it, and Ctrl+Z (⌘Z) while the router or the monitors show puts back the last route a
hand changed, one step: product audit 2026-12-10). Bucket 1: MTR 1-4 and RTR 1-4; bucket 2 (its own tab, ROUTING 2; in APK.audio
the bucket under, SELF_PAIR): RTR 5-12. Bucket 2's RX-8 + MP8 are a mirror of the first: the same eight inputs, picked and named
on either. CH 9 (MoIP) left the router (its TAP receiver slot stays). The fixed transmitters (X67-1 … 6: the
repeater, the tones, the Bit Spitter, the loop outs) are not in the grid: they send their own source, shown in the
transmitters tab only.

The inputs carry the resistor colour code ("brown red orange yellow green blue violet grey"): CH 1 brown … CH 8 grey
(WebRouter/src/kit.ts IN_COLOURS), the stripe on the input's screen, its wires and the key lit for it in every module.
Each input's red picker is two rows of ten, larger dots (user, 2026-12-13: "too small make it two rows"; m498.ts
`data-dm-rows="2" data-dm-cols="10"`).

RTR 1-12 are the router's own outputs ("more outputs"; 11, 12 since 2026-12-08): the TAP's apps/router (/api/router),
each an MXL flow wbs-router-out-n and an AES67 transmitter (.191 … .202, group ROUTER on the transmitters page). A
crosspoint on one patches the input's flow in sample for sample at its own TAI index ("as close to 0 latency … the in
to the out"): 0 samples late, about 1 ms in wall time. The tab (CH 2) has no TAP flow, so it cannot go to an RTR.

### Pairs in APK.audio's two buckets

In the APK layout only, a view picked in one bucket that has a partner loads the partner in the other bucket, once, then
lets it go: the other bucket stays free to change. Partners: a transmitters page and what feeds it (TX_SOURCE), FADERS
and FADER ROUTE (PARTNER, lower-unit-switcher.ts).

The two buckets, one over the other, wear one module size, the smaller of the two fits (rack-ratio.ts quadPartner, as
in quadrants), so their columns line up (user, 2026-12-06: "spacing is not proper").

### PRE-MIX as modules

Each M457 input is its own module (two M457s: eight modules) and each M457A channel too (two). Channel A and B carry
yellow names (dot keyboard, localStorage xtm.premix.bus); the M457s' A / B keys are labelled with them.

### STAGE

MIX → STAGE (PLACE.STAGE.WBSps.ca, Tap PLACE.STAGE.WBSps.ca/rust/stage /api/stage; user, 2026-12-06: "a STAGE that is a 3D SET that has a BUNCH
OF POSITIONS ON IT … a mix module that is 8 modules wide … the 3d space is where and how the mix is panned and how
tall it is is how loud it is"). The M456 STAGE eight wide (the set fills its face), the M456B POSITION and three
M477 MASTERs ("needs 2 more M477"), each its own mix of the stage (wbs-stage-mix, -2, -3; 2.0, 5.1, 4.0 at first). Sixteen positions on the set, each a receiver summed to mono: where it stands is its pan (across L … R;
upstage = the front speakers, downstage = the surrounds), how tall its column is its level (flat OFF … +10 dB). Drag a
column to move it, drag its top or turn the wheel over it for its level, click to pick it. Columns green while they
play, the legend colour while assigned and quiet, grey while OFF; the picked one ringed yellow, its name yellow (dot
keyboard, localStorage xtm.stage.names). The POSITION module is the picked one (red source selector, BACK / NEXT,
LEVEL, lamp, ON); each MASTER picks its FORMAT 2.0 / 4.0 / 5.1, VU, MASTER LEVEL; the set draws the speakers of the
master touched last (its name lit), each lit by its channel. The pan keeps the power; a mix is as wide as its format.

### CARTS (TONES)

TONES → CARTS (user, 2026-12-06: "a module called PL400 … 4 buttons with a red selector box for playing files", "a
rack under tones that plays these carts", "a library module manager … handles the save and the playlists all in the
dot matrix style"; each its own folder and repo). One bucket of ten: the cart LIBRARY two wide (Cart-Library.WBSps.ca:
PLAYLIST screen with BACK / NEXT / SAVE (lit while not kept) / SAVE AS (dot keyboard) / DELETE (press twice), the
LIBRARY folder's files and the playlist's TRACKS as red line lists, picked line green), four PL400s
(PL400.WBSps.ca) and PL800 1-2; bucket 2 PL800 3-5 (user, 2026-12-17: "the last 4 modules to become PL800"). A PL400 is four carts: a red two-row selector screen (click: pick a library file for that place;
green while playing), the PLAY key under it (its place in the playlist on the cap; press = from the top, again =
stop; lit while playing, blinking in its last 10 %) and LOOP beside it. The playlist lays across the carts in order
(PL400 #1 tracks 1-4, #2 5-8 …); a PL400's top screw moves it on four tracks, round to the start. The TAP plays them
(Cart-Library.WBSps.ca/rust, /api/carts: library ~/Music/Carts or WBS_CARTS_DIR, playlists in carts.json); each PL400 one stereo
transmitter, wbs-carts-pl400-<n> (group CARTS).
Each player has an audio flux capacitor: a PL400 its stereo eye, a PL800 its 8-ch swim-lane eye (the S482 quad eye) over its first
eight channels. A PL800 row pick lists folders first: a folder fills the rows from the one picked, its files in name order.
PL800 1 and 2 start with the counting voices ("WBS Count", Loop-Player.WBSps.ca/rust/samples/count: tracks 1-8 and 9-16,
each saying its number in its own second of an 8 s loop), looping, until a row is picked.

### APK: no glass, a band between the buckets

In APK every needle meter is as the PHASE meter: scale and needle on the module face, no bezel, glass or lit card
(.xt-glass, .ir-vu-glass in css/themes/apk.css). The two buckets are parted by the bucket's orange extrusion (--apk-band,
css/components/apk-layout.css), also between the two tabs of one view over both (SPROCKETS over MAG WRITER: the
CAPTURE key loads both, SELF_PAIR). Module-face lettering is 2 pt larger everywhere (FACE_BUMP, + 2pt in the CSS).

### ARENA, STADIUM, STUDIO, GATHERING, STUDIO AUDIENCE, CONCERT HALL, OPEN FIELD (PLACEMENT)

**One placement map at a time** (user, 2026-12-09: "the placement drawing should be a part of placement there really
is only one placement map at a time", "The user should select from the list by touching the top screw", "only one set
of inputs", "one schematic", "the selected venue gets draw[n]"): the venues, the sports and the places are one
PLACEMENT key (no SPORTS drop-up) that opens the map last shown (`xtm.placement.v1`); APK side keys and the MODE key
count it once. The M456's top screw opens the list of every map in columns (VENUES, the places', the sports') beside
it; a pick opens that map. POSITION 1 … 16's sources are one set for every map (src/modules/venue/inputs.ts,
`xtm.placement.inputs`): a map shown tells its TAP mix any it had otherwise. SCHEMATIC has one PLACEMENT sheet, the
map picked.

The intercom stands in the place (src/modules/venue/coms-gear.ts; user, 2026-12-12: "i would like to see the intercom
panels and turrets in the visualizer"): the eight M7886 turrets and eight M7880 panels of the INTERCOM tab as small desk
boxes. A turret stands on its talent's mark when the placement gives one (a patch row's box "M7886 n"), the rest and the
panels on a production desk across the near edge. A turret's lamp is its M755 tally (green mic on, yellow talkback, white
off); a panel's lamp is green while its voice is there; a box glows while it carries sound. /api/coms polls only while
the map shows.

The columns are floating AMS-81 VU meters (src/modules/venue/meter-column.ts; user, 2026-12-09: "the pillers to be a set
of floating vu meters that light up using the … ams81 vu meter", "the towers to light up"): its sixteen segments as
rings up the column's height (its level), lit in the POD-22's colours to what it plays (VU 300 ms, 0 VU = −18 dBFS,
peak held 1.5 s). The M456's bottom screw is DEMO ("a demo button that pretends to feed signals to all the meters", "to
simulate an event"): talkers, a band, a crowd and a cheer every ~17 s on every position, speaker, POSITION lamp and
MASTER needle; nothing sent to the TAP; the screw green while on. The schematic's plan and isometric views mark the
centre point (the listener, 0 ms) with a lead from each position, and write each position's time to it (the TAP's
delay_ms; user: "the schematic should put the time relative to the center point").

Every place is its own repo named PLACE.<NAME>.WBSps.ca (user, 2026-12-08: "these are called PLACE.STUDIO.wbsps.ca"):
PLACE.STAGE, ARENA, STADIUM, STUDIO, GATHERING, STUDIOAUDIENCE, CONCERTHALL, OPENFIELD.

Like the STAGE, three more places (user, 2026-12-06: "like stage I would like arena", "and stadium", "and studio"), each
its own folder and repo (PLACE.ARENA / STADIUM / STUDIO.WBSps.ca: the place's geometry and floor) over one venue kit
(src/modules/venue: client, set, faces, view) and one TAP crate (PLACE.STAGE.WBSps.ca/rust/venues, /api/arena | stadium | studio). Each bucket
is ten: the place eight wide (M456), the POSITION picked (M456B), one MASTER (M477, 2.0 / 4.0 / 5.1, wbs-<place>-mix).
How tall a position stands is how loud, always; the floor is the place's own. ARENA: in the round, the listener on the
centre spot facing FRONT: the angle is the direction all round the speakers, the distance from the centre how much it
is only there (the centre spot: every speaker). STADIUM: an oval bowl panned as the ARENA, and how far away is how late
(sound crossing a 120 × 80 m bowl at 343 m/s, up to ~0.17 s, shown in ms while dragged; the lateness glides, so a
moved position walks). STUDIO: the live room through the control room glass: across is left … right on the fronts,
how far from the glass how much of the room (a small room reverb, in the surrounds for 4.0 / 5.1).
GATHERING (PLACE.GATHERING.WBSps.ca; user: "a meeting room and meeting space 3 presenters audience simulation"): a meeting
room, positions 1-3 the presenters at the table under the screen, 4-16 the audience in rows of chairs: across is
left … right, at the table on the fronts, further back turning toward the surrounds (the back row half there) and into
the room (the studio's reverb, the table a little).

STUDIO AUDIENCE (PLACE.STUDIOAUDIENCE.WBSps.ca, key audience; user: "then there is a studio audience", "yes seperate
field"): a television studio, the set on its stage under the APPLAUSE sign (1-4), the audience on three tiers of risers
(5-16, Place.ground lifts them): on the set the fronts, up the risers toward the surrounds (the top tier ¾) and the room.

CONCERT HALL (PLACE.CONCERTHALL.WBSps.ca, key concerthall; user, 2026-12-08: "a concert hall so orchestra on stage then
audience"): a shoebox hall, the organ behind the raised stage, balconies along the sides. 1-12 the orchestra (STAND
desks: strings at the lip, winds behind, brass and TIMPANI at the back), 13-16 the audience in the stalls. On the stage
the fronts, upstage more hall; in the stalls from the best seat back toward the surrounds (the back row ⅔) and more
hall. The hall is the room reverb stretched 1.7× with a long decay (room.rs Room::hall). Starts in 5.1.

OPEN FIELD (PLACE.OPENFIELD.WBSps.ca, key openfield; user, 2026-12-08: "another placement called open field"): grass to
the tree line, no walls, no room. Panned as the ARENA round the listener; how far away is how late (50 m at 343 m/s)
and how quiet (inverse distance from 5 m, the tree line −20 dB), both shown while dragged.

SPORTS (in PLACEMENT since 2026-12-09, was its own drop-up; user, 2026-12-08: "I would like a bob slaigh run", "I would like tennis", "I
would like ping pong", "a gaggle of sports venues"): BOBSLEIGH, TENNIS, PING PONG, HOCKEY, BOXING, SWIMMING, each
PLACE.<NAME>.WBSps.ca over the venue kit's src/modules/venue/sport.ts (round pan, oval floor, listener, stands) and one
TAP Sport each in pan.rs (half size across × into the screen, near distance, room). All panned as the ARENA round the
listener (always the pan's centre, drawn there), late by the venue's size (ms shown while dragged). BOBSLEIGH: the run
down the hill past the big curve, 80 m, quieter by distance from 8 m (−dB shown), the hill rises into the screen
(Place.ground). TENNIS: centre court from the net, 15 × 22 m, outdoors. PING PONG: the table from the umpire's chair,
8 × 6 m, small hall. HOCKEY: centre ice, 36 × 20 m, the barn (Room::hall). BOXING: the middle of the raised ring,
14 m, the arena (hall). SWIMMING: over the middle of the 50 m pool, 30 × 16 m, tiled and live (hall). Indoors the room
send grows from the centre to the edge.

What stands at a position is its own (user: "gathering can be anything pupit", "three podium", "drum set", "guitar",
"WYSIWYG"): src/modules/venue/props.ts draws it on the mark and moves it with it (NONE, MIC, PODIUM, PULPIT, TABLE,
DRUMS, GUITAR, BASS, KEYS, CHAIR, STAND, TIMPANI), picked on the M456B's red WHAT screen, kept per place in the browser
(xtm.<place>.props; Place.props0 the start: GATHERING three podiums and chairs, AUDIENCE mics and chairs). With a prop
the column is a slim beam through it.

Every place is walked round (user: "i want to be able to move around in this space", "rotate"): drag the empty place
to turn round it and tilt, Shift / right / middle drag to slide, the wheel over the empty place to come closer, a
double-click back to rest (the camera at rest = the place's camY / z0, fitted once so the scale holds). A wall the
camera stands behind is left out (Draw.eye). Every position moves and stands, with a source or without, with the TAP or
without (kept in the browser until the TAP answers; user: "move things in height for all the placements"). Each column
is a mix point and a meter at once (user: "all of these are both mixing points as well as VU meters"): its height the
level, a lit core up it the signal (−60 … 0 dBFS of its height, VU-slow 300 ms, green → yellow → red at the top).

### M752G timecode big

Each M752G's top screen shows ONLY the last two digits (FF, the frames) of its running generator's timecode,
big (UTC first, then COMPUTER TIME, then OFFSET, in that generator's colour); under it the three generators are only their RUN enables
(and OFFSET's zone pick).

Pre-drawn (user, 2026-12-06: "maybe pre render these as it loads"): every frame label of an M752G's rate (and the dark
one) is drawn once when the bucket is made; a frame only shows another. M752R runs its timecode on between the TAP's reads
("predict the loop": a read more than two frames off re-anchors it) and its illustrations (BITS, the scope) change once
a second ("10 of the same is fine … display less"); the bits are four paths, not 80 dots.

### M752G SKOTEL

Between GEN 60 and GEN 100 (user, 2026-12-08): the Skotel TCG-80 N time code generator, its 1 RU panel stood on end.
Four banks of red seven-segment digits (HOUR, MINUTE, SECOND, FRAME), each with its pair of thumbwheels beside it
(scroll, drag, or press the top / bottom half) to dial the start; SET TIME loads the wheels, RUN / HOLD counts on or
holds; MODE (LINE 30, DROP FRAME 29.97 DF, COLOR TIME + CL); VL lit while running; POWER darkens the digits. Counts
in the browser off this computer's clock, kept in localStorage. TIME / DATE / ST309, a three-way bat beside RUN /
HOLD (user, 2026-12-10): what the digits show while the counter runs on (the counter; YY MM DD; the eight user-bit
groups, group 1 first as M752R reads them); at DATE and ST309 the TAP puts today's date and this computer's zone in the
user bits as SMPTE ST 309 (BGF2 set), at TIME they are empty. Its own look, not the theme's:
the Skotel style guide heads LTC.WBSps.ca/web/skotel.css (palette tokens --sk-*, type, parts, N / P variants), the
wordmark traced from the panel photo (SKOTEL.ts MARK).

### MODE steps the buckets

The meter's MODE key (and the vintage face's AC lamp, and the M key) steps the buckets below the meters through the
footer's views in order (user, 2026-12-06: "mode should change the racks"). SOURCE steps INPUT 1 → 2 → 3 → 4 (the
router's MTR 1-4, the empty ones skipped; the S key too). The meter's own mode follows the input picked.

### Lone panels

A lone M494 (its own address) is five modules wide, its keys, knobs and screens twice the size, the nine cells in one
row. While it is out the console covers that line with MOVED and its address (a click brings the window forward); the
lone window reports on BroadcastChannel xtm-panels every 2 s and when it closes.

A module can stand alone at its own address, its module id: `ward-beck.ca/M494.3` (or `?panel=M494.3`) is the
bucket pop-out of its view with only that module, as big as the window allows (a bucket of one). Each intercom line's
M494 has POP OUT under its bottom screw, in its drawer (2026-12-06: "each intercom needs a POP OUT", "for each user to
have their own URL for their panel", "it should be the module id", "click the screw to 'Get to the bottom of that'").

### DMF: every MXL domain on the first bucket (product review 2.6 S8, XTM#60)

- Each MXL domain is a module: its MXL DOMAIN card at the top, what it holds under it.
- The DOMAIN modules come first in the MXL SHARED MEMORY lane, side by side (the TAP's domain first, then the others by
  name). The flows come after them, in domain order (src/views/pipeline-domains.ts `domainCardsFirst`).
- DMF 1 keeps ten modules (`PER_RACK`). When ALSA, PIPEWIRE and the DOMAIN modules fill it, the flows start on DMF 2.
- A group of similar names that starts in the tenth module after other cards, and does not fit there, starts DMF 2.
- More domains than the free modules of DMF 1: each extra DOMAIN module stays before its own flows (the old order).

### Every intercom panel its own endpoint

(user, 2026-12-09: "the intercom matrix should be much larger", "the announcer turrets and the panels and the intercoms
are all different panels", "8 announce turrets, then 8 panels then 8 module panels".) LINE n = the M7887 (COMS bucket; its own model no., not the console's M494, 2026-12-10; still addressed …/M494.n),
PNL n = the M7880 (PANELS tabs; still addressed …/M494.n, its keys `M7880.n`), STN n = the M7886 turret (TURRETS tabs).
Each has its own receiver (`line<n>` / `pnl<n>` / `stn<n>`, picked at its RX lamp), its own MATRIX row and column, its own
transmit (`wbs-coms-line<n>`, `wbs-coms-pnl<n>`, the turret's 3-ch `wbs-coms-stn<n>`) and its own name (LINE n / PNL n /
STN n). Panel keys act on their own kind (M7887 → other LINEs, M7880 → other PNLs); cross-kind routes are made on the
MATRIX. LINE and PNL each have a CUE input (`cue<n>`, `pnlcue<n>`). The M712M (MATRIX) is 32 × 41: two modules five wide, a whole
bucket (rows TALK · PROGRAM · LINES · PANELS, then TURRETS · ROUTER; columns grouped), ← PANELS on the second half.

### The Tap page bucket (XTM.WBSps.ca#48, 2026-12-12)

The Tap's own page is built here, from the real faces (Ward-Beck-Audio-Tap `docs/INSTALL-PROFILES.md` § 3):
`tap.html` → `src/tap/main.ts`, one stage, the wbs-ca theme, no footer, no meter bridge.

- **TAP bucket:** TX-8, the M452S Bit Spitter SET, the arpeggio's ARP, the sound server, the Profile, then
  blanks to ten. The SET's pair modules and the arpeggio's channels and TRACKS stay in the XTM (GENERATORS, ARPEGGIO).
- **CBC bucket:** the owner folded the Tap's /CBC page into this page (2026-12-11). The five live checks (TAP API, SAP,
  PTP, SIP, MXL: OK / QUIET lamps, a fault as the dot alarm, LOG / API / SETUP keys, RESTART, FIX) and the four red
  CBC faces (TEST GENERATOR, FILE PLAYER, WEBRTC RECEIVER, MXL INFO, screens in Radio-Canada blue). SETUP, LOG and FIX
  open on a sheet over the bucket, not under it. The Tap's `/CBC` goes to `tap.html#cbc` (Ward-Beck-Audio-Tap#14).
- The buckets fit the height (`src/app/rack-ratio.ts`): ten across, two rows of five on a phone. When both buckets do not
  fit the window, each has its tab, and the keys TAP / CBC under the bucket change it.
- Every face reads the Tap only while it shows (lazy off screen). A page that the Tap served calls only its own origin.
- The model slots of the new faces are empty: the owner gives the model numbers.
- One file: `npm run build:tap` (`vite.tap.config.ts`) gives `dist-tap/tap.html`, its JS, CSS and fonts inlined, under
  1.5 MB, with no request to another origin. It imports only the theme and the module CSS, never `css/xtm.css`.
  `node tools/check-tap-page.mjs` tests the size, the buckets and the requests.

**The skinny window** (user, 2026-12-14): at most 700 px wide and 3:2 tall or more, the loudness view stands in three
rows (`html.xtm-skinny`, `src/app/skinny.ts`, `css/layout/skinny.css`): the meters and the POD-22; the vertical VUs hard
left, the POD-22's 1-2 LED pair beside them and the coffee cup; the scope over the rest. No aluminium on any module.
APK.audio keeps its own buckets.

## 4. Themes

1. **Ten themes, one file each** in `css/themes/` (the table below lists them all): Ward-Beck.ca (`wbs-ca`), Ward-Beck.com (`wbs-com`), MXL (`mxl`),
   APK.audio (`apk`), McCurdyRadio.ca (`mccurdy-ca`), McCurdyRadio.com (`mccurdy-com`), British Ward Beck (`wbs-uk`), LEITCHclocks.com (`leitch`), and the overlay looks
   WIREFRAME (`wireframe`) and CAD (`autocad`). A theme rule lives only in its file, so one theme
   can change without touching another; no `body:not(...)`, no multi-theme `:is()`. `node tools/check-themes.mjs`
   enforces it before every build.

   **The names of each look** (#153, 2026-12-14). The address name is the one that the address shows, `applyMode` takes
   and `xtm.mode` keeps. A link may use the file's name too: the page opens the same look and writes the address name
   back (`#faders/wbs-com` → `#faders/wbs-dark`), also in `?theme=`, `?mode=`, `?console=` and in `controls.html`.

   | Look (label) | Address name | Also accepted | File in `css/themes/` | Class on `<body>` |
   |---|---|---|---|---|
   | Ward-Beck.ca | `wbs-ca` | | `wbs-ca.css` | `theme-wbs-ca` |
   | Ward-Beck.com | `wbs-dark` | `wbs-com` | `wbs-com.css` | `theme-wbs-dark` |
   | MXL | `mxl` | | `mxl.css` | `theme-mxl` |
   | APK.audio | `apk` | | `apk.css` | `theme-apk` |
   | McCurdyRadio.ca | `mccurdy-dark` | `mccurdy-ca` | `mccurdy-ca.css` | `theme-mccurdy-dark` |
   | McCurdyRadio.com | `mccurdy-light` | `mccurdy-com` | `mccurdy-com.css` | `theme-mccurdy` (the clock window: `theme-mccurdy-light`) |
   | British Ward Beck | `wbs-uk` | | `wbs-uk.css` | `theme-wbs-uk` |
   | LEITCHclocks.com | `leitch` | | `leitch.css` | `theme-leitch` (plates: blue, `data-leitch-plate` baby, cream, grey; the selector has each) |
   | WIREFRAME | `wireframe` | | `wireframe.css` (over `wbs-ca.css`) | `theme-wireframe theme-wbs-ca` |
   | CAD | `autocad` | | `autocad.css` (over `wbs-com.css`) | `theme-autocad theme-wbs-dark` |

   CAD is shown as GENERIC BLAND and is flat (2026-12-25): no shading, gradient, shadow or glow on a control or a meter
   (`autocad.css`, `src/app/flat-look.ts`).

   **Overlay looks** (2026-12-22): WIREFRAME and CAD draw over a base look. `applyMode` gives the base's class and
   their own; `xtmThemeCss` loads the base's file and then theirs (its `BASE` table). WIREFRAME is Ward-Beck.ca as white lines on black: monochrome, solid colours only, no gradients, shadows or convolution filter (2026-12-22: "ultra fast monochrome"); unlit dot-matrix dots are not drawn.
   CAD is a black board with cyan, green and yellow lines and a command
   line. The cream looks in the selector: Ward-Beck.ca,
   McCurdyRadio.com and the LEITCH cream plate.

   `#mxl` alone is the transmitters view, not the look. A look the site already wears is left out of its address
   (`#faders` on Ward-Beck.com). A name that is no look is dropped from the address, and the page opens in the look it
   has without one. The list is in the head of `index.html` (before any other reader) and in `src/core/looks.ts`;
   `node tools/check-themes.mjs` fails when they, or the files, differ.
2. **Every view follows the theme.** No hex colours in view code; use the theme's tokens (canvas code reads them with
   `getComputedStyle`). Each theme is a material: Ward-Beck.ca aluminium and M460 grey, Ward-Beck.com black, MXL
   blue, McCurdy paper and studio blue, British Ward Beck navy slate and anodised aluminium.
3. **The theme picks the meters** and wins over a saved face (MXL always wears its own), until the operator chooses a
   meter: rule 5.
4. **The theme survives a reload.** The address carries it (`#data/mxl`), and it wins over the host's own skin. On
   wbsps.ca with no theme in the address, the viewer's last theme (`xtm.mode`) opens; the brand domains
   (Ward-Beck.ca, McCurdyRadio.*, MediaExchangeLayer.com) keep theirs (2026-12-06).
5. **A footer logo changes the look only** (XTM#334): a push never changes a meter or a language that the operator
   chose. The choice is one for every theme: METER MOVEMENT in Settings (or the logo on a meter's own dial, which
   selects the next movement) and LANGUAGE in Settings. A chosen movement shows in every theme (`xtm.meter.chosen`,
   `VU.WBSps.ca/web/settings/meter-style.ts`), and a chosen language shows in every theme (`xtm.locale`,
   `Rosetta.WBSps.ca/web/rosetta.ts`). With nothing chosen, rule 3 holds: each theme shows its own meter (the one an
   earlier build kept for it, else its default), in English. THEME OWN in METER MOVEMENT takes the choice back.
   MXL (Media eXchange Layer) is the one look whose meter is part of the look: its square housing shows in MXL also
   over a chosen movement (user, 2026-12-04), with the shared VU (Volume Unit) engraving, and the chosen movement shows
   again in the next theme. Check: `node tools/check-built-console.mjs --dir BUILD` (logos).
6. **The control library** (styleguide.html § 06, `controls.html`, `src/styleguide/controls.ts`): every control
   element by name, a live demo drawn by the app's own CSS and builders, its stylesheet and builder, its states; a
   theme picker puts it in any of the seven. A new control gets its row there (2026-12-07).
7. **APK.audio** (the orange O, right of WBSps.ca in the footer): orange #f4902c (R244 G144 B44) on the Ward-Beck.com
   black, its modules the M460 grey with aluminium trim between them and orange silkscreen; the PHASE meter bare (no housing or bezel), its scale and needle white on the module face; two buckets, one over the other, and nothing else: no XTM meters, no POD-22, no loudness. A tab key fills
   the top bucket, Shift + click the bottom one, as in quadrants (2026-12-06).
   The layout is its own switch (`html.xtm-apk-layout`, kept per browser): the first APK.audio push opens it in
   orange; each push after rotates the buckets' theme: orange, Ward-Beck.ca, Ward-Beck.com, MXL,
   McCurdyRadio.ca, McCurdyRadio.com. Any other logo leaves it. A panel at the right end of each bucket row names the
   view on that row and carries the footer's groups: the first push on a group shows its first bucket, each push after the next; the list drops out to the left, a pick goes on that row.
8. **Each theme its own speaker grille** (`--spk-grille…` in its file; the M7886 turrets' `.coms-grille`, the router's
   `.wr-speaker-deco`): Ward-Beck.ca a black perforated plate, small round holes (40 % of the pitch) staggered at 60°,
   softly rounded and set into the panel, in the module unit `--u` (user photo, 2026-12-12); Ward-Beck.com the AMS8-1A hex mesh.
9. **British Ward Beck** (`wbs-uk`, `.theme-wbs-uk`, `css/themes/wbs-uk.css`; user, 2026-12-13): the British desk.
   The last footer logo (a maroon fluted knob, "British Ward Beck") and Settings → Theme; `#<view>/wbs-uk`. It began
   as a copy of Ward-Beck.ca and is the vintage family in code (the M405 VU, the .ca bezels and lamps: lamp-mode.ts,
   meter-style.ts, dial-palette.ts, meter-shell.ts, needle-layer.ts, the loudness palette).
   - **Panel:** navy slate #1b242c → #222d37 → #172028, an aluminium rail down each side of every module
     (#5d646b / #8b9299 / #4e545a), a thin rule (#7e8b96 at 75 %) between a module's groups, silkscreen white #e8ecf0,
     brand **BWB** top left (`--mod-brand`).
   - **Knobs:** every knob carries the British knob, hidden in the other themes (`.ir-uk`, `src/modules/insert-panel.ts`
     `ukKnob`, one `<use>` of a symbol in KNOB_DEFS): the tapered Neve/Marconi fluted knob on a clear skirt, no inner rim,
     a white line down a flute (the user's gemini-svg 4); the steps and winged knobs are the winged pointer knob on a
     clear skirt. Colours by cap, set in the theme as `--uk-wall / --uk-crown / --uk-cap`: black stays black, red and
     amber maroon, green slate blue, yellow and white grey; the winged knobs green → navy, yellow → sky blue.
   - **Scales:** solid white dots, one at the outer end of each tick (`stroke-dasharray: 0 100`).
   - **Keys:** tall ivory caps #d8d2c2 with red numerals, a shaded flank and foot (the user's STUDIO PLAYBACK photo);
     latched, the cap sits down and a green window lights on top (if it glows, it goes).
   - **Push buttons:** white = square ivory caps, black = charcoal #181b20; red = an ivory paddle toggle with a lamp
     window, dark when off, lit red when on.
   - **Intercom keys** (`.coms-key`): a paddle in a dark well, wider at its lip, its lamp lens across the top (the
     user's P.F.L. / TONE TO GROUPS photo); the dark keys maroon with a cream lens, the white keys grey-beige with a
     green lens; pushed, the paddle drops and the lens lights.
     Ward-Beck.ca has the same paddles in its own white (the white keys) and grey (the dark keys), the lens the
     intercom's red lamp (css/themes/wbs-ca.css; user, 2026-12-13: "WBS.ca needs the panels as well … White and grey").
   - **Fader caps:** the cream cap, clean, also where there is no tape; a coloured tape colours its cap, as in every theme.
   - Never the name or mark of a third-party console maker on a face: only their materials and forms.
10. **The LED push button** (Ward-Beck.com's push button; `.wr-ams-btn`, WebRouter/src/web-router.css; user, 2026-12-16:
   "they are never rectangular, only square"): the AMS-81's key, as on the S482.
   - **Always square:** a 33 px black bezel and its cap. A wide cell gets space beside the key, never a wider key.
   - **One LED window** (12 × 7 px) in the middle of the cap. Nothing else is on the cap: the legend is above the key.
   - **Two caps:** charcoal grey #3a3d41 with a red LED for a choice (1/2 … 7/8, Lo/Ro); yellow #e9d21c with a white LED
     for a preset (A – D).
   - **The LED is the state:** lit and glowing = on, a dull window = off. The cap does not change its colour.
   - Controls → "LED push button" in the style guide shows it live.
11. **CH ON on Ward-Beck.com is the Renaissance's Dialight** (`.wr-chon`, css/themes/wbs-com.css; user, 2026-12-16: "look
   at the big red Dialights"): the big square lamp key of the M901, a black bevelled bezel and a red lens with round
   corners. Lit = bright red that spills on the panel, off = dark red glass. CH ON is printed on the lens.
12. **PAN, PUSH and PICK have their silk screens in every look** (`PAN_LAW`, `PUSH_LAW`, `PICK_LAW`, WebRouter/src/ams81.ts;
   user, 2026-12-16, from the user's drawings), in the ink of the module's lettering, on the M470F, the AMS-81 (PAN) and the M456B:
   - **PAN / BAL:** 0 over the knob, an arc to each side that grows to L and to R.
   - **PUSH:** the same a quarter turn on: 0 at the right, F (front, closer) over the knob, B (back, away) under it.
   - **PICK:** 0 at the right, an arrow up to C (ceiling) and one down to F (floor), a line for the ceiling and the floor.
   - The pointer agrees with the print: PUSH and PICK rest at 3 o'clock (`pushRot`).

## 5. Signals

1. **Think N channels.** Every routing, metering and monitoring point carries as many channels as its source
   (1 … 64; 5.1 the everyday case, Atmos and 22.2 just as well). Only the edges stay stereo: sound cards, apps into
   the Tap, the two-needle VUs, with the channel bars beside them.
2. **The XTM-4's INPUT 1 – 4 are the router's MTR 1 – 4**, on every face, with no captions on the panel.
3. **Streams are announced, not copied.** An M605N's eight outputs are the same multicast under eight new SDPs.
4. **Receivers are picked and named on the RX-8** (`WebRouter/src/rx8.ts`, first in the receivers tab): eight lines,
   each a red picker (the stream, by its received name) over a yellow alias (8 characters, the dot keyboard). A stream
   picked is received on the Tap's rx1 – rx8, folded to stereo by its own AMS-81 in the background and sent on as its
   own stereo transmitter (.23 – .30: s= the alias, i= what it carries); clearing a picker stops all three. The alias
   is the receiver's name everywhere: the router, the transmitter, the AMS-81. The tab has one AMS-81 only, CH 8's
   (Network), and its four fader modules, in the first bucket. Then two buckets of receivers (2026-12-08: "I would like 2
   racks of recievers", "16... so 8 and 8", "they should have red drop down selectors, then a vu meter set then a AMS
   button"): RX 1 – RX 8 and RX 9 – RX 16, a module each, top to bottom the red picker (lines 1 – 8 the RX-8's own),
   the stream's micro POD-22 bars in pairs and the AMS key, lit while its line is on CH 8 (the AMS-81 and its faders;
   one at a time). The Tap receives sixteen (rx1 – rx16), each folded and sent: .23 – .30, then .45 – .52. Its short picker lists the lines as
   RX 1 – RX 8 with their aliases. The CH key beside each alias gives a line to CH 8 or none and lights with the
   channel's number (CH 9 left the router, 2026-12-08). A line's fault blinks the yellow dot alarm on its alias, the
   message as its tooltip. On the AMS-81 the scope sits under the preset keys and the text sticks to the foot.
   The router's inputs are picked and named the same way (2026-12-06, `WebRouter/src/m498.ts`): each M498 input is a
   red selector (CH 1 the sound card, CH 2 the tab shared or "Share a tab…", REF 1 – 4 the tone, the Bit Spitter its
   pattern, CH 8 / 9 the RX-8's lines then every stream) over a yellow alias that names the input everywhere: the
   router, the M475A keys, the transmitters it feeds and the meter's INPUT captions (`wr.inAlias`, read by
   `src/app/input-assign.ts`). The RX-8's alias screen, its dot keyboard and its fault alarm are shared code.
   Every stream picker lists the announced AES67 / SAP streams first under that heading; the MXL flows wait behind
   "More: n MXL flows…" (once picked, every picker lists them until the page reloads; product audit 2026-12-10). A
   WILD row in DISCOVERY that carries an SDP has an RX key: click 1 lists RX 1 – 16 (a busy line says what it
   receives), click 2 makes that line receive the stream (by its announced name, else its SDP); the key then names its
   line (RX n, lit). The meter's INPUT SELECTOR keys carry their input's caption on the closed shutter too.
5. **Transmitters: four to a module** (2026-12-06, the transmitters tab `#mxl`): one over the other, each its micro
   POD-22 bars (a bar per channel, in pairs, mono and stereo too, no VU) and its yellow name; the details (TX, SDP, ID,
   the standards) pop out from its meter. No audio flux capacitor on any transmitter, nothing drawn for one.
6. **Every key says its API call.** Rest the pointer on a key, knob or cell for the Tap call it makes.
7. **Rewindle: Ctrl+Z undoes.** The Tap keeps 5 minutes or 1,000 parameter changes (who, old, new, when;
   docs/LOGIC.md §5). Ctrl+Z undoes this window's last change, Ctrl+Shift+Z (or Ctrl+Y) takes the undo back. A text
   field keeps its own undo. No new page: the control moves back, and the API card of a parameter lists its last
   three changes (`src/app/rewindle.ts`). Each press also says on screen what was set back, or why not, because the
   control can be in a view that does not show. An on-air parameter is named first and needs a second press within
   5 seconds (that press sends ARM; a held key does not count); a script must send ARM itself.
   The routes of the router have their own steps: the same line names each change and has an UNDO key; the key or
   Ctrl+Z (while the router or the monitors show) takes back the last 20, one at a time. An output whose source
   something else changed since is not set back.
8. **CHANGES: what changed, and when, one press away.** The CHANGES key beside the gear lists the last changes under
   their dates, newest first: the Tap's change log (read each minute, so a change stays listed after the Tap's 5
   minutes) and the routes made by hand (`src/app/recent-changes.ts`). With memory allowed, the browser keeps the last
   200 changes, at most 7 days old, for every window, so yesterday's change can be found (#304); without it, the last
   ten, for this window only (`src/app/recent-changes-store.ts`). The list says which. CLEAR (two presses) empties it in
   every window and changes no setting. Check: `npm run test:recent-changes`.
9. **TONE OFF: one key takes line-up tone off every path of the console.** The key is under CHANGES in the footer
   (`src/app/tone-off-key.ts`). It is there when the Tap has the Faders engine with the tone look
   (`GET /api/faders/tone`), and it is lit while tone is on a path. One press sends `POST /api/faders
   {"tone_off": true}`: the Tap closes each channel and each sub-group input that carries tone, and the foot line
   names them ("TONE OFF: CH 3, CH 4"). It takes one press also ON AIR, because it only turns things off. Tone on an
   INTERCOM talk stays; the key stays lit and its tooltip names the talk. The page makes the key on the first answer of
   the Tap, not at launch. The Tap decides what tone is (Faders `rust/src/tone.rs`, #403). Check:
   `npm run test:tone-off`.

## 6. Performance

**Be lazy.** Nothing runs for what is not on screen; nothing is redrawn that has not changed
(`src/modules/visible-loop.ts`, the needles' skip on an unchanged angle, analysis in a worker for SCANALYZERS, one analysis for all six VISUALIZERS in the data tab).

**Read, then write.** A fit reads every size first and writes every style after it: one layout a frame
(`src/app/frame-batch.ts` `measure` / `mutate`). `tools/check-layout-reads.mjs` finds a loop that alternates (#40);
docs/PERFORMANCE.md "Rules for new code" has the rest.

**Five minutes, never more.** No analyzer holds a history older than 5 minutes: the loudness scope's capture
(`dbfs/capture-steps.ts`, 10 s … 5 min), SCANALYZERS (purged by the wall clock, on screen or off, `scan.ts`).

## 7. Words

- Plain words and short labels; no jargon on a first look.
- Years as `YYYY|n` (n = YYYY − 1967), for example `1998|31`.
- No third-party product names where a function will do; describe what it does.
- Code is © Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca).

## 8. Testing

Headless tests click the real page, and the page talks to the live Tap: never click ENGAGE, POWER or START in a
screenshot run, and stop the daemon with SIGINT. Pass the screen size to the emulator (its 800 × 600 default fakes a
monitor seam).

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).

## 9. Languages: the Rosetta Stone

The Rosetta Stone is its own repository, [Rosetta.WBSps.ca](https://github.com/WardBeckSystems/Rosetta.WBSps.ca)
(submodule `Rosetta.WBSps.ca/`, user 2026-12-07): the word lists, the engine (`web/`), the guide; `public/` links
`rosetta.json`, `rosetta/` and `rosetta.html` to it.

`Rosetta.WBSps.ca/rosetta.json` is the word list: every word of the console beside its French, German, Dutch and Ukrainian
(user, 2026-12-06). All the text is in the language chosen in Settings (LANGUAGE; `src/app/language-setting.ts`), in
every theme; with none chosen it is English. No logo changes the language (XTM#334): not the MXL logo, and not a change of theme. `Rosetta.WBSps.ca/web/rosetta.ts` does it word by word, the longest phrase first, keeping the
original's case: page text, titles and aria labels (kept up by a MutationObserver), canvas text, and the dot-matrix
screens (`renderDotMatrix` keeps each screen's English and draws it again in place; Ukrainian capitals are in the 5x7
font, accents fold to their letter). Names joined by `.` `-` `_` `/` `@` (APK.audio, wbs-coms-line1), model numbers and
standards are never translated. A new word goes in the JSON, all five languages; the GUIDES side bar's Rosetta page
lists them.

Every language of the EBU list, each in each country it is spoken in, is an address (user, 2026-12-06: "I would like
each of these to be a part of the URL"): `xtm.wbsps.ca/fr-CA`, `/de-CH`, `/ar-EG` … opens MXL in that language, and
each change of the language writes the language shown into the address (`history.replaceState`; English with no address of
its own is the bare address). `Rosetta.WBSps.ca/web/locales.ts` lists the 43 languages and their countries; Settings
lists all of them. The chosen language stays in the country when it is spoken there (en-CA → fr-CA). The
first five keep their words in `rosetta.json`; the other 38 are `Rosetta.WBSps.ca/rosetta/<code>.json` (`{code, name, dir,
words: {english: translation}}`), fetched when first shown. A word a file lacks shows in English:
`node Rosetta.WBSps.ca/tools/check-rosetta.mjs` (part of `npm run build`) lists what each lacks and writes `Rosetta.WBSps.ca/rosetta/languages.json`
for the guide, which links every address. Swiss German writes ss for ß. Arabic and Hebrew run right to left inside
their own text (the layout is not mirrored); dot-matrix screens draw them right to left. The 5x7 letters of the other
scripts (Greek, Cyrillic, Armenian, Georgian, Hebrew, Arabic, Tifinagh, Ł Ø Æ …) are in `font-5x7-world.ts`.
`public/.htaccess` serves the app at `/<ll>-<CC>` (and sends `/<ll>-<CC>/` there); the service worker serves its stored
page for it.

**Names** (`"name": true` in `rosetta.json`): products, companies, systems, people (Ward-Beck, Linux, Dante,
Bluetooth, Bit Spitter) stay as written in the Latin-letter languages and are spelt in Cyrillic in Ukrainian
(user, 2026-12-06: "Transliterate in Ukrainian"). A capitalised name missing from the list (a maker from the PTP
vendor list) is spelt in Cyrillic by its sounds. Standards and acronyms (MXL, AES67, PTP, LUFS), commands, URLs,
ids joined by `. - _ / @`, JSON bodies and HTTP methods in log lines stay as typed.

**Rules for code:** never read a label back from the page and write it somewhere else as new text without going
through `englishText()` / `rosetta()`; the engine also remembers every translation it made and turns a copied one
back to its English, so an earlier language never sticks. Text cut to fit (`…`) is cut after translating, never
before (pipeline-graph `fitText`, `trunc(rosetta(…))`).

- Side-panel group keys (APK / quadrants) are 85 px; a longer name (PROCESSORS, other languages) is set smaller to fit by `fitSideKeys` in lower-unit-switcher.ts, never cut or spilled (2026-12-07).

## The address names every bucket (2026-12-08)

`#<view>[-n][+a=<view>[-n]][+b=<view>[-n]][+l=<view>[-n]]/<skin>/<open>`: over two buckets (quadrants, APK.audio) the
address carries what each bucket shows, so a refresh or a shared link brings the same console back
(`src/app/lower-unit-switcher.ts`). `a=` only when the first bucket is not the view asked for, `l=` only when the
quadrants' top right is not LOUDNESS. A `b=` from the address is kept on the way in (a paired view does not replace it).

## SCHEMATIC (2026-12-08)

The sheets lie over the whole console, full window down to the footer, the console dimmed under them ("on top of
everything like they are dropped on the console", "full screen"); the footer still turns away.

SCIENCE → SCHEMATIC (`src/views/schematic-view.ts`, `css/components/schematic.css`): the signal flow drawn as a
Ward-Beck schematic on 1970s copy paper in every theme: warm stock, blue-black toner that took unevenly, a pen line
that wanders (svg filters). Left to right: SOURCES (every device heard, by IP, its streams group:port and channels) →
the AoIP NETWORK rail → the TAP (wrapped flows) and its receivers → ROUTER INPUTS CH 1 … 9 on BUS A → per output a
SELECTOR (contacts 1 … 9, the wiper on each routed input), a LEVEL pot where it has a knob, its VU meter, and where it
goes. The M419 Cinema Processor's 7.2.4 (`wbs-cinema-out`, 13 channels) is drawn going AROUND the RX LINES block, under
it, whole to its 7.2.4 OUT (its own AES67 transmitter, a DA, any MXL reader): an RX line's AMS-81 takes 8 channels, so
the owner decided the flow goes around them, not through a 13-channel AMS-81 (XTM #148, 2026-12-14, "draw it
accordingly"); the Tap's receivers refuse it and the RX pickers do not list it. NOTES and the 1985 title block (WBS logo, WARD-BECK SYSTEMS, title lines, B drawing no., ISS., DATE YYYY|n).
Live from /api/discovery, /api/aoip, /api/pipeline and the router, polled only on screen. Drag a block (kept in
`xtm.schematic.pos`), wheel zooms, drag the paper pans, double-click fits, click a title-block field to write it.

SHEETS (user, 2026-12-08: "a page two that explains all the routing for the mixer racks", "each rack should get a … page",
"the intercome needs a page as well", "think big architectural", "all buttons all API calls should be drawn as dotted url
lines … like an external control", "all level values … knobs, values etc"): the schematic is a set of numbered sheets
(`src/views/schematic-sheets.ts`), SHEET n / N in the title block, drawing no. K44-YYYYMM-DD-00n (the day drawn, the sheet), a desk of every sheet when zoomed out (wheel into one to turn to it), DOWNLOAD SCHEMATIC AS PDF = the whole set, a sheet strip along the foot to
turn them (`xtm.schematic.sheet`); only the sheet on the paper is polled. 1 SIGNAL FLOW (above). 2 MIXER ROUTING: every
mixer bucket a block, its input flows left, its output flows right, a wire where one bucket makes the flow another takes
(columns by that depth), the rest off / to the AoIP NETWORK. 3 … one bucket a sheet (FADERS, PRE-MIX, AUTOFADER, A566,
INTERCOM, STAGE, every place and sport), drawn from its own /api/<rack> as a console: strips dropped from the AoIP rail,
every control in the signal line (knob = a pot, its wiper where set; key = a switch open / closed; selector = its value
in a box; read-backs = a value off the line), the buses across the foot with an assign switch at each crossing, the
masters to the right to a VU and the output flow. EXTERNAL CONTROL is drawn dotted: the URL bus across the top (GET =
status, POST = set), each strip's dotted drop with its POST body, a dotted link to the actuator of every control, its JSON
key and present value beside it. INTERCOM: the crosspoint matrix (sources × destinations, a switch at each, its level),
the stations, IFBs and keys as strips. A bucket the running TAP does not have says so in the notes.

Each strip's head is a square box, paper-filled (2026-12-10: "this gets cluttered … put the text in a square box", "and
the source there as well"): its title, its label, its source flow; the wire from the rail stops at its top. What the user
wrote themselves (a bucket's masking tape `<prefix>.tapes`, a position's name `xtm.<place>.names`) is written in red BIC
ballpoint (`.sc-pen`, Reenie Beanie, SIL OFL, `css/fonts/`) on the strip, the plan, the isometric and the patch list;
everything else stays in the drafting capitals. The PLACEMENT sheet carries a PATCH LIST right of the isometric ("a
table of all the channels and their patch point"): CH · NAME · MIC · SOURCE · PATCH POINT, the positions to POS n off
their flow, the talent through their M7886 to the console, the athletes straight to the console.

### POD02 VU and its tape

The POD02's VU sits right under its top screw (user, 2026-12-09: "I would like the meter up kissing the screw almost"),
and a piece of masking tape is always on the case's black under the window ("then masking tape on the VU";
masking-tape.ts chinHtml `always`), its MTR / RTR tag written on until a hand writes a name (product audit 2026-12-10:
unnamed outputs had to be hovered; written empty, the tag comes back). The tape shows the whole tag, never cut to
"M…": one line, the lettering sized to the tape (`cqi`), MTR 1 … RTR 12 whole at 1920 and 1280 (product review S4,
XTM#57). The foot's tag row stays hidden (2026-12-09). OFF sits on the meter, left of the tape (user, 2026-12-13:
"move the off to the left of the screen and shuffle all buttons downward"; output-module.ts outputCell), so the
input keys take the foot it left. Its VU is the short variant (square-vu.ts squareVuSvg `short`: the
bezel under the window halved, the case flush at the top of its box; "cut the bezel in half as a variant of the meter").

### The lettering fills the tape (2026-12-12)

"This should consume the masking tape no matter the size", "biggest possible": masking-tape.ts `initTapeFit` sets
every tape's text at the largest size its piece holds, one line or two, words whole, whatever size the bucket made the
piece; again when the piece changes size, the tape style changes or the fonts arrive. A piece whose height comes from
its own text (nothing to fill) keeps its bucket's size.

### TAPE STYLE (2026-12-10)

Every label on a module is drawn by masking-tape.ts `maskingTape()`; one setting picks what tape it is, the same in
every theme (Settings → Display for Meters → Tape Style, three latching keys; `xtm.tapeSkin`, so it rides in the
whole-console .WBS under `look`). It is `<html data-tape-style>` and masking-tape.css alone: no bucket draws its tapes
differently.
- **HANDWRITTEN** (default): torn masking tape, marker lettering, a slight tilt.
- **MYDO**: 1960s embossed plastic label tape. Glossy vinyl (the tape colours become black, red, green, blue, gold,
  orange, violet, smoke), cut square, a third of the tilt. Pencil marks white. Every letter is its own SVG
  (`src/modules/dymo-glyphs.ts`, 2026-12-10: "SVG this individually for the embossed dymo"): the wheel's wide rounded
  capitals, figures and marks as single strokes, pressed up as a tube (white rim, a core of the tape's colour whitened
  and gritty, a light top left, a shadow under: `--dy-*` in masking-tape.css), one hidden sprite and a `<use>` a letter;
  the type stays under it, see-through, for width, reading and copying. Each letter a touch off the line (`.mtape-ch`
  nth-child, a third of the type's jitter: the full jitter read as two sizes). A letter the wheel has no glyph for
  stays type.
- **SISTER**: a desktop label printer's tape. White laminate (a coloured tape a pale tint of it), crisp black machine
  print, rounded corners with a printed frame inside, flat and straight.
The tape keeps its colour name as `data-tc`; the editor's swatches show each style's own colour.

### Any input receives

Every RX-8 input picker on the router lists, after what the row is by itself, the RX-8's lines (by alias) and every
stream (RECEIVE) (user, 2026-12-09: "i want to be able to rx anything"). A stream picked on row r is taken by RX-8 line
r + 1; the row then plays, meters and routes that line's AMS-81 fold (wbs-rx<n>-ams81; WebRouter kit.ts ROW_RX, kept in
wr.rowRx). Picking the row's own source again lets the line go back to being the row's.

### M401 Noise Suppressor

The M401 (the M466S's DSP) is olive green in every theme, as the WBS 401-3 STEREO NOISE SUPPRESSOR (user, 2026-12-09:
"the module should be this colour with these style of knobs and switches"): black engraving, big black fluted knobs with
black caps, the red keys in a chrome bezel, the other keys smoked black lenses (css/components/insert-rack.css).

### CM-510, NTP screens, NTP cold standby

The data tab's eye column is a module like the rest: CM-510, three wide, the theme's plate (user, 2026-12-09: "this needs
a module # CM-510", "it also is a not aluminum colored"). The NTP / PTP screens are eight letters with larger dots, a
longer value always scrolling ("larger dots", "scroll long names"). A standing-by M123R (NTP-RX) shows what its server answered
the TAP's own SNTP query (every 2 min, /api/ntp probes; "so there is still a cold standby").

### 16 mono channels follow the placement; SUMMING (M473)

FADERS is sixteen mono M470F / M470R (user, 2026-12-09: "so i think we need to make 16 mono channels and routers");
channel n is the placement's position n: its tape the position's name, its fader the position's level, both ways
("these channels should reflect the placement names", "and the levels"; src/modules/venue/current.ts). A tape the user
wrote on keeps their writing. MIX → SUMMING: eight M473 sub-groups ("this is a sub group module summing point",
"busses can be however big into a sub group", "it can route to the masters and auxes"). M473 n is wired straight from the console's SUB n inside the TAP's mix,
never out to the network and back ("the M473 should be getting their inputs from the console busses", "as direct as
possible"); its selector adds any flow of any width beside it (never the bucket's own outputs), a bar
per channel, folded to stereo onto M1 / M2 (4.0 and 5.1 by the ITU fold), the four AUX as the M470R's, the P&G fader,
ON. Sub-group 1 starts on the placement's mix. TAP: Faders.WBSps.ca/rust, /api/faders {group}.
The schematic has a CLOSE (✕, top left) and closes on Esc: its bucket shows what it had before (user, 2026-12-09).
The MP8 VUs stand in one straight column beside their screens, with no name box on the meter (user, 2026-12-09: "make this a single row", "delete the overly on the meter").
A lit router crosspoint pressed again does nothing; each output's OFF key, under its last crosspoint, empties it (never lit, dim while the output is empty; Ctrl+Z brings the route back; product review S10, XTM#51).
FALL BACK WHEN SILENT: a light grey key to the right of every crosspoint picks an output's second input; the output's own input silent (below −60 dBFS) 3 s and the fall-back sounding, it takes the fall-back (the key glows), and goes back once its own input sounds 1 s (user, 2026-12-09). Judged in this page while the router shows.
MIX is broken in two (user, 2026-12-09: "i want to break Mix into Console and then Mixers"): CONSOLE = FADER ROUTE, EQ, FADERS (24 channels, three buckets of eight; each channel's EQ between router and fader: M462B CH 1-8, M462A 9-16, M462 17-24, ids <model>.11 … .18; 2026-12-10); SUMMING its own group (M473 ×8, then each sub-group's M462B.31-38 EQ and M466.31-38 compressor + M466M meter); MIXERS = AUTOFADER, PRE-MIX, A566 ("the A566 autofader and premix should end up there", "in the mixers").
M401: the small square VU (its output, 0 VU = −20 dBFS) between ADAPT and HUM. MP8: each cable in the input's colour, the VUs cropped to their window (squareVuSvg crop) and as tall as the spacing (user, 2026-12-09).
APK.audio: a side panel key changes its own bucket only, never opening a partner in the other (user, 2026-12-09). The M470 tapes are larger.

One bucket under the meters (not quadrants, not APK, not Settings or LOUDNESS): the same side panel at the bucket's right end, the bucket giving up its width (html.xtm-side1, .side-a; lower-unit-switcher.ts placeQuadSides; css/components/quad.css). User, 2026-12-10: "when like this, the side right menu should show up", "it should be the same flow as everything else".
M401: no INS key, the module always in; HUM and the VU moved down (user, 2026-12-09). M7886 turrets: the WBS logo in the badge, not lettering ("these need logos").
CONSOLE in APK: ROUTE 1 over FADERS 1, then ROUTE 2 over FADERS 2, then SUMMING (the tabs interleaved; the routing given as many banks as its faders); with both showing the ROUTE / FADER page keys hide (user, 2026-12-09).
CONSOLE banks always paired (user, 2026-12-10: "these should always be the right pairs"): wherever FADER ROUTE and FADERS both show (two buckets in any theme, quadrants, APK, extra monitors), they show the same bank of eight; a bank picked on either (footer key, Shift + click, side panel, address) moves the other (lower-unit-switcher.ts consoleBank / bankLead; bank ↔ tab read from each module's data-rack-page). Stacked, the footer bar shows the banks as keys 1-8 · 9-16 · 17-24 beside the view's name, the bank(s) on screen lit. Each FADERS bank ends with a CHANNELS module (M470B, Channels.WBSps.ca submodule): the same three latching keys, lit = its own bank; pressing one banks every console bucket ('xtm-console-bank'). The CONSOLE EQ bucket banks with them (CONSOLE_BANKED) and carries the same CHANNELS module after each bank's eight EQs (user, 2026-12-12: "the channel and eq selectors with the EQ as well"), as the FADER ROUTE bucket does: banks, then ROUTE · EQ · FADER with its own view lit (channels.ts consoleViews / channelsClick, one code for both). Banking never opens a partner bucket underneath (the EQ under the FADER ROUTE stays).

CONSOLE buckets as wide as they are (user, 2026-12-14: "if there are this many module spaces... fill it with the others", "the grouping modules should follow with a space between"): rack-ratio.ts sends 'rack-across' with the modules across a bucket; FADERS, FADER ROUTE and the CONSOLE EQ then hold banksPerRow(across) = ⌊(across − 2) / 8⌋ banks a row (Channels.WBSps.ca channels.ts): the strips of those banks, one blank plate (GAP_HTML, .rack-gap, not a rack-ratio blank), then ONE CHANNELS module for the row, its screen and BACK / NEXT stepping by rows (1-24 · 25-48 …). A bucket of ten: 8 strips · blank · M470B. A view key (ROUTE · EQ · FADER) whose view already shows on another bucket trades the two buckets (xtm-rack-swap), so a view never shows twice. Buckets one over the other (APK.audio's two, three or four) stand in a console strip's order, top to bottom: CONSOLE EQ › COMPRESSOR › FADER ROUTE › FADERS (lower-unit-switcher.ts STRIP_ORDER; user, 2026-12-14: "EQ, compression, routing, then faders").

APK.audio's buckets (index.html setApkRacks, user 2026-12-14): a push of its logo = two buckets; CTRL + push steps 2 → 3 → 3 with the XTM meter bridge and the POD-22 over them → 4 → 2 (html.xtm-apk-three / xtm-apk-meters / xtm-apk-quad, localStorage xtm.apk.racks). A side panel shorter than its keys (quadrants, three or four high) closes its rows, then shows two columns in a wider panel (--apk-side-w 172 px), then the closest rows (fitSideRows); no key is ever cut off.
M470F: three knobs, PAN (left … right), PUSH (depth, far … near), LIFT (the height of the sound); PAN and PUSH are the placement position n's x and depth, both ways; LIFT kept by the TAP for an immersive mix (user, 2026-12-09).
SUMMING ends with the M479 (AUX SUMMING): AUX 4 … 1, each ON, its level and meter, after the sum (user, 2026-12-09: "aux 1234 need an M479 aux summing module"). Two windows on one TAP mirror each other: every fader, knob and key is drawn from the TAP each frame; the placement's names / levels / positions are used only while its TAP answers ("say i have two windows... and one local core... they should be mirrored no?").
M479: each AUX master has a PRE rule (XTM #433): its PRE sends are cut by CH ON only (`channel_on`, the start, as before), also while the fader is closed (`cut_when_closed`, a foldback that stops with the fader) or also while the fader is open (`cut_when_open`, a cue feed that stops on air). The TAP applies it in the mix (Faders `rust/src/before_fader_rule.rs`), with the two levels of `on_air.rs` (open from −75 dB, closed below −78 dB, the GCA counted). A click or a right click on the printed name AUX n opens the rule (the M479 has no room for a window); a send that its rule cuts shows a ring in its knob on the M470R and the M473, and is left out of the signal path. Parameter `faders/aux/<n>/pre_rule`, the last of the list; in a snapshot it is part "buses".
M470F and M470R: each channel has two inputs (XTM #429), each with its own source, SENS and microphone (browser keys `xtm.faders.mics` for input 1, `xtm.faders.microphones.second` for input 2). The key IN 1 / IN 2 names the input that is heard; a push fades to the other in 10 ms (480 samples, linear) before the inserts, so the EQ, the dynamics, the fader and the routes stay. The source window and SENS show the input that the key names. Dim with no second source: a push opens the board, where INPUT 2 has SOURCE, SENS, LEVEL, LINK (the two SENS move by the same step; the page sends both in one POST, the TAP does not link them) and FALL BACK (off at the start: input 2 while input 1 is under −60 dBFS for 3 s, back after 1 s of sound; the key then shows IN 2 with the watch sign). The TAP does it (Faders `rust/src/second_input.rs`): GET /api/faders gives `input`, `input_in_use`, `second`, `trims_linked`, `fall_back`, `input_dbfs`, `inputs_on_air` for each channel; parameters `faders/<n>/second/input`, `second/sens`, `input_pick`, `trims_linked`, `fall_back`, `input_in_use`, `first/on_air`, `second/on_air`. A reader of a strip's source takes the input in use (Faders `web/input-in-use.ts`): ON AIR, the pool manager, the channel path, the recorder's picked microphones, the automation's console source. A snapshot recall writes both sources before the pick. An older TAP has no `second`: no key.
REPLAY (XTM #430), the part that is built: each channel has `replay_set` (in the set, saved) and `replay` (on playback now, never saved; a Tap restart is live); playback is its own source `wbs-sprockets-strip-<n>`, not input 2, and `Strip::source()` gives it. A channel on playback says PLAYBACK in its source window (PLAY/BACK on the M470R; GONE when the recorder does not play) and its module has a steady striped edge: no fault, not inverted. No snapshot holds `faders/replay`, `faders/<n>/replay_set`, `faders/<n>/replay`. SPROCKETS: `record_strips` puts each strip with a source on its own tracks (the sidecar names `strip` and `side`), and `GET /api/sprockets/replay?day=` lists the captures of a day as joined recordings. Not built: the file player and its flows, the place of the playback flows in the mix with the fade, the REPLAY key and its module, SET, the second press when a show is ON AIR.
M470F: SOLO beside CH ON, the tape at the foot under the page key, the fader larger (cap 56 px) (user, 2026-12-09).

### STATEBASE: one copy of names and picks

What the user names and picks lives once, in the TAP's STATEBASE (apps/statebase, /api/statebase; user, 2026-12-09:
"the channel names and selected placement should be only 1 copy on the state a base", "the want and get", "a modules
that just handles the state the pipe growing thing... this is the statebase"): the placement on the map, its inputs,
every tape and position name, the router's fall-backs and receiver picks. A write is a WANT (POST); every window reads
the pipe of changes (GET ?since=rev, twice a second) and draws again (src/state/statebase.ts). Without the TAP: this
browser's own; when it comes, the TAP's copy wins. M470F knobs: PAN, PUSH (closer … away), PICK (down … up; was PULL, renamed 2026-12-10, API field still `pull`).
STATE-A-BASE (M749S, under CAPTURE): the statebase as its own module repo, Statebase.WBSps.ca (rust/ the TAP plugin, web/ the client and this face): REV, KEYS, and the pipe of changes growing, newest on top (user, 2026-12-09: "i would like a modules that just handles the state the pipe growing thing... this is the statebase").
M470F PAN · PUSH · PICK = the placement position x · depth · height (z) both ways; on the 3D STAGE Shift-drag / Shift-wheel pulls a column up or down (user, 2026-12-09: "moving in the 3d space should change the PPP of the m470"). A566: CH ON + AUTO the M470 red round lamps (AUTO its own legend art), channel names on masking tape (xtm.a566.tapes, statebase).

### REVERB bucket (PROCESSORS)

Reverb.WBSps.ca, one bucket of ten inserts on the router's inputs, the DSP in Ward-Beck-Plugin-Core inserts (reverb.rs,
delay.rs, rma404.rs) for the browser and the TAP alike (user, 2026-12-09: "a new rack of Processors"): 3 M465S stereo
spring remotes (DECAY LEFT / RIGHT 2 … 4.5 s Elma knobs, the red lamp between = IN, MIX), 3 M465P plates (LONG 4.5 s /
SHORT 1.8 s keys with lamps), 2 M423K delays (1 … 1000 ms: four red dot-matrix digits each with ▲ / ▼, TIME knob, TAP =
the time between two presses), 2 M400F defective modules (a key + lamp each: NOISE, BUZZ, HUM, FLUTTER, CROSSTALK;
60 / 50 Hz; FAULT lamp). InsertFace.html + the bucket's "step" / "tap" kinds serve the M423K.
COMPRESSOR bucket 3 (user, 2026-12-09: "explode the M466 into some sub modules", "the DSP is the same as the M466 just
split UI"): 4 M466C (compressor + MAKEUP), 3 M466L (limiter, VU, MAKEUP), 3 M466D (de-esser: DS-NG, THLD, RANGE, RLS).
M465P: a vertical VU shows the damping, the damper travelling ~3 s between LONG and SHORT, the decay following it.
M466C: a vertical VU with the GR / VU key (out: −GR, in: the output); M466D knobs red; M465S DECAY knobs the McCurdy DR knob's size (user, 2026-12-09).
Dot-matrix scrolling keeps its phase from the wall clock (--dm-delay), so a screen drawn again carries on instead of restarting (user, 2026-12-09: "continuous scrolling not restarting").
M466C / M466L / M466D laid out as the M467: the VU top left, its keys and SENS / MAKEUP to the right, the knobs below in the 16.5 / 39 mm columns, the foot row (letters stacked, red key, wire, lamp) at inY like every module — COMP / LIM / DEESS (user, 2026-12-09). M466D VU = gain reduction.
PULL on every placement (venues, SPORTS, STAGE): the mic and its tower lifted off the floor or sunk, a dashed plumb line to the mark; the M470F PULL knob left of centre up, past half way down (user, 2026-12-09).
M466C/L/D: SENS (top) and MAKEUP (under the key / lamps) right of the VU on every one; below, two rows of two (SLOPE · RLS, RANGE · RLS side by side).
MP8 VUs: the cropped face fills its box (364:256), as tall as the row spacing, centred on the module (user, 2026-12-09: "bigger meters").
MP8: the fan runs from under the head to the foot screw (the last VU kisses it). Bucket blanks: the last blank of every row grows by the part-module left over, one bucket or stacked buckets alike (rack-ratio.ts .rack-blank-end; user, 2026-12-09).
Footer: the logos never squeeze (flex-shrink 0); the fit measures the first logo, so a key is never under a logo; too many keys wrap or go to the cog drop-up (user, 2026-12-09).
M123R (NTP-RX) + NTP CHANGEOVER: two modules wide, 15-letter screens (a whole IPv4 at the same dots); units on the silkscreen (OFFSET ms, POLL s, FREQUENCY ppm), the screen just the number in that unit (user, 2026-12-09).
Footer / side menus order (user, 2026-12-09): row 1 INPUTS · OUTPUTS · CONSOLE (FADER ROUTE, EQ, FADERS) · SUMMING (M473s, EQ · COMP; user, 2026-12-10: "the summing to be its own group") · PLACEMENT · PROCESSING · MIXERS · EFFECTS (reverb + delay) · MONITORING (monitors, IFB: a bucket each); row 2 INTERCOM · TURRETS · PANELS · TIMING (LTC, timing) · CAPTURE (STATE-A-BASE and LOGGING in it since 2026-12-13) · MOIP · NMOS (the DISCOVERY bay's IS-12 and IS-07 tabs, always there) · TONES · ANALYZERS (loudness, data, Scanalyzers, logging) · LOGIC · DOCUMENTATION (schematic; last, the very bottom of the side menus, user 2026-12-11), then FIND. Keys at most 108 px, longer names set smaller; each keeps its group's name, the open view on a second line (item 7).
TIMING: NTP and PTP on separate pages (NTP, NTP 2, PTP); the router outputs' MTR/RTR foot tags hidden.
MONITORING: page 1 the M475As + Bluetooth, page 2 (IFB) the eight IFBs (user, 2026-12-09); rack-ratio.ts: a display: contents wrapper with data-rack-break hands it to its first piece.
LOGGING: CONSOLE MEMORY (.WBS) module first: EXPORT / IMPORT keys and the memory permission (user, 2026-12-09; was a Settings card).
M123R (NTP-RX) / CHANGEOVER back to one module wide: 15-letter screens at the smaller dots, a whole IPv4 on one line (user, 2026-12-09).
Bucket blanks always one module wide; the part-module a row leaves is a narrow filler panel (trims + plate, no screw) after them (rack-ratio.ts .rack-filler). PLACEMENT key pressed while a map shows: the next space round (user, 2026-12-09).
M411: foot reads RECORDER; no little meters by the screws. RAV2SAP / DISCOVERY M498s: 4 px trims, square, no edge line, so they meet like every module (user, 2026-12-09).
M752G SKOTEL: a real TAP generator (wbs-ltc-skotel, 30 / 29.97 DF, RUN / HOLD, POWER) the face drives; M752R lists it under LTC (started) while on. Its logo turns the face to the theme and back to Skotel cream (user, 2026-12-09).
SCHEMATIC: PLACEMENT is sheet 1; FILTERS, DYNAMICS, REVERB (insert buckets, /api/racks) and RECORDER (/api/sprockets) sheets added (user, 2026-12-09).
MP8: with room to spare each VU sits beside its own crosspoint row; a short desktop window (xtm-small) shows no bucket, only meters + loudness (user, 2026-12-09).
M466C/L/D: knobs, scales and the GR/VU key 1:1 at the M466 places (+5 mm across); the LIM knobs lower, at the COMP row (user, 2026-12-09).
M466P Peak Limiter retired 2026-12-13|59, consolidated into the M466L (user, 2026-12-13: "this limiter should be retired and consolidated with the M466L"): the M466L has TRUE PEAK (white TP key + lamp; out by default): CEILING dBTP, AHEAD ms (the latency), DRIVE, RLS ms, LINK in its free places; LEVEL bucket 1 = ten M466L.11 … .20 starting in TRUE PEAK (InsertFace.init: settings a new copy starts with), no KEY picker there.
M406B VU/GR key moved to the M406M (its own local key, the M466 white key style) (user, 2026-12-09).
RAV2SAP (user, 2026-12-12): its modules (CREATED / TONES families, WRAPPED, WRAP, its SDP) on RAVENNA's green plate (#7e9314); the top-right mark RAV-2-SAP in RAVENNA's lettering (heavy sans, brown #653918) opens ALC NetworX's RAVENNA-2-SAP Converter guide v1.3 (public/docs, unaltered; its licence allows free redistribution with the notice), from ravenna-network.com/downloads/rav-2-sap.
SNMP (user, 2026-12-12): a tab of the DISCOVERY bay under MOIP (SNMP.WBSps.ca/web, SnmpView): the AGENT module (TRANSMIT, TREE = what the Tap's agent sends, MIB = WBS-TAP-MIB, and a link / name / password to add a MIB), then one 2-wide module per MIB added, named after its sysName: link, security, objects, RETRANSMIT (lit while its tree is in the agent), WALK, ×, and the whole tree on the strip card, 400 rows a page. An install option of the Tap: not installed, the AGENT module says NOT INSTALLED.
M406M redrawn from the module on the bench (user, 2026-12-12): vertical VU in a black bezel, yellow square CP ON lamp key (PanelPush square/legend/lamp; in = GR, out = output; lit at 1 dB GR), VU CAL and GR SCALE trims. A meter module's knobs are local too (settingsOf/write).
Placements: every placement one JSON file in Placements.WBSps.ca (submodule), its patch list (ch, name, mic, pattern, x, y) then its floor; pick.ts catalogue() reads them; tools/check-places.mjs checks them. Settings: close (✕, Esc) top right back to what showed before (user, 2026-12-09).
M459S SONIC distortion (DIST.WBSps.ca submodule, web/SONIC.ts; DSP Plugin-Core inserts/src/sonic.rs): one knob MAGIC, two in the EFFECTS bucket (SONIC, SONIC.2) (user, 2026-12-09).
POD-33A ASCENDING / POD-33D DESCENDING (user, 2026-12-16: "the two beside the phase meter can be the place for the diagonal generators"; "each … a part of a shepard tone"; "go up and down accordingly"): TONES bucket, after the POD-33 tones (PHASE, M438, is in ANALYZERS ▸ NORCY), kept together (data-rack-group). Eight bars over half the face (the diagonal, measured by the TAP), SPEED in seconds for one octave (orange, a time knob), LEVEL (red, OFF stops it, as the REF modules).
POD-33 IDENTITY PATTERNS (XTM #434): the BEEP knob has two more positions, L1 (`ebu_stereo`: the left is off for 250 ms in each 3 s) and L1R2 (`glits`: the left off one time, the right two times, in each 4 s). The Tap makes the gaps from the clock (the time since 1970), so two Taps agree; the page's calculated meter and scope use the same edges (`identityGate`, src/core/tone-identity.ts; the Tap's are Generators rust/src/identity.rs). Under a pattern only L and R of the six channels carry the tone, and the beeps, the pulses and L ONLY do nothing. Not built yet: the POD-33S surround identity module (its signals and layouts are in identity.rs), a second window that follows the Tap's pattern, the pattern in the browser player.
POD-33 REF 1-4 independent (user, 2026-12-09): each on/off by itself (pod33On, kept in the browser, all start on), its own TAP flow wbs-flow-ref-tone / -2 / -3 / -4 (/api/test_tone {ref, restart, listen}), only the REF picked as the input is listened to (input bus); picking another input never stops them.
- **Talent through turrets** (2026-12-09): any talent that talks has its own M7886 announcer turret, THEN the console. Every sports placement carries an ANNOUNCER BOOTH (host, commentator; a spotter for winter sports), FIELD LEVEL reporters (courtside indoors) and a channel for each athlete. The data is in Placements.WBSps.ca; the placement schematic sheet draws the chain.
- **PDF download** (2026-12-09): the schematic set downloads as a clean vector PDF (white paper, black ink, Helvetica/Courier text, no pen, grain or age) via jsPDF + svg2pdf.js (src/views/pdf-pages.ts).

### LOGIC (2026-12-10)

A footer group of its own: the block canvas over the console's tallies, the Tap's API, IS-07, IS-12 and MIDI
(`src/modules/logic/`, design and status in `docs/LOGIC.md`). Scratch look (Blockly `zelos`), Scratch hues for the
block kinds, the theme's bay, plate and ink for the canvas. A program is OFF, SIMULATE (runs, writes nothing, logs
"would …") or ARMED; PANIC turns every one OFF; programs come back OFF after a reload. Blockly is loaded only when
LOGIC first shows; the inventory is read only while it shows, the engine runs only while a program is on. The view is
never scraped as tallies (`data-is07-skip`).

### Settings that fit, SESSION ONLY, gestures and reach (product review 2.7 / 2.8, 2026-12-10)

- **Settings over the quadrants:** in the quadrant layout Settings covers the whole window above the footer (meters,
  loudness and both buckets; `css/components/quad.css` `.quad-all`), in the console's own colour; at 1920 × 1080 every
  card shows without scrolling (PPM Ballistics Standard / Scale at y 348 of 1020).
- **Settings is controls only:** the testimonials card left it for the foot of the GUIDES side bar
  (`src/app/testimonials.ts`). A **Theme** row heads Display for Meters (the six themes, short names), the same as a
  footer logo pushed (`switchOrCycleTab`), and a **Language** row below it.
- **Nothing is kept until ALLOW MEMORY:** a guard first in `index.html`'s head sends every `localStorage` call (the
  page's and every module repo's) to `sessionStorage` until memory is allowed, unanswered as well as SESSION ONLY (#172:
  ZOOM, theme and route used to survive an unanswered visit). Unanswered, what an older visit kept is copied into the
  session and left on the disk; choosing SESSION ONLY moves it off the disk; ALLOW MEMORY moves the session's settings
  back, only the keys the guard sent to the session (`src/config/consent.ts` → `window.wbsSessionOnly`). Only the
  consent choice and LOGIC's programs (`xtm.logic.*`) stay on the disk, and the ALLOW MEMORY card says so. A list the
  user clears goes from the session and the disk (`window.wbsForget`).
  ALLOW MEMORY is on the key under the cup and in SETTINGS ▸ CONSOLE MEMORY, where NOT KEPT leads (#304). CHANGE asks
  again and stops the keeping; FORGET (two presses, beside it) answers SESSION ONLY, which takes the kept settings and
  the kept CHANGES list off the disk in every open window, and each window keeps its own until it closes. An answer
  counts at once in every open window: the guard follows it, and what the answering window wrote stays. The key under
  the cup names every offer it holds, memory too. Check: `npm run test:storage-guard`.
- **Every hidden gesture says itself** (`src/app/gesture-hints.ts`, the one list): pointer over or focus on a thing
  with a hold, right-click, double-click, Ctrl / Shift click, wheel, drag or key adds its line to the tooltip and the
  screen reader's description ("HOLD: SETTINGS", "SHIFT+CLICK: RIGHT RACK", "DOUBLE-CLICK: 0 dB", "KEY T: CLOCK" …).
  A new gesture gets its line there.
- **Keyboard alone:** a model number that holds (`data-hold`, tabbable: the FILTERS / DYNAMICS / REVERB modules, M470R,
  M752R) opens with Enter or Space as with the hold, and the keyboard lands on the panel's CLOSE; an INPUT key's picker
  opens with the Menu key or Shift+F10. A bucket's redraw keeps the keyboard's place. Each routing grid is ONE Tab
  stop (`role="grid"`, a roving tabindex, `WebRouter/src/grid-keys.ts`, #180): ←/→ along an input's row, ↑/↓ down an
  output (its OFF and tape on top), Home/End the row's ends, Ctrl+Home/End the grid's; Tab comes back to the key last
  used. The model numbers in it stay Tab stops of their own (Enter: the circuit board).
- **Reach and sight:** a ring (`--focus-ring`) on everything the keyboard reaches, the masking tape, monitor knob,
  routing console's selects and `.wbs-key` included (`css/components/a11y.css`); unlit key legends `#a3aebd` (7:1 on
  the cap, 4.6:1 at its lightest); chrome keys drawn under 24 px get a clear 24 px pad; `prefers-reduced-motion` stops
  every animation and transition (a scrolling dot-matrix name stays at its start).

## The on-air state of each show is in the Audio Tap (2026-12-31, #399 and #450)

Each show has one of three states: OFF AIR, REHEARSE, ON AIR. The Audio Tap holds them (`/api/shows`, apps/shows), so
that every window, LOGIC and every control protocol see the same (`shows/<slot>/state`, `shows/console/state`). The
console state is the strictest state of its shows. Two shows at most are ON AIR.

- `src/core/shows.ts` reads the shows; `src/core/show-sync.ts` asks the Tap each second and posts the changes. The
  Tap's last answer is in `xtm.shows.v1`, which is not a setting: the .WBS file leaves it out.
- With no Tap, or a Tap from before the shows, the page works alone with the same rules, and the footer says NOT
  SHARED beside the state.
- The game of a show (score, clock, people) stays in the browser. `SUB MODULE - Timer.WBSps.ca/web/sports/show-tap.ts`
  joins the two: the first page declares its shows, later the Tap wins.
- Only a show that leaves OFF AIR recalls the console set-up of its venue, and only the first such show. REHEARSE to
  ON AIR changes nothing on the console.
- A venue is ON AIR while one of its shows is (`venue/<name>/on_air`, `venue/<name>/state`). An ON AIR light follows
  the venue and never a fader: X749 TALLY LAMPS (`venue arena`) and the VENUE lamps of the ON AIR SCREEN.
- The state refuses nothing by itself. What ON AIR guards is the table of #400.

## Every place is an intercom show (2026-12-10)

User: "this list of places should each be an intercom show … the intercom simulator that is there to connect to the
microcom should have shows … each show should be one of these places. when a place is changed, the show should be
loaded up". Each placement carries its show (Placements.WBSps.ca `intercom`, written by `tools/intercom-shows.mjs`;
the sports with buckets of their own in `shows/`): the production's name, 24 key panels and 8 talent on IFB (mnemonic +
role), and who each panel's talk-listen keys reach. The place changing (PLACEMENT key, a SPORTS / PLACES pick, another
window) loads it into the MICROCOM production on screen, through the engine the screen uses (Tap, else this browser):
`src/modules/venue/intercom-show.ts` → `COMS.WBSps.ca/web/mc3.ts loadIntercomShow`. A panel's keys stay in its own key
places; other key functions are left alone. Once per change.

## Audio flux capacitors (2026-12-16)

One turn is 15 s by the UTC clock, second 0 at the top: the hand is at the top at the top of the hour. A trail is gone
after 75 % of the turn. The eight-channel eye of the S482 (`Audio-Flux-Capacitor.WBSps.ca/web/quad-flux.ts`) has four hands a quarter turn apart
(1/2 red, 3/4 green, 5/6 blue, 7/8 orange, as on a pool's pace clock: `--eye-hand1…4`), 15 s a quadrant, the odd channels in the inner lane and the even ones in the outer lane; a trail is
gone after 20 %.

The rule of each eye and its channel count (user, 2026-12-16: "anything more than 1 should be put into a swim lane until
there are 2 per swim lane"): one pair has one hand with a band for each channel. More than one pair goes into swim lanes:
a hand for each pair, two channels a hand; four hands to 8 channels, eight to 16 (then the lanes go deeper). One function
gives it to every eye: `fluxLanes` in `Audio-Flux-Capacitor.WBSps.ca/web/flux-history.ts`. `Audio-Flux-Capacitor.WBSps.ca/web/flux-history.ts` keeps the 15 s of each flow. Test: `npm run test:flux`.

## A module or a bucket in a window of its own (2026-12-16)

Hold the maker name of a module (WBS, MXL, MR, top left): the coffee cup shakes for a contribution, and THIS MODULE or
THE BUCKET opens in a window that can have any size (`src/app/module-pop.ts`). The card asks; it never locks. The address
(`?popout&in=<stage>&only=<first>-<last>`) names the places in the bucket (`rack-ratio.ts` ONLY). The model number at the
other end of the strip keeps its own hold. The LOUDNESS chart's settings show only in its panel: touch LOUDNESS.

## The SPOG influence (Like.audio Single Pane of Glass)

The XTM's aim, every control of a facility on one pane, is the aim of Like.audio's
[SPOG](https://github.com/LikeDotAudio/APK.softapp.SPOG), and SPOG is the project's largest single influence (README §4).
Rule for anything taken from it: **elements of control only** (what a control does, its range, its states, its names);
never SPOG's graphics, layouts or artwork. Every face is redrawn in this document's module language. A module built
after a SPOG module names that module in its README.
