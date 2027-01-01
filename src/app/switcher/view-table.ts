/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: the views: their names, their stages and which of them this build has.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: MXL (Media eXchange Layer), LEITCH (Leitch Technology), XTM (Ward-Beck XTM console), GNSS (Global Navigation Satellite System), NTP (Network Time Protocol), RTC (Real-Time Communication).
 */

import { type ShowView, SHOW_VIEWS } from '../../core/shows';
import { type VideoMode, VIDEO_BUCKETS, videoMode, videoStageId } from '../video-buckets';
import { type BenchMode, BENCH_STAGES } from '../bench-buckets';
import { type PerformerMode, PERFORMER_MODES, performerStageId } from '../performer-buckets';
import { mountNow, warm, isPending } from '../lazy-mount';

export type LowerUnitMode = ShowView | 'transportstream' | 'telephone' | 'assets' | 'carousel' | 'crew' | 'remote' | 'onair' | 'crowd' | 'laff' | 'radiomix' | 'scte' | 'automation' | 'speaker' | 'gangdelay' | 'auxiliarysends' | 'owncontrols' | 'updown' | 'dtmf' | 'loudness' | 'meterpanel' | 'meterbunch' | 'monitoring' | 'ifb' | 'loudspeakers' | 'crossover' | 'cinema' | 'nielsen' | 'presence' | 'tcreaders' | 'analyzer' | 'data' | 'pipeline' | 'filters' | 'compressor' | 'echo' | 'longdelay' | 'trim' | 'shuffler' | 'level' | 'reverb' | 'cld' | 'anc' | 'ndi' | 'mxlexplorer' | 'nmosexplorer' | 'signalmap' | 'webrtc' | 'codec' | 'streamdeck' | 'rpc' | 'obs' | 'sportscontrol' | 'p160' | 'premix' | 'm460' | 'stage' | 'arena' | 'stadium' | 'studio' | 'gathering' | 'audience' | 'concerthall' | 'openfield' | 'bobsleigh' | 'tennis' | 'pingpong' | 'hockey' | 'boxing' | 'swimming' | 'sports' | 'places' | 'paging' | 'faders' | 'fadersroute' | 'summing' | 'consoleeq' | 'summingfx' | 'gca' | 'a566' | 'matrix' | 'changeover' | 'coms' | 'distribution' | 'sprockets' | 'scanalyzers' | 'browser' | 'routing' | 'discovery' | 'receivers' | 'reftones' | 'generators' | 'arpeggio' | 'cbc' | 'carts' | 'clocks' | 'clocks2' | 'timeframe' | 'mxl' | 'timing' | 'logging' | 'ltc' | 'timer' | 'm4000' | 'meinberg2' | 'members' | 'channelpath' | 'snapshots' | 'schematic' | 'reference' | 'statebase' | 'logic' | 'touchpanel' | 'settings' | VideoMode | BenchMode | PerformerMode;

