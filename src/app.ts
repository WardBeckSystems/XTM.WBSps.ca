/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * WBS XTM Standalone Application Coordinator
 * Coordinates pure borderless XTM-4 and POD-22 visualizers,
 * front-panel MODE & SOURCE audio routing, and 60 FPS animation loop.
 * Each feature lives in src/app/; this file only wires them up in order.
 */

import { initPeppermint } from '../Peppermint.WBSps.ca/web';
import { xtmModel as model } from './models/xtm-model';
import { startStatebase } from './state/statebase';
import { audio } from './audio/audio-engine';
import { XtmView } from './views/xtm-view';
import { Pod22View } from '../POD22.WBSps.ca/web/pod22-view';
import { Pod22Rack8 } from '../POD22.WBSps.ca/web/pod22-micro';
import { DbfsView } from '../Loudness.WBSps.ca/web/dbfs-view';
import { DataStreamView } from './views/data-stream-view';
import { WebRouter, type MeterArt } from '../WebRouter/src';
import { MC_BEZEL } from './views/xtm/layout/mccurdy-layout';
import { MX, MYc, PY, R } from './views/xtm/layout/wbs-layout';
import { mxlSquareGeom } from './views/xtm/meter/mxl-square';
import { bindMonitorKnob, HP_KNOB } from './views/xtm/controls/monitor-knob';
import { runDeskClock } from './views/xtm/controls/desk-clock';
import { onShown, shownEvery } from './modules/visible-loop';
import { restAngle, vuAngle, vuFrac } from './views/xtm/lib/scale-math';
import type { AppContext } from './app/app-context';
import { queryDrawerControls } from './app/dom-refs';
import { initialiseSettingsDrawer } from './app/settings-drawer';
import { initialiseTestimonials } from './app/testimonials';
import { initRosetta } from '../Rosetta.WBSps.ca/web/rosetta';
import { initialiseVfdMetric } from './app/vfd-metric';
import { initialiseLikeDials } from './app/like-dials';
import { initialisePodExtendedRange, initialisePodScaleAndHold, initialisePodDecay, initialisePodColors, initialiseRelativeNeedle } from './app/pod22-options';
import { initialiseCsvExport } from './app/csv-export';
import { bindRouterMeterInputs, huntInput, routerMeterInput, routerRowsOfButtons, inputFlowId, inputAssignment } from './app/input-assign';
import { createAudioSync } from './app/audio-sync';
import { applyInitialAudioState, bindModelChange, bindFrontPanel, bindAudioUnlock } from './app/model-bindings';
import { initialiseAudioNotice } from './app/audio-notice';
import { isPopOut } from './audio/engine/sources/system-audio';
import { bindAudioCallbacks, initialiseDeviceScan, initialiseDeviceSelector } from './app/device-selector';
import { initialiseInputMonitor } from './app/input-monitor';
import { initMeterStyle, applyModeMeter, getMeterForMode } from '../VU.WBSps.ca/web/settings/meter-style';
import { initialiseLampMemory } from './app/lamp-memory';
import { applyModeLamp, applyModePpmLamp } from './app/lamp-mode';
import { initialiseNeedleOptions } from './app/needle-options';
import { initialiseFilterTerm } from './app/filter-term';
import { initPpmStandard } from '../PPM.WBSps.ca/web/settings/ppm-standard';
import { initScopeOptions } from '../Loudness.WBSps.ca/web/settings/scope-options';
import { initialiseConsentBanner } from './app/consent-banner';
import { restoreSavedConfiguration, initialiseWbsProfileFiles, initialiseAutoSave } from './app/wbs-profile';
import { initialiseKeyboardShortcuts } from './app/keyboard-shortcuts';
import { initialiseUpdateCheck } from './app/update-check';
import { initialiseGoogleLink } from './app/google-link';
import { startTapVersionCheck } from './core/tap-version';
import { registerServiceWorker } from './app/service-worker';
import { initialiseProgressiveWebAppInstall, initialisePopApp } from './app/pwa-install';
import { initTimeModule } from './time';
import { initialiseLowerUnitSwitcher, PANEL } from './app/lower-unit-switcher';
import { initialiseLogoLoop } from './app/logo-loop';
import { initialiseMemberMode } from './app/member-mode';
import { initialiseMemberTouch } from './app/member-touch';
import { initialiseLedRings } from './app/led-ring';
import { initialiseSkinny } from './app/skinny';
import { initialiseRackRatio } from './app/rack-ratio';
import { initialiseRackPan } from './app/rack-pan';
import { initialiseGestureHints } from './app/gesture-hints';
import { initialiseNoTapLinks } from './app/no-tap';
import { initModulePage } from './modules/module-page';
import { initialiseModulePop } from './app/module-pop';
import { initDotSelects } from './views/xtm/lib/dot-select';
import { initialiseNoSound } from './app/no-sound';
import { initialiseSiteUpdate } from './app/site-update';
import { initialiseRestartPrompt } from './app/version-prompt';
import { initialiseCupHours } from './app/cup-hours';
import { watchBays } from './modules/wbs-module';
import { startRackReport } from '../NMOS-BCP-008.WBSps.ca/web/rack-report';
// the HP knob and soft start need the headphones' file only; the MONITOR view loads with its first show (#100)
import { bindSoftStart, hpStatus } from '../Monitor.WBSps.ca/web/headphones-module';
import { TCR_PAGE, mountTcrPage, TCRC_PAGE, mountTcrcPage } from '../LTC.WBSps.ca/web/tcr-page';
import { registerXtmFaceApi } from './app/xtm-face-api';
import { inserts } from './audio/engine/inserts';
import { initialiseMetersPreview } from './app/meters-preview';
import { startFrameLoop } from './app/frame-loop';
import { initIntercomShows } from './modules/venue/intercom-show';
import { startXmxlDiscoveryLoop, onXmxlInstancesChanged, watchXmxl } from './audio/engine/sources/xmxl-discovery';
import { initialiseUiScale } from './app/ui-scale';
import { mountLater, mountLazy } from './app/lazy-mount';
import { tapBase } from './core/tap-base';
import { installComputerLink } from './views/system-meters';
import { loadPublishedConsole } from './views/members/console-page';

