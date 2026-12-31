# Performance plan

The rule (user, 2026-12-10): **LAZY FAST LOAD**. Never touch the front end until it is called for; scans and state
belong in the TAP (Rust), the page draws what shows.

Found 2026-12-10 from the user's HARs, a DevTools trace, a Lighthouse run and headless CPU profiles (build
26.12.10-19). Each finding is an issue with its plan; worked in this order:

| # | issue | measured | target |
|---|---|---|---|
| 1 | [#44 perf budget tool](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/44) | done 26.12.12: launch 89.7 k elements, 9-12 s long tasks, 510 kB blocking CSS | `tools/perf-launch.mjs`, run before each deploy |
| 2 | [#39 lazy mount](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/39) | every view built at launch (COMS 26k elements hidden) | launch DOM < 15k, main thread < 400 ms |
| 3 | [#38 receiver pickers](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/38) | 44,249 `<option>`s (34 % of the DOM) | one option until opened |
| 4 | [#42 TAP flow](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/42) | 15 MB/min, 5 MB `is07?since=0` answers, 15,653 tallies | < 20 kB/s idle; tallies from the TAP's own state |
| 5 | [#43 full rebuilds](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/43) | 570 ms per placement change | release < 16 ms, placement < 100 ms |
| 6 | [#40 layout thrashing](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/40) | done 26.12.12: > 1 s reflow in `size`, 2 s in footer fit; 0 loops that alternate (`check-layout-reads.mjs`); the fitters in #84-#87 | read all, then write; one fit a frame (`frame-batch.ts`) |
| 7 | [#41 layout shift](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/41) | CLS 0.127 on `#dbfsStage` | CLS < 0.05 |
| 8 | [#45 render-blocking CSS](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/45) | 473 kB, every theme, 51 `:has()` | < 150 kB critical CSS |
| 9 | [#75 INP after clicks](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/75) | done 26.12.13: INP 302 ms (user), 584-888 ms (`clicks` scenario), ~98 % presentation delay | INP < 200 ms: 72-120 ms |
| 10 | [#73 fader rack shift](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/73) | done 26.12.13: the 0.52 was not on launch; launch CLS 0.003-0.006, after a switch to CONSOLE 0-0.0003 (1920 x 1080, Tap blocked and live); the big shifts come after a click (not counted) | CLS < 0.05 on launch and after a switch (`tabCls`) |
| 11 | [#101 needles before the scan](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/101) | done 26.12.13: the frame loop waited for the device scan; `firstFrameMs` 1,680-3,953 → 538-1,147 ms (Tap blocked, loaded machine) | `firstFrameMs` < 1,500 ms: the loop starts before `initDeviceScan` and draws the needles at rest until the scan answers |
| 12 | [#76 style recalc](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/76) | trace 2026-12-11: 8,765 recalcs, 47.6 s in 81.5 s, most forced, 3-30 ms on 212k elements | `switches`: no recalc over 50 ms (`switchStyleMaxMs`), idle < 2 s of recalc a minute (`idleStyleMsPerMin`, use `--tap-port` for real polls) |
| 13 | [#105 idle frame](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/105) | 17.2-19.9 ms to the next frame with no change (26.12.12-14, -32), never failed; 26.12.13-5 at load 70: median 5.3-32 ms a frame | `idleFrameMs` < 8 ms: the median of 15 frames with no change, Tap blocked, 5 s after launch, from the frame's start to its end (every scenario) |
| 14 | [#158 side panels at launch](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/158) | came back by 26.12.16: CLS 0.83-1.02 in quadrants, 0.14 with one bucket under the meters; a panel with no measured place stood at 0, 0, and its keys' 24 px pad (a transform) with it; now placed by the grid's own sizes (`css/components/quad.css`) | CLS < 0.05 on launch in every look, 1600 x 1000 and 1920 x 1080, held by the CI baseline (#157) |
| — | [#46 long tasks (tracking)](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/46) | up to 1,135 ms (Lighthouse), 19 s freeze (HAR) | no long task > 200 ms |

## Measure: `tools/perf-launch.mjs`

Use the tool as the test of each perf issue. It builds a scratch copy with source maps, blocks every request to the
Tap, and exits 1 over budget.

```sh
node tools/perf-launch.mjs                                    # launch, #fadersroute+b=openfield
node tools/perf-launch.mjs --dir /tmp/build --scenario tab --to '#coms'
node tools/perf-launch.mjs --dir /tmp/build --scenario tab --hash '#coms' --to '#fadersroute'   # tabCls: shifts after the switch
node tools/perf-launch.mjs --dir /tmp/build --scenario switches --hash '#coms' --to '#routing,#discovery,#filters,#monitoring,#data'
node tools/perf-launch.mjs --dir /tmp/build --scenario fader  # also: placement
node tools/perf-launch.mjs --dir /tmp/build --live-read       # the real launch: live Tap GETs + streams, every POST failed and listed
node tools/perf-launch.mjs --dir /tmp/build --scenario clicks --size 1920x1080 --clicks 16   # INP of real clicks
node tools/perf-launch.mjs --budget-file loose.json           # change some budgets (JSON keys as in --help)
```

- It prints the budget lines, the long tasks, the style, layout and script time, and the top self-time functions in `src/`.
- Two drawing modes (GPU audit 1.2, #109): by default Chrome draws in software (`--disable-gpu`, SwiftShader WebGL), as CI does, and every budget and baseline is software; `--gpu` draws the way the user's Chrome does (ANGLE GL on the GPU; on Linux with NVIDIA, Chrome gets the NVIDIA EGL vendor file). The header prints the WebGL renderer, so a number always says which. `--matrix` (GPU audit 1.4) runs GPU / software × Tap read only / blocked × core on / off, `--repeat 3` in rotation (`--before DIR` for before / after back to back), and writes one Markdown table of medians with min–max (`--out FILE`).
- `deploy.py` runs the `launch` scenario on `dist/` and warns over budget. It does not stop the deploy (`--no-perf` skips it).
- CI runs the `launch` scenario against `docs/perf-baseline.json` (#99, #157): the element count, the long-task
  total and the launch JS (`mainJsKB`) may grow at most 10 % over the committed baseline, and the layout shift (`cls`)
  at most 0.02, or CI fails and prints the numbers (now and baseline). The best
  of three launches counts (long tasks are noisy on a shared runner). The budgets above stay targets; the baseline is
  the ratchet. To raise it, the change that needs it commits a new baseline with the reason in its `why` line:
  `node tools/perf-launch.mjs --dir /tmp/build --write-baseline docs/perf-baseline.json --why "..."` (the tool
  writes nothing without `--why`). Lower it the same way when a perf issue makes the launch smaller.
- Only `clicks` clicks keys: the footer drop-up keys and the side panels' group keys, which change the view only. It
  never clicks a key named ENGAGE, POWER, START or ON. The page's capture (microphone, a shared tab) is refused, as
  a user who says no: a capture picker in a headless page holds every input after it.
- `--live-read` (#103) is the safe way to measure the real launch with the live Tap's answers and `flowKBps`: the
  GETs and the EventSource streams go through, every other request (POST, PUT, …, to any address) fails and is
  printed by method and path, and WebSockets are blocked. The Tap logs every POST with its origin; after a run it
  shows only GETs (and the browser's CORS OPTIONS questions) from the page's address. No option lets a write through.

Already done (26.12.10-16 … -19): page-side IS-07 tally scan off; no build-time polls in ten views; footer key sizes
measured once and fitted once a frame; APK side keys read-then-write; strip meters sized read-then-write; faders
rebuilt once a frame, only for their own statebase keys, and not on every release.

View switch (#86, 26.12.12): the switch only writes. The racks are fitted after the browser's layout and before the
paint (`rack-ratio.ts` `fitSoon`: the stages' ResizeObserver, all sizes read first, then the fits). `atoms()` keeps the
pieces of each bay while nothing that can change them changes. DISCOVERY sets its column height only in its
ResizeObserver or one frame after a draw. The address is written once a burst of switches, when the page is idle.
The `switches` scenario measures it: the switch's own task 60 → 7 ms (median), forced style recalcs and layouts in it
200 → 0-2 (max under 1 ms); to the next frame 81-94 → 49-71 ms on a loaded machine (the frame lays out the new view).

Lazy mount (#39, 26.12.12): `src/app/lazy-mount.ts`. `src/app.ts` keeps each view's build (`mountLater`); the switcher
builds a view just before its first show (`mountNow` in `setMode`), an IntersectionObserver builds it when it shows by
another path. Built at launch: the meters, the POD-22 and the data tab. Launch DOM at `#fadersroute+b=openfield`:
90.5k → 23.5k elements (26.12.12) → 8.1k (26.12.13, Tap blocked; 8.2k-10.5k with a dry-run Tap):
- The router: `WebRouter.start()` at launch (its state, the TAP watch: the knobs, receivers and POD-33 use them);
  `WebRouter.mount()` (the grid, 4.5k) on the ROUTING's first show. RECEIVERS, NIELSEN and the generators (GENERATORS,
  REF TONES, ARPEGGIO: one build for the three) are built on first show too.
- FADERS / FADER ROUTE: a bank not shown yet is its modules' empty panels (`shellOf` in `Faders.WBSps.ca/web/index.ts`,
  the same tag, so the same place and tab); the paint loop builds a bank when its panels lose `.rack-spill`. One bank
  of 8 strips shows at a time: 10.2k → 1.8k elements.
- The settings drawer's device select (`src/app/device-selector.ts`) holds only the selected flow until it is opened
  or a list reads it (`fullDeviceList`): with the Tap, the network's NMOS flows were 7,114 hidden `<option>`s.
The long tasks at launch (the 400 ms budget) are the fits now (#40), not the builds.

Themes on demand (#45, 26.12.12): `css/xtm.css` does not import the themes. `tools/theme-css-plugin.mjs` writes each
theme as `assets/theme-<mode>-<hash>.css` and puts a script at the end of `<head>` (after the main stylesheet) with
their addresses. `index.html` `xtmBootSkin` picks the theme and `xtmThemeCss` writes its `<link>` before the first
paint; `applyMode` turns the new theme on and the old one off (`media="not all"`). After load the other five load in
the background, off, so a switch applies at once. Render-blocking CSS at `#fadersroute+b=openfield`: 510 → 408 kB.
A view's CSS with its view (#45, 26.12.13): 28 module repos' `web/*.css` (COMS, A566, STAGE, the NMOS / Ember+ / SNMP
/ MIDI tabs, SPROCKETS, …) are not in `css/xtm.css` now. `tools/view-css-plugin.mjs` (`VIEW_CSS`) puts the CSS import
on the code of its repo's `web/` folder, so Vite loads it with that view's chunk (#100), before the chunk's code runs.
The build fails when such a CSS lands in a chunk that loads at launch. The cascade stays as it was: `css/xtm.css`, the
views' CSS, `css/xtm-tail.css` (popout … a11y, the old end of `css/xtm.css`), the theme. Vite appends a chunk's
`<link>` to `<head>`; `index.html` `xtmCssBeforeTail` puts it before the tail instead. Render-blocking CSS at launch:
409 → 340 kB (`main-*.css` 387 → 276 kB, tail 41 kB, theme 20-44 kB). Still over the 150 kB budget: what is left is
the CSS of code that runs at launch (WebRouter 86 kB raw, routing-console, wbs-modules, the footer, Loudness, LTC,
Monitor, Generators, the venue) and FADERS (its `mf-…` classes are also on the A566, STAGE and NIELSEN racks).

The critical sheet (#45, 26.12.13): the first paint waits only for `assets/xtm-critical-<hash>.css` (about 56 kB) and
the theme. It holds the rules of what is outside the stages (the meter bridge, the loudness view, the footer, the
drawer, the side bar, the banners), in the cascade order of `css/xtm.css` + `css/xtm-tail.css`. Which rules is found
in headless Chrome by `tools/critical-css.mjs` (every theme, three window sizes, before and after the code runs, every
view, the popped-out panels; a rule is critical when its selector, states off, matches an element outside
`CRITICAL_STAGES`) and kept in `css/critical.json`; the build (`tools/theme-css-plugin.mjs`) takes those rules from the
CSS of today, so a changed rule is never stale. The main sheet and the tail load beside it without blocking
(`index.html` `xtmCssSplit`: `media="not all"` + a high-priority preload); when both are in, one task turns them on
and the critical sheet off, removes `html.xtm-css-wait` (the stages are hidden until then) and resolves
`window.xtmCssReady`. `src/app/lazy-mount.ts` builds a view only after it, so its fits never measure an unstyled rack.
Run `node tools/critical-css.mjs` after a change to the bridge, the footer, the drawer or a theme's layout
(`--check` exits 1 when a rule is missing; a missing rule shows only until the main sheet is in). `XTM_CRITICAL=0`
builds without the critical sheet, for a before/after compare.

`:has()` audit (#45): 55 → 44. `tools/check-themes.mjs` fails over `HAS_MAX` and on a new `:has()` with a descendant
argument on a big subtree (html, body, a stage, `.routing-unit`, a bay, a rack, the footer); `:has(> x)` is fine.
None is left on a big subtree (`HAS_BIG_LEFT` is empty, 26.12.13): a stage that holds a bay has the class
`rack-has-bay`, and each old rack wrapper that holds one `rack-bay-wrap` (`src/app/rack-ratio.ts` `markBay`, from the
stage's mutation watch); the FADERS + FADER ROUTE pair is `html.xtm-faders-both` (#76).

Click to paint (#75, 26.12.13): a click lights its key at once and the switch runs after that paint
(`src/app/after-paint.ts` `afterPaint`: a task queued from the next frame, so it runs after the frame is on screen).
The footer keys, the group keys, the bank keys and the side panels' keys do this (`lower-unit-switcher.ts`
`switchSoon` / `pickSoon`: the last click of a kind before the paint wins). A `ShownTimer` poll skips a tick while a
click or a key waits (`inputPending`, Chrome's `isInputPending`). The `clicks` scenario, 16 clicks, 3 runs at
1920 x 1080: INP 720-888 → 80-112 ms; at 1400 x 900 on `#coms`: 584-712 → 72-120 ms. The first show of a view is
still built in one task after the paint (lazy mount): a click in that task waits for it (#43, #46).

A view's code with its view (#100, 26.12.13): each lazily built view is kept with `mountLazy(el, () => import(…), make)`
(`src/app/lazy-mount.ts`), so its code is a chunk of its own, fetched on its first show. `src/app.ts` imports no view
class at the top. The pointer on a view key fetches that view's chunk (`lazy-mount.ts warm`, `lower-unit-switcher.ts
warmOnIntent`), so a click waits only for the build. A build that loads its code ends after its first frame:
`stage-mounted` and `whenMounted` wait for that end, and `performance.mark('xtm-mounted')` marks it. The PLACEMENT
drop-up reads `virtual:placement-listing` (`tools/placement-listing-plugin.mjs`: key, name, column and title of each
field, made at build time), not the placement files (1 MB of patch lists); the full files load with the SPORTS and
PLACES racks, and the MICROCOM code with a show (`intercom-show.ts`). Launch JS (main-*.js and the chunks it preloads,
raw): 3,228 → 1,068 kB (main-*.js 2,948 → 816 kB). `perf-launch --scenario tab --to '#coms'` at a load average of 51-71:
`tabMs` 2,030-5,676 → 15-287 ms; the COMS build ends (`tabBuiltMs`) at 739-2,719 ms, of which the chunk fetch
(45 kB) is 137-568 ms; the rest is the COMS build itself (18.5k elements). Still in the launch JS, because launch uses
them: the FILTER / ECHO / COMPRESSOR faces (the data tab's insert meters), the generators (the audio engine), the router.

First paint asked one round trip sooner (26.12.25): the script at the end of `<head>` writes the critical sheet and the
theme, but as an inline script after the launch code's stylesheet it ran only when that stylesheet had arrived. A script
before that `<link>` (`tools/theme-css-plugin.mjs` `preloadEarly`) now preloads both. Headless Chrome, 300 milliseconds
latency, 7 runs each, interleaved: first contentful paint 1,704 → 1,072 milliseconds (median). A repeat visit answered by
the service worker has no network round trip to save.

Reading the launch numbers: on a returning visit the largest contentful paint is a letter of an opening-screen logo, which
fades in from opacity 0; Chrome times it at a later repaint of that text, not at the first paint that shows the logos
(with the fade starting at opacity 0.01 it equals the first contentful paint). And a DevTools trace of the user's own
browser holds the time of its extensions' content scripts: measure in a window without them.

## Rules for new code

- A view builds when it is first shown, never at launch; off screen it does no work (`visible-loop.ts`).
- A view's code loads with its first show: keep it with `mountLazy(el, () => import('…'), (m, el) => …)` in
  `src/app.ts`, never a view class imported at the top (#100). Launch code imports a view's data or helper from its
  own file, not from the module's `web/index.ts` (that pulls the whole view into the launch JS). `perf-launch` checks
  `mainJsKB` (1,200 kB: main-*.js and its preloaded chunks) in every scenario.
- No poll at build time: `shownEvery` / `ShownTimer` already run at once when the view shows.
- Read layout (`clientWidth`, `getBoundingClientRect`, `offsetWidth`, `scrollWidth`) for every element first, then write;
  never alternate in a loop. A fitter that runs outside a ResizeObserver queues its reads with `measure()` and its
  writes with `mutate()` (`src/app/frame-batch.ts`): one layout a frame. `tools/check-layout-reads.mjs` (CI, a warning
  now) finds a loop that reads layout and writes styles; a correct one carries `layout-ok: <reason>`.
- A click handler changes its own key (lit) and gives the rest to `afterPaint()` (`src/app/after-paint.ts`): never
  a rack switch, a re-render or a Tap request in the click's task or in its requestAnimationFrame (#75).
- Redraw by updating in place (`putText`, `putVariable`, `classList.toggle`); rebuild HTML only when the shape changes.
- A list of choices is filled when it is opened, not carried by every closed picker.
- What the TAP knows, the TAP sends: small answers, only when changed, only while wanted.
- A flow picker uses `flowOptions(key, …)` (`src/modules/flow-options.ts`): the list is built once and shared; a closed
  picker holds its picked `<option>` alone, and the list is copied in when it opens (`lazy-options.ts`).
- An element's size comes from a `ResizeObserver`, not a read in a frame or a render.
- An absolute box that a script places has the same place in the CSS too, from the sizes the CSS knows (`quad.css`, the
  side panels, #158). One small box that goes from 0, 0 to its place multiplies every other move of that frame: a
  frame's shift is the share of the window that moved times the longest way that any box went.
- A layout that depends only on a few inputs keeps a signature of them and skips when nothing changed (`rack-ratio.ts`
  `sigOf`, `fitSideKeys`, `sizeKeys`).
- Ids repeat across copies of a module: look them up once inside its container (`querySelectorAll` into a Map), never
  `container.querySelector('#id')` per element (it walks the whole page when the id is not unique).
- One tooltip per meter, not a `<title>` per segment.
- No `:has()` with a descendant argument on a big subtree: a class that the JS sets, or `:has(> x)` (`check-themes.mjs`).
- A theme's rules only in `css/themes/<theme>.css`, never imported by `css/xtm.css`: the page loads one theme.
- A new rule for the meter bridge, the footer or the drawer: rerun `node tools/critical-css.mjs` (the first paint
  waits only for the critical sheet, #45).
- A clicked side or footer key is applied once a frame (`pickSoon`): fast clicks coalesce, never queue.
- A frame of a `ShownFrames` loop over 50 ms is warned once in the console (`visible-loop.ts`).
- A rack redraws with `patchRack(host, html)` (`src/modules/rack-patch.ts`), not `innerHTML`: only the modules whose
  HTML changed are swapped in (`rack-ratio.ts swapPiece`: they take the old one's place, tab and size, and no fit
  follows). A rack hidden when its data changes draws when it shows (`onShown`).
- A dot-matrix screen is drawn once per name and copied (`dot-name.ts putDots`, `dot-matrix.ts dotsOf`).
- Anything that measures modules skips `.rack-mask` ones and listens for `rack-revealed` on the stage.
- Repeated marks are one path, not an element each (knob ticks and flutes, dots); a small readout in a button is its
  `::after` from a data attribute (COMS crosspoint dB), not a span. Page 95 k → 84.6 k elements (26.12.11-13).
- A canvas's font is set only when it changes: each set restyles the page first.
- A part drawn the same in every module (the P&G fader cap) is one `<symbol>` in the defs and a `<use>` in each
  module; what differs comes in through custom properties (`--cap-fill`, `--cap-grime`). Page 84.6 k → 81.6 k.
  The vertical VU's dial the same (`insert-rack.ts VU_DIAL_DEFS`, `--vu-*` set in each theme file): a theme's
  selectors do not reach inside a `<use>` copy, only inherited custom properties do. Page 81.6 k → 73.6 k.
- News that can wait (the racks' flow lists, a hidden rack's poll) is drawn when its rack shows:
  `visible-loop.ts drawWhenShown(el, fn)`, once however many came while it was hidden. Something another module
  keeps for it (the place's zone names for the INTERCOM MATRIX) comes with an event, not a redraw on every poll.
- A rack's tab keys and the footer are left as they are when nothing they show changed (the `rack-pages` signature;
  the footer's own keys, not the view each key says it holds). Never call `setMode` from inside a fit.
- Measuring many candidates: one hidden copy holding them all (the footer key: every name on its own line), not a
  copy each.
- A module whose drawing changed only in its own classes (`ir-idle` as the TAP answers) has its classes set
  (`rack-patch.ts rootClassOnly`), not rebuilt.
- A canvas draws text with its `direction` given (Rosetta sets it once): an inherited one restyles the page first.
- The end of a reveal fits again only if a module came out another width (a hidden tab's 0 × 0 is not a size).
- A module that changed only inside its `<select>`s (the flow lists filling in) has those set in place
  (`rack-patch.ts patchSelects`), its dot screens kept.
- A module whose values changed (a key lit, a level, a label text, a style property) is updated in place
  (`patch-in-place.ts updateInPlace`, #43): only the changed attributes, classes, style properties and texts are
  written, its elements stay. Classes, styles and attributes that other code set (rack-*, a paint's `lit`, the fit)
  stay. Only an element that comes or goes, a new tag, or a changed `<select>` swaps the module. The INTERCOM (COMS)
  redraws with `patchRack` too. Test: `node tools/check-patch-in-place.mjs`.
- `patchRack` with the same HTML it drew last, into the same elements, does nothing: no parse, no compare (#43).
  Most TAP polls and a fader release give the same HTML again.
- A view keeps a list of things it shows only while an answer is fresh by counting failed polls, not by the age of
  the last answer: a hidden view stops its polls, and an age then rebuilds it twice (the transmitter cards and their
  AES67 TX keys, `data-stream-view.ts aes67Down`, #43).
- Measure a change against a Tap with `perf-launch.mjs --tap-port N` (a dry-run Tap on a spare port, its own state
  in a scratch folder; the command is in the tool's comment). It counts the elements
  made in the release, a second pick of the same place and the idle window (`elements made`, with where).
- A `resize` listener does nothing for the view switch's dispatched event (`isTrusted` false) if a ResizeObserver
  already watches its box, and nothing at all while its view is hidden.

## Trace of 2026-12-11 (#65-#71)

A user trace (81 s, 78 s busy, 1.3M nodes) and a headless walk of every view (2560×1440, live TAP):

| | before | after |
|---|---|---|
| forced style/layouts, whole walk | 6363 | 2152 |
| longest task | 10.2 s | 1.2 s |
| `<option>` elements once flows arrive | +83 000 | +0 (2 700 total) |
| APK side key, 1 / 3 / 5 clicks | 0.8 / 2.7 / 4.7 s | 3 / 4 / 5 ms (applied next frame) |
| LOGIC, 900 blocks | 8.7 s (user trace) | 0.74 s longest task |
| `querySelector` self time (POD-22 bind) | 23.7 s | 0.8 s |

The rack builds up under a loading mask (user: "render one, copy it … render the others one at a time lifting the
loading mask"): while a stage is hidden every module but its first wears `.rack-mask` (content-visibility: hidden, its
empty face at its size). On show the rack is fitted on those faces, then `liftMasks` uncovers them in order, one and
then twice as many a frame while frames stay quick, and fits once at the end. Nothing is rebuilt. Longest frame of a
switch (old → new): COMS 386 → ~170 ms, COMPRESSOR 155 → ~80, FILTERS 142 → ~90, SUMMING FX 211 → ~120, FADERS 382 → ~300.
Then (26.12.11-16): COMS ~105-155, COMPRESSOR ~55, FILTERS ~70, SUMMING FX ~100, FADER ROUTE ~180, FADERS ~190, on a
machine at load 7-8: the switch frame lays out the stage it shows, which no code can skip.

Left: the switch's own whole-page layout (setMode → showRackPage, ~0.2-0.3 s on a busy machine);
`slotchange` (~27 k, from the `<select>` UA shadow; ~85 ms in all).