export const STAGES: Record<LowerUnitMode, { ids: string[]; display: string }> = {
  // the MXL VIDEO buckets (video-buckets.ts): one stage each
  ...(Object.fromEntries(VIDEO_BUCKETS.map((bucket) => [videoMode(bucket.id), { ids: [videoStageId(bucket.id)], display: 'block' }])) as Record<VideoMode, { ids: string[]; display: string }>),
  // the LAB TEST BENCH buckets (bench-buckets.ts): one stage each
  ...(Object.fromEntries(BENCH_STAGES.map((place) => [place.mode, { ids: [place.stageId], display: 'block' }])) as Record<BenchMode, { ids: string[]; display: string }>),
  // the PERFORMERS buckets (performer-buckets.ts): one stage each
  ...(Object.fromEntries(PERFORMER_MODES.map((mode) => [mode, { ids: [performerStageId(mode)], display: 'block' }])) as Record<PerformerMode, { ids: string[]; display: string }>),
  loudness: { ids: ['dbfsStage'], display: 'flex' },
  meterpanel: { ids: ['meterPanelStage'], display: 'block' },
  meterbunch: { ids: ['meterBunchStage'], display: 'block' },
  monitoring: { ids: ['monitorStage'], display: 'block' },
  ifb: { ids: ['ifbStage'], display: 'block' },
  loudspeakers: { ids: ['loudspeakersStage'], display: 'block' },
  crossover: { ids: ['crossoverStage'], display: 'block' },
  cinema: { ids: ['cinemaStage'], display: 'block' },
  data: { ids: ['dataStage'], display: 'block' },
  pipeline: { ids: ['pipelineStage'], display: 'block' },
  filters: { ids: ['filtersStage'], display: 'block' },
  compressor: { ids: ['compressorStage'], display: 'block' },
  echo: { ids: ['echoStage'], display: 'block' },
  trim: { ids: ['trimStage'], display: 'block' },
  shuffler: { ids: ['shufflerStage'], display: 'block' },
  level: { ids: ['levelStage'], display: 'block' },
  p160: { ids: ['p160Stage'], display: 'block' },
  premix: { ids: ['premixStage'], display: 'block' },
  m460: { ids: ['m460Stage'], display: 'block' },
  stage: { ids: ['stageStage'], display: 'block' },
  arena: { ids: ['arenaStage'], display: 'block' },
  stadium: { ids: ['stadiumStage'], display: 'block' },
  studio: { ids: ['studioStage'], display: 'block' },
  gathering: { ids: ['gatheringStage'], display: 'block' },
  audience: { ids: ['audienceStage'], display: 'block' },
  concerthall: { ids: ['concerthallStage'], display: 'block' },
  openfield: { ids: ['openfieldStage'], display: 'block' },
  bobsleigh: { ids: ['bobsleighStage'], display: 'block' },
  tennis: { ids: ['tennisStage'], display: 'block' },
  pingpong: { ids: ['pingpongStage'], display: 'block' },
  hockey: { ids: ['hockeyStage'], display: 'block' },
  boxing: { ids: ['boxingStage'], display: 'block' },
  swimming: { ids: ['swimmingStage'], display: 'block' },
  sports: { ids: ['sportsStage'], display: 'block' },
  places: { ids: ['placesStage'], display: 'block' },
  paging: { ids: ['pagingStage'], display: 'block' },
  faders: { ids: ['fadersStage'], display: 'block' },
  fadersroute: { ids: ['fadersRouteStage'], display: 'block' },
  auxiliarysends: { ids: ['auxiliarySendsStage'], display: 'block' },
  summing: { ids: ['summingStage'], display: 'block' },
  consoleeq: { ids: ['consoleEqStage'], display: 'block' },
  summingfx: { ids: ['summingFxStage'], display: 'block' },
  gca: { ids: ['gcaStage'], display: 'block' },
  a566: { ids: ['a566Stage'], display: 'block' },
  matrix: { ids: ['matrixStage'], display: 'block' },
  changeover: { ids: ['changeoverStage'], display: 'block' },
  telephone: { ids: ['telephoneStage'], display: 'block' },
  assets: { ids: ['assetsStage'], display: 'block' },
  transportstream: { ids: ['transportStreamStage'], display: 'block' },
  ltc: { ids: ['ltcStage'], display: 'block' },
  timer: { ids: ['timerStage'], display: 'block' },
  updown: { ids: ['updownStage'], display: 'block' },
  clocks: { ids: ['clocksStage'], display: 'block' },
  // a second LEITCH CLOCKS rack, under the first on the LEITCH landing (user, 2026-12-19: both racks all clocks)
  clocks2: { ids: ['clocks2Stage'], display: 'block' },
  timeframe: { ids: ['timeframeStage'], display: 'block' },
  speaker: { ids: ['speakerStage'], display: 'block' },
  scte: { ids: ['scteStage'], display: 'block' },
  radiomix: { ids: ['radiomixStage'], display: 'block' },
  m4000: { ids: ['m4000Stage'], display: 'block' },
  meinberg2: { ids: ['meinberg2Stage'], display: 'block' },
  // MEMBERS (the cup filled): the named console's modules in a Eurorack builder (src/views/members)
  members: { ids: ['membersStage'], display: 'block' },
  schematic: { ids: ['schematicStage'], display: 'block' },
  reference: { ids: ['referenceStage'], display: 'flex' },
  // `CH PATH`: one channel's signal path (user, 2026-12-20: "clicking a single digit should bring up that channel in a bucket by itself")
  channelpath: { ids: ['channelPathStage'], display: 'block' },
  // SNAPSHOTS: store, recall, recall safes and the cue list (user, 2026-12-20: "there needs to be a snapshot a cue mode"; XTM #253)
  snapshots: { ids: ['snapshotsStage'], display: 'block' },
  owncontrols: { ids: ['ownControlsStage'], display: 'block' },
  reverb: { ids: ['reverbStage'], display: 'block' },
  longdelay: { ids: ['longdelayStage'], display: 'block' },
  gangdelay: { ids: ['gangdelayStage'], display: 'block' },
  dtmf: { ids: ['dtmfStage'], display: 'block' },
  cld: { ids: ['cldStage'], display: 'block' },
  anc: { ids: ['ancStage'], display: 'block' },
  ndi: { ids: ['ndiStage'], display: 'block' },
  mxlexplorer: { ids: ['mxlexplorerStage'], display: 'block' },
  nmosexplorer: { ids: ['nmosexplorerStage'], display: 'block' },
  signalmap: { ids: ['signalmapStage'], display: 'block' },
  webrtc: { ids: ['webrtcStage'], display: 'block' },
  codec: { ids: ['codecStage'], display: 'block' },
  streamdeck: { ids: ['streamdeckStage'], display: 'block' },
  // the SPORTS racks (SUB MODULE - Timer.WBSps.ca/web/sports, docs/SPORTS-PLAN.md): the S750 controller, and the game picked
  sportscontrol: { ids: ['sportsControlStage'], display: 'block' },
  ...(Object.fromEntries(SHOW_VIEWS.map((view, index) => [view, { ids: [`showStage${index + 1}`], display: 'block' }])) as Record<ShowView, { ids: string[]; display: string }>),
  touchpanel: { ids: ['touchpanelStage'], display: 'block' },
  remote: { ids: ['remoteStage'], display: 'block' },
  onair: { ids: ['onairStage'], display: 'block' },
  crew: { ids: ['crewStage'], display: 'block' },
  rpc: { ids: ['rpcStage'], display: 'block' },
  obs: { ids: ['obsStage'], display: 'block' },
  statebase: { ids: ['statebaseStage'], display: 'block' },
  logic: { ids: ['logicStage'], display: 'block' },
  coms: { ids: ['comsStage'], display: 'block' },
  distribution: { ids: ['distributionStage'], display: 'block' },
  sprockets: { ids: ['sprocketsStage'], display: 'block' },
  automation: { ids: ['automationStage'], display: 'block' },
  scanalyzers: { ids: ['scanalyzersStage'], display: 'block' },
  nielsen: { ids: ['nielsenStage'], display: 'block' },
  presence: { ids: ['presenceStage'], display: 'block' },
  tcreaders: { ids: ['tcReadersStage'], display: 'block' },
  carousel: { ids: ['carouselStage'], display: 'block' },
  analyzer: { ids: ['analyzerStage'], display: 'block' },
  browser: { ids: ['browserStage'], display: 'block' },
  routing: { ids: ['routingStage'], display: 'block' },
  discovery: { ids: ['discoveryStage'], display: 'block' },
  receivers: { ids: ['receiversStage'], display: 'block' },
  reftones: { ids: ['reftonesStage'], display: 'block' },
  generators: { ids: ['generatorsStage'], display: 'block' },
  arpeggio: { ids: ['arpeggioStage'], display: 'block' },
  cbc: { ids: ['cbcStage'], display: 'block' },
  carts: { ids: ['cartsStage'], display: 'block' },
  crowd: { ids: ['crowdStage'], display: 'block' },
  laff: { ids: ['laffStage'], display: 'block' },
  mxl: { ids: ['mxlStage'], display: 'block' },
  timing: { ids: ['timingStage'], display: 'block' },
  logging: { ids: ['loggingStage'], display: 'block' },
  // Settings is a page like the others: the drawer is its body, open only while it is the view
  settings: { ids: ['settingsStage'], display: 'block' },
};