export async function initApp(): Promise<void> {
  // one copy of the names and picks, in the TAP's statebase (src/state/statebase.ts)
  startStatebase();
  startRackReport(); // the rack on screen, told to the TAP for its BCP-008 status (NMOS-BCP-008.WBSps.ca)
  // ?tcr: the M752R reader popped out, a big dot-matrix screen and nothing else
  if (TCRC_PAGE) { mountTcrcPage(); return; } // /tcrc: the two receivers compared
  if (TCR_PAGE) { mountTcrPage(); return; }
  await loadPublishedConsole(); // ward-beck.ca/Pauline: a member's published console, its layout kept before the page routes
  // no page-side tally scan (user, 2026-12-10: "those scan shall be done in the back end … on the rust", "never ever
  // touching the front end until called for", "LAZY FAST LOAD"): the TAP's own tallies only (NMOS-IS-07 rust)
  installComputerLink(); // a push on the CPU bars opens the CM444 COMPUTER
  initialiseUiScale(); // the chrome in proportion to the window (a huge window, or the browser zoomed out)
  const stageEl = document.getElementById('visualizerStage');
  const podStageEl = document.getElementById('pod22Stage');
  const dbfsStageEl = document.getElementById('dbfsStage');
  const view = new XtmView(stageEl);
  // the look's meter before the first face (XTM#237): else the face is drawn again when initMeterStyle sets it
  model.meterStyle = getMeterForMode();
  view.ppmStandard = audio.ppmBallisticPreset || 'type2';
  applyModeLamp({ model, view });
  applyModePpmLamp({ model, view });
  view.build(model);
  const podView = new Pod22View(podStageEl);
  const dbfsView = dbfsStageEl ? new DbfsView(dbfsStageEl) : null;
  const dataStageEl = document.getElementById('dataStage');
  const dataView = dataStageEl ? new DataStreamView(dataStageEl) : null;
  // the MXL face's Audio Flux Capacitor (center-console.ts #xtmMxlEye): the lit input's ring, its Left and Right only (the
  // meters' pair: ch 1 and 2, user 2026-12-10), while it shows
  if (dataView && stageEl) {
    dataView.watchEyes(stageEl);
    shownEvery(stageEl, 50, () => {
      const cv = document.getElementById('xtmMxlEye') as HTMLCanvasElement | null;
      if (!cv) return;
      const lit = model.power ? model.getSelectedInput() : 0;
      dataView.drawEyeFor(cv, lit ? inputFlowId(inputAssignment(lit)) ?? '' : '', 2);
    });
  }
  const nielsenEl = document.getElementById('nielsenStage');
  if (nielsenEl && dataView) dataView.watchEyes(nielsenEl);
  mountLazy(nielsenEl, () => import('./modules/nielsen-rack'), (m, el) => new m.NielsenRack(el, dataView).build());
  const routerStageEl = document.getElementById('routerStage');
  // The XTM's own VU meter (meter 0) in miniature: every router strip and transmitter card shows it
  // The square MXL meter (theme MXL) is read at the time of use: copies made once still follow a theme change
  const isSquare = () => !!document.getElementById('xtm_meter_group_0')?.classList.contains('meter-style-mxl_square');
  const vuLaw = (db: number) => (db <= -55 || !isFinite(db) ? restAngle(false) : vuAngle(vuFrac(db), false));
  const meterArt = (): MeterArt | null => (document.getElementById('xtm_meter_group_0') ? {
    href: 'xtm_meter_group_0',
    needle: 'xtm_needle_0',
    get box(): [number, number, number, number] {
      const q = mxlSquareGeom(MX[0]!, MYc);
      if (isSquare()) return [q.ox, q.oy, q.side, q.side];
      // McCurdy's stepped bezel whole (user, 2026-12-06: "mccurdy mode looses the bottom of the meter")
      // …in both McCurdy themes (user, 2026-12-09: "this big phase meter needs the full bezel as well")
      if (document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-dark')) {
        const { bx, by } = MC_BEZEL;
        // the whole of it: the bezel and the meter's own housing below the glass (user, 2026-12-09: "full phase meter")
        const bb = (id: string) => { try { const r = (document.getElementById(id) as unknown as SVGGraphicsElement | null)?.getBBox(); return r && r.width ? r : null; } catch { return null; } };
        const a = bb('xtm_meter_group_0'), z = bb('mc_bezel_0');
        if (a && z) {
          const x0 = Math.min(a.x, z.x) - 4, y0 = Math.min(a.y, z.y) - 4;
          return [x0, y0, Math.max(a.x + a.width, z.x + z.width) + 4 - x0, Math.max(a.y + a.height, z.y + z.height) + 6 - y0];
        }
        return [MX[0]! - 290 - bx - 4, MYc - 145 - by - 4, 580 + 2 * bx + 8, 290 + 2 * by + 10];
      }
      return [MX[0]! - 312, 42, 624, 252]; // cropped just below the glass: the housing's lower lip goes first
    },
    get pivot(): [number, number] { return isSquare() ? mxlSquareGeom(MX[0]!, MYc).pivot : [MX[0]!, PY]; },
    get length() { return isSquare() ? (R + 8) * mxlSquareGeom(MX[0]!, MYc).k : R + 8; },
    get window(): [number, number, number, number, number] {
      return isSquare() ? mxlSquareGeom(MX[0]!, MYc).face : [MX[0]! - 288, 65, 576, 211, 7];
    },
    angle: (db: number) => { if (!isSquare()) return vuLaw(db); const q = mxlSquareGeom(MX[0]!, MYc); return vuLaw(db) * q.gain + q.turn; },
    under: 'mc_bezel_0', // the McCurdy console's black stepped bezel (hidden under other skins)
  } : null);
  if (dataView) dataView.meterArt = meterArt;
  // Meter Input 1-4 crosspoints drive the XTM-4's INPUT buttons (wired once the audio sync exists)
  let onMeterInput: ((meter: number, input: number) => void) | null = null;
  const webRouter = routerStageEl
    ? new WebRouter(routerStageEl, { audio, onFlowHint: (flow) => dataView?.setFlow(flow),
        onMeterInput: (meter, input) => onMeterInput?.(meter, input),
        // the CH 8 receiver (an RX line): the TAP's receiver flow goes on the meters
        onPlayFlow: (flowId) => window.dispatchEvent(new CustomEvent('xtm:meter-flow', { detail: { port: 8467, flowId } })),
        // An MXL transmitter column opens that flow in the Transmitters tab
        onOpenReceivers: () => (window as any).setLowerUnitMode?.('receivers'),
        onOpenFlow: (flow) => {
          dataView?.setFlow(flow);
          (window as any).setLowerUnitMode?.('mxl');
          requestAnimationFrame(() => document.querySelector(`#mxlStage [data-flow-ring="${CSS.escape(flow)}"]`)?.scrollIntoView({ block: 'nearest' }));
        } }).start()
    : null;
  // the router's state and its TAP watch now (the knobs, the receivers and the POD-33 use them); its grid (4,500
  // elements) the first time the ROUTER shows (#39)
  if (webRouter) mountLater(routerStageEl?.closest<HTMLElement>('#routingStage') ?? routerStageEl, () => webRouter.mount());
  // The Speakers fader on the router strip is the monitor level (SETTINGS' MON LEVEL is gone, user 2026-12-13).
  if (webRouter) {
    // XTM-4 MONITOR knob: the system volume, as the keyboard's volume keys move it (the TAP
    // reads and sets it: GET / POST /api/system_volume). It follows the keys too.
    if (stageEl) {
      const TAP = `${tapBase()}/api/system_volume`;
      let sysVol = 0.7, sending = 0, pendingVol: number | null = null;
      const knobListeners: (() => void)[] = [];
      const send = () => {
        if (sending || pendingVol === null) return;
        const v = pendingVol; pendingVol = null; sending = 1;
        fetch(TAP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ percent: Math.round(v * 100) }) })
          .catch(() => {}).finally(() => { sending = 0; send(); });
      };
      let turnedAt = 0;
      // read only while the XTM-4 (its MONITOR and HP knobs) is on screen: lazy flow (user, 2026-12-07: "no headphones
      // on screen why call it?")
      // every 3 s, and only while this window has the focus (the volume keys move it): at once when it comes back
      // (user, 2026-12-09: "why so many calls")
      const readVol = () => {
        if (!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline || Date.now() - turnedAt < 1500) return;
        fetch(TAP, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
          if (typeof d?.percent === 'number' && Date.now() - turnedAt >= 1500) {
            sysVol = d.muted ? 0 : d.percent / 100;
            knobListeners.forEach((cb) => cb());
          }
        }).catch(() => {});
      };
      shownEvery(stageEl, 3000, () => { if (document.hasFocus()) readVol(); });
      window.addEventListener('focus', () => readVol());
      runDeskClock();
      bindMonitorKnob(stageEl, {
        level: () => sysVol,
        setLevel: (v) => { sysVol = v; turnedAt = Date.now(); pendingVol = v; send(); },
        online: () => !!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline,
        defaultLevel: 0.7,
        subscribe: (cb) => { knobListeners.push(cb); webRouter.onChange(cb); },
      });
      // HP knob: the headphones' level on the TAP (it limits, fades in and follows the headphones itself)
      const HP = TAP.replace(/\/api\/[^/]+$/, '/api/headphones');
      let hpLevel = 0.5, hpTurned = 0, hpPending: number | null = null, hpBusy = false;
      const hpSend = () => {
        if (hpBusy || hpPending === null) return;
        const v = hpPending; hpPending = null; hpBusy = true;
        fetch(HP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ level: v }) })
          .catch(() => {}).finally(() => { hpBusy = false; hpSend(); });
      };
      const readHp = () => {
        if (!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline) return;
        // One request with the M475As and the bank (hpStatus shares it for 0.8 s)
        hpStatus(tapBase().replace(/\/$/, '')).then((d) => {
          if (typeof d?.level === 'number' && Date.now() - hpTurned >= 1500) { hpLevel = d.level; knobListeners.forEach((cb) => cb()); }
        });
      };
      shownEvery(stageEl, 3000, () => { if (document.hasFocus()) readHp(); });
      window.addEventListener('focus', () => readHp());
      bindMonitorKnob(stageEl, {
        level: () => hpLevel,
        setLevel: (v) => { hpLevel = v; hpTurned = Date.now(); hpPending = v; hpSend(); },
        online: () => !!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline,
        defaultLevel: 0.5,
        subscribe: (cb) => { knobListeners.push(cb); webRouter.onChange(cb); },
      }, HP_KNOB);
    }
  }
  const generatorsStageEl = document.getElementById('generatorsStage');
  if (generatorsStageEl && webRouter) {
    // The arpeggio (its own tab) and its AMS-8 meters: the micro POD-22 rack, fed by the data tab's rings poll
    const arpeggioStageEl = document.getElementById('arpeggioStage');
    if (dataView && arpeggioStageEl) dataView.watchEyes(arpeggioStageEl);
    if (dataView) dataView.watchEyes(generatorsStageEl); // the spitters' meters
    const reftonesStageEl = document.getElementById('reftonesStage');
    if (dataView && reftonesStageEl) dataView.watchEyes(reftonesStageEl); // the bars of the Shepard diagonals
    // One build fills three tabs (GENERATORS, REF TONES, ARPEGGIO): it runs the first time any of them shows (#39)
    // its code is loaded then too (#100): one load, kept, for the three tabs
    let built: Promise<unknown> | null = null;
    const loadGenerators = () => import('../Generators.WBSps.ca/web/views/generators-view'); // the view alone (#243)
    const buildGenerators = () => built ??= loadGenerators().then((m) => {
      new m.GeneratorsView(generatorsStageEl, webRouter, null, // no CBC test tools (user, 2026-11-30)
        // the M452Ss' meters as the 5.1 strip: pairs, the scale both sides (user, 2026-12-06)
        dataView ? (host: HTMLElement, id: string, bars = false) => { const rack = new Pod22Rack8(host, 8, !bars); return () => rack.render(dataView.flowLevels(id)); } : undefined,
        reftonesStageEl, arpeggioStageEl, (host: HTMLElement, n: number) => webRouter.refToneMeter(host, n)).build();
    });
    for (const el of [generatorsStageEl, reftonesStageEl, arpeggioStageEl]) mountLater(el, buildGenerators, loadGenerators);
    // CBC: the CBC test set (the Tap page's faces) as a bucket of TONES, built the first time it shows
    const cbcStageEl = document.getElementById('cbcStage');
    const loadCbc = () => import('./tap/cbc-bucket');
    if (cbcStageEl) mountLater(cbcStageEl, () => loadCbc().then((m) => m.mountCbc(cbcStageEl)), loadCbc);
  }
  // every view below the meters is built the first time it shows, not now (#39, src/app/lazy-mount.ts): the meters,
  // the POD-22, the data tab and the router's state (not its grid) stay built at launch (the others feed from them).
  // Its code is loaded then too, with import() (#100): the launch bundle holds only the code that launch shows.
  // Do not import a view class at the top of this file: that puts its code back into the launch bundle.
  const timingStageEl = document.getElementById('timingStage');
  mountLazy(timingStageEl, () => import('./views/timing-view'), (m, el) => new m.TimingView(el).build());
  const discoveryStageEl = document.getElementById('discoveryStage');
  mountLazy(discoveryStageEl, () => import('./views/discovery-view'), (m, el) => new m.DiscoveryView(el).build());
  // FILTERS and COMPRESSOR: module inserts on the router's inputs; the chain of the input playing runs
  const filtersStageEl = document.getElementById('filtersStage');
  mountLazy(filtersStageEl, () => import('./views/filters-view'), (m, el) => new m.FiltersView(el).build());
  const compressorStageEl = document.getElementById('compressorStage');
  mountLazy(compressorStageEl, () => import('../Compressor.WBSps.ca/web'), (m, el) => new m.CompressorView(el).build());
  const echoStageEl = document.getElementById('echoStage');
  // The ECHO tab: M705E and M705C, then rack 2, the M401F feedback suppressors (their own repo: handed in here, XTM#120).
  mountLazy(echoStageEl, () => Promise.all([import('../Echo.WBSps.ca/web'), import('../Feedback-Suppressor.WBSps.ca/web/M401F')]), ([m, f], el) => new m.EchoView(el, f.m401fFaces(10)).build());
  const trimStageEl = document.getElementById('trimStage');
  mountLazy(trimStageEl, () => import('../Trim.WBSps.ca/web'), (m, el) => new m.TrimView(el).build());
  const shufflerStageEl = document.getElementById('shufflerStage');
  mountLazy(shufflerStageEl, () => import('../Channel-Shuffler.WBSps.ca/web'), (m, el) => new m.ShufflerView(el).build());
  const levelStageEl = document.getElementById('levelStage');
  mountLazy(levelStageEl, () => import('./views/level-view'), (m, el) => new m.LevelView(el).build());
  const reverbStageEl = document.getElementById('reverbStage');
  mountLazy(reverbStageEl, () => import('./views/reverb-view'), (m, el) => new m.ReverbRackView(el).build());
  const longdelayStageEl = document.getElementById('longdelayStage');
  mountLazy(longdelayStageEl, () => import('../Long-Delay.WBSps.ca/web'), (m, el) => new m.LongDelayView(el).build());
  const p160StageEl = document.getElementById('p160Stage');
  mountLazy(p160StageEl, () => import('../P160.WBSps.ca/web'), (m, el) => new m.P160View(el).build());
  mountLazy(document.getElementById('radiomixStage'), () => import('../PreMix.WBSps.ca/web/radiomix'), (m, el) => new m.RadioMixView(el).build());
  const premixStageEl = document.getElementById('premixStage');
  mountLazy(premixStageEl, () => import('../PreMix.WBSps.ca/web'), (m, el) => new m.PreMixView(el).build());
  // The M460 rack: its strips, matrix and master as rack modules, with the Tap's audio only (user, 2026-12-20)
  mountLazy(document.getElementById('m460Stage'), () => import('../M460-Router.WBSps.ca/web'), (router, stage) => router.mountM460Router(stage, { rack: { tapBase: tapBase() } }));
  const stageStageEl = document.getElementById('stageStage');
  mountLazy(stageStageEl, () => import('../Placements.WBSps.ca/Places/PLACE.STAGE.WBSps.ca/web'), (m, el) => new m.StageView(el).build());
  // the places (PLACE.<NAME>.WBSps.ca): each view's code with its first show (#100); a literal import() each, so vite
  // makes one chunk per place
  const placeViews: [string, () => Promise<new (el: HTMLElement) => { build(): unknown }>][] = [
    ['arenaStage', () => import('../Placements.WBSps.ca/Places/PLACE.ARENA.WBSps.ca/web').then((m) => m.ArenaView)],
    ['stadiumStage', () => import('../Placements.WBSps.ca/Places/PLACE.STADIUM.WBSps.ca/web').then((m) => m.StadiumView)],
    ['studioStage', () => import('../Placements.WBSps.ca/Places/PLACE.STUDIO.WBSps.ca/web').then((m) => m.StudioView)],
    ['gatheringStage', () => import('../Placements.WBSps.ca/Places/PLACE.GATHERING.WBSps.ca/web').then((m) => m.GatheringView)],
    ['audienceStage', () => import('../Placements.WBSps.ca/Places/PLACE.STUDIOAUDIENCE.WBSps.ca/web').then((m) => m.StudioAudienceView)],
    ['concerthallStage', () => import('../Placements.WBSps.ca/Places/PLACE.CONCERTHALL.WBSps.ca/web').then((m) => m.ConcertHallView)],
    ['openfieldStage', () => import('../Placements.WBSps.ca/Places/PLACE.OPENFIELD.WBSps.ca/web').then((m) => m.OpenFieldView)],
    ['bobsleighStage', () => import('../Placements.WBSps.ca/Places/PLACE.BOBSLEIGH.WBSps.ca/web').then((m) => m.BobsleighView)],
    ['tennisStage', () => import('../Placements.WBSps.ca/Places/PLACE.TENNIS.WBSps.ca/web').then((m) => m.TennisView)],
    ['pingpongStage', () => import('../Placements.WBSps.ca/Places/PLACE.PINGPONG.WBSps.ca/web').then((m) => m.PingPongView)],
    ['hockeyStage', () => import('../Placements.WBSps.ca/Places/PLACE.HOCKEY.WBSps.ca/web').then((m) => m.HockeyView)],
    ['boxingStage', () => import('../Placements.WBSps.ca/Places/PLACE.BOXING.WBSps.ca/web').then((m) => m.BoxingView)],
    ['swimmingStage', () => import('../Placements.WBSps.ca/Places/PLACE.SWIMMING.WBSps.ca/web').then((m) => m.SwimmingView)],
    ['sportsStage', () => import('../Placements.WBSps.ca/Places/PLACE.SPORTS.WBSps.ca/web').then((m) => m.SportsView)],
    ['placesStage', () => import('../Placements.WBSps.ca/Places/PLACE.PLACES.WBSps.ca/web').then((m) => m.PlacesView)],
    // the M718P Paging Router (#122)
    ['pagingStage', () => import('../Paging-Router.WBSps.ca/web').then((m) => m.PagingView)],
  ];
  for (const [id, load] of placeViews) mountLazy(document.getElementById(id), load, (V, el) => new V(el).build());
  const fadersStageEl = document.getElementById('fadersStage');
  mountLazy(fadersStageEl, () => import('../Faders.WBSps.ca/web'), (m, el) => new m.FadersView(el).build());
  const fadersRouteStageEl = document.getElementById('fadersRouteStage');
  mountLazy(fadersRouteStageEl, () => import('../Faders.WBSps.ca/web'), (m, el) => new m.FadersView(el, true).build());
  const statebaseStageEl = document.getElementById('statebaseStage');
  mountLazy(statebaseStageEl, () => import('../Statebase.WBSps.ca/web'), (m, el) => new m.StatebaseView(el).build());
  // LOGIC (docs/LOGIC.md): Blockly is big, so it is loaded the first time LOGIC shows
  const logicStageEl = document.getElementById('logicStage');
  if (logicStageEl) {
    const off = onShown(logicStageEl, (shown) => {
      if (!shown) return;
      off();
      void import('./modules/logic').then((m) => { new m.LogicView(logicStageEl).build(); });
    });
  }
  const summingStageEl = document.getElementById('summingStage');
  mountLazy(summingStageEl, () => import('../Faders.WBSps.ca/web/summing'), (m, el) => new m.SummingView(el).build());
  const consoleEqEl = document.getElementById('consoleEqStage');
  mountLazy(consoleEqEl, () => import('../Faders.WBSps.ca/web/console-inserts'), (m, el) => new m.ConsoleEqView(el).build());
  mountLazy(document.getElementById('gcaStage'), () => import('../Faders.WBSps.ca/web/gca'), (m, el) => new m.GcaView(el).build());
  const summingFxEl = document.getElementById('summingFxStage');
  mountLazy(summingFxEl, () => import('../Faders.WBSps.ca/web/console-inserts'), (m, el) => new m.SummingFxView(el).build());
  const a566StageEl = document.getElementById('a566Stage');
  mountLazy(a566StageEl, () => import('../A566.WBSps.ca/web'), (m, el) => new m.A566View(el).build());
  // MATRIX (MIXERS, XTM #131): the M826 Matrix Mixer, 16 flows in × 16 out (Matrix-Mixer.WBSps.ca)
  mountLazy(document.getElementById('matrixStage'), () => import('../Matrix-Mixer.WBSps.ca/web'), (m, el) => new m.MatrixView(el).build());
  const schematicStageEl = document.getElementById('schematicStage');
  mountLazy(schematicStageEl, () => import('./views/schematic-view'), (m, el) => new m.SchematicView(el, webRouter).build());
  const ltcStageEl = document.getElementById('ltcStage');
  mountLazy(ltcStageEl, () => import('../LTC.WBSps.ca/web'), (m, el) => new m.LtcView(el).build());
  const presenceStageEl = document.getElementById('presenceStage');
  mountLazy(presenceStageEl, () => import('../Signal-Presence.WBSps.ca/web'), (m, el) => new m.PresenceView(el).build());
  // NORCY: the M439 audio analyzer (NORCY's 1120 AUDIO ANALYZER), measured in the browser (Norcy-Analyzer)
  mountLazy(document.getElementById('analyzerStage'), () => import('../Norcy-Analyzer/web'), (analyzerModule, stage) => new analyzerModule.NorcyView(stage).build());
  const timerStageEl = document.getElementById('timerStage');
  mountLazy(timerStageEl, () => import('../Timer.WBSps.ca/web'), (m, el) => new m.TimerView(el).build());
  mountLazy(document.getElementById('clocksStage'), () => import('../Studio-Clock.WBSps.ca/web'), (m, el) => new m.ClocksView(el).build());
  mountLazy(document.getElementById('clocks2Stage'), () => import('../Studio-Clock.WBSps.ca/web'), (m, el) => new m.ClocksView(el).build());
  mountLazy(document.getElementById('scteStage'), () => import('../ANC.WBSps.ca/web/scte'), (m, el) => new m.ScteView(el).build());
  mountLazy(document.getElementById('speakerStage'), () => import('../Timer.WBSps.ca/web/speaker'), (m, el) => new m.SpeakerView(el).build());
  mountLazy(document.getElementById('timeframeStage'), () => import('../Time-Frame.WBSps.ca/web'), (m, el) => new m.TimeFrameView(el).build());
  // the hidden IMS LANTIME M4000 rack (#m4000): from the private IMS-M4000.WBSps.ca clone when this build has it
  const m4000StageEl = document.getElementById('m4000Stage');
  const m4000 = Object.values(import.meta.glob<{ ImsView: new (el: HTMLElement) => { build(): unknown } }>('../IMS-M4000.WBSps.ca/web/index.ts'))[0];
  if (m4000) mountLazy(m4000StageEl, m4000, (m, el) => new m.ImsView(el).build());
  // MEINBERG 2 (#meinberg2, hidden too): the phone's GNSS, its 1PPS and the comparison with NTP, in the same clone
  const meinberg2 = Object.values(import.meta.glob<{ Meinberg2View: new (el: HTMLElement) => { build(): unknown } }>('../IMS-M4000.WBSps.ca/web/meinberg2.ts'))[0];
  if (meinberg2) mountLazy(document.getElementById('meinberg2Stage'), meinberg2, (m, el) => new m.Meinberg2View(el).build());
  // MEMBERS: the named console's Eurorack builder (the coffee cup filled)
  mountLazy(document.getElementById('membersStage'), () => import('./views/members/members-view'), (m, el) => new m.MembersView(el).build());
  const cartsStageEl = document.getElementById('cartsStage');
  // the players' audio flux capacitors (user, 2026-12-17): the rings are polled while the CARTS show
  if (dataView && cartsStageEl) dataView.watchEyes(cartsStageEl);
  mountLazy(cartsStageEl, () => import('./views/carts-view'), (m, el) => new m.CartsView(el, dataView ? {
    stereo: (cv, id) => dataView.drawStereoEyeFor(cv, id), quad: (cv, id) => dataView.drawQuadEyeFor(cv, id),
  } : undefined).build());
  // AUDIENCE: the audience loader, loop players, laughs, hoots and hollers
  const crowdStageElement = document.getElementById('crowdStage');
  if (dataView && crowdStageElement) dataView.watchEyes(crowdStageElement);
  mountLazy(crowdStageElement, () => import('./views/audience-view'), (audienceModule, stage) => new audienceModule.AudienceView(stage, dataView ? {
    stereo: (canvas, flow) => dataView.drawStereoEyeFor(canvas, flow),
  } : undefined).build());
  // LAFF BOX: 32 keys, speed and clutch
  const laffStageElement = document.getElementById('laffStage');
  if (dataView && laffStageElement) dataView.watchEyes(laffStageElement);
  mountLazy(laffStageElement, () => import('./views/laff-box-view'), (laffModule, stage) => new laffModule.LaffBoxView(stage, dataView ? {
    stereo: (canvas, flow) => dataView.drawStereoEyeFor(canvas, flow),
  } : undefined).build());
  const comsStageEl = document.getElementById('comsStage');
  mountLazy(comsStageEl, () => import('../COMS.WBSps.ca/web'), (m, el) => new m.ComsView(el).build());
  const distributionStageEl = document.getElementById('distributionStage');
  mountLazy(distributionStageEl, () => import('../Distribution.WBSps.ca/web'), (m, el) => new m.DistributionView(el).build());
  const cldStageEl = document.getElementById('cldStage');
  mountLazy(cldStageEl, () => import('../CLD.WBSps.ca/web'), (m, el) => new m.CldView(el).build());
  const ancStageEl = document.getElementById('ancStage');
  mountLazy(ancStageEl, () => import('../ANC.WBSps.ca/web'), (m, el) => new m.AncView(el).build());
  const ndiStageEl = document.getElementById('ndiStage');
  mountLazy(ndiStageEl, () => import('../NDI.WBSps.ca/web'), (m, el) => new m.NdiView(el).build());
  const mxlexplorerStageEl = document.getElementById('mxlexplorerStage');
  mountLazy(mxlexplorerStageEl, () => import('../MXL-Explorer.WBSps.ca/web'), (m, el) => new m.MxlExplorerView(el).build());
  const nmosexplorerStageEl = document.getElementById('nmosexplorerStage');
  mountLazy(nmosexplorerStageEl, () => import('../NMOS-Explorer.WBSps.ca/web'), (m, el) => new m.NmosExplorerView(el).build());
  // SIGNAL MAP (MOIP, XTM #107): the map of /api/graph
  mountLazy(document.getElementById('signalmapStage'), () => import('./views/graph-view'), (m, el) => new m.GraphView(el).build());
  // `CH PATH` (CONSOLE): one channel's whole signal path from the Tap's session descriptions, opened from the M526 glass
  // SNAPSHOTS: the Tap keeps them; the page adds its own monitor and meter routes (the router's outputs are the Tap's)
  mountLazy(document.getElementById('snapshotsStage'), () => Promise.all([import('./views/snapshots-view'), import('../WebRouter/src/kit')]), ([snapshotModule, kit], stage) => new snapshotModule.SnapshotsView(stage, {
    router: () => (window as any).xtmWebRouter, skip: kit.isRouterColumn,
  }).build());
  mountLazy(document.getElementById('channelPathStage'), () => import('./views/channel-path-view'), (pathModule, stage) => new pathModule.ChannelPathView(stage).build());
  // WEB RTC (MOIP, XTM #91): from the WebRTC.WBSps.ca clone when this build has it (the switcher drops its key if not)
  const webrtc = Object.values(import.meta.glob<{ WebRtcView: new (el: HTMLElement) => { build(): unknown } }>('../WebRTC.WBSps.ca/web/index.ts'))[0];
  if (webrtc) mountLazy(document.getElementById('webrtcStage'), webrtc, (m, el) => new m.WebRtcView(el).build());
  // CODEC (MOIP, XTM #123): ten M429 Codec Link modules, from the Codec-Link.WBSps.ca clone when this build has it
  const codecLink = Object.values(import.meta.glob<{ CodecView: new (el: HTMLElement) => { build(): unknown } }>('../Codec-Link.WBSps.ca/web/index.ts'))[0];
  if (codecLink) mountLazy(document.getElementById('codecStage'), codecLink, (m, el) => new m.CodecView(el).build());
  // a turret page (:789n) or a line page (:788n) sends its microphone as the WebRTC backup leg of its PCM (XTM #91 step 5)
  const backupLeg = Object.values(import.meta.glob<{ openBackupLeg: (panel: string) => () => void }>('../WebRTC.WBSps.ca/web/backup-leg.ts'))[0];
  if (backupLeg && PANEL) void backupLeg().then((m) => m.openBackupLeg(PANEL));
  // BROWSER, first in INPUTS: the shared tab (the router's CH 2 is the same one) and this browser's microphone and headphones
  const browserStageEl = document.getElementById('browserStage');
  mountLazy(browserStageEl, () => import('../Browser.WBSps.ca/web'), (m, el) => new m.BrowserView(el, audio).build());
  const streamdeckStageEl = document.getElementById('streamdeckStage');
  mountLazy(streamdeckStageEl, () => import('../Stream-Deck.WBSps.ca/web'), (m, el) => new m.StreamDeckView(el).build());
  // TOUCH PANEL BUILDER, beside LOGIC: the controls that start its programs
  mountLazy(document.getElementById('remoteStage'), () => import('./views/remote-panel-view'), (m, el) => new m.RemotePanelView(el).build());
  const touchpanelStageEl = document.getElementById('touchpanelStage');
  mountLazy(touchpanelStageEl, () => import('../Touch-Panel-Builder.WBSps.ca/web'), (m, el) => new m.TouchPanelView(el).build());
  const rpcStageEl = document.getElementById('rpcStage');
  mountLazy(rpcStageEl, () => import('../RPC.WBSps.ca/web'), (m, el) => new m.RpcView(el).build());
  // the OBS bucket: the plugin's download and the link (Ward-Beck-OBS-Plugin/web)
  // The OBS bucket, and in its first bay the Timer's OBS graphics (M830T, M830K, M830S; user, 2026-12-21):
  // the shell joins the two, because a module repository imports no other (tools/modular-check.mjs).
  mountLazy(document.getElementById('obsStage'), () => Promise.all([import('../Ward-Beck-OBS-Plugin/web'), import('../Timer.WBSps.ca/web/obs-bridge')]),
    ([obs, bridge], stage) => new bridge.ObsGraphicBridge(new obs.ObsView(stage).build().graphicBay).build());
  // the SPORTS racks (Timer.WBSps.ca/web/sports): the S750 SPORTS CONTROLLER and the GAME rack
  mountLazy(document.getElementById('sportsControlStage'), () => import('../Timer.WBSps.ca/web/sports/view'), (sports, stage) => new sports.SportsControllerView(stage).build());
  mountLazy(document.getElementById('sportsGameStage'), () => import('../Timer.WBSps.ca/web/sports/view'), (sports, stage) => new sports.SportsGameView(stage).build());
  const sprocketsStageEl = document.getElementById('sprocketsStage');
  mountLazy(sprocketsStageEl, () => import('../Sprockets.WBSps.ca/web'), (m, el) => new m.SprocketsView(el).build());
  const scanalyzersStageEl = document.getElementById('scanalyzersStage');
  mountLazy(scanalyzersStageEl, () => import('./views/scanalyzers-view'), (m, el) => new m.ScanalyzersRackView(el).build());
  setInterval(() => inserts.setRow(model.power ? routerRowsOfButtons()[model.getSelectedInput() - 1] ?? -1 : -1), 200);
  // the IFBs (headphone interrupts), a rack of their own (user, 2026-12-09: "IFB should be a second rack by itself
  // separate from the Monitors"; were the Monitoring rack's second tab); COMS runs them
  const loudspeakersEl = document.getElementById('loudspeakersStage');
  // the PA zones, then in the same unit the GEQ bucket: the M417 Ambient Compensator (#121: the programme follows the
  // crowd), then three M402G (Graphic-EQ.WBSps.ca, #126), ten modules wide
  mountLazy(loudspeakersEl, () => Promise.all([import('../Placements.WBSps.ca/Places/PLACE.STAGE.WBSps.ca/web/loudspeakers'), import('../Graphic-EQ.WBSps.ca/web'), import('../Ambient-Compensator.WBSps.ca/web/M417')]), ([m, g, a], el) => {
    const [zones, geq] = [document.createElement('div'), document.createElement('div')];
    zones.style.display = geq.style.display = 'contents';
    el.append(zones, geq);
    new m.LoudspeakersView(zones).build();
    new g.GeqRackView(geq, a.m417Faces(1)).build();
  });
  const crossoverStageEl = document.getElementById('crossoverStage');
  mountLazy(crossoverStageEl, () => import('./views/crossover-view'), (m, el) => new m.CrossoverView(el).build());
  // CINEMA (MONITORING, XTM #144): the M419 Cinema Processor, Lt / Rt to 5.1 … 7.2.4, per-output delay and level, pink
  // noise (Cinema-Processor.WBSps.ca), and the M419B B-Chain EQs (B-Chain-EQ.WBSps.ca), put together by the shell
  mountLazy(document.getElementById('cinemaStage'), () => import('./views/cinema-view'), (m, el) => m.mountCinema(el));
  const ifbStageEl = document.getElementById('ifbStage');
  mountLazy(ifbStageEl, () => import('../COMS.WBSps.ca/web'), (m, el) => {
    el.innerHTML = '<div class="wbs-bay coms-ifb-bay"><div class="coms-ifbs" style="display: contents"></div></div>';
    new m.ComsView(el.querySelector<HTMLElement>('.coms-ifbs')!, { part: 'ifb' }).build();
  });
  const monitorStageEl = document.getElementById('monitorStage');
  mountLazy(monitorStageEl, () => import('../Monitor.WBSps.ca/web'), (m, el) => new m.MonitorView(el, { links: webRouter?.monitorLinks() }).build());
  bindSoftStart(document.getElementById('chkSoftStart') as HTMLInputElement | null);
  const loggingStageEl = document.getElementById('loggingStage');
  mountLazy(loggingStageEl, () => import('./views/logging-view'), (m, el) => new m.LoggingView(el).build());
  const ctx: AppContext = { model, audio, view, podView, dbfsView, dataView, webRouter };
  if (dataView) dataView.build(ctx);
  (window as any).xtmModel = model;
  (window as any).xtmAudio = audio;
  (window as any).xtmView = view;
  (window as any).xtmDataView = dataView;
  const receiversStageEl = document.getElementById('receiversStage');
  if (webRouter && receiversStageEl) {
    if (dataView) dataView.watchEyes(receiversStageEl);
    // built the first time the RECEIVERS show (#39); its page keys come from data-rack-page-names in index.html
    mountLater(receiversStageEl, () => webRouter.mountReceivers(receiversStageEl, dataView ? (cv, id) => dataView.drawQuadEyeFor(cv, id) : undefined,
      dataView ? (host, id) => {
        // the receivers' own bars in pairs, the scale both sides (meters-in-pairs); the AMS-81's one a fader
        const pairs = host.classList.contains('wr-rxl-meters');
        const rack = new Pod22Rack8(host, 8, pairs);
        // the bars fill their slots, as the transmitters' do (the POD-22 draws at its own aspect); pairs keep theirs
        if (pairs) return () => rack.render(dataView.flowLevels(id));
        return () => { rack.render(dataView.flowLevels(id)); host.querySelectorAll('svg:not([preserveAspectRatio])').forEach((v) => v.setAttribute('preserveAspectRatio', 'none')); };
      } : undefined));
  }
  (window as any).xtmWebRouter = webRouter;
  // The XTM-4's TEST GEN is the POD-33 (the output being played): SOURCE = frequency, ▲/▼ = level
  if (webRouter) {
    model.pod33 = {
      read: () => ({ freq: webRouter.pod33Config.freq, levelDb: webRouter.pod33Config.levelDb }),
      set: (p) => webRouter.setPod33Output(webRouter.pod33Out, p.freq !== undefined ? { ...p, freqR: null } : p),
    };
  }
  registerXtmFaceApi(model);
  (window as any).xtmCtx = ctx;

  initialiseSettingsDrawer();
  initialiseNoTapLinks(); // each NO TAP screen opens SETTINGS at DOWNLOADS (#151)
  initialiseTestimonials();
  initRosetta(); // the MXL logo turns the language (Rosetta.WBSps.ca/rosetta.json)

  initialiseVfdMetric(ctx);
  initialiseLikeDials();
  initialisePodExtendedRange(ctx);
  initialiseRelativeNeedle();
  const recorder = initialiseCsvExport();

  const refs = queryDrawerControls();
  applyInitialAudioState(ctx);

  const sync = createAudioSync(ctx, refs);
  onMeterInput = (meter, input) => routerMeterInput(ctx, sync, meter, input);
  // The data view's four small rings are INPUT 1-4: a click is a press of that front-panel
  // button (same path: audio context resumed, then the input switched), with the meter
  // switched on first if it is off.
  if (dataView) dataView.onSelectInput = (n) => {
    if (!model.power) model.togglePower();
    void view.onButtonPressed?.(`INPUT_${n}`);
  };
  bindRouterMeterInputs(ctx);
  huntInput(ctx, sync); // the lit input's source, hunted for while the tab is online (the Tap, or a tab share)
  bindModelChange(ctx, refs, sync);
  bindFrontPanel(ctx, sync);
  bindAudioUnlock(ctx, sync);
  // Before any capture, the audio notice says why the page asks for sound (user, 2026-12-18). CONNECT AUDIO starts the
  // audio in that press, as the first click did before.
  initialiseAudioNotice(() => {
    window.audioReady = true;
    if (window.audioContext?.state === 'suspended') void window.audioContext.resume().catch(() => {});
    void sync.syncAudioWithHardwareMode(model);
  }, isPopOut() || document.documentElement.classList.contains('xtm-popout'));

  bindAudioCallbacks(ctx, refs, sync);
  // The frame loop starts before the device scan: until the scan answers, it draws the needles at rest.
  // Why: the scan can wait ~2 s on a loaded Tap, and still needles look broken (#101). Do not move it after the scan.
  startFrameLoop(ctx, recorder);
  await initialiseDeviceScan(ctx, refs);
  initialiseDeviceSelector(ctx, refs, sync);

  initialiseInputMonitor(ctx, refs);
  initMeterStyle(ctx, refs);
  initialiseLampMemory(ctx, refs);
  initialiseNeedleOptions(ctx);
  initialiseFilterTerm(ctx, refs);
  initialisePodScaleAndHold(ctx, refs);
  initPpmStandard(ctx, refs);
  initialisePodDecay(ctx, refs);
  initialisePodColors();
  initScopeOptions(ctx);

  initialiseConsentBanner(ctx);
  restoreSavedConfiguration(ctx); // after every control is bound, as before
  applyModeMeter(ctx);
  initialiseWbsProfileFiles(ctx, sync);
  initialiseAutoSave(ctx, refs);

  initialiseKeyboardShortcuts(ctx, sync);
  initialiseUpdateCheck();
  initialiseGoogleLink(); // the gear: grey = the Google Drive folder is attached, red = not
  startTapVersionCheck(); // this XTM against the build the Tap serves: reload a stale copy, or VERSION (Tap#4)
  registerServiceWorker();
  initialiseProgressiveWebAppInstall();
  initialisePopApp();
  initTimeModule(ctx);
  initialiseLogoLoop();
  initialiseMemberMode();
  initialiseMemberTouch();
  initialiseLedRings();
  initialiseLowerUnitSwitcher();
  initialiseSkinny(); // the three rows of a tall, narrow window
  initialiseRackRatio();
  initialiseRackPan();
  initIntercomShows(); // the place's intercom show into the MICROCOM when the place changes
  initialiseModulePop(); // hold any module's maker name: the coffee cup, and the module or its rack in a window of its own
  initModulePage(); // hold any module's model number: its back end, repo, series and consoles
  initialiseGestureHints(); // every hidden gesture in its tooltip; Enter on a model number = the hold
  initDotSelects();
  initialiseNoSound(); // NO SOUND: the TAP turned away by the sound server asks for its fix
  initialiseCupHours(); // THE COFFEE CUP COUNTER: a cup for every hour here; Peppermint brings it (cup-hours.ts)
  void initialiseRestartPrompt(); // after a REFRESH to a new version: RESTART THE TAP (version-prompt.ts)
  initialiseSiteUpdate(); // SITE UPDATE: a Tap with benefits offers a newer XTM; it updates only on the user's OK (Tap#16)
  watchBays(); // every sub tab's bay on the one row pitch (shrunk only where a bay is too short)
  initialiseMetersPreview();
  initPeppermint(); // PEPPERMINT: the Christmas gremlin (Peppermint.WBSps.ca): screen-only tricks, 1 Dec - 6 Jan

  // Auto-detect local XMXL (EBU DMF shared-memory) instances across loopback
  startXmxlDiscoveryLoop(4000);
  watchXmxl(document.getElementById('selectDevice'));
  let hasFlashedXmxl = false;
  onXmxlInstancesChanged((instances) => {
    if (instances.length > 0 && !hasFlashedXmxl) {
      hasFlashedXmxl = true;
      const isWbsCa = /(^|\.)(ward-beck|wardbeck)\.ca$/i.test(window.location.hostname);
      if (isWbsCa || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        model.flash(`XMXL :${instances[0].port}`);
      }
    }
  });
}
