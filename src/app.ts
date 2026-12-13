/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * WBS XTM Standalone Application Coordinator
 * Coordinates pure borderless XTM-4 and POD-22 visualizers,
 * front-panel MODE & SOURCE audio routing, and 60 FPS animation loop.
 * Each feature lives in src/app/; this file only wires them up in order.
 */

import { xtmModel as model } from './models/xtm-model';
import { startStatebase } from './state/statebase';
import { StatebaseView } from '../Statebase.WBSps.ca/web';
import { audio } from './audio/audio-engine';
import { XtmView } from './views/xtm-view';
import { Pod22View } from '../POD22.WBSps.ca/web/pod22-view';
import { Pod22Rack8 } from '../POD22.WBSps.ca/web/pod22-micro';
import { DbfsView } from '../Loudness.WBSps.ca/web/dbfs-view';
import { DataStreamView } from './views/data-stream-view';
import { LoggingView } from './views/logging-view';
import { GeneratorsView } from '../Generators.WBSps.ca/web';
import { WebRouter, type MeterArt } from '../WebRouter/src';
import { MC_BEZEL } from './views/xtm/layout/mccurdy-layout';
import { MX, MYc, PY, R } from './views/xtm/layout/wbs-layout';
import { mxlSquareGeom } from './views/xtm/meter/mxl-square';
import { bindMonitorKnob, HP_KNOB } from './views/xtm/controls/monitor-knob';
import { onShown, shownEvery } from './modules/visible-loop';
import { restAngle, vuAngle, vuFrac } from './views/xtm/lib/scale-math';
import type { AppContext } from './app/app-context';
import { queryDrawerControls } from './app/dom-refs';
import { initSettingsDrawer } from './app/settings-drawer';
import { initTestimonials } from './app/testimonials';
import { initRosetta } from '../Rosetta.WBSps.ca/web/rosetta';
import { initVfdMetric } from './app/vfd-metric';
import { initPodExtendedRange, initPodScaleAndHold, initPodDecay, initRelNeedle } from './app/pod22-options';
import { initCsvExport } from './app/csv-export';
import { bindRouterMeterInputs, huntInput, routerMeterInput, routerRowsOfButtons, inputFlowId, inputAssignment } from './app/input-assign';
import { createAudioSync } from './app/audio-sync';
import { applyInitialAudioState, bindModelChange, bindFrontPanel, bindAudioUnlock } from './app/model-bindings';
import { bindAudioCallbacks, initDeviceScan, initDeviceSelector } from './app/device-selector';
import { initInputMonitor } from './app/input-monitor';
import { initMeterStyle, applyModeMeter } from '../VU.WBSps.ca/web/settings/meter-style';
import { initLampMemory } from './app/lamp-memory';
import { initFilterTerm } from './app/filter-term';
import { initPpmStandard } from '../PPM.WBSps.ca/web/settings/ppm-standard';
import { initScopeOptions } from '../Loudness.WBSps.ca/web/settings/scope-options';
import { initConsentBanner } from './app/consent-banner';
import { restoreSavedConfig, initWbsProfileFiles, initAutoSave } from './app/wbs-profile';
import { initKeyboardShortcuts } from './app/keyboard-shortcuts';
import { initUpdateCheck } from './app/update-check';
import { startTapVersionCheck } from './core/tap-version';
import { registerServiceWorker } from './app/service-worker';
import { initPwaInstall } from './app/pwa-install';
import { initTimeModule } from './time';
import { initLowerUnitSwitcher } from './app/lower-unit-switcher';
import { initRackRatio } from './app/rack-ratio';
import { initRackPan } from './app/rack-pan';
import { initGestureHints } from './app/gesture-hints';
import { initModulePage } from './modules/module-page';
import { initDotSelects } from './views/xtm/lib/dot-select';
import { initNoSound } from './app/no-sound';
import { initSiteUpdate } from './app/site-update';
import { watchBays } from './modules/wbs-module';
import { TimingView } from './views/timing-view';
import { DiscoveryView } from './views/discovery-view';
import { startRackReport } from '../NMOS-BCP-008.WBSps.ca/web/rack-report';
import { SchematicView } from './views/schematic-view';
import { MonitorView, bindSoftStart, hpStatus } from '../Monitor.WBSps.ca/web';
import { FiltersView } from '../Filters.WBSps.ca/web';
import { CompressorView } from '../Compressor.WBSps.ca/web';
import { EchoView } from '../Echo.WBSps.ca/web';
import { ReverbView } from '../Reverb.WBSps.ca/web';
import { P160View } from '../P160.WBSps.ca/web';
import { LtcView } from '../LTC.WBSps.ca/web';
import { CartsView } from './views/carts-view';
import { PreMixView } from '../PreMix.WBSps.ca/web';
import { StageView } from '../PLACE.STAGE.WBSps.ca/web';
import { LoudspeakersView } from '../PLACE.STAGE.WBSps.ca/web/loudspeakers';
import { NielsenRack } from './modules/nielsen-rack';
import { ArenaView } from '../PLACE.ARENA.WBSps.ca/web';
import { StadiumView } from '../PLACE.STADIUM.WBSps.ca/web';
import { StudioView } from '../PLACE.STUDIO.WBSps.ca/web';
import { GatheringView } from '../PLACE.GATHERING.WBSps.ca/web';
import { StudioAudienceView } from '../PLACE.STUDIOAUDIENCE.WBSps.ca/web';
import { ConcertHallView } from '../PLACE.CONCERTHALL.WBSps.ca/web';
import { OpenFieldView } from '../PLACE.OPENFIELD.WBSps.ca/web';
import { BobsleighView } from '../PLACE.BOBSLEIGH.WBSps.ca/web';
import { TennisView } from '../PLACE.TENNIS.WBSps.ca/web';
import { PingPongView } from '../PLACE.PINGPONG.WBSps.ca/web';
import { SportsView } from '../PLACE.SPORTS.WBSps.ca/web';
import { PlacesView } from '../PLACE.PLACES.WBSps.ca/web';
import { HockeyView } from '../PLACE.HOCKEY.WBSps.ca/web';
import { BoxingView } from '../PLACE.BOXING.WBSps.ca/web';
import { SwimmingView } from '../PLACE.SWIMMING.WBSps.ca/web';
import { FadersView } from '../Faders.WBSps.ca/web';
import { SummingView } from '../Faders.WBSps.ca/web/summing';
import { ConsoleEqView, SummingFxView } from '../Faders.WBSps.ca/web/console-inserts';
import { A566View } from '../A566.WBSps.ca/web';
import { TCR_PAGE, mountTcrPage, TCRC_PAGE, mountTcrcPage } from '../LTC.WBSps.ca/web/tcr-page';
import { ComsView } from '../COMS.WBSps.ca/web';
import { DistributionView } from '../Distribution.WBSps.ca/web';
import { CldView } from '../CLD.WBSps.ca/web';
import { TimerView } from '../Timer.WBSps.ca/web';
import { AncView } from '../ANC.WBSps.ca/web';
import { NdiView } from '../NDI.WBSps.ca/web';
import { MxlExplorerView } from '../MXL-Explorer.WBSps.ca/web';
import { BrowserView } from '../Browser.WBSps.ca/web';
import { StreamDeckView } from '../Stream-Deck.WBSps.ca/web';
import { RpcView } from '../RPC.WBSps.ca/web';
import { SprocketsView } from '../Sprockets.WBSps.ca/web';
import { ScanalyzersView } from '../Scanalyzers.WBSps.ca/web';
import { registerXtmFaceApi } from './app/xtm-face-api';
import { inserts } from './audio/engine/inserts';
import { initMetersPreview } from './app/meters-preview';
import { startFrameLoop } from './app/frame-loop';
import { initIntercomShows } from './modules/venue/intercom-show';
import { startXmxlDiscoveryLoop, onXmxlInstancesChanged, watchXmxl } from './audio/engine/sources/xmxl-discovery';
import { initUiScale } from './app/ui-scale';
import { mountLater } from './app/lazy-mount';
import { tapBase } from './core/tap-base';