/**
 * Builds the stages of a view that src/app.ts kept for their first show (lazy-mount.ts, #39). Does nothing for a built view.
 *
 * Why: a view must exist before it shows and before setMode sends it an event (the SCHEMATIC's 'xtm-schematic-for').
 */
export const mountView = (mode: LowerUnitMode): void => STAGES[mode].ids.forEach((id) => mountNow(document.getElementById(id)));

/**
 * Starts the code load of the views of each view key that the pointer goes over or the keyboard focuses (lazy-mount.ts
 * warm). It builds nothing.
 *
 * Why: #100: a view's code loads with its first show. The pointer is on a key some 100 milliseconds before the click; the code is
 * fetched then, so that the first show waits only for the build. One listener on the document serves every menu
 * (footer drop-ups, APK (APK.audio (the two-rack APK.audio layout and site)) side panels, the rack keys); a key already warmed costs one Set look-up.
 */
export const warmOnIntent = (): void => {
  const done = new Set<string>();
  const onKey = (intentEvent: Event) => {
    const view = (intentEvent.target as Element | null)?.closest?.<HTMLElement>('[data-view]')?.dataset.view;
    if (!view || done.has(view)) return;
    done.add(view);
    STAGES[view as LowerUnitMode]?.ids.forEach((id) => warm(document.getElementById(id)));
  };
  document.addEventListener('pointerover', onKey, { passive: true });
  document.addEventListener('focusin', onKey);
};

/**
 * Puts the class xtm-faders-both on <html> while the faders and their routing both show (APK, quadrants), and takes it
 * off when not. SUB MODULE - Faders.WBSps.ca/web/faders.css hides the ROUTE / FADER page key with it.
 *
 * Why: that rule was html:has(#fadersStage:not([style*=…])):has(#fadersRouteStage…), which made Chrome check the whole
 * document again on each change of a style attribute anywhere (a meter bar, a fader) (#76). The class changes only here.
 */
