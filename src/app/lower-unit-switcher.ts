/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay views, picked from the Settings cog's drop-up menu:
 * loudness · data · routing · generators · transmitters · timing (then Settings).
 * - loudness:   dBFS / BS.1770 LUFS scope (always the view on load)
 * - monitoring: the M475As (Cue/HP, one per hardware output) and the Bluetooth modules (Monitor.WBSps.ca)
 * - ifb:        the eight IFBs (COMS), a rack of their own
 * - loudspeakers: LOUDSPEAKERS, the place's PA zones, an M495 each (PLACE.STAGE.WBSps.ca web/loudspeakers.ts);
 *               then the M417 Ambient Compensator and three M402G Graphic Equalizers
 * - cinema:     CINEMA: the M419 Cinema Processor, matrixed stereo to 5.1, B-chain, pink noise (Cinema-Processor.WBSps.ca, #144)
 * - crossover:  CROSSOVER: three M418 Crossovers, each way its own flow (Crossover.WBSps.ca)
 * - data:       Audio Flux Capacitor
 * - pipeline:   DMF (MOIP), the signal-flow graph: ALSA → PipeWire → MXL shared memory → network AoIP (tab name DMF)
 * - filters:    the FILTERS rack: two racks of four pairs, M464 + M462 and M404 + M462A, on any router input (Filters.WBSps.ca)
 * - compressor: the COMPRESSOR rack: M466, M467 on any router input (Compressor.WBSps.ca)
 * - trim:       the TRIM rack: ten M425 Trim Modules, gain / MUTE / polarity per channel (Trim.WBSps.ca)
 * - shuffler:   the SHUFFLER rack: five M468S Channel Shufflers, a crosspoint matrix per flow (Channel-Shuffler.WBSps.ca)
 * - level:      the LEVEL rack: ten M466L Limiters in TRUE PEAK, look-ahead on the true peak (Compressor.WBSps.ca), ten M406L Levelers,
 *               slow AGC to a loudness target (Leveler.WBSps.ca), five M467E Expanders + five M466R RMS Limiters; src/views/level-view.ts
 * - echo:       the ECHO rack: M705E echo cancellers (KEY = the far end), M705C crosstalk cancellers (Echo.WBSps.ca)
 * - longdelay:  the LONG DELAY rack: ten M423 Long Delays, four fractional taps up to 60 s, DUMP (Long-Delay.WBSps.ca)
 * - p160:       the P160 rack: POD16 stereo audio faders, each with its fader (P160.WBSps.ca)
 * - premix:     the PRE-MIX rack: two M457 4×2 pre-mixers and the M457A master (PreMix.WBSps.ca)
 * - stage:      the STAGE: a 3D set of positions, where each stands its pan, how tall its level (PLACE.STAGE.WBSps.ca)
 * - arena, stadium, studio, gathering, audience, concerthall, openfield: the same idea in other places
 *   (PLACE.ARENA / STADIUM / STUDIO / GATHERING / STUDIOAUDIENCE / CONCERTHALL / OPENFIELD.WBSps.ca, src/modules/venue)
 * - bobsleigh, tennis, pingpong, hockey, boxing, swimming: the SPORTS, places too (PLACE.<NAME>.WBSps.ca,
 *   src/modules/venue/sport.ts)
 * - sports, places: the picked places, one rack each, the field picked from the drop-up's columns (PLACE.SPORTS /
 *   PLACE.PLACES.WBSps.ca data, src/modules/venue/pick.ts)
 * - paging:     PAGING, the M718P Paging Router: eight page stations to the PA zones (Paging-Router.WBSps.ca, #122)
 * - faders:     the FADERS rack: ten M470F faders, FADER and ROUTE pages (Faders.WBSps.ca)
 * - summing:    the SUMMING rack: eight M473 sub-groups, any width in, onto the masters and auxes (Faders.WBSps.ca)
 * - consoleeq:  the channels' EQ racks, M462B / M462A / M462 by bank of eight (Faders.WBSps.ca console-inserts.ts)
 * - gca:        GCA 1-8, the M470G GCA masters over the strips' faders (Faders.WBSps.ca gca.ts)
 * - summingfx:  the sub-groups' M462B EQ and M466 compressor + M466M meter (Faders.WBSps.ca console-inserts.ts)
 * - a566:       the A566 rack: the automatic microphone mixer, HOST · SIDEKICK · GUEST 1-4 · REMOTE 1-2 (A566.WBSps.ca)
 * - matrix:     the MATRIX rack: the M826 Matrix Mixer, 16 flows in × 16 out, mix-minus (Matrix-Mixer.WBSps.ca, #131)
 * - ltc:        the LTC rack: TC24 … TC100 timecode generators, UTC / COMPUTER / OFFSET (LTC.WBSps.ca)
 * - presence:   the PRESENCE rack: eight M458S Signal Presence Indicators, dead air → lamp, yellow alarm, IS-07 tally (Signal-Presence.WBSps.ca)
 * - timer:      the TIMER rack: the UP/DOWN TIMER, two keypad timers A and B, each sent as LTC (Timer.WBSps.ca)
 * - clocks:     the LEITCH CLOCKS rack: M752R | M752C-L LED clock | M752C-D desk clock | M752C-A analog clock | M752R
 *               (Studio-Clock.WBSps.ca); the first view on leitchclocks.com
 * - timeframe:  the TIME FRAME racks: M752F TIME CODE FRAME (PTP-RX 1-4, NTP 1/2, CHANGEOVER, WATCH, TCG 1-8) and M752N
 *               GNSS / NTP COMPARE (Time-Frame.WBSps.ca); the brand of each theme
 * - coms:       the COMS rack: M451 talkback, eight coms lines, talk crosspoints (COMS.WBSps.ca)
 * - distribution: DISTRIBUTION, ten DAs: one stream in, eight outputs announced under new SDPs (Distribution.WBSps.ca)
 * - sprockets:  SPROCKETS, the mag-film recorder and player: M411 amps, heads, timecoded WAV, 10-minute files (Sprockets.WBSps.ca)
 * - scanalyzers: SCANALYZERS, the Scanalyzer's data tools live: CHORDS, NOTES, RHYTHM, GUITAR (Song Glide), then SPECTRUM, WATERFALL, ASSAY (Scanalyzers.WBSps.ca); rack 3 two CM-14 Real-time Analysers (RTA.WBSps.ca) and a CM-15 Transfer Function Analyser (Transfer-Function.WBSps.ca), src/views/scanalyzers-view.ts
 * - browser:    BROWSER, first in INPUTS: M490W, the WEB BROWSER RECEIVER (a shared tab into the TAP), and M470W, the WEB
 *               BROWSER MICROPHONE + HEADPHONE MONITOR (this browser's mic in, any flow out to its headphones) (Browser.WBSps.ca)
 * - routing:    Web Router (inputs × outputs grid)
 * - discovery:  every flow heard (SAP, RAVENNA, NMOS, Dante), the TAP's own, and the ones it wraps
 * - receivers:  RECEIVERS, sixteen S482 audio monitors (RX 1 … RX 16: four presets A-D) each with its AMS-81 (2-mix), tabs by range (RECEIVERS 1-2 …); CH 8 key: router CH 8
 * - (hardware: now the HW OUT module at the end of routing; #hardware opens routing)
 * - reftones:   Ref Tones, the POD-33's four reference tones (align to loudness standards) and the phase meter
 * - generators: Spitters: M452S Bit Spitter and its set (mode name kept for links)
 * - arpeggio:   the M452M arpeggio (an 8-channel song, its own flow and transmitter)
 * - anc:        the ANC rack: M5040G ST 2110-40 ancillary data generator, M5040R receiver (ANC.WBSps.ca)
 * - touchpanel: the TOUCH PANEL BUILDER: pages of controls that the user draws; each is a block of LOGIC
 *               (Touch-Panel-Builder.WBSps.ca)
 * - streamdeck: the STREAM DECK rack: pages of keys and knobs bound to any control, on screen and pushed to an Elgato
 *               Stream Deck + XL (Stream-Deck.WBSps.ca)
 * - obs:        the OBS bucket: M830 OBS PLUGIN (the download that ties the console into OBS) and M830L OBS LINK
 *               (Ward-Beck-OBS-Plugin/web)
 * - rpc:        the RPC rack: XML-RPC / JSON-RPC gets and sets of every IS-12 parameter on :9016 (RPC.WBSps.ca)
 * - ndi:        the NDI rack: four NDI audio transmitters (MXL flow out) and four receivers (into the MXL pool) (NDI.WBSps.ca)
 * - mxlexplorer: MXL DOMAIN EXPLORER: each MXL domain on the Tap's machine, its flows, their state and loudness
 *               (MXL-Explorer.WBSps.ca)
 * - nmosexplorer: NMOS EXPLORER: each NMOS node, its resources and the picked one (NMOS-Explorer.WBSps.ca)
 * - signalmap:  SIGNAL MAP: every flow of the Tap and what feeds it, origins left, outputs right, a root fault as a
 *               dot alarm (src/views/graph-view.ts, GET /api/graph, XTM #107)
 * - webrtc:     the WEB RTC rack: one module for each WebRTC session (WHIP peers into wbs-webrtc-<peer>, WHEP players),
 *               the COMS backup leg (WebRTC.WBSps.ca, XTM #91); only in a build that has the clone
 * - codec:      the CODEC rack: ten M429 Codec Link modules, MP3 / AAC / Opus to and from one far address over RTP
 *               or HTTP into wbs-codec-rx-<n> (Codec-Link.WBSps.ca, XTM #123); only in a build that has the clone
 * - cld:        the CLD rack: the Crazy Long Delay, outputs 15, 30, 60, 120 minutes late (CLD.WBSps.ca)
 * - carts:      the CARTS rack: the cart LIBRARY, four PL400 cart players (Cart-Library.WBSps.ca, PL400.WBSps.ca) and PL800 loop players 1-2 (Loop-Player.WBSps.ca); rack 2 PL800 3-5
 * - mxl:        one EBU DMF / MXL ring buffer per transmitter
 * - timing:     PTP grandmasters and clocks
 * - schematic:  the signal flow as a hand-drawn Ward-Beck schematic (devices, IPs, selectors, levels, VU meters)
 * - logging:    telemetry export and the TAP's live log
 */

import { domainSvg } from '../core/domains';
import { lookOf } from '../core/looks';
import { placementPicked, onPlaceNeeded } from '../modules/venue/current';
import { onState } from '../state/statebase';
import { showRackPage, REF_W, REF_H, PER_RACK, ONLY } from './rack-ratio';
import { isPending, mountNow, warm } from './lazy-mount';
// the light list of the fields, not the placement files (#100: they load with the SPORTS or PLACES rack)
import { pickList, listing } from '../modules/venue/pick-list';
import { clockAt, clockListing } from '../../Studio-Clock.WBSps.ca/web/clock-list';
import { monitorSeam, watchMonitorSeam, monitorStarts } from './monitor-seam';
import { BANK, BANKS, bankLabel, bankKeyLabel, bankTo } from '../../Channels.WBSps.ca/web/channels';
import { openDotMenu } from '../views/xtm/lib/dot-select';
import { measure, mutate } from './frame-batch';
import { afterPaint } from './after-paint';
import IS04_CARD from '../../NMOS-IS-04.WBSps.ca/module.json';
import IS05_CARD from '../../NMOS-IS-05.WBSps.ca/module.json';
import IS07_CARD from '../../NMOS-IS-07.WBSps.ca/module.json';
import IS12_CARD from '../../NMOS-IS-12.WBSps.ca/module.json';
import BCP008_CARD from '../../NMOS-BCP-008.WBSps.ca/module.json';
import EMBER_CARD from '../../Ember-Plus.WBSps.ca/module.json';
import SNMP_CARD from '../../SNMP.WBSps.ca/module.json';
import ST2138_CARD from '../../SMPTE-ST2138.WBSps.ca/module.json';
import MIDI_CARD from '../../MIDI.WBSps.ca/module.json';
import OSC_CARD from '../../OSC.WBSps.ca/module.json';
import { VIDEO_BUCKETS, videoMode, videoStageId, initVideoBuckets, type VideoMode } from './video-buckets';

/** A popped-out window (?popout): only its rack, no meter bridge, bars or footer (css/components/popout.css) */
/**
 * One module alone at its own address, the module id (user, 2026-12-06: "each intercom needs a POP OUT", "for each user
 * to have their own URL for their panel", "it should be the module id"): ward-beck.ca/M494.3 (or ?panel=M494.3) is the
 * rack pop-out of that module's view with only that module in it, as big as the window allows (rack-ratio.ts).
 */
// every intercom panel is also a socket of its own on the Tap (host/src/http.rs serve_panels, user 2026-12-06: "a local
// port per panel", "each is served as a URL with a socket"): :788n = the M7880 (coms line n), :789n = M7886 announcer n
const PORT_PANEL = ((p) => (p > 7880 && p < 7889 ? `M494.${p - 7880}` : p > 7890 && p < 7899 ? `M7886.${p - 7890}` : ''))(+location.port);
export const PANEL = (PORT_PANEL || (/\/(M494\.[1-8]|M7880\.[1-8]|M7886\.[1-8])\/?$/i.exec(location.pathname)?.[1] ?? new URLSearchParams(location.search).get('panel') ?? '').toUpperCase())
  .replace(/^M7880\./, 'M494.');  // the M7880 is the line panel alone (M494.<n>)
/** the view each lone panel lives in */
const PANEL_VIEW: Record<string, string> = { M494: 'coms', M7880: 'coms', M7886: 'coms' };
/** One clock alone at its own address (user, 2026-12-17: "each of these clocks needs a URL"): leitchclocks.com/DTD-5200,
 *  /M752C-V, ?clock=… (Studio-Clock.WBSps.ca/web/clock-list.ts); the clocks view draws only it (ClocksView). */
export const CLOCK_SOLO = PANEL ? undefined : clockAt(location.pathname, location.search);
export const POPOUT = new URLSearchParams(location.search).has('popout') || !!PANEL || !!CLOCK_SOLO;
if (CLOCK_SOLO) {
  document.documentElement.classList.add('xtm-clock-solo');
  const skin = location.hash.slice(1).split('/')[1] ?? '';
  if (location.hash.slice(1).split('/')[0] !== 'clocks') history.replaceState(null, '', `${location.pathname}${location.search}#clocks${skin ? `/${skin}` : ''}`);
  const leitch = /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname) || skin === 'leitch';
  // the look names the clock; the domain names the site (user, 2026-12-19: "the title is not reflecting the domain it's on")
  document.title = `${leitch ? CLOCK_SOLO.homage : CLOCK_SOLO.model} · ${CLOCK_SOLO.name} · ${(window as { xtmSiteTitle?: () => string }).xtmSiteTitle?.().split(' - ')[0] ?? 'XTM'}`;
}
if (POPOUT) document.documentElement.classList.add('xtm-popout');
// only one module or one rack in the window (rack-ratio.ts ONLY)
if (ONLY) document.documentElement.classList.add('xtm-only', `xtm-only-${ONLY.stage}`);
if (PANEL) {
  document.documentElement.classList.add('xtm-panel');
  document.documentElement.dataset.panel = PANEL;
  const view = PANEL_VIEW[PANEL.split('.')[0]!] ?? 'coms';
  const skin = location.hash.slice(1).split('/')[1] ?? '';
  if (location.hash.slice(1).split('/')[0] !== view) history.replaceState(null, '', `${location.pathname}${location.search}#${view}${skin ? `/${skin}` : ''}`);
  // a line alone is the M7880, the M494's big station panel (user, 2026-12-06: "this module that is popped out should be called the M7880")
  document.title = PANEL.startsWith('M494.') ? `M7880 · LINE ${PANEL.slice(5)} · XTM` : PANEL.startsWith('M7886.') ? `M7886 · ANNOUNCER ${PANEL.slice(6)} · XTM` : `${PANEL} · XTM`;
  // every theme's logo down the right (user, 2026-12-06: "on the right there should be links for the logos … all logos
  // on the right and this changes the intercom panel"): the footer's own logo keys, moved, so each does what it does there
  const logos = () => {
    const keys = [...document.querySelectorAll<HTMLElement>('.footer-style-btn')];
    if (!keys.length) return;
    const nav = document.createElement('nav');
    nav.className = 'xtm-panel-logos';
    nav.setAttribute('aria-label', 'Themes');
    nav.append(...keys);
    document.body.append(nav);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', logos, { once: true }); else logos();
}
/** a module's own address (ward-beck.ca/M494.4) */
/** A panel's own Tap socket (host/src/http.rs serve_panels): M494.<n> (the M7880) on :788n, M7886.<n> on :789n. */
export const panelPort = (id: string): number => {
  const m = /^(M494|M7880|M7886)\.([1-8])$/i.exec(id);
  return m ? (m[1]!.toUpperCase() === 'M7886' ? 7890 : 7880) + +m[2]! : 0;
};
/** where a panel lives: its own socket on the Tap when one is running (tap), else its address on this site */
export const panelUrl = (id: string, tap = false) => (tap && panelPort(id)
  ? `http://127.0.0.1:${panelPort(id)}/`
  : `${location.origin}${location.pathname.replace(/[^/]*$/, '')}${id}`);
/** Open a module alone in its own window, at its own address (again: the same window brought forward). */
export function popOutPanel(id: string, tap = false): void {
  const url = `${panelUrl(id, tap)}${location.hash.split('/')[1] ? `#x/${location.hash.split('/')[1]}` : ''}`;
  const w = window.open(url, `xtm-${id}`, `popup,width=${Math.min(screen.availWidth, 1400)},height=${Math.min(screen.availHeight, 940)}`);
  w?.focus();
}

/**
 * Which modules are out in their own windows (user, 2026-12-06: "when it is popped out there should be a link and there
 * should be something indicating they moved it"): each lone panel says so on a BroadcastChannel every 2 s and when it
 * closes; the console covers that module with MOVED and its link while it hears it.
 */
const panelsOut = new Map<string, number>();
const panelWatchers = new Set<() => void>();
export const panelOut = (id: string) => panelsOut.has(id.toUpperCase());
export const onPanels = (fn: () => void) => { panelWatchers.add(fn); };
const panelBus = typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm-panels') : null;
const panelsChanged = () => panelWatchers.forEach((f) => f());
if (panelBus && PANEL) {
  const say = (out: boolean) => panelBus.postMessage({ id: PANEL, out });
  say(true);
  setInterval(() => say(true), 2000);
  panelBus.onmessage = (e) => { if (e.data?.ask) say(true); };
  addEventListener('pagehide', () => say(false));
} else if (panelBus) {
  panelBus.onmessage = (e) => {
    const { id, out } = e.data ?? {};
    if (typeof id !== 'string') return;
    const had = panelsOut.has(id);
    if (out) panelsOut.set(id, Date.now()); else panelsOut.delete(id);
    if (had !== !!out) panelsChanged();
  };
  panelBus.postMessage({ ask: true });
  setInterval(() => { // a window that died without a word
    let gone = false;
    for (const [id, t] of panelsOut) if (Date.now() - t > 6000) { panelsOut.delete(id); gone = true; }
    if (gone) panelsChanged();
  }, 2000);
}

/** Open a view in its own window: the same console at that view and skin, as a pop-out */
function popOut(mode: LowerUnitMode, page: number, name: string): void {
  const skin = location.hash.slice(1).split('/')[1] || (() => { try { return localStorage.getItem('xtm.mode') || ''; } catch { return ''; } })();
  const url = `${location.pathname}?popout#${mode}${page ? `-${page + 1}` : ''}${skin ? `/${skin}` : ''}`;
  const w = window.open(url, `xtm-${mode}-${page}`, `popup,width=${Math.min(screen.availWidth, 1800)},height=${Math.min(screen.availHeight, 760)}`);
  w?.focus();
  if (w) w.addEventListener('load', () => { w.document.title = `${name || mode} · XTM`; });
}

/**
 * Opens only the pieces `only` (first place, last place, module in it or -1) of the rack `stage` in a window of its own, `w` × `h` px inside
 * (null: the full view). The user can give the window any size; the modules grow with it.
 * Why: a held maker name (module-pop.ts; user, 2026-12-16: "pop out to a new screen and be sizable").
 */
/** `app`: the window offers to install itself as an app of its own (index.html gives a pop-out its own manifest, named
 * by `name`; pwa-install.ts initPopApp shows the key). Why: user, 2026-12-19: "each module COULD be an application",
 * "POP OUT AS APP ON PHONE". */
export function popOutRack(stage: HTMLElement, only: [number, number, number] | null, name: string, w: number, h: number, app = false): void {
  const url = popOutUrl(stage, only, name, app);
  if (!url) return;
  const mode = url.split('#')[1]!.split('/')[0]!;
  const win = window.open(url, `xtm-${stage.id}-${only?.join('_') ?? 'all'}`,
    `popup,resizable=yes,width=${Math.round(Math.min(screen.availWidth, w))},height=${Math.round(Math.min(screen.availHeight, h))}`);
  win?.focus();
  win?.addEventListener('load', () => { win.document.title = `${name || mode.toUpperCase()} · XTM`; });
}

/** The address of a pop-out: the rack of `stage`, or only its modules `only` [from, to, part]. Why: popOutRack and
 * the floating window (module-pop.ts float) open the same page. */
export function popOutUrl(stage: HTMLElement, only: [number, number, number] | null, name: string, app = false): string | null {
  const mode = (Object.keys(STAGES) as LowerUnitMode[]).find((m) => STAGES[m].ids.includes(stage.id));
  if (!mode) return null;
  const skin = location.hash.slice(1).split('/')[1] || (() => { try { return localStorage.getItem('xtm.mode') || ''; } catch { return ''; } })();
  const part = only ? `&in=${stage.id}&only=${only[0]}-${only[1]}&across=${stage.dataset.rackAcross || 10}${only[2] < 0 ? '' : `&part=${only[2]}`}` : '';
  const label = `&name=${encodeURIComponent(name || mode.toUpperCase())}${app ? '&app' : ''}`;
  return `${location.pathname}?popout${part}${label}#${mode}${skin ? `/${skin}` : ''}`;
}

export type LowerUnitMode = 'loudness' | 'monitoring' | 'ifb' | 'loudspeakers' | 'crossover' | 'cinema' | 'nielsen' | 'presence' | 'data' | 'pipeline' | 'filters' | 'compressor' | 'echo' | 'longdelay' | 'trim' | 'shuffler' | 'level' | 'reverb' | 'cld' | 'anc' | 'ndi' | 'mxlexplorer' | 'nmosexplorer' | 'signalmap' | 'webrtc' | 'codec' | 'streamdeck' | 'rpc' | 'obs' | 'p160' | 'premix' | 'stage' | 'arena' | 'stadium' | 'studio' | 'gathering' | 'audience' | 'concerthall' | 'openfield' | 'bobsleigh' | 'tennis' | 'pingpong' | 'hockey' | 'boxing' | 'swimming' | 'sports' | 'places' | 'paging' | 'faders' | 'fadersroute' | 'summing' | 'consoleeq' | 'summingfx' | 'gca' | 'a566' | 'matrix' | 'coms' | 'distribution' | 'sprockets' | 'scanalyzers' | 'browser' | 'routing' | 'discovery' | 'receivers' | 'reftones' | 'generators' | 'arpeggio' | 'cbc' | 'carts' | 'clocks' | 'clocks2' | 'timeframe' | 'mxl' | 'timing' | 'logging' | 'ltc' | 'timer' | 'm4000' | 'meinberg2' | 'members' | 'schematic' | 'statebase' | 'logic' | 'touchpanel' | 'settings' | VideoMode;

const STAGES: Record<LowerUnitMode, { ids: string[]; display: string }> = {
  // the MXL VIDEO buckets (video-buckets.ts): one stage each
  ...(Object.fromEntries(VIDEO_BUCKETS.map((b) => [videoMode(b.id), { ids: [videoStageId(b.id)], display: 'block' }])) as Record<VideoMode, { ids: string[]; display: string }>),
  loudness: { ids: ['dbfsStage'], display: 'flex' },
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
  summing: { ids: ['summingStage'], display: 'block' },
  consoleeq: { ids: ['consoleEqStage'], display: 'block' },
  summingfx: { ids: ['summingFxStage'], display: 'block' },
  gca: { ids: ['gcaStage'], display: 'block' },
  a566: { ids: ['a566Stage'], display: 'block' },
  matrix: { ids: ['matrixStage'], display: 'block' },
  ltc: { ids: ['ltcStage'], display: 'block' },
  timer: { ids: ['timerStage'], display: 'block' },
  clocks: { ids: ['clocksStage'], display: 'block' },
  // a second LEITCH CLOCKS rack, under the first on the LEITCH landing (user, 2026-12-19: both racks all clocks)
  clocks2: { ids: ['clocks2Stage'], display: 'block' },
  timeframe: { ids: ['timeframeStage'], display: 'block' },
  m4000: { ids: ['m4000Stage'], display: 'block' },
  meinberg2: { ids: ['meinberg2Stage'], display: 'block' },
  // MEMBERS (the cup filled): the named console's modules in a Eurorack builder (src/views/members)
  members: { ids: ['membersStage'], display: 'block' },
  schematic: { ids: ['schematicStage'], display: 'block' },
  reverb: { ids: ['reverbStage'], display: 'block' },
  longdelay: { ids: ['longdelayStage'], display: 'block' },
  cld: { ids: ['cldStage'], display: 'block' },
  anc: { ids: ['ancStage'], display: 'block' },
  ndi: { ids: ['ndiStage'], display: 'block' },
  mxlexplorer: { ids: ['mxlexplorerStage'], display: 'block' },
  nmosexplorer: { ids: ['nmosexplorerStage'], display: 'block' },
  signalmap: { ids: ['signalmapStage'], display: 'block' },
  webrtc: { ids: ['webrtcStage'], display: 'block' },
  codec: { ids: ['codecStage'], display: 'block' },
  streamdeck: { ids: ['streamdeckStage'], display: 'block' },
  touchpanel: { ids: ['touchpanelStage'], display: 'block' },
  rpc: { ids: ['rpcStage'], display: 'block' },
  obs: { ids: ['obsStage'], display: 'block' },
  statebase: { ids: ['statebaseStage'], display: 'block' },
  logic: { ids: ['logicStage'], display: 'block' },
  coms: { ids: ['comsStage'], display: 'block' },
  distribution: { ids: ['distributionStage'], display: 'block' },
  sprockets: { ids: ['sprocketsStage'], display: 'block' },
  scanalyzers: { ids: ['scanalyzersStage'], display: 'block' },
  nielsen: { ids: ['nielsenStage'], display: 'block' },
  presence: { ids: ['presenceStage'], display: 'block' },
  browser: { ids: ['browserStage'], display: 'block' },
  routing: { ids: ['routingStage'], display: 'block' },
  discovery: { ids: ['discoveryStage'], display: 'block' },
  receivers: { ids: ['receiversStage'], display: 'block' },
  reftones: { ids: ['reftonesStage'], display: 'block' },
  generators: { ids: ['generatorsStage'], display: 'block' },
  arpeggio: { ids: ['arpeggioStage'], display: 'block' },
  cbc: { ids: ['cbcStage'], display: 'block' },
  carts: { ids: ['cartsStage'], display: 'block' },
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
const mountView = (m: LowerUnitMode): void => STAGES[m].ids.forEach((id) => mountNow(document.getElementById(id)));

/**
 * Starts the code load of the views of each view key that the pointer goes over or the keyboard focuses (lazy-mount.ts
 * warm). It builds nothing.
 *
 * Why: #100: a view's code loads with its first show. The pointer is on a key some 100 ms before the click; the code is
 * fetched then, so that the first show waits only for the build. One listener on the document serves every menu
 * (footer drop-ups, APK side panels, the rack keys); a key already warmed costs one Set look-up.
 */
const warmOnIntent = (): void => {
  const done = new Set<string>();
  const onKey = (e: Event) => {
    const v = (e.target as Element | null)?.closest?.<HTMLElement>('[data-view]')?.dataset.view;
    if (!v || done.has(v)) return;
    done.add(v);
    STAGES[v as LowerUnitMode]?.ids.forEach((id) => warm(document.getElementById(id)));
  };
  document.addEventListener('pointerover', onKey, { passive: true });
  document.addEventListener('focusin', onKey);
};

/**
 * Puts the class xtm-faders-both on <html> while the faders and their routing both show (APK, quadrants), and takes it
 * off when not. Faders.WBSps.ca/web/faders.css hides the ROUTE / FADER page key with it.
 *
 * Why: that rule was html:has(#fadersStage:not([style*=…])):has(#fadersRouteStage…), which made Chrome check the whole
 * document again on each change of a style attribute anywhere (a meter bar, a fader) (#76). The class changes only here.
 */
function markBothFaders(): void {
  const showing = (id: string) => { const el = document.getElementById(id); return !!el && el.style.display !== 'none' && !el.classList.contains('xtm-parked'); };
  const both = showing('fadersStage') && showing('fadersRouteStage');
  const de = document.documentElement;
  if (de.classList.contains('xtm-faders-both') !== both) de.classList.toggle('xtm-faders-both', both);
}

/**
 * Shows a stage, or hides it. A stage that is built is parked when it hides (the class xtm-parked,
 * css/components/meter-stack.css: content-visibility: hidden, out of the flow, 0 × 0); a stage not built yet gets
 * display: none (its first show builds it, lazy-mount.ts).
 *
 * Why (#76): display: none throws away the computed style of each element of the stage. The first frame after the
 * stage shows again styles all of them against the whole sheet: in quadrants the router (4,389 elements) took 38 to
 * 90 ms each time it came back as rack B. content-visibility: hidden keeps the style and the layout of the stage, so
 * that frame styles only what changed while it was hidden. The stage's own display stays, so no class or inherited
 * value changes on the way in or out.
 */
function showStage(el: HTMLElement, shown: boolean, display: string): void {
  if (shown) {
    if (el.classList.contains('xtm-parked')) el.classList.remove('xtm-parked');
    el.style.display = display;
  } else if (isPending(el) || el.style.display === 'none') {
    el.style.display = 'none'; // never built, or hidden before it was ever shown here: nothing to keep
  } else if (!el.classList.contains('xtm-parked')) {
    el.classList.add('xtm-parked');
  }
}

/** Hidden views: no footer key, no FIND entry, never picked to fill a quadrant; only their address opens them.
 *  m4000: the IMS LANTIME M4000 time code rack (user, 2026-12-12: "a new HIDDEN ... Time code rack"), in a private repo
 *  (IMS-M4000.WBSps.ca, git-ignored here): a build without the clone has no such view and #m4000 opens the default.
 *  meinberg2: the phone's GNSS, its 1PPS and the comparison with NTP (user, 2026-12-16), in the same repo. */
const HIDDEN: readonly LowerUnitMode[] = Object.keys(import.meta.glob('../../IMS-M4000.WBSps.ca/web/index.ts')).length ? ['m4000', 'meinberg2'] : [];
/** WEB RTC (XTM #91) is in the build only when its module repo is (WebRTC.WBSps.ca); without it, no key and no view. */
const HAS_WEBRTC = Object.keys(import.meta.glob('../../WebRTC.WBSps.ca/web/index.ts')).length > 0;
/** CODEC (M429, XTM #123) is in the build only when its module repo is (Codec-Link.WBSps.ca). */
const HAS_CODEC = Object.keys(import.meta.glob('../../Codec-Link.WBSps.ca/web/index.ts')).length > 0;
const MODES = (Object.keys(STAGES) as LowerUnitMode[]).filter((m) => ((m !== 'm4000' && m !== 'meinberg2') || HIDDEN.includes(m)) && (m !== 'webrtc' || HAS_WEBRTC) && (m !== 'codec' || HAS_CODEC));
/** the views a quadrant may be filled with (never a hidden one) */
const FILLABLE = MODES.filter((m) => !HIDDEN.includes(m));
/** the skin this site wears of itself (index.html's domain self-awareness), '' where the viewer's own is kept */
const HOST_SKIN = ((h) => /(^|\.)mediaexchangelayer\.com$/i.test(h) ? 'mxl'
  : /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(h) ? 'leitch'
  : /(^|\.)(ward-beck|wardbeck)\.ca$/i.test(h) ? 'wbs-ca'
  : /(^|\.)wbsps\.ca$/i.test(h) ? ''
  : /(^|\.)(ward-beck|wardbeck)\.[a-z]+$/i.test(h) ? 'wbs-dark'
  : /(^|\.)(mccurdyradio|mccurdy)\.com$/i.test(h) ? 'mccurdy-light'
  : /(^|\.)(mccurdyradio|mccurdy)\.ca$/i.test(h) ? 'mccurdy-dark' : '')(location.hostname);

/** The rack that feeds each transmitters page (data-stream-view.ts names the pages by group: txGroup); a TURRET is an
 *  M7886 announcer turret, in the INTERCOM (the AutoFaders are AUTOFADER) */
const TX_SOURCE: Record<string, LowerUnitMode> = {
  ROUTER: 'routing', TONES: 'reftones', CBC: 'cbc', SPITTERS: 'generators', TEST: 'generators', LTC: 'ltc', TIMER: 'timer', PAGING: 'paging', M718P: 'paging', 'PAGING ROUTER': 'paging', 'UP/DOWN TIMER': 'timer', 'LEITCH CLOCKS': 'clocks', CLOCKS: 'clocks', CLOCK: 'clocks', M752C: 'clocks', 'STUDIO CLOCK': 'clocks', 'TIME FRAME': 'timeframe', TIMEFRAME: 'timeframe', M752F: 'timeframe', M752N: 'timeframe', 'TIME CODE FRAME': 'timeframe', 'GNSS / NTP COMPARE': 'timeframe', GNSS: 'timeframe', UDT: 'timer', FILTERS: 'filters', M464V: 'filters', 'VARIABLE FILTER': 'filters',
  'TOUCH PANEL': 'touchpanel', 'TOUCH PANEL BUILDER': 'touchpanel', S482: 'receivers', 'AUDIO MONITOR': 'receivers', DYNAMICS: 'compressor', ECHO: 'echo', 'AEC-1': 'echo', 'CTC-1': 'echo', M705E: 'echo', M705C: 'echo', TRIM: 'trim', M425: 'trim', SHUFFLER: 'shuffler', M468S: 'shuffler', 'CHANNEL SHUFFLER': 'shuffler', CROSSOVER: 'crossover', CINEMA: 'cinema', M419: 'cinema', M419B: 'cinema', 'B-CHAIN': 'cinema', 'B-CHAIN EQ': 'cinema', 'CINEMA PROCESSOR': 'cinema', M418: 'crossover', 'FIR FILTER': 'filters', FIR: 'filters', M404F: 'filters', M402G: 'loudspeakers', 'GRAPHIC EQUALIZER': 'loudspeakers', M417: 'loudspeakers', 'AMBIENT COMPENSATOR': 'loudspeakers', M462P: 'filters', 'PARAMETRIC EQUALIZER': 'filters', LEVEL: 'level', 'PEAK LIMITER': 'level', 'TRUE PEAK LIMITER': 'level', M406L: 'level', LEVELER: 'level', AGC: 'level', M467E: 'level', EXPANDER: 'level', M466R: 'level', 'RMS LIMITER': 'level', FADES: 'p160', FADE: 'p160', 'LONG DELAY': 'longdelay', M423: 'longdelay', M423C: 'cld', M401F: 'echo', FEEDBACK: 'echo', 'FEEDBACK SUPPRESSOR': 'echo', REVERB: 'reverb', DELAY: 'reverb', 'DLY-1K': 'reverb', RBX30: 'reverb', REMT: 'reverb', M426: 'reverb', PITCH: 'reverb', 'PITCH SHIFTER': 'reverb', M465E: 'reverb', 'MULTI-TAP ECHO': 'reverb', M427: 'reverb', FLANGER: 'reverb', M428: 'reverb', 'FREQUENCY SHIFTER': 'reverb', 'FREQ SHIFTER': 'reverb', PL800: 'carts', 'LOOP PLAYER': 'carts', 'CM-14': 'scanalyzers', RTA: 'scanalyzers', 'REAL-TIME ANALYSER': 'scanalyzers', 'CM-15': 'scanalyzers', 'TRANSFER FUNCTION': 'scanalyzers', 'RMA-404': 'reverb', SONIC: 'reverb', M459S: 'reverb', M465S: 'reverb', M465P: 'reverb', M423K: 'reverb', M400F: 'reverb', DIST: 'reverb', DISTORTION: 'reverb', 'PRE-MIX': 'premix', STAGE: 'stage', ARENA: 'arena', STADIUM: 'stadium', STUDIO: 'studio', GATHERING: 'gathering', AUDIENCE: 'audience', 'CONCERT HALL': 'concerthall', 'OPEN FIELD': 'openfield', BOBSLEIGH: 'bobsleigh', TENNIS: 'tennis', 'PING PONG': 'pingpong', HOCKEY: 'hockey', BOXING: 'boxing', SWIMMING: 'swimming', SPORTS: 'sports', PLACES: 'places', FADERS: 'faders', STATEBASE: 'statebase', 'STATE-A-BASE': 'statebase', SUMMING: 'summing', M473: 'summing', A566: 'a566', MATRIX: 'matrix', M826: 'matrix', 'MIX-MINUS': 'matrix', AUTOFADER: 'p160', 'STUDIO AUDIENCE': 'audience', TURRET: 'coms', SPROCKET: 'sprockets', CARTS: 'carts', CLD: 'cld', 'CRAZY LONG DELAY': 'cld', ANC: 'anc', ANCILLARY: 'anc', 'ADG-40': 'anc', 'ADR-40': 'anc', 'ADC-40': 'anc', M5040G: 'anc', M5040R: 'anc', M5040T: 'anc', M5040C: 'anc', 'ANC CHAT': 'anc', 'CHAT ROOM': 'anc', '2110-40': 'anc', NDI: 'ndi', 'WEB RTC': 'webrtc', WEBRTC: 'webrtc', WHIP: 'webrtc', WHEP: 'webrtc', CODEC: 'codec', 'CODEC LINK': 'codec', M429: 'codec', MP3: 'codec', AAC: 'codec', OPUS: 'codec', 'MXL EXPLORER': 'mxlexplorer', 'NMOS EXPLORER': 'nmosexplorer', 'DOMAIN EXPLORER': 'mxlexplorer', 'STREAM DECK': 'streamdeck', STREAMDECK: 'streamdeck', RPC: 'rpc', OBS: 'obs', 'OBS PLUGIN': 'obs', 'OBS LINK': 'obs', M830: 'obs', M830L: 'obs',
};
/** Gives the view of a bucket or module name (INTERCOM, M468S, CARTS …) or a view's own name, else undefined. Why: the
 *  POOL MANAGER opens the module of a stopped flow (user, 2026-12-17: "the devices that are off clicking should take
 *  them to the module"). */
export const viewOfName = (name: string): string | undefined => TX_SOURCE[name.toUpperCase()] ?? (MODES.includes(name.toLowerCase() as LowerUnitMode) ? name.toLowerCase() : undefined);
/** A view's partner, opened under it in APK.audio's two racks (the transmitters' pages: txSource) */
const PARTNER: Partial<Record<LowerUnitMode, LowerUnitMode>> = { faders: 'fadersroute', fadersroute: 'faders' };
/** The CONSOLE's two views of one bank of channels: wherever both show, the same bank (user, 2026-12-10: "these should
 *  always be the right pairs"); FADER ROUTE n over FADERS n, a bank changed on either moves the other */
const CONSOLE_PAIR: readonly LowerUnitMode[] = ['fadersroute', 'faders'];
/** every CONSOLE view of a bank of eight, each with its CHANNELS module (Channels.WBSps.ca): the pair and the CONSOLE EQ
 *  (user, 2026-12-12: "the channel and eq selectors with the EQ as well"); a bank picked on any moves the others */
const CONSOLE_BANKED: readonly LowerUnitMode[] = [...CONSOLE_PAIR, 'consoleeq'];
/** A console strip's order, top to bottom, for racks stacked one over the other (user, 2026-12-14: "EQ, compression,
 *  routing, then faders") */
const STRIP_ORDER: readonly LowerUnitMode[] = ['consoleeq', 'compressor', 'fadersroute', 'faders'];
/** channels to a bank (Channels.WBSps.ca/web/channels.ts BANK) */
const BANK_W = BANK;
const consoleStage = (v: LowerUnitMode) => document.getElementById(STAGES[v].ids[0]!);
/** the bank on a tab of a CONSOLE view: its first channel's, else its CHANNELS module's (the CONSOLE EQ; rack-ratio.ts
 *  writes each module's data-rack-page) */
const pageBank = (v: LowerUnitMode, p: number): number => {
  const m = consoleStage(v)?.querySelector<HTMLElement>(`[data-mf-mod][data-rack-page="${p}"]`);
  if (m) return Math.floor((+m.dataset.mfMod! - 1) / BANK_W);
  const c = consoleStage(v)?.querySelector<HTMLElement>(`.mf-banks[data-mf-bank][data-rack-page="${p}"]`);
  return c ? +c.dataset.mfBank! : p;
};
/** the tab a bank is on in a CONSOLE view */
const bankPage = (v: LowerUnitMode, bank: number): number => {
  const s = consoleStage(v), at = (s?.querySelector<HTMLElement>(`[data-mf-mod="${bank * BANK_W + 1}"]`) ?? s?.querySelector<HTMLElement>(`.mf-banks[data-mf-bank="${bank}"]`))?.dataset.rackPage;
  const pages = +(s?.dataset.rackPages || 0);
  return at !== undefined && at !== '' ? +at : pages ? Math.min(bank, pages - 1) : bank;
};
/** Views whose two tabs pair with each other in APK's two racks, the first up top, the second below (user, 2026-12-06:
 *  "bottom button in APK mode loads sprockets up top and mag writer below") */
// the ROUTER's part 1 over its part 2 (user, 2026-12-06: "a part 1 and part 2", "top and bottom")
const SELF_PAIR: readonly LowerUnitMode[] = ['sprockets', 'routing'];
const txSource = (page: number): LowerUnitMode | null =>
  TX_SOURCE[document.getElementById('mxlStage')?.dataset.rackPageGroups?.split('|')[page] ?? ''] ?? null;

/**
 * The footer's drop-ups, INPUTS · MOIP · TONES · CONSOLE · MIXERS · PLACEMENT · SPORTS · PROCESSORS · ANALYZERS · CAPTURE · SCIENCE · OUTPUTS · INTERCOM · TURRETS · PANELS (first: user, 2026-12-04: "enough for three drop ups … OUTPUTS … INPUTS and ANALYZERS";
 * "the recorder is an analyzer"). Each view's button moves into its group's list; a group's key shows the view
 * it holds when that view is on. Settings stays on the cog.
 */
const VENUES: readonly LowerUnitMode[] = ['stage', 'arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield'];
/** the sports with racks of their own, and their columns among the SPORTS catalogue's */
const SPORT_COLS: readonly [LowerUnitMode, string][] = [['pingpong', 'INDOOR'], ['hockey', 'INDOOR'], ['boxing', 'INDOOR'], ['tennis', 'FIELDS'], ['swimming', 'WATER'], ['bobsleigh', 'MOUNTAIN']];
const SPORT_VIEWS = SPORT_COLS.map(([v]) => v);
/** every placement map: one shows at a time */
const PLACE_VIEWS: readonly LowerUnitMode[] = [...VENUES, ...SPORT_VIEWS, 'sports', 'places'];
const PLACE_KEY = 'xtm.placement.v1';
/** the PLACEMENT key pressed while a map shows: the next space round (user, 2026-12-09: "pushing the placement button
 *  should cycle through the spaces"); else the one last shown */
const placeNext = (showing: string): LowerUnitMode =>
  PLACE_VIEWS.includes(showing as LowerUnitMode) ? PLACE_VIEWS[(PLACE_VIEWS.indexOf(showing as LowerUnitMode) + 1) % PLACE_VIEWS.length] : placeNow();
/** the placement map last shown (else the STAGE) */
const placeNow = (): LowerUnitMode => {
  try { const v = localStorage.getItem(PLACE_KEY) as LowerUnitMode | null; if (v && PLACE_VIEWS.includes(v)) return v; } catch {}
  return 'stage';
};
/** Gives the footer's groups and their views, in order. Why: the MEMBERS builder starts each group as one row. */
export function viewGroups(): readonly [string, readonly string[]][] { return GROUPS; }

/** The footer's order (user, 2026-12-09: "Inputs outputs console placement processing mixers effects (reverb and delay)
 *  monitoring … on the second row... intercom turrets, panels, timing", "capture is bottom row"); the rest after them on
 *  the second row. The history of each group is in git (was INPUTS · MOIP · TONES · CONSOLE · MIXERS · PLACEMENT ·
 *  PROCESSORS · ANALYZERS · CAPTURE · SCIENCE · OUTPUTS …). */
const GROUPS: readonly [string, readonly LowerUnitMode[]][] = [
  // the browser's own audio first (user, 2026-12-12: "the very first module on the inputs should be a web browser
  // reciever"), then the router, then the receivers
  ['INPUTS', ['browser', 'routing', 'receivers']],
  // the DAs and the transmitters (MONITORING its own drop-up now)
  ['OUTPUTS', ['distribution', 'mxl']],
  // the console's own channels and sub-groups; the routing over its faders, bank by bank (APK pairs, rack-pages below)
  // MEMBERS last: its key shows to a member only (the coffee cup filled; members.css)
  ['CONSOLE', ['fadersroute', 'consoleeq', 'faders', 'members']],
  // the M473 sub-groups a group of their own (user, 2026-12-10: "I would like the summing to be its own group")
  // GCA 1-8, the M470G masters (user, 2026-12-13: "the summing tab need s a new group called GCA")
  ['SUMMING', ['summing', 'summingfx', 'gca']],
  // one placement map at a time: the venues, the sports, the places (pick.ts columns, the M456's top screw)
  ['PLACEMENT', [...VENUES, ...SPORT_VIEWS, 'sports', 'places']],
  ['PROCESSING', ['filters', 'compressor', 'echo', 'level', 'trim', 'shuffler']],
  // the stand-alone mixers (the AUTOFADER, PRE-MIX, the A566 automixer)
  ['MIXERS', ['p160', 'premix', 'a566', 'matrix']],
  // the REVERB rack: M465S springs, M465P plates, the M423K delays, the M400F, the M459S SONIC distortion; rack 2 the M426 Pitch Shifters; rack 3 M465E echoes, M427 flangers, M428 frequency shifters
  ['EFFECTS', ['reverb', 'longdelay', 'cld']],
  // the IFBs a rack of their own (user, 2026-12-09: "IFB should be a second rack by itself separate from the Monitors")
  ['MONITORING', ['monitoring', 'cinema', 'ifb', 'loudspeakers', 'crossover']],
  // the second row
  ['INTERCOM', ['coms']],
  // the INTERCOM's tabs of M7886 announcer turrets / M7880 line panels, filled as the rack lays them out (rack-pages)
  ['TURRETS', []],
  ['PANELS', []],
  // the clocks: NTP and PTP pages, the LTC generators, STATE-A-BASE (was SCIENCE)
  // LTC first (user, 2026-12-09: "LTC should be first in the timing list")
  ['TIMING', ['ltc', 'timer', 'clocks', 'timeframe', 'timing']],
  // the recorder's two tabs, SPROCKETS and MAG WRITER
  // STATE-A-BASE and LOGGING under CAPTURE (user, 2026-12-13)
  ['CAPTURE', ['sprockets', 'statebase', 'logging']],
  // PAGING and the cart wall beside CAPTURE, a group of their own (user, 2026-12-13: "paging and the cart wall should be
  // beside the capture with a group called playout")
  ['PLAYOUT', ['paging', 'carts']],
  // DMF and DISCOVERY, the media-over-IP views; NDI (user, 2026-12-12: "in the MOIP i would like to use the NDI SDK")
  // MXL EXPLORER (user, 2026-12-12: "be sure that there is a domain explorer"); WEB RTC last (XTM #91). SIGNAL MAP
  // (XTM #107) shut off here for now: only the last sheet of DOCUMENTATION, PRELIMINARY (user, 2026-12-17)
  ['MOIP', ['discovery', 'anc', 'ndi', 'webrtc', 'codec']],
  // MXL EXPLORER and DMF together, a drop-up of their own (user, 2026-12-13)
  // CBC: the CBC / Radio-Canada MXL test set, under MXL (user, 2026-12-19: "the CBC bucket should be under MXL"; it
  // was under TONES)
  ['MXL', ['mxlexplorer', 'pipeline', 'cbc']],
  // the MXL VIDEO buckets (XTM #185), PTZ first; shown only in the MXL look and Like.audio (footer-bar.css)
  ['VIDEO', VIDEO_BUCKETS.map((b) => videoMode(b.id))],
  // the DISCOVERY bay's NMOS tabs, a drop-up of their own, always there (user, 2026-12-09: "these should not be a
  // shock.... i expect them always", "a new drop up just for NMOS"): IS-12, IS-07, filled as the bay lays out (rack-pages)
  // NMOS EXPLORER first (user, 2026-12-14: "MXL explorer should be duplicated into nmos as a whole new rack")
  ['NMOS', ['nmosexplorer']],
  // the DISCOVERY bay's control-protocol tabs, a drop-up of their own right after NMOS (user, 2026-12-12: "should be
  // under a new group called Control", "right after NMOS"): EMBER+, SNMP, SMPTE ST 2138, filled as the bay lays out;
  // and the STREAM DECK rack (user, 2026-12-12: "under control, I would like a new rack called STREAM DECK"), and RPC
  // (user, 2026-12-12: "a control rack created called RPC … the remote procedure calls for all of the IS-12 parameters")
  // OBS one page, so a key in CONTROL, not a drop-up of its own (user, 2026-12-17: "OBS has one page and it should be
  // under control"; it was its own drop-up between NMOS and CONTROL)
  ['CONTROL', ['streamdeck', 'rpc', 'obs']],
  ['TONES', ['reftones', 'generators', 'arpeggio']],
  // LOGGING last (user, 2026-12-09: "the logging can move into the analyser tab")
  // PRESENCE: the M458S dead-air detectors (Signal-Presence.WBSps.ca, XTM#117), after NIELSEN
  ['ANALYZERS', ['loudness', 'data', 'scanalyzers', 'nielsen', 'presence']],
  // LOGIC: the block canvas over the commands and the API (docs/LOGIC.md)
  ['LOGIC', ['logic', 'touchpanel']],
  // SCHEMATIC (user, 2026-12-09: "the Schematics and logging needs to be a new group called Documentation"; logging since
  // moved to ANALYZERS); last, at the very bottom of the side menus and the end of the footer (user, 2026-12-11)
  ['DOCUMENTATION', ['schematic']],
];
/** DOCUMENTATION's key opened the schematic: it opens at the sheet last shown, not at the leaving rack's sheet (user,
 *  2026-12-13: "each push of the documentation button goes to the next page"); setMode / putB use it up */
let keepSheet = false;
/** the DISCOVERY bay's tabs that live in a drop-up of their own, not MOIP: group → its tabs (the keys shown before the
 *  bay is laid out) */
const DV_TAB_GROUPS = new Map<string, string[]>([
  ['NMOS', ['NMOS IS-12', 'NMOS IS-07', 'NMOS BCP-008']],
  // IS-12 and IS-07 only in NMOS (user, 2026-12-18: "control remove IS-12 and is-07 from the list they should only be
  // in the nmos"; their copies in CONTROL, asked for on 2026-12-12, are gone)
  // OSC after MIDI (user, 2026-12-17: "I would like OSC to be just another protocol of the tree")
  ['CONTROL', ['EMBER+', 'SNMP', 'SMPTE ST 2138', 'MIDI', 'OSC']],
]);
/**
 * The tooltip of an NMOS / CONTROL tab's key: its first module's name and what it does, from the module's own card
 * (its repo's module.json). Why: #179: the keys are copies of the DISCOVERY key and all said DISCOVERY's text.
 */
const DV_TAB_CARDS: [string, { modules: { name: string; does: string }[] }][] = [
  ['NMOS IS-04', IS04_CARD], ['NMOS IS-05', IS05_CARD], ['NMOS IS-07', IS07_CARD], ['NMOS IS-12', IS12_CARD],
  ['NMOS BCP-008', BCP008_CARD], ['EMBER+', EMBER_CARD], ['SNMP', SNMP_CARD], ['SMPTE ST 2138', ST2138_CARD],
  ['MIDI', MIDI_CARD], ['OSC', OSC_CARD],
];
function dvTabTitle(tab: string): string {
  const m = DV_TAB_CARDS.find(([t]) => tab === t || tab.startsWith(`${t} `))?.[1].modules[0];
  return m ? `${m.name}: ${m.does}` : tab;
}
/** Gives a copy of the DISCOVERY key the tooltip of its own tab (#179). */
function titleDvTab(b: HTMLElement, tab: string): void {
  const t = dvTabTitle(tab);
  b.title = t;
  b.setAttribute('aria-description', t);
}
/** the drop-up a DISCOVERY tab of this name lives in ('' MOIP's) */
function dvTabGroup(tab: string): string {
  if (/^NMOS\b/.test(tab)) return 'NMOS';
  if (/^(EMBER\+|SNMP|SMPTE ST 2138|MIDI|OSC)(\s|$)/.test(tab)) return 'CONTROL';
  return '';
}
/** the first group on the footer's second row */
const ROW2 = 'INTERCOM';

/**
 * The side panels' group keys are one width (85 px); a longer name (another language, or PROCESSORS) is set smaller
 * to fit, never cut short or spilled over: tighter letters first, then a smaller size, no smaller than 7 px.
 */
let sideSig = '';
function fitSideKeys(): void {
  // read all, then write all: one layout for every key, not two per key (a launch trace, 2026-12-10: 1.2 s of
  // forced layouts here)
  const keys = [...document.querySelectorAll<HTMLElement>('.apk-side-key')]
    .map((k) => ({ k, name: k.lastElementChild as HTMLElement | null })).filter((x): x is { k: HTMLElement; name: HTMLElement } => !!x.name);
  // nothing changed (the same keys, names, theme, language and window): nothing measured (#68, a trace 2026-12-11:
  // 2.5 s over 159 calls, each a forced layout of the whole page)
  const sig = [keys.length, keys.filter(({ k }) => !k.closest('[hidden]')).length, ...keys.map(({ name }) => name.textContent), [...document.body.classList].filter((c) => c.startsWith('theme-')).join(' '),
    document.documentElement.lang, document.documentElement.className, innerWidth, innerHeight, devicePixelRatio].join('|');
  if (sig === sideSig) return;
  sideSig = sig;
  keys.forEach(({ name }) => { name.style.fontSize = ''; name.style.letterSpacing = ''; });
  fitSideRows();
  const tight = keys.filter(({ k }) => k.offsetWidth && k.scrollWidth > k.clientWidth);
  tight.forEach(({ name }) => { name.style.letterSpacing = '0'; });
  const m = tight.map(({ k, name }) => ({ name, over: k.scrollWidth - k.clientWidth, w: name.offsetWidth, px: parseFloat(getComputedStyle(name).fontSize) }));
  m.forEach(({ name, over, w, px }) => { if (over > 0 && w) name.style.fontSize = `${Math.max(7, px * (w - over) / w).toFixed(2)}px`; });
}

/**
 * A side panel shorter than its keys (quadrants, three or four racks high: user, 2026-12-14: "in a quad these get too
 * small to see all the options"): its rows closer first, then two columns of keys, every panel then a little wider
 * (--apk-side-w) so the names stay readable. Never a key cut off or scrolled away.
 */
let rowsSig = '';
function fitSideRows(): void {
  const panels = [...document.querySelectorAll<HTMLElement>('.apk-side')];
  const root = document.documentElement;
  // the same panels at the same heights: nothing measured (a quadrant's panels are placed after each fit of its rack)
  const sig = [root.className, root.lang, innerWidth, innerHeight, ...panels.map((p) => `${p.hidden ? '-' : p.style.height}`)].join('|');
  if (sig === rowsSig) return;
  rowsSig = sig;
  panels.forEach((p) => p.classList.remove('apk-side-dense', 'apk-side-cols', 'apk-side-tight'));
  root.style.removeProperty('--apk-side-w');
  const over = (p: HTMLElement) => !p.hidden && p.clientHeight > 0 && p.scrollHeight > p.clientHeight + 1;
  const dense = panels.filter(over);
  dense.forEach((p) => p.classList.add('apk-side-dense'));
  const cols = dense.filter(over);
  if (!cols.length) return;
  root.style.setProperty('--apk-side-w', '172px');
  cols.forEach((p) => p.classList.add('apk-side-cols'));
  cols.filter(over).forEach((p) => p.classList.add('apk-side-tight')); // the last step: the rows as close as they go
}

/** A group's key: its name, and under it, small, the view open in it (the key keeps its name: product review 2.3) */
// each bucket is a domain and wears its shape in place of its lamp (src/core/domains.ts; user, 2026-12-19: "I want the
// domains to look like the CBC logo"); a name that is no domain (FIND) keeps the lamp
const groupKey = (name: string, list = '') => `<button type="button" class="footer-view-btn fv-group-btn" aria-haspopup="menu" aria-expanded="false"><span class="footer-view-led"></span>${domainSvg(name) ? `<span class="fv-shape" aria-hidden="true">${domainSvg(name)}</span>` : ''}<span class="fv-group-label"><span class="footer-view-name">${name}</span><span class="fv-group-now"></span></span></button><div class="fv-group-list" role="menu" aria-label="${name}">${list}</div>`;

function groupMenu(menu: HTMLElement): HTMLElement[] {
  const before = menu.querySelector('.footer-view-sep');
  return GROUPS.map(([name, views]) => {
    const g = document.createElement('div');
    g.className = 'fv-group';
    g.dataset.group = name;
    // the second row starts here when the keys wrap (a whole-width break before it, footer-bar.css)
    if (name === ROW2) menu.insertBefore(Object.assign(document.createElement('i'), { className: 'fv-row-break' }), before);
    g.innerHTML = groupKey(name);
    const list = g.querySelector('.fv-group-list')!;
    for (const v of views) {
      const b = menu.querySelector(`[data-view="${v}"]:not([data-page])`);
      // a view this build does not have (WEB RTC without its clone): its key goes
      if (b && !MODES.includes(v)) b.remove();
      else if (b) list.appendChild(b);
    }
    // DOCUMENTATION opposite SETTINGS, on the drop-up's last line, not among the pages (user, 2026-12-10)
    const settings = name === 'DOCUMENTATION' ? menu.querySelector<HTMLElement>('[data-view="settings"]') : null;
    if (settings) {
      const foot = document.createElement('div');
      foot.className = 'fv-foot';
      settings.before(foot);
      foot.append(settings, g);
      g.classList.add('fv-docs');
    } else menu.insertBefore(g, before);
    // the picked places' lists in columns (pick.ts)
    // the placement maps' list in columns (pick.ts): the venues, the places, then the sports
    if (name === 'PLACEMENT') {
      const at = (v: string) => list.querySelector<HTMLElement>(`[data-view="${v}"]`);
      pickList(list as HTMLElement, 'places', listing('places'), VENUES.map((v) => [at(v)!, 'VENUES'] as [HTMLElement, string]).filter(([b]) => b));
      pickList(list as HTMLElement, 'sports', listing('sports'), SPORT_COLS.map(([v, c]) => [at(v)!, c] as [HTMLElement, string]).filter(([b]) => b));
    }
    // every LEITCH clock a key of its own in TIMING (user, 2026-12-17: "all the Leitch clocks should be pickable from
    // the buttons"): a click opens the bucket that holds it (ClocksView, the xtm-pick event)
    if (name === 'TIMING' && list.querySelector('[data-view="clocks"]')) pickList(list as HTMLElement, 'clocks', clockListing(), [], false);
    return g;
  });
}

/**
 * FIND (product review 2.4, Devon: "what can this do with an AES67 stream?"): a box among the footer's keys (a
 * magnifier at the head of the bar, on one row or two, XTM#169; on top of the cog's page) over every view's name, its
 * group, its tooltip and the model numbers the tooltip names. Each hit says its group, so the find also teaches where a view lives; a click (or Enter: the first)
 * opens it with its own key.
 */
function findGroup(menu: HTMLElement): HTMLElement {
  const g = document.createElement('div');
  g.className = 'fv-group fv-find';
  g.dataset.group = 'FIND';
  g.innerHTML = groupKey('FIND');
  menu.prepend(g);
  const find = makeFind(menu, () => g.classList.remove('open'));
  g.querySelector('.fv-group-list')!.append(...find.childNodes);
  const box = g.querySelector<HTMLInputElement>('.fv-find-box')!;
  // on the bar a magnifier icon at the head of the keys (footer-bar.css, XTM#169): its tooltip says what it finds
  g.querySelector<HTMLElement>('.fv-group-btn')!.title = 'FIND: a view by name, tooltip or model number (AES67, M470 …)';
  // opened: the box takes the typing
  g.querySelector('.fv-group-btn')!.addEventListener('click', () => requestAnimationFrame(() => { if (g.classList.contains('open')) box.focus(); }));
  return g;
}

/**
 * The FIND box and its hits over the footer's keys (`menu`): one search code for the bar's FIND and the Settings
 * page's (product review S6, XTM#55). A hit clicks the key it found. Esc in a box with text clears it; in an empty
 * box it blurs the box and calls `onEmptyEscape`.
 */
function makeFind(menu: HTMLElement, onEmptyEscape: () => void): HTMLElement {
  const wrap = document.createElement('div');
  wrap.innerHTML = '<input type="search" class="fv-find-box" placeholder="view · model · AES67" aria-label="Find a view by name, tooltip or model number" spellcheck="false" autocomplete="off"><div class="fv-find-hits" role="listbox"></div>';
  const box = wrap.querySelector<HTMLInputElement>('.fv-find-box')!, hits = wrap.querySelector<HTMLElement>('.fv-find-hits')!;
  const fold = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '');
  /** every view's own key (its first tab), the NMOS keys and the groups made only of tabs (TURRETS, PANELS:
   *  their key opens them), what each says and where it lives */
  const index = () => [...menu.querySelectorAll<HTMLElement>('.fv-group:not(.fv-find) [data-view]:not([data-page]), .fv-group [data-nmos], [data-view="settings"], .fv-group:not(.fv-find):not(:has([data-view]:not([data-page]), [data-nmos])) > .fv-group-btn')].map((k) => {
    const lone = k.classList.contains('fv-group-btn');
    const name = k.querySelector('.footer-view-name')?.textContent?.trim() || k.dataset.view || '';
    const group = lone ? '' : k.closest<HTMLElement>('.fv-group')?.dataset.group ?? '';
    // (an NMOS key is a copy of DISCOVERY's: not its tooltip)
    const words = [name, group, k.dataset.nmos ? '' : k.title, k.dataset.view ?? '', k.dataset.nmos ?? ''];
    return { k, name, group, words: words.map((w) => w.toLowerCase()), folded: words.map(fold) };
  }).concat([...document.querySelectorAll<HTMLElement>('.set-mod[data-find], .set-find-alias[data-find]')].map((k) => {
    // each setting by its name and words (src/app/settings-modules.ts: a hit opens its tab, INPUTS or the LOUDNESS
    // panel, and flashes its module)
    const words = [k.dataset.find!, 'settings', k.dataset.findMore ?? '', k.dataset.findIn ?? ''];
    return { k, name: k.dataset.find!, group: k.dataset.findIn ?? 'SETTINGS', words: words.map((w) => w.toLowerCase()), folded: words.map(fold) };
  }));
  const show = () => {
    const q = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    hits.innerHTML = '';
    if (!q.length) return;
    // every word somewhere; the name ahead of the group, the group ahead of the tooltip
    const found = index().map((x) => {
      let score = 0;
      for (const w of q) {
        const f = fold(w), at = x.words.findIndex((s, i) => s.includes(w) || (!!f && x.folded[i]!.includes(f)));
        if (at < 0) return null;
        score += at;
      }
      return { ...x, score };
    }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.score - b.score);
    for (const x of found) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'footer-view-btn fv-find-hit';
      b.setAttribute('role', 'option');
      b.title = x.k.title;
      b.innerHTML = `<span class="footer-view-led"></span><span class="footer-view-name"></span><span class="fv-find-in"></span>`;
      b.querySelector('.footer-view-name')!.textContent = x.name;
      b.querySelector('.fv-find-in')!.textContent = x.group === x.name.toUpperCase() ? '' : x.group;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); x.k.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
      hits.append(b);
    }
    if (!found.length) hits.innerHTML = '<span class="fv-find-none">—</span>';
  };
  box.addEventListener('input', show);
  box.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the console's own keys do not hear the typing
    if (e.key === 'Enter') hits.querySelector<HTMLElement>('.fv-find-hit')?.click();
    else if (e.key === 'ArrowDown') { e.preventDefault(); hits.querySelector<HTMLElement>('.fv-find-hit')?.focus(); }
    else if (e.key === 'Escape') { if (box.value) { box.value = ''; show(); } else { box.blur(); onEmptyEscape(); } }
  });
  hits.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (e.key === 'ArrowDown') { e.preventDefault(); (t.nextElementSibling as HTMLElement | null)?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ((t.previousElementSibling as HTMLElement | null) ?? box).focus(); }
  });
  return wrap;
}

/**
 * The groups' keys one fixed width (user, 2026-12-06: "These footer buttons are fixeds width", "appending is bad",
 * "switch"): the key keeps the group's name and says the view open in it on a small second line, so the footer never
 * moves; as wide as the longest name (or second line) any key can say (measured in the face's own lettering), capped.
 */
const keyW = { sig: '', w: 0 };
function sizeKeys(groups: HTMLElement[], on = true, namesOnly = false): void {
  const keys = groups.map((g) => g.querySelector<HTMLElement>('.fv-group-btn')).filter((k): k is HTMLElement => !!k);
  // in the drop-up (no room on the bar) they are a list's headings, as wide as the list
  // two rows: each key as wide as its own name (lower-unit-switcher.ts fit), never one width for all
  if (!on || namesOnly) { keyW.sig = ''; keys.forEach((k) => { k.style.width = ''; const n = k.querySelector<HTMLElement>('.footer-view-name'); if (n) n.style.fontSize = ''; }); return; }
  if (!keys.length || !keys[0].offsetParent) return;
  // the widest any key can say, measured once per set of names, theme and size (every name tried in the key is a
  // layout each: a launch trace, 2026-12-10, 2 s of them); then only the widths set
  const sig = [[...document.body.classList].filter((c) => c.startsWith('theme-')).join(' '), document.documentElement.lang, devicePixelRatio, ...groups.map((g) => g.querySelector('.fv-group-list')?.textContent ?? '')].join('|');
  let w = sig === keyW.sig ? keyW.w : 0;
  if (!w) {
    // every name each key can say, measured in one layout (#68: one forced layout per name tried, 770 ms on a view
    // switch): a hidden copy of the key beside it in its own group (the same rules dress it), its second line holding
    // every name it can say, one a line: as wide as the widest (one copy a key, not one a name: ~230 copies were
    // ~50 ms of a view's first opening)
    const probes: HTMLElement[] = [];
    keys.forEach((k, i) => {
      const was = k.querySelector('.fv-group-now')?.textContent ?? '';
      const says = [...new Set([was, ...Array.from(groups[i].querySelectorAll('.fv-group-list [data-view] .footer-view-name'), (n) => n.textContent ?? '')])];
      const c = k.cloneNode(true) as HTMLElement;
      c.removeAttribute('id');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;width:max-content';
      c.querySelector('.fv-group-now')?.replaceChildren(...says.flatMap((t, j) => (j ? [document.createElement('br'), t] : [t])));
      probes.push(c);
      groups[i].append(c);
    });
    for (const c of probes) w = Math.max(w, c.offsetWidth);
    probes.forEach((c) => c.remove());
  }
  // never wider than MONITORING's (user, 2026-12-09: two rows of eight and nine): a longer name set smaller to fit
  w = Math.min(w, 108);
  if (sig === keyW.sig && keys.every((k) => k.style.width === `${Math.ceil(w)}px`)) return;
  keyW.sig = sig; keyW.w = w;
  const W = Math.ceil(w);
  // write, read, write: each key's name at its own size against the key's room (the key clips it), all in one layout
  const names = keys.map((k) => k.querySelector<HTMLElement>('.footer-view-name')!);
  keys.forEach((k, i) => { k.style.width = 'auto'; names[i].style.fontSize = ''; });
  const m = keys.map((k, i) => ({ over: k.offsetWidth - W, nw: names[i].offsetWidth, px: parseFloat(getComputedStyle(names[i]).fontSize) }));
  keys.forEach((k) => { k.style.width = `${W}px`; });
  // too long: smaller in proportion; the letter spacing does not shrink with it, so a step smaller (all the keys at
  // once, a layout a step) until the whole name shows
  let tight = m.map((x, i) => ({ i, px: x.over > 0 && x.nw ? x.px * (x.nw - x.over - 1) / x.nw : 0 })).filter((x) => x.px);
  // layout-ok: each step writes all the keys, then reads them all: one layout a step, max. 12 steps
  for (let step = 0; step < 12 && tight.length; step++) {
    tight.forEach((x) => { names[x.i].style.fontSize = `${x.px.toFixed(2)}px`; });
    tight = tight.filter((x) => names[x.i].scrollWidth > names[x.i].clientWidth && (x.px -= 0.25) >= 6);
  }
}

/**
 * Quadrants (css/components/quad.css), where the geometry calls for them: a window 2400 wide or more (two racks of
 * ten side by side), or one 1600 wide or more that is so short the meter bridge and the POD-22 at full width (their
 * own aspect) would take more than half of it (user, 2026-12-04: a 2576 × 450 window was all meters). Then the
 * loudness scope has its own quadrant and two racks share the bottom: A by a click on a tab, B by Shift + click.
 */
/**
 * A window too short for a rack (user, 2026-12-04, a 1717 × 230 window: "this small should JUST be the vu meters"):
 * the meter bridge alone, as big as the height allows (css/components/tiny.css); no POD-22, loudness, racks or bar.
 */
const TINY_H = 420;
const coarse = () => matchMedia('(pointer: coarse)').matches;
/**
 * A phone or tablet held sideways (user, 2026-12-05: "in the mobile horizontal I want to see VU and pod and loudness"
 * … "the logo and the setting"): the small view with the POD-22 under the meters and the footer bar (the WBSps.ca
 * logo, the settings cog), never the tiny one (css/components/small.css, html.xtm-land).
 */
const landFits = () => !POPOUT && coarse() && window.innerWidth > window.innerHeight
  && Math.min(window.innerWidth, window.innerHeight) < 1100;
const tinyFits = () => !POPOUT && !landFits() && window.innerHeight < TINY_H;
/**
 * A small screen, a phone or a tablet, or a short window (user, 2026-12-05, a 1734 × 470 window: "when this small like
 * on an iphone or tablet I want the VU and the loudness only"): the meter bridge and the loudness scope, nothing else
 * (css/components/small.css). Under 600 px tall, or a touch screen whose short side is under 1100 px.
 */
const SMALL_H = 600, SMALL_TOUCH = 1100;
const smallFits = () => !POPOUT && !tinyFits() && (window.innerHeight < SMALL_H
  || (coarse() && Math.min(window.innerWidth, window.innerHeight) < SMALL_TOUCH));
/** APK.audio's layout (index.html, html.xtm-apk-layout): two racks, nothing else, in any theme */
const apkTheme = () => !POPOUT && document.documentElement.classList.contains('xtm-apk-layout');
/** two racks showing (quadrants, or APK.audio): Shift + click puts a view in the second */
/** A LEITCH address: its domains, or the LEITCH look named in the link. */
const leitchSite = () => /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname) || (window as { xtmLinkSkin?: () => string }).xtmLinkSkin?.() === 'leitch';
const twoRacks = () => document.documentElement.classList.contains('xtm-quad') || document.documentElement.classList.contains('xtm-apk');
const QUAD_MIN_W = 2400;
const QUAD_SHORT_MIN_W = 1600;
const QUAD_B_KEY = 'xtm.quad.b.v1';
/** quadrants: what the top right shows (LOUDNESS unless another view is picked at its side panel) */
const QUAD_L_KEY = 'xtm.quad.l.v1';
let bridgeAspect = 0; // (bridge + POD-22 height) / width, measured at full width
function quadFits(): boolean {
  if (POPOUT) return false;
  const W = window.innerWidth, H = window.innerHeight;
  if (W < QUAD_SHORT_MIN_W) return false;
  measureBridge();
  // a window over two monitors: always quadrants, split at the seam (meters never across it)
  if (monitorSeam() !== null) return true;
  return bridgeAspect > 0 && (W >= QUAD_MIN_W || W * bridgeAspect > H / 2);
}

