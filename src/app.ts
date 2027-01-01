/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * WBS (Ward-Beck Systems) XTM (Ward-Beck XTM console) Standalone Application Coordinator
 * Coordinates pure borderless XTM-4 and POD-22 visualizers,
 * front-panel MODE & SOURCE audio routing, and 60 FPS (frames per second) animation loop.
 * Each feature lives in src/app/; this file only wires them up in order.
 */

import { xtmModel as model } from './models/xtm-model';
import { startStatebase } from './state/statebase';
import { startShows } from './core/show-sync';
import { mountShowStateMark } from './app/show-state-mark';
import { mountToneOffKey } from './app/tone-off-key';
import { startTwoPresses } from './core/two-presses';
import { installPressAgain } from './views/xtm/lib/press-again-key';
import { audio } from './audio/audio-engine';
import { XtmView } from './views/xtm-view';
import { Pod22View } from '../SUB MODULE - POD22.WBSps.ca/web/pod22-view';
import { Pod22Rack8 } from '../SUB MODULE - POD22.WBSps.ca/web/pod22-micro';
import { DbfsView } from '../SUB MODULE - Loudness.WBSps.ca/web/dbfs-view';
import { DataStreamView } from './views/data-stream-view';
import { WebRouter, type MeterArt } from '../SUB MODULE - WebRouter/src';
import { MC_BEZEL } from './views/xtm/layout/mccurdy-layout';
import { METER_CENTRES_LEFT, METER_CENTRE_TOP, PIVOT_TOP, SCALE_RADIUS } from './views/xtm/layout/wbs-layout';
import { mxlSquareGeometry } from './views/xtm/meter/mxl-square';
import { bindMonitorKnob, HP_KNOB } from './views/xtm/controls/monitor-knob';
import { runDeskClock } from './views/xtm/controls/desk-clock';
import { onShown, shownEvery } from './modules/visible-loop';
import { restAngle, vuAngle, vuFraction } from './views/xtm/lib/scale-math';
import type { AppContext } from './app/app-context';
import { queryDrawerControls } from './app/dom-refs';
import { initialiseSettingsDrawer } from './app/settings-drawer';
import { initialiseTestimonials } from './app/testimonials';
import { initialiseRosetta } from '../SUB MODULE - Rosetta.WBSps.ca/web/rosetta';
import { initialiseLanguageSetting } from './app/language-setting';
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
import { startPageInputReports } from './app/page-input-report';
import { initialiseMeterStyle, applyModeMeter, getMeterForMode } from '../SUB MODULE - VU.WBSps.ca/web/settings/meter-style';
import { initialiseLampMemory } from './app/lamp-memory';
import { applyModeLamp, applyModePpmLamp } from './app/lamp-mode';
import { initialiseNeedleOptions } from './app/needle-options';
import { initialiseFilterTerm } from './app/filter-term';
import { initialisePpmStandard } from '../SUB MODULE - PPM.WBSps.ca/web/settings/ppm-standard';
import { initialiseScopeOptions } from '../SUB MODULE - Loudness.WBSps.ca/web/settings/scope-options';
import { initialiseConsentBanner, onConsent } from './app/consent-banner';
import { restoreSavedConfiguration, initialiseWbsProfileFiles, initialiseAutoSave } from './app/wbs-profile';
import { initialiseKeyboardShortcuts } from './app/keyboard-shortcuts';
import { initialiseUpdateCheck } from './app/update-check';
import { initialiseGoogleLink } from './app/google-link';
import { startTapVersionCheck } from './core/tap-version';
import './core/hand-on-control';
import { registerServiceWorker } from './app/service-worker';
import { initialiseProgressiveWebAppInstall, initialisePopApp } from './app/pwa-install';
import { initialiseTimeModule } from './time';
import { initialiseLowerUnitSwitcher, PANEL } from './app/lower-unit-switcher';
import { SHOW_SLOTS } from './core/shows';
import { initialiseLogoLoop } from './app/logo-loop';
import { initialiseMemberMode } from './app/member-mode';
import { initialiseMemberTouch } from './app/member-touch';
import { initialiseLedRings } from './app/led-ring';
import { initialiseSkinny } from './app/skinny';
import { initialiseRackRatio } from './app/rack-ratio';
import { initialiseRackPan } from './app/rack-pan';
import { initialiseGestureHints } from './app/gesture-hints';
import { initialiseKeysAndGestures } from './app/keys-and-gestures';
import { initialiseNoTapLinks } from './app/no-tap';
import { initialiseTapNeeded } from './app/tap-needed';
import { initialiseBrowserUnzoom } from './app/browser-unzoom';
import { initialiseNewerTapNotices } from './app/newer-tap';
import { initialiseMonitorCheckMark } from './app/monitor-check-mark';
import { initialiseClockLine } from './app/clock-line';
import { initialiseTalkRow } from './app/talk-row';
import { afterPaint } from './app/after-paint';
import { initialiseModulePage } from './modules/module-page';
import { initialiseMeterAsk } from './modules/meter-ask';
import { initialiseModuleHelp } from './modules/module-help';
import { initialiseModulePop } from './app/module-pop';
import { initialiseDotSelects } from './views/xtm/lib/dot-select';
import { initialiseNoSound } from './app/no-sound';
import { initialiseSiteUpdate } from './app/site-update';
import { initialiseReplaceTapPrompt, initialiseRestartPrompt } from './app/version-prompt';
import { initialiseCupHours } from './app/cup-hours';
import { watchBays } from './modules/wbs-module';
import { startRackReport } from '../SUB MODULE - NMOS-BCP-008.WBSps.ca/web/rack-report';
// the HP knob and soft start need the headphones' file only; the MONITOR view loads with its first show (#100)
import { bindSoftStart, hpStatus } from '../SUB MODULE - Monitor.WBSps.ca/web/headphones-module';
import { registerXtmFaceApi } from './app/xtm-face-api';
import { recentChangesConsent, wireRecentChanges } from './app/recent-changes';
import { inserts } from './audio/engine/inserts';
import { initialiseMetersPreview } from './app/meters-preview';
import { startFrameLoop } from './app/frame-loop';
import { initialiseIntercomShows } from './modules/venue/intercom-show';
import { initialiseFlatLook } from './app/flat-look';
import { startXmxlDiscoveryLoop, onXmxlInstancesChanged, watchXmxl } from './audio/engine/sources/xmxl-discovery';
import { initialiseUiScale } from './app/ui-scale';
import { mountLater, mountLazy } from './app/lazy-mount';
import { initialisePinnedDock } from './app/switcher/pinned-dock';
import { markEditableScreens } from './app/editable-screens';
import { onTapLink } from './core/tap-flow';
import { tapBase } from './core/tap-base';
import { installComputerLink } from './views/system-meters';
import { loadPublishedConsole } from './views/members/console-page';