export async function initApp(): Promise<void> {
  // one copy of the names and picks, in the TAP's statebase (src/state/statebase.ts)
  startStatebase();
  startRackReport(); // the rack on screen, told to the TAP for its BCP-008 status (NMOS-BCP-008.WBSps.ca)
  // ?tcr: the TC-R reader popped out, a big dot-matrix screen and nothing else
  if (TCRC_PAGE) { mountTcrcPage(); return; } // /tcrc: the two receivers compared
  if (TCR_PAGE) { mountTcrPage(); return; }
  // no page-side tally scan (user, 2026-12-10: "those scan shall be done in the back end … on the rust", "never ever
  // touching the front end until called for", "LAZY FAST LOAD"): the TAP's own tallies only (NMOS-IS-07 rust)
  initUiScale(); // the chrome in proportion to the window (a huge window, or the browser zoomed out)
  const stageEl = document.getElementById('visualizerStage');
  const podStageEl = document.getElementById('pod22Stage');
  const dbfsStageEl = document.getElementById('dbfsStage');
  const view = new XtmView(stageEl);
  view.build(model);
  const podView = new Pod22View(podStageEl);
  const dbfsView = dbfsStageEl ? new DbfsView(dbfsStageEl) : null;
  const dataStageEl = document.getElementById('dataStage');
  const dataView = dataStageEl ? new DataStreamView(dataStageEl) : null;
  // the MXL face's Audio Eye (center-console.ts #xtmMxlEye): the lit input's ring, its Left and Right only (the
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
  mountLater(nielsenEl, (el) => new NielsenRack(el, dataView).build());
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
  // Speakers fader on the router strip and Settings → Monitor Volume are one control.
  const monSlider = document.getElementById('monitorVolSlider') as HTMLInputElement | null;
  const monVal = document.getElementById('monitorVolVal');
  if (webRouter && monSlider) {
    webRouter.setSpeakerLevel(parseFloat(monSlider.value));
    // after the Settings handler, so the -20 dB dim stays applied
    monSlider.addEventListener('input', () => queueMicrotask(() => webRouter.setSpeakerLevel(parseFloat(monSlider.value))));
    webRouter.onChange((r) => {
      if (document.activeElement === monSlider) return;
      monSlider.value = String(r.speakerLevel);
      if (monVal) monVal.textContent = Math.round(r.speakerLevel * 100) + '%';
    });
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
    // One build fills three tabs (GENERATORS, REF TONES, ARPEGGIO): it runs the first time any of them shows (#39)
    let built = false;
    const buildGenerators = () => {
      if (built) return;
      built = true;
      new GeneratorsView(generatorsStageEl, webRouter, null, // no CBC test tools (user, 2026-11-30)
        // the ABS-1s' meters as the 5.1 strip: pairs, the scale both sides (user, 2026-12-06)
        dataView ? (host, id) => { const rack = new Pod22Rack8(host, 8, true); return () => rack.render(dataView.flowLevels(id)); } : undefined,
        reftonesStageEl, arpeggioStageEl, (host, n) => webRouter.refToneMeter(host, n)).build();
    };
    for (const el of [generatorsStageEl, reftonesStageEl, arpeggioStageEl]) mountLater(el, buildGenerators);
  }
  // every view below the meters is built the first time it shows, not now (#39, src/app/lazy-mount.ts): the meters,
  // the POD-22, the data tab and the router's state (not its grid) stay built at launch (the others feed from them)
  const timingStageEl = document.getElementById('timingStage');
  mountLater(timingStageEl, (el) => new TimingView(el).build());
  const discoveryStageEl = document.getElementById('discoveryStage');
  mountLater(discoveryStageEl, (el) => new DiscoveryView(el).build());
  // FILTERS and COMPRESSOR: module inserts on the router's inputs; the chain of the input playing runs
  const filtersStageEl = document.getElementById('filtersStage');
  mountLater(filtersStageEl, (el) => new FiltersView(el).build());
  const compressorStageEl = document.getElementById('compressorStage');
  mountLater(compressorStageEl, (el) => new CompressorView(el).build());
  const echoStageEl = document.getElementById('echoStage');
  mountLater(echoStageEl, (el) => new EchoView(el).build());
  const reverbStageEl = document.getElementById('reverbStage');
  mountLater(reverbStageEl, (el) => new ReverbView(el).build());
  const p160StageEl = document.getElementById('p160Stage');
  mountLater(p160StageEl, (el) => new P160View(el).build());
  const premixStageEl = document.getElementById('premixStage');
  mountLater(premixStageEl, (el) => new PreMixView(el).build());
  const stageStageEl = document.getElementById('stageStage');
  mountLater(stageStageEl, (el) => new StageView(el).build());
  for (const [id, View] of [['arenaStage', ArenaView], ['stadiumStage', StadiumView], ['studioStage', StudioView], ['gatheringStage', GatheringView], ['audienceStage', StudioAudienceView], ['concerthallStage', ConcertHallView], ['openfieldStage', OpenFieldView], ['bobsleighStage', BobsleighView], ['tennisStage', TennisView], ['pingpongStage', PingPongView], ['hockeyStage', HockeyView], ['boxingStage', BoxingView], ['swimmingStage', SwimmingView], ['sportsStage', SportsView], ['placesStage', PlacesView]] as const) {
    const el = document.getElementById(id);
    mountLater(el, (e) => new View(e).build());
  }
  const fadersStageEl = document.getElementById('fadersStage');
  mountLater(fadersStageEl, (el) => new FadersView(el).build());
  const fadersRouteStageEl = document.getElementById('fadersRouteStage');
  mountLater(fadersRouteStageEl, (el) => new FadersView(el, true).build());
  const statebaseStageEl = document.getElementById('statebaseStage');
  mountLater(statebaseStageEl, (el) => new StatebaseView(el).build());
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
  mountLater(summingStageEl, (el) => new SummingView(el).build());
  const consoleEqEl = document.getElementById('consoleEqStage');
  mountLater(consoleEqEl, (el) => new ConsoleEqView(el).build());
  const summingFxEl = document.getElementById('summingFxStage');
  mountLater(summingFxEl, (el) => new SummingFxView(el).build());
  const a566StageEl = document.getElementById('a566Stage');
  mountLater(a566StageEl, (el) => new A566View(el).build());
  const schematicStageEl = document.getElementById('schematicStage');
  mountLater(schematicStageEl, (el) => new SchematicView(el, webRouter).build());
  const ltcStageEl = document.getElementById('ltcStage');
  mountLater(ltcStageEl, (el) => new LtcView(el).build());
  const timerStageEl = document.getElementById('timerStage');
  mountLater(timerStageEl, (el) => new TimerView(el).build());
  // the hidden IMS LANTIME M4000 rack (#m4000): from the private IMS-M4000.WBSps.ca clone when this build has it
  const m4000StageEl = document.getElementById('m4000Stage');
  const m4000 = Object.values(import.meta.glob<{ ImsView: new (el: HTMLElement) => { build(): unknown } }>('../IMS-M4000.WBSps.ca/web/index.ts'))[0];
  if (m4000) mountLater(m4000StageEl, (el) => void m4000().then((m) => new m.ImsView(el).build()));
  const cartsStageEl = document.getElementById('cartsStage');
  mountLater(cartsStageEl, (el) => new CartsView(el).build());
  const comsStageEl = document.getElementById('comsStage');
  mountLater(comsStageEl, (el) => new ComsView(el).build());
  const distributionStageEl = document.getElementById('distributionStage');
  mountLater(distributionStageEl, (el) => new DistributionView(el).build());
  const cldStageEl = document.getElementById('cldStage');
  mountLater(cldStageEl, (el) => new CldView(el).build());
  const ancStageEl = document.getElementById('ancStage');
  mountLater(ancStageEl, (el) => new AncView(el).build());
  const ndiStageEl = document.getElementById('ndiStage');
  mountLater(ndiStageEl, (el) => new NdiView(el).build());
  const mxlexplorerStageEl = document.getElementById('mxlexplorerStage');
  mountLater(mxlexplorerStageEl, (el) => new MxlExplorerView(el).build());
  // WEB RTC (MOIP, XTM #91): from the WebRTC.WBSps.ca clone when this build has it (the switcher drops its key if not)
  const webrtc = Object.values(import.meta.glob<{ WebRtcView: new (el: HTMLElement) => { build(): unknown } }>('../WebRTC.WBSps.ca/web/index.ts'))[0];
  if (webrtc) mountLater(document.getElementById('webrtcStage'), (el) => void webrtc().then((m) => new m.WebRtcView(el).build()));
  // BROWSER, first in INPUTS: the shared tab (the router's CH 2 is the same one) and this browser's microphone and headphones
  const browserStageEl = document.getElementById('browserStage');
  mountLater(browserStageEl, (el) => new BrowserView(el, audio).build());
  const streamdeckStageEl = document.getElementById('streamdeckStage');
  mountLater(streamdeckStageEl, (el) => new StreamDeckView(el).build());
  const rpcStageEl = document.getElementById('rpcStage');
  mountLater(rpcStageEl, (el) => new RpcView(el).build());
  const sprocketsStageEl = document.getElementById('sprocketsStage');
  mountLater(sprocketsStageEl, (el) => new SprocketsView(el).build());
  const scanalyzersStageEl = document.getElementById('scanalyzersStage');
  mountLater(scanalyzersStageEl, (el) => new ScanalyzersView(el).build());
  setInterval(() => inserts.setRow(model.power ? routerRowsOfButtons()[model.getSelectedInput() - 1] ?? -1 : -1), 200);
  // the IFBs (headphone interrupts), a rack of their own (user, 2026-12-09: "IFB should be a second rack by itself
  // separate from the Monitors"; were the Monitoring rack's second tab); COMS runs them
  const loudspeakersEl = document.getElementById('loudspeakersStage');
  mountLater(loudspeakersEl, (el) => new LoudspeakersView(el).build());
  const ifbStageEl = document.getElementById('ifbStage');
  mountLater(ifbStageEl, (el) => {
    el.innerHTML = '<div class="wbs-bay coms-ifb-bay"><div class="coms-ifbs" style="display: contents"></div></div>';
    new ComsView(el.querySelector<HTMLElement>('.coms-ifbs')!, { part: 'ifb' }).build();
  });
  const monitorStageEl = document.getElementById('monitorStage');
  mountLater(monitorStageEl, (el) => new MonitorView(el, { links: webRouter?.monitorLinks() }).build());
  bindSoftStart(document.getElementById('chkSoftStart') as HTMLInputElement | null);
  const loggingStageEl = document.getElementById('loggingStage');
  mountLater(loggingStageEl, (el) => new LoggingView(el).build());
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
    mountLater(receiversStageEl, () => webRouter.mountReceivers(receiversStageEl, dataView ? (cv, id) => dataView.drawEyeFor(cv, id) : undefined,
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

  initSettingsDrawer();
  initTestimonials();
  initRosetta(); // the MXL logo turns the language (Rosetta.WBSps.ca/rosetta.json)

  initVfdMetric(ctx);
  initPodExtendedRange(ctx);
  initRelNeedle();
  const recorder = initCsvExport();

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

  bindAudioCallbacks(ctx, refs);
  // The frame loop starts before the device scan: until the scan answers, it draws the needles at rest.
  // Why: the scan can wait ~2 s on a loaded Tap, and still needles look broken (#101). Do not move it after the scan.
  startFrameLoop(ctx, recorder);
  await initDeviceScan(ctx, refs);
  initDeviceSelector(ctx, refs, sync);

  initInputMonitor(ctx, refs);
  initMeterStyle(ctx, refs);
  initLampMemory(ctx, refs);
  initFilterTerm(ctx, refs);
  initPodScaleAndHold(ctx, refs);
  initPpmStandard(ctx, refs);
  initPodDecay(ctx, refs);
  initScopeOptions(ctx);

  initConsentBanner(ctx);
  restoreSavedConfig(ctx); // after every control is bound, as before
  applyModeMeter(ctx);
  initWbsProfileFiles(ctx, sync);
  initAutoSave(ctx, refs);

  initKeyboardShortcuts(ctx, sync);
  initUpdateCheck();
  startTapVersionCheck(); // this XTM against the build the Tap serves: reload a stale copy, or VERSION (Tap#4)
  registerServiceWorker();
  initPwaInstall();
  initTimeModule(ctx);
  initLowerUnitSwitcher();
  initRackRatio();
  initRackPan();
  initIntercomShows(); // the place's intercom show into the MICROCOM when the place changes
  initModulePage(); // hold any module's model number: its back end, repo, series and consoles
  initGestureHints(); // every hidden gesture in its tooltip; Enter on a model number = the hold
  initDotSelects();
  initNoSound(); // NO SOUND: the TAP turned away by the sound server asks for its fix
  initSiteUpdate(); // SITE UPDATE: a Tap with benefits offers a newer XTM; it updates only on the user's OK (Tap#16)
  watchBays(); // every sub tab's bay on the one row pitch (shrunk only where a bay is too short)
  initMetersPreview();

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