/**
 * The meters' column in quadrants: half the width, narrower in a short window so the meters take at most 40% of
 * the height and the racks (their modules taller) the rest (user, 2026-12-04: "bigger taller modules").
 */
function quadColumns(): void {
  const stack = document.querySelector<HTMLElement>('.meter-stack');
  if (!stack) return;
  measureBridge();
  const W = window.innerWidth, H = window.innerHeight;
  const split = monitorSeam() ?? W / 2;
  // the meters and the POD-22 keep their aspect (bridgeAspect); the 5.1 strip under them takes STRIP more
  const auto = bridgeAspect > 0 ? bridgeAspect + STRIP : 0;
  let w = auto > 0 ? Math.min(split, (0.4 * H) / auto) : split;
  // the sashes (user, 2026-12-05: "a sash between so the user can make the space of meter to loudness", "all these
  // should be sashable"): each a share of the window, kept per browser; a double-click goes back to automatic
  const f = sashShare('w'), g = sashShare('h');
  if (f !== null) w = Math.max(SASH_MIN_W, Math.min(W - SASH_MIN_LOUD, f * W));
  let top = auto > 0 ? Math.min(w * auto, 0.75 * H) : 0;
  if (g !== null) top = Math.max(SASH_MIN_TOP, Math.min(0.85 * H, g * H));
  // automatic: the racks' row only as tall as a rack of ten at the width it has, the top grows into the rest; no
  // empty panel under the modules (user, 2026-12-05: "spaces and free spaces is acordioned in the middle")
  else if (auto > 0) {
    const need = Math.ceil(REF_H * Math.min(split, W - split) / (PER_RACK * REF_W) * 0.999) + 2;
    top = Math.max(top, Math.min(0.85 * H, (stack.clientHeight || H) - need));
  }
  // the meters and the POD-22 always whole in the top: narrower when the top is shorter than they are
  if (bridgeAspect > 0 && top) w = Math.min(w, top / bridgeAspect);
  stack.style.setProperty('--quad-split', `${Math.floor(split)}px`);
  stack.style.setProperty('--quad-mw', `${Math.floor(w)}px`);
  // the grid's first two columns: up to the nearer of the meters' edge and the racks' split, then the gap to the other
  const mw = Math.floor(w), sp = Math.floor(split);
  stack.style.setProperty('--quad-c1', `${Math.min(mw, sp)}px`);
  stack.style.setProperty('--quad-c2', `${Math.abs(mw - sp)}px`);
  document.documentElement.classList.toggle('xtm-quad-wide', mw > sp);
  if (top) stack.style.setProperty('--quad-top', `${Math.floor(top)}px`);
}