export function markBothFaders(): void {
  const showing = (id: string) => { const stage = document.getElementById(id); return !!stage && stage.style.display !== 'none' && !stage.classList.contains('xtm-parked'); };
  const both = showing('fadersStage') && showing('fadersRouteStage');
  const documentRoot = document.documentElement;
  if (documentRoot.classList.contains('xtm-faders-both') !== both) documentRoot.classList.toggle('xtm-faders-both', both);
}

/**
 * Shows a stage, or hides it. A stage that is built is parked when it hides (the class xtm-parked,
 * css/components/meter-stack.css: content-visibility: hidden, out of the flow, 0 × 0); a stage not built yet gets
 * display: none (its first show builds it, lazy-mount.ts).
 *
 * Why (#76): display: none throws away the computed style of each element of the stage. The first frame after the
 * stage shows again styles all of them against the whole sheet: in quadrants the router (4,389 elements) took 38 to
 * 90 milliseconds each time it came back as rack B. content-visibility: hidden keeps the style and the layout of the stage, so
 * that frame styles only what changed while it was hidden. The stage's own display stays, so no class or inherited
 * value changes on the way in or out.
 */
export function showStage(stage: HTMLElement, shown: boolean, display: string): void {
  if (shown) {
    if (stage.classList.contains('xtm-parked')) stage.classList.remove('xtm-parked');
    stage.style.display = display;
  } else if (isPending(stage) || stage.style.display === 'none') {
    stage.style.display = 'none'; // never built, or hidden before it was ever shown here: nothing to keep
  } else if (!stage.classList.contains('xtm-parked')) {
    stage.classList.add('xtm-parked');
  }
}

/** Hidden views: no footer key, no FIND entry, never picked to fill a quadrant; only their address opens them.
 *  m4000: the `IMS` `LANTIME` M4000 time code rack (user, 2026-12-12: "a new HIDDEN ... Time code rack"), in a private repository
 *  (IMS-M4000.WBSps.ca, git-ignored here): a build without the clone has no such view and #m4000 opens the default.
 *  meinberg2: the phone's GNSS, its 1PPS and the comparison with NTP (user, 2026-12-16), in the same repository. */
const HIDDEN: readonly LowerUnitMode[] = Object.keys(import.meta.glob('../../../IMS-M4000.WBSps.ca/web/index.ts')).length ? ['m4000', 'meinberg2'] : [];
/** WEB RTC (XTM #91) is in the build only when its module repository is (WebRTC.WBSps.ca); without it, no key and no view. */
const HAS_WEBRTC = Object.keys(import.meta.glob('../../../SUB MODULE - WebRTC.WBSps.ca/web/index.ts')).length > 0;
/** CODEC (M429, XTM #123) is in the build only when its module repository is (Codec-Link.WBSps.ca). */
const HAS_CODEC = Object.keys(import.meta.glob('../../../SUB MODULE - Codec-Link.WBSps.ca/web/index.ts')).length > 0;
/** The views of a member's own build (XTM #184; vite.config.ts defines it from the recipe). Not defined: every view. */
declare const __WBS_VIEWS__: readonly string[] | undefined;
export const MODES = (Object.keys(STAGES) as LowerUnitMode[]).filter((mode) => ((mode !== 'm4000' && mode !== 'meinberg2') || HIDDEN.includes(mode)) && (mode !== 'webrtc' || HAS_WEBRTC) && (mode !== 'codec' || HAS_CODEC) && (typeof __WBS_VIEWS__ === 'undefined' || __WBS_VIEWS__.includes(mode) || (SHOW_VIEWS.includes(mode as ShowView) && __WBS_VIEWS__.includes('sportscontrol'))));
/** the views a quadrant may be filled with (never a hidden one) */
export const FILLABLE = MODES.filter((mode) => !HIDDEN.includes(mode) && !SHOW_VIEWS.includes(mode as ShowView));
/** the skin this site wears of itself (index.html's domain self-awareness), '' where the viewer's own is kept */
export const HOST_SKIN = ((hostName) => /(^|\.)mediaexchangelayer\.com$/i.test(hostName) ? 'mxl'
  : /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(hostName) ? 'leitch'
  : /(^|\.)(ward-beck|wardbeck)\.ca$/i.test(hostName) ? 'wbs-ca'
  : /(^|\.)wbsps\.ca$/i.test(hostName) ? ''
  : /(^|\.)(ward-beck|wardbeck)\.[a-z]+$/i.test(hostName) ? 'wbs-dark'
  : /(^|\.)(mccurdyradio|mccurdy)\.com$/i.test(hostName) ? 'mccurdy-light'
  : /(^|\.)(mccurdyradio|mccurdy)\.ca$/i.test(hostName) ? 'mccurdy-dark' : '')(location.hostname);