export async function initialiseApplication(): Promise<void> {
  // one copy of the names and picks, in the TAP's statebase (src/state/statebase.ts)
  startStatebase();
  // one on-air state for each show, in the Tap (src/core/show-sync.ts, XTM issue 399)
  startShows();
  mountShowStateMark();
  installPressAgain();
  startTwoPresses();
  startRackReport(); // the rack on screen, told to the TAP for its BCP-008 status (NMOS-BCP-008.WBSps.ca)
  // ?tcr: the M752R reader popped out, a big dot-matrix screen and nothing else; /tcrc: the two receivers compared.
  // Its code loads only at such an address (XTM#292); tcr-page.ts decides which page it is.
  if (/\/tcrc?\/?$/.test(location.pathname) || /[?&]tcrc?(=|&|$)/.test(location.search)) {
    const page = await import('../SUB MODULE - LTC.WBSps.ca/web/tcr-page');
    if (page.TCRC_PAGE) { page.mountTcrcPage(); return; }
    if (page.TCR_PAGE) { page.mountTcrPage(); return; }
  }
  await loadPublishedConsole(); // ward-beck.ca/Pauline: a member's published console, its layout kept before the page routes
  // no page-side tally scan (user, 2026-12-10: "those scan shall be done in the back end … on the rust", "never ever
  // touching the front end until called for", "LAZY FAST LOAD"): the TAP's own tallies only (NMOS-IS-07 rust)
  installComputerLink(); // a push on the CPU (Central Processing Unit) bars opens the CM444 COMPUTER
  initialiseUiScale(); // the chrome in proportion to the window (a huge window, or the browser zoomed out)
  const stageElement = document.getElementById('visualizerStage');
  const podStageElement = document.getElementById('pod22Stage');
  const dbfsStageElement = document.getElementById('dbfsStage');
  const view = new XtmView(stageElement);
  // the look's meter before the first face (XTM#237): else the face is drawn again when initialiseMeterStyle sets it
  model.meterStyle = getMeterForMode();
  view.ppmStandard = audio.ppmBallisticPreset || 'type2';
  applyModeLamp({ model, view });
  applyModePpmLamp({ model, view });
  view.build(model);
  const podView = new Pod22View(podStageElement);
  const dbfsView = dbfsStageElement ? new DbfsView(dbfsStageElement) : null;
  const dataStageElement = document.getElementById('dataStage');
  const dataView = dataStageElement ? new DataStreamView(dataStageElement) : null;
  // the MXL (Media eXchange Layer) face's Audio Flux Capacitor (center-console.ts #xtmMxlEye): the lit input's ring, its Left and Right only (the
  // meters' pair: channel 1 and 2, user 2026-12-10), while it shows
  if (dataView && stageElement) {
    dataView.watchEyes(stageElement);
    shownEvery(stageElement, 50, () => {
      const canvas = document.getElementById('xtmMxlEye') as HTMLCanvasElement | null;
      if (!canvas) return;
      const lit = model.power ? model.getSelectedInput() : 0;
      dataView.drawEyeFor(canvas, lit ? inputFlowId(inputAssignment(lit)) ?? '' : '', 2);
    });
  }
  // the wireframe look's Audio Flux Capacitor, at the left of the POD-22 where the INFINITE SILENCE segments of the
  // extended range stand (user, 2026-12-29: "it should be where the infinate silance vu meter pods meters are")
  const podWrapElement = document.getElementById('pod22Wrap');
  if (dataView && podWrapElement) {
    const eye = document.createElement('canvas');
    eye.className = 'p22-flux';
    eye.width = eye.height = 440;
    eye.setAttribute('role', 'img');
    eye.setAttribute('aria-label', 'Audio Flux Capacitor of the selected input');
    podWrapElement.append(eye);
    dataView.watchEyes(eye);
    shownEvery(podWrapElement, 50, () => {
      // the extended range has its INFINITE SILENCE segments where the eye stands
      eye.hidden = podView.extendedLed22;
      if (eye.hidden) return;
      const lit = model.power ? model.getSelectedInput() : 0;
      dataView.drawEyeFor(eye, lit ? inputFlowId(inputAssignment(lit)) ?? '' : '', 2);
    });
  }
  const nielsenElement = document.getElementById('nielsenStage');
  if (nielsenElement && dataView) dataView.watchEyes(nielsenElement);
  mountLazy(nielsenElement, () => import('./modules/nielsen-rack'), (loaded, element) => new loaded.NielsenRack(element, dataView).build());
  const routerStageElement = document.getElementById('routerStage');
  // The XTM's own VU (Volume Unit) meter (meter 0) in miniature: every router strip and transmitter card shows it
  // The square MXL meter (theme MXL) is read at the time of use: copies made once still follow a theme change
  const isSquare = () => !!document.getElementById('xtm_meter_group_0')?.classList.contains('meter-style-mxl_square');
  const vuLaw = (decibels: number) => (decibels <= -55 || !isFinite(decibels) ? restAngle(false) : vuAngle(vuFraction(decibels), false));
  const meterArt = (): MeterArt | null => (document.getElementById('xtm_meter_group_0') ? {
    href: 'xtm_meter_group_0',
    needle: 'xtm_needle_0',
    get box(): [number, number, number, number] {
      const geometry = mxlSquareGeometry(METER_CENTRES_LEFT[0]!, METER_CENTRE_TOP);
      if (isSquare()) return [geometry.ox, geometry.oy, geometry.side, geometry.side];
      // McCurdy's stepped bezel whole (user, 2026-12-06: "mccurdy mode looses the bottom of the meter")
      // …in both McCurdy themes (user, 2026-12-09: "this big phase meter needs the full bezel as well")
      // …and the British look, whose lower bezel is as deep (user, 2026-12-26: the meter face was cut off)
      if (['theme-mccurdy', 'theme-mccurdy-dark', 'theme-wbs-uk'].some((look) => document.body.classList.contains(look))) {
        const { bx, by } = MC_BEZEL;
        // the whole of it: the bezel and the meter's own housing below the glass (user, 2026-12-09: "full phase meter")
        const bb = (id: string) => { try { const knob = (document.getElementById(id) as unknown as SVGGraphicsElement | null)?.getBBox(); return knob && knob.width ? knob : null; } catch { return null; } };
        const firstMeter = bb('xtm_meter_group_0'), lastMeter = bb('mc_bezel_0');
        if (firstMeter && lastMeter) {
          const leftEdge = Math.min(firstMeter.x, lastMeter.x) - 4, topEdge = Math.min(firstMeter.y, lastMeter.y) - 4;
          return [leftEdge, topEdge, Math.max(firstMeter.x + firstMeter.width, lastMeter.x + lastMeter.width) + 4 - leftEdge, Math.max(firstMeter.y + firstMeter.height, lastMeter.y + lastMeter.height) + 6 - topEdge];
        }
        return [METER_CENTRES_LEFT[0]! - 290 - bx - 4, METER_CENTRE_TOP - 145 - by - 4, 580 + 2 * bx + 8, 290 + 2 * by + 10];
      }
      // the whole meter, to the foot of its lower bezel bar: cropped below the glass, the needle's lower part and the
      // lower face were cut off (user, 2026-12-26, the M438 in the LEITCH (Leitch Technology) look)
      return [METER_CENTRES_LEFT[0]! - 312, 42, 624, 350];
    },
    get pivot(): [number, number] { return isSquare() ? mxlSquareGeometry(METER_CENTRES_LEFT[0]!, METER_CENTRE_TOP).pivot : [METER_CENTRES_LEFT[0]!, PIVOT_TOP]; },
    get length() { return isSquare() ? (SCALE_RADIUS + 8) * mxlSquareGeometry(METER_CENTRES_LEFT[0]!, METER_CENTRE_TOP).k : SCALE_RADIUS + 8; },
    get window(): [number, number, number, number, number] {
      return isSquare() ? mxlSquareGeometry(METER_CENTRES_LEFT[0]!, METER_CENTRE_TOP).face : [METER_CENTRES_LEFT[0]! - 288, 65, 576, 211, 7];
    },
    angle: (decibels: number) => { if (!isSquare()) return vuLaw(decibels); const geometry = mxlSquareGeometry(METER_CENTRES_LEFT[0]!, METER_CENTRE_TOP); return vuLaw(decibels) * geometry.gain + geometry.turn; },
    under: 'mc_bezel_0', // the McCurdy console's black stepped bezel (hidden under other skins)
  } : null);
  if (dataView) dataView.meterArt = meterArt;
  // Meter Input 1-4 crosspoints drive the XTM-4's INPUT buttons (wired once the audio sync exists)
  let onMeterInput: ((meter: number, input: number) => void) | null = null;
  const webRouter = routerStageElement
    ? new WebRouter(routerStageElement, { audio, onFlowHint: (flow) => dataView?.setFlow(flow),
        onMeterInput: (meter, input) => onMeterInput?.(meter, input),
        // the `CH` 8 receiver (an `RX` line): the TAP's receiver flow goes on the meters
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
  if (webRouter) mountLater(routerStageElement?.closest<HTMLElement>('#routingStage') ?? routerStageElement, () => webRouter.mount());
  // The Speakers fader on the router strip is the monitor level (SETTINGS' MON LEVEL is gone, user 2026-12-13).
  if (webRouter) {
    // XTM-4 MONITOR knob: the system volume, as the keyboard's volume keys move it (the TAP
    // reads and sets it: GET / POST /api/system_volume). It follows the keys too.
    if (stageElement) {
      const TAP = `${tapBase()}/api/system_volume`;
      let systemVolume = 0.7, sending = 0, pendingVolume: number | null = null;
      const knobListeners: (() => void)[] = [];
      const send = () => {
        if (sending || pendingVolume === null) return;
        const volume = pendingVolume; pendingVolume = null; sending = 1;
        fetch(TAP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ percent: Math.round(volume * 100) }) })
          .catch(() => {}).finally(() => { sending = 0; send(); });
      };
      let turnedAt = 0;
      // read only while the XTM-4 (its MONITOR and HP knobs) is on screen: lazy flow (user, 2026-12-07: "no headphones
      // on screen why call it?")
      // every 3 s, and only while this window has the focus (the volume keys move it): at once when it comes back
      // (user, 2026-12-09: "why so many calls")
      const readVolume = () => {
        if (!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline || Date.now() - turnedAt < 1500) return;
        fetch(TAP, { cache: 'no-store' }).then((response) => (response.ok ? response.json() : null)).then((reply) => {
          if (typeof reply?.percent === 'number' && Date.now() - turnedAt >= 1500) {
            systemVolume = reply.muted ? 0 : reply.percent / 100;
            knobListeners.forEach((listener) => listener());
          }
        }).catch(() => {});
      };
      shownEvery(stageElement, 3000, () => { if (document.hasFocus()) readVolume(); });
      window.addEventListener('focus', () => readVolume());
      runDeskClock();
      bindMonitorKnob(stageElement, {
        level: () => systemVolume,
        setLevel: (volume) => { systemVolume = volume; turnedAt = Date.now(); pendingVolume = volume; send(); },
        online: () => !!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline,
        defaultLevel: 0.7,
        subscribe: (listener) => { knobListeners.push(listener); webRouter.onChange(listener); },
      });
      // HP knob: the headphones' level on the TAP (it limits, fades in and follows the headphones itself)
      const HP = TAP.replace(/\/api\/[^/]+$/, '/api/headphones');
      let hpLevel = 0.5, hpTurned = 0, hpPending: number | null = null, hpBusy = false;
      const hpSend = () => {
        if (hpBusy || hpPending === null) return;
        const volume = hpPending; hpPending = null; hpBusy = true;
        fetch(HP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ level: volume }) })
          .catch(() => {}).finally(() => { hpBusy = false; hpSend(); });
      };
      const readHp = () => {
        if (!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline) return;
        // One request with the M475As and the bank (hpStatus shares it for 0.8 s)
        hpStatus(tapBase().replace(/\/$/, '')).then((reply) => {
          if (typeof reply?.level === 'number' && Date.now() - hpTurned >= 1500) { hpLevel = reply.level; knobListeners.forEach((listener) => listener()); }
        });
      };
      shownEvery(stageElement, 3000, () => { if (document.hasFocus()) readHp(); });
      window.addEventListener('focus', () => readHp());
      bindMonitorKnob(stageElement, {
        level: () => hpLevel,
        setLevel: (volume) => { hpLevel = volume; hpTurned = Date.now(); hpPending = volume; hpSend(); },
        online: () => !!(webRouter as unknown as { daemonOnline?: boolean }).daemonOnline,
        defaultLevel: 0.5,
        subscribe: (listener) => { knobListeners.push(listener); webRouter.onChange(listener); },
      }, HP_KNOB);
    }
  }
  const generatorsStageElement = document.getElementById('generatorsStage');
  if (generatorsStageElement && webRouter) {
    // The arpeggio (its own tab) and its AMS-8 meters: the micro POD-22 rack, fed by the data tab's rings poll
    const arpeggioStageElement = document.getElementById('arpeggioStage');
    if (dataView && arpeggioStageElement) dataView.watchEyes(arpeggioStageElement);
    if (dataView) dataView.watchEyes(generatorsStageElement); // the spitters' meters
    const reftonesStageElement = document.getElementById('reftonesStage');
    if (dataView && reftonesStageElement) dataView.watchEyes(reftonesStageElement); // the bars of the Shepard diagonals
    // One build fills three tabs (GENERATORS, `REF` TONES, ARPEGGIO): it runs the first time any of them shows (#39)
    // its code is loaded then too (#100): one load, kept, for the three tabs
    let built: Promise<unknown> | null = null;
    const loadGenerators = () => import('../SUB MODULE - Generators.WBSps.ca/web/views/generators-view'); // the view alone (#243)
    const buildGenerators = () => built ??= loadGenerators().then((loaded) => {
      new loaded.GeneratorsView(generatorsStageElement, webRouter, null, // no CBC (Canadian Broadcasting Corporation) test tools (user, 2026-11-30)
        // the M452Ss' meters as the 5.1 strip: pairs, the scale both sides (user, 2026-12-06)
        dataView ? (host: HTMLElement, id: string, bars = false) => { const rack = new Pod22Rack8(host, 8, !bars); return () => rack.render(dataView.flowLevels(id)); } : undefined,
        reftonesStageElement, arpeggioStageElement, (host: HTMLElement, toneNumber: number) => webRouter.referenceToneMeter(host, toneNumber)).build();
    });
    for (const element of [generatorsStageElement, reftonesStageElement, arpeggioStageElement]) mountLater(element, buildGenerators, loadGenerators);
    // CBC: the CBC test set (the Tap page's faces) as a bucket of TONES, built the first time it shows
    const cbcStageElement = document.getElementById('cbcStage');
    const loadCbc = () => import('./tap/cbc-bucket');
    if (cbcStageElement) mountLater(cbcStageElement, () => loadCbc().then((loaded) => loaded.mountCbc(cbcStageElement)), loadCbc);
  }
  // every view below the meters is built the first time it shows, not now (#39, src/app/lazy-mount.ts): the meters,
  // the POD-22, the data tab and the router's state (not its grid) stay built at launch (the others feed from them).
  // Its code is loaded then too, with import() (#100): the launch bundle holds only the code that launch shows.
  // Do not import a view class at the top of this file: that puts its code back into the launch bundle.
  const timingStageElement = document.getElementById('timingStage');
  mountLazy(timingStageElement, () => import('./views/timing-view'), (loaded, element) => new loaded.TimingView(element).build());
  const discoveryStageElement = document.getElementById('discoveryStage');
  mountLazy(discoveryStageElement, () => import('./views/discovery-view'), (loaded, element) => new loaded.DiscoveryView(element).build());
  // FILTERS and COMPRESSOR: module inserts on the router's inputs; the chain of the input playing runs
  const filtersStageElement = document.getElementById('filtersStage');
  mountLazy(filtersStageElement, () => import('./views/filters-view'), (loaded, element) => new loaded.FiltersView(element).build());
  const compressorStageElement = document.getElementById('compressorStage');
  mountLazy(compressorStageElement, () => import('../SUB MODULE - Compressor.WBSps.ca/web'), (loaded, element) => new loaded.CompressorView(element).build());
  const echoStageElement = document.getElementById('echoStage');
  // The ECHO tab: M705E and M705C, then rack 2, the M401F feedback suppressors (their own repository: handed in here, XTM#120).
  mountLazy(echoStageElement, () => Promise.all([import('../SUB MODULE - Echo.WBSps.ca/web'), import('../SUB MODULE - Feedback-Suppressor.WBSps.ca/web/M401F')]), ([loaded, faces], element) => new loaded.EchoView(element, faces.makeFeedbackSuppressorFaces(10)).build());
  const trimStageElement = document.getElementById('trimStage');
  mountLazy(trimStageElement, () => import('../SUB MODULE - Trim.WBSps.ca/web'), (loaded, element) => new loaded.TrimView(element).build());
  const shufflerStageElement = document.getElementById('shufflerStage');
  mountLazy(shufflerStageElement, () => import('../SUB MODULE - Channel-Shuffler.WBSps.ca/web'), (loaded, element) => new loaded.ShufflerView(element).build());
  const levelStageElement = document.getElementById('levelStage');
  mountLazy(levelStageElement, () => import('./views/level-view'), (loaded, element) => new loaded.LevelView(element).build());
  const reverbStageElement = document.getElementById('reverbStage');
  mountLazy(reverbStageElement, () => import('./views/reverb-view'), (loaded, element) => new loaded.ReverbRackView(element).build());
  const longdelayStageElement = document.getElementById('longdelayStage');
  mountLazy(longdelayStageElement, () => import('../SUB MODULE - Long-Delay.WBSps.ca/web'), (loaded, element) => new loaded.LongDelayView(element).build());
  mountLazy(document.getElementById('dtmfStage'), () => import('../SUB MODULE - DTMFtones.WBSps.ca/web/dtmf'), (loaded, element) => new loaded.DtmfView(element).build());
  const gangdelayStageElement = document.getElementById('gangdelayStage');
  mountLazy(gangdelayStageElement, () => import('../SUB MODULE - Long-Delay.WBSps.ca/web/gang-delay'), (loaded, element) => new loaded.GangDelayView(element).build());
  const radioFadersStageElement = document.getElementById('p160Stage');
  mountLazy(radioFadersStageElement, () => import('../SUB MODULE - P160.WBSps.ca/web'), (loaded, element) => new loaded.P160View(element).build());
  mountLazy(document.getElementById('radiomixStage'), () => import('../SUB MODULE - PreMix.WBSps.ca/web/radiomix'), (loaded, element) => new loaded.RadioMixView(element).build());
  const premixStageElement = document.getElementById('premixStage');
  mountLazy(premixStageElement, () => import('../SUB MODULE - PreMix.WBSps.ca/web'), (loaded, element) => new loaded.PremixView(element).build());
  // The routes of the M460 go to the Tap from the first answer of the Tap, also when its bucket is not open (user, 2026-12-31)
  const stopWaiting = onTapLink((online) => {
    if (!online) return;
    stopWaiting();
    void import('../SUB MODULE - M460-Router.WBSps.ca/web/rack-routing').then((routing) => routing.startRackRouting(tapBase()));
  });
  // The M460 rack: its strips, matrix and master as rack modules, with the Tap's audio only (user, 2026-12-20)
  // Its SOLO CLEAR key is a door to the one SOLO CLEAR of the console: the client of the faders gives it (XTM issue 404).
  mountLazy(document.getElementById('m460Stage'), () => Promise.all([import('../SUB MODULE - M460-Router.WBSps.ca/web'), import('../SUB MODULE - Faders.WBSps.ca/web/faders')]), ([router, { faders }], stage) => {
    faders.watch(stage);
    return router.mountM460Router(stage, { rack: { tapBase: tapBase(), listenKeys: { lit: () => faders.listenWords(), clear: () => faders.clearListenKeys(), onChange: (listener) => faders.onChange(listener) } } });
  });
  const stageStageElement = document.getElementById('stageStage');
  mountLazy(stageStageElement, () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STAGE.WBSps.ca/web'), (loaded, element) => new loaded.StageView(element).build());
  // the places (PLACE.<NAME>.WBSps.ca): each view's code with its first show (#100); a literal import() each, so vite
  // makes one chunk per place
  const placeViews: [string, () => Promise<new (element: HTMLElement) => { build(): unknown }>][] = [
    ['arenaStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.ARENA.WBSps.ca/web').then((loaded) => loaded.ArenaView)],
    ['stadiumStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STADIUM.WBSps.ca/web').then((loaded) => loaded.StadiumView)],
    ['studioStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STUDIO.WBSps.ca/web').then((loaded) => loaded.StudioView)],
    ['gatheringStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.GATHERING.WBSps.ca/web').then((loaded) => loaded.GatheringView)],
    ['audienceStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STUDIOAUDIENCE.WBSps.ca/web').then((loaded) => loaded.StudioAudienceView)],
    ['concerthallStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.CONCERTHALL.WBSps.ca/web').then((loaded) => loaded.ConcertHallView)],
    ['openfieldStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.OPENFIELD.WBSps.ca/web').then((loaded) => loaded.OpenFieldView)],
    ['bobsleighStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.BOBSLEIGH.WBSps.ca/web').then((loaded) => loaded.BobsleighView)],
    ['tennisStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.TENNIS.WBSps.ca/web').then((loaded) => loaded.TennisView)],
    ['pingpongStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.PINGPONG.WBSps.ca/web').then((loaded) => loaded.PingPongView)],
    ['hockeyStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.HOCKEY.WBSps.ca/web').then((loaded) => loaded.HockeyView)],
    ['boxingStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.BOXING.WBSps.ca/web').then((loaded) => loaded.BoxingView)],
    ['swimmingStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.SWIMMING.WBSps.ca/web').then((loaded) => loaded.SwimmingView)],
    ['sportsStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.SPORTS.WBSps.ca/web').then((loaded) => loaded.SportsView)],
    ['placesStage', () => import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.PLACES.WBSps.ca/web').then((loaded) => loaded.PlacesView)],
    // the M718P Paging Router (#122)
    ['pagingStage', () => import('../SUB MODULE - Paging-Router.WBSps.ca/web').then((loaded) => loaded.PagingView)],
  ];
  for (const [id, load] of placeViews) mountLazy(document.getElementById(id), load, (ViewClass, element) => new ViewClass(element).build());
  const fadersStageElement = document.getElementById('fadersStage');
  mountLazy(fadersStageElement, () => import('../SUB MODULE - Faders.WBSps.ca/web'), (loaded, element) => new loaded.FadersView(element).build());
  const fadersRouteStageElement = document.getElementById('fadersRouteStage');
  mountLazy(fadersRouteStageElement, () => import('../SUB MODULE - Faders.WBSps.ca/web'), (loaded, element) => new loaded.FadersView(element, true).build());
  // OWN CONTROLS (#442): built when the bucket first shows
  mountLazy(document.getElementById('ownControlsStage'), () => import('./views/own-controls-view'), (loaded, element) => new loaded.OwnControlsView(element).build());
  // the auxiliary sends bucket (#431): the sends of each channel to one picked auxiliary bus, on faders
  mountLazy(document.getElementById('auxiliarySendsStage'), () => import('../SUB MODULE - Faders.WBSps.ca/web/auxiliary-sends'), (loaded, element) => new loaded.AuxiliarySendsView(element).build());
  // PINS (#441): the pinned strips beside the console bucket, built when the first strip is pinned
  initialisePinnedDock((stage) => { void import('../SUB MODULE - Faders.WBSps.ca/web/pinned-strips').then((loaded) => new loaded.PinnedStripsView(stage).build()); });
  const statebaseStageElement = document.getElementById('statebaseStage');
  mountLazy(statebaseStageElement, () => import('../SUB MODULE - Statebase.WBSps.ca/web'), (loaded, element) => new loaded.StatebaseView(element).build());
  // LOGIC (docs/LOGIC.md): Blockly is big, so it is loaded the first time LOGIC shows
  const logicStageElement = document.getElementById('logicStage');
  if (logicStageElement) {
    const off = onShown(logicStageElement, (shown) => {
      if (!shown) return;
      off();
      void import('./modules/logic').then((loaded) => { new loaded.LogicView(logicStageElement).build(); });
    });
  }
  const summingStageElement = document.getElementById('summingStage');
  mountLazy(summingStageElement, () => import('../SUB MODULE - Faders.WBSps.ca/web/summing'), (loaded, element) => new loaded.SummingView(element).build());
  const consoleEqualiserElement = document.getElementById('consoleEqStage');
  mountLazy(consoleEqualiserElement, () => import('../SUB MODULE - Faders.WBSps.ca/web/console-inserts'), (loaded, element) => new loaded.ConsoleEqualiserView(element).build());
  mountLazy(document.getElementById('gcaStage'), () => import('../SUB MODULE - Faders.WBSps.ca/web/gca'), (loaded, element) => new loaded.GcaView(element).build());
  const summingEffectsElement = document.getElementById('summingFxStage');
  mountLazy(summingEffectsElement, () => import('../SUB MODULE - Faders.WBSps.ca/web/console-inserts'), (loaded, element) => new loaded.SummingEffectsView(element).build());
  const a566StageElement = document.getElementById('a566Stage');
  mountLazy(a566StageElement, () => import('../SUB MODULE - A566.WBSps.ca/web'), (loaded, element) => new loaded.A566View(element).build());
  // TELEPHONE (INTERCOM, XTM #266): the M447, four SIP (Session Initiation Protocol) telephone lines
  mountLazy(document.getElementById('telephoneStage'), () => import('../Telephone/web'), (loaded, element) => new loaded.TelephoneView(element).build());
  // TRANSPORT STREAM (MOIP, XTM #268): the M448 transport stream input
  mountLazy(document.getElementById('transportStreamStage'), () => import('../TransportStream/web'), (loaded, element) => new loaded.TransportStreamView(element).build());
  // ASSETS (RECORDING, WBSps.ca-Site-building-tools #136): the face of the production asset management of the Tap
  mountLazy(document.getElementById('assetsStage'), () => import('../Asset-Catalogue/web'), (loaded, element) => new loaded.AssetsView(element).build());
  // CHANGEOVER (FILTERS, XTM #269): the M445 A/V automatic changeover
  mountLazy(document.getElementById('changeoverStage'), () => import('../Changeover/web'), (loaded, element) => new loaded.ChangeoverView(element).build());
  // MATRIX (MIXERS, XTM #131): the M826 Matrix Mixer, 16 flows in × 16 out (Matrix-Mixer.WBSps.ca)
  mountLazy(document.getElementById('matrixStage'), () => import('../SUB MODULE - Matrix-Mixer.WBSps.ca/web'), (loaded, element) => new loaded.MatrixView(element).build());
  const schematicStageElement = document.getElementById('schematicStage');
  mountLazy(schematicStageElement, () => import('./views/schematic-view'), (loaded, element) => new loaded.SchematicView(element, webRouter).build());
  const ltcStageElement = document.getElementById('ltcStage');
  mountLazy(ltcStageElement, () => import('../SUB MODULE - LTC.WBSps.ca/web'), (loaded, element) => new loaded.LtcView(element).build());
  // CAROUSEL: the overnight cart player (Carousel-Player.WBSps.ca)
  mountLazy(document.getElementById('carouselStage'), () => import('../SUB MODULE - Carousel-Player.WBSps.ca/web'), (loaded, element) => new loaded.CarouselView(element).build());
  // TIMECODE READERS (ANALYZERS): the M752R readers (SUB MODULE - LTC.WBSps.ca/web/readers.ts)
  mountLazy(document.getElementById('tcReadersStage'), () => import('../SUB MODULE - LTC.WBSps.ca/web'), (loaded, element) => new loaded.ReadersView(element).build());
  const presenceStageElement = document.getElementById('presenceStage');
  mountLazy(presenceStageElement, () => import('../SUB MODULE - Signal-Presence.WBSps.ca/web'), (loaded, element) => new loaded.PresenceView(element).build());
  // `NORCY`: the M439 audio analyzer (`NORCY`'s 1120 AUDIO ANALYZER), measured in the browser (Norcy-Analyzer)
  mountLazy(document.getElementById('meterPanelStage'), () => import('./views/meter-panel'), (loaded, element) => loaded.installMeterPanel(element));
  mountLazy(document.getElementById('meterBunchStage'), () => import('./views/meter-bunch'), (loaded, element) => loaded.installMeterBunch(element));
  mountLazy(document.getElementById('analyzerStage'), () => import('../Norcy-Analyzer/web'), (analyzerModule, stage) => new analyzerModule.NorcyView(stage).build());
  const timerStageElement = document.getElementById('timerStage');
  mountLazy(timerStageElement, () => import('../SUB MODULE - Timer.WBSps.ca/web'), (loaded, element) => new loaded.TimerView(element).build());
  mountLazy(document.getElementById('updownStage'), () => import('../SUB MODULE - Studio-Clock.WBSps.ca/web'), (loaded, element) => new loaded.ClocksView(element, undefined, true).build());
  mountLazy(document.getElementById('clocksStage'), () => import('../SUB MODULE - Studio-Clock.WBSps.ca/web'), (loaded, element) => new loaded.ClocksView(element).build());
  mountLazy(document.getElementById('clocks2Stage'), () => import('../SUB MODULE - Studio-Clock.WBSps.ca/web'), (loaded, element) => new loaded.ClocksView(element).build());
  mountLazy(document.getElementById('scteStage'), () => import('../SUB MODULE - ANC.WBSps.ca/web/scte'), (loaded, element) => new loaded.ScteView(element).build());
  mountLazy(document.getElementById('speakerStage'), () => import('../SUB MODULE - Timer.WBSps.ca/web/speaker'), (loaded, element) => new loaded.SpeakerView(element).build());
  mountLazy(document.getElementById('timeframeStage'), () => import('../SUB MODULE - Time-Frame.WBSps.ca/web'), (loaded, element) => new loaded.TimeFrameView(element).build());
  // the hidden `IMS` `LANTIME` M4000 rack (#m4000): from the private IMS-M4000.WBSps.ca clone when this build has it
  const lantimeStageElement = document.getElementById('m4000Stage');
  const lantimeModules = Object.values(import.meta.glob<{ 'ImsView': new (element: HTMLElement) => { build(): unknown } }>('../IMS-M4000.WBSps.ca/web/index.ts'))[0];
  if (lantimeModules) mountLazy(lantimeStageElement, lantimeModules, (loaded, element) => new loaded.ImsView(element).build());
  // `MEINBERG` 2 (#meinberg2, hidden too): the phone's GNSS (Global Navigation Satellite System), its 1PPS and the comparison with NTP (Network Time Protocol), in the same clone
  const meinberg2 = Object.values(import.meta.glob<{ Meinberg2View: new (element: HTMLElement) => { build(): unknown } }>('../IMS-M4000.WBSps.ca/web/meinberg2.ts'))[0];
  if (meinberg2) mountLazy(document.getElementById('meinberg2Stage'), meinberg2, (loaded, element) => new loaded.Meinberg2View(element).build());
  // MEMBERS: the named console's Eurorack builder (the coffee cup filled)
  mountLazy(document.getElementById('membersStage'), () => import('./views/members/members-view'), (loaded, element) => new loaded.MembersView(element).build());
  const cartsStageElement = document.getElementById('cartsStage');
  // the players' audio flux capacitors (user, 2026-12-17): the rings are polled while the CARTS show
  if (dataView && cartsStageElement) dataView.watchEyes(cartsStageElement);
  mountLazy(cartsStageElement, () => import('./views/carts-view'), (loaded, element) => new loaded.CartsView(element, dataView ? {
    stereo: (canvas, id) => dataView.drawStereoEyeFor(canvas, id), quad: (canvas, id) => dataView.drawQuadEyeFor(canvas, id),
  } : undefined).build());
  // AUDIENCE: the audience loader, loop players, laughs, hoots and hollers
  const crowdStageElement = document.getElementById('crowdStage');
  if (dataView && crowdStageElement) dataView.watchEyes(crowdStageElement);
  mountLazy(crowdStageElement, () => import('./views/audience-view'), (audienceModule, stage) => new audienceModule.AudienceView(stage, dataView ? {
    stereo: (canvas, flow) => dataView.drawStereoEyeFor(canvas, flow),
  } : undefined).build());
  // `LAFF` BOX: 32 keys, speed and clutch
  const laffStageElement = document.getElementById('laffStage');
  if (dataView && laffStageElement) dataView.watchEyes(laffStageElement);
  mountLazy(laffStageElement, () => import('./views/laff-box-view'), (laffModule, stage) => new laffModule.LaffBoxView(stage, dataView ? {
    stereo: (canvas, flow) => dataView.drawStereoEyeFor(canvas, flow),
  } : undefined).build());
  const comsStageElement = document.getElementById('comsStage');
  mountLazy(comsStageElement, () => import('../SUB MODULE - COMS.WBSps.ca/web'), (loaded, element) => new loaded.ComsView(element).build());
  const distributionStageElement = document.getElementById('distributionStage');
  mountLazy(distributionStageElement, () => import('../SUB MODULE - Distribution.WBSps.ca/web'), (loaded, element) => new loaded.DistributionView(element).build());
  const cldStageElement = document.getElementById('cldStage');
  mountLazy(cldStageElement, () => import('../SUB MODULE - CLD.WBSps.ca/web'), (loaded, element) => new loaded.CldView(element).build());
  const ancStageElement = document.getElementById('ancStage');
  mountLazy(ancStageElement, () => import('../SUB MODULE - ANC.WBSps.ca/web'), (loaded, element) => new loaded.AncView(element).build());
  const ndiStageElement = document.getElementById('ndiStage');
  mountLazy(ndiStageElement, () => import('../SUB MODULE - NDI.WBSps.ca/web'), (loaded, element) => new loaded.NdiView(element).build());
  const mxlexplorerStageElement = document.getElementById('mxlexplorerStage');
  mountLazy(mxlexplorerStageElement, () => import('../SUB MODULE - MXL-Explorer.WBSps.ca/web'), (loaded, element) => new loaded.MxlExplorerView(element).build());
  const nmosexplorerStageElement = document.getElementById('nmosexplorerStage');
  mountLazy(nmosexplorerStageElement, () => import('../SUB MODULE - NMOS-Explorer.WBSps.ca/web'), (loaded, element) => new loaded.NmosExplorerView(element).build());
  // SIGNAL MAP, XTM #107, the MOIP (Media over IP) view, IP (Internet Protocol): the map of /api/graph
  mountLazy(document.getElementById('signalmapStage'), () => import('./views/graph-view'), (loaded, element) => new loaded.GraphView(element).build());
  // `CH PATH` (CONSOLE): one channel's whole signal path from the Tap's session descriptions, opened from the M526 glass
  // SNAPSHOTS: the Tap keeps them; the page adds its own monitor and meter routes (the router's outputs are the Tap's)
  mountLazy(document.getElementById('snapshotsStage'), () => Promise.all([import('./views/snapshots-view'), import('../SUB MODULE - WebRouter/src/kit')]), ([snapshotModule, kit], stage) => new snapshotModule.SnapshotsView(stage, {
    router: () => (window as any).xtmWebRouter, skip: kit.isRouterColumn,
  }).build());
  mountLazy(document.getElementById('channelPathStage'), () => import('./views/channel-path-view'), (pathModule, stage) => new pathModule.ChannelPathView(stage).build());
  // WEB RTC (Real-Time Communication) (MOIP, XTM #91): from the WebRTC.WBSps.ca clone when this build has it (the switcher drops its key if not)
  const webrtc = Object.values(import.meta.glob<{ WebRtcView: new (element: HTMLElement) => { build(): unknown } }>('../SUB MODULE - WebRTC.WBSps.ca/web/index.ts'))[0];
  if (webrtc) mountLazy(document.getElementById('webrtcStage'), webrtc, (loaded, element) => new loaded.WebRtcView(element).build());
  // CODEC (MOIP, XTM #123): ten M429 Codec Link modules, from the Codec-Link.WBSps.ca clone when this build has it
  const codecLink = Object.values(import.meta.glob<{ CodecView: new (element: HTMLElement) => { build(): unknown } }>('../SUB MODULE - Codec-Link.WBSps.ca/web/index.ts'))[0];
  if (codecLink) mountLazy(document.getElementById('codecStage'), codecLink, (loaded, element) => new loaded.CodecView(element).build());
  // a turret page (:789n) or a line page (:788n) sends its microphone as the WebRTC backup leg of its PCM (Pulse-Code Modulation) (XTM #91 step 5)
  const backupLeg = Object.values(import.meta.glob<{ openBackupLeg: (panel: string) => () => void }>('../SUB MODULE - WebRTC.WBSps.ca/web/backup-leg.ts'))[0];
  if (backupLeg && PANEL) void backupLeg().then((loaded) => loaded.openBackupLeg(PANEL));
  // BROWSER, first in INPUTS: the shared tab (the router's `CH` 2 is the same one) and this browser's microphone and headphones
  const browserStageElement = document.getElementById('browserStage');
  mountLazy(browserStageElement, () => import('../SUB MODULE - Browser.WBSps.ca/web'), (loaded, element) => new loaded.BrowserView(element, audio).build());
  const streamdeckStageElement = document.getElementById('streamdeckStage');
  mountLazy(streamdeckStageElement, () => import('../SUB MODULE - Stream-Deck.WBSps.ca/web'), (loaded, element) => new loaded.StreamDeckView(element).build());
  // TOUCH PANEL BUILDER, beside LOGIC: the controls that start its programs
  mountLazy(document.getElementById('remoteStage'), () => import('./views/remote-panel-view'), (loaded, element) => new loaded.RemotePanelView(element).build());
  // ON AIR SCREEN, with the remotes
  mountLazy(document.getElementById('onairStage'), () => import('./views/onair-view'), (loaded, element) => new loaded.OnAirView(element).build());
  mountLazy(document.getElementById('crewStage'), () => import('../SUB MODULE - Timer.WBSps.ca/web/sports/view'), (sports, stage) => new sports.CrewView(stage).build());
  const touchpanelStageElement = document.getElementById('touchpanelStage');
  mountLazy(touchpanelStageElement, () => import('../SUB MODULE - Touch-Panel-Builder.WBSps.ca/web'), (loaded, element) => new loaded.TouchPanelView(element).build());
  const rpcStageElement = document.getElementById('rpcStage');
  mountLazy(rpcStageElement, () => import('../SUB MODULE - RPC.WBSps.ca/web'), (loaded, element) => new loaded.RpcView(element).build());
  // the OBS (Open Broadcaster Software) bucket: the plugin's download and the link (SUB MODULE - Ward-Beck-OBS-Plugin/web)
  // The OBS bucket, and in its first bay the Timer's OBS graphics (M830T, M830K, M830S; user, 2026-12-21):
  // the shell joins the two, because a module repository imports no other (tools/modular-check.mjs).
  mountLazy(document.getElementById('obsStage'), () => Promise.all([import('../SUB MODULE - Ward-Beck-OBS-Plugin/web'), import('../SUB MODULE - Timer.WBSps.ca/web/obs-bridge')]),
    ([obs, bridge], stage) => new bridge.ObsGraphicBridge(new obs.ObsView(stage).build().graphicBay).build());
  // the SPORTS racks (SUB MODULE - Timer.WBSps.ca/web/sports): the S750 SPORTS CONTROLLER and the GAME rack
  mountLazy(document.getElementById('sportsControlStage'), () => import('../SUB MODULE - Timer.WBSps.ca/web/sports/view'), (sports, stage) => new sports.SportsControllerView(stage).build());
  for (let slot = 1; slot <= SHOW_SLOTS; slot++) mountLazy(document.getElementById(`showStage${slot}`), () => import('../SUB MODULE - Timer.WBSps.ca/web/sports/view'), (sports, stage) => new sports.ShowView(stage, slot).build());
  mountLazy(document.getElementById('automationStage'), () => import('../SUB MODULE - AudioAutomation.WBSps.ca/web/bucket'), (loaded, element) => loaded.buildAutomationBucket(element));
  const sprocketsStageElement = document.getElementById('sprocketsStage');
  mountLazy(sprocketsStageElement, () => import('../SUB MODULE - Sprockets.WBSps.ca/web'), (loaded, element) => new loaded.SprocketsView(element).build());
  const scanalyzersStageElement = document.getElementById('scanalyzersStage');
  mountLazy(scanalyzersStageElement, () => import('./views/scanalyzers-view'), (loaded, element) => new loaded.ScanalyzersRackView(element).build());
  setInterval(() => inserts.setRow(model.power ? routerRowsOfButtons()[model.getSelectedInput() - 1] ?? -1 : -1), 200);
  // the IFBs (headphone interrupts), a rack of their own (user, 2026-12-09: "IFB (Interruptible Foldback) should be a second rack by itself
  // separate from the Monitors"; were the Monitoring rack's second tab); COMS runs them
  const loudspeakersElement = document.getElementById('loudspeakersStage');
  // the PA (Public Address) zones, then in the same unit the `GEQ` bucket: the M417 Ambient Compensator (#121: the programme follows the
  // crowd), then three M402G (Graphic-EQ.WBSps.ca, #126), ten modules wide
  mountLazy(loudspeakersElement, () => Promise.all([import('../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STAGE.WBSps.ca/web/loudspeakers'), import('../SUB MODULE - Graphic-EQ.WBSps.ca/web'), import('../SUB MODULE - Ambient-Compensator.WBSps.ca/web/M417')]), ([loaded, graphic, ambient], element) => {
    const [zones, equalizers] = [document.createElement('div'), document.createElement('div')];
    zones.style.display = equalizers.style.display = 'contents';
    element.append(zones, equalizers);
    new loaded.LoudspeakersView(zones).build();
    new graphic.GraphicEqualiserRackView(equalizers, ambient.modelM417Faces(1)).build();
  });
  const crossoverStageElement = document.getElementById('crossoverStage');
  mountLazy(crossoverStageElement, () => import('./views/crossover-view'), (loaded, element) => new loaded.CrossoverView(element).build());
  // CINEMA (MONITORING, XTM #144): the M419 Cinema Processor, `Lt` / `Rt` to 5.1 … 7.2.4, per-output delay and level, pink
  // noise (Cinema-Processor.WBSps.ca), and the M419B B-Chain EQs (B-Chain-EQ.WBSps.ca), put together by the shell
  mountLazy(document.getElementById('cinemaStage'), () => import('./views/cinema-view'), (loaded, element) => loaded.mountCinema(element));
  const ifbStageElement = document.getElementById('ifbStage');
  mountLazy(ifbStageElement, () => import('../SUB MODULE - COMS.WBSps.ca/web'), (loaded, element) => {
    element.innerHTML = '<div class="wbs-bay coms-ifb-bay"><div class="coms-ifbs" style="display: contents"></div></div>';
    new loaded.ComsView(element.querySelector<HTMLElement>('.coms-ifbs')!, { part: 'ifb' }).build();
  });
  const monitorStageElement = document.getElementById('monitorStage');
  mountLazy(monitorStageElement, () => import('../SUB MODULE - Monitor.WBSps.ca/web'), (loaded, element) => new loaded.MonitorView(element, { links: webRouter?.monitorLinks() }).build());
  bindSoftStart(document.getElementById('chkSoftStart') as HTMLInputElement | null);
  const loggingStageElement = document.getElementById('loggingStage');
  mountLazy(loggingStageElement, () => import('./views/logging-view'), (loaded, element) => new loaded.LoggingView(element).build());
  const context: AppContext = { model, audio, view, podView, dbfsView, dataView, webRouter };
  if (dataView) dataView.build(context);
  (window as any).xtmModel = model;
  (window as any).xtmAudio = audio;
  (window as any).xtmView = view;
  (window as any).xtmDataView = dataView;
  const receiversStageElement = document.getElementById('receiversStage');
  if (webRouter && receiversStageElement) {
    if (dataView) dataView.watchEyes(receiversStageElement);
    // built the first time the RECEIVERS show (#39); its page keys come from data-rack-page-names in index.html
    mountLater(receiversStageElement, () => webRouter.mountReceivers(receiversStageElement, dataView ? (canvas, id) => dataView.drawQuadEyeFor(canvas, id) : undefined,
      dataView ? (host, id) => {
        // the receivers' own bars in pairs, the scale both sides (meters-in-pairs); the AMS-81's one a fader
        const pairs = host.classList.contains('wr-rxl-meters');
        const rack = new Pod22Rack8(host, 8, pairs);
        // the bars fill their slots, as the transmitters' do (the POD-22 draws at its own aspect); pairs keep theirs
        if (pairs) return () => rack.render(dataView.flowLevels(id));
        return () => { rack.render(dataView.flowLevels(id)); host.querySelectorAll('svg:not([preserveAspectRatio])').forEach((vector) => vector.setAttribute('preserveAspectRatio', 'none')); };
      } : undefined));
  }
  (window as any).xtmWebRouter = webRouter;
  // The XTM-4's TEST `GEN` is the POD-33 (the output being played): SOURCE = frequency, ▲/▼ = level
  if (webRouter) {
    model.pod33 = {
      read: () => ({ frequency: webRouter.pod33Configuration.freq, levelDecibels: webRouter.pod33Configuration.levelDb }),
      // the router's POD-33 settings keep their saved key names, so the two objects are mapped here
      set: ({ frequency, levelDecibels }) => webRouter.setPod33Output(webRouter.pod33Out, {
        ...(frequency !== undefined ? { freq: frequency, freqR: null } : {}), ...(levelDecibels !== undefined ? { levelDb: levelDecibels } : {}),
      }),
    };
  }
  registerXtmFaceApi(model);
  wireRecentChanges();
  // TONE OFF under CHANGES (issue 403): the key is made when the Tap first answers, not at launch
  mountToneOffKey(document.querySelector<HTMLElement>('.footer-changes-column'));
  onConsent(recentChangesConsent);
  (window as any).xtmCtx = context;

  initialiseSettingsDrawer();
  initialiseNoTapLinks(); // each NO TAP screen opens SETTINGS at DOWNLOADS (#151)
  initialiseBrowserUnzoom(); // browser zoom does not grow the footer or the menus
  initialiseTestimonials();
  initialiseRosetta(); // the MXL theme shows the language chosen in Settings (SUB MODULE - Rosetta.WBSps.ca/rosetta.json)
  initialiseLanguageSetting();

  initialiseVfdMetric(context);
  initialiseLikeDials();
  initialisePodExtendedRange(context);
  initialiseRelativeNeedle();
  const recorder = initialiseCsvExport();

  const references = queryDrawerControls();
  applyInitialAudioState(context);

  const sync = createAudioSync(context, references);
  onMeterInput = (meter, input) => routerMeterInput(context, sync, meter, input);
  bindRouterMeterInputs(context);
  huntInput(context, sync); // the lit input's source, hunted for while the tab is online (the Tap, or a tab share)
  bindModelChange(context, references, sync);
  bindFrontPanel(context, sync);
  bindAudioUnlock(context, sync);
  // Before any capture, the audio notice says why the page asks for sound (user, 2026-12-18). CONNECT AUDIO starts the
  // audio in that press, as the first click did before.
  initialiseAudioNotice(() => {
    window.audioReady = true;
    if (window.audioContext?.state === 'suspended') void window.audioContext.resume().catch(() => {});
    void sync.syncAudioWithHardwareMode(model);
  }, isPopOut() || document.documentElement.classList.contains('xtm-popout'));

  bindAudioCallbacks(context, references, sync);
  // The frame loop starts before the device scan: until the scan answers, it draws the needles at rest.
  // Why: the scan can wait ~2 s on a loaded Tap, and still needles look broken (#101). Do not move it after the scan.
  startFrameLoop(context, recorder);
  startPageInputReports(context);
  await initialiseDeviceScan(context, references);
  initialiseDeviceSelector(context, references, sync);

  initialiseInputMonitor(context, references);
  initialiseMeterStyle(context, references);
  initialiseLampMemory(context, references);
  initialiseNeedleOptions(context);
  initialiseFilterTerm(context, references);
  initialisePodScaleAndHold(context, references);
  initialisePpmStandard(context, references);
  initialisePodDecay(context, references);
  initialisePodColors();
  initialiseScopeOptions(context);

  initialiseConsentBanner(context);
  restoreSavedConfiguration(context); // after every control is bound, as before
  applyModeMeter(context);
  initialiseWbsProfileFiles(context, sync);
  initialiseAutoSave(context, references);

  initialiseKeyboardShortcuts(context, sync);
  initialiseUpdateCheck();
  initialiseGoogleLink(); // the gear: grey = the Google Drive folder is attached, red = not
  startTapVersionCheck(); // this XTM against the build the Tap serves: reload a stale copy, or VERSION (Tap#4)
  registerServiceWorker();
  initialiseProgressiveWebAppInstall();
  initialisePopApp();
  initialiseTimeModule(context);
  initialiseLogoLoop();
  initialiseMemberMode();
  initialiseMemberTouch();
  initialiseLedRings();
  initialiseLowerUnitSwitcher();
  void initialiseTalkRow(); // TALK: four talk groups in the footer, loaded after the first paint (XTM issue 435)
  initialiseMonitorCheckMark(); // CHECK: CUT L in the footer while a listening check of the monitor is on (XTM issue 436)
  initialiseClockLine(); // the clock that the computer follows, in the footer (XTM issue 447)
  // DARK: the key beside CHANGES, the shortcut B and the channel of "all", made after the first paint (XTM issue 448)
  afterPaint(() => void import('./app/dark-key').then(({ wireDarkKey }) => wireDarkKey()));
  initialiseNewerTapNotices(); // a view whose endpoint this Tap lacks says so (XTM issue 263); after the switcher, which makes the video buckets' stages
  initialiseTapNeeded(); // the keys of the groups that need a Tap are dim until one answers (#311)
  initialiseSkinny(); // the three rows of a tall, narrow window
  initialiseRackRatio();
  initialiseRackPan();
  initialiseIntercomShows(); // the place's intercom show into the MICROCOM when the place changes
  initialiseFlatLook(); // GENERIC BLAND: one colour for each gradient, no canvas glow
  initialiseModulePop(); // hold any module's maker name: the coffee cup, and the module or its rack in a window of its own
  initialiseModulePage(); // hold any module's model number: its back end, repository, series and consoles
  // a click on a meter of a module: its flow on the XTM meters, with no INPUT key lit (else the hunt brings that input back)
  initialiseMeterAsk((flowId) => {
    model.clearInput();
    window.dispatchEvent(new CustomEvent('xtm:meter-flow', { detail: { port: 8467, flowId } }));
  });
  initialiseModuleHelp(); // ? on a module: its manual, the same words as the README of its repository
  initialiseGestureHints(); // every hidden gesture in its tooltip; Enter on a model number = the hold
  initialiseKeysAndGestures(); // FIND 'keys': every key and hidden gesture on one page (#333)
  initialiseDotSelects();
  initialiseNoSound(); // NO SOUND: the TAP turned away by the sound server asks for its fix
  initialiseCupHours(); // THE COFFEE CUP COUNTER: a cup for every hour here (cup-hours.ts)
  initialiseReplaceTapPrompt(); // a Tap too old for this page: REPLACE THE TAP (version-prompt.ts)
  void initialiseRestartPrompt(); // after a REFRESH to a new version: RESTART THE TAP (version-prompt.ts)
  initialiseSiteUpdate(); // SITE UPDATE: a Tap with benefits offers a newer XTM; it updates only on the user's OK (Tap#16)
  markEditableScreens(); // an editable or selectable screen draws its bits inverted (editable-screens.ts)
  watchBays(); // every sub tab's bay on the one row pitch (shrunk only where a bay is too short)
  initialiseMetersPreview();

  // Auto-detect local XMXL (cross-machine Media eXchange Layer; EBU (European Broadcasting Union) DMF (Dynamic Media Facility (EBU)) shared-memory) instances across loopback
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