/** The 5.1 strip's height for the meters' width, when the sashes are automatic */
const STRIP = 0.15;
const SASH_KEYS = { w: 'xtm.quad.sash.v1', h: 'xtm.quad.sash-h.v1' } as const;
const SASH_MIN_W = 320; // the meters' narrowest
const SASH_MIN_LOUD = 240; // the loudness's narrowest
const SASH_MIN_TOP = 120; // the top's shortest
function sashShare(k: 'w' | 'h'): number | null {
  try { const v = localStorage.getItem(SASH_KEYS[k]); const f = v === null ? NaN : +v; return f > 0 && f < 1 ? f : null; } catch { return null; }
}

/**
 * The sashes in quadrants: the upright one between the meters and the loudness (the meters' width), the level one
 * under the top half (its height: the meters and the POD-22 stay whole, the 5.1 strip and the loudness take the
 * rest, the racks what is left below). Drag to move, double-click: automatic.
 */
function initQuadSash(): void {
  const stack = document.querySelector<HTMLElement>('.meter-stack');
  if (!stack || stack.querySelector('.quad-sash')) return;
  const make = (k: 'w' | 'h', title: string) => {
    const sash = document.createElement('div');
    sash.className = `quad-sash quad-sash-${k}`;
    sash.title = title;
    stack.appendChild(sash);
    sash.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sash.setPointerCapture(e.pointerId);
      sash.classList.add('dragging');
      const box = stack.getBoundingClientRect();
      const move = (ev: PointerEvent) => {
        const v = k === 'w' ? (ev.clientX - box.left) / window.innerWidth : (ev.clientY - box.top) / window.innerHeight;
        try { localStorage.setItem(SASH_KEYS[k], String(Math.min(0.99, Math.max(0.01, v)))); } catch { /* storage blocked */ }
        quadColumns();
      };
      const up = () => {
        sash.classList.remove('dragging');
        sash.removeEventListener('pointermove', move);
        sash.removeEventListener('pointerup', up);
        sash.removeEventListener('pointercancel', up);
        window.dispatchEvent(new Event('resize')); // the loudness and the racks fit their new room
      };
      sash.addEventListener('pointermove', move);
      sash.addEventListener('pointerup', up);
      sash.addEventListener('pointercancel', up);
    });
    sash.addEventListener('dblclick', () => {
      try { localStorage.removeItem(SASH_KEYS[k]); } catch { /* storage blocked */ }
      quadColumns();
      window.dispatchEvent(new Event('resize'));
    });
  };
  make('w', 'Drag: meters ↔ loudness · double-click: automatic');
  make('h', 'Drag: meters and loudness ↕ buckets · double-click: automatic');
}

/** The bridge's height for its width (the XTM and the POD-22 scale with their width), once they are drawn */
function measureBridge(): void {
  // the meters and the POD-22 itself (#pod22Stage), not its row: in quadrants the row also holds the 5.1 strip
  const vis = document.getElementById('visualizerStage'), pod = document.getElementById('pod22Stage');
  const w = vis?.offsetWidth ?? 0, h = (vis?.offsetHeight ?? 0) + (pod?.offsetHeight ?? 0);
  if (w > 0 && (vis?.offsetHeight ?? 0) > 40) bridgeAspect = h / w;
}

/**
 * The meter's MODE key (every face; the vintage face's AC lamp too) steps the racks (user, 2026-12-06: "mode should
 * change the racks"): the next view in the footer's order (GROUPS), round to the first; `dir` -1 the one before.
 */
let stepRack: (dir: 1 | -1) => void = () => {};
export const nextRack = (dir: 1 | -1 = 1): void => stepRack(dir);

export function initLowerUnitSwitcher(): void {
  // the video buckets' keys and stages first: the menus are built from the keys below
  initVideoBuckets();
  warmOnIntent(); // a view's code fetched when the pointer is on its key (#100)
  const menu = document.getElementById('footerViewMenu');
  const trigger = document.getElementById('btnOpenSettings');
  const currentName = document.getElementById('footerViewCurrentName');
  // the views' buttons, and a button per extra tab of a view's racks ("routing 2": ten modules to a
  // rack, the rest spill to another tab; rack-ratio.ts)
  const all = () => Array.from(document.querySelectorAll<HTMLElement>('#footerViewMenu [data-view]'));
  let currentMode: LowerUnitMode = 'loudness';
  let currentPage = 0;
  // quadrants: the left rack (the last view that was not loudness) and the right one (kept per browser)
  let rackA: LowerUnitMode = 'routing', pageA = 0;
  /** a side panel's pick under way: its rack only (alone, below) */
  let sideAlone = false;
  /** what each rack showed before (a view closed: CLOSE / Esc on the schematic) */
  let preSettings: [LowerUnitMode, number] = ['loudness', 0];
  let wasA: [LowerUnitMode, number] = ['routing', 0], wasB: [LowerUnitMode, number] = ['monitoring', 0];
  let rackB: LowerUnitMode = (() => { try { const v = localStorage.getItem(QUAD_B_KEY) as LowerUnitMode | null; return v && MODES.includes(v) ? v : 'monitoring'; } catch { return 'monitoring'; } })();
  let pageB = 0;
  /** the CONSOLE's bank on screen (0: channels 1-8), and a bank just picked on a rack that is not the view asked (the
   *  second rack, a CHANNELS module, a bank key): it leads the next setMode */
  let consoleBank = 0;
  let bankLead: number | null = null;
  const leadIf = (v: LowerUnitMode, p: number) => { if (CONSOLE_BANKED.includes(v)) bankLead = pageBank(v, p); };
  // quadrants: the top right, the loudness's place, with its own side panel (user, 2026-12-07: "this quad view... needs
  // the selector on the loudness"): LOUDNESS, or any view picked there
  let rackL: LowerUnitMode = (() => { try { const v = localStorage.getItem(QUAD_L_KEY) as LowerUnitMode | null; return v && MODES.includes(v) && v !== 'settings' ? v : 'loudness'; } catch { return 'loudness'; } })();
  let pageL = 0;
  /**
   * APK.audio over more than one monitor (user, 2026-12-06: "this should repeat every monitor width", "every monitor
   * width should detect a start so there are no half modules"): each monitor its own pair of racks and side panels,
   * starting at its own left edge. The first monitor is rack A over rack B; each one after takes a pair of its own,
   * first filled in this order with what the monitors before it do not show (user, 2026-12-06: "dual racks should fill
   * MIXER FIRST with routers, then filters and dynamics, then intercom and monitors").
   */
  type Slot = [LowerUnitMode, number];
  const FILL: [LowerUnitMode, LowerUnitMode][] = [['faders', 'fadersroute'], ['filters', 'compressor'], ['coms', 'monitoring']];
  const extra: { a: Slot; b: Slot }[] = [];
  let segs = 1;
  type Row = 'a' | 'b' | 'l';
  const slotOf = (seg: number, row: Row): Slot => seg === 0 ? (row === 'a' ? [rackA, pageA] : row === 'b' ? [rackB, pageB] : [rackL, pageL]) : extra[seg - 1]![row === 'l' ? 'a' : row];
  const setSlot = (seg: number, row: 'a' | 'b', v: Slot) => {
    if (seg === 0) { if (row === 'a') [rackA, pageA] = v; else [rackB, pageB] = v; } else extra[seg - 1]![row] = v;
  };
  /** the monitors' pairs: as many as the window covers, a new one filled from FILL */
  const fillSegments = (n: number) => {
    extra.length = Math.min(extra.length, n - 1);
    while (extra.length < n - 1) {
      const used = new Set<LowerUnitMode>([rackA, rackB, ...extra.flatMap((x) => [x.a[0], x.b[0]])]);
      const pair = FILL.find(([x, y]) => !used.has(x) && !used.has(y))
        ?? [...FILL.flat(), ...FILLABLE].filter((m) => m !== 'loudness' && m !== 'settings' && !used.has(m)).slice(0, 2) as [LowerUnitMode, LowerUnitMode];
      extra.push({ a: [pair[0], 0], b: [pair[1] ?? pair[0], 0] });
    }
  };
  /** a view put on a monitor's rack: where it showed before takes what this rack showed (one view shows once) */
  const place = (seg: number, row: 'a' | 'b', v: Slot) => {
    const old = slotOf(seg, row);
    for (let k = 0; k < segs; k++) for (const r of ['a', 'b'] as const) {
      if ((k !== seg || r !== row) && slotOf(k, r)[0] === v[0]) setSlot(k, r, old);
    }
    setSlot(seg, row, v);
  };
  const pageOf = (b: HTMLElement) => +(b.dataset.page || 0);
  /** the SETTINGS tab last shown: the gear opens it there */
  let setTab = 0;
  // a tab's address is its name (user, 2026-12-12: "discovery 11 should be ST2138 in the URL"): the first group on it,
  // its standards body dropped, a number joined on (SMPTE ST 2138 → ST2138, NMOS IS-12 → IS-12, NTP 2 → NTP2); a tab
  // with no name of its own keeps its number (#routing-2)
  const tabSlug = (name: string) => (name.split(' · ')[0] ?? '').trim().replace(/^(SMPTE|NMOS)\s+/i, '').replace(/\s+(?=\d)/g, '')
    .replace(/\s+/g, '-').replace(/[^A-Za-z0-9.-]/g, '');
  const tabKey = (v: string, p: number) => menu?.querySelector<HTMLElement>(`[data-view="${v}"][data-page="${p}"]`) ?? null;
  const tabId = (v: LowerUnitMode, p: number): string => {
    const name = tabKey(v, p)?.querySelector('.footer-view-name')?.textContent ?? '';
    const base = menu?.querySelector(`[data-view="${v}"]:not([data-page]) .footer-view-name`)?.textContent ?? v;
    const slug = tabSlug(name);
    return slug && !/^\d/.test(slug) && slug.toUpperCase() !== tabSlug(`${base} ${p + 1}`).toUpperCase() ? slug : String(p + 1);
  };
  /** an address's tab (a number, or a name as tabId writes it): its page, or null while the view's tabs are not laid out */
  const tabPage = (v: string, id: string): number | null => {
    if (!id) return 0;
    if (/^\d+$/.test(id)) return Math.max(0, +id - 1);
    const k = [...(menu?.querySelectorAll<HTMLElement>(`[data-view="${v}"][data-page]`) ?? [])]
      .find((x) => tabSlug(x.querySelector('.footer-view-name')?.textContent ?? '').toUpperCase() === id.toUpperCase());
    return k ? pageOf(k) : null;
  };
  /** tabs the address names that have no key yet (the view lays its tabs out once shown): found in rack-pages */
  const tabPending: Partial<Record<'main' | 'a' | 'b' | 'l', [string, string]>> = {};
  // FADER ROUTE and FADERS stacked: the channel banks as keys on the bar, beside the view's name (user, 2026-12-10: "when
  // this pair of modules are stacked, the footer should show the channel banks 1-8 as buttons"), the bank on screen lit
  const banksEl = document.createElement('div');
  banksEl.className = 'footer-banks';
  banksEl.hidden = true;
  banksEl.setAttribute('role', 'group');
  banksEl.setAttribute('aria-label', 'Console channel banks');
  // 16 banks since the console is 128 wide (#146): BACK · the bank(s) on screen · NEXT, a click on the bank gives the
  // list of all of them (setting-rings), not 16 keys on the bar
  banksEl.innerHTML = '<button type="button" class="footer-view-btn footer-bank-key" data-bank-step="-1" title="BACK: the bank before">BACK</button>'
    + '<button type="button" class="footer-view-btn footer-bank-key active" data-bank-pick aria-haspopup="listbox" title="CHANNELS: the bank on screen; click for the list"><span class="footer-view-led lit-green"></span><span class="footer-bank-on">1-8</span></button>'
    + '<button type="button" class="footer-view-btn footer-bank-key" data-bank-step="1" title="NEXT: the bank after">NEXT</button>';
  trigger?.after(banksEl);
  /** the banks lit on the bar: every bank on the console's tab (a tall rack may hold two) */
  let litBanks: number[] = [0];
  const showLit = (lit: number[]) => {
    litBanks = lit.length ? lit : [0];
    const t = litBanks.map(bankKeyLabel).join(' · ');
    const on = banksEl.querySelector<HTMLElement>('.footer-bank-on');
    if (on && on.textContent !== t) on.textContent = t;
  };
  const goBank = (b: number) => {
    showLit([b]); // the bank lit at once, the banking after that paint (#75)
    switchSoon('bank', () => bankTo(b));
  };
  banksEl.addEventListener('click', (e) => {
    const k = (e.target as Element).closest<HTMLElement>('[data-bank-step], [data-bank-pick]');
    if (!k) return;
    e.preventDefault(); e.stopPropagation();
    if (k.dataset.bankStep) {
      const dir = +k.dataset.bankStep;
      const from = dir > 0 ? litBanks[litBanks.length - 1]! : litBanks[0]!;
      goBank((from + dir + BANKS) % BANKS);
      return;
    }
    openDotMenu(k, Array.from({ length: BANKS }, (_, b) => ({ value: String(b), label: bankKeyLabel(b), title: `CHANNELS ${bankLabel(b)}: both console buckets to this bank` })),
      String(litBanks[0]), (v) => goBank(+v), banksEl, 'Console channel banks');
  });
  window.addEventListener('xtm-bank-names', () => showLit(litBanks)); // a bank renamed on an M470B
  function paintBanks(show: boolean): void {
    const was = banksEl.hidden;
    banksEl.hidden = !show;
    showLit(show ? Array.from({ length: BANKS }, (_, b) => b).filter((b) => bankPage(rackA, b) === pageA) : [consoleBank]);
    if (was !== banksEl.hidden && bar) fitSoon(); // the bar's row changed width
  }
  const groups = menu ? groupMenu(menu) : [];
  if (menu) groups.push(findGroup(menu));
  // NMOS's and CONTROL's keys there from the start (the DISCOVERY bay lays its tabs out only once shown): each as the
  // discovery key's look, opening the bay at its tab; the bay's own keys take their place (rack-pages)
  const dvKey = menu?.querySelector<HTMLElement>('[data-view="discovery"]:not([data-page])');
  for (const [grp, tabs] of DV_TAB_GROUPS) {
    const list = menu?.querySelector<HTMLElement>(`.fv-group[data-group="${grp}"] .fv-group-list`);
    if (dvKey && list) for (const t of tabs) {
      const b = dvKey.cloneNode(true) as HTMLElement;
      b.removeAttribute('id'); delete b.dataset.view; b.dataset.nmos = t; b.classList.remove('active', 'on');
      const nm = b.querySelector('.footer-view-name'); if (nm) nm.textContent = t;
      titleDvTab(b, t);
      list.append(b);
    }
  }
  const openGroup = (g: HTMLElement | null) => groups.forEach((x) => {
    const on = x === g && !x.classList.contains('open');
    x.classList.toggle('open', on);
    x.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', on ? 'true' : 'false');
  });
  // a group's key (product review 2.3, Maya and Elena: a key that renamed itself and moved on under them): the first
  // press after another group returns to the view last open in this one (kept per browser); pressed while that view
  // shows, its list opens; only a press while the list shows steps on to the next view or tab, round (user, 2026-12-05:
  // "pushing these footer buttons over and over should cycle"), the list staying open with it lit (Shift: the
  // right-hand rack in quadrants)
  const LAST_KEY = 'xtm.group.last.v1';
  const lastIn: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(LAST_KEY) || '{}'); } catch { return {}; } })();
  const remember = (g: HTMLElement, k: HTMLElement) => {
    const grp = g.dataset.group ?? '', v = `${k.dataset.view}:${pageOf(k)}`;
    if (!grp || lastIn[grp] === v) return;
    lastIn[grp] = v;
    try { localStorage.setItem(LAST_KEY, JSON.stringify(lastIn)); } catch {}
  };
  /** the key of the view last open in a group (its tab, else the view's first tab), if it is still in the group */
  const lastKey = (g: HTMLElement, keys: HTMLElement[]) => {
    const [v, p = '0'] = (lastIn[g.dataset.group ?? ''] ?? '').split(':');
    return keys.find((k) => k.dataset.view === v && pageOf(k) === +p) ?? keys.find((k) => k.dataset.view === v);
  };
  menu?.querySelectorAll<HTMLElement>('[data-nmos]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    tabWanted = b.dataset.nmos!; openGroup(null); switchSoon('view', () => setMode('discovery', 0));
  }));
  groups.forEach((g) => g.querySelector('.fv-group-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    // (the keys of DISCOVERY's tabs in NMOS and CONTROL, [data-nmos], are in its turn too: user, 2026-12-13: "when toggling this list it
    // skips all the nmos")
    const keys = Array.from(g.querySelectorAll<HTMLElement>('.fv-group-list :is([data-view], [data-nmos])'));
    // TURRETS before the INTERCOM was ever laid out: open it, at its first tab of announcers once it has them (rack-pages)
    // (and PANELS: its tab of M7880 line panels)
    if (!keys.length && (g.dataset.group === 'TURRETS' || g.dataset.group === 'PANELS')) { tabWanted = g.dataset.group; switchSoon('view', () => setMode('coms', 0)); return; }
    // NMOS before the DISCOVERY bay was laid out: open it, at its first NMOS tab once it has them (rack-pages)
    // (and CONTROL: its EMBER+, SNMP, SMPTE ST 2138 tabs)
    if (!keys.some((k) => k.dataset.view) && DV_TAB_GROUPS.has(g.dataset.group ?? '')) { tabWanted = g.dataset.group!; switchSoon('view', () => setMode('discovery', 0)); return; }
    if (!keys.length) { openGroup(g); return; } // PANELS: windows, not views: the key opens its list
    // DOCUMENTATION: the schematic's sheets are its pages. Pushed while it shows: the next sheet, round; from another
    // view: the schematic at the sheet last shown (user, 2026-12-13: "each push of the DOCUMENTATION button goes to the
    // next page"). Before the APK pair: the schematic is a window over both racks, not a rack's view.
    if (g.dataset.group === 'DOCUMENTATION') {
      openGroup(null);
      // (either rack may hold it: it is a window over both; the rack's mode, not the stage's style, which follows a frame later)
      if (currentMode === 'schematic' || (twoRacks() && rackB === 'schematic')) { window.dispatchEvent(new CustomEvent('xtm-schematic-next')); return; }
      keepSheet = true;
      keys[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: (e as MouseEvent).shiftKey && twoRacks() }));
      return;
    }
    // PLACEMENT: one map at a time, the one last shown (its list is the M456's top screw: placeList)
    if (g.dataset.group === 'PLACEMENT') {
      const b = (e as MouseEvent).shiftKey && twoRacks();
      // every entry of the drop-up in turn, column by column: the venues, then each picked place and sport (user,
      // 2026-12-09: "placement doesnt cover all the cycles of all the venues")
      const all = Array.from(g.querySelectorAll<HTMLElement>('.fv-cols [data-view], .fv-cols .fv-pick'));
      const showing = b ? rackB : currentMode;
      const picked = (v: string) => { try { return localStorage.getItem(`xtm.${v}.pick`) || ''; } catch { return ''; } };
      const at = all.findIndex((k) => (k.dataset.pickView ? k.dataset.pickView === showing && k.dataset.pick === picked(showing) : k.dataset.view === showing && pageOf(k) === (b ? pageB : currentPage)));
      const next = all.length ? all[at < 0 ? all.findIndex((k) => k.dataset.view === placeNow() || k.dataset.pickView === placeNow()) : (at + 1) % all.length] : undefined;
      if (next && at >= 0 || next && PLACE_VIEWS.includes(showing)) next.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: b }));
      else if (b) { const v = PLACE_VIEWS.includes(rackB) ? placeNext(rackB) : placeNow(); switchSoon('view', () => putB(v, 0)); } else { const v = placeNow(); switchSoon('view', () => setMode(v, 0)); }
      groups.forEach((x) => { x.classList.remove('open'); x.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', 'false'); });
      return;
    }
    // APK.audio's two racks: a group's key routes a pair, its first two views top and bottom; pushed again, the next
    // pair up (user, 2026-12-06: "the bottom buttons route a pair of racks", "push again pushes up to the next set of racks")
    if (apkTheme() && !(e as MouseEvent).shiftKey) {
      const at = (k: HTMLElement): [LowerUnitMode, number] => [k.dataset.view as LowerUnitMode, pageOf(k)];
      // (one view cannot be in both racks: the bottom is the next key of another view; past the end, the top steps on alone)
      const n = keys.length, idx = (v: string, p: number) => keys.findIndex((k) => k.dataset.view === v && pageOf(k) === p);
      const top = idx(rackA, pageA), bot = idx(rackB, pageB);
      const i = top < 0 ? 0 : bot > top ? (bot + 1) % n : (top + 1) % n;
      const [va, pa] = at(keys[i]!);
      for (let d = 1; d < n; d++) {
        const k = keys[(i + d) % n]!;
        if (k.dataset.view === va && pageOf(k) !== pa + 1) continue; // the same view only as its next tab (both racks)
        [rackB, pageB] = at(k);
        try { localStorage.setItem(QUAD_B_KEY, rackB); } catch {}
        break;
      }
      wantPage = pa;
      userSwitch++; try { setMode(va, pa, false); } finally { userSwitch--; }
      groups.forEach((x) => { x.classList.toggle('open', x === g); x.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', x === g ? 'true' : 'false'); });
      return;
    }
    const b = (e as MouseEvent).shiftKey && twoRacks();
    const on = g.querySelector<HTMLElement>(b ? '.footer-view-btn.active-b[data-view]' : '.footer-view-btn.active[data-view], .fv-group-list .active[data-nmos]');
    const open = g.classList.contains('open');
    // another group's view showing: back to this group's last, the list shut
    if (!on) { (lastKey(g, keys) ?? keys[0]!).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: b })); return; }
    // this group's view showing: its list opens (a group of one view has nothing to step to)
    if (!open) { if (keys.length > 1) openGroup(g); return; }
    keys[(keys.indexOf(on) + 1) % keys.length]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: b }));
    // the list stays open: after the switch, which shuts the lists (the switch runs after the click's paint, #75)
    switchSoon('then', () => groups.forEach((x) => { x.classList.toggle('open', x === g); x.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', x === g ? 'true' : 'false'); }));
  }));
  document.addEventListener('click', (e) => { if (!groups.some((g) => g.contains(e.target as Node))) groups.forEach((g) => g.classList.remove('open')); });
  // Escape shuts the lists; focus in a list it shut (or lost to the page) goes back to that list's group key (#173)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const at = document.activeElement;
    for (const g of groups) {
      if (!g.classList.contains('open')) continue;
      g.classList.remove('open');
      const k = g.querySelector<HTMLElement>('.fv-group-btn');
      k?.setAttribute('aria-expanded', 'false');
      if (k && (!at || at === document.body || (g.contains(at) && at !== k))) k.focus();
    }
  });

  // Settings cog opens a drop-up menu: The Rack's views, then Settings.
  const isOpen = () => !!menu?.classList.contains('open');
  const setOpen = (open: boolean) => {
    // a page above the footer bar (footer-bar.css)
    // (read only to open: each switch closes the menu, and a read there was a forced layout in each switch, #86)
    const footTop = open ? document.getElementById('drawerToggleLeft')?.parentElement?.getBoundingClientRect().top : undefined;
    if (open && footTop) menu?.style.setProperty('--fv-page-bottom', `${Math.max(0, window.innerHeight - footTop)}px`);
    menu?.classList.toggle('open', open);
    // four columns; five when four stand more than half the room above the bar (user, 2026-12-10: "should be 4
    // columns", "5 if needed", "shorter")
    if (open && menu && !menu.classList.contains('inline')) {
      menu.classList.remove('fv-5');
      if (menu.scrollHeight > (footTop ?? window.innerHeight) * 0.5) menu.classList.add('fv-5');
    }
    // the cog's page opened: FIND takes the typing (not on a touch screen: no keyboard popping up unasked)
    if (open && !coarse()) requestAnimationFrame(() => menu?.querySelector<HTMLInputElement>('.fv-find-box')?.focus());
    trigger?.classList.toggle('menu-open', open);
    trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  // Room on the bar: the views sit in it as a row (and the cog is Settings); otherwise the
  // cog opens them as a drop-up.
  const left = document.getElementById('drawerToggleLeft');
  const bar = left?.parentElement as HTMLElement | null;
  const isInline = () => !!menu?.classList.contains('inline');
  // what the bar's fit depends on: the same as last time, nothing to do (#66, a trace 2026-12-11: fitted again on every
  // view switch and every rack's tab count, each fit a few layouts of the whole page)
  let barSig = '', barW = -1;
  // how the last fit came out, and the names the keys could say then
  let barHow: 'inline' | 'wrap' | 'drop' = 'drop', barNames = new Set<string>();
  const fit = () => {
    if (!menu || !left || !bar) return;
    const de = document.documentElement;
    // the bar's own keys (not the view each says it has open: the keys are one fixed width, sizeKeys) …
    const sig = [barW, innerWidth, innerHeight, devicePixelRatio, document.body.className, de.className, de.lang,
      ...Array.from(menu.querySelectorAll(':scope > .fv-group > .fv-group-btn .footer-view-name, :scope > :not(.fv-group)'), (n) => n.textContent)].join('|');
    // … and every name a key can say (its width: the widest, capped)
    const names = new Set(Array.from(menu.querySelectorAll('.fv-group-list [data-view] .footer-view-name'), (n) => n.textContent ?? ''));
    // the same bar, its lists only gaining tabs (a view's first opening: FADERS 2 …): the keys can only be as wide or
    // wider, so a bar that did not hold them on one row still does not; one at the widths' cap stays as it is
    // (#66: the bar fitted again was five layouts of the page in a view's first frame)
    const gained = [...barNames].every((n) => names.has(n));
    if (sig === barSig && (names.size === barNames.size ? gained : gained && (barHow !== 'inline' || keyW.w >= 108))) { barNames = names; return; }
    barSig = sig; barNames = names; barHow = 'inline';
    setOpen(false);
    // measured from one row every time (a wrap left from the last fit would hide the overflow)
    menu.classList.remove('wrap');
    left.classList.remove('views-wrap');
    menu.classList.add('inline');
    left.classList.add('views-inline');
    sizeKeys(groups);
    bar.classList.add('fit-measure');
    // the bar, or the row of views inside it, running over, or a key under the logos (user, 2026-12-07: SCIENCE under
    // Ward-Beck.ca: "science should carriage return this")
    const logos = bar.querySelector<HTMLElement>('.drawer-toggle-right');
    const under = () => {
      // the first logo's own edge, not its box's (a squeezed box let them spill out to its left)
      const edge = Math.min(logos?.getBoundingClientRect().left ?? Infinity, ...[...(logos?.children ?? [])].map((c) => c.getBoundingClientRect().left));
      return groups.some((g) => g.offsetParent && g.getBoundingClientRect().right > edge - 4);
    };
    const over = () => bar.scrollWidth > bar.clientWidth + 1 || menu.scrollWidth > menu.clientWidth + 1 || under();
    let tight = over();
    bar.classList.remove('fit-measure');
    tight ||= over(); // and as the bar lays it out (its neighbours may squeeze the row)
    if (!tight) return;
    barHow = 'wrap';
    // too many for one row: spill them out over two rows on the bar (user, 2026-12-04: "spill this out"), the
    // drop-up only when two rows will not hold them
    menu.classList.add('wrap');
    left.classList.add('views-wrap');
    // two rows: the top-level names only, no line under them (user, 2026-12-10: "double rows... just the top level
    // stuff", "no subs"), so the keys are as narrow as their names; FIND an icon down the left edge (XTM#169)
    sizeKeys(groups, true, true);
    const btn = menu.querySelector<HTMLElement>('.fv-group:not(.fv-find) > .fv-group-btn'); // a key of a row (FIND spans both)
    const rows = () => (btn ? Math.round(menu.offsetHeight / (btn.offsetHeight + 2)) : 99);
    // still over two rows: the keys' letters tighter before they go into the drop-up
    menu.classList.remove('tight');
    if (rows() > 2 || over()) menu.classList.add('tight');
    if (rows() > 2 || over()) {
      barHow = 'drop';
      menu.classList.remove('tight');
      menu.classList.remove('inline', 'wrap');
      left.classList.remove('views-inline', 'views-wrap');
      sizeKeys(groups, false);
    }
  };
  // one fit a frame, however many asked for it (every view's rack-pages at launch asked one each)
  let fitRaf = 0;
  const fitSoon = () => { if (!fitRaf) fitRaf = requestAnimationFrame(() => { fitRaf = 0; fit(); }); };
  trigger?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    // SETTINGS is racks of tabs (CONSOLE, TAP, METERS, MEMORY: src/app/settings-modules.ts): the gear opens it at the
    // tab last shown; pushed again, the next tab, round, as a group's key steps its views (user, 2026-12-13: only one
    // page could be reached). ✕ CLOSE or Esc goes back. Its tabs show on the bar while it shows (footer-bar.css).
    // (a bar of drop-ups: the drop-up stays open on the next tab, its tabs listed to pick any)
    const tabs = Array.from(menu?.querySelectorAll<HTMLElement>('[data-view="settings"]') ?? []);
    if (currentMode === 'settings') {
      if (tabs.length > 1) {
        const at = tabs.findIndex((k) => pageOf(k) === currentPage);
        setTab = pageOf(tabs[(at + 1) % tabs.length]!);
        setMode('settings', setTab);
      }
      if (!isInline()) requestAnimationFrame(() => setOpen(true));
    } else if (isInline()) setMode('settings', setTab < tabs.length ? setTab : 0);
    else setOpen(!isOpen());
  });
  // Settings is its own page: its cards leave the footer drawer for The Rack, so only
  // one page shows at a time and the footer bar stays put.
  const drawerEl = document.getElementById('auxDrawer') as HTMLElement | null;
  const settingsStage = document.getElementById('settingsStage');
  const drawerGrid = drawerEl?.querySelector(':scope > .drawer-grid');
  if (settingsStage && drawerGrid) settingsStage.appendChild(drawerGrid);
  // a close at its top right, and Esc (user, 2026-12-09: "settings needs a close or esc in top right corner"): back to
  // what showed before it
  if (settingsStage) {
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'settings-close', title: 'Close (Esc)', textContent: '✕' });
    x.setAttribute('aria-label', 'Close the settings');
    // in the FIND module of the settings racks when there is one; none now (user, 2026-12-13, on FIND: "this is not
    // needed"): then no key and no search here, Esc and the gear still close
    const findHome = settingsStage.querySelector<HTMLElement>('.set-find-home');
    if (findHome) findHome.prepend(x);
    // FIND at the head of the page, always, whatever the footer's rows (product review S6, XTM#55: on two rows the
    // bar hides its FIND, the owner's rule): the same search over the same keys, a hit opens its view
    if (menu && findHome) {
      const sf = makeFind(menu, () => {});
      sf.className = 'settings-find';
      x.after(sf);
    }
    const shut = () => { if (currentMode === 'settings') setMode(...preSettings); };
    x.addEventListener('click', shut);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || currentMode !== 'settings' || e.defaultPrevented) return;
      if ((e.target as HTMLElement).closest?.('input, textarea, select')) return;
      shut();
    });
  }
  document.addEventListener('click', (e) => {
    const t = e.target as Node;
    if (isOpen() && !menu?.contains(t) && !trigger?.contains(t)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { setOpen(false); trigger?.focus(); }
  });

  // the tab asked for (a click, the address), kept while a rack still building has fewer tabs (user, 2026-12-05: "Data 1
  // should be a different page than data 2": #data-2 opened DATA, its rack had one tab until the visualizers mounted)
  let wantPage = 0;
  /** the bottom rack named by the address (b=): a paired view does not replace it on the way in */
  let bFromAddress = false;
  /** the console being banked (a CHANNELS module, a bank key): its racks stay as they are, no partner opened under the
   *  one on top (the CONSOLE EQ under the FADER ROUTE keeps its place) */
  let banking = false;
  /** setMode running (a fit inside it can tell of new tabs: rack-pages, below; the show's own fit says shown) */
  let settingMode = 0;
  /** the address setMode wants, not written yet (writeAddress) */
  let addrDue: string | null = null;
  let addrTimer = 0;
  /** the browser's address when the burst's write was asked for (writeAddress) */
  let addrFrom = '';
  /** a switch the user asked for is running (a footer key, a side panel's pick): its new view gets a history entry */
  let userSwitch = 0;
  /** the burst's address names another view than the browser's, and the user picked it: pushState, not replaceState */
  let addrPush = false;
  /** the view an address names (#routing-2+b=…/wbs-ca: routing) */
  const viewOf = (h: string) => h.slice(1).split('/')[0]!.split('+')[0]!.split('-')[0]!;
  /** the browser has requestIdleCallback (Safari before 18 has not: a 250 ms timer then) */
  const idle = typeof requestIdleCallback === 'function';
  /** the address as the switcher has it: the one still to be written, else the browser's */
  const hashNow = () => addrDue ?? location.hash;
  /**
   * Writes the address that the switches of a burst asked for, one time, when the page is idle (at most 250 ms after),
   * and then tells the modules that read it (xtm-address).
   *
   * Why: #86 (a trace 2026-12-12): history.replaceState in each switch was 781 ms of self time in 68 s, a same-document
   * navigation each time. The last address of a burst is the only one that a refresh or a link needs.
   */
  const writeAddress = () => {
    if (addrTimer) { if (idle) cancelIdleCallback(addrTimer); else clearTimeout(addrTimer); addrTimer = 0; }
    const picked = addrPush;
    addrPush = false;
    if (addrDue === null) return;
    const want = addrDue;
    addrDue = null;
    // an address typed or followed since the burst began wins: its hashchange, still queued, opens it (#…/apk typed
    // while INTERCOM was building went back to INTERCOM, 2026-12-13)
    if (location.hash !== addrFrom) return;
    // a view the user picked is a step that Back returns from (#171); its pages and banks, and the switcher's own
    // writes (the launch, an address followed, a theme), replace
    const push = picked && viewOf(want) !== viewOf(location.hash);
    if (location.hash !== want) history[push ? 'pushState' : 'replaceState'](null, '', `${location.pathname}${location.search}${want}`);
    window.dispatchEvent(new Event('xtm-address'));
  };
  /** Keeps the address to write and asks for one idle write. Why: see writeAddress. */
  const addressSoon = (want: string) => {
    addrDue = want;
    if (userSwitch && viewOf(want) !== viewOf(addrTimer ? addrFrom : location.hash)) addrPush = true;
    if (addrTimer) return;
    addrFrom = location.hash;
    addrTimer = idle ? requestIdleCallback(writeAddress, { timeout: 250 }) : window.setTimeout(writeAddress, 250);
  };
  // a page that goes (a refresh, a closed tab) keeps the last view in its address
  window.addEventListener('pagehide', writeAddress);
  /** the switches that clicks asked for, by kind ('view', 'bank', 'then'), run after the click's paint (switchSoon) */
  const due = new Map<string, () => void>();
  let dueCancel: (() => void) | null = null;
  /** Runs the switches that clicks asked for, in the order asked. Why: see switchSoon. */
  const flushSwitch = () => {
    dueCancel?.(); dueCancel = null;
    const jobs = [...due.values()];
    due.clear();
    for (const job of jobs) job();
  };
  /**
   * Runs a click's switch after the click's key is painted lit.
   * Why: #75: INP 302 ms, 289 ms of it presentation delay: the rack switch ran in the click's frame.
   * A later click of the same kind before that paint replaces it (the last wins); 'then' jobs (a list kept open
   * after the switch) run after the switch.
   */
  const switchSoon = (kind: string, go0: () => void) => {
    // a view switch is the user's: its address is a history entry (#171)
    const go = kind === 'view' ? () => { userSwitch++; try { go0(); } finally { userSwitch--; } } : go0;
    if (kind === 'then') { if (!dueCancel) { go(); return; } const was = due.get('then'); due.delete('then'); due.set('then', was ? () => { was(); go(); } : go); }
    else { due.delete(kind); due.set(kind, go); const then = due.get('then'); if (then) { due.delete('then'); due.set('then', then); } }
    dueCancel ??= afterPaint(flushSwitch);
  };
  /**
   * Lights a footer key at once, as setMode will light it: the key and its LED, the others of its rack off.
   * Why: #75: the lit key is what the click paints first; setMode after the paint lights all keys again.
   */
  const lightNow = (btn: HTMLElement, b: boolean) => {
    const cls = b ? 'active-b' : 'active';
    for (const k of document.querySelectorAll<HTMLElement>(`#footerViewMenu [data-view].${cls}`)) {
      if (k === btn) continue;
      k.classList.remove(cls);
      if (!b) { k.setAttribute('aria-checked', 'false'); k.querySelector('.footer-view-led')?.classList.remove('lit-green'); }
    }
    btn.classList.add(cls);
    if (!b) { btn.setAttribute('aria-checked', 'true'); btn.querySelector('.footer-view-led')?.classList.add('lit-green'); }
    btn.closest('.fv-group')?.classList.add(b ? 'on-b' : 'on');
  };
  const setMode = (mode: LowerUnitMode, page = 0, asked = true) => {
    settingMode++;
    try { setModeIn(mode, page, asked); } finally { settingMode--; }
    // the view asked by the address is up: the loudness stage hidden at first paint (index.html) is the switcher's again
    document.documentElement.classList.remove('xtm-boot-view');
  };
  const setModeIn = (mode: LowerUnitMode, page = 0, asked = true) => {
    if (mode === 'settings' && currentMode !== 'settings') preSettings = [currentMode, currentPage];
    if (mode === 'settings') setTab = page;
    // SCHEMATIC pressed in a rack: the sheet of what that rack showed (schematic-view.ts SHEET_OF)
    mountView(mode);
    if (mode === 'schematic' && currentMode !== 'schematic' && !keepSheet) window.dispatchEvent(new CustomEvent('xtm-schematic-for', { detail: currentMode }));
    if (mode === 'schematic') keepSheet = false;
    if (PLACE_VIEWS.includes(mode)) { try { localStorage.setItem(PLACE_KEY, mode); } catch {} placementPicked(); }
    if (asked) wantPage = page;
    currentMode = mode;
    currentPage = page;
    // APK.audio (css/themes/apk.css): two racks, one over the other, and nothing else: no meters, no POD-22, no
    // loudness (user, 2026-12-06: "it is 2 racks tall no XTM 4 and No POD 22")
    const apk = apkTheme();
    document.documentElement.classList.toggle('xtm-apk', apk);
    // the loudness a rack like the others when asked for (user, 2026-12-06: "loudness should display in APK mode"); an
    // address naming no view opens the racks as they were
    if (apk && mode === 'loudness' && !hashNow().slice(1).split('/')[0].split('+')[0]) { mode = rackA; page = pageA; currentMode = mode; currentPage = page; }
    const tiny = !apk && tinyFits();
    document.documentElement.classList.toggle('xtm-tiny', tiny);
    const small = !apk && smallFits();
    document.documentElement.classList.toggle('xtm-small', small);
    document.documentElement.classList.toggle('xtm-land', small && landFits());
    // a phone with a rack picked (not the loudness): the meters, the POD-22 and that rack (css/components/small.css)
    // a short desktop window shows no rack at all: too small for one (user, 2026-12-09: "too small to start showing the racks")
    document.documentElement.classList.toggle('xtm-small-rack', small && coarse() && mode !== 'loudness');
    const quad = !apk && !tiny && !small && quadFits();
    document.documentElement.classList.toggle('xtm-quad', quad);
    if (quad) { initQuadSash(); quadColumns(); }
    const two = quad || apk; // two racks: A and B
    // APK.audio four racks high (html.xtm-apk-quad, CTRL + its logo): the first monitor's second pair under its first;
    // three racks high (html.xtm-apk-three, CTRL + its logo, user 2026-12-14: "first 3 racks; then three racks with the
    // XTM meter and the POD-22 shown; then quad"): that pair's top rack only, and the meters over them (xtm-apk-meters)
    const apkQuad = apk && document.documentElement.classList.contains('xtm-apk-quad');
    const three = apk && !apkQuad && document.documentElement.classList.contains('xtm-apk-three');
    const mon = apk ? monitorStarts() : [0];
    const starts = apkQuad || three ? [0, 0] : mon; // (on the first monitor's width, one set of side panels a pair)
    segs = starts.length;
    fillSegments(segs);
    // Like.audio (html.xtm-apk-pod, its logo): the two racks with the POD-22 bars over them
    apkGrid(starts, three, three && document.documentElement.classList.contains('xtm-apk-meters'), apk && !apkQuad && !three && document.documentElement.classList.contains('xtm-apk-pod'));
    const picked = (mode !== 'loudness' || apk) && (mode !== rackA || page !== pageA);
    // Settings is over every rack (user, 2026-12-06: "settings should always be over all racks"): it never becomes rack
    // A or B, so leaving it gives back the racks as they were
    const allOver = mode === 'settings';
    // one rack under the meters: the same side panel at its right end (user, 2026-12-10: "when like this, the side
    // right menu should show up", "it should be the same flow as everything else")
    const side1 = !two && !tiny && !small && !allOver && !POPOUT; // the loudness too (user, 2026-12-11: "the loudness needs the side right menu")
    document.documentElement.classList.toggle('xtm-side1', side1);
    if ((mode !== 'loudness' || apk) && !allOver) { if (mode !== rackA) wasA = [rackA, pageA]; rackA = mode; pageA = page; }
    // quadrants: LOUDNESS asked for goes back to the top right; a view on a rack is not shown there as well
    if (quad && mode === 'loudness' && asked) setL('loudness', 0);
    // APK.audio's two racks: a view picked up top that has a partner opens it underneath, once, and then lets it go,
    // the bottom rack free to be changed (user, 2026-12-06: "just in APK dual rack mode", "if the top pick a paired
    // module the other should open then left to be freely changed"): a transmitters page over what feeds it
    // ("Transmitters ---- repeaters... tx --- tones --- tx LTC GENS"), the faders over their routing and back
    if (apk && asked && picked && !bFromAddress && !sideAlone && !banking) {
      const pv = mode === 'mxl' ? txSource(pageA) : PARTNER[mode] ?? null;
      if (pv && pv !== rackA) { rackB = pv; pageB = 0; }
      // SPROCKETS up top, MAG WRITER below (the swap under puts the first tab up top whichever was picked)
      if (SELF_PAIR.includes(mode)) { rackB = mode; pageB = pageA === 0 ? 1 : 0; }
    }
    // one view on both racks: two tabs of it running on, the stage over both racks (user, 2026-12-06: SPROCKETS and MAG
    // WRITER "both load when dropped up"); any other pairing of a view with itself gives the bottom another view
    if (apk && rackA === rackB && pageB === pageA - 1) [pageA, pageB] = [pageB, pageA];
    const spanned = apk && !allOver && rackA === rackB && pageB === pageA + 1;
    if (rackA === rackB && !spanned) { rackB = rackA === 'routing' ? 'monitoring' : 'routing'; pageB = 0; }
    if (quad && (rackL === rackA || rackL === rackB) && !allOver) setL('loudness', 0);
    // a view picked on the first monitor that another monitor showed: that monitor takes one nobody shows
    if (apk) for (const x of extra) for (const r of ['a', 'b'] as const) {
      const used = new Set<LowerUnitMode>([rackA, rackB, ...extra.flatMap((y) => [y.a, y.b].filter((z) => z !== x[r]).map((z) => z[0]))]);
      if (x[r][0] === rackA || x[r][0] === rackB || (r === 'b' && x.b[0] === x.a[0])) {
        const free = [...FILL.flat(), ...FILLABLE].find((m) => m !== 'loudness' && m !== 'settings' && !used.has(m));
        if (free) x[r] = [free, 0];
      }
    }
    // the CONSOLE stacked as a console's strip runs, top to bottom (user, 2026-12-14: "EQ, compression, routing, then
    // faders"): wherever two or more of these are on racks one over the other, they stand in that order
    if (apk && !allOver) {
      const cols: [number, 'a' | 'b'][][] = apkQuad || three
        ? [[[0, 'a'], [0, 'b'], [1, 'a'], ...(three ? [] : [[1, 'b']] as [number, 'a' | 'b'][])]]
        : Array.from({ length: segs }, (_, k) => [[k, 'a'], [k, 'b']] as [number, 'a' | 'b'][]);
      for (const col of cols) {
        const at = col.filter(([k, r]) => STRIP_ORDER.includes(slotOf(k, r)[0]));
        if (at.length < 2) continue;
        const vs = at.map(([k, r]) => slotOf(k, r)).sort((x, y) => STRIP_ORDER.indexOf(x[0]) - STRIP_ORDER.indexOf(y[0]));
        at.forEach(([k, r], i) => setSlot(k, r, vs[i]!));
      }
      if (mode !== rackA && mode !== 'loudness' && STRIP_ORDER.includes(mode)) { mode = rackA; page = pageA; currentMode = mode; currentPage = page; }
    }
    // the CONSOLE's bank: the one just picked (a rack, a CHANNELS module, a bank key), else the console view asked for;
    // every rack showing FADER ROUTE or FADERS shows it, so the routing always stands over its own faders
    if (bankLead !== null) consoleBank = bankLead;
    else if (CONSOLE_BANKED.includes(mode) && !allOver) consoleBank = pageBank(mode, page);
    bankLead = null;
    const stacked = two && !allOver && CONSOLE_PAIR.includes(rackA) && CONSOLE_PAIR.includes(rackB) && rackA !== rackB;
    if (two && !allOver) {
      if (CONSOLE_BANKED.includes(rackA)) pageA = bankPage(rackA, consoleBank);
      if (CONSOLE_BANKED.includes(rackB)) pageB = bankPage(rackB, consoleBank);
      for (const x of extra) for (const r of ['a', 'b'] as const) if (CONSOLE_BANKED.includes(x[r][0])) x[r] = [x[r][0], bankPage(x[r][0], consoleBank)];
      if (mode === rackA) { page = pageA; currentPage = page; }
    } else if (CONSOLE_BANKED.includes(mode) && !allOver) { page = bankPage(mode, consoleBank); currentPage = page; }
    if (CONSOLE_BANKED.includes(mode)) wantPage = page;
    paintBanks(stacked);
    // FADERS over FADER ROUTE: the route's meter is the channel's, so the fader's goes and the fader stands centred
    // (user, 2026-12-11: "the meter from the fader should hide and the fader should center on the module")
    document.documentElement.classList.toggle('xtm-console-stacked', stacked);
    const buttons = all();
    for (const btn of buttons) {
      const on = btn.dataset.view === mode && pageOf(btn) === page;
      btn.classList.toggle('active', on);
      btn.classList.toggle('active-b', two && btn.dataset.view === rackB && pageOf(btn) === pageB);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
    }
    // a copy of a DISCOVERY tab's key (NMOS's IS-12 / IS-07, CONTROL's EMBER+ …) glows with the tab it opens
    const shownTab = mode === 'discovery' ? buttons.find((k) => k.classList.contains('active'))?.querySelector('.footer-view-name')?.textContent ?? '' : '';
    document.querySelectorAll<HTMLElement>('[data-nmos]').forEach((k) => {
      const on = !!shownTab && k.dataset.nmos === shownTab;
      k.classList.toggle('active', on);
      k.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
    });
    // Each view has its own address (#routing, #receivers …): a refresh or a shared link opens it
    // …followed by the skin (#routing/wbs-ca), so the link reproduces the console
    // …and what is open in it (#filters/mxl/m462: that module's deep settings), kept while the view stays
    const [was, ...parts] = hashNow().slice(1).split('/');
    const hSkin = parts.map(lookOf).find(Boolean) ?? '';
    // right after the view, in the look's place: a SPORTS / PLACES field (#sports/Biathlon: pick.ts) or a module
    // (#filters/m462) is what is open; any other name is a look that does not exist, and goes (#153)
    const opens = (s: string) => mode === 'sports' || mode === 'places' || /^[a-z]+-?\d[\w.-]*$/i.test(s) || /^(sonic|remt)$/i.test(s);
    const open = parts.filter((s, i) => s && !lookOf(s) && (i > 0 || opens(s)));
    let skin = hSkin;
    try { skin = skin || localStorage.getItem('xtm.mode') || ''; } catch {}
    // the skin the site already wears is not said again (user, 2026-12-12: "I'm already on .ca so that is redundant")
    if (skin === HOST_SKIN) skin = '';
    // …and, over two racks, what each shows (user, 2026-12-08: "this URL does not describe this view or bring me back
    // to it"): #loudness+b=data-3/wbs-ca; a= the first rack when the view asked is not it, l= the quadrants' top right
    const at = (v: LowerUnitMode, p: number) => `${v}${p ? `-${tabId(v, p)}` : ''}`;
    const slots = two ? [...(rackA !== mode ? [`a=${at(rackA, pageA)}`] : []), `b=${at(rackB, pageB)}`, ...(quad && rackL !== 'loudness' ? [`l=${at(rackL, pageL)}`] : [])] : [];
    const view = [at(mode, page), ...slots].join('+');
    // (the same tab by its number or by its name: #data-5/…/cm444 keeps the module)
    const [wasView, wasTab = ''] = was.split('+')[0]!.split(/-(.*)/s);
    const rest = wasView === mode && (tabPage(mode, wasTab) ?? page) === page ? open : [];
    const compact = !skin && rest.length && (mode === 'sports' || mode === 'places');
    const want = compact ? `#${view}${rest.map((r) => `/${r}`).join('')}` : `#${view}${skin || rest.length ? `/${skin}` : ''}${rest.map((r) => `/${r}`).join('')}`;
    // …written once a burst of switches is over, when the page is idle (#86); xtm-address is sent then
    addressSoon(want);
    bFromAddress = false;
    // the groups' keys: lit with the view they hold (blue: the right-hand rack in quadrants), closed again
    for (const g of groups) {
      const on = g.querySelector<HTMLElement>('.footer-view-btn.active[data-view]');
      g.classList.toggle('on', !!on);
      g.classList.toggle('on-b', !!g.querySelector('.footer-view-btn.active-b'));
      if (on) remember(g, on);
      // the key keeps the group's name; the view open in it on its second line, unless that says the same
      const now = g.querySelector('.fv-group-btn .fv-group-now');
      const says = on?.querySelector('.footer-view-name')?.textContent ?? '';
      if (now) now.textContent = says.toUpperCase() === (g.dataset.group ?? '').toUpperCase() ? '' : says;
      g.classList.remove('open');
    }
    if (currentName) currentName.textContent = buttons.find((b) => b.dataset.view === mode && pageOf(b) === page)?.querySelector('.footer-view-name')?.textContent ?? mode;
    setOpen(false);
    trigger?.classList.toggle('settings-on', mode === 'settings');
    // One page at a time
    document.body.classList.toggle('xtm-settings-page', mode === 'settings');
    // the Settings page opened: its FIND takes the typing (not on a touch screen: no keyboard popping up)
    if (mode === 'settings' && !coarse()) requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#settingsStage .settings-find .fv-find-box')?.focus());
    for (const m of MODES) {
      for (const id of STAGES[m].ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        // quadrants: loudness always, rack A on the left, rack B on the right
        // a monitor after the first: its pair in its own grid areas (a1 / b1 …)
        // (three racks high: the second pair's bottom rack is not on screen)
        const on = allOver ? -1 : extra.findIndex((x, i) => x.a[0] === m || (x.b[0] === m && !(three && i === 0)));
        const xr = on >= 0 ? (extra[on]!.a[0] === m ? 'a' : 'b') : '';
        el.style.gridArea = on >= 0 ? `${xr}${on + 1}` : '';
        el.classList.toggle('apk-x-b', xr === 'b');
        el.classList.toggle('apk-x-a', xr === 'a'); // its top rack: modules on the band (css/components/apk-layout.css)
        if (on >= 0) { mountNow(el); delete el.dataset.rackSlot; el.classList.remove('quad-a', 'quad-b', 'quad-all'); showStage(el, true, STAGES[m].display); showRackPage(el, extra[on]![xr as 'a' | 'b'][1]); continue; }
        const a = two ? (allOver ? m === mode : m === rackA) : m === mode, b = two && !allOver && m === rackB && !(spanned && m === rackA);
        el.classList.toggle('apk-span', !!(spanned && m === rackA));
        if (spanned && m === rackA) el.dataset.rackSpan = '2'; else delete el.dataset.rackSpan;
        el.classList.toggle('quad-a', two && a && !allOver);
        el.classList.toggle('side-a', side1 && a);
        el.classList.toggle('quad-b', b);
        el.classList.toggle('quad-all', two && a && allOver);
        const l = quad && !allOver && !a && !b && m === rackL;
        el.classList.toggle('quad-l', l);
        const shown = a || b || l;
        if (shown) mountNow(el); // built before its first frame (lazy-mount.ts)
        showStage(el, shown, STAGES[m].display);
        // the slot of the rack on screen (A, B in quadrants): the rack report of the TAP counts only in it (#87)
        const slot = a ? 'A' : b ? 'B' : '';
        if (!slot) delete el.dataset.rackSlot; else if (el.dataset.rackSlot !== slot) el.dataset.rackSlot = slot;
        if (a) showRackPage(el, two && !allOver ? pageA : page);
        else if (b) showRackPage(el, pageB);
        else if (l) showRackPage(el, pageL);
      }
    }
    markBothFaders();

    // Routing and generators drive audio: make sure the context is running (only after the user has clicked or
    // pressed a key on the page: before that Chrome refuses and says so in the console).
    if (mode !== 'loudness' && (navigator as any).userActivation?.hasBeenActive !== false) {
      try {
        const audio = (window as any).xtmAudio;
        if (audio?.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      } catch {}
    }

    if (apk || quad || side1) paintSides();
    // Inform layout and canvas elements
    window.dispatchEvent(new Event('resize'));
  };

  /** quadrants: the top right gets a view (one view shows once: a rack showing it takes what was there, or a free view) */
  function setL(v: LowerUnitMode, p: number): void {
    rackL = v; pageL = p;
    try { localStorage.setItem(QUAD_L_KEY, v); } catch {}
  }
  const putL = (v: LowerUnitMode, p: number) => {
    const [ov, op] = [rackL, pageL];
    const swap = (): Slot => (ov !== 'loudness' ? [ov, op] : [([...FILL.flat(), ...FILLABLE] as LowerUnitMode[]).find((m) => m !== 'loudness' && m !== 'settings' && m !== v && m !== rackA && m !== rackB)!, 0]);
    setL(v, p);
    if (v === rackB) { [rackB, pageB] = swap(); try { localStorage.setItem(QUAD_B_KEY, rackB); } catch {} }
    if (v === rackA) { [rackA, pageA] = swap(); setMode(rackA, pageA); return; }
    setMode(currentMode === v ? rackA : currentMode, currentMode === v ? pageA : currentPage, false);
  };

  /** the second rack (quadrants' right, APK.audio's bottom) gets a view */
  const putB = (v: LowerUnitMode, p: number) => {
    leadIf(v, p); // a bank picked on the second rack: the console's other rack follows it
    // APK.audio: a paired view picked underneath loads its partner up top too, once, then lets it go ("when one is
    // loaded the other is also loaded", "then let go", "free to choose"): the transmitters' source, the faders' routing
    const src = !apkTheme() || sideAlone || (v === rackB && p === pageB) ? null : v === 'mxl' ? txSource(p) : PARTNER[v] ?? null;
    if (src && src !== v) { rackB = v; pageB = p; try { localStorage.setItem(QUAD_B_KEY, v); } catch {} setMode(src, 0); return; }
    if (v === 'schematic' && rackB !== 'schematic') { mountView(v); if (!keepSheet) window.dispatchEvent(new CustomEvent('xtm-schematic-for', { detail: rackB })); }
    if (v === 'schematic') keepSheet = false;
    if (v !== rackB) wasB = [rackB, pageB];
    rackB = v; pageB = p;
    if (rackA === rackB && pageA === pageB) { rackA = currentMode === v ? 'routing' : rackA; }
    try { localStorage.setItem(QUAD_B_KEY, v); } catch {}
    setMode(currentMode === v ? rackA : currentMode, currentMode === v ? pageA : currentPage);
  };

  /**
   * APK.audio: a panel at the right end of each rack row says what view is on that row, and carries the footer's
   * groups, their lists dropping out to the left (user, 2026-12-06: "this panel should become what view is on the
   * rack row" … "this right space … should turn into the drop left menus from the right side here on this panel").
   * A view picked there goes on that row.
   */
  const sides: HTMLElement[] = [];
  // a side panel's key changes its own rack only, never opens a partner in the other (user, 2026-12-09: "these right
  // side selectors may only impact ONE rack in APK mode")
  const alone = (f: () => void) => { sideAlone = true; try { f(); } finally { sideAlone = false; } };
  /** what every other rack shows: a side panel never takes it from them (user, 2026-12-09: "nothing in the side right
   *  menu should impact both top and bottom", "one menu one scope of control"); a view showing elsewhere is passed over */
  const elsewhere = (seg: number, row: Row): Set<LowerUnitMode> => {
    const out = new Set<LowerUnitMode>();
    // one rack on screen (the side panel beside it): no other rack holds a view, the hidden second rack's last view is
    // not taken (user, 2026-12-12: "pushing analyserz does not rotate the racks … only some get previewed")
    if (!twoRacks()) return out;
    for (let k = 0; k < segs; k++) for (const r of ['a', 'b', 'l'] as Row[]) {
      if (k === seg && r === row) continue;
      if (r === 'l' && (k !== 0 || !document.documentElement.classList.contains('xtm-quad'))) continue;
      out.add(slotOf(k, r)[0]);
    }
    return out;
  };
  /**
   * A side panel's pick shows on the next frame, and picks before it only move where it goes (#66, a trace 2026-12-11:
   * 154 clicks cost 35 s, quick clicks queued into 5-9 s freezes, each switch laid out for nothing): one switch a frame
   * per panel, the last pick wins; a group key pushed again cycles on from the pick still to come.
   */
  let pend: { seg: number; row: Row; v: LowerUnitMode; p: number; go: () => void } | null = null;
  let pendCancel: (() => void) | null = null;
  const flushPick = () => { pendCancel?.(); pendCancel = null; const x = pend; pend = null; if (x) alone(x.go); };
  // after the frame that paints the pushed key (#75: in a requestAnimationFrame the switch held that paint back)
  const pickSoon = (seg: number, row: Row, v: LowerUnitMode, p: number, go: () => void) => {
    if (pend && (pend.seg !== seg || pend.row !== row)) flushPick();
    pend = { seg, row, v, p, go: () => { userSwitch++; try { go(); } finally { userSwitch--; } } };
    pendCancel ??= afterPaint(flushPick);
  };
  // one rack on screen: what it shows now (rackA keeps its last view under the LOUDNESS, a stale place to cycle on from)
  const slotNow = (seg: number, row: Row): [LowerUnitMode, number] => (pend && pend.seg === seg && pend.row === row ? [pend.v, pend.p]
    : !twoRacks() && seg === 0 && row === 'a' ? [currentMode, currentPage] : slotOf(seg, row));
  const makeSide = (row: Row, seg: number) => {
    const el = document.createElement('div');
    el.className = `apk-side apk-side-${row}`;
    el.dataset.row = row;
    el.dataset.seg = String(seg);
    if (seg) el.style.gridArea = `s${row}${seg}`;
    // a mouse's shortcut: out of the Tab order and the accessibility tree, the footer's keys the one keyboard way to the
    // views (#180: INPUTS, OUTPUTS … three times over, 132 Tab stops before the first footer key)
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="apk-side-now"></div>` + GROUPS.map(([name]) =>
      `<div class="apk-side-group" data-group="${name}"><button type="button" class="apk-side-key" tabindex="-1"><span class="footer-view-led"></span><span>${name}</span></button><div class="apk-side-list" role="menu"></div></div>`).join('');
    // (a click does not leave focus inside the hidden panel)
    el.addEventListener('mousedown', (e) => { if ((e.target as Element).closest('button')) e.preventDefault(); });
    document.querySelector('.meter-stack')?.appendChild(el);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      // another panel's pick still to come goes first (what the racks show is then as this one sees it)
      if (pend && (pend.seg !== seg || pend.row !== row)) flushPick();
      const t = e.target as Element;
      const item = t.closest<HTMLElement>('.apk-side-list [data-view]');
      if (item) {
        el.querySelectorAll('.apk-side-group.open').forEach((g) => g.classList.remove('open'));
        const v = item.dataset.view as LowerUnitMode, p = +(item.dataset.page || 0);
        if (elsewhere(seg, row).has(v)) return; // on another rack: that rack's, not this menu's
        // the item lit at once (#75); the panel is painted again after the switch
        item.closest('.apk-side-list')?.querySelectorAll<HTMLElement>('.apk-side-item').forEach((b) => { const on = b === item; b.classList.toggle('on', on); b.querySelector('.footer-view-led')?.classList.toggle('lit-green', on); });
        pickSoon(seg, row, v, p, () => { if (row === 'l') putL(v, p); else if (seg) { place(seg, row, [v, p]); leadIf(v, p); setMode(currentMode, currentPage, false); } else if (row === 'a') setMode(v, p); else putB(v, p); });
        return;
      }
      const g = t.closest<HTMLElement>('.apk-side-group');
      if (!g) return;
      document.querySelectorAll('.apk-side-group.open').forEach((x) => { if (x !== g) x.classList.remove('open'); });
      // the group's views and their tabs, as the footer has them now: the first push shows the group's first rack, each
      // push after the next one round (user, 2026-12-06: "clicking the first should display the first rack in the pile",
      // "then clicking again cycles the racks"); the list stays open with the one showing lit
      // PLACEMENT: one map, the one last shown (its list is the M456's top screw)
      if (g.dataset.group === 'PLACEMENT') {
        const taken = elsewhere(seg, row);
        let v = placeNext(slotNow(seg, row)[0]);
        for (let i = 0; i < PLACE_VIEWS.length && taken.has(v); i++) v = placeNext(v);
        if (taken.has(v)) return;
        pickSoon(seg, row, v, 0, () => { if (row === 'l') putL(v, 0); else if (seg) { place(seg, row, [v, 0]); setMode(currentMode, currentPage, false); } else if (row === 'a') setMode(v, 0); else putB(v, 0); });
        return;
      }
      const taken = elsewhere(seg, row);
      const keys = (menu ? Array.from(menu.querySelectorAll<HTMLElement>(`.fv-group[data-group="${g.dataset.group}"] .fv-group-list [data-view]`)) : [])
        .filter((k) => !taken.has(k.dataset.view as LowerUnitMode));
      if (!keys.length) return;
      const [cv, cp] = slotNow(seg, row);
      const at = keys.findIndex((k) => k.dataset.view === cv && pageOf(k) === cp);
      const next = keys[at < 0 ? 0 : (at + 1) % keys.length];
      const nv = next.dataset.view as LowerUnitMode, np = pageOf(next);
      pickSoon(seg, row, nv, np, () => { if (row === 'l') putL(nv, np); else if (seg) { place(seg, row, [nv, np]); leadIf(nv, np); setMode(currentMode, currentPage, false); } else if (row === 'a') setMode(nv, np); else putB(nv, np); });
      const list = g.querySelector('.apk-side-list')!;
      list.innerHTML = '';
      const [mv, mp] = [nv, np];
      for (const k of keys) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'apk-side-item';
        b.tabIndex = -1;
        b.dataset.view = k.dataset.view!;
        if (k.dataset.page) b.dataset.page = k.dataset.page;
        const on = k.dataset.view === mv && pageOf(k) === mp;
        b.classList.toggle('on', on);
        b.innerHTML = `<span class="footer-view-led${on ? ' lit-green' : ''}"></span><span>${k.querySelector('.footer-view-name')?.textContent ?? k.dataset.view}</span>`;
        list.appendChild(b);
      }
      g.classList.add('open');
    });
    sides.push(el);
    return el;
  };
  makeSide('a', 0); makeSide('b', 0); makeSide('l', 0); requestAnimationFrame(fitSideKeys); document.fonts?.ready.then(() => { sideSig = ''; fitSideKeys(); }).catch(() => {});
  /** APK.audio's grid: per monitor a rack column and its side panels, each column from that monitor's left edge */
  function apkGrid(starts: number[], three = false, meters = false, pod = false): void {
    const stack = document.querySelector<HTMLElement>('.meter-stack');
    if (!stack) return;
    while (sides.length < starts.length * 2) { const k = sides.length >> 1; makeSide('a', k); makeSide('b', k); }
    document.documentElement.classList.toggle('xtm-apk-meters-on', meters);
    document.documentElement.classList.toggle('xtm-apk-pod-on', pod);
    requestAnimationFrame(fitSideKeys);
    // a panel placed by the quadrants or the one rack (readQuadSides: left / top / height of its rack) is a grid cell
    // here: those places off (a bug report, 2026-12-13: "the top rack's controller sometimes doesn't show up"; from
    // quadrants into APK.audio the panels kept their absolute left and sat off the screen)
    sides.forEach((el) => { el.hidden = +el.dataset.seg! >= starts.length || (three && el.dataset.seg === '1' && el.dataset.row === 'b'); el.style.left = el.style.top = el.style.height = ''; });
    // (Like.audio: a row for the POD-22 over the racks, across every monitor's racks and panels)
    stack.style.gridTemplateRows = pod ? 'auto minmax(0, 1fr) minmax(0, 1fr)' : '';
    if (starts.length < 2) { stack.style.gridTemplateColumns = ''; stack.style.gridTemplateAreas = pod ? '"pod pod" "a sa" "b sb"' : ''; return; }
    // four racks high in the same space (two starts at 0: APK.audio quad): a, b, then a1, b1 under them
    if (starts.length === 2 && starts[1] === 0) {
      stack.style.gridTemplateColumns = 'minmax(0, 1fr) var(--apk-side-w, 96px)';
      // three racks: a, b, a1; with the meters: the XTM meter bridge and the POD-22 over them (css/components/apk-layout.css)
      stack.style.gridTemplateRows = meters ? 'auto auto repeat(3, minmax(0, 1fr))' : `repeat(${three ? 3 : 4}, minmax(0, 1fr))`;
      stack.style.gridTemplateAreas = (meters ? '"vis vis" "pod pod" ' : '') + (three ? '"a sa" "b sb" "a1 sa1"' : '"a sa" "b sb" "a1 sa1" "b1 sb1"');
      return;
    }
    const W = stack.clientWidth || window.innerWidth;
    const side = 'var(--apk-side-w, 96px)';
    stack.style.gridTemplateColumns = starts.map((x, i) => `calc(${(starts[i + 1] ?? W) - x}px - ${side}) ${side}`).join(' ');
    const row = (r: 'a' | 'b') => `"${starts.map((_, i) => (i ? `${r}${i} s${r}${i}` : `${r} s${r}`)).join(' ')}"`;
    stack.style.gridTemplateAreas = `${pod ? `"${starts.map(() => 'pod pod').join(' ')}" ` : ''}${row('a')} ${row('b')}`;
  }
  document.addEventListener('click', () => document.querySelectorAll('.apk-side-group.open').forEach((x) => x.classList.remove('open')));
  /**
   * Quadrants (the meters and the loudness up top, two racks side by side under them, each on its monitor): the same
   * side panel at the right end of each rack (user, 2026-12-06: "we should have the side selectors like the apk audio
   * racks", "per page... per monitor"); the rack gives up the panel's width (css/components/quad.css), the panel sits
   * in it, as tall as its rack.
   */
  const quadRo = new ResizeObserver(() => readQuadSides()?.());
  let quadSeen: Element[] = [];
  /**
   * Reads the boxes of the racks and gives the write that places the side panels, or null when no panel shows.
   *
   * Why: the read and the write are apart, so that a caller can run the read in the read phase of a frame and the
   * write in its write phase (frame-batch.ts, #40). The ResizeObserver runs both at once: its layout is fresh.
   */
  function readQuadSides(): (() => void) | null {
    const stack = document.querySelector<HTMLElement>('.meter-stack');
    const one = document.documentElement.classList.contains('xtm-side1');
    if (!stack || !(one || document.documentElement.classList.contains('xtm-quad'))) return null;
    const box = stack.getBoundingClientRect();
    const racks = one ? { a: stack.querySelector<HTMLElement>(':scope > .side-a'), b: null, l: null }
      : { a: stack.querySelector<HTMLElement>(':scope > .quad-a'), b: stack.querySelector<HTMLElement>(':scope > .quad-b'), l: stack.querySelector<HTMLElement>(':scope > .quad-l') };
    // Read every rack's box first, then write the panels: a write between two reads lays out the page again (#40).
    const sl = stack.scrollLeft, st = stack.scrollTop;
    const place = sides.filter((el) => el.dataset.seg === '0').map((el) => {
      const r = racks[el.dataset.row as Row];
      return { el, rr: r ? r.getBoundingClientRect() : null };
    });
    const now = [stack, racks.a, racks.b, racks.l].filter(Boolean) as Element[];
    return () => {
      // the layout changed between the read and this write (into APK.audio): the panels are grid cells there
      if (!document.documentElement.classList.contains(one ? 'xtm-side1' : 'xtm-quad')) return;
      if (now.some((e, i) => e !== quadSeen[i]) || now.length !== quadSeen.length) {
        quadRo.disconnect(); now.forEach((e) => quadRo.observe(e)); quadSeen = now;
      }
      for (const { el, rr } of place) {
        el.hidden = !rr;
        if (!rr) continue;
        el.style.left = `${rr.right - box.left + sl}px`;
        el.style.top = `${rr.top - box.top + st}px`;
        el.style.height = `${rr.height}px`;
      }
      fitSideRows(); // a short quadrant: its keys closer, or in two columns
    };
  }
  /** each panel names its row's view and lights its group */
  const paintSides = () => {
    if (!menu) return;
    if (document.documentElement.classList.contains('xtm-quad') || document.documentElement.classList.contains('xtm-side1')) measure(() => { const place = readQuadSides(); if (place) mutate(place); });
    sides.forEach((el) => {
      if (el.hidden) return;
      // one rack under the meters: the view showing there (the loudness too), not the last rack picked
      const [v, p] = document.documentElement.classList.contains('xtm-side1') ? [currentMode, currentPage] as Slot : slotOf(+el.dataset.seg!, el.dataset.row as Row);
      const key = menu.querySelector<HTMLElement>(`[data-view="${v}"]${p ? `[data-page="${p}"]` : ':not([data-page])'}`);
      const grp = key?.closest<HTMLElement>('.fv-group')?.dataset.group ?? '';
      const name = (key?.querySelector('.footer-view-name')?.textContent ?? (v === 'clocks2' ? 'LEITCH CLOCKS AND TECHNOLOGIES' : v)).toUpperCase();
      el.querySelector('.apk-side-now')!.textContent = name;
      el.querySelectorAll<HTMLElement>('.apk-side-group').forEach((g) => {
        const on = g.dataset.group === grp;
        g.classList.toggle('on', on);
        g.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
      });
    });
  };

  const viewClick = (e: Event) => {
    const btn = (e.target as Element).closest<HTMLElement>('[data-view]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const v = btn.dataset.view as LowerUnitMode;
    const m = e as MouseEvent;
    for (const k of Object.keys(tabPending)) delete tabPending[k as keyof typeof tabPending]; // a key pressed: the address's wait is over
    // Ctrl (⌘) + click: the rack pops out into its own window (user, 2026-12-04: "holding ctrl and clicking … should
    // open the rack into another window … like a pop out"); one window a rack, a second click brings it forward
    if (m.ctrlKey || m.metaKey) { popOut(v, pageOf(btn), btn.querySelector('.footer-view-name')?.textContent ?? ''); return; }
    // quadrants: Shift + click puts the view in the right-hand rack
    // the key lit at once, the switch after that paint (#75)
    if (m.shiftKey && twoRacks() && v !== 'loudness') { lightNow(btn, true); const p = pageOf(btn); switchSoon('view', () => putB(v, p)); return; }
    lightNow(btn, false);
    const p = pageOf(btn);
    switchSoon('view', () => setMode(v, p));
  };
  menu?.addEventListener('click', viewClick);

  // The CONSOLE banked (a CHANNELS module, a bank key on the bar): every rack showing FADER ROUTE, FADERS or the CONSOLE EQ to that bank
  window.addEventListener('xtm-console-bank', (e) => {
    const b = +((e as CustomEvent).detail?.bank ?? 0);
    bankLead = b;
    banking = true;
    try { setMode(currentMode, CONSOLE_BANKED.includes(currentMode) ? bankPage(currentMode, b) : currentPage, CONSOLE_BANKED.includes(currentMode)); } finally { banking = false; }
  });

  // a CHANNELS module's view keys (Channels.WBSps.ca: ROUTE / EQ on the FADER ROUTE rack, user 2026-12-10): the rack
  // showing `from` turns to `to` at `page` (in two racks only that rack; else the page)
  window.addEventListener('xtm-rack-swap', (e) => {
    const { from, to } = (e as CustomEvent).detail ?? {};
    let page = +((e as CustomEvent).detail?.page ?? 0);
    if (!(from in STAGES) || !(to in STAGES)) return;
    // the console's triangle (ROUTE · EQ · FADER, user 2026-12-10): a key names its channel's bank, so the rack it opens
    // shows that channel's eight
    const bank = (e as CustomEvent).detail?.bank;
    if (typeof bank === 'number' && CONSOLE_BANKED.includes(to as LowerUnitMode)) bankLead = bank;
    const pages = +(document.getElementById(STAGES[to as LowerUnitMode].ids[0]!)?.dataset.rackPages || 1);
    page = Math.max(0, Math.min(page, pages - 1));
    if (twoRacks()) {
      for (let k = 0; k < segs; k++) for (const r of ['a', 'b'] as const) {
        if (slotOf(k, r)[0] !== from) continue;
        // the view asked for already on another rack: the two racks trade places (user, 2026-12-14: "pushing the fader
        // button where the eqs are should swap it around"), so a view never shows twice
        for (let k2 = 0; k2 < segs; k2++) for (const r2 of ['a', 'b'] as const) {
          if ((k2 !== k || r2 !== r) && slotOf(k2, r2)[0] === to) setSlot(k2, r2, [from as LowerUnitMode, slotOf(k, r)[1]]);
        }
        if (rackL === to && document.documentElement.classList.contains('xtm-quad')) setL(from as LowerUnitMode, slotOf(k, r)[1]);
        if (k === 0 && r === 'a') setMode(to as LowerUnitMode, page);
        else { setSlot(k, r, [to as LowerUnitMode, page]); setMode(currentMode, currentPage, false); }
        return;
      }
    }
    if (currentMode === from) setMode(to as LowerUnitMode, page);
  });

  /**
   * The placement maps' list, opened by the M456's top screw (user, 2026-12-09: "The user should select from the list
   * by touching the top screw"): the PLACEMENT group's columns lifted out beside the screw, put back when shut.
   */
  const placeGroup = groups.find((g) => g.dataset.group === 'PLACEMENT');
  const placeList = placeGroup?.querySelector<HTMLElement>('.fv-group-list');
  let pop: HTMLElement | null = null;
  const shutPlaces = () => {
    if (!pop || !placeGroup || !placeList) return;
    placeGroup.append(placeList);
    pop.remove();
    pop = null;
    document.querySelectorAll('.vn-screw-open').forEach((x) => x.classList.remove('vn-screw-open'));
  };
  const openPlaces = (screw: HTMLElement) => {
    if (!placeList) return;
    if (pop) { shutPlaces(); return; }
    groups.forEach((x) => x.classList.remove('open'));
    pop = document.createElement('div');
    pop.className = 'vn-pick-pop';
    pop.setAttribute('role', 'menu');
    pop.append(placeList);
    document.body.append(pop);
    screw.classList.add('vn-screw-open');
    const r = screw.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    pop.style.top = `${Math.max(8, Math.min(window.innerHeight - h - 8, r.bottom + 6))}px`;
    // a pick (pick.ts clicks the view's own key in the list): the view opens, the list shuts
    pop.addEventListener('click', (e) => {
      e.stopPropagation();
      if ((e.target as Element).closest('[data-view]')) { viewClick(e); shutPlaces(); }
    });
  };
  document.addEventListener('click', (e) => {
    const screw = (e.target as Element).closest<HTMLElement>('.vn-set > .wbs-mod-top > .wbs-screw, .st-set > .wbs-mod-top > .wbs-screw');
    if (screw) { e.stopPropagation(); openPlaces(screw); return; }
    if (pop && !pop.contains(e.target as Node)) shutPlaces();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shutPlaces(); });

  // A view's racks ran over (or back): a button for each of its tabs after the first, after its own
  let tabWanted = '';
  const pagesSig = new WeakMap<HTMLElement, string>();
  document.addEventListener('rack-pages', (e) => {
    const stage = e.target as HTMLElement;
    const mode = MODES.find((m) => STAGES[m].ids.includes(stage.id));
    const base = mode && menu?.querySelector<HTMLElement>(`[data-view="${mode}"]:not([data-page])`);
    if (!mode || !base) return;
    const pages = (e as CustomEvent).detail.pages as number;
    // the same tabs as last time (a rack fitted again on its show, or a module redrawn): its keys stand as they are,
    // and the view is not set again (#66: it was setMode inside every fit, the loudness resized with it)
    const sig = [pages, stage.dataset.rackPageNames ?? '', mode === 'coms'
      ? [...stage.querySelectorAll<HTMLElement>('[data-rack-page] [data-coms^="M7886."], [data-rack-page] .coms-wide[data-coms^="M494."]')]
        .map((m) => `${m.closest<HTMLElement>('[data-rack-page]')!.dataset.rackPage}${m.dataset.coms}`).join(',') : ''].join('|');
    if (!tabWanted && pagesSig.get(stage) === sig && menu!.querySelectorAll(`[data-view="${mode}"][data-page]`).length === pages - 1) return;
    pagesSig.set(stage, sig);
    // the tab on screen, by name: a tab ahead of it filling in later (RAV2SAP's streams) moves it to another page
    // number, and the view goes with it, not to whatever took its number
    const shownAs = mode === currentMode ? menu!.querySelector(`[data-view="${mode}"][data-page].active .footer-view-name`)?.textContent ?? '' : '';
    menu!.querySelectorAll(`[data-view="${mode}"][data-page]`).forEach((b) => b.remove());
    base.classList.remove('fv-has-nums');
    // a stage that numbers its tabs by range names its first one too while it has more (RECEIVERS 1-2, then 3-4 … on
    // the bar, the side panels and the drop-up); one tab: the view's own name again
    const baseName = base.querySelector('.footer-view-name');
    // (SETTINGS too: its first tab CONSOLE while METERS stands beside it, issue #148; not TIMING, SPROCKETS, RAV2SAP
    // or RECEIVERS, whose first key keeps the view's name)
    if ((stage.dataset.rackPageNums || mode === 'settings') && baseName) {
      base.dataset.name0 ??= baseName.textContent ?? '';
      baseName.textContent = pages > 1 ? stage.dataset.rackPageNames?.split('|')[0] || base.dataset.name0 : base.dataset.name0;
    }
    let after = base;
    for (let p = 1; p < pages; p++) {
      const b = base.cloneNode(true) as HTMLElement;
      b.removeAttribute('id');
      b.classList.remove('fv-has-nums');
      b.dataset.page = String(p);
      const name = b.querySelector('.footer-view-name');
      // a stage may name its tabs (data-rack-page-names="SPROCKETS|MAG WRITER"), else "routing 2" …
      const named = stage.dataset.rackPageNames?.split('|')[p];
      // a named tab run over: its name again, numbered (RAV2SAP, RAV2SAP 2)
      const all = stage.dataset.rackPageNames?.split('|') ?? [];
      let k = p; while (k > 0 && !all[k]) k--;
      // (the first tab's name too: TIMING's NTP run over is NTP 2, its PTP tab PTP; user, 2026-12-09)
      const carried = !named && k >= 0 && all[k] ? `${all[k]} ${p - k + 1}` : '';
      if (name) name.textContent = named || carried || `${base.querySelector('.footer-view-name')?.textContent ?? mode} ${p + 1}`;
      // DATA 2 last in ANALYZERS, after MUSIC and SPECTRUM (user, 2026-12-05: "Data 2 should be the last in the analyzers")
      // an INTERCOM tab of announcer turrets: in TURRETS, named by the announcers on it
      // a tab of M7880 line panels: in PANELS, named by the lines on it
      const on = (sel: string) => (mode === 'coms' ? [...stage.querySelectorAll<HTMLElement>(`[data-rack-page="${p}"] ${sel}`)].map((m) => (m.dataset.coms ?? '').replace(/^[^.]*\./, '')) : []);
      const stn = on('[data-coms^="M7886."]'), lns = on('.coms-wide[data-coms^="M494."]');
      const [group, ids, word] = stn.length ? ['TURRETS', stn, 'ANNOUNCER'] : lns.length ? ['PANELS', lns, 'LINE'] : ['', [], ''];
      if (group) {
        if (tabWanted === group) { tabWanted = ''; wantPage = p; }
        // short, as every other tab (user, 2026-12-07: "weird this happens on the announcers only"): runs as ranges,
        // ANNOUNCER 3 · ANNOUNCERS 1-8 · ANNOUNCERS 1-4 · 7 (LINES 1 · 2 …)
        if (name) name.textContent = `${word}${ids.length > 1 ? 'S' : ''} ${runs(ids)}`;
        menu!.querySelector(`.fv-group[data-group="${group}"] .fv-group-list`)?.append(b);
        continue;
      }
      // a DISCOVERY tab of NMOS (IS-12, IS-07) or CONTROL (EMBER+, SNMP, SMPTE ST 2138): in that group, not MOIP
      const dvGroup = mode === 'discovery' ? dvTabGroup(name?.textContent ?? '') : '';
      if (dvGroup) {
        const t = name?.textContent ?? '';
        titleDvTab(b, t);
        if (tabWanted === dvGroup || tabWanted === t) { tabWanted = ''; wantPage = p; }
        const list = menu!.querySelector(`.fv-group[data-group="${dvGroup}"] .fv-group-list`);
        const stub = list?.querySelector(`[data-nmos="${t}"]`);
        if (stub) stub.replaceWith(b); else list?.append(b);
        continue;
      }
      // the INTERCOM's tab of M7887 line modules (the M7888 super panel took their place): MODULAR PANEL (user,
      // 2026-12-13: "put the M7887 as a side thing called Modular panel")
      if (name && on('[data-coms^="M494."]:not(.coms-wide)').length) name.textContent = 'MODULAR PANEL';
      // the C303 captioners of the panels and of the lines (a turret's own is in its announcer's bucket)
      if (name && !stn.length) {
        if (on('[data-c303^="pnl"]').length) name.textContent = 'CC PANELS';
        else if (on('[data-c303^="line"]').length) name.textContent = 'CC LINES';
      }
      // the tab after the MATRIX holds the Test Meters and the MICROCOM III: its own name, not MATRIX 2
      if (name && carried && on('[data-coms="MC3"]').length) name.textContent = 'MICROCOM';
      // a rack that is only numbered (FILTERS 2, COMPRESSOR 3): a small number key on its rack's line, the line itself
      // rack 1 (user, 2026-12-13: "make thes enumerated racks not just huge ones": FILTERS [1][2][3]). A named tab keeps
      // its own line. The key keeps its full name in the page (the APK side panels and the address read it).
      // (a tab renamed above, MODULAR PANEL or SUPER PANEL 2, keeps its line)
      // A stage may number its tabs itself (data-rack-page-nums, rack-ratio.ts data-rack-group-range): RECEIVERS 1-2 [3-4]
      // [5-6] …, each key still named in full (user, 2026-12-13: "change receivers into receivers 1-8 and 9-16").
      const nums = stage.dataset.rackPageNums?.split('|');
      const numbered = mode !== 'data' && (!!nums?.[p] || (!named && !carried && name?.textContent === `${base.querySelector('.footer-view-name')?.textContent ?? mode} ${p + 1}`));
      b.classList.toggle('fv-num', numbered);
      if (numbered) {
        b.dataset.num = nums?.[p] || String(p + 1); b.title = name?.textContent ?? '';
        base.classList.add('fv-has-nums'); base.parentElement?.classList.add('fv-rows');
      }
      // DATA 2 goes after the rest of ANALYZERS but before PRESENCE, which is last (user, 2026-12-13: "presence should be last")
      if (mode === 'data') {
        const last = base.parentElement!.querySelector(':scope > [data-view="presence"]');
        if (last) last.before(b); else base.parentElement!.append(b);
      } else after.after(b);
      after = b;
    }
    // CONSOLE: each bank's routing then its faders (ROUTE 1, FADERS 1, ROUTE 2, FADERS 2 …), SUMMING after
    if (mode === 'faders' || mode === 'fadersroute') {
      const list = menu!.querySelector<HTMLElement>('.fv-group[data-group="CONSOLE"] .fv-group-list');
      const ks = list ? [...list.querySelectorAll<HTMLElement>('[data-view="fadersroute"], [data-view="faders"]')] : [];
      const rest = list?.querySelector('[data-view="summing"]');
      ks.sort((x, y) => pageOf(x) - pageOf(y) || (x.dataset.view === 'fadersroute' ? -1 : 1) - (y.dataset.view === 'fadersroute' ? -1 : 1))
        .forEach((k) => (rest ? list!.insertBefore(k, rest) : list!.append(k)));
    }
    // the routing has as many banks as its faders (laid out only once shown): its keys made now, so the pairs line up
    if (mode === 'faders' && menu!.querySelectorAll('[data-view="fadersroute"]').length !== pages) {
      document.getElementById(STAGES.fadersroute.ids[0])?.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages } }));
    }
    if (shownAs && !tabWanted) {
      const k = [...menu!.querySelectorAll<HTMLElement>(`[data-view="${mode}"][data-page]`)].find((x) => x.querySelector('.footer-view-name')?.textContent === shownAs);
      if (k) wantPage = pageOf(k);
    }
    // a tab the address named before its key was made: now it is
    let slotMoved = false;
    for (const slot of ['main', 'a', 'b', 'l'] as const) {
      const [v, id] = tabPending[slot] ?? [];
      if (v !== mode) continue;
      const tp = tabPage(mode, id!);
      if (tp === null) continue;
      delete tabPending[slot];
      if (slot === 'main') wantPage = tp;
      else { slotMoved = true; if (slot === 'a') pageA = tp; else if (slot === 'b') pageB = tp; else pageL = tp; }
    }
    if (slotMoved && mode !== currentMode) { setMode(currentMode, currentPage, false); if (bar) fitSoon(); return; }
    const p = Math.min(wantPage, pages - 1);
    // told while its own first tab is being set (the rack fitted on its show): the tabs' new keys made unlit, and the
    // view not set a second time inside the first (#66: the loudness and every rack measured again in that frame);
    // the show's fit runs after the layout now, out of setMode (#86): its event says shown
    const onItsShow = settingMode > 0 || (e as CustomEvent).detail.shown === true;
    if (mode === currentMode && onItsShow && p === 0 && currentPage === 0 && rackB !== mode) {
      menu!.querySelectorAll<HTMLElement>(`[data-view="${mode}"][data-page]`).forEach((b) => {
        b.classList.remove('active', 'active-b');
        b.setAttribute('aria-checked', 'false');
        b.querySelector('.footer-view-led')?.classList.remove('lit-green');
      });
    } else if (mode === currentMode) setMode(mode, p, false);
    else if (apkTheme() || twoRacks() || document.documentElement.classList.contains('xtm-side1')) paintSides(); // a side panel naming a tab that has its key only now
    if (bar) fitSoon();
  });

  /** "1 2 3 4 5 7" → "1-5 · 7" (numbers in runs; anything else as it is) */
  function runs(ids: string[]): string {
    const out: string[] = [];
    for (let i = 0; i < ids.length; i++) {
      let j = i;
      while (j + 1 < ids.length && /^\d+$/.test(ids[j]) && +ids[j + 1] === +ids[j] + 1) j++;
      out.push(j > i + 1 ? `${ids[i]}-${ids[j]}` : j === i + 1 ? `${ids[i]} · ${ids[j]}` : ids[i]);
      i = j;
    }
    return out.join(' · ');
  }

  // The address names the view (#routing …); without one, loudness.
  try {
    localStorage.removeItem('xtm.lower_unit_pref');
    localStorage.removeItem('xtm.lower_unit');
  } catch {}
  const head = () => location.hash.slice(1).split('/')[0].split('+');
  /** a view's tab in the address (view-3, view-ST2138): its page; a name not laid out yet waits in tabPending */
  const addrTab = (slot: 'main' | 'a' | 'b' | 'l', s: string): [string, number] => {
    const i = s.indexOf('-'), v = i < 0 ? s : s.slice(0, i), id = i < 0 ? '' : s.slice(i + 1);
    const p = tabPage(v, id);
    if (p === null) tabPending[slot] = [v, id]; else delete tabPending[slot];
    return [v, p ?? 0];
  };
  const hashPage = () => addrTab('main', head()[0])[1];
  /** the racks the address names besides the view (a= b= l=, written by setMode): set before the view opens */
  const hashSlots = (): boolean => {
    let changed = false;
    for (const kv of head().slice(1)) {
      const [k, v = ''] = kv.split('=');
      if (k !== 'a' && k !== 'b' && k !== 'l') continue;
      const [vw, p] = addrTab(k, v), view = vw as LowerUnitMode;
      if (!MODES.includes(view) || view === 'settings') continue;
      if (k === 'a' && (rackA !== view || pageA !== p)) { rackA = view; pageA = p; changed = true; }
      if (k === 'b' && (rackB !== view || pageB !== p)) { rackB = view; pageB = p; changed = bFromAddress = true; try { localStorage.setItem(QUAD_B_KEY, view); } catch {} }
      if (k === 'l' && (rackL !== view || pageL !== p)) { setL(view, p); changed = true; }
    }
    return changed;
  };
  const fromHash = (): LowerUnitMode => {
    let h = head()[0].split('-')[0] as LowerUnitMode;
    if ((h as string) === 'hardware') h = 'routing'; // old links: the hardware grid lives in routing now
    if ((h as string) === 'phase') h = 'reftones'; // old links: the phase meter is in the Ref Tones rack now
    if ((h as string) === 'bluetooth') h = 'monitoring'; // old links: Bluetooth is in the Monitoring rack now
    // no view named: leitchclocks.com opens on its clocks (user, 2026-12-17), every other site on loudness
    return MODES.includes(h) ? h : leitchSite() ? 'clocks' : 'loudness';
  };
  // every LEITCH address lands on LEITCH CLOCKS over LEITCH CLOCKS' next bucket (user, 2026-12-19: both racks all
  // clocks; before: over the LTC bucket, "this should be the landing for
  // all the LEITCH URLS"): leitchclocks.com, leitchtechnology.com/.ca and #leitch, when no view is named
  if (leitchSite() && !MODES.includes(head()[0].split('-')[0] as LowerUnitMode)) {
    const look = location.hash.slice(1).split('/').filter((x, i) => i > 0 || !MODES.includes(x as LowerUnitMode));
    history.replaceState(null, '', `${location.pathname}${location.search}#clocks+b=clocks2-2/${look.filter(Boolean).join('/') || 'leitch'}`);
  }
  hashSlots();
  setMode(fromHash(), hashPage());
  // an address typed or followed wins over one not written yet (writeAddress)
  // (and Back / Forward over the views the user picked, #171: popstate, and hashchange after it, the second a no-op)
  const followAddress = () => {
    addrDue = null;
    let moved = hashSlots();
    const m = fromHash(), p = hashPage();
    // APK.audio, an address naming no bottom rack (#faders/apk): its partner under it, as a fresh load opens it, also when
    // the view is already up top (coordinator, 2026-12-13: "should switch both racks just as a fresh load does")
    const pv = apkTheme() && !head().slice(1).some((kv) => kv.startsWith('b=')) ? (m === 'mxl' ? txSource(p) : PARTNER[m] ?? null) : null;
    if (pv && pv !== m && (rackB !== pv || pageB !== 0)) { rackB = pv; pageB = 0; bFromAddress = moved = true; }
    if (moved || m !== currentMode || p !== currentPage) setMode(m, p);
  };
  window.addEventListener('hashchange', followAddress);
  window.addEventListener('popstate', followAddress);

  if (bar) {
    let raf = 0;
    const refit = () => { cancelAnimationFrame(raf); raf = 0; fitSoon(); };
    // only a change of width refits: the fit itself changes the bar's height (one row or two), and a refit on that
    // flipped it back and forth for ever (user, 2026-12-04: "the bottom bar is just jiggling all over")
    let w = -1;
    const onWidth = () => { const now = Math.round(bar.clientWidth); if (now !== w) { w = barW = now; refit(); } };
    // (the ResizeObserver only, after the layout: the window 'resize' that each switch sends forced a layout here, #86)
    new ResizeObserver(onWidth).observe(bar);
    document.fonts?.ready.then(() => { barSig = ''; refit(); }).catch(() => {});
    // a theme changes the keys' lettering, not the bar's width: fit them again
    const theme = () => [...document.body.classList].filter((c) => c.startsWith('theme-')).join(' ');
    let was = theme();
    new MutationObserver(() => { const t = theme(); if (t !== was) { was = t; refit(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    refit();
  }

  // APK.audio switched on or off, or to four racks (index.html setApkLayout): lay the racks out again; leaving it, the
  // meters with the LOUDNESS (user, 2026-12-14: "in apk mode, clicking wbs logos and mccurdy should go back to the
  // meters with the loudness view")
  let wasApk = apkTheme();
  window.addEventListener('xtm-apk-layout', () => {
    const now = apkTheme();
    if (wasApk && !now) setMode('loudness', 0);
    // coming from the meters and the LOUDNESS, the two buckets are the racks as they were, not the loudness over one
    // bucket (user, 2026-12-17: "i press the APK.audio button and it's still 1 bucket")
    else if (!wasApk && now && currentMode === 'loudness') setMode(rackA, pageA, false);
    else setMode(currentMode, currentPage);
    wasApk = now;
  });
  // the quadrants come and go with the window's size and the monitors it is on
  let quadRaf = 0;
  watchMonitorSeam(() => setMode(currentMode, currentPage));
  // the meters are drawn after the first layout: their real height sets the columns
  window.setTimeout(() => { if (document.documentElement.classList.contains('xtm-quad')) quadColumns(); }, 1500);
  window.addEventListener('resize', () => {
    cancelAnimationFrame(quadRaf);
    quadRaf = requestAnimationFrame(() => {
      const cl = document.documentElement.classList;
      if (apkTheme() !== cl.contains('xtm-apk') || (!apkTheme() && tinyFits() !== cl.contains('xtm-tiny')) || (!apkTheme() && (smallFits() !== cl.contains('xtm-small') || (smallFits() && landFits()) !== cl.contains('xtm-land')))
        || (!apkTheme() && !cl.contains('xtm-tiny') && !cl.contains('xtm-small') && quadFits() !== cl.contains('xtm-quad'))) setMode(currentMode, currentPage);
      else if (document.documentElement.classList.contains('xtm-quad')) quadColumns();
      fitSideKeys();
    });
  });

  // a view's own key to another of its tabs (the INTERCOM's MATRIX / PANELS): in two racks, the rack it is on turns
  window.addEventListener('xtm-view-page', (e) => {
    const { view } = (e as CustomEvent).detail ?? {};
    let { page } = (e as CustomEvent).detail ?? {};
    if (!twoRacks() || typeof page !== 'number' || !(view in STAGES)) return;
    // a rack holding the whole view on one tab has no other tab to turn to
    const pages = +(document.getElementById(STAGES[view as LowerUnitMode].ids[0]!)?.dataset.rackPages || 1);
    page = Math.min(page, pages - 1);
    for (let k = 0; k < segs; k++) for (const r of ['a', 'b'] as const) {
      if (slotOf(k, r)[0] !== view) continue;
      e.preventDefault();
      if (k === 0 && r === 'a') setMode(view, page);
      else { setSlot(k, r, [view, page]); leadIf(view, page); setMode(currentMode, currentPage, false); }
      return;
    }
  });
  (window as any).setLowerUnitMode = (m: LowerUnitMode) => { if (MODES.includes(m)) setMode(m); };
  stepRack = (dir) => {
    // the placement maps count as one: the one showing, else the one last shown
    const one = PLACE_VIEWS.includes(currentMode) ? currentMode : placeNow();
    const order = GROUPS.flatMap(([, v]) => v).filter((v) => document.querySelector(`.footer-view-btn[data-view="${v}"]`) && (!PLACE_VIEWS.includes(v) || v === one));
    if (!order.length) return;
    // every bucket page of a view before the next view (user, 2026-12-18: "pushing the AC light of the mode should not
    // just go through the topics but the individual sub buckets"); a view not yet built counts its pages when shown
    const pagesOf = (v: LowerUnitMode) => Math.max(1, +(document.getElementById(STAGES[v]?.ids[0] ?? '')?.dataset.rackPages || 1));
    const i = order.indexOf(currentMode);
    if (i >= 0) {
      const next = currentPage + dir;
      if (next >= 0 && next < pagesOf(currentMode)) { setMode(currentMode, next); return; }
    }
    const v = order[i < 0 ? 0 : (i + dir + order.length) % order.length]!;
    setMode(v, dir < 0 ? pagesOf(v) - 1 : 0);
  };
  // a view opened in the other rack, beside the one showing `beside` (the FADERS ROUTE rack over or under the faders);
  // false when there are not two racks or `beside` is not in either
  const before = new Map<LowerUnitMode, [LowerUnitMode, number]>();
  (window as any).xtmBeside = (v: LowerUnitMode, beside: LowerUnitMode): boolean => {
    if (!twoRacks() || !MODES.includes(v)) return false;
    if (rackA === beside) { before.set(v, [rackB, pageB]); putB(v, 0); return true; }
    if (rackB === beside) { before.set(v, [rackA, pageA]); setMode(v, 0); return true; }
    return false;
  };
  // and back: the rack holding `v` shows what it had before
  (window as any).xtmRackBack = (v: LowerUnitMode): void => {
    // nothing before it (opened from the menu or an address): its partner, the FADER ROUTE's faders, never the router
    // (user, 2026-12-09: "pushing the fader button goes to the router for some reason")
    const [w, p] = before.get(v) ?? [PARTNER[v] ?? 'routing', 0];
    before.delete(v);
    if (rackA === v) setMode(w === rackB && twoRacks() ? (PARTNER[v] && PARTNER[v] !== rackB ? PARTNER[v]! : 'routing') : w, p);
    else if (rackB === v) putB(w === rackA ? 'monitoring' : w, p);
  };
  // a view closed (user, 2026-12-09: "the schematic view needs a close and should close on esc key"): its rack shows
  // what it had before
  // the placement picked in another window (one copy, the statebase): the map shown here follows
  // …but a map named in the address (#places/Arctic-Moose, a link) is the one shown: the copy the statebase sends back
  // while it loads is the older one, and the address's is said to it again
  // the picked place is built (hidden) in every window, so the faders here move the place the core is on, not the STAGE
  onPlaceNeeded((id) => { if (!PLACE_VIEWS.includes(id as LowerUnitMode)) return false; mountView(id as LowerUnitMode); return true; });
  const linked = PLACE_VIEWS.includes(fromHash()) ? fromHash() : null, loadedAt = performance.now();
  onState((k) => k === PLACE_KEY, () => {
    if (linked && performance.now() - loadedAt < 10000 && placeNow() !== linked) { try { localStorage.setItem(PLACE_KEY, linked); } catch {} return; }
    const v = placeNow();
    placementPicked();
    if (PLACE_VIEWS.includes(rackA) && rackA !== v) setMode(v, 0, false);
    else if (PLACE_VIEWS.includes(rackB) && rackB !== v) putB(v, 0);
  });
  (window as any).xtmCloseView = (v: LowerUnitMode): void => {
    if (rackA === v) setMode(wasA[0] === v ? 'routing' : wasA[0], wasA[1]);
    else if (rackB === v) putB(wasB[0] === v || wasB[0] === rackA ? 'monitoring' : wasB[0], wasB[1]);
  };
  (window as any).cycleLowerUnitMode = () => setMode(MODES[(MODES.indexOf(currentMode) + 1) % MODES.length]);
}
