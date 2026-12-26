/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay views, picked from the Settings cog's drop-up menu:
 * loudness · data · routing · generators · transmitters · timing (then Settings).
 * - loudness:   dBFS (decibels relative to full scale) / BS.1770 LUFS (Loudness Units relative to Full Scale) scope
 *               (always the view on load)
 * - monitoring: the M475As (Cue/HP, one per hardware output) and the Bluetooth modules (Monitor.WBSps.ca)
 * - ifb:        the eight IFB (Interruptible Foldback) feeds of the COMS, a rack of their own
 * - loudspeakers: LOUDSPEAKERS, the place's PA (Public Address) zones, an M495 each (PLACE.STAGE.WBSps.ca web/loudspeakers.ts);
 *               then the M417 Ambient Compensator and three M402G Graphic Equalizers
 * - cinema:     CINEMA: the M419 Cinema Processor, matrixed stereo to 5.1, B-chain, pink noise (Cinema-Processor.WBSps.ca, #144)
 * - crossover:  CROSSOVER: three M418 Crossovers, each way its own flow (Crossover.WBSps.ca)
 * - data:       Audio Flux Capacitor
 * - pipeline:   DMF: MOIP (Media over IP, that is Internet Protocol), the signal-flow graph: ALSA (Advanced Linux Sound Architecture) → PipeWire → MXL (Media
 *               eXchange Layer) shared memory → network AoIP (tab name DMF (Dynamic Media Facility (EBU)))
 * - filters:    the FILTERS rack: two racks of four pairs, M464 + M462 and M404 + M462A, on any router input (Filters.WBSps.ca)
 * - compressor: the COMPRESSOR rack: M466, M467 on any router input (Compressor.WBSps.ca)
 * - trim:       the TRIM rack: ten M425 Trim Modules, gain / MUTE / polarity per channel (Trim.WBSps.ca)
 * - changeover: the M445 A/V automatic changeover, primary and secondary (Changeover/web, #269)
 * - shuffler:   the SHUFFLER rack: five M468S Channel Shufflers, a crosspoint matrix per flow (Channel-Shuffler.WBSps.ca)
 * - level:      the LEVEL rack: ten M466L Limiters in TRUE PEAK, look-ahead on the true peak (Compressor.WBSps.ca), ten M406L Levelers,
 *               slow AGC (Automatic Gain Control) to a loudness target (Leveler.WBSps.ca), five M467E Expanders + five M466R RMS (Root Mean Square) Limiters; src/views/level-view.ts
 * - echo:       the ECHO rack: M705E echo cancellers (KEY = the far end), M705C crosstalk cancellers (Echo.WBSps.ca)
 * - longdelay:  the LONG DELAY rack: ten M423 Long Delays, four fractional taps up to 60 s, DUMP (Long-Delay.WBSps.ca)
 * - dtmf:       the DTMF (Dual-Tone Multi-Frequency) dial pad, call progress and trunk tones (DTMFtones.WBSps.ca)
 * - gangdelay:  the GANGED DELAY rack: eight delays on one controller (Long-Delay.WBSps.ca)
 * - p160:       the P160 rack: POD16 stereo audio faders, each with its fader (P160.WBSps.ca)
 * - radiomix:   the M450 Radio Mixer: two inputs, one big knob, M1 / M2 switches, a PHONE key (PreMix.WBSps.ca web/radiomix.ts)
 * - premix:     the PRE-MIX rack: two M457 4×2 pre-mixers and the M457A master (PreMix.WBSps.ca)
 * - m460:       the M460 rack: eight M460 / M460A / M460M strips, the M460-MX crosspoint matrix and the M460-BUS
 *               master, with the Tap's audio only (M460-Router.WBSps.ca; user, 2026-12-20)
 * - stage:      the STAGE: a 3D set of positions, where each stands its pan, how tall its level (PLACE.STAGE.WBSps.ca)
 * - arena, stadium, studio, gathering, audience, concerthall, openfield: the same idea in other places
 *   (PLACE.ARENA / STADIUM / STUDIO / GATHERING / `STUDIOAUDIENCE` / `CONCERTHALL` / OPENFIELD.WBSps.ca, src/modules/venue)
 * - bobsleigh, tennis, pingpong, hockey, boxing, swimming: the SPORTS, places too (PLACE.<NAME>.WBSps.ca,
 *   src/modules/venue/sport.ts)
 * - sports, places: the picked places, one rack each, the field picked from the drop-up's columns (PLACE.SPORTS /
 *   PLACE.PLACES.WBSps.ca data, src/modules/venue/pick.ts)
 * - paging:     PAGING, the M718P Paging Router: eight page stations to the PA zones (Paging-Router.WBSps.ca, #122)
 * - faders:     the FADERS rack: ten M470F faders, FADER and ROUTE pages (Faders.WBSps.ca)
 * - summing:    the SUMMING rack: eight M473 sub-groups, any width in, onto the masters and auxes (Faders.WBSps.ca)
 * - consoleeq:  the channels' equaliser racks, M462B / M462A / M462 by bank of eight (Faders.WBSps.ca console-inserts.ts)
 * - gca:        GCA (Group Control Amplifier) 1-8, the M470G GCA masters over the strips' faders (Faders.WBSps.ca gca.ts)
 * - summingfx:  the sub-groups' M462B equaliser and M466 compressor + M466M meter (Faders.WBSps.ca console-inserts.ts)
 * - a566:       the A566 rack: the automatic microphone mixer, HOST · SIDEKICK · GUEST 1-4 · REMOTE 1-2 (A566.WBSps.ca)
 * - matrix:     the MATRIX rack: the M826 Matrix Mixer, 16 flows in × 16 out, mix-minus (Matrix-Mixer.WBSps.ca, #131)
 * - ltc:        the LTC (Linear Timecode) rack: TC24 … TC100 timecode generators, UTC (Coordinated Universal Time) / COMPUTER / OFFSET (LTC.WBSps.ca)
 * - presence:   the PRESENCE rack: eight M458S Signal Presence Indicators, dead air → lamp, yellow alarm, IS-07 tally (Signal-Presence.WBSps.ca)
 * - analyzer:   the `NORCY` rack: the M439 audio analyzer (`NORCY`'s 1120 AUDIO ANALYZER), level, frequency, `THD`+N (total harmonic
 *               distortion plus noise), `SINAD` (signal to noise and distortion), S/N, a sine source and a sweep, in the browser (Norcy-Analyzer)
 * - timer:      the TIMER rack: the UP/DOWN TIMER, two keypad timers A and B, each sent as LTC (Timer.WBSps.ca)
 * - updown:     the UP/DOWN TIMERS alone: the UDT-5701, the APK-4483 and the parliamentary prototype (Studio-Clock.WBSps.ca)
 * - clocks:     the LEITCH (Leitch Technology) CLOCKS rack: M752R | M752C-L LED clock | M752C-D desk clock | M752C-A analog clock | M752R
 *               (Studio-Clock.WBSps.ca); the first view on leitchclocks.com
 * - timeframe:  the TIME FRAME racks, PTP (Precision Time Protocol) clocks: M752F TIME CODE FRAME (`PTP-RX 1-4`, NTP (Network Time Protocol) 1/2, CHANGEOVER, WATCH, TCG (Timecode Generator) 1-8) and M752N
 *               GNSS (Global Navigation Satellite System) / NTP COMPARE (Time-Frame.WBSps.ca); the brand of each theme
 * - coms:       the COMS rack: M451 talkback, eight coms lines, talk crosspoints (COMS.WBSps.ca)
 * - distribution: DISTRIBUTION, ten DAs: one stream in, eight outputs announced under new SDPs (Distribution.WBSps.ca)
 * - sprockets:  SPROCKETS, the magnetic-film recorder and player: M411 amps, heads, timecoded WAV (Waveform Audio File Format), 10-minute files (Sprockets.WBSps.ca)
 * - scanalyzers: SCANALYZERS, the Scanalyzer's data tools live: CHORDS, NOTES, RHYTHM, GUITAR (Song Glide), then SPECTRUM, WATERFALL, ASSAY (Scanalyzers.WBSps.ca); rack 3 two CM-14 Real-time Analysers (RTA.WBSps.ca) and a CM-15 Transfer Function Analyser (Transfer-Function.WBSps.ca), src/views/scanalyzers-view.ts
 * - browser:    BROWSER, first in INPUTS: M490W, the WEB BROWSER RECEIVER (a shared tab into the TAP), and M470W, the WEB
 *               BROWSER MICROPHONE + HEADPHONE MONITOR (this browser's microphone in, any flow out to its headphones) (Browser.WBSps.ca)
 * - routing:    Web Router (inputs × outputs grid) in the XTM (Ward-Beck XTM console)
 * - discovery:  every flow heard (SAP (Session Announcement Protocol), RAVENNA (RAVENNA audio-over-IP technology), NMOS (Networked Media Open Specifications), Dante), the TAP's own, and the ones it wraps
 * - receivers:  RECEIVERS, sixteen S482 audio monitors (`RX 1` … `RX 16`: four presets A-D) each with its AMS-81 (2-mix), tabs by range (RECEIVERS 1-2 …);
 *               `CH 8` key: router `CH 8`
 * - (hardware: now the `HW` OUT module at the end of routing; #hardware opens routing)
 * - reftones:   `Ref Tones`, the POD-33's four reference tones (align to loudness standards) and the phase meter
 * - generators: Spitters: M452S Bit Spitter and its set (mode name kept for links)
 * - arpeggio:   the M452M arpeggio (an 8-channel song, its own flow and transmitter)
 * - scte:       `SCTE` 104 triggers: M5041S splice, M5041T signal, M5041B breaks, M5041R receiver and judge (ANC.WBSps.ca web/scte.ts)
 * - anc:        the ANC (Ancillary data) rack: M5040G ST 2110-40 ancillary data generator, M5040R receiver (ANC.WBSps.ca)
 * - crew:       CREW: who sits where in the control, replay and acquisitions rooms (Timer.WBSps.ca sports)
 * - remote:     REMOTE: a touch panel built from the tree of a device found on the network (src/views/remote-panel-view.ts)
 * - touchpanel: the TOUCH PANEL BUILDER: pages of controls that the user draws; each is a block of LOGIC
 *               (Touch-Panel-Builder.WBSps.ca)
 * - streamdeck: the STREAM DECK rack: pages of keys and knobs bound to any control, on screen and pushed to an Elgato
 *               Stream Deck + XL (Stream-Deck.WBSps.ca)
 * - obs:        the OBS (Open Broadcaster Software) bucket: M830 OBS PLUGIN (the download that ties the console into OBS) and M830L OBS LINK
 *               (Ward-Beck-OBS-Plugin/web)
 * - rpc:        the RPC (Remote Procedure Call) rack: XML-RPC / JSON-RPC gets and sets of every IS-12 parameter on :9016 (RPC.WBSps.ca)
 * - ndi:        the NDI (Network Device Interface) rack: four NDI audio transmitters (MXL flow out) and four receivers (into the MXL pool) (NDI.WBSps.ca)
 * - mxlexplorer: MXL DOMAIN EXPLORER: each MXL domain on the Tap's machine, its flows, their state and loudness
 *               (MXL-Explorer.WBSps.ca)
 * - nmosexplorer: NMOS EXPLORER: each NMOS node, its resources and the picked one (NMOS-Explorer.WBSps.ca)
 * - signalmap:  SIGNAL MAP: every flow of the Tap and what feeds it, origins left, outputs right, a root fault as a
 *               dot alarm (src/views/graph-view.ts, GET /api/graph, XTM #107)
 * - webrtc:     the WEB RTC (Real-Time Communication) rack: one module for each WebRTC session (WHIP peers into wbs-webrtc-<peer>, WHEP (WebRTC-HTTP Egress Protocol) players),
 *               the COMS backup leg (WebRTC.WBSps.ca, XTM #91); only in a build that has the clone
 * - codec:      the CODEC rack: ten M429 Codec Link modules, MP3 / AAC (Advanced Audio Coding) / Opus to and from one far address over
 *               RTP (Real-time Transport Protocol) or HTTP (HyperText Transfer Protocol) into wbs-codec-rx-<n> (Codec-Link.WBSps.ca, XTM #123); only in a build that has the clone
 * - cld:        the CLD (Crazy Long Delay (the M423C rack of the XTM, CLD.WBSps.ca)) rack: the Crazy Long Delay, outputs 15, 30, 60, 120 minutes late (CLD.WBSps.ca)
 * - carts:      the CARTS rack: the cart LIBRARY, four PL400 cart players (Cart-Library.WBSps.ca, PL400.WBSps.ca) and PL800 loop players 1-2 (Loop-Player.WBSps.ca); rack 2 PL800 3-5
 * - mxl:        one EBU (European Broadcasting Union) DMF / MXL ring buffer per transmitter
 * - timing:     PTP grandmasters and clocks
 * - schematic:  the signal flow as a hand-drawn Ward-Beck schematic (devices, IPs, selectors, levels, VU (Volume Unit) meters)
 * - logging:    telemetry export and the TAP's live log
 * - snapshots:  SNAPSHOTS: store and recall the console, the recall scope and safes, and the cue list with GO and BACK (XTM #253)
 * - channelpath: `CH PATH`, one channel's whole signal path as the real module faces in signal order, hop by hop from
 *               the SDP (Session Description Protocol) texts of the Tap (src/views/channel-path-view.ts); opened by a channel number on the
 *               M526 CHANNEL STATUS glass, BACK or Escape goes back to the bucket before it
 */

import { setKeyName } from './menu-key-name';
import { nameRacks } from './page-headings';
import { domainOfBucket, domainSvg, DOMAIN_SHAPES } from '../core/domains';
import { lookOf } from '../core/looks';
import { placementPicked, onPlaceNeeded, placement } from '../modules/venue/current';
import { findNames, wantRow, type FindName, type FindTarget } from './find-names';
import { describeKey, describeKeys } from './key-descriptions';
import { menuArrowKeys } from './menu-arrow-keys';
import { getActiveXmxlInstances, setSelectedXmxlInstance } from '../audio/engine/sources/xmxl-discovery';
import { TRANSMITTER_NAMES } from '../views/tx-names';
import { channelOffset } from '../core/shows';
import { onState } from '../state/statebase';
import { showRackPage, REFERENCE_WIDTH, REFERENCE_HEIGHT, PER_RACK, ONLY } from './rack-ratio';
import { isPending, mountNow, warm , mountLater } from './lazy-mount';
import { SHOW_VIEWS, SHOWS_EVENT, showLabels, declaredPlaces, makeShowCurrent, showsOnAir, type ShowOnAir, type ShowView } from '../core/shows';
// the light list of the fields, not the placement files (#100: they load with the SPORTS or PLACES rack)
import { pickList, listing } from '../modules/venue/pick-list';
import { clockAt, clockListing } from '../../Studio-Clock.WBSps.ca/web/clock-list';
import { monitorSeam, watchMonitorSeam, monitorStarts } from './monitor-seam';
import { BANK, BANKS, bankLabel, bankKeyLabel, bankTo, setBanksOnScreen } from '../../Channels.WBSps.ca/web/channels';
import { PATH_CHANNEL_KEY } from '../views/channel-path-key';
import { openDotMenu } from '../views/xtm/lib/dot-select';
import { measure, mutate } from './frame-batch';
import { afterPaint } from './after-paint';
import IS04_CARD from '../../NMOS-IS-04.WBSps.ca/module.json?menu';
import IS05_CARD from '../../NMOS-IS-05.WBSps.ca/module.json?menu';
import IS07_CARD from '../../NMOS-IS-07.WBSps.ca/module.json?menu';
import IS12_CARD from '../../NMOS-IS-12.WBSps.ca/module.json?menu';
import BCP008_CARD from '../../NMOS-BCP-008.WBSps.ca/module.json?menu';
import EMBER_CARD from '../../Ember-Plus.WBSps.ca/module.json?menu';
import SNMP_CARD from '../../SNMP.WBSps.ca/module.json?menu';
import ST2138_CARD from '../../SMPTE-ST2138.WBSps.ca/module.json?menu';
import MIDI_CARD from '../../MIDI.WBSps.ca/module.json?menu';
import OSC_CARD from '../../OSC.WBSps.ca/module.json?menu';
import AES70_CARD from '../../AES70.WBSps.ca/module.json?menu';
import MOS_CARD from '../../MOS.WBSps.ca/module.json?menu';
import { VIDEO_BUCKETS, PROTOCOL_BUCKETS, videoMode, videoStageId, initialiseVideoBuckets, type VideoMode } from './video-buckets';
import { BENCH_STAGES, BENCH_GROUP, initialiseBenchBuckets, benchShown, type BenchMode } from './bench-buckets';
import { PERFORMER_GROUP, PERFORMER_MODES, performerStageId, initialisePerformerBuckets, type PerformerMode } from './performer-buckets';

/** A popped-out window (?popout, a URL (Uniform Resource Locator) query): only its rack, no meter bridge, bars or footer (css/components/popout.css) */
/**
 * One module alone at its own address, the module id (user, 2026-12-06: "each intercom needs a POP OUT", "for each user
 * to have their own URL for their panel", "it should be the module id"): ward-beck.ca/M494.3 (or ?panel=M494.3) is the
 * rack pop-out of that module's view with only that module in it, as big as the window allows (rack-ratio.ts).
 */
// every intercom panel is also a socket of its own on the Tap (host/src/http.rs serve_panels, user 2026-12-06: "a local
// port per panel", "each is served as a URL with a socket"): :788n = the M7880 (coms line n), :789n = M7886 announcer n
const PORT_PANEL = ((port) => (port > 7880 && port < 7889 ? `M494.${port - 7880}` : port > 7890 && port < 7899 ? `M7886.${port - 7890}` : ''))(+location.port);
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
/** A placement view's own window (its POP OUT, ?popout&place-window): it keeps its map. It neither follows the
 *  console's pick nor writes its own: the console, gone to another map, came straight back, and moved this window. */
const PLACE_WINDOW = new URLSearchParams(location.search).has('place-window');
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
    const navigation = document.createElement('nav');
    navigation.className = 'xtm-panel-logos';
    navigation.setAttribute('aria-label', 'Themes');
    navigation.append(...keys);
    document.body.append(navigation);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', logos, { once: true }); else logos();
}
/** a module's own address (ward-beck.ca/M494.4) */
/** A panel's own Tap socket (host/src/http.rs serve_panels): M494.<n> (the M7880) on :788n, M7886.<n> on :789n. */
export const panelPort = (id: string): number => {
  const panelMatch = /^(M494|M7880|M7886)\.([1-8])$/i.exec(id);
  return panelMatch ? (panelMatch[1]!.toUpperCase() === 'M7886' ? 7890 : 7880) + +panelMatch[2]! : 0;
};
/** where a panel lives: its own socket on the Tap when one is running (tap), else its address on this site */
export const panelUrl = (id: string, tap = false) => (tap && panelPort(id)
  ? `http://127.0.0.1:${panelPort(id)}/`
  : `${location.origin}${location.pathname.replace(/[^/]*$/, '')}${id}`);
/** Open a module alone in its own window, at its own address (again: the same window brought forward). */
export function popOutPanel(id: string, tap = false): void {
  const url = `${panelUrl(id, tap)}${location.hash.split('/')[1] ? `#x/${location.hash.split('/')[1]}` : ''}`;
  const panelWindow = window.open(url, `xtm-${id}`, `popup,width=${Math.min(screen.availWidth, 1400)},height=${Math.min(screen.availHeight, 940)}`);
  panelWindow?.focus();
}

/**
 * Which modules are out in their own windows (user, 2026-12-06: "when it is popped out there should be a link and there
 * should be something indicating they moved it"): each lone panel says so on a BroadcastChannel every 2 s and when it
 * closes; the console covers that module with MOVED and its link while it hears it.
 */
const panelsOut = new Map<string, number>();
const panelWatchers = new Set<() => void>();
export const panelOut = (id: string) => panelsOut.has(id.toUpperCase());
export const onPanels = (listener: () => void) => { panelWatchers.add(listener); };
const panelBus = typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm-panels') : null;
const panelsChanged = () => panelWatchers.forEach((watcher) => watcher());
if (panelBus && PANEL) {
  const say = (out: boolean) => panelBus.postMessage({ id: PANEL, out });
  say(true);
  setInterval(() => say(true), 2000);
  panelBus.onmessage = (messageEvent) => { if (messageEvent.data?.ask) say(true); };
  addEventListener('pagehide', () => say(false));
} else if (panelBus) {
  panelBus.onmessage = (messageEvent) => {
    const { id, out } = messageEvent.data ?? {};
    if (typeof id !== 'string') return;
    const had = panelsOut.has(id);
    if (out) panelsOut.set(id, Date.now()); else panelsOut.delete(id);
    if (had !== !!out) panelsChanged();
  };
  panelBus.postMessage({ ask: true });
  setInterval(() => { // a window that died without a word
    let gone = false;
    for (const [id, lastHeard] of panelsOut) if (Date.now() - lastHeard > 6000) { panelsOut.delete(id); gone = true; }
    if (gone) panelsChanged();
  }, 2000);
}

/** Open a view in its own window: the same console at that view and skin, as a pop-out */
function popOut(mode: LowerUnitMode, page: number, name: string): void {
  const skin = location.hash.slice(1).split('/')[1] || (() => { try { return localStorage.getItem('xtm.mode') || ''; } catch { return ''; } })();
  const url = `${location.pathname}?popout#${mode}${page ? `-${page + 1}` : ''}${skin ? `/${skin}` : ''}`;
  const popOutWindow = window.open(url, `xtm-${mode}-${page}`, `popup,width=${Math.min(screen.availWidth, 1800)},height=${Math.min(screen.availHeight, 760)}`);
  popOutWindow?.focus();
  if (popOutWindow) popOutWindow.addEventListener('load', () => { popOutWindow.document.title = `${name || mode} · XTM`; });
  // (the Control key on AUTOMATION is the editor popped out too, as its own POP OUT key)
  if (popOutWindow && mode === 'automation') window.dispatchEvent(new CustomEvent('xtm-popped-out', { detail: { view: mode } }));
}

/**
 * Opens only the pieces `only` (first place, last place, module in it or -1) of the rack `stage` in a window of its own, `windowWidth` × `windowHeight` pixels inside
 * (null: the full view). The user can give the window any size; the modules grow with it.
 * Why: a held maker name (module-pop.ts; user, 2026-12-16: "pop out to a new screen and be sizable").
 */
/** `app`: the window offers to install itself as an app of its own (index.html gives a pop-out its own manifest, named
 * by `name`; pwa-install.ts initPopApp shows the key). Why: user, 2026-12-19: "each module COULD be an application",
 * "POP OUT AS APP ON PHONE". `placeWindow`: a placement view's own window (PLACE_WINDOW above; index.html gives it the
 * console's theme changes). Gives the window, or null when there is none. */
export function popOutRack(stage: HTMLElement, only: [number, number, number] | null, name: string, windowWidth: number, windowHeight: number, app = false, placeWindow = false): Window | null {
  const url = popOutUrl(stage, only, name, app, placeWindow);
  if (!url) return null;
  const mode = url.split('#')[1]!.split('/')[0]!;
  const rackWindow = window.open(url, `xtm-${stage.id}-${only?.join('_') ?? 'all'}`,
    `popup,resizable=yes,width=${Math.round(Math.min(screen.availWidth, windowWidth))},height=${Math.round(Math.min(screen.availHeight, windowHeight))}`);
  rackWindow?.focus();
  rackWindow?.addEventListener('load', () => { rackWindow.document.title = `${name || mode.toUpperCase()} · XTM`; });
  return rackWindow;
}

/** The address of a pop-out: the rack of `stage`, or only its modules `only` [from, to, part]. Why: popOutRack and
 * the floating window (module-pop.ts float) open the same page. */
export function popOutUrl(stage: HTMLElement, only: [number, number, number] | null, name: string, app = false, placeWindow = false): string | null {
  const mode = (Object.keys(STAGES) as LowerUnitMode[]).find((candidate) => STAGES[candidate].ids.includes(stage.id));
  if (!mode) return null;
  const skin = location.hash.slice(1).split('/')[1] || (() => { try { return localStorage.getItem('xtm.mode') || ''; } catch { return ''; } })();
  const part = only ? `&in=${stage.id}&only=${only[0]}-${only[1]}&across=${stage.dataset.rackAcross || 10}${only[2] < 0 ? '' : `&part=${only[2]}`}` : '';
  const label = `&name=${encodeURIComponent(name || mode.toUpperCase())}${app ? '&app' : ''}${placeWindow ? '&place-window' : ''}`;
  return `${location.pathname}?popout${part}${label}#${mode}${skin ? `/${skin}` : ''}`;
}

export type LowerUnitMode = ShowView | 'carousel' | 'crew' | 'remote' | 'crowd' | 'laff' | 'radiomix' | 'scte' | 'automation' | 'speaker' | 'gangdelay' | 'updown' | 'dtmf' | 'loudness' | 'meterpanel' | 'meterbunch' | 'monitoring' | 'ifb' | 'loudspeakers' | 'crossover' | 'cinema' | 'nielsen' | 'presence' | 'tcreaders' | 'analyzer' | 'data' | 'pipeline' | 'filters' | 'compressor' | 'echo' | 'longdelay' | 'trim' | 'shuffler' | 'level' | 'reverb' | 'cld' | 'anc' | 'ndi' | 'mxlexplorer' | 'nmosexplorer' | 'signalmap' | 'webrtc' | 'codec' | 'streamdeck' | 'rpc' | 'obs' | 'sportscontrol' | 'p160' | 'premix' | 'm460' | 'stage' | 'arena' | 'stadium' | 'studio' | 'gathering' | 'audience' | 'concerthall' | 'openfield' | 'bobsleigh' | 'tennis' | 'pingpong' | 'hockey' | 'boxing' | 'swimming' | 'sports' | 'places' | 'paging' | 'faders' | 'fadersroute' | 'summing' | 'consoleeq' | 'summingfx' | 'gca' | 'a566' | 'matrix' | 'changeover' | 'coms' | 'distribution' | 'sprockets' | 'scanalyzers' | 'browser' | 'routing' | 'discovery' | 'receivers' | 'reftones' | 'generators' | 'arpeggio' | 'cbc' | 'carts' | 'clocks' | 'clocks2' | 'timeframe' | 'mxl' | 'timing' | 'logging' | 'ltc' | 'timer' | 'm4000' | 'meinberg2' | 'members' | 'channelpath' | 'snapshots' | 'schematic' | 'reference' | 'statebase' | 'logic' | 'touchpanel' | 'settings' | VideoMode | BenchMode | PerformerMode;

const STAGES: Record<LowerUnitMode, { ids: string[]; display: string }> = {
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
  summing: { ids: ['summingStage'], display: 'block' },
  consoleeq: { ids: ['consoleEqStage'], display: 'block' },
  summingfx: { ids: ['summingFxStage'], display: 'block' },
  gca: { ids: ['gcaStage'], display: 'block' },
  a566: { ids: ['a566Stage'], display: 'block' },
  matrix: { ids: ['matrixStage'], display: 'block' },
  changeover: { ids: ['changeoverStage'], display: 'block' },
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
  // the SPORTS racks (Timer.WBSps.ca/web/sports, docs/SPORTS-PLAN.md): the S750 controller, and the game picked
  sportscontrol: { ids: ['sportsControlStage'], display: 'block' },
  ...(Object.fromEntries(SHOW_VIEWS.map((view, index) => [view, { ids: [`showStage${index + 1}`], display: 'block' }])) as Record<ShowView, { ids: string[]; display: string }>),
  touchpanel: { ids: ['touchpanelStage'], display: 'block' },
  remote: { ids: ['remoteStage'], display: 'block' },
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
const mountView = (mode: LowerUnitMode): void => STAGES[mode].ids.forEach((id) => mountNow(document.getElementById(id)));

/**
 * Starts the code load of the views of each view key that the pointer goes over or the keyboard focuses (lazy-mount.ts
 * warm). It builds nothing.
 *
 * Why: #100: a view's code loads with its first show. The pointer is on a key some 100 milliseconds before the click; the code is
 * fetched then, so that the first show waits only for the build. One listener on the document serves every menu
 * (footer drop-ups, APK (APK.audio (the two-rack APK.audio layout and site)) side panels, the rack keys); a key already warmed costs one Set look-up.
 */
const warmOnIntent = (): void => {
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
 * off when not. Faders.WBSps.ca/web/faders.css hides the ROUTE / FADER page key with it.
 *
 * Why: that rule was html:has(#fadersStage:not([style*=…])):has(#fadersRouteStage…), which made Chrome check the whole
 * document again on each change of a style attribute anywhere (a meter bar, a fader) (#76). The class changes only here.
 */
function markBothFaders(): void {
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
function showStage(stage: HTMLElement, shown: boolean, display: string): void {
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
const HIDDEN: readonly LowerUnitMode[] = Object.keys(import.meta.glob('../../IMS-M4000.WBSps.ca/web/index.ts')).length ? ['m4000', 'meinberg2'] : [];
/** WEB RTC (XTM #91) is in the build only when its module repository is (WebRTC.WBSps.ca); without it, no key and no view. */
const HAS_WEBRTC = Object.keys(import.meta.glob('../../WebRTC.WBSps.ca/web/index.ts')).length > 0;
/** CODEC (M429, XTM #123) is in the build only when its module repository is (Codec-Link.WBSps.ca). */
const HAS_CODEC = Object.keys(import.meta.glob('../../Codec-Link.WBSps.ca/web/index.ts')).length > 0;
/** The views of a member's own build (XTM #184; vite.config.ts defines it from the recipe). Not defined: every view. */
declare const __WBS_VIEWS__: readonly string[] | undefined;
const MODES = (Object.keys(STAGES) as LowerUnitMode[]).filter((mode) => ((mode !== 'm4000' && mode !== 'meinberg2') || HIDDEN.includes(mode)) && (mode !== 'webrtc' || HAS_WEBRTC) && (mode !== 'codec' || HAS_CODEC) && (typeof __WBS_VIEWS__ === 'undefined' || __WBS_VIEWS__.includes(mode) || (SHOW_VIEWS.includes(mode as ShowView) && __WBS_VIEWS__.includes('sportscontrol'))));
/** the views a quadrant may be filled with (never a hidden one) */
const FILLABLE = MODES.filter((mode) => !HIDDEN.includes(mode) && !SHOW_VIEWS.includes(mode as ShowView));
/** the skin this site wears of itself (index.html's domain self-awareness), '' where the viewer's own is kept */
const HOST_SKIN = ((hostName) => /(^|\.)mediaexchangelayer\.com$/i.test(hostName) ? 'mxl'
  : /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(hostName) ? 'leitch'
  : /(^|\.)(ward-beck|wardbeck)\.ca$/i.test(hostName) ? 'wbs-ca'
  : /(^|\.)wbsps\.ca$/i.test(hostName) ? ''
  : /(^|\.)(ward-beck|wardbeck)\.[a-z]+$/i.test(hostName) ? 'wbs-dark'
  : /(^|\.)(mccurdyradio|mccurdy)\.com$/i.test(hostName) ? 'mccurdy-light'
  : /(^|\.)(mccurdyradio|mccurdy)\.ca$/i.test(hostName) ? 'mccurdy-dark' : '')(location.hostname);

/** The rack that feeds each transmitters page (data-stream-view.ts names the pages by group: txGroup); a TURRET is an
 *  M7886 announcer turret, in the INTERCOM (the AutoFaders are `AUTOFADER`) */
const TRANSMITTER_SOURCE: Record<string, LowerUnitMode> = {
  ROUTER: 'routing', TONES: 'reftones', CBC: 'cbc', SPITTERS: 'generators', TEST: 'generators', LTC: 'ltc', TIMER: 'timer', 'SPEAKER TIMING': 'speaker', 'UP/DOWN TIMERS': 'updown', 'APK-4483': 'updown', 'M752C-T': 'updown', 'M752C-P': 'updown', 'PARLIAMENTARY CLOCK': 'updown', SCTE: 'scte', M450: 'radiomix', 'RADIO MIXER': 'radiomix', 'SCTE 104': 'scte', 'SCTE 35': 'scte', 'AD BREAKS': 'scte', 'SPEAKER TIMER': 'speaker', 'SPEAKER RUNDOWN': 'speaker', 'CUE LIGHT': 'speaker', PAGING: 'paging', M718P: 'paging', 'PAGING ROUTER': 'paging', 'UP/DOWN TIMER': 'timer', 'LEITCH CLOCKS': 'clocks', CLOCKS: 'clocks', CLOCK: 'clocks', M752C: 'clocks', 'STUDIO CLOCK': 'clocks', 'TIME FRAME': 'timeframe', TIMEFRAME: 'timeframe', M752F: 'timeframe', M752N: 'timeframe', 'TIME CODE FRAME': 'timeframe', 'GNSS / NTP COMPARE': 'timeframe', GNSS: 'timeframe', UDT: 'timer', FILTERS: 'filters', M464V: 'filters', 'VARIABLE FILTER': 'filters',
  'TOUCH PANEL': 'touchpanel', D4N: 'a566', 'GANGED DELAY': 'gangdelay', DTMF: 'dtmf', 'DIAL PAD': 'dtmf', 'TIME SOUP': 'gangdelay', 'AUTOMATIC GAIN REDUCTION': 'a566', AUTOMIXER: 'a566', 'TOUCH PANEL BUILDER': 'touchpanel', S482: 'receivers', 'AUDIO MONITOR': 'receivers', DYNAMICS: 'compressor', PROCESSING: 'filters', ECHO: 'echo', 'AEC-1': 'echo', 'CTC-1': 'echo', M705E: 'echo', M705C: 'echo', TRIM: 'trim', M425: 'trim', SHUFFLER: 'shuffler', M468S: 'shuffler', 'CHANNEL SHUFFLER': 'shuffler', CROSSOVER: 'crossover', CINEMA: 'cinema', M419: 'cinema', M419B: 'cinema', 'B-CHAIN': 'cinema', 'B-CHAIN EQ': 'cinema', 'CINEMA PROCESSOR': 'cinema', M418: 'crossover', 'FIR FILTER': 'filters', FIR: 'filters', M404F: 'filters', M402G: 'loudspeakers', 'GRAPHIC EQUALIZER': 'loudspeakers', M417: 'loudspeakers', 'AMBIENT COMPENSATOR': 'loudspeakers', M462P: 'filters', 'PARAMETRIC EQUALIZER': 'filters', LEVEL: 'level', 'PEAK LIMITER': 'level', 'TRUE PEAK LIMITER': 'level', M406L: 'level', LEVELER: 'level', AGC: 'level', M467E: 'level', EXPANDER: 'level', M466R: 'level', 'RMS LIMITER': 'level', FADES: 'p160', FADE: 'p160', 'LONG DELAY': 'longdelay', M423: 'longdelay', M423C: 'cld', M401F: 'echo', FEEDBACK: 'echo', 'FEEDBACK SUPPRESSOR': 'echo', REVERB: 'reverb', DELAY: 'reverb', 'DLY-1K': 'reverb', RBX30: 'reverb', REMT: 'reverb', M426: 'reverb', PITCH: 'reverb', 'PITCH SHIFTER': 'reverb', M465E: 'reverb', 'MULTI-TAP ECHO': 'reverb', M427: 'reverb', FLANGER: 'reverb', M428: 'reverb', 'FREQUENCY SHIFTER': 'reverb', 'FREQ SHIFTER': 'reverb', PL800: 'carts', 'LOOP PLAYER': 'carts', 'CM-14': 'scanalyzers', RTA: 'scanalyzers', 'REAL-TIME ANALYSER': 'scanalyzers', 'CM-15': 'scanalyzers', 'TRANSFER FUNCTION': 'scanalyzers', 'RMA-404': 'reverb', SONIC: 'reverb', M459S: 'reverb', M465S: 'reverb', M465P: 'reverb', M423K: 'reverb', M400F: 'reverb', DIST: 'reverb', DISTORTION: 'reverb', 'PRE-MIX': 'premix', M460: 'm460', 'M460 ROUTER': 'm460', M460A: 'm460', M460M: 'm460', 'M460-MX': 'm460', 'M460-BUS': 'm460', STAGE: 'stage', ARENA: 'arena', STADIUM: 'stadium', STUDIO: 'studio', GATHERING: 'gathering', AUDIENCE: 'audience', 'CONCERT HALL': 'concerthall', 'OPEN FIELD': 'openfield', BOBSLEIGH: 'bobsleigh', TENNIS: 'tennis', 'PING PONG': 'pingpong', HOCKEY: 'hockey', BOXING: 'boxing', SWIMMING: 'swimming', SPORTS: 'sports', PLACES: 'places', FADERS: 'faders', SNAPSHOT: 'snapshots', CUES: 'snapshots', STATEBASE: 'statebase', 'STATE-A-BASE': 'statebase', SUMMING: 'summing', M473: 'summing', A566: 'a566', MATRIX: 'matrix', M826: 'matrix', 'MIX-MINUS': 'matrix', CHANGEOVER: 'changeover', M445: 'changeover', AUTOFADER: 'p160', 'STUDIO AUDIENCE': 'audience', TURRET: 'coms', SPROCKET: 'sprockets', CARTS: 'carts', CLD: 'cld', 'CRAZY LONG DELAY': 'cld', ANC: 'anc', ANCILLARY: 'anc', 'ADG-40': 'anc', 'ADR-40': 'anc', 'ADC-40': 'anc', M5040G: 'anc', M5040R: 'anc', M5040T: 'anc', M5040C: 'anc', 'ANC CHAT': 'anc', 'CHAT ROOM': 'anc', '2110-40': 'anc', NDI: 'ndi', 'WEB RTC': 'webrtc', WEBRTC: 'webrtc', WHIP: 'webrtc', WHEP: 'webrtc', CODEC: 'codec', 'CODEC LINK': 'codec', M429: 'codec', MP3: 'codec', AAC: 'codec', OPUS: 'codec', 'MXL EXPLORER': 'mxlexplorer', 'NMOS EXPLORER': 'nmosexplorer', 'DOMAIN EXPLORER': 'mxlexplorer', 'STREAM DECK': 'streamdeck', STREAMDECK: 'streamdeck', RPC: 'rpc', OBS: 'obs', 'OBS PLUGIN': 'obs', 'OBS LINK': 'obs', M830: 'obs', M830L: 'obs', 'SPORTS CONTROLLER': 'sportscontrol', S750: 'sportscontrol', GAME: 'show1', 'GAME RACK': 'show1', S751: 'timer', S760: 'show1', S761: 'show1', S770: 'show1', S771: 'show1',
};
/** Gives the view of a bucket or module name (INTERCOM, M468S, CARTS …) or a view's own name, else undefined. Why: the
 *  POOL MANAGER opens the module of a stopped flow (user, 2026-12-17: "the devices that are off clicking should take
 *  them to the module"). */
export const viewOfName = (name: string): string | undefined => TRANSMITTER_SOURCE[name.toUpperCase()] ?? (MODES.includes(name.toLowerCase() as LowerUnitMode) ? name.toLowerCase() : undefined);
/** A view's partner, opened under it in APK.audio's two racks (the transmitters' pages: txSource) */
const PARTNER: Partial<Record<LowerUnitMode, LowerUnitMode>> = { faders: 'fadersroute', fadersroute: 'faders' };
/** The CONSOLE's two views of one bank of channels: wherever both show, the same bank (user, 2026-12-10: "these should
 *  always be the right pairs"); FADER ROUTE n over FADERS n, a bank changed on either moves the other */
const CONSOLE_PAIR: readonly LowerUnitMode[] = ['fadersroute', 'faders'];
/** every CONSOLE view of a bank of eight, each with its CHANNELS module (Channels.WBSps.ca): the pair and the `CONSOLE EQ`
 *  (user, 2026-12-12: `"the channel and eq selectors with the EQ as well"`); a bank picked on any moves the others */
const CONSOLE_BANKED: readonly LowerUnitMode[] = [...CONSOLE_PAIR, 'consoleeq'];
/** A console strip's order, top to bottom, for racks stacked one over the other (user, 2026-12-14: `"EQ, compression, routing, then faders"`) */
const STRIP_ORDER: readonly LowerUnitMode[] = ['consoleeq', 'compressor', 'fadersroute', 'faders'];
/** channels to a bank (Channels.WBSps.ca/web/channels.ts BANK) */
const BANK_WIDTH = BANK;
const consoleStage = (view: LowerUnitMode) => document.getElementById(STAGES[view].ids[0]!);
/**
 * Gives the domain of a view: the footer group (the bucket) that holds it, INPUTS … LOGIC, or '' for none.
 * Why: user, 2026-12-20: a bank on screen lights in "Its bucket's domain colour" (src/core/domains.ts).
 */
const domainOfView = (view: LowerUnitMode): string => (view === 'scte' ? 'SCTE' : domainOfBucket(GROUPS.find(([, views]) => views.includes(view))?.[0] ?? ''));
/**
 * Tells the CHANNELS modules (Channels.WBSps.ca setBanksOnScreen) which banks the buckets on screen show, each with the
 * domain of its bucket, rack A's first. A bucket shows the banks of its CHANNELS modules on the shown tab (the others
 * carry .rack-spill, rack-ratio.ts) and the channel of a `CH PATH` (`data-shows-channel`).
 *
 * Why: user, 2026-12-20: "a group that is on screen should be colour coded for what monitor bucket it is in", "Its
 * bucket's domain colour": several buckets showing different banks light them in several colours; the others stay red.
 */
function paintBanksOnScreen(): void {
  const shown = new Map<number, string>();
  const isOnScreen = (stage: HTMLElement | null): stage is HTMLElement => !!stage && stage.style.display !== 'none' && !stage.classList.contains('xtm-parked');
  const stages = MODES.map((view) => ({ view, stage: consoleStage(view) }))
    .filter((pair): pair is { view: LowerUnitMode; stage: HTMLElement } => isOnScreen(pair.stage))
    .sort((first, second) => (first.stage.dataset.rackSlot || 'Z').localeCompare(second.stage.dataset.rackSlot || 'Z'));
  for (const { view, stage } of stages) {
    const domain = domainOfView(view);
    if (!DOMAIN_SHAPES[domain]) continue;
    const add = (bank: number) => { if (bank >= 0 && bank < BANKS && !shown.has(bank)) shown.set(bank, domain); };
    stage.querySelectorAll<HTMLElement>('.mf-banks[data-mf-bank]:not(.rack-spill)').forEach((module) => {
      for (let offset = 0; offset < +(module.dataset.mfPer || 1); offset++) add(+module.dataset.mfBank! + offset);
    });
    stage.querySelectorAll<HTMLElement>('[data-shows-channel]').forEach((element) => add(Math.floor((+element.dataset.showsChannel! - 1) / BANK_WIDTH)));
  }
  setBanksOnScreen(shown);
}
/** The frame request of the next paintBanksOnScreen (0: none). */
let banksFrame = 0;
/**
 * Paints the banks on screen once in the next frame, after the racks are laid out, for all the requests of this frame.
 * Why: user, 2026-12-20: "a group that is on screen should be colour coded for what monitor bucket it is in".
 */
const banksOnScreenSoon = (): void => { if (!banksFrame) banksFrame = requestAnimationFrame(() => { banksFrame = 0; paintBanksOnScreen(); }); };
/** the bank on a tab of a CONSOLE view: its first channel's, else its CHANNELS module's (the `CONSOLE EQ`; rack-ratio.ts
 *  writes each module's data-rack-page) */
const pageBank = (view: LowerUnitMode, page: number): number => {
  const firstChannel = consoleStage(view)?.querySelector<HTMLElement>(`[data-mf-mod][data-rack-page="${page}"]`);
  if (firstChannel) return Math.floor((+firstChannel.dataset.mfMod! - 1) / BANK_WIDTH);
  const channelsModule = consoleStage(view)?.querySelector<HTMLElement>(`.mf-banks[data-mf-bank][data-rack-page="${page}"]`);
  return channelsModule ? +channelsModule.dataset.mfBank! : page;
};
/** the tab a bank is on in a CONSOLE view */
const bankPage = (view: LowerUnitMode, bank: number): number => {
  const stage = consoleStage(view), at = (stage?.querySelector<HTMLElement>(`[data-mf-mod="${bank * BANK_WIDTH + 1}"]`) ?? stage?.querySelector<HTMLElement>(`.mf-banks[data-mf-bank="${bank}"]`))?.dataset.rackPage;
  const pages = +(stage?.dataset.rackPages || 0);
  return at !== undefined && at !== '' ? +at : pages ? Math.min(bank, pages - 1) : bank;
};
/** Views whose two tabs pair with each other in APK's two racks, the first up top, the second below (user, 2026-12-06:
 *  "bottom button in APK mode loads sprockets up top and `MAG` writer below") */
// (the ROUTER's two parts no longer pair: user, 2026-12-25: "router 2 should be its own bucket")
const SELF_PAIR: readonly LowerUnitMode[] = ['sprockets'];
const transmitterSource = (page: number): LowerUnitMode | null =>
  TRANSMITTER_SOURCE[document.getElementById('mxlStage')?.dataset.rackPageGroups?.split('|')[page] ?? ''] ?? null;

/**
 * The footer's drop-ups, INPUTS · MOIP · TONES · CONSOLE · MIXERS · PLACEMENT · SPORTS · PROCESSORS · ANALYZERS · CAPTURE · SCIENCE · OUTPUTS · INTERCOM · TURRETS · PANELS (first: user, 2026-12-04: "enough for three drop ups … OUTPUTS … INPUTS and ANALYZERS";
 * "the recorder is an analyzer"). Each view's button moves into its group's list; a group's key shows the view
 * it holds when that view is on. Settings stays on the cog.
 */
const VENUES: readonly LowerUnitMode[] = ['stage', 'arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield'];
/** the sports with racks of their own, and their columns among the SPORTS catalogue's */
const SPORT_COLUMNS: readonly [LowerUnitMode, string][] = [['pingpong', 'INDOOR'], ['hockey', 'INDOOR'], ['boxing', 'INDOOR'], ['tennis', 'FIELDS'], ['swimming', 'WATER'], ['bobsleigh', 'MOUNTAIN']];
const SPORT_VIEWS = SPORT_COLUMNS.map(([view]) => view);
/** every placement map: one shows at a time */
const PLACE_VIEWS: readonly LowerUnitMode[] = [...VENUES, ...SPORT_VIEWS, 'sports', 'places'];
const PLACE_KEY = 'xtm.placement.v1';
/** the view last shown, as an address names it (view or view-tab): a launch whose address names no view opens it (#326) */
const LAST_VIEW_KEY = 'xtm.last.view';
/** the PLACEMENT key pressed while a map shows: the next space round (user, 2026-12-09: "pushing the placement button
 *  should cycle through the spaces"); else the one last shown */
const placeNext = (showing: string): LowerUnitMode =>
  PLACE_VIEWS.includes(showing as LowerUnitMode) ? PLACE_VIEWS[(PLACE_VIEWS.indexOf(showing as LowerUnitMode) + 1) % PLACE_VIEWS.length] : placeNow();
/** the placement map last shown (else HOCKEY's rink) */
const placeNow = (): LowerUnitMode => {
  try { const saved = localStorage.getItem(PLACE_KEY) as LowerUnitMode | null; if (saved && PLACE_VIEWS.includes(saved)) return saved; } catch {}
  return 'hockey';
};
/** Gives the footer's groups and their views, in order. Why: the MEMBERS builder starts each group as one row. */
export function viewGroups(): readonly [string, readonly string[]][] { return GROUPS; }

/** The footer's order (user, 2026-12-09: "Inputs outputs console placement processing mixers effects (reverb and delay)
 *  monitoring … on the second row... intercom turrets, panels, timing", "capture is bottom row"); the rest after them on
 *  the second row. The history of each group is in git (was INPUTS · MOIP · TONES · CONSOLE · MIXERS · PLACEMENT ·
 *  PROCESSORS · ANALYZERS · CAPTURE · SCIENCE · OUTPUTS …). */
const GROUP_LIST: readonly [string, readonly LowerUnitMode[]][] = [
  // SHOWS (was GAMES) first of all the groups (user, 2026-12-25: "the games should be renamed SHOWS and SHOWS should be the first")
  // GAMES (was SPORTS; user, 2026-12-22: "new GAME instead of sport", "all the game show and scores can live with games"): the S750
  // GAMES CONTROLLER, then the GAME rack of the game picked (one game a sport a venue; user, 2026-12-21: "it needs a sports controller")
  ['SHOWS', ['sportscontrol', ...SHOW_VIEWS]],
  ['CLOCKS', ['clocks']],
  // METERS and BUNCH OF METERS last (user, 2026-12-25: "meters and much of meters should be last")
  // LOGGING last (user, 2026-12-09: "the logging can move into the analyser tab")
  // PRESENCE: the M458S dead-air detectors (Signal-Presence.WBSps.ca, XTM#117), after NIELSEN
  // `NORCY`: the M439 audio analyzer (plan section 6, 2026-12-20), before PRESENCE, which stays last; its view is
  // 'analyzer'
  ['ANALYZERS', ['loudness', 'data', 'scanalyzers', 'nielsen', 'analyzer', 'tcreaders', 'presence', 'meterpanel', 'meterbunch']],
  // the recorder's two tabs, SPROCKETS and `MAG` WRITER
  // STATE-A-BASE and LOGGING under CAPTURE (user, 2026-12-13)
  // (the bucket was CAPTURE; user, 2026-12-23: "Capture becomes Recording")
  ['RECORDING', ['sprockets', 'automation', 'statebase', 'logging']],
  // the console's own channels and sub-groups; the routing over its faders, bank by bank (APK pairs, rack-pages below)
  // MEMBERS last: its key shows to a member only (the coffee cup filled; members.css)
  // `CH PATH` after FADERS: one channel's whole path (user, 2026-12-20: "so selecting 1. open up the WHOLE signal path based on the SDP")
  ['CONSOLE', ['fadersroute', 'consoleeq', 'faders', 'channelpath', 'snapshots', 'members']],
  // NMOS, the `SCTE` triggers and the control protocols all live here (user, 2026-12-22: "put all the nmos under control", "put `SCTE` under Control"); the buckets are in alphabetical order, DOCUMENTATION last
  // the DISCOVERY bay's control-protocol tabs, a drop-up of their own right after NMOS (user, 2026-12-12: "should be
  // under a new group called Control", "right after NMOS"): EMBER+, SNMP (Simple Network Management Protocol), SMPTE (Society of Motion Picture and
  // Television Engineers) ST 2138, filled as the bay lays out;
  // and the STREAM DECK rack (user, 2026-12-12: "under control, I would like a new rack called STREAM DECK"), and RPC
  // (user, 2026-12-12: "a control rack created called RPC … the remote procedure calls for all of the IS-12 parameters")
  // OBS one page, so a key in CONTROL, not a drop-up of its own (user, 2026-12-17: "OBS has one page and it should be
  // under control"; it was its own drop-up between NMOS and CONTROL)
  // and REMOTE, the devices found on the network, each as a touch panel built from its tree (user, 2026-12-23: "remote
  // should be inside the control group")
  // Renamed from CONTROL, the STREAM DECK and REMOTE moved to LOGIC (user, 2026-12-24: "the remote the stream deck the
  // touch panel designer and midi should all go to the logic section THEN control sholdl be renamed Protocols")
  // VLC (VideoLAN Client) REMOTE here, not under VIDEO (user, 2026-12-24: "that should be under control"; CONTROL is PROTOCOLS now)
  ['PROTOCOLS', ['nmosexplorer', 'rpc', ...PROTOCOL_BUCKETS.map(videoMode)]],
  // the caption and cue encoders: the ANC (ancillary data) rack, with its closed captioner, and the SCTE triggers (user,
  // 2026-12-24: "SCTE and closed captioning encoders should be ina group called CAPTIONING")
  ['CAPTIONING', ['anc', 'scte']],
  // the REVERB rack: M465S springs, M465P plates, the M423K delays, the M400F, the M459S SONIC distortion; rack 2 the M426 Pitch Shifters; rack 3 M465E echoes, M427 flangers, M428 frequency shifters
  ['EFFECTS', ['reverb', 'longdelay', 'cld']],
  // the router's two tabs first (user, 2026-12-25: "routing 1 then routing 2 then the rest for inputs and receivers"),
  // then the browser's own audio, then the receivers
  ['INPUTS', ['routing', 'browser', 'receivers']],
  // PROCESSING is two buckets (user, 2026-12-25: "split into Filters and Dynamics. The noise reduction should fall under
  // filters"): what shapes the sound (equalisers, filters, noise reduction, cancellers) and what acts on its level
  // the CHANGEOVER (#269) is PROCESSING
  ['FILTERS', ['filters', 'echo', 'shuffler', 'changeover']],
  ['DYNAMICS', ['compressor', 'level', 'trim']],
  // the second row
  ['INTERCOM', ['coms', 'crew']],
  // LOGIC: the block canvas over the commands and the API (Application Programming Interface) (docs/LOGIC.md)
  // STREAM DECK first (user, 2026-12-25: "stream deck should be the first in the logic")
  ['LOGIC', ['streamdeck', 'logic', 'touchpanel', 'remote']],
  // the stand-alone mixers (the `AUTOFADER`, PRE-MIX, the A566 automixer)
  ['MIXERS', ['p160', 'radiomix', 'premix', 'm460', 'a566', 'matrix']],
  // DMF and DISCOVERY, the media-over-IP (Internet Protocol) views; NDI (user, 2026-12-12: "in the MOIP i would like to use the NDI SDK (Software Development Kit)")
  // MXL EXPLORER (user, 2026-12-12: "be sure that there is a domain explorer"); WEB RTC last (XTM #91). SIGNAL MAP
  // (XTM #107) shut off here for now: only the last sheet of DOCUMENTATION, PRELIMINARY (user, 2026-12-17)
  ['MOIP', ['discovery', 'ndi', 'webrtc', 'codec']],
  // the IFB (Interruptible Foldback) feeds a rack of their own (user, 2026-12-09: "IFB should be a second rack by itself separate from the Monitors")
  // CINEMA first (user, 2026-12-25: "cinema should be the first in the monitoring")
  ['MONITORING', ['cinema', 'monitoring', 'ifb', 'loudspeakers', 'crossover']],
  // MXL EXPLORER and DMF together, a drop-up of their own (user, 2026-12-13)
  // CBC (Canadian Broadcasting Corporation): the CBC / Radio-Canada MXL test set, under MXL (user, 2026-12-19: "the CBC bucket should be under MXL"; it
  // was under TONES)
  ['MXL', ['mxlexplorer', 'pipeline', 'cbc']],
  // the DAs and the transmitters (MONITORING its own drop-up now)
  ['OUTPUTS', ['distribution', 'mxl']],
  // the electronics bench's test gear, in the APK.audio look only (bench-buckets.ts)
  [BENCH_GROUP, BENCH_STAGES.map((place) => place.mode)],
  ['KEY PANELS', []],
  // IMPORT, then a bucket for each group of performers, in the APK.audio look only (performer-buckets.ts)
  [PERFORMER_GROUP, PERFORMER_MODES],
  // one placement map at a time: the venues, the sports, the places (pick.ts columns, the M456's top screw)
  ['PLACEMENT', [...VENUES, ...SPORT_VIEWS, 'sports', 'places']],
  // PAGING and the cart wall beside CAPTURE, a group of their own (user, 2026-12-13: "paging and the cart wall should be
  // beside the capture with a group called playout")
  ['PLAYOUT', ['carousel', 'paging', 'carts', 'crowd', 'laff']],
  // the M473 sub-groups a group of their own (user, 2026-12-10: "I would like the summing to be its own group")
  // GCA 1-8, the M470G masters (user, 2026-12-13: "the summing tab need s a new group called GCA")
  ['SUMMING', ['summing', 'summingfx', 'gca']],
  // the clocks: NTP and PTP pages, the LTC generators, STATE-A-BASE (was SCIENCE)
  // LTC first (user, 2026-12-09: "LTC should be first in the timing list")
  // TIMING is SYNCHRONIZATION now, with the NTP (Network Time Protocol) and PTP (Precision Time Protocol) pages; the
  // clock faces are a group of their own (user, 2026-12-24: "this should be a while group called CLOCKS", "the timming
  // should be renamed to synchronization and have all the ntp and PTP stuff")
  ['SYNCH', ['ltc', 'timeframe', 'timing']],
  // what starts, stops and counts, up or down, and metric time (user, 2026-12-24: "anything that is up down start stop
  // count up and count down and metric time should be in timing"): the TIMER rack and the timers among the clocks
  // the GANGED DELAY with them (user, 2026-12-25: "i mean timing rack"), and the up/down timers on a view of their own
  ['TIMING', ['timer', 'updown', 'gangdelay']],
  ['TONES', ['reftones', 'dtmf', 'generators', 'arpeggio']],
  // SPEAKER TIMING is the first turret (user, 2026-12-22: "put speaker timer as the first turret"), then the INTERCOM's announcers
  // the INTERCOM's tabs of M7886 announcer turrets / M7880 line panels, filled as the rack lays them out (rack-pages)
  ['TURRETS', ['speaker']],
  // the MXL VIDEO buckets (XTM #185), PTZ (Pan-Tilt-Zoom) first; shown in every look; OBS (Open Broadcaster Software) with them (user, 2026-12-24: "all the OSB buckets should be under video")
  ['VIDEO', ['obs', ...VIDEO_BUCKETS.filter((bucket) => !PROTOCOL_BUCKETS.includes(bucket.id)).map((bucket) => videoMode(bucket.id))]],
  // SCHEMATIC (user, 2026-12-09: "the Schematics and logging needs to be a new group called Documentation"; logging since
  // moved to ANALYZERS); last, at the very bottom of the side menus and the end of the footer (user, 2026-12-11)
  // REFERENCE first (user, 2026-12-24: "in documentation reference should be the first page")
  ['DOCUMENTATION', ['reference', 'schematic']],
];
/** The buckets as the menus show them: in alphabetical order, DOCUMENTATION last (user, 2026-12-23: "alpha betical
 *  always", "Documentation last"). Sorted here, so that a renamed or new bucket cannot stand out of order. */
/** SHOWS takes its place in the alphabet too (user, 2026-12-25: "alpha betical sorting always"); DOCUMENTATION after it. */
const groupRank = (name: string): number => (name === 'DOCUMENTATION' ? 1 : 0);
const GROUPS = [...GROUP_LIST].sort(([first], [second]) => groupRank(first) - groupRank(second) || first.localeCompare(second, 'en'));
/** DOCUMENTATION's key opened the schematic: it opens at the sheet last shown, not at the leaving rack's sheet (user,
 *  2026-12-13: "each push of the documentation button goes to the next page"); setMode / putB use it up */
let keepSheet = false;
/** the DISCOVERY bay's tabs that live in a drop-up of their own, not MOIP: group → its tabs (the keys shown before the
 *  bay is laid out) */
const DISCOVERY_TAB_GROUPS = new Map<string, string[]>([
  // IS-12 and IS-07 only in NMOS (user, 2026-12-18: "control remove IS-12 and is-07 from the list they should only be
  // in the nmos"; their copies in CONTROL, asked for on 2026-12-12, are gone)
  // OSC (Open Sound Control) after MIDI (Musical Instrument Digital Interface) (user, 2026-12-17: "I would like OSC to be just another protocol of the tree")
  // MOS (Media Object Server protocol) after OSC (user, 2026-12-20: "i would like to add a full MOS protocol in and out")
  ['PROTOCOLS', ['NMOS IS-12', 'NMOS IS-07', 'NMOS BCP-008', 'EMBER+', 'SNMP', 'SMPTE ST 2138', 'OSC', 'AES70', 'MOS']],
  ['LOGIC', ['MIDI']],
]);
/**
 * The tooltip of an NMOS / CONTROL tab's key: its first module's name and what it does, from the module's own card
 * (its repository's module.json). Why: #179: the keys are copies of the DISCOVERY key and all said DISCOVERY's text.
 */
const DISCOVERY_TAB_CARDS: [string, { modules: { model: string; name: string; does: string }[] }][] = [
  ['NMOS IS-04', IS04_CARD], ['NMOS IS-05', IS05_CARD], ['NMOS IS-07', IS07_CARD], ['NMOS IS-12', IS12_CARD],
  ['NMOS BCP-008', BCP008_CARD], ['EMBER+', EMBER_CARD], ['SNMP', SNMP_CARD], ['SMPTE ST 2138', ST2138_CARD],
  ['MIDI', MIDI_CARD], ['OSC', OSC_CARD], ['AES70', AES70_CARD], ['MOS', MOS_CARD],
];
/** Views that no Audio Tap serves yet: no tab and no key, and FIND says so (XTM (Ward-Beck XTM console) issue 263).
 *  MIDI is Musical Instrument Digital Interface. When a Tap serves /api/midi2, the MIDI 2.0 tab
 *  (MIDI.WBSps.ca/web/midi2) comes back to src/views/discovery-view.ts and its name leaves this list. */
const NOT_AVAILABLE_YET = ['MIDI 2.0'];
/** A tab's modules, without those of a view that is not available yet. */
const discoveryTabModules = (tab: string) => (DISCOVERY_TAB_CARDS.find(([tabName]) => tab === tabName || tab.startsWith(`${tabName} `))?.[1].modules ?? [])
  .filter((card) => !NOT_AVAILABLE_YET.some((name) => card.name.startsWith(name)));
function discoveryTabTitle(tab: string): string {
  const firstModule = discoveryTabModules(tab)[0];
  return firstModule ? `${firstModule.name}: ${firstModule.does}` : tab;
}
/** Gives a copy of the DISCOVERY key the tooltip of its own tab (#179). */
function titleDiscoveryTab(key: HTMLElement, tab: string): void {
  const tooltip = discoveryTabTitle(tab);
  key.title = tooltip;
  key.setAttribute('aria-description', tooltip);
  key.dataset.does = discoveryTabModules(tab)[0]?.does ?? '';
  // FIND reads every module of the tab by model number, name and what it does (#248)
  key.dataset.findMore = discoveryTabModules(tab).map((card) => `${card.model} ${card.name} ${card.does}`).join(' · ');
}
/** the drop-up a DISCOVERY tab of this name lives in ('' MOIP's) */
function discoveryTabGroup(tab: string): string {
  if (/^MIDI(\s|$)/.test(tab)) return 'LOGIC';
  if (/^(NMOS|EMBER\+|SNMP|SMPTE ST 2138|OSC|AES70|MOS)(\s|$)/.test(tab)) return 'PROTOCOLS';
  return '';
}
/** the first group on the footer's second row */
const ROW2 = 'PLACEMENT';

/**
 * The side panels' group keys are one width (85 pixels); a longer name (another language, or PROCESSORS) is set smaller
 * to fit, never cut short or spilled over: tighter letters first, then a smaller size, no smaller than 7 pixels.
 */
let sideKeysSignature = '';
function fitSideKeys(): void {
  // read all, then write all: one layout for every key, not two per key (a launch trace, 2026-12-10: 1.2 seconds of
  // forced layouts here)
  const keys = [...document.querySelectorAll<HTMLElement>('.apk-side-key')]
    .map((key) => ({ key, name: key.lastElementChild as HTMLElement | null })).filter((entry): entry is { key: HTMLElement; name: HTMLElement } => !!entry.name);
  // nothing changed (the same keys, names, theme, language and window): nothing measured (#68, a trace 2026-12-11:
  // 2.5 seconds over 159 calls, each a forced layout of the whole page)
  const signature = [keys.length, keys.filter(({ key }) => !key.closest('[hidden]')).length, ...keys.map(({ name }) => name.textContent), [...document.body.classList].filter((bodyClass) => bodyClass.startsWith('theme-')).join(' '),
    document.documentElement.lang, document.documentElement.className, innerWidth, innerHeight, devicePixelRatio].join('|');
  if (signature === sideKeysSignature) return;
  sideKeysSignature = signature;
  keys.forEach(({ name }) => { name.style.fontSize = ''; name.style.letterSpacing = ''; });
  // the keys or their names changed, so the rows are measured again, also at the same panel heights (XTM#178)
  sideRowsSignature = '';
  fitSideRows();
  const tight = keys.filter(({ key }) => key.offsetWidth && key.scrollWidth > key.clientWidth);
  tight.forEach(({ name }) => { name.style.letterSpacing = '0'; });
  const measured = tight.map(({ key, name }) => ({ name, over: key.scrollWidth - key.clientWidth, width: name.offsetWidth, fontPixels: parseFloat(getComputedStyle(name).fontSize) }));
  measured.forEach(({ name, over, width, fontPixels }) => { if (over > 0 && width) name.style.fontSize = `${Math.max(7, fontPixels * (width - over) / width).toFixed(2)}px`; });
}

/**
 * A side panel shorter than its keys (quadrants, three or four racks high: user, 2026-12-14: "in a quad these get too
 * small to see all the options"): its rows closer first, then closer still (never two columns of keys: user, 2026-12-22). Still too short (a short window, user 2026-12-20: "when these get too short
 * i cant see all the things, scrolling or folding"): the panel scrolls, and a group's list folds open under its key
 * instead of dropping out to the left. Never a key cut off. Returns whether it laid the panels out again.
 */
let sideRowsSignature = '';
/** The classes found for each panel, by what they were found for: a layout seen before is put back with no measure (XTM.WBSps.ca#353). */
const sideRowsFound = new Map<string, string[][]>();
/** The classes that fitSideRows gives a short panel. */
const SIDE_ROW_CLASSES = ['apk-side-dense', 'apk-side-cols', 'apk-side-tight', 'apk-side-scroll'];
/** The sizes of the panels' titles (paintSides), by name, panel, look and language. */
const sideTitleSizes = new Map<string, string>();
/** Gives the theme classes of the page: they choose the lettering of the side panels. */
const themeClasses = (): string => Array.from(document.body.classList).filter((name) => name.startsWith('theme-')).join(' ');
// a font that arrives late changes what fits
if (typeof document !== 'undefined') document.fonts?.addEventListener('loadingdone', () => { sideRowsFound.clear(); sideTitleSizes.clear(); sideRowsSignature = ''; });
function fitSideRows(): boolean {
  const panels = [...document.querySelectorAll<HTMLElement>('.apk-side')];
  const root = document.documentElement;
  // the same panels at the same heights: nothing measured (a quadrant's panels are placed after each fit of its rack)
  // (the height each panel is given, not only the window's: the POD-22 row or the meters over the racks take theirs later)
  const signature = [root.className, root.lang, innerWidth, innerHeight, ...panels.map((panel) => `${panel.hidden ? '-' : `${panel.style.height}:${panel.clientHeight}`}`)].join('|');
  if (signature === sideRowsSignature) return false;
  sideRowsSignature = signature;
  root.style.removeProperty('--apk-side-w');
  const found = `${signature}|${themeClasses()}|${panels.map((panel) => panel.textContent).join('|')}`, known = sideRowsFound.get(found);
  if (known) {
    panels.forEach((panel, panelIndex) => SIDE_ROW_CLASSES.forEach((name) => panel.classList.toggle(name, known[panelIndex]!.includes(name))));
    return true;
  }
  panels.forEach((panel) => panel.classList.remove(...SIDE_ROW_CLASSES));
  const over = (panel: HTMLElement) => !panel.hidden && panel.clientHeight > 0 && panel.scrollHeight > panel.clientHeight + 1;
  const dense = panels.filter(over);
  dense.forEach((panel) => panel.classList.add('apk-side-dense'));
  // never two columns (user, 2026-12-22: "those menus should never be two columns wide"): after the closer rows, the rows
  // as close as they go, then the scroll
  const tight = dense.filter(over);
  tight.forEach((panel) => panel.classList.add('apk-side-tight')); // the rows as close as they go
  tight.filter(over).forEach((panel) => panel.classList.add('apk-side-scroll')); // the last step: the panel scrolls
  // a hidden panel, or one not laid out, was not measured: nothing to keep for it
  if (panels.every((panel) => panel.hidden || panel.clientHeight > 0)) {
    if (sideRowsFound.size >= 100) sideRowsFound.clear();
    sideRowsFound.set(found, panels.map((panel) => SIDE_ROW_CLASSES.filter((name) => panel.classList.contains(name))));
  }
  return true;
}
/**
 * Each side panel's own height, watched: a panel made shorter by anything but the window is fitted again too.
 * In the next frame: the fit changes the height of the panel that is watched, and a change inside the observer's own
 * callback is the script error "ResizeObserver loop completed with undelivered notifications" (the module tests fail on it).
 */
const sidePanelSizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => requestAnimationFrame(() => {
  if (fitSideRows()) { sideKeysSignature = ''; fitSideKeys(); }
}));

/** A group's key: its name, and under it, small, the view open in it (the key keeps its name: product review 2.3) */
// each bucket is a domain and wears its shape in place of its lamp (src/core/domains.ts; user, 2026-12-19: "I want the
// domains to look like the CBC logo"); a name that is no domain (FIND) keeps the lamp. The shape is the span's background
// (a data: URL), not inline SVG (Scalable Vector Graphics): one element per key in place of 16-odd, 362 at launch (perf-launch domElements over its limit)
const shapeStyle = (name: string) => `background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(domainSvg(name))}&quot;)`;
const groupKey = (name: string, list = '') => `<button type="button" class="footer-view-btn fv-group-btn" role="menuitem" aria-haspopup="menu" aria-expanded="false">${domainSvg(name) ? `<span class="fv-shape" aria-hidden="true" style="${shapeStyle(name)}"></span>` : '<span class="footer-view-led"></span>'}<span class="fv-group-label"><span class="footer-view-name">${name}</span><span class="fv-group-now"></span></span></button><div class="fv-group-list" role="menu" aria-label="${name}">${list}</div>`;

/** The clocks that count (the up/down timer and the two parliamentary metric day clocks): their key is UP/DOWN TIMERS in
 *  TIMING, not one of CLOCKS'. */
const TIMER_CLOCKS = ['m752c-t', 'm752c-p', 'm752c-pd'];
/** Gives the listing of CLOCKS: every clock that does not count. */
function clocksListing() {
  const listing = clockListing();
  return { ...listing, fields: listing.fields.filter((field) => !TIMER_CLOCKS.includes(field.key)) };
}

function groupMenu(menu: HTMLElement): HTMLElement[] {
  const before = menu.querySelector('.footer-view-sep');
  return GROUPS.map(([name, views]) => {
    const group = document.createElement('div');
    group.className = 'fv-group';
    group.dataset.group = name;
    // the second row starts here when the keys wrap (a whole-width break before it, footer-bar.css)
    if (name === ROW2) menu.insertBefore(Object.assign(document.createElement('i'), { className: 'fv-row-break' }), before);
    group.innerHTML = groupKey(name);
    const list = group.querySelector('.fv-group-list')!;
    for (const view of views) {
      const key = menu.querySelector(`[data-view="${view}"]:not([data-page])`);
      // a view this build does not have (WEB RTC without its clone): its key goes
      if (key && !MODES.includes(view)) key.remove();
      else if (key) list.appendChild(key);
    }
    // DOCUMENTATION opposite SETTINGS, on the drop-up's last line, not among the pages (user, 2026-12-10)
    const settings = name === 'DOCUMENTATION' ? menu.querySelector<HTMLElement>('[data-view="settings"]') : null;
    if (settings) {
      const foot = document.createElement('div');
      foot.className = 'fv-foot';
      settings.before(foot);
      foot.append(settings, group);
      group.classList.add('fv-docs');
    } else menu.insertBefore(group, before);
    // the picked places' lists in columns (pick.ts)
    // the placement maps' list in columns (pick.ts): the venues, the places, then the sports
    if (name === 'PLACEMENT') {
      const at = (view: string) => list.querySelector<HTMLElement>(`[data-view="${view}"]`);
      pickList(list as HTMLElement, 'places', listing('places'), VENUES.map((view) => [at(view)!, 'VENUES'] as [HTMLElement, string]).filter(([key]) => key));
      pickList(list as HTMLElement, 'sports', listing('sports'), SPORT_COLUMNS.map(([view, column]) => [at(view)!, column] as [HTMLElement, string]).filter(([key]) => key));
    }
    // every LEITCH clock a key of its own in CLOCKS (user, 2026-12-17: "all the Leitch clocks should be pickable from
    // the buttons"): a click opens the bucket that holds it (ClocksView, the xtm-pick event)
    if (name === 'CLOCKS' && list.querySelector('[data-view="clocks"]')) pickList(list as HTMLElement, 'clocks', clocksListing(), [], false);
    // FIND still knows the old name of the two buckets
    if (name === 'FILTERS' || name === 'DYNAMICS') list.querySelectorAll<HTMLElement>('[data-view]').forEach((key) => { key.dataset.findMore = `${key.dataset.findMore ?? ''} PROCESSING PROCESSORS`; });
    return group;
  });
}

/**
 * FIND (product review 2.4, Devon: "what can this do with an AES67 stream?"): a box among the footer's keys (a
 * magnifier at the head of the bar, on one row or two, XTM#169; on top of the cog's page) over every view's name, its
 * group, its tooltip and the model numbers the tooltip names. Each hit says its group, so the find also teaches where a view lives; a click (or Enter: the first)
 * opens it with its own key.
 */
function findGroup(menu: HTMLElement): HTMLElement {
  const group = document.createElement('div');
  group.className = 'fv-group fv-find';
  group.dataset.group = 'FIND';
  group.innerHTML = groupKey('FIND');
  menu.prepend(group);
  const find = makeFind(menu, () => group.classList.remove('open'));
  group.querySelector('.fv-group-list')!.append(...find.childNodes);
  // FIND's list is a box to type in over its hits, not a menu: it does not say it is one (#336)
  group.querySelector('.fv-group-list')!.setAttribute('role', 'group');
  group.querySelector('.fv-group-btn')!.removeAttribute('aria-haspopup');
  const box = group.querySelector<HTMLInputElement>('.fv-find-box')!;
  // on the bar a magnifier icon at the head of the keys (footer-bar.css, XTM#169): its tooltip says what it finds
  group.querySelector<HTMLElement>('.fv-group-btn')!.title = 'FIND: a view by name, tooltip or model number (AES67, M470 …), or a stream, receiver or channel by name';
  // opened: the box takes the typing
  group.querySelector('.fv-group-btn')!.addEventListener('click', () => requestAnimationFrame(() => { if (group.classList.contains('open')) box.focus(); }));
  findOnRightClick(menu);
  return group;
}

let rightClickFinds = false;

/**
 * A right click does one thing only, everywhere: it opens FIND at the pointer (user, 2026-12-23: "just the right click
 * straight to search", "no right click anything"). No menu of the browser and no menu of a module opens (their other
 * ways stay: a click or a hold). A finger or a pen held (a momentary key) opens nothing. Left alone, because they are no
 * right click: Control + alternate key (member mode) and a Mac's Control + click (a knob's reset).
 */
function findOnRightClick(menu: HTMLElement): void {
  if (rightClickFinds) return;
  rightClickFinds = true;
  let box: HTMLElement | null = null;
  const close = (): void => { box?.remove(); box = null; };
  const open = (left: number, top: number): void => {
    close();
    box = document.createElement('div');
    box.className = 'fv-find fv-find-float';
    box.append(...makeFind(menu, close).childNodes);
    document.body.append(box);
    box.style.left = `${Math.max(4, Math.min(left, innerWidth - box.offsetWidth - 4))}px`;
    box.style.top = `${Math.max(4, Math.min(top, innerHeight * 0.4))}px`;
    box.querySelector<HTMLInputElement>('.fv-find-box')!.focus();
    // a hit is picked: the box has done its job
    box.addEventListener('click', (clickEvent) => { if ((clickEvent.target as Element).closest('.fv-find-hit')) setTimeout(close, 0); });
  };
  addEventListener('pointerdown', (pointerEvent) => { if (box && !box.contains(pointerEvent.target as Node)) close(); }, true);
  addEventListener('contextmenu', (menuEvent) => {
    // made by the page itself (the gesture hints), or member mode
    if (!menuEvent.isTrusted || (menuEvent.ctrlKey && menuEvent.altKey)) return;
    menuEvent.preventDefault();
    // an INPUT key or SOURCE has its own list: no FIND box over it
    if (menuEvent.ctrlKey || (menuEvent.target as Element).closest?.('[data-btn^="INPUT_"], [data-btn="SOURCE"]')) return;
    menuEvent.stopImmediatePropagation();
    const pointerType = (menuEvent as PointerEvent).pointerType;
    if (pointerType !== 'touch' && pointerType !== 'pen') open(menuEvent.clientX, menuEvent.clientY);
  }, true);
}

/** The console's channels (1 … 48), and how many of them a placement names (from the block of the show shown). */
const FIND_CHANNELS = 48, FIND_PLACED = 24;
/** The letters typed before names are listed, and the most names listed at once (a network can hold thousands). */
const FIND_NAME_LETTERS = 2, FIND_NAME_HITS = 40;

/** Gives every stream, receiver and channel name that the page holds now (find-names.ts): nothing is asked of the Tap. */
function knownNames(): FindName[] {
  const router = (window as { xtmWebRouter?: { announcedStreams?: { name: string }[]; inAlias?: string[]; receiveLineList(): { line: number; name: string }[] } | null }).xtmWebRouter;
  // the names of the placement map only when its view is built already: FIND builds nothing
  let picked: string | null = null;
  try { picked = localStorage.getItem(PLACE_KEY); } catch { /* private window */ }
  const built = STAGES[(picked || 'stage') as LowerUnitMode]?.ids.every((id) => !isPending(document.getElementById(id)));
  const place = built ? placement() : null, offset = channelOffset();
  return findNames({
    instances: getActiveXmxlInstances(),
    sessions: router?.announcedStreams ?? [],
    transmitterNames: TRANSMITTER_NAMES,
    receivers: router?.receiveLineList() ?? [],
    inputs: router?.inAlias ?? [],
    channels: Array.from({ length: FIND_CHANNELS }, (_, channelIndex) => {
      const channel = channelIndex + 1, position = channel - offset;
      return { channel, name: (position >= 1 && position <= FIND_PLACED ? place?.name(position) : '') || `CH ${channel}` };
    }),
  });
}

/** Opens a found name: its view or tab by the footer's own key, then its row, flow or channel. */
function openFound(menu: HTMLElement, target: FindTarget): void {
  if (target.channel) { window.dispatchEvent(new CustomEvent('xtm-channel-path', { detail: { channel: target.channel } })); return; }
  const tabKey = target.tab
    ? [...menu.querySelectorAll<HTMLElement>('[data-view="discovery"][data-page], [data-nmos]')].find((key) => key.querySelector('.footer-view-name')?.textContent?.trim() === target.tab)
    : undefined;
  if (target.row) wantRow(target.row.list, target.row.value);
  (tabKey ?? menu.querySelector<HTMLElement>(`[data-view="${target.view}"]:not([data-page])`))?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  // a view already drawn opens the row now, not at its next poll
  if (target.row) window.dispatchEvent(new CustomEvent('xtm-find-row'));
  if (target.flow) {
    setSelectedXmxlInstance(target.flow.instance);
    (window as { xtmDataView?: { setFlow(flow: string): void } | null }).xtmDataView?.setFlow(target.flow.id);
  }
}

/**
 * The FIND box and its hits over the footer's keys (`menu`): one search code for the bar's FIND and the Settings
 * page's (product review S6, XTM#55). A hit clicks the key it found. Escape in a box with text clears it; in an empty
 * box it blurs the box and calls `onEmptyEscape`.
 */
function makeFind(menu: HTMLElement, onEmptyEscape: () => void): HTMLElement {
  const wrap = document.createElement('div');
  wrap.innerHTML = '<input type="search" class="fv-find-box" placeholder="view · model · stream" aria-label="Find a view by name, tooltip or model number, or a stream, receiver or channel by name" spellcheck="false" autocomplete="off"><div class="fv-find-hits" role="listbox"></div>';
  const box = wrap.querySelector<HTMLInputElement>('.fv-find-box')!, hits = wrap.querySelector<HTMLElement>('.fv-find-hits')!;
  const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  /** every view's own key (its first tab), the NMOS keys and the groups made only of tabs (TURRETS, KEY PANELS:
   *  their key opens them), what each says and where it lives */
  const index = () => [...menu.querySelectorAll<HTMLElement>('.fv-group:not(.fv-find) [data-view]:not([data-page]), .fv-group [data-nmos], [data-view="settings"], .fv-group:not(.fv-find):not(:has([data-view]:not([data-page]), [data-nmos])) > .fv-group-btn')].filter((key) => !key.closest('[data-left-out]')).map((key) => {
    const lone = key.classList.contains('fv-group-btn');
    const name = key.querySelector('.footer-view-name')?.textContent?.trim() || key.dataset.view || '';
    const group = lone ? '' : key.closest<HTMLElement>('.fv-group')?.dataset.group ?? '';
    const words = [name, group, key.title, key.dataset.view ?? '', key.dataset.nmos ?? '', key.dataset.findMore ?? ''];
    return { key: key, name, group, does: key.dataset.does, title: key.title, open: () => { key.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, words: words.map((word) => word.toLowerCase()), folded: words.map(fold) };
  }).concat([...document.querySelectorAll<HTMLElement>('.set-mod[data-find], .set-find-alias[data-find]')].map((key) => {
    // each setting by its name and words (src/app/settings-modules.ts: a hit opens its tab, INPUTS or the LOUDNESS
    // panel, and flashes its module)
    const words = [key.dataset.find!, 'settings', key.dataset.findMore ?? '', key.dataset.findIn ?? ''];
    return { key: key, name: key.dataset.find!, group: key.dataset.findIn ?? 'SETTINGS', does: key.dataset.does, title: key.title, open: () => { key.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, words: words.map((word) => word.toLowerCase()), folded: words.map(fold) };
  }));
  /** the streams, receivers and channels, found by their own names */
  const nameIndex = () => knownNames().map((known) => {
    const words = [known.name, ...known.more];
    return { name: known.name, group: known.where, title: `${known.name}: ${known.where}`, open: () => openFound(menu, known.target), live: true, words: words.map((word) => word.toLowerCase()), folded: words.map(fold) };
  });
  const show = () => {
    const queryWords = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    hits.innerHTML = '';
    if (!queryWords.length) return;
    // every word somewhere; the name ahead of the group, the group ahead of the tooltip
    const named = fold(box.value).length >= FIND_NAME_LETTERS ? nameIndex() : [];
    const matches = [...index(), ...named].map((entry) => {
      let score = 0;
      for (const word of queryWords) {
        const foldedWord = fold(word), at = entry.words.findIndex((entryWord, wordIndex) => entryWord.includes(word) || (!!foldedWord && entry.folded[wordIndex]!.includes(foldedWord)));
        if (at < 0) return null;
        // a whole word of the name ahead of a part of one (#248: MOS before NMOS)
        score += at === 0 && entry.words[0]!.split(/[^a-z0-9]+/).includes(word) ? -1 : at;
      }
      return { ...entry, score };
    }).filter((entry): entry is NonNullable<typeof entry> => !!entry).sort((left, right) => left.score - right.score);
    // every view and setting; of the names, the best few
    let namesShown = 0;
    const found = matches.filter((entry) => !('live' in entry) || ++namesShown <= FIND_NAME_HITS);
    for (const entry of found) {
      const hitKey = document.createElement('button');
      hitKey.type = 'button';
      hitKey.className = 'footer-view-btn fv-find-hit';
      hitKey.setAttribute('role', 'option');
      hitKey.title = entry.title;
      hitKey.innerHTML = `<span class="footer-view-led"></span><span class="footer-view-name"></span><span class="fv-find-in"></span>`;
      hitKey.querySelector('.footer-view-name')!.textContent = entry.name;
      hitKey.querySelector('.fv-find-in')!.textContent = entry.group === entry.name.toUpperCase() ? '' : entry.group;
      if ('does' in entry) describeKey(hitKey, entry.does);
      hitKey.addEventListener('click', (clickEvent) => { clickEvent.preventDefault(); clickEvent.stopPropagation(); entry.open(); });
      hits.append(hitKey);
    }
    // a view that is not available yet: named in words, with no key to press. At least 4 letters typed, from the start of its name
    const foldedQuery = fold(box.value);
    const notYet = foldedQuery.length >= 4 ? NOT_AVAILABLE_YET.filter((name) => fold(name).startsWith(foldedQuery)) : [];
    for (const name of notYet) hits.insertAdjacentHTML('afterbegin', `<span class="fv-find-none">${name}: not available yet</span>`);
    if (found.length < matches.length) hits.insertAdjacentHTML('beforeend', `<span class="fv-find-none">${matches.length - found.length} more: type more of the name</span>`);
    if (!found.length && !notYet.length) hits.innerHTML = '<span class="fv-find-none">No view or setting matches</span>';
  };
  box.addEventListener('input', show);
  box.addEventListener('keydown', (keyEvent) => {
    keyEvent.stopPropagation(); // the console's own keys do not hear the typing
    if (keyEvent.key === 'Enter') hits.querySelector<HTMLElement>('.fv-find-hit')?.click();
    else if (keyEvent.key === 'ArrowDown') { keyEvent.preventDefault(); hits.querySelector<HTMLElement>('.fv-find-hit')?.focus(); }
    else if (keyEvent.key === 'Escape') { if (box.value) { box.value = ''; show(); } else { box.blur(); onEmptyEscape(); } }
  });
  hits.addEventListener('keydown', (keyEvent) => {
    const target = keyEvent.target as HTMLElement;
    if (keyEvent.key === 'ArrowDown') { keyEvent.preventDefault(); (target.nextElementSibling as HTMLElement | null)?.focus(); }
    else if (keyEvent.key === 'ArrowUp') { keyEvent.preventDefault(); ((target.previousElementSibling as HTMLElement | null) ?? box).focus(); }
    else if (keyEvent.key === 'Home' || keyEvent.key === 'End') { keyEvent.preventDefault(); ((keyEvent.key === 'Home' ? hits.firstElementChild : hits.lastElementChild) as HTMLElement | null)?.focus(); }
  });
  return wrap;
}

/**
 * The groups' keys one fixed width (user, 2026-12-06: "These footer buttons are fixeds width", "appending is bad",
 * "switch"): the key keeps the group's name and says the view open in it on a small second line, so the footer never
 * moves; as wide as the longest name (or second line) any key can say (measured in the face's own lettering), capped.
 */
const keyWidthCache = { signature: '', width: 0 };
function sizeKeys(groups: HTMLElement[], on = true, namesOnly = false): void {
  const keys = groups.map((group) => group.querySelector<HTMLElement>('.fv-group-btn')).filter((key): key is HTMLElement => !!key);
  // in the drop-up (no room on the bar) they are a list's headings, as wide as the list
  // two rows: each key as wide as its own name (lower-unit-switcher.ts fit), never one width for all
  if (!on || namesOnly) { keyWidthCache.signature = ''; keys.forEach((key) => { key.style.width = ''; const nameElement = key.querySelector<HTMLElement>('.footer-view-name'); if (nameElement) nameElement.style.fontSize = ''; }); return; }
  if (!keys.length || !keys[0].offsetParent) return;
  // the widest any key can say, measured once per set of names, theme and size (every name tried in the key is a
  // layout each: a launch trace, 2026-12-10, 2 seconds of them); then only the widths set
  const signature = [[...document.body.classList].filter((bodyClass) => bodyClass.startsWith('theme-')).join(' '), document.documentElement.lang, devicePixelRatio, ...groups.map((group) => group.querySelector('.fv-group-list')?.textContent ?? '')].join('|');
  let width = signature === keyWidthCache.signature ? keyWidthCache.width : 0;
  if (!width) {
    // every name each key can say, measured in one layout (#68: one forced layout per name tried, 770 milliseconds on a
    // view switch): a hidden copy of the key beside it in its own group (the same rules dress it), its second line
    // holding every name it can say, one a line: as wide as the widest (one copy a key, not one a name: about 230
    // copies were about 50 milliseconds of a view's first opening)
    const probes: HTMLElement[] = [];
    keys.forEach((key, keyIndex) => {
      const was = key.querySelector('.fv-group-now')?.textContent ?? '';
      const says = [...new Set([was, ...Array.from(groups[keyIndex].querySelectorAll('.fv-group-list [data-view] .footer-view-name'), (nameElement) => nameElement.textContent ?? '')])];
      const probe = key.cloneNode(true) as HTMLElement;
      probe.removeAttribute('id');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;width:max-content';
      probe.querySelector('.fv-group-now')?.replaceChildren(...says.flatMap((name, nameIndex) => (nameIndex ? [document.createElement('br'), name] : [name])));
      probes.push(probe);
      groups[keyIndex].append(probe);
    });
    for (const probe of probes) width = Math.max(width, probe.offsetWidth);
    probes.forEach((probe) => probe.remove());
  }
  // never wider than MONITORING's (user, 2026-12-09: two rows of eight and nine): a longer name set smaller to fit
  width = Math.min(width, 108);
  if (signature === keyWidthCache.signature && keys.every((key) => key.style.width === `${Math.ceil(width)}px`)) return;
  keyWidthCache.signature = signature; keyWidthCache.width = width;
  const keyWidth = Math.ceil(width);
  // write, read, write: each key's name at its own size against the key's room (the key clips it), all in one layout
  const names = keys.map((key) => key.querySelector<HTMLElement>('.footer-view-name')!);
  keys.forEach((key, keyIndex) => { key.style.width = 'auto'; names[keyIndex].style.fontSize = ''; });
  const measured = keys.map((key, keyIndex) => ({ over: key.offsetWidth - keyWidth, nameWidth: names[keyIndex].offsetWidth, fontPixels: parseFloat(getComputedStyle(names[keyIndex]).fontSize) }));
  keys.forEach((key) => { key.style.width = `${keyWidth}px`; });
  // too long: smaller in proportion; the letter spacing does not shrink with it, so a step smaller (all the keys at
  // once, a layout a step) until the whole name shows
  let tight = measured.map((entry, keyIndex) => ({ keyIndex, fontPixels: entry.over > 0 && entry.nameWidth ? entry.fontPixels * (entry.nameWidth - entry.over - 1) / entry.nameWidth : 0 })).filter((entry) => entry.fontPixels);
  // layout-ok: each step writes all the keys, then reads them all: one layout a step, at most 12 steps
  for (let step = 0; step < 12 && tight.length; step++) {
    tight.forEach((entry) => { names[entry.keyIndex].style.fontSize = `${entry.fontPixels.toFixed(2)}px`; });
    tight = tight.filter((entry) => names[entry.keyIndex].scrollWidth > names[entry.keyIndex].clientWidth && (entry.fontPixels -= 0.25) >= 6);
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
const TINY_HEIGHT = 420;
const coarse = () => matchMedia('(pointer: coarse)').matches;
/**
 * A phone or tablet held sideways (user, 2026-12-05: "in the mobile horizontal I want to see VU and pod and loudness"
 * … "the logo and the setting"): the small view with the POD-22 under the meters and the footer bar (the WBSps.ca
 * logo, the settings cog), never the tiny one (css/components/small.css, html.xtm-land).
 */
const landFits = () => !POPOUT && coarse() && window.innerWidth > window.innerHeight
  && Math.min(window.innerWidth, window.innerHeight) < 1100;
const tinyFits = () => !POPOUT && !landFits() && window.innerHeight < TINY_HEIGHT;
/**
 * A small screen, a phone or a tablet, or a short window (user, 2026-12-05, a 1734 × 470 window: "when this small like
 * on an iphone or tablet I want the VU and the loudness only"): the meter bridge and the loudness scope, nothing else
 * (css/components/small.css). Under 600 pixels tall, or a touch screen whose short side is under 1100 pixels.
 */
const SMALL_HEIGHT = 600, SMALL_TOUCH = 1100;
const smallFits = () => !POPOUT && !tinyFits() && (window.innerHeight < SMALL_HEIGHT
  || (coarse() && Math.min(window.innerWidth, window.innerHeight) < SMALL_TOUCH));
/** APK.audio's layout (index.html, html.xtm-apk-layout): two racks, nothing else, in any theme */
const apkTheme = () => !POPOUT && document.documentElement.classList.contains('xtm-apk-layout');
/** two racks showing (quadrants, or APK.audio): Shift + click puts a view in the second */
/** A LEITCH address: its domains, or the LEITCH look named in the link. */
const leitchSite = () => /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname) || (window as { xtmLinkSkin?: () => string }).xtmLinkSkin?.() === 'leitch';
const twoRacks = () => document.documentElement.classList.contains('xtm-quad') || document.documentElement.classList.contains('xtm-apk');
const QUAD_MINIMUM_WIDTH = 2400;
const QUAD_SHORT_MINIMUM_WIDTH = 1600;
const QUAD_SECOND_RACK_KEY = 'xtm.quad.b.v1';
/** quadrants: what the top right shows (LOUDNESS unless another view is picked at its side panel) */
const QUAD_TOP_RIGHT_KEY = 'xtm.quad.l.v1';
/** quadrants: what the top left shows (METERS unless another view is picked at its side panel) */
const QUAD_TOP_LEFT_KEY = 'xtm.quad.m.v1';
let bridgeAspect = 0; // (bridge + POD-22 height) / width, measured at full width
function quadFits(): boolean {
  if (POPOUT) return false;
  const windowWidth = window.innerWidth, windowHeight = window.innerHeight;
  if (windowWidth < QUAD_SHORT_MINIMUM_WIDTH) return false;
  measureBridge();
  // a window over two monitors: always quadrants, split at the seam (meters never across it)
  if (monitorSeam() !== null) return true;
  return bridgeAspect > 0 && (windowWidth >= QUAD_MINIMUM_WIDTH || windowWidth * bridgeAspect > windowHeight / 2);
}

/**
 * The meters' column in quadrants: half the width, narrower in a short window so the meters take at most 40% of
 * the height and the racks (their modules taller) the rest (user, 2026-12-04: "bigger taller modules").
 */
function quadColumns(): void {
  const stack = document.querySelector<HTMLElement>('.meter-stack');
  if (!stack) return;
  measureBridge();
  const windowWidth = window.innerWidth, windowHeight = window.innerHeight;
  const split = monitorSeam() ?? windowWidth / 2;
  // the meters and the POD-22 keep their aspect (bridgeAspect); the 5.1 strip under them takes STRIP more
  const auto = bridgeAspect > 0 ? bridgeAspect + STRIP : 0;
  let meterWidth = auto > 0 ? Math.min(split, (0.4 * windowHeight) / auto) : split;
  // the sashes (user, 2026-12-05: "a sash between so the user can make the space of meter to loudness", "all these
  // should be sashable"): each a share of the window, kept per browser; a double-click goes back to automatic
  const widthShare = sashShare('w'), heightShare = sashShare('h');
  if (widthShare !== null) meterWidth = Math.max(SASH_MINIMUM_WIDTH, Math.min(windowWidth - SASH_MINIMUM_LOUDNESS, widthShare * windowWidth));
  let top = auto > 0 ? Math.min(meterWidth * auto, 0.75 * windowHeight) : 0;
  if (heightShare !== null) top = Math.max(SASH_MINIMUM_TOP, Math.min(0.85 * windowHeight, heightShare * windowHeight));
  // automatic: the racks' row only as tall as a rack of ten at the width it has, the top grows into the rest; no
  // empty panel under the modules (user, 2026-12-05: "spaces and free spaces is acordioned in the middle")
  else if (auto > 0) {
    const need = Math.ceil(REFERENCE_HEIGHT * Math.min(split, windowWidth - split) / (PER_RACK * REFERENCE_WIDTH) * 0.999) + 2;
    top = Math.max(top, Math.min(0.85 * windowHeight, (stack.clientHeight || windowHeight) - need));
  }
  // the meters and the POD-22 always whole in the top: narrower when the top is shorter than they are
  if (bridgeAspect > 0 && top) meterWidth = Math.min(meterWidth, top / bridgeAspect);
  stack.style.setProperty('--quad-split', `${Math.floor(split)}px`);
  stack.style.setProperty('--quad-mw', `${Math.floor(meterWidth)}px`);
  // the grid's first two columns: up to the nearer of the meters' edge and the racks' split, then the gap to the other
  const meterColumn = Math.floor(meterWidth), splitColumn = Math.floor(split);
  stack.style.setProperty('--quad-c1', `${Math.min(meterColumn, splitColumn)}px`);
  stack.style.setProperty('--quad-c2', `${Math.abs(meterColumn - splitColumn)}px`);
  document.documentElement.classList.toggle('xtm-quad-wide', meterColumn > splitColumn);
  if (top) stack.style.setProperty('--quad-top', `${Math.floor(top)}px`);
}

/** The 5.1 strip's height for the meters' width, when the sashes are automatic */
const STRIP = 0.15;
const SASH_KEYS = { w: 'xtm.quad.sash.v1', h: 'xtm.quad.sash-h.v1' } as const;
const SASH_MINIMUM_WIDTH = 320; // the meters' narrowest
const SASH_MINIMUM_LOUDNESS = 240; // the loudness's narrowest
const SASH_MINIMUM_TOP = 120; // the top's shortest
function sashShare(axis: 'w' | 'h'): number | null {
  try { const stored = localStorage.getItem(SASH_KEYS[axis]); const share = stored === null ? NaN : +stored; return share > 0 && share < 1 ? share : null; } catch { return null; }
}

/**
 * The sashes in quadrants: the upright one between the meters and the loudness (the meters' width), the level one
 * under the top half (its height: the meters and the POD-22 stay whole, the 5.1 strip and the loudness take the
 * rest, the racks what is left below). Drag to move, double-click: automatic.
 */
function initialiseQuadSash(): void {
  const stack = document.querySelector<HTMLElement>('.meter-stack');
  if (!stack || stack.querySelector('.quad-sash')) return;
  const make = (axis: 'w' | 'h', title: string) => {
    const sash = document.createElement('div');
    sash.className = `quad-sash quad-sash-${axis}`;
    sash.title = title;
    stack.appendChild(sash);
    sash.addEventListener('pointerdown', (pointerEvent) => {
      pointerEvent.preventDefault();
      sash.setPointerCapture(pointerEvent.pointerId);
      sash.classList.add('dragging');
      const box = stack.getBoundingClientRect();
      const move = (moveEvent: PointerEvent) => {
        const share = axis === 'w' ? (moveEvent.clientX - box.left) / window.innerWidth : (moveEvent.clientY - box.top) / window.innerHeight;
        try { localStorage.setItem(SASH_KEYS[axis], String(Math.min(0.99, Math.max(0.01, share)))); } catch { /* storage blocked */ }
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
      try { localStorage.removeItem(SASH_KEYS[axis]); } catch { /* storage blocked */ }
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
  const visualizer = document.getElementById('visualizerStage'), pod = document.getElementById('pod22Stage');
  const bridgeWidth = visualizer?.offsetWidth ?? 0, bridgeHeight = (visualizer?.offsetHeight ?? 0) + (pod?.offsetHeight ?? 0);
  if (bridgeWidth > 0 && (visualizer?.offsetHeight ?? 0) > 40) bridgeAspect = bridgeHeight / bridgeWidth;
}

/**
 * The meter's MODE key (every face; the vintage face's AC lamp too) steps the racks (user, 2026-12-06: "mode should
 * change the racks"): the first page of the next bucket in the footer's order (GROUPS), round to the first; `direction` -1 the one before.
 */
let stepRack: (direction: 1 | -1) => void = () => {};
export const nextRack = (direction: 1 | -1 = 1): void => stepRack(direction);

export function initialiseLowerUnitSwitcher(): void {
  // the video buckets' keys and stages first: the menus are built from the keys below
  initialiseVideoBuckets();
  initialiseBenchBuckets();
  initialisePerformerBuckets();
  const referenceStage = document.getElementById('referenceStage');
  if (referenceStage) document.body.append(referenceStage); // over the racks, not inside one (their zoom)
  mountLater(referenceStage, () => import('../views/reference-view').then((view) => view.mount(referenceStage!)), () => import('../views/reference-view'));
  warmOnIntent(); // a view's code fetched when the pointer is on its key (#100)
  const menu = document.getElementById('footerViewMenu');
  const trigger = document.getElementById('btnOpenSettings');
  const currentName = document.getElementById('footerViewCurrentName');
  // the views' buttons, and a button per extra tab of a view's racks ("routing 2": ten modules to a
  // rack, the rest spill to another tab; rack-ratio.ts)
  const all = () => Array.from(document.querySelectorAll<HTMLElement>('#footerViewMenu [data-view]:not([data-left-out]):not([data-unused])'));
  let currentMode: LowerUnitMode = 'loudness';
  let currentPage = 0;
  // quadrants: the left rack (the last view that was not loudness) and the right one (kept per browser)
  let firstRack: LowerUnitMode = 'routing', firstPage = 0;
  /** a side panel's pick under way: its rack only (alone, below) */
  let sideAlone = false;
  /** what each rack showed before (a view closed: CLOSE / Escape on the schematic) */
  let beforeSettings: [LowerUnitMode, number] = ['loudness', 0];
  let firstBefore: [LowerUnitMode, number] = ['routing', 0], secondBefore: [LowerUnitMode, number] = ['monitoring', 0];
  let secondRack: LowerUnitMode = (() => { try { const saved = localStorage.getItem(QUAD_SECOND_RACK_KEY) as LowerUnitMode | null; return saved && MODES.includes(saved) ? saved : 'monitoring'; } catch { return 'monitoring'; } })();
  let secondPage = 0;
  /** the CONSOLE's bank on screen (0: channels 1-8), and a bank just picked on a rack that is not the view asked (the
   *  second rack, a CHANNELS module, a bank key): it leads the next setMode */
  let consoleBank = 0;
  let bankLead: number | null = null;
  const leadIf = (view: LowerUnitMode, page: number) => { if (CONSOLE_BANKED.includes(view)) bankLead = pageBank(view, page); };
  // quadrants: the top right, the loudness's place, with its own side panel (user, 2026-12-07: "this quad view... needs
  // the selector on the loudness"): LOUDNESS, or any view picked there
  let topRightRack: LowerUnitMode = (() => { try { const saved = localStorage.getItem(QUAD_TOP_RIGHT_KEY) as LowerUnitMode | null; return saved && MODES.includes(saved) && saved !== 'settings' ? saved : 'loudness'; } catch { return 'loudness'; } })();
  let topRightPage = 0;
  // the top left is a bucket too (user, 2026-12-25: "the meters in this quad big screen mode should be a bucket"): METERS,
  // whose panel then stays where it is, or any view picked there
  let topLeftRack: LowerUnitMode = (() => { try { const saved = localStorage.getItem(QUAD_TOP_LEFT_KEY) as LowerUnitMode | null; return saved && MODES.includes(saved) && saved !== 'settings' ? saved : 'meterpanel'; } catch { return 'meterpanel'; } })();
  let topLeftPage = 0;
  /**
   * APK.audio over more than one monitor (user, 2026-12-06: "this should repeat every monitor width", "every monitor
   * width should detect a start so there are no half modules"): each monitor its own pair of racks and side panels,
   * starting at its own left edge. The first monitor is rack A over rack B; each one after takes a pair of its own,
   * first filled in this order with what the monitors before it do not show (user, 2026-12-06: "dual racks should fill
   * MIXER FIRST with routers, then filters and dynamics, then intercom and monitors").
   */
  type Slot = [LowerUnitMode, number];
  const FILL: [LowerUnitMode, LowerUnitMode][] = [['faders', 'fadersroute'], ['filters', 'compressor'], ['coms', 'monitoring']];
  const extra: Record<'a' | 'b', Slot>[] = [];
  let segmentCount = 1;
  type Row = 'a' | 'b' | 'l' | 'm';
  const slotOf = (segment: number, row: Row): Slot => segment === 0 ? (row === 'a' ? [firstRack, firstPage] : row === 'b' ? [secondRack, secondPage] : row === 'l' ? [topRightRack, topRightPage] : [topLeftRack, topLeftPage]) : extra[segment - 1]![row === 'l' || row === 'm' ? 'a' : row];
  const setSlot = (segment: number, row: 'a' | 'b', slot: Slot) => {
    if (segment === 0) { if (row === 'a') [firstRack, firstPage] = slot; else [secondRack, secondPage] = slot; } else extra[segment - 1]![row] = slot;
  };
  /** the monitors' pairs: as many as the window covers, a new one filled from FILL */
  const fillSegments = (count: number) => {
    extra.length = Math.min(extra.length, count - 1);
    while (extra.length < count - 1) {
      const used = new Set<LowerUnitMode>([firstRack, secondRack, ...extra.flatMap((extraPair) => [extraPair.a[0], extraPair.b[0]])]);
      const pair = FILL.find(([upper, lower]) => !used.has(upper) && !used.has(lower))
        ?? [...FILL.flat(), ...FILLABLE].filter((mode) => mode !== 'loudness' && mode !== 'settings' && !used.has(mode)).slice(0, 2) as [LowerUnitMode, LowerUnitMode];
      extra.push({ a: [pair[0], 0], b: [pair[1] ?? pair[0], 0] });
    }
  };
  /** a view put on a monitor's rack: where it showed before takes what this rack showed (one view shows once) */
  const place = (segment: number, row: 'a' | 'b', slot: Slot) => {
    const old = slotOf(segment, row);
    for (let otherSegment = 0; otherSegment < segmentCount; otherSegment++) for (const otherRow of ['a', 'b'] as const) {
      if ((otherSegment !== segment || otherRow !== row) && slotOf(otherSegment, otherRow)[0] === slot[0]) setSlot(otherSegment, otherRow, old);
    }
    setSlot(segment, row, slot);
  };
  const pageOf = (key: HTMLElement) => +(key.dataset.page || 0);
  /** the SETTINGS tab last shown: the gear opens it there */
  let setTab = 0;
  // a tab's address is its name (user, 2026-12-12: "discovery 11 should be ST2138 in the URL"): the first group on it,
  // its standards body dropped, a number joined on (SMPTE ST 2138 → ST2138, NMOS IS-12 → IS-12, NTP 2 → NTP2); a tab
  // with no name of its own keeps its number (#routing-2)
  const tabSlug = (name: string) => (name.split(' · ')[0] ?? '').trim().replace(/^(SMPTE|NMOS)\s+/i, '').replace(/\s+(?=\d)/g, '')
    .replace(/\s+/g, '-').replace(/[^A-Za-z0-9.-]/g, '');
  const tabKey = (view: string, page: number) => menu?.querySelector<HTMLElement>(`[data-view="${view}"][data-page="${page}"]`) ?? null;
  const tabId = (view: LowerUnitMode, page: number): string => {
    const name = tabKey(view, page)?.querySelector('.footer-view-name')?.textContent ?? '';
    const base = menu?.querySelector(`[data-view="${view}"]:not([data-page]) .footer-view-name`)?.textContent ?? view;
    const slug = tabSlug(name);
    return slug && !/^\d/.test(slug) && slug.toUpperCase() !== tabSlug(`${base} ${page + 1}`).toUpperCase() ? slug : String(page + 1);
  };
  /** an address's tab (a number, or a name as tabId writes it): its page, or null while the view's tabs are not laid out */
  const tabPage = (view: string, id: string): number | null => {
    if (!id) return 0;
    if (/^\d+$/.test(id)) return Math.max(0, +id - 1);
    const key = [...(menu?.querySelectorAll<HTMLElement>(`[data-view="${view}"][data-page]`) ?? [])]
      .find((candidate) => tabSlug(candidate.querySelector('.footer-view-name')?.textContent ?? '').toUpperCase() === id.toUpperCase());
    return key ? pageOf(key) : null;
  };
  /** tabs the address names that have no key yet (the view lays its tabs out once shown): found in rack-pages */
  const tabPending: Partial<Record<'main' | 'a' | 'b' | 'l' | 'm', [string, string]>> = {};
  // FADER ROUTE and FADERS stacked: the channel banks as keys on the bar, beside the view's name (user, 2026-12-10: "when
  // this pair of modules are stacked, the footer should show the channel banks 1-8 as buttons"), the bank on screen lit
  const banksElement = document.createElement('div');
  banksElement.className = 'footer-banks';
  banksElement.hidden = true;
  banksElement.setAttribute('role', 'group');
  banksElement.setAttribute('aria-label', 'Console channel banks');
  // 16 banks since the console is 128 wide (#146): BACK · the bank(s) on screen · NEXT, a click on the bank gives the
  // list of all of them (setting-rings), not 16 keys on the bar
  banksElement.innerHTML = '<button type="button" class="footer-view-btn footer-bank-key" data-bank-step="-1" title="BACK: the bank before">BACK</button>'
    + '<button type="button" class="footer-view-btn footer-bank-key active" data-bank-pick aria-haspopup="listbox" title="CHANNELS: the bank on screen; click for the list"><span class="footer-view-led lit-green"></span><span class="footer-bank-on">1-8</span></button>'
    + '<button type="button" class="footer-view-btn footer-bank-key" data-bank-step="1" title="NEXT: the bank after">NEXT</button>';
  trigger?.after(banksElement);
  /** the banks lit on the bar: every bank on the console's tab (a tall rack may hold two) */
  let litBanks: number[] = [0];
  const showLit = (lit: number[]) => {
    litBanks = lit.length ? lit : [0];
    const label = litBanks.map(bankKeyLabel).join(' · ');
    const on = banksElement.querySelector<HTMLElement>('.footer-bank-on');
    if (on && on.textContent !== label) on.textContent = label;
  };
  const goBank = (bank: number) => {
    showLit([bank]); // the bank lit at once, the banking after that paint (#75)
    switchSoon('bank', () => bankTo(bank));
  };
  banksElement.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-bank-step], [data-bank-pick]');
    if (!key) return;
    clickEvent.preventDefault(); clickEvent.stopPropagation();
    if (key.dataset.bankStep) {
      const direction = +key.dataset.bankStep;
      const from = direction > 0 ? litBanks[litBanks.length - 1]! : litBanks[0]!;
      goBank((from + direction + BANKS) % BANKS);
      return;
    }
    openDotMenu(key, Array.from({ length: BANKS }, (_, bank) => ({ value: String(bank), label: bankKeyLabel(bank), title: `CHANNELS ${bankLabel(bank)}: both console buckets to this bank` })),
      String(litBanks[0]), (value) => goBank(+value), banksElement, 'Console channel banks');
  });
  window.addEventListener('xtm-bank-names', () => showLit(litBanks)); // a bank renamed on an M470B
  function paintBanks(show: boolean): void {
    const was = banksElement.hidden;
    banksElement.hidden = !show;
    showLit(show ? Array.from({ length: BANKS }, (_, bank) => bank).filter((bank) => bankPage(firstRack, bank) === firstPage) : [consoleBank]);
    if (was !== banksElement.hidden && bar) fitSoon(); // the bar's row changed width
  }
  // a menu item for each show's bucket (shown while a show is declared there), named by its type and title
  const showKeys = SHOW_VIEWS.map((view) => {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'footer-view-btn';
    key.dataset.view = view;
    key.setAttribute('role', 'menuitemradio');
    key.setAttribute('aria-checked', 'false');
    menu?.insertBefore(key, menu.querySelector('.footer-view-sep'));
    return key;
  });
  const groups = menu ? groupMenu(menu) : [];
  const nameShows = () => {
    const labels = showLabels();
    for (const key of showKeys) {
      const label = labels.get(key.dataset.view as ShowView);
      key.toggleAttribute('data-unused', !label);
      setKeyName(key, label ?? '');
      key.title = label ? `${label}: the rack of this show` : '';
      key.dataset.does = label ? 'The rack of this show' : '';
    }
    // alphabetical after the CONTROLLER (user, 2026-12-25: "alpha betical sorting always")
    showKeys.filter((key) => labels.has(key.dataset.view as ShowView))
      .sort((first, second) => labels.get(first.dataset.view as ShowView)!.localeCompare(labels.get(second.dataset.view as ShowView)!, 'en'))
      .forEach((key) => key.parentElement?.append(key));
    // on the air: marked, and at the top of its menu (user, 2026-12-25: "they should be at the TOP of every menu if they are on air")
    const aired = showsOnAir();
    const onTop = (key: HTMLElement, on: boolean) => { key.toggleAttribute('data-on-air', on); key.style.order = on ? '-1' : ''; };
    for (const key of showKeys) onTop(key, aired.some((show) => show.view === key.dataset.view));
    menu?.querySelectorAll<HTMLElement>('.fv-group[data-group="PLACEMENT"] :is([data-view], .fv-pick)')
      .forEach((key) => onTop(key, aired.some((show) => show.place === key.dataset.view)));
  };
  // a declared show drives the PLACEMENT (user, 2026-12-25: "so if there is a show declared, the palcement is there",
  // "not all at once"): only the maps of the declared shows are offered; with no show declared, every map
  const placeShows = () => {
    const places = declaredPlaces();
    menu?.querySelectorAll<HTMLElement>('.fv-group[data-group="PLACEMENT"] :is([data-view], .fv-pick)')
      .forEach((key) => key.toggleAttribute('data-unused', !!places.length && !places.includes(key.dataset.view ?? '')));
  };
  nameShows();
  placeShows();
  window.addEventListener(SHOWS_EVENT, placeShows);
  window.addEventListener(SHOWS_EVENT, nameShows);
  if (menu) groups.push(findGroup(menu));
  // NMOS's and CONTROL's keys there from the start (the DISCOVERY bay lays its tabs out only once shown): each as the
  // discovery key's look, opening the bay at its tab; the bay's own keys take their place (rack-pages)
  const discoveryKey = menu?.querySelector<HTMLElement>('[data-view="discovery"]:not([data-page])');
  for (const [groupName, tabs] of DISCOVERY_TAB_GROUPS) {
    const list = menu?.querySelector<HTMLElement>(`.fv-group[data-group="${groupName}"] .fv-group-list`);
    if (discoveryKey && list) for (const tab of tabs) {
      const copy = discoveryKey.cloneNode(true) as HTMLElement;
      copy.removeAttribute('id'); delete copy.dataset.view; copy.dataset.nmos = tab; copy.classList.remove('active', 'on');
      const nameElement = copy.querySelector('.footer-view-name'); if (nameElement) nameElement.textContent = tab;
      titleDiscoveryTab(copy, tab);
      list.append(copy);
    }
  }
  const openGroup = (group: HTMLElement | null) => groups.forEach((candidate) => {
    const on = candidate === group && !candidate.classList.contains('open');
    candidate.classList.toggle('open', on);
    candidate.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) describeKeys(candidate);
  });
  // a group's key (product review 2.3, Maya and Elena: a key that renamed itself and moved on under them): the first
  // press after another group returns to the view last open in this one (kept per browser) with the group's list open,
  // so that the other views are seen before going on (#314: looking inside a group cost the current screen, the list
  // shut); only a press while the list shows steps on to the next view or tab, round (user, 2026-12-05:
  // "pushing these footer buttons over and over should cycle"), the list staying open with it lit (Shift: the
  // right-hand rack in quadrants)
  const LAST_KEY = 'xtm.group.last.v1';
  const lastIn: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(LAST_KEY) || '{}'); } catch { return {}; } })();
  const remember = (group: HTMLElement, key: HTMLElement) => {
    const groupName = group.dataset.group ?? '', value = `${key.dataset.view}:${pageOf(key)}`;
    if (!groupName || lastIn[groupName] === value) return;
    lastIn[groupName] = value;
    try { localStorage.setItem(LAST_KEY, JSON.stringify(lastIn)); } catch {}
  };
  /** the key of the view last open in a group (its tab, else the view's first tab), if it is still in the group */
  const lastKey = (group: HTMLElement, keys: HTMLElement[]) => {
    // FILTERS and DYNAMICS take over what a browser kept for PROCESSING, the bucket they were
    const name = group.dataset.group ?? '';
    const [view, page = '0'] = (lastIn[name] ?? (name === 'FILTERS' || name === 'DYNAMICS' ? lastIn.PROCESSING : '') ?? '').split(':');
    return keys.find((key) => key.dataset.view === view && pageOf(key) === +page) ?? keys.find((key) => key.dataset.view === view);
  };
  /** `group`'s list open and every other list shut; unlike openGroup, never a toggle. */
  const showList = (group: HTMLElement) => groups.forEach((other) => {
    other.classList.toggle('open', other === group);
    other.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', other === group ? 'true' : 'false');
    if (other === group) describeKeys(other);
  });
  // the arrow, Home and End keys in the menu and its lists (#336)
  if (menu) menuArrowKeys(menu, (group) => (group ? showList(group) : openGroup(null)));
  /** A view picked from a list by keyboard (a click with no pointer presses): focus goes to the list's group key, as
   *  Escape does, not to the page body when the list shuts (#250). */
  const focusGroupKey = (clickEvent: MouseEvent, key: HTMLElement) => {
    if (clickEvent.detail !== 0 || document.activeElement !== key || !key.closest('.fv-group-list')) return;
    const groupButton = key.closest('.fv-group')?.querySelector<HTMLElement>('.fv-group-btn');
    groupButton?.setAttribute('aria-expanded', 'false');
    groupButton?.focus();
  };
  /** A stand-in announcer key picked: notes the announcer wanted and gives the INTERCOM's first tab, so the rack lays
   *  out as from its own key; any other key keeps its page. */
  const pageFor = (view: string, page: number): number => {
    if (view !== 'coms' || !menu?.querySelector(`[data-announcer="${page}"]`)) return page;
    tabWanted = `ANNOUNCER ${page}`;
    return 0;
  };
  // TURRETS lists its announcers from the start (user, 2026-12-24: "this one sometimes is empty"): the INTERCOM rack
  // names its tabs only once it is laid out, so until then each announcer has a stand-in key, its page number the
  // announcer's number (pageFor). The first 'rack-pages' of the INTERCOM with its turrets mounted takes them out and puts the real tabs in.
  const intercomKey = menu?.querySelector<HTMLElement>('[data-view="coms"]:not([data-page])');
  const turretList = menu?.querySelector<HTMLElement>('.fv-group[data-group="TURRETS"] .fv-group-list');
  for (let announcer = 1; intercomKey && turretList && announcer <= 8; announcer++) {
    const standIn = intercomKey.cloneNode(true) as HTMLElement;
    standIn.removeAttribute('id');
    standIn.classList.remove('active', 'active-b', 'on');
    standIn.dataset.page = String(announcer);
    standIn.dataset.announcer = String(announcer);
    standIn.title = `ANNOUNCER ${announcer}: the M7886 announcer turret`;
    standIn.dataset.does = 'The M7886 announcer turret';
    const name = standIn.querySelector('.footer-view-name');
    if (name) name.textContent = `ANNOUNCER ${announcer}`;
    turretList.append(standIn);
  }
  menu?.querySelectorAll<HTMLElement>('[data-nmos]').forEach((nmosKey) => nmosKey.addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault(); clickEvent.stopPropagation();
    focusGroupKey(clickEvent as MouseEvent, nmosKey);
    tabWanted = nmosKey.dataset.nmos!; openGroup(null); switchSoon('view', () => setMode('discovery', 0));
  }));
  groups.forEach((group) => group.querySelector('.fv-group-btn')?.addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    // (the keys of DISCOVERY's tabs in NMOS and CONTROL, [data-nmos], are in its turn too: user, 2026-12-13: "when toggling this list it
    // skips all the nmos")
    const keys = Array.from(group.querySelectorAll<HTMLElement>('.fv-group-list :is([data-view], [data-nmos]):not([data-left-out]):not([data-unused])'));
    // TURRETS before the INTERCOM was ever laid out: open it, at its first tab of announcers once it has them (rack-pages)
    // (and KEY PANELS: its tab of M7880 line panels)
    if (!keys.length && (group.dataset.group === 'TURRETS' || group.dataset.group === 'KEY PANELS')) { tabWanted = group.dataset.group; switchSoon('view', () => setMode('coms', 0)); return; }
    // NMOS before the DISCOVERY bay was laid out: open it, at its first NMOS tab once it has them (rack-pages)
    // (and CONTROL: its EMBER+, SNMP, SMPTE ST 2138 tabs)
    if (!keys.some((key) => key.dataset.view) && DISCOVERY_TAB_GROUPS.has(group.dataset.group ?? '')) { tabWanted = group.dataset.group!; switchSoon('view', () => setMode('discovery', 0)); return; }
    if (!keys.length) { openGroup(group); return; } // KEY PANELS: windows, not views: the key opens its list
    // DOCUMENTATION: from another view its key opens the REFERENCE, its list open (#314); while one of its pages shows, the key opens the list,
    // so that the other page can be picked (user, 2026-12-24: "i cant seem to get to it or change to it while the schematic
    // is up"; before that each push turned the schematic's sheet)
    if (group.dataset.group === 'DOCUMENTATION') {
      const shows = (view: string) => currentMode === view || (twoRacks() && secondRack === view);
      if (shows('schematic') || shows('reference')) { openGroup(group); return; }
      openGroup(null);
      keys[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: (clickEvent as MouseEvent).shiftKey && twoRacks() }));
      // after the switch, which shuts the lists
      switchSoon('then', () => showList(group));
      return;
    }
    // PLACEMENT: one map at a time, the one last shown (its list is the M456's top screw: placeList)
    if (group.dataset.group === 'PLACEMENT') {
      const toSecond = (clickEvent as MouseEvent).shiftKey && twoRacks();
      // every entry of the drop-up in turn, column by column: the venues, then each picked place and sport (user,
      // 2026-12-09: "placement doesnt cover all the cycles of all the venues")
      const all = Array.from(group.querySelectorAll<HTMLElement>('.fv-cols [data-view], .fv-cols .fv-pick'));
      const showing = toSecond ? secondRack : currentMode;
      const picked = (view: string) => { try { return localStorage.getItem(`xtm.${view}.pick`) || ''; } catch { return ''; } };
      const at = all.findIndex((key) => (key.dataset.pickView ? key.dataset.pickView === showing && key.dataset.pick === picked(showing) : key.dataset.view === showing && pageOf(key) === (toSecond ? secondPage : currentPage)));
      const next = all.length ? all[at < 0 ? all.findIndex((key) => key.dataset.view === placeNow() || key.dataset.pickView === placeNow()) : (at + 1) % all.length] : undefined;
      if (next && at >= 0 || next && PLACE_VIEWS.includes(showing)) next.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond }));
      else if (toSecond) { const view = PLACE_VIEWS.includes(secondRack) ? placeNext(secondRack) : placeNow(); switchSoon('view', () => putSecond(view, 0)); } else { const view = placeNow(); switchSoon('view', () => setMode(view, 0)); }
      groups.forEach((other) => { other.classList.remove('open'); other.querySelector('.fv-group-btn')?.setAttribute('aria-expanded', 'false'); });
      return;
    }
    // APK.audio's two racks: a group's key routes a pair, its first two views top and bottom; pushed again, the next
    // pair up (user, 2026-12-06: "the bottom buttons route a pair of racks", "push again pushes up to the next set of racks")
    if (apkTheme() && !(clickEvent as MouseEvent).shiftKey) {
      const at = (key: HTMLElement): [LowerUnitMode, number] => [key.dataset.view as LowerUnitMode, pageOf(key)];
      // (one view cannot be in both racks: the bottom is the next key of another view; past the end, the top steps on alone)
      const keyCount = keys.length, keyIndex = (view: string, page: number) => keys.findIndex((key) => key.dataset.view === view && pageOf(key) === page);
      const top = keyIndex(firstRack, firstPage), bottom = keyIndex(secondRack, secondPage);
      const nextIndex = top < 0 ? 0 : bottom > top ? (bottom + 1) % keyCount : (top + 1) % keyCount;
      const [topView, topPage] = at(keys[nextIndex]!);
      for (let step = 1; step < keyCount; step++) {
        const key = keys[(nextIndex + step) % keyCount]!;
        if (key.dataset.view === topView && pageOf(key) !== topPage + 1) continue; // the same view only as its next tab (both racks)
        [secondRack, secondPage] = at(key);
        try { localStorage.setItem(QUAD_SECOND_RACK_KEY, secondRack); } catch {}
        break;
      }
      wantPage = topPage;
      userSwitch++; try { setMode(topView, topPage, false); } finally { userSwitch--; }
      showList(group);
      return;
    }
    const toSecond = (clickEvent as MouseEvent).shiftKey && twoRacks();
    const on = group.querySelector<HTMLElement>(toSecond ? '.footer-view-btn.active-b[data-view]' : '.footer-view-btn.active[data-view], .fv-group-list .active[data-nmos]');
    const open = group.classList.contains('open');
    // another group's view showing: back to this group's last, its list open (also with one view so far: CLOCKS has
    // every clock in its list, and a view's tabs are listed only once it is laid out)
    if (!on) {
      (lastKey(group, keys) ?? keys[0]!).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond }));
      // after the switch, which shuts the lists (the switch runs after the click's paint, #75)
      switchSoon('then', () => showList(group));
      return;
    }
    // this group's view showing, its list shut (by a click elsewhere or Escape): its list opens
    // (user, 2026-12-22: "if I touch sprockets again it should go to the next page of sprockets"): a view with more pages steps to its next
    // page first; on its last page the list opens
    if (!open) {
      const showingPage = pageOf(on);
      const nextPage = keys.find((key) => key.dataset.view === on.dataset.view && pageOf(key) === showingPage + 1);
      if (nextPage) { nextPage.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond })); return; }
      if (keys.length > 1) openGroup(group);
      return;
    }
    keys[(keys.indexOf(on) + 1) % keys.length]!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: toSecond }));
    // the list stays open: after the switch, which shuts the lists (the switch runs after the click's paint, #75)
    switchSoon('then', () => showList(group));
  }));
  document.addEventListener('click', (clickEvent) => { if (!groups.some((group) => group.contains(clickEvent.target as Node))) groups.forEach((group) => group.classList.remove('open')); });
  // Escape shuts the lists; focus in a list it shut (or lost to the page) goes back to that list's group key (#173)
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'Escape') return;
    const at = document.activeElement;
    for (const group of groups) {
      if (!group.classList.contains('open')) continue;
      group.classList.remove('open');
      const key = group.querySelector<HTMLElement>('.fv-group-btn');
      key?.setAttribute('aria-expanded', 'false');
      if (key && (!at || at === document.body || (group.contains(at) && at !== key))) key.focus();
    }
  });

  // Settings cog opens a drop-up menu: The Rack's views, then Settings.
  const isOpen = () => !!menu?.classList.contains('open');
  const setOpen = (open: boolean) => {
    // a page above the footer bar (footer-bar.css)
    // (read only to open: each switch closes the menu, and a read there was a forced layout in each switch, #86)
    const footTop = open ? document.getElementById('drawerToggleLeft')?.parentElement?.getBoundingClientRect().top : undefined;
    // the box round the menu is the page's scroller: columns held to a height ran off sideways (#332, footer-bar.css)
    const scroller = menu?.parentElement;
    if (open && footTop) scroller?.style.setProperty('--fv-page-bottom', `${Math.max(0, window.innerHeight - footTop)}px`);
    scroller?.classList.toggle('fv-page', open && !menu!.classList.contains('inline'));
    menu?.classList.toggle('open', open);
    // each key's line, before the columns are measured
    if (open && menu) describeKeys(menu);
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
  let barSignature = '', barWidth = -1;
  // how the last fit came out, and the names the keys could say then
  let barHow: 'inline' | 'wrap' | 'drop' = 'drop', barNames = new Set<string>();
  const fit = () => {
    if (!menu || !left || !bar) return;
    const documentRoot = document.documentElement;
    // the bar's own keys (not the view each says it has open: the keys are one fixed width, sizeKeys) …
    const signature = [barWidth, innerWidth, innerHeight, devicePixelRatio, document.body.className, documentRoot.className, documentRoot.lang,
      ...Array.from(menu.querySelectorAll(':scope > .fv-group > .fv-group-btn .footer-view-name, :scope > :not(.fv-group)'), (nameElement) => nameElement.textContent)].join('|');
    // … and every name a key can say (its width: the widest, capped)
    const names = new Set(Array.from(menu.querySelectorAll('.fv-group-list [data-view] .footer-view-name'), (nameElement) => nameElement.textContent ?? ''));
    // the same bar, its lists only gaining tabs (a view's first opening: FADERS 2 …): the keys can only be as wide or
    // wider, so a bar that did not hold them on one row still does not; one at the widths' cap stays as it is
    // (#66: the bar fitted again was five layouts of the page in a view's first frame)
    const gained = [...barNames].every((barName) => names.has(barName));
    if (signature === barSignature && (names.size === barNames.size ? gained : gained && (barHow !== 'inline' || keyWidthCache.width >= 108))) { barNames = names; return; }
    barSignature = signature; barNames = names; barHow = 'inline';
    setOpen(false);
    left.classList.add('views-fitted');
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
      // the first logo's own edge, not its box's (a squeezed box let them spill out to its left). Not on the turning loop
      // (logo-loop.ts): its logos move all the time, so the fit came out different from one moment to the next, and the
      // keys went tight or into the drop-up by chance (XTM#254, #178); the box of the loop is what the keys keep clear of
      const turning = logos?.classList.contains('logo-loop');
      const edge = Math.min(logos?.getBoundingClientRect().left ?? Infinity, ...[...(turning ? [] : logos?.children ?? [])].map((child) => child.getBoundingClientRect().left));
      return groups.some((group) => group.offsetParent && group.getBoundingClientRect().right > edge - 4);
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
    const rowKey = menu.querySelector<HTMLElement>('.fv-group:not(.fv-find) > .fv-group-btn'); // a key of a row (FIND spans both)
    const rows = () => (rowKey ? Math.round(menu.offsetHeight / (rowKey.offsetHeight + 2)) : 99);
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
  let fitFrame = 0;
  const fitSoon = () => { if (!fitFrame) fitFrame = requestAnimationFrame(() => { fitFrame = 0; fit(); }); };
  trigger?.addEventListener('click', (clickEvent) => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    // SETTINGS is racks of tabs (CONSOLE, TAP, METERS, MEMORY: src/app/settings-modules.ts): the gear opens it at the
    // tab last shown; pushed again, the next tab, round, as a group's key steps its views (user, 2026-12-13: only one
    // page could be reached). ✕ CLOSE or Escape goes back. Its tabs show on the bar while it shows (footer-bar.css).
    // (a bar of drop-ups: the drop-up stays open on the next tab, its tabs listed to pick any)
    const tabs = Array.from(menu?.querySelectorAll<HTMLElement>('[data-view="settings"]') ?? []);
    if (currentMode === 'settings') {
      if (tabs.length > 1) {
        const at = tabs.findIndex((key) => pageOf(key) === currentPage);
        setTab = pageOf(tabs[(at + 1) % tabs.length]!);
        setMode('settings', setTab);
      }
      if (!isInline()) requestAnimationFrame(() => setOpen(true));
    } else if (isInline()) setMode('settings', setTab < tabs.length ? setTab : 0);
    else setOpen(!isOpen());
  });
  // Settings is its own page: its cards leave the footer drawer for The Rack, so only
  // one page shows at a time and the footer bar stays put.
  const drawerElement = document.getElementById('auxDrawer') as HTMLElement | null;
  const settingsStage = document.getElementById('settingsStage');
  const drawerGrid = drawerElement?.querySelector(':scope > .drawer-grid');
  if (settingsStage && drawerGrid) settingsStage.appendChild(drawerGrid);
  // a close at its top right, and Escape (user, 2026-12-09: `"settings needs a close or esc in top right corner"`): back to
  // what showed before it
  if (settingsStage) {
    const closeKey = Object.assign(document.createElement('button'), { type: 'button', className: 'settings-close', title: 'Close (Esc)', textContent: '✕' });
    closeKey.setAttribute('aria-label', 'Close the settings');
    // in the FIND module of the settings racks when there is one; none now (user, 2026-12-13, on FIND: "this is not
    // needed"): then no key and no search here, Escape and the gear still close
    const findHome = settingsStage.querySelector<HTMLElement>('.set-find-home');
    if (findHome) findHome.prepend(closeKey);
    // FIND at the head of the page, always, whatever the footer's rows (product review S6, XTM#55: on two rows the
    // bar hides its FIND, the owner's rule): the same search over the same keys, a hit opens its view
    if (menu && findHome) {
      const settingsFind = makeFind(menu, () => {});
      settingsFind.className = 'settings-find';
      closeKey.after(settingsFind);
    }
    const shut = () => { if (currentMode === 'settings') setMode(...beforeSettings); };
    closeKey.addEventListener('click', shut);
    document.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key !== 'Escape' || currentMode !== 'settings' || keyEvent.defaultPrevented) return;
      // only a box that is typed in keeps Escape: a tick box, a slider or a list with focus still closes the settings
      // (user, 2026-12-24: Escape in the settings closes them)
      if ((keyEvent.target as HTMLElement).closest?.('textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="color"], [type="file"])')) return;
      shut();
    });
  }
  document.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as Node;
    if (isOpen() && !menu?.contains(target) && !trigger?.contains(target)) setOpen(false);
  });
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key === 'Escape' && isOpen()) { setOpen(false); trigger?.focus(); }
  });

  // the tab asked for (a click, the address), kept while a rack still building has fewer tabs (user, 2026-12-05: "Data 1
  // should be a different page than data 2": #data-2 opened DATA, its rack had one tab until the visualizers mounted)
  let wantPage = 0;
  /** the bottom rack named by the address (b=): a paired view does not replace it on the way in */
  let secondFromAddress = false;
  /** the console being banked (a CHANNELS module, a bank key): its racks stay as they are, no partner opened under the
   *  one on top (the `CONSOLE EQ` under the FADER ROUTE keeps its place) */
  let banking = false;
  /** setMode running (a fit inside it can tell of new tabs: rack-pages, below; the show's own fit says shown) */
  let settingMode = 0;
  /** the address setMode wants, not written yet (writeAddress) */
  let addressDue: string | null = null;
  let addressTimer = 0;
  /** the browser's address when the burst's write was asked for (writeAddress) */
  let addressFrom = '';
  /** a switch the user asked for is running (a footer key, a side panel's pick): its new view gets a history entry */
  let userSwitch = 0;
  /** the burst's address names another view than the browser's, and the user picked it: pushState, not replaceState */
  let addressPush = false;
  /** the view an address names (#routing-2+b=…/wbs-ca: routing) */
  const viewOf = (hash: string) => hash.slice(1).split('/')[0]!.split('+')[0]!.split('-')[0]!;
  /** the browser has requestIdleCallback (Safari before 18 has not: a 250 millisecond timer then) */
  const idle = typeof requestIdleCallback === 'function';
  /** the address as the switcher has it: the one still to be written, else the browser's */
  const hashNow = () => addressDue ?? location.hash;
  /**
   * Writes the address that the switches of a burst asked for, one time, when the page is idle (at most 250 milliseconds after),
   * and then tells the modules that read it (xtm-address).
   *
   * Why: #86 (a trace 2026-12-12): history.replaceState in each switch was 781 milliseconds of self time in 68 seconds, a same-document
   * navigation each time. The last address of a burst is the only one that a refresh or a link needs.
   */
  const writeAddress = () => {
    if (addressTimer) { if (idle) cancelIdleCallback(addressTimer); else clearTimeout(addressTimer); addressTimer = 0; }
    const picked = addressPush;
    addressPush = false;
    if (addressDue === null) return;
    const want = addressDue;
    addressDue = null;
    // an address typed or followed since the burst began wins: its hashchange, still queued, opens it (#…/apk typed
    // while INTERCOM was building went back to INTERCOM, 2026-12-13)
    if (location.hash !== addressFrom) return;
    // a view the user picked is a step that Back returns from (#171); its pages and banks, and the switcher's own
    // writes (the launch, an address followed, a theme), replace
    const push = picked && viewOf(want) !== viewOf(location.hash);
    if (location.hash !== want) history[push ? 'pushState' : 'replaceState'](null, '', `${location.pathname}${location.search}${want}`);
    window.dispatchEvent(new Event('xtm-address'));
  };
  /** Keeps the address to write and asks for one idle write. Why: see writeAddress. */
  const addressSoon = (want: string) => {
    addressDue = want;
    if (userSwitch && viewOf(want) !== viewOf(addressTimer ? addressFrom : location.hash)) addressPush = true;
    if (addressTimer) return;
    addressFrom = location.hash;
    addressTimer = idle ? requestIdleCallback(writeAddress, { timeout: 250 }) : window.setTimeout(writeAddress, 250);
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
   * Why: #75: Interaction to Next Paint 302 milliseconds, 289 milliseconds of it presentation delay: the rack switch ran in the click's frame.
   * A later click of the same kind before that paint replaces it (the last wins); 'then' jobs (a list kept open
   * after the switch) run after the switch.
   */
  const switchSoon = (kind: string, job: () => void) => {
    // a view switch is the user's: its address is a history entry (#171)
    const go = kind === 'view' ? () => { userSwitch++; try { job(); } finally { userSwitch--; } } : job;
    if (kind === 'then') { if (!dueCancel) { go(); return; } const was = due.get('then'); due.delete('then'); due.set('then', was ? () => { was(); go(); } : go); }
    else { due.delete(kind); due.set(kind, go); const then = due.get('then'); if (then) { due.delete('then'); due.set('then', then); } }
    dueCancel ??= afterPaint(flushSwitch);
  };
  /**
   * Lights a footer key at once, as setMode will light it: the key and its LED, the others of its rack off.
   * Why: #75: the lit key is what the click paints first; setMode after the paint lights all keys again.
   */
  const lightNow = (key: HTMLElement, second: boolean) => {
    const activeClass = second ? 'active-b' : 'active';
    for (const otherKey of document.querySelectorAll<HTMLElement>(`#footerViewMenu [data-view].${activeClass}`)) {
      if (otherKey === key) continue;
      otherKey.classList.remove(activeClass);
      if (!second) { otherKey.setAttribute('aria-checked', 'false'); otherKey.querySelector('.footer-view-led')?.classList.remove('lit-green'); }
    }
    key.classList.add(activeClass);
    if (!second) { key.setAttribute('aria-checked', 'true'); key.querySelector('.footer-view-led')?.classList.add('lit-green'); }
    key.closest('.fv-group')?.classList.add(second ? 'on-b' : 'on');
  };
  // The install choice (Ward-Beck-Audio-Tap#84, tap-modules.ts marks the keys): no rack shows a view that the Tap does
  // not carry. LOUDNESS and SETTINGS are the page's own and always stay.
  // METERS only with two racks on screen (quadrants or a double rack): with one, the panel it holds is already at the top
  // (user, 2026-12-25: "this meters bucket should only be usable when in double rack or qud mode")
  const leftOut = (view: LowerUnitMode) => view !== 'loudness' && view !== 'settings' && ((view === 'meterpanel' && !apkTheme() && !quadFits()) || !!menu?.querySelector(`[data-view="${view}"]:is([data-left-out], [data-unused])`));
  /** `view`, or when it is left out the first carried view that is not `taken`, or LOUDNESS with none. */
  const carried = (view: LowerUnitMode, taken?: LowerUnitMode): LowerUnitMode => (!leftOut(view) ? view
    : all().map((key) => key.dataset.view as LowerUnitMode).find((other) => other !== 'settings' && other !== taken) ?? 'loudness');
  const setMode = (mode: LowerUnitMode, page = 0, asked = true) => {
    settingMode++;
    try { setModeIn(mode, page, asked); } finally { settingMode--; }
    keepLastView();
    // the view asked by the address is up: the loudness stage hidden at first paint (index.html) is the switcher's again
    document.documentElement.classList.remove('xtm-boot-view');
  };
  /** Keeps the view on screen for the next launch. SETTINGS and a single channel's path are steps aside, not places to
   *  come back to; a pop-out is a window of one view. */
  const keepLastView = (): void => {
    if (POPOUT || currentMode === 'settings' || currentMode === 'channelpath') return;
    const shown = `${currentMode}${currentPage ? `-${tabId(currentMode, currentPage)}` : ''}`;
    try { if (localStorage.getItem(LAST_VIEW_KEY) !== shown) localStorage.setItem(LAST_VIEW_KEY, shown); } catch { /* private window */ }
  };
  const setModeIn = (mode: LowerUnitMode, page = 0, asked = true) => {
    if (mode === 'settings' && currentMode !== 'settings') beforeSettings = [currentMode, currentPage];
    if (mode === 'settings') setTab = page;
    if (leftOut(mode)) { mode = PLACE_VIEWS.includes(mode) && declaredPlaces().length ? declaredPlaces()[0] as LowerUnitMode : carried(mode); page = 0; }
    // SCHEMATIC pressed in a rack: the sheet of what that rack showed (schematic-view.ts SHEET_OF)
    mountView(mode);
    if (mode === 'schematic' && currentMode !== 'schematic' && !keepSheet) window.dispatchEvent(new CustomEvent('xtm-schematic-for', { detail: currentMode }));
    if (mode === 'schematic') keepSheet = false;
    if (PLACE_VIEWS.includes(mode)) { if (!PLACE_WINDOW) try { localStorage.setItem(PLACE_KEY, mode); } catch {} placementPicked(); }
    if (asked) wantPage = page;
    currentMode = mode;
    currentPage = page;
    // APK.audio (css/themes/apk.css): two racks, one over the other, and nothing else: no meters, no POD-22, no
    // loudness (user, 2026-12-06: "it is 2 racks tall no XTM 4 and No POD (Ward-Beck POD (the POD-22 / POD-33 consoles)) 22")
    const apk = apkTheme();
    document.documentElement.classList.toggle('xtm-apk', apk);
    // the loudness a rack like the others when asked for (user, 2026-12-06: "loudness should display in APK mode"); an
    // address naming no view opens the racks as they were
    if (apk && mode === 'loudness' && !hashNow().slice(1).split('/')[0].split('+')[0]) { mode = firstRack; page = firstPage; currentMode = mode; currentPage = page; }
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
    if (quad) { initialiseQuadSash(); quadColumns(); }
    const two = quad || apk; // two racks: A and B
    // APK.audio four racks high (html.xtm-apk-quad, Control + its logo): the first monitor's second pair under its first;
    // three racks high (html.xtm-apk-three, Control + its logo, user 2026-12-14: "first 3 racks; then three racks with the
    // XTM meter and the POD-22 shown; then quad"): that pair's top rack only, and the meters over them (xtm-apk-meters)
    const apkQuad = apk && document.documentElement.classList.contains('xtm-apk-quad');
    const three = apk && !apkQuad && document.documentElement.classList.contains('xtm-apk-three');
    const monitorEdges = apk ? monitorStarts() : [0];
    const starts = apkQuad || three ? [0, 0] : monitorEdges; // (on the first monitor's width, one set of side panels a pair)
    segmentCount = starts.length;
    fillSegments(segmentCount);
    // Like.audio (html.xtm-apk-pod, its logo): the two racks with the POD-22 bars over them
    apkGrid(starts, three, three && document.documentElement.classList.contains('xtm-apk-meters'), apk && !apkQuad && !three && document.documentElement.classList.contains('xtm-apk-pod'));
    const picked = (mode !== 'loudness' || apk) && (mode !== firstRack || page !== firstPage);
    // Settings is over every rack (user, 2026-12-06: "settings should always be over all racks"): it never becomes rack
    // A or B, so leaving it gives back the racks as they were
    const allOver = mode === 'settings';
    // one rack under the meters: the same side panel at its right end (user, 2026-12-10: "when like this, the side
    // right menu should show up", "it should be the same flow as everything else")
    const side1 = !two && !tiny && !small && !allOver && !POPOUT; // the loudness too (user, 2026-12-11: "the loudness needs the side right menu")
    document.documentElement.classList.toggle('xtm-side1', side1);
    // a bucket already on another rack, picked for the first: the two racks trade places (user, 2026-12-23: "Swap the two
    // racks"; before, the other rack fell back to the router). APK.audio's two tabs of one view running on stay as they are
    if (asked && two && !allOver && mode !== 'loudness' && mode !== firstRack) {
      if (mode === secondRack && !(apk && Math.abs(secondPage - page) === 1)) [secondRack, secondPage] = [firstRack, firstPage];
      else if (quad && mode === topRightRack) setTopRight(firstRack, firstPage);
      else if (quad && mode === topLeftRack) setTopLeft(firstRack, firstPage);
    }
    if ((mode !== 'loudness' || apk) && !allOver) { if (mode !== firstRack) firstBefore = [firstRack, firstPage]; firstRack = mode; firstPage = page; }
    // quadrants: LOUDNESS asked for goes back to the top right; a view on a rack is not shown there as well
    if (quad && mode === 'loudness' && asked) setTopRight('loudness', 0);
    // APK.audio's two racks: a view picked up top that has a partner opens it underneath, once, and then lets it go,
    // the bottom rack free to be changed (user, 2026-12-06: "just in APK dual rack mode", "if the top pick a paired
    // module the other should open then left to be freely changed"): a transmitters page over what feeds it
    // (`"Transmitters ---- repeaters... tx --- tones --- tx LTC GENS"`), the faders over their routing and back
    if (apk && asked && picked && !secondFromAddress && !sideAlone && !banking) {
      const partnerView = mode === 'mxl' ? transmitterSource(firstPage) : PARTNER[mode] ?? null;
      if (partnerView && partnerView !== firstRack) { secondRack = partnerView; secondPage = 0; }
      // SPROCKETS up top, `MAG` WRITER below (the swap under puts the first tab up top whichever was picked)
      if (SELF_PAIR.includes(mode)) { secondRack = mode; secondPage = firstPage === 0 ? 1 : 0; }
    }
    // one view on both racks: two tabs of it running on, the stage over both racks (user, 2026-12-06: SPROCKETS and `MAG`
    // WRITER "both load when dropped up"); any other pairing of a view with itself gives the bottom another view
    if (apk && firstRack === secondRack && secondPage === firstPage - 1) [firstPage, secondPage] = [secondPage, firstPage];
    const spanned = apk && !allOver && firstRack === secondRack && firstRack !== 'routing' && secondPage === firstPage + 1;
    if (firstRack === secondRack && !spanned) { secondRack = firstRack === 'routing' ? 'monitoring' : 'routing'; secondPage = 0; }
    if (leftOut(firstRack)) { firstRack = carried(firstRack, secondRack); firstPage = 0; }
    if (leftOut(secondRack)) { secondRack = carried(secondRack, firstRack); secondPage = 0; }
    if (leftOut(topRightRack)) setTopRight('loudness', 0);
    for (const pair of extra) for (const row of ['a', 'b'] as const) if (leftOut(pair[row][0])) pair[row] = [carried(pair[row][0], firstRack), 0];
    if (quad && (topRightRack === firstRack || topRightRack === secondRack) && !allOver) setTopRight('loudness', 0);
    if (quad && !allOver) {
      const used: LowerUnitMode[] = [firstRack, secondRack, topRightRack];
      if (used.includes(topLeftRack) || leftOut(topLeftRack)) {
        setTopLeft((['meterpanel', 'loudness', ...FILLABLE] as LowerUnitMode[]).find((view) => view !== 'settings' && !used.includes(view) && !leftOut(view))!, 0);
      }
    }
    // a view picked on the first monitor that another monitor showed: that monitor takes one nobody shows
    if (apk) for (const pair of extra) for (const row of ['a', 'b'] as const) {
      const used = new Set<LowerUnitMode>([firstRack, secondRack, ...extra.flatMap((otherPair) => [otherPair.a, otherPair.b].filter((slot) => slot !== pair[row]).map((slot) => slot[0]))]);
      if (pair[row][0] === firstRack || pair[row][0] === secondRack || (row === 'b' && pair.b[0] === pair.a[0])) {
        const free = [...FILL.flat(), ...FILLABLE].find((freeMode) => freeMode !== 'loudness' && freeMode !== 'settings' && !used.has(freeMode));
        if (free) pair[row] = [free, 0];
      }
    }
    // the CONSOLE stacked as a console's strip runs, top to bottom (user, 2026-12-14: `"EQ, compression, routing, then faders"`): wherever two or more of these are on racks one over the other, they stand in that order
    if (apk && !allOver) {
      const columns: [number, 'a' | 'b'][][] = apkQuad || three
        ? [[[0, 'a'], [0, 'b'], [1, 'a'], ...(three ? [] : [[1, 'b']] as [number, 'a' | 'b'][])]]
        : Array.from({ length: segmentCount }, (_, segment) => [[segment, 'a'], [segment, 'b']] as [number, 'a' | 'b'][]);
      for (const column of columns) {
        const at = column.filter(([segment, row]) => STRIP_ORDER.includes(slotOf(segment, row)[0]));
        if (at.length < 2) continue;
        const ordered = at.map(([segment, row]) => slotOf(segment, row)).sort((upperSlot, lowerSlot) => STRIP_ORDER.indexOf(upperSlot[0]) - STRIP_ORDER.indexOf(lowerSlot[0]));
        at.forEach(([segment, row], slotIndex) => setSlot(segment, row, ordered[slotIndex]!));
      }
      if (mode !== firstRack && mode !== 'loudness' && STRIP_ORDER.includes(mode)) { mode = firstRack; page = firstPage; currentMode = mode; currentPage = page; }
    }
    // the CONSOLE's bank: the one just picked (a rack, a CHANNELS module, a bank key), else the console view asked for;
    // every rack showing FADER ROUTE or FADERS shows it, so the routing always stands over its own faders
    if (bankLead !== null) consoleBank = bankLead;
    else if (CONSOLE_BANKED.includes(mode) && !allOver) consoleBank = pageBank(mode, page);
    bankLead = null;
    const stacked = two && !allOver && CONSOLE_PAIR.includes(firstRack) && CONSOLE_PAIR.includes(secondRack) && firstRack !== secondRack;
    if (two && !allOver) {
      if (CONSOLE_BANKED.includes(firstRack)) firstPage = bankPage(firstRack, consoleBank);
      if (CONSOLE_BANKED.includes(secondRack)) secondPage = bankPage(secondRack, consoleBank);
      for (const pair of extra) for (const row of ['a', 'b'] as const) if (CONSOLE_BANKED.includes(pair[row][0])) pair[row] = [pair[row][0], bankPage(pair[row][0], consoleBank)];
      if (mode === firstRack) { page = firstPage; currentPage = page; }
    } else if (CONSOLE_BANKED.includes(mode) && !allOver) { page = bankPage(mode, consoleBank); currentPage = page; }
    if (CONSOLE_BANKED.includes(mode)) wantPage = page;
    paintBanks(stacked);
    // FADERS over FADER ROUTE: the route's meter is the channel's, so the fader's goes and the fader stands centred
    // (user, 2026-12-11: "the meter from the fader should hide and the fader should center on the module")
    document.documentElement.classList.toggle('xtm-console-stacked', stacked);
    const buttons = all();
    for (const key of buttons) {
      const on = key.dataset.view === mode && pageOf(key) === page;
      key.classList.toggle('active', on);
      key.classList.toggle('active-b', two && key.dataset.view === secondRack && pageOf(key) === secondPage);
      key.setAttribute('aria-checked', on ? 'true' : 'false');
      key.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
    }
    // a copy of a DISCOVERY tab's key (NMOS's IS-12 / IS-07, CONTROL's EMBER+ …) glows with the tab it opens
    const shownTab = mode === 'discovery' ? buttons.find((key) => key.classList.contains('active'))?.querySelector('.footer-view-name')?.textContent ?? '' : '';
    document.querySelectorAll<HTMLElement>('[data-nmos]').forEach((key) => {
      const on = !!shownTab && key.dataset.nmos === shownTab;
      key.classList.toggle('active', on);
      key.querySelector('.footer-view-led')?.classList.toggle('lit-green', on);
    });
    // Each view has its own address (#routing, #receivers …): a refresh or a shared link opens it
    // …followed by the skin (#routing/wbs-ca), so the link reproduces the console
    // …and what is open in it (#filters/mxl/m462: that module's deep settings), kept while the view stays
    const [was, ...parts] = hashNow().slice(1).split('/');
    const hashSkin = parts.map(lookOf).find(Boolean) ?? '';
    // right after the view, in the look's place: a SPORTS / PLACES field (#sports/Biathlon: pick.ts) or a module
    // (#filters/m462) is what is open; any other name is a look that does not exist, and goes (#153)
    const opens = (candidatePart: string) => mode === 'sports' || mode === 'places' || /^[a-z]+-?\d[\w.-]*$/i.test(candidatePart) || /^(sonic|remt)$/i.test(candidatePart);
    const open = parts.filter((part, partIndex) => part && !lookOf(part) && (partIndex > 0 || opens(part)));
    let skin = hashSkin;
    try { skin = skin || localStorage.getItem('xtm.mode') || ''; } catch {}
    // the skin the site already wears is not said again (user, 2026-12-12: "I'm already on .ca so that is redundant")
    if (skin === HOST_SKIN) skin = '';
    // …and, over two racks, what each shows (user, 2026-12-08: "this URL does not describe this view or bring me back
    // to it"): #loudness+b=data-3/wbs-ca; a= the first rack when the view asked is not it, l= the quadrants' top right
    const at = (slotView: LowerUnitMode, slotPage: number) => `${slotView}${slotPage ? `-${tabId(slotView, slotPage)}` : ''}`;
    const slots = two ? [...(firstRack !== mode ? [`a=${at(firstRack, firstPage)}`] : []), `b=${at(secondRack, secondPage)}`, ...(quad && topRightRack !== 'loudness' ? [`l=${at(topRightRack, topRightPage)}`] : []), ...(quad && topLeftRack !== 'meterpanel' ? [`m=${at(topLeftRack, topLeftPage)}`] : [])] : [];
    const view = [at(mode, page), ...slots].join('+');
    // (the same tab by its number or by its name: #data-5/…/cm444 keeps the module)
    const [wasView, wasTab = ''] = was.split('+')[0]!.split(/-(.*)/s);
    const rest = wasView === mode && (tabPage(mode, wasTab) ?? page) === page ? open : [];
    const compact = !skin && rest.length && (mode === 'sports' || mode === 'places');
    const want = compact ? `#${view}${rest.map((part) => `/${part}`).join('')}` : `#${view}${skin || rest.length ? `/${skin}` : ''}${rest.map((part) => `/${part}`).join('')}`;
    // …written once a burst of switches is over, when the page is idle (#86); xtm-address is sent then
    addressSoon(want);
    secondFromAddress = false;
    // the groups' keys: lit with the view they hold (blue: the right-hand rack in quadrants), closed again
    for (const group of groups) {
      const on = group.querySelector<HTMLElement>('.footer-view-btn.active[data-view]');
      group.classList.toggle('on', !!on);
      group.classList.toggle('on-b', !!group.querySelector('.footer-view-btn.active-b'));
      if (on) remember(group, on);
      // the key keeps the group's name; the view open in it on its second line, unless that says the same
      const now = group.querySelector('.fv-group-btn .fv-group-now');
      const says = on?.querySelector('.footer-view-name')?.textContent ?? '';
      if (now) now.textContent = says.toUpperCase() === (group.dataset.group ?? '').toUpperCase() ? '' : says;
      group.classList.remove('open');
    }
    if (currentName) currentName.textContent = buttons.find((key) => key.dataset.view === mode && pageOf(key) === page)?.querySelector('.footer-view-name')?.textContent ?? mode;
    setOpen(false);
    trigger?.classList.toggle('settings-on', mode === 'settings');
    // One page at a time
    document.body.classList.toggle('xtm-settings-page', mode === 'settings');
    // the Settings page opened: its FIND takes the typing (not on a touch screen: no keyboard popping up)
    if (mode === 'settings' && !coarse()) requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#settingsStage .settings-find .fv-find-box')?.focus());
    // APK.audio and Like.audio: Settings takes the upper and the lower bucket, a tab each, the side menus kept (user,
    // 2026-12-25: "it should take over the top and bottom buckets accordingly")
    const settingsBoth = apk && two && allOver && !apkQuad && !three;
    const shownRacks = new Map<LowerUnitMode, HTMLElement>(); // the racks on screen, for their headings (page-headings.ts)
    for (const stageMode of MODES) {
      for (const id of STAGES[stageMode].ids) {
        const stage = document.getElementById(id);
        if (!stage) continue;
        // quadrants: loudness always, rack A on the left, rack B on the right
        // a monitor after the first: its pair in its own grid areas (a1 / b1 …)
        // (three racks high: the second pair's bottom rack is not on screen)
        const on = allOver && !settingsBoth ? -1 : extra.findIndex((pair, pairIndex) => pair.a[0] === stageMode || (pair.b[0] === stageMode && !(three && pairIndex === 0)));
        const pairRow = on >= 0 ? (extra[on]!.a[0] === stageMode ? 'a' : 'b') : '';
        stage.style.gridArea = on >= 0 ? `${pairRow}${on + 1}` : '';
        stage.classList.toggle('apk-x-b', pairRow === 'b');
        stage.classList.toggle('apk-x-a', pairRow === 'a'); // its top rack: modules on the band (css/components/apk-layout.css)
        if (on >= 0) { mountNow(stage); delete stage.dataset.rackSlot; stage.classList.remove('quad-a', 'quad-b', 'quad-all'); showStage(stage, true, STAGES[stageMode].display); shownRacks.set(stageMode, shownRacks.get(stageMode) ?? stage); showRackPage(stage, extra[on]![pairRow as 'a' | 'b'][1]); continue; }
        const onFirst = two ? (allOver ? stageMode === mode : stageMode === firstRack) : stageMode === mode, onSecond = two && !allOver && stageMode === secondRack && !(spanned && stageMode === firstRack);
        const bothRacks = (spanned && stageMode === firstRack) || (settingsBoth && stageMode === mode);
        stage.classList.toggle('apk-span', !!bothRacks);
        if (bothRacks) stage.dataset.rackSpan = '2'; else delete stage.dataset.rackSpan;
        stage.classList.toggle('quad-a', two && onFirst && (!allOver || settingsBoth));
        stage.classList.toggle('side-a', side1 && onFirst);
        stage.classList.toggle('quad-b', onSecond);
        stage.classList.toggle('quad-all', two && onFirst && allOver && !settingsBoth);
        const onTopRight = quad && !allOver && !onFirst && !onSecond && stageMode === topRightRack;
        stage.classList.toggle('quad-l', onTopRight);
        // (METERS at the top left is the panel where it already is: its bucket is not shown)
        const onTopLeft = quad && !allOver && !onFirst && !onSecond && !onTopRight && stageMode === topLeftRack && stageMode !== 'meterpanel';
        stage.classList.toggle('quad-m', onTopLeft);
        const shown = onFirst || onSecond || onTopRight || onTopLeft;
        if (shown) mountNow(stage); // built before its first frame (lazy-mount.ts)
        showStage(stage, shown, STAGES[stageMode].display);
        if (shown && !shownRacks.has(stageMode)) shownRacks.set(stageMode, stage);
        // the slot of the rack on screen (A, B in quadrants): the rack report of the TAP counts only in it (#87)
        const slot = onFirst ? 'A' : onSecond ? 'B' : '';
        if (!slot) delete stage.dataset.rackSlot; else if (stage.dataset.rackSlot !== slot) stage.dataset.rackSlot = slot;
        if (onFirst) showRackPage(stage, two && !allOver ? firstPage : page);
        else if (onSecond) showRackPage(stage, secondPage);
        else if (onTopRight) showRackPage(stage, topRightPage);
        else if (onTopLeft) showRackPage(stage, topLeftPage);
      }
    }
    markBothFaders();
    nameRacks([...shownRacks].map(([view, element]) => ({ element, name: menu!.querySelector(`[data-view="${view}"]:not([data-page]) .footer-view-name`)?.textContent ?? view })));
    // another view at the top left, or the meters moved to a rack: the panel's place is that view's
    document.documentElement.classList.toggle('xtm-quad-m', quad && !allOver && topLeftRack !== 'meterpanel');

    // Routing and generators drive audio: make sure the context is running (only after the user has clicked or
    // pressed a key on the page: before that Chrome refuses and says so in the console).
    if (mode !== 'loudness' && (navigator as any).userActivation?.hasBeenActive !== false) {
      try {
        const audio = (window as any).xtmAudio;
        if (audio?.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      } catch {}
    }

    if (apk || quad || side1) paintSides();
    // the banks on screen in their buckets' colours (user, 2026-12-20: "colour coded for what monitor bucket it is in")
    banksOnScreenSoon();
    // Inform layout and canvas elements
    window.dispatchEvent(new Event('resize'));
  };

  /** quadrants: the top right gets a view (one view shows once: a rack showing it takes what was there, or a free view) */
  function setTopRight(view: LowerUnitMode, page: number): void {
    topRightRack = view; topRightPage = page;
    try { localStorage.setItem(QUAD_TOP_RIGHT_KEY, view); } catch {}
  }
  /** quadrants: the top left gets a view */
  function setTopLeft(view: LowerUnitMode, page: number): void {
    topLeftRack = view; topLeftPage = page;
    try { localStorage.setItem(QUAD_TOP_LEFT_KEY, view); } catch {}
  }
  /** a view picked at a top side panel: whatever showed it takes what this corner showed (one view shows once) */
  const putCorner = (corner: 'l' | 'm', view: LowerUnitMode, page: number) => {
    const old: Slot = corner === 'l' ? [topRightRack, topRightPage] : [topLeftRack, topLeftPage];
    const [set, setOther, other] = corner === 'l' ? [setTopRight, setTopLeft, topLeftRack] : [setTopLeft, setTopRight, topRightRack];
    // a rack never takes the loudness: a free view instead
    const forRack = (): Slot => (old[0] !== 'loudness' ? old : [([...FILL.flat(), ...FILLABLE] as LowerUnitMode[]).find((mode) => mode !== 'loudness' && mode !== 'settings' && mode !== view && mode !== firstRack && mode !== secondRack && mode !== other)!, 0]);
    if (view === other) setOther(...old);
    if (view === secondRack) { [secondRack, secondPage] = forRack(); try { localStorage.setItem(QUAD_SECOND_RACK_KEY, secondRack); } catch {} }
    set(view, page);
    if (view === firstRack) { [firstRack, firstPage] = forRack(); setMode(firstRack, firstPage); return; }
    setMode(currentMode === view ? firstRack : currentMode, currentMode === view ? firstPage : currentPage, false);
  };

  /** the second rack (quadrants' right, APK.audio's bottom) gets a view */
  const putSecond = (view: LowerUnitMode, page: number) => {
    leadIf(view, page); // a bank picked on the second rack: the console's other rack follows it
    // APK.audio: a paired view picked underneath loads its partner up top too, once, then lets it go ("when one is
    // loaded the other is also loaded", "then let go", "free to choose"): the transmitters' source, the faders' routing
    const partner = !apkTheme() || sideAlone || (view === secondRack && page === secondPage) ? null : view === 'mxl' ? transmitterSource(page) : PARTNER[view] ?? null;
    if (partner && partner !== view) { secondRack = view; secondPage = page; try { localStorage.setItem(QUAD_SECOND_RACK_KEY, view); } catch {} setMode(partner, 0); return; }
    if (view === 'schematic' && secondRack !== 'schematic') { mountView(view); if (!keepSheet) window.dispatchEvent(new CustomEvent('xtm-schematic-for', { detail: secondRack })); }
    if (view === 'schematic') keepSheet = false;
    if (view !== secondRack) secondBefore = [secondRack, secondPage];
    // the first rack's bucket picked for the second: they trade places
    if (view === firstRack && view !== secondRack) [firstRack, firstPage] = [secondRack, secondPage];
    secondRack = view; secondPage = page;
    if (firstRack === secondRack && firstPage === secondPage) { firstRack = currentMode === view ? 'routing' : firstRack; }
    try { localStorage.setItem(QUAD_SECOND_RACK_KEY, view); } catch {}
    setMode(currentMode === view ? firstRack : currentMode, currentMode === view ? firstPage : currentPage);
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
  const alone = (job: () => void) => { sideAlone = true; try { job(); } finally { sideAlone = false; } };
  /** what every other rack shows: a side panel never takes it from them (user, 2026-12-09: "nothing in the side right
   *  menu should impact both top and bottom", "one menu one scope of control"); a view showing elsewhere is passed over */
  const elsewhere = (segment: number, row: Row): Set<LowerUnitMode> => {
    const out = new Set<LowerUnitMode>();
    // one rack on screen (the side panel beside it): no other rack holds a view, the hidden second rack's last view is
    // not taken (user, 2026-12-12: "pushing analyserz does not rotate the racks … only some get previewed")
    if (!twoRacks()) return out;
    for (let otherSegment = 0; otherSegment < segmentCount; otherSegment++) for (const otherRow of ['a', 'b', 'l', 'm'] as Row[]) {
      if (otherSegment === segment && otherRow === row) continue;
      if ((otherRow === 'l' || otherRow === 'm') && (otherSegment !== 0 || !document.documentElement.classList.contains('xtm-quad'))) continue;
      out.add(slotOf(otherSegment, otherRow)[0]);
    }
    return out;
  };
  /**
   * A side panel's pick shows on the next frame, and picks before it only move where it goes (#66, a trace 2026-12-11:
   * 154 clicks cost 35 s, quick clicks queued into 5-9 s freezes, each switch laid out for nothing): one switch a frame
   * per panel, the last pick wins; a group key pushed again cycles on from the pick still to come.
   */
  let pending: { segment: number; row: Row; view: LowerUnitMode; page: number; go: () => void } | null = null;
  let pendingCancel: (() => void) | null = null;
  const flushPick = () => { pendingCancel?.(); pendingCancel = null; const pick = pending; pending = null; if (pick) alone(pick.go); };
  // after the frame that paints the pushed key (#75: in a requestAnimationFrame the switch held that paint back)
  const pickSoon = (segment: number, row: Row, view: LowerUnitMode, page: number, go: () => void) => {
    if (pending && (pending.segment !== segment || pending.row !== row)) flushPick();
    pending = { segment: segment, row, view: view, page: page, go: () => { userSwitch++; try { go(); } finally { userSwitch--; } } };
    pendingCancel ??= afterPaint(flushPick);
  };
  // one rack on screen: what it shows now (rackA keeps its last view under the LOUDNESS, a stale place to cycle on from)
  const slotNow = (segment: number, row: Row): [LowerUnitMode, number] => (pending && pending.segment === segment && pending.row === row ? [pending.view, pending.page]
    : !twoRacks() && segment === 0 && row === 'a' ? [currentMode, currentPage] : slotOf(segment, row));
  const makeSide = (row: Row, segment: number) => {
    const panel = document.createElement('div');
    panel.className = `apk-side apk-side-${row}`;
    panel.dataset.row = row;
    panel.dataset.seg = String(segment);
    if (segment) panel.style.gridArea = `s${row}${segment}`;
    // a mouse's shortcut: out of the Tab order and the accessibility tree, the footer's keys the one keyboard way to the
    // views (#180: INPUTS, OUTPUTS … three times over, 132 Tab stops before the first footer key)
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `<div class="apk-side-now"></div>` + GROUPS.map(([name]) =>
      `<div class="apk-side-group" data-group="${name}"><button type="button" class="apk-side-key" tabindex="-1"><span>${name}</span></button><div class="apk-side-list" role="menu"></div></div>`).join('');
    // (a click does not leave focus inside the hidden panel)
    panel.addEventListener('mousedown', (mouseEvent) => { if ((mouseEvent.target as Element).closest('button')) mouseEvent.preventDefault(); });
    document.querySelector('.meter-stack')?.appendChild(panel);
    sidePanelSizes?.observe(panel);
    panel.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      // another panel's pick still to come goes first (what the racks show is then as this one sees it)
      if (pending && (pending.segment !== segment || pending.row !== row)) flushPick();
      const target = clickEvent.target as Element;
      const item = target.closest<HTMLElement>('.apk-side-list [data-view]');
      if (item) {
        panel.querySelectorAll('.apk-side-group.open').forEach((group) => group.classList.remove('open'));
        const view = item.dataset.view as LowerUnitMode, page = pageFor(view, +(item.dataset.page || 0));
        // the item lit at once (#75); the panel is painted again after the switch
        item.closest('.apk-side-list')?.querySelectorAll<HTMLElement>('.apk-side-item').forEach((sideItem) => { const on = sideItem === item; sideItem.classList.toggle('on', on); sideItem.querySelector('.footer-view-led')?.classList.toggle('lit-green', on); });
        pickSoon(segment, row, view, page, () => { if (row === 'l' || row === 'm') putCorner(row, view, page); else if (segment) { place(segment, row, [view, page]); leadIf(view, page); setMode(currentMode, currentPage, false); } else if (row === 'a') setMode(view, page); else putSecond(view, page); });
        return;
      }
      const group = target.closest<HTMLElement>('.apk-side-group');
      if (!group) return;
      document.querySelectorAll('.apk-side-group.open').forEach((other) => { if (other !== group) other.classList.remove('open'); });
      // the group's views and their tabs, as the footer has them now: the first push shows the group's first rack, each
      // push after the next one round (user, 2026-12-06: "clicking the first should display the first rack in the pile",
      // "then clicking again cycles the racks"); the list stays open with the one showing lit
      // PLACEMENT: one map, the one last shown (its list is the M456's top screw)
      if (group.dataset.group === 'PLACEMENT') {
        const taken = elsewhere(segment, row);
        let view = placeNext(slotNow(segment, row)[0]);
        for (let attempt = 0; attempt < PLACE_VIEWS.length && taken.has(view); attempt++) view = placeNext(view);
        if (taken.has(view)) return;
        pickSoon(segment, row, view, 0, () => { if (row === 'l' || row === 'm') putCorner(row, view, 0); else if (segment) { place(segment, row, [view, 0]); setMode(currentMode, currentPage, false); } else if (row === 'a') setMode(view, 0); else putSecond(view, 0); });
        return;
      }
      const taken = elsewhere(segment, row);
      // the list is the same in every side menu: all of the bucket's pages, one on another rack too (user, 2026-12-23:
      // "the menues should be the smae eact same"); picked there, the two racks trade places. The push goes round the free ones
      const listed = menu ? Array.from(menu.querySelectorAll<HTMLElement>(`.fv-group[data-group="${group.dataset.group}"] .fv-group-list [data-view]:not([data-left-out]):not([data-unused])`)) : [];
      if (!listed.length) return;
      const keys = listed.filter((key) => !taken.has(key.dataset.view as LowerUnitMode));
      const [shownView, shownPage] = slotNow(segment, row);
      const at = keys.findIndex((key) => key.dataset.view === shownView && pageOf(key) === shownPage);
      const next = keys[at < 0 ? 0 : (at + 1) % keys.length];
      const nextView = next ? next.dataset.view as LowerUnitMode : shownView, nextPage = next ? pageOf(next) : shownPage;
      if (next) pickSoon(segment, row, nextView, nextPage, () => { if (row === 'l' || row === 'm') putCorner(row, nextView, nextPage); else if (segment) { place(segment, row, [nextView, nextPage]); leadIf(nextView, nextPage); setMode(currentMode, currentPage, false); } else if (row === 'a') setMode(nextView, nextPage); else putSecond(nextView, nextPage); });
      const list = group.querySelector('.apk-side-list')!;
      list.innerHTML = '';
      const [litView, litPage] = [nextView, nextPage];
      for (const key of listed) {
        const listItem = document.createElement('button');
        listItem.type = 'button';
        listItem.className = 'apk-side-item';
        listItem.tabIndex = -1;
        listItem.dataset.view = key.dataset.view!;
        if (key.dataset.page) listItem.dataset.page = key.dataset.page;
        const on = key.dataset.view === litView && pageOf(key) === litPage;
        listItem.classList.toggle('on', on);
        listItem.innerHTML = `<span class="footer-view-led${on ? ' lit-green' : ''}"></span><span>${key.querySelector('.footer-view-name')?.textContent ?? key.dataset.view}</span>`;
        list.appendChild(listItem);
      }
      group.classList.add('open');
    });
    sides.push(panel);
    return panel;
  };
  makeSide('a', 0); makeSide('b', 0); makeSide('l', 0); makeSide('m', 0); requestAnimationFrame(fitSideKeys); document.fonts?.ready.then(() => { sideKeysSignature = ''; fitSideKeys(); }).catch(() => {});
    // the same when the main stylesheet is in (index.html xtmCssSplit): the rows' heights measured before it kept a side
    // menu that runs over from closing its rows until something else changed (XTM#178)
    (window as { xtmCssReady?: Promise<void> }).xtmCssReady?.then(() => { sideKeysSignature = ''; requestAnimationFrame(fitSideKeys); });
  /** APK.audio's grid: per monitor a rack column and its side panels, each column from that monitor's left edge */
  function apkGrid(starts: number[], three = false, meters = false, pod = false): void {
    const stack = document.querySelector<HTMLElement>('.meter-stack');
    if (!stack) return;
    /* Each monitor's two panels, made where one is missing. Counted by place, not by how many panels there are: the
     * quadrants keep panels of their own in the same list, and the middle one of three monitors then got none
     * (user, 2026-12-25: "sometimes when it span 3 monitors it does not make it 6 buckets"). */
    for (let segment = 0; segment < starts.length; segment++) for (const row of ['a', 'b'] as const) {
      if (!sides.some((panel) => panel.dataset.seg === String(segment) && panel.dataset.row === row)) makeSide(row, segment);
    }
    document.documentElement.classList.toggle('xtm-apk-meters-on', meters);
    document.documentElement.classList.toggle('xtm-apk-pod-on', pod);
    requestAnimationFrame(fitSideKeys);
    // a panel placed by the quadrants or the one rack (readQuadSides: left / top / height of its rack) is a grid cell
    // here: those places off (a bug report, 2026-12-13: "the top rack's controller sometimes doesn't show up"; from
    // quadrants into APK.audio the panels kept their absolute left and sat off the screen)
    // Only in APK.audio: in quadrants and with one rack this runs too, and a place cleared there stood the panel
    // somewhere else until readQuadSides measured again: two layout shifts of 0.055 at launch (XTM#292)
    const apkLayout = document.documentElement.classList.contains('xtm-apk');
    sides.forEach((panel) => {
      panel.hidden = +panel.dataset.seg! >= starts.length || (three && panel.dataset.seg === '1' && panel.dataset.row === 'b');
      if (apkLayout) panel.style.left = panel.style.top = panel.style.height = '';
    });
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
    const stackWidth = stack.clientWidth || window.innerWidth;
    const side = 'var(--apk-side-w, 96px)';
    stack.style.gridTemplateColumns = starts.map((start, startIndex) => `calc(${(starts[startIndex + 1] ?? stackWidth) - start}px - ${side}) ${side}`).join(' ');
    const row = (rowName: 'a' | 'b') => `"${starts.map((_, startIndex) => (startIndex ? `${rowName}${startIndex} s${rowName}${startIndex}` : `${rowName} s${rowName}`)).join(' ')}"`;
    stack.style.gridTemplateAreas = `${pod ? `"${starts.map(() => 'pod pod').join(' ')}" ` : ''}${row('a')} ${row('b')}`;
  }
  document.addEventListener('click', () => document.querySelectorAll('.apk-side-group.open').forEach((group) => group.classList.remove('open')));
  /**
   * Quadrants (the meters and the loudness up top, two racks side by side under them, each on its monitor): the same
   * side panel at the right end of each rack (user, 2026-12-06: "we should have the side selectors like the apk audio
   * racks", "per page... per monitor"); the rack gives up the panel's width (css/components/quad.css), the panel sits
   * in it, as tall as its rack.
   */
  const quadResizeObserver = new ResizeObserver(() => readQuadSides()?.());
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
    const racks = one ? { a: stack.querySelector<HTMLElement>(':scope > .side-a'), b: null, l: null, m: null }
      : { a: stack.querySelector<HTMLElement>(':scope > .quad-a'), b: stack.querySelector<HTMLElement>(':scope > .quad-b'), l: stack.querySelector<HTMLElement>(':scope > .quad-l'), m: stack.querySelector<HTMLElement>(':scope > .quad-m') };
    // Read every rack's box first, then write the panels: a write between two reads lays out the page again (#40).
    const scrollLeft = stack.scrollLeft, scrollTop = stack.scrollTop;
    const place = sides.filter((panel) => panel.dataset.seg === '0').map((panel) => {
      const rack = racks[panel.dataset.row as Row];
      // the top left with METERS: the meter panel where it is (the VU meters down to the POD-22), not a bucket of its own
      if (!rack && !one && panel.dataset.row === 'm' && topLeftRack === 'meterpanel') {
        const upper = document.querySelector('.meter-stack > #visualizerStage')?.getBoundingClientRect(), lower = document.querySelector('.meter-stack > #pod22Wrap')?.getBoundingClientRect();
        return { panel, rackBox: upper && lower ? new DOMRect(upper.x, upper.y, upper.width, lower.bottom - upper.y) : null };
      }
      return { panel, rackBox: rack ? rack.getBoundingClientRect() : null };
    });
    const now = [stack, racks.a, racks.b, racks.l, racks.m].filter(Boolean) as Element[];
    return () => {
      // the layout changed between the read and this write (into APK.audio): the panels are grid cells there
      if (!document.documentElement.classList.contains(one ? 'xtm-side1' : 'xtm-quad')) return;
      if (now.some((element, elementIndex) => element !== quadSeen[elementIndex]) || now.length !== quadSeen.length) {
        quadResizeObserver.disconnect(); now.forEach((element) => quadResizeObserver.observe(element)); quadSeen = now;
      }
      for (const { panel, rackBox } of place) {
        panel.hidden = !rackBox;
        if (!rackBox) continue;
        panel.style.left = `${rackBox.right - box.left + scrollLeft}px`;
        panel.style.top = `${rackBox.top - box.top + scrollTop}px`;
        panel.style.height = `${rackBox.height}px`;
      }
      fitSideRows(); // a short quadrant: its keys closer, or in two columns
    };
  }
  /** each panel names its row's view and lights its group */
  const paintSides = () => {
    if (!menu) return;
    if (document.documentElement.classList.contains('xtm-quad') || document.documentElement.classList.contains('xtm-side1')) measure(() => { const place = readQuadSides(); if (place) mutate(place); });
    sides.forEach((panel) => {
      if (panel.hidden) return;
      // one rack under the meters: the view showing there (the loudness too), not the last rack picked
      const [view, page] = document.documentElement.classList.contains('xtm-side1') ? [currentMode, currentPage] as Slot : slotOf(+panel.dataset.seg!, panel.dataset.row as Row);
      const key = menu.querySelector<HTMLElement>(`[data-view="${view}"]${page ? `[data-page="${page}"]` : ':not([data-page])'}`);
      const groupName = key?.closest<HTMLElement>('.fv-group')?.dataset.group ?? '';
      const name = (key?.querySelector('.footer-view-name')?.textContent ?? (view === 'clocks2' ? 'CLOCK' : view)).toUpperCase();
      // a long name wraps between its words; a word wider than the panel (SYNCHRONIZATION) is set smaller, never broken
      const title = panel.querySelector<HTMLElement>('.apk-side-now')!;
      if (title.textContent !== name) {
        title.textContent = name;
        // measured one time for each name in each panel (by its classes and the window), then taken from the sizes kept
        const sized = `${name}|${panel.className}|${document.documentElement.className}|${themeClasses()}|${document.documentElement.lang}|${innerWidth}x${innerHeight}`, known = sideTitleSizes.get(sized);
        title.style.fontSize = known ?? '';
        if (known === undefined && title.clientWidth) {
          if (title.scrollWidth > title.clientWidth) title.style.fontSize = `${Math.floor(100 * parseFloat(getComputedStyle(title).fontSize) * (title.clientWidth - 8) / (title.scrollWidth - 8)) / 100}px`;
          if (sideTitleSizes.size >= 300) sideTitleSizes.clear();
          sideTitleSizes.set(sized, title.style.fontSize);
        }
      }
      panel.querySelectorAll<HTMLElement>('.apk-side-group').forEach((group) => {
        const on = group.dataset.group === groupName;
        group.classList.toggle('on', on);
      });
    });
  };

  // A show on the air is the whole console: each push of its menu key goes on to the next of its placement, its
  // channels on the console, its crew, its intercom and its own desk, and round (user, 2026-12-25: "i want to cycle the
  // Placement, the console, the crew, the intercom; everything should become the show that is declared ON AIR").
  // Only what is shown changes; no level, route or talk key is written.
  const SHOW_STEPS = ['placement', 'console', 'crew', 'intercom', 'desk'] as const;
  let showStep = { id: '', step: -1 };
  const cycleShow = (show: ShowOnAir) => {
    showStep = { id: show.id, step: showStep.id === show.id ? (showStep.step + 1) % SHOW_STEPS.length : 0 };
    const step = SHOW_STEPS[showStep.step]!;
    makeShowCurrent(show.id);
    try { localStorage.setItem(PLACE_KEY, show.place); } catch { /* a private window */ }
    placementPicked();
    if (step === 'placement') setMode(show.place as LowerUnitMode, 0);
    // (banked again once the rack is laid out: a rack built by this push has no tabs to turn to yet)
    else if (step === 'console') { setMode('faders', show.firstBank); bankTo(show.firstBank); window.setTimeout(() => bankTo(show.firstBank), 900); }
    else if (step === 'crew') setMode('crew', 0);
    else if (step === 'intercom') setMode('coms', 0);
    else setMode(show.view, 0);
  };
  const viewClick = (clickEvent: Event) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-view]');
    if (!key) return;
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    const view = key.dataset.view as LowerUnitMode;
    const mouseEvent = clickEvent as MouseEvent;
    for (const slotName of Object.keys(tabPending)) delete tabPending[slotName as keyof typeof tabPending]; // a key pressed: the address's wait is over
    // Control (⌘) + click: the rack pops out into its own window (user, 2026-12-04:
    // `"holding ctrl and clicking … should open the rack into another window … like a pop out"`); one window a rack, a second click brings it forward
    if (mouseEvent.ctrlKey || mouseEvent.metaKey) { popOut(view, pageOf(key), key.querySelector('.footer-view-name')?.textContent ?? ''); return; }
    // quadrants: Shift + click puts the view in the right-hand rack
    // the key lit at once, the switch after that paint (#75)
    if (mouseEvent.shiftKey && twoRacks() && view !== 'loudness') { lightNow(key, true); const page = pageOf(key); switchSoon('view', () => putSecond(view, page)); return; }
    const onAir = showsOnAir().find((show) => show.view === view);
    if (onAir) { focusGroupKey(mouseEvent, key); switchSoon('view', () => cycleShow(onAir)); return; }
    lightNow(key, false);
    const page = pageFor(view, pageOf(key));
    focusGroupKey(mouseEvent, key);
    switchSoon('view', () => setMode(view, page));
  };
  menu?.addEventListener('click', viewClick);

  // The CONSOLE banked (a CHANNELS module, a bank key on the bar): every rack showing FADER ROUTE, FADERS or the `CONSOLE EQ` to that bank
  window.addEventListener('xtm-console-bank', (bankEvent) => {
    const bank = +((bankEvent as CustomEvent).detail?.bank ?? 0);
    bankLead = bank;
    banking = true;
    try { setMode(currentMode, CONSOLE_BANKED.includes(currentMode) ? bankPage(currentMode, bank) : currentPage, CONSOLE_BANKED.includes(currentMode)); } finally { banking = false; }
  });

  // a rack laid out again (its tabs, the shown tab): the banks it shows now (user, 2026-12-20: "a group that is on
  // screen should be colour coded for what monitor bucket it is in")
  document.addEventListener('rack-pages', banksOnScreenSoon);

  // `CH PATH` (src/views/channel-path-view.ts): a channel number on the M526 glass opens that channel's whole path in a
  // bucket by itself (user, 2026-12-20: "clicking a single digit should bring up that channel in a bucket by itself");
  // BACK on it or Escape gives back the bucket that showed before it
  let beforePath: [LowerUnitMode, number] = ['faders', 0];
  window.addEventListener('xtm-channel-path', (pathEvent) => {
    const channel = Math.round(+((pathEvent as CustomEvent).detail?.channel ?? 0));
    if (!(channel >= 1)) return;
    try { localStorage.setItem(PATH_CHANNEL_KEY, String(channel)); } catch { /* private window */ }
    if (currentMode !== 'channelpath') beforePath = [currentMode, currentPage];
    setMode('channelpath', 0);
    window.dispatchEvent(new CustomEvent('xtm-channel-path-for', { detail: { channel } }));
  });
  const pathBack = () => { if (currentMode === 'channelpath') setMode(...beforePath); };
  window.addEventListener('xtm-channel-path-back', pathBack);
  // (captured, so that an Escape that only shuts an open drop-up does not also go back)
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'Escape' || currentMode !== 'channelpath' || keyEvent.defaultPrevented || isOpen() || groups.some((group) => group.classList.contains('open'))) return;
    if ((keyEvent.target as HTMLElement).closest?.('input, textarea, select')) return;
    // an open circuit board (src/modules/module-board.ts) or dialog takes its own Escape: it shuts, the bucket stays
    if (document.querySelector('.pcb-host, dialog[open]')) return;
    pathBack();
  }, true);

  // a CHANNELS module's view keys (Channels.WBSps.ca: `ROUTE` / `EQ` on the FADER ROUTE rack, user 2026-12-10): the rack
  // showing `from` turns to `to` at `page` (in two racks only that rack; else the page)
  window.addEventListener('xtm-rack-swap', (swapEvent) => {
    const { from, to } = (swapEvent as CustomEvent).detail ?? {};
    let page = +((swapEvent as CustomEvent).detail?.page ?? 0);
    if (!(from in STAGES) || !(to in STAGES)) return;
    // the console's triangle (`ROUTE · EQ · FADER`, user 2026-12-10): a key names its channel's bank, so the rack it opens
    // shows that channel's eight
    const bank = (swapEvent as CustomEvent).detail?.bank;
    if (typeof bank === 'number' && CONSOLE_BANKED.includes(to as LowerUnitMode)) bankLead = bank;
    const pages = +(document.getElementById(STAGES[to as LowerUnitMode].ids[0]!)?.dataset.rackPages || 1);
    page = Math.max(0, Math.min(page, pages - 1));
    if (twoRacks()) {
      for (let segment = 0; segment < segmentCount; segment++) for (const row of ['a', 'b'] as const) {
        if (slotOf(segment, row)[0] !== from) continue;
        // the view asked for already on another rack: the two racks trade places (user, 2026-12-14: "pushing the fader
        // button where the eqs are should swap it around"), so a view never shows twice
        for (let otherSegment = 0; otherSegment < segmentCount; otherSegment++) for (const otherRow of ['a', 'b'] as const) {
          if ((otherSegment !== segment || otherRow !== row) && slotOf(otherSegment, otherRow)[0] === to) setSlot(otherSegment, otherRow, [from as LowerUnitMode, slotOf(segment, row)[1]]);
        }
        if (topRightRack === to && document.documentElement.classList.contains('xtm-quad')) setTopRight(from as LowerUnitMode, slotOf(segment, row)[1]);
        if (topLeftRack === to && document.documentElement.classList.contains('xtm-quad')) setTopLeft(from as LowerUnitMode, slotOf(segment, row)[1]);
        if (segment === 0 && row === 'a') setMode(to as LowerUnitMode, page);
        else { setSlot(segment, row, [to as LowerUnitMode, page]); setMode(currentMode, currentPage, false); }
        return;
      }
    }
    if (currentMode === from) setMode(to as LowerUnitMode, page);
  });

  /**
   * A view that went to a window of its own leaves this one: every rack that showed it goes to the top of its group
   * (AUTOMATION: SPROCKETS), or to the group's next view when another rack shows the top already. A window that is itself
   * a pop-out keeps what it was opened for. Closing the popped window changes nothing here.
   *
   * Why: user, 2026-12-25: "when the automation pops out it should return to the sprocket, the group top".
   */
  const leaveFor = (view: LowerUnitMode) => {
    const home = GROUPS.find(([, views]) => views.includes(view))?.[1] as LowerUnitMode[] | undefined;
    if (POPOUT || !home) return;
    const quad = document.documentElement.classList.contains('xtm-quad');
    const shown = new Set<LowerUnitMode>([currentMode]);
    if (twoRacks()) {
      for (let segment = 0; segment < segmentCount; segment++) for (const row of ['a', 'b'] as const) shown.add(slotOf(segment, row)[0]);
      if (quad) shown.add(topRightRack).add(topLeftRack);
    }
    const next = home.find((other) => other !== view && !shown.has(other) && !leftOut(other));
    if (!next) return;
    let changed = false;
    // the second rack also when it is hidden, so that two racks never bring the view back
    if (secondRack === view) { [secondRack, secondPage] = [next, 0]; changed = true; try { localStorage.setItem(QUAD_SECOND_RACK_KEY, next); } catch {} }
    for (const pair of extra) for (const row of ['a', 'b'] as const) if (pair[row][0] === view) { pair[row] = [next, 0]; changed = true; }
    if (quad && topRightRack === view) { setTopRight(next, 0); changed = true; }
    if (quad && topLeftRack === view) { setTopLeft(next, 0); changed = true; }
    if (currentMode === view) setMode(next, 0);
    else if (changed) setMode(currentMode, currentPage, false);
  };
  // after the click's paint, and a history entry of its own: the browser's Back gives the view again
  window.addEventListener('xtm-popped-out', (popEvent) => { const { view } = (popEvent as CustomEvent<{ view: LowerUnitMode }>).detail; switchSoon('view', () => leaveFor(view)); });

  /**
   * The placement maps' list, opened by the M456's top screw (user, 2026-12-09: "The user should select from the list
   * by touching the top screw"): the PLACEMENT group's columns lifted out beside the screw, put back when shut.
   */
  const placeGroup = groups.find((group) => group.dataset.group === 'PLACEMENT');
  const placeList = placeGroup?.querySelector<HTMLElement>('.fv-group-list');
  let pop: HTMLElement | null = null;
  const shutPlaces = () => {
    if (!pop || !placeGroup || !placeList) return;
    placeGroup.append(placeList);
    pop.remove();
    pop = null;
    document.querySelectorAll('.vn-screw-open').forEach((screwElement) => screwElement.classList.remove('vn-screw-open'));
  };
  const openPlaces = (screw: HTMLElement) => {
    if (!placeList) return;
    if (pop) { shutPlaces(); return; }
    groups.forEach((group) => group.classList.remove('open'));
    pop = document.createElement('div');
    pop.className = 'vn-pick-pop';
    pop.setAttribute('role', 'menu');
    pop.append(placeList);
    menuArrowKeys(pop, () => {});
    document.body.append(pop);
    screw.classList.add('vn-screw-open');
    const screwBox = screw.getBoundingClientRect(), popWidth = pop.offsetWidth, popHeight = pop.offsetHeight;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - popWidth - 8, screwBox.left + screwBox.width / 2 - popWidth / 2))}px`;
    pop.style.top = `${Math.max(8, Math.min(window.innerHeight - popHeight - 8, screwBox.bottom + 6))}px`;
    // a pick (pick.ts clicks the view's own key in the list): the view opens, the list shuts
    pop.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      if ((clickEvent.target as Element).closest('[data-view]')) { viewClick(clickEvent); shutPlaces(); }
    });
  };
  document.addEventListener('click', (clickEvent) => {
    const screw = (clickEvent.target as Element).closest<HTMLElement>('.vn-set > .wbs-mod-top > .wbs-screw, .st-set > .wbs-mod-top > .wbs-screw');
    if (screw) { clickEvent.stopPropagation(); openPlaces(screw); return; }
    if (pop && !pop.contains(clickEvent.target as Node)) shutPlaces();
  }, true);
  document.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Escape') shutPlaces(); });

  // A view's racks ran over (or back): a button for each of its tabs after the first, after its own
  let tabWanted = '';
  const pagesSignature = new WeakMap<HTMLElement, string>();
  document.addEventListener('rack-pages', (pagesEvent) => {
    const stage = pagesEvent.target as HTMLElement;
    const mode = MODES.find((candidate) => STAGES[candidate].ids.includes(stage.id));
    const base = mode && menu?.querySelector<HTMLElement>(`[data-view="${mode}"]:not([data-page])`);
    if (!mode || !base) return;
    const pages = (pagesEvent as CustomEvent).detail.pages as number;
    // the same tabs as last time (a rack fitted again on its show, or a module redrawn): its keys stand as they are,
    // and the view is not set again (#66: it was setMode inside every fit, the loudness resized with it)
    const signature = [pages, stage.dataset.rackPageNames ?? '', mode === 'coms'
      ? [...stage.querySelectorAll<HTMLElement>('[data-rack-page] [data-coms^="M7886."], [data-rack-page] .coms-wide[data-coms^="M494."]')]
        .map((panelElement) => `${panelElement.closest<HTMLElement>('[data-rack-page]')!.dataset.rackPage}${panelElement.dataset.coms}`).join(',') : ''].join('|');
    if (!tabWanted && pagesSignature.get(stage) === signature && menu!.querySelectorAll(`[data-view="${mode}"][data-page]:not([data-announcer])`).length === pages - 1) return;
    pagesSignature.set(stage, signature);
    // the turrets are mounted: the stand-in keys go
    if (mode === 'coms' && stage.querySelector('[data-rack-page] [data-coms^="M7886."]')) {
      menu!.querySelectorAll('[data-announcer]').forEach((key) => key.remove());
    }
    // the tab on screen, by name: a tab ahead of it filling in later (RAV2SAP's streams) moves it to another page
    // number, and the view goes with it, not to whatever took its number
    const shownAs = mode === currentMode ? menu!.querySelector(`[data-view="${mode}"][data-page].active .footer-view-name`)?.textContent ?? '' : '';
    menu!.querySelectorAll(`[data-view="${mode}"][data-page]:not([data-announcer])`).forEach((key) => key.remove());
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
    for (let tabIndex = 1; tabIndex < pages; tabIndex++) {
      const tabButton = base.cloneNode(true) as HTMLElement;
      tabButton.removeAttribute('id');
      tabButton.classList.remove('fv-has-nums');
      tabButton.dataset.page = String(tabIndex);
      delete tabButton.dataset.does;
      describeKey(tabButton);
      const name = tabButton.querySelector('.footer-view-name');
      // a stage may name its tabs (data-rack-page-names="SPROCKETS|`MAG` WRITER"), else "routing 2" …
      const named = stage.dataset.rackPageNames?.split('|')[tabIndex];
      // a named tab run over: its name again, numbered (RAV2SAP, RAV2SAP 2)
      const all = stage.dataset.rackPageNames?.split('|') ?? [];
      let lastNamed = tabIndex; while (lastNamed > 0 && !all[lastNamed]) lastNamed--;
      // (the first tab's name too: TIMING's NTP run over is NTP 2, its PTP tab PTP; user, 2026-12-09)
      const carried = !named && lastNamed >= 0 && all[lastNamed] ? `${all[lastNamed]} ${tabIndex - lastNamed + 1}` : '';
      if (name) name.textContent = named || carried || `${base.querySelector('.footer-view-name')?.textContent ?? mode} ${tabIndex + 1}`;
      // DATA 2 last in ANALYZERS, after MUSIC and SPECTRUM (user, 2026-12-05: "Data 2 should be the last in the analyzers")
      // an INTERCOM tab of announcer turrets: in TURRETS, named by the announcers on it
      // a tab of M7880 line panels: in KEY PANELS, named by the lines on it
      const on = (selector: string) => (mode === 'coms' ? [...stage.querySelectorAll<HTMLElement>(`[data-rack-page="${tabIndex}"] ${selector}`)].map((panelElement) => (panelElement.dataset.coms ?? '').replace(/^[^.]*\./, '')) : []);
      const stations = on('[data-coms^="M7886."]'), lines = on('.coms-wide[data-coms^="M494."]');
      const [group, ids, word] = stations.length ? ['TURRETS', stations, 'ANNOUNCER'] : lines.length ? ['KEY PANELS', lines, 'LINE'] : ['', [], ''];
      if (group) {
        if (tabWanted === group || (group === 'TURRETS' && ids.some((id) => tabWanted === `ANNOUNCER ${id}`))) { tabWanted = ''; wantPage = tabIndex; }
        // short, as every other tab (user, 2026-12-07: "weird this happens on the announcers only"): runs as ranges,
        // ANNOUNCER 3 · ANNOUNCERS 1-8 · ANNOUNCERS 1-4 · 7 (LINES 1 · 2 …)
        if (name) name.textContent = `${word}${ids.length > 1 ? 'S' : ''} ${runs(ids)}`;
        tabButton.dataset.does = group === 'TURRETS' ? 'The M7886 announcer turrets' : 'The M7880 line panels';
        menu!.querySelector(`.fv-group[data-group="${group}"] .fv-group-list`)?.append(tabButton);
        continue;
      }
      // a DISCOVERY tab of NMOS (IS-12, IS-07) or CONTROL (EMBER+, SNMP, SMPTE ST 2138): in that group, not MOIP
      const discoveryGroup = mode === 'discovery' ? discoveryTabGroup(name?.textContent ?? '') : '';
      if (discoveryGroup) {
        const tabName = name?.textContent ?? '';
        titleDiscoveryTab(tabButton, tabName);
        if (tabWanted === discoveryGroup || tabWanted === tabName) { tabWanted = ''; wantPage = tabIndex; }
        const list = menu!.querySelector(`.fv-group[data-group="${discoveryGroup}"] .fv-group-list`);
        const stub = list?.querySelector(`[data-nmos="${tabName}"]`);
        if (stub) stub.replaceWith(tabButton); else list?.append(tabButton);
        continue;
      }
      // the INTERCOM's tab of M7887 line modules (the M7888 super panel took their place): MODULAR PANEL (user,
      // 2026-12-13: "put the M7887 as a side thing called Modular panel")
      if (name && on('[data-coms^="M494."]:not(.coms-wide)').length) name.textContent = 'MODULAR PANEL';
      // the C303 captioners of the panels and of the lines (a turret's own is in its announcer's bucket) are encoders:
      // their tabs are in CAPTIONING (user, 2026-12-24: "should be in the captioning they are encoders")
      const captioned = stations.length ? '' : on('[data-c303^="pnl"]').length ? 'CC PANELS' : on('[data-c303^="line"]').length ? 'CC LINES' : '';
      if (name && captioned) {
        name.textContent = captioned;
        if (tabWanted === 'CAPTIONING' || tabWanted === captioned) { tabWanted = ''; wantPage = tabIndex; }
        menu!.querySelector('.fv-group[data-group="CAPTIONING"] .fv-group-list')?.append(tabButton);
        continue;
      }
      // the tab after the MATRIX holds the Test Meters and the MICROCOM III: its own name, not MATRIX 2
      if (name && carried && on('[data-coms="MC3"]').length) name.textContent = 'MICROCOM';
      // a rack that is only numbered (FILTERS 2, COMPRESSOR 3): a small number key on its rack's line, the line itself
      // rack 1 (user, 2026-12-13: "make thes enumerated racks not just huge ones": FILTERS [1][2][3]). A named tab keeps
      // its own line. The key keeps its full name in the page (the APK side panels and the address read it).
      // (a tab renamed above, MODULAR PANEL or SUPER PANEL 2, keeps its line)
      // A stage may number its tabs itself (data-rack-page-nums, rack-ratio.ts data-rack-group-range): RECEIVERS 1-2 [3-4]
      // [5-6] …, each key still named in full (user, 2026-12-13: "change receivers into receivers 1-8 and 9-16").
      const rangeNumbers = stage.dataset.rackPageNums?.split('|');
      const numbered = mode !== 'data' && (!!rangeNumbers?.[tabIndex] || (!named && !carried && name?.textContent === `${base.querySelector('.footer-view-name')?.textContent ?? mode} ${tabIndex + 1}`));
      tabButton.classList.toggle('fv-num', numbered);
      if (numbered) {
        tabButton.dataset.num = rangeNumbers?.[tabIndex] || String(tabIndex + 1); tabButton.title = name?.textContent ?? '';
        base.classList.add('fv-has-nums'); base.parentElement?.classList.add('fv-rows');
      }
      // DATA 2 goes after the rest of ANALYZERS but before PRESENCE, which is last (user, 2026-12-13: "presence should be last")
      if (mode === 'data') {
        const last = base.parentElement!.querySelector(':scope > [data-view="presence"]');
        if (last) last.before(tabButton); else base.parentElement!.append(tabButton);
      } else after.after(tabButton);
      after = tabButton;
    }
    // CONSOLE: each bank's routing then its faders (ROUTE 1, FADERS 1, ROUTE 2, FADERS 2 …), SUMMING after
    if (mode === 'faders' || mode === 'fadersroute') {
      const list = menu!.querySelector<HTMLElement>('.fv-group[data-group="CONSOLE"] .fv-group-list');
      const ks = list ? [...list.querySelectorAll<HTMLElement>('[data-view="fadersroute"], [data-view="faders"]')] : [];
      const rest = list?.querySelector('[data-view="summing"]');
      ks.sort((earlier, later) => pageOf(earlier) - pageOf(later) || (earlier.dataset.view === 'fadersroute' ? -1 : 1) - (later.dataset.view === 'fadersroute' ? -1 : 1))
        .forEach((key) => (rest ? list!.insertBefore(key, rest) : list!.append(key)));
    }
    // the routing has as many banks as its faders (laid out only once shown): its keys made now, so the pairs line up
    if (mode === 'faders' && menu!.querySelectorAll('[data-view="fadersroute"]').length !== pages) {
      document.getElementById(STAGES.fadersroute.ids[0])?.dispatchEvent(new CustomEvent('rack-pages', { bubbles: true, detail: { pages } }));
    }
    if (shownAs && !tabWanted) {
      const key = [...menu!.querySelectorAll<HTMLElement>(`[data-view="${mode}"][data-page]`)].find((candidate) => candidate.querySelector('.footer-view-name')?.textContent === shownAs);
      if (key) wantPage = pageOf(key);
    }
    // a tab the address named before its key was made: now it is
    let slotMoved = false;
    for (const slot of ['main', 'a', 'b', 'l', 'm'] as const) {
      const [view, id] = tabPending[slot] ?? [];
      if (view !== mode) continue;
      const tabNumber = tabPage(mode, id!);
      if (tabNumber === null) continue;
      delete tabPending[slot];
      if (slot === 'main') wantPage = tabNumber;
      else { slotMoved = true; if (slot === 'a') firstPage = tabNumber; else if (slot === 'b') secondPage = tabNumber; else if (slot === 'l') topRightPage = tabNumber; else topLeftPage = tabNumber; }
    }
    // tabs that arrive after a press must not shut the list that the press opened (#314): setMode shuts the lists
    const listOpen = groups.find((group) => group.classList.contains('open'));
    const keepList = () => { if (listOpen) showList(listOpen); };
    if (slotMoved && mode !== currentMode) { setMode(currentMode, currentPage, false); keepList(); if (bar) fitSoon(); return; }
    const page = Math.min(wantPage, pages - 1);
    // told while its own first tab is being set (the rack fitted on its show): the tabs' new keys made unlit, and the
    // view not set a second time inside the first (#66: the loudness and every rack measured again in that frame);
    // the show's fit runs after the layout now, out of setMode (#86): its event says shown
    const onItsShow = settingMode > 0 || (pagesEvent as CustomEvent).detail.shown === true;
    if (mode === currentMode && onItsShow && page === 0 && currentPage === 0 && secondRack !== mode) {
      menu!.querySelectorAll<HTMLElement>(`[data-view="${mode}"][data-page]`).forEach((key) => {
        key.classList.remove('active', 'active-b');
        key.setAttribute('aria-checked', 'false');
        key.querySelector('.footer-view-led')?.classList.remove('lit-green');
      });
    } else if (mode === currentMode) { setMode(mode, page, false); keepList(); }
    else if (apkTheme() || twoRacks() || document.documentElement.classList.contains('xtm-side1')) paintSides(); // a side panel naming a tab that has its key only now
    // tabs that arrived with the cog's drop-up open say their lines too
    if (isOpen()) describeKeys(menu!);
    if (bar) fitSoon();
  });

  /** "1 2 3 4 5 7" → "1-5 · 7" (numbers in runs; anything else as it is) */
  function runs(ids: string[]): string {
    const out: string[] = [];
    for (let start = 0; start < ids.length; start++) {
      let end = start;
      while (end + 1 < ids.length && /^\d+$/.test(ids[end]) && +ids[end + 1] === +ids[end] + 1) end++;
      out.push(end > start + 1 ? `${ids[start]}-${ids[end]}` : end === start + 1 ? `${ids[start]} · ${ids[end]}` : ids[start]);
      start = end;
    }
    return out.join(' · ');
  }

  // The address names the view (#routing …); without one, the view last shown, else loudness.
  try {
    localStorage.removeItem('xtm.lower_unit_pref');
    localStorage.removeItem('xtm.lower_unit');
  } catch {}
  const head = () => location.hash.slice(1).split('/')[0].split('+');
  /** a view's tab in the address (view-3, view-ST2138): its page; a name not laid out yet waits in tabPending */
  const addressTab = (slot: 'main' | 'a' | 'b' | 'l' | 'm', part: string): [string, number] => {
    const dash = part.indexOf('-'), view = dash < 0 ? part : part.slice(0, dash), id = dash < 0 ? '' : part.slice(dash + 1);
    const page = tabPage(view, id);
    if (page === null) tabPending[slot] = [view, id]; else delete tabPending[slot];
    return [view, page ?? 0];
  };
  const hashPage = () => addressTab('main', head()[0])[1];
  /** the racks the address names besides the view (a= b= l=, written by setMode): set before the view opens */
  const hashSlots = (): boolean => {
    let changed = false;
    for (const pair of head().slice(1)) {
      const [slotName, value = ''] = pair.split('=');
      if (slotName !== 'a' && slotName !== 'b' && slotName !== 'l' && slotName !== 'm') continue;
      const [viewName, page] = addressTab(slotName, value), view = viewName as LowerUnitMode;
      if (!MODES.includes(view) || view === 'settings') continue;
      if (slotName === 'a' && (firstRack !== view || firstPage !== page)) { firstRack = view; firstPage = page; changed = true; }
      if (slotName === 'b' && (secondRack !== view || secondPage !== page)) { secondRack = view; secondPage = page; changed = secondFromAddress = true; try { localStorage.setItem(QUAD_SECOND_RACK_KEY, view); } catch {} }
      if (slotName === 'l' && (topRightRack !== view || topRightPage !== page)) { setTopRight(view, page); changed = true; }
      if (slotName === 'm' && (topLeftRack !== view || topLeftPage !== page)) { setTopLeft(view, page); changed = true; }
    }
    return changed;
  };
  const fromHash = (): LowerUnitMode => {
    let named = head()[0].split('-')[0] as LowerUnitMode;
    if ((named as string) === 'show1') named = 'show1'; // old links: each show has a bucket of its own now
    if ((named as string) === 'hardware') named = 'routing'; // old links: the hardware grid lives in routing now
    if ((named as string) === 'phase') named = 'reftones'; // old links: the phase meter is in the `Ref Tones` rack now
    if ((named as string) === 'bluetooth') named = 'monitoring'; // old links: Bluetooth is in the Monitoring rack now
    // no view named: leitchclocks.com opens on its clocks (user, 2026-12-17), every other site on loudness
    return MODES.includes(named) ? named : leitchSite() ? 'clocks' : 'loudness';
  };
  // every LEITCH address lands on LEITCH CLOCKS over LEITCH CLOCKS' next bucket (user, 2026-12-19: both racks all
  // clocks; before: over the LTC bucket, "this should be the landing for
  // all the LEITCH URLS"): leitchclocks.com, leitchtechnology.com/.ca and #leitch, when no view is named
  if (leitchSite() && !MODES.includes(head()[0].split('-')[0] as LowerUnitMode)) {
    const look = location.hash.slice(1).split('/').filter((part, partIndex) => partIndex > 0 || !MODES.includes(part as LowerUnitMode));
    history.replaceState(null, '', `${location.pathname}${location.search}#clocks+b=clocks2-2/${look.filter(Boolean).join('/') || 'leitch'}`);
  }
  // an address that names no view and no rack opens the view last shown, under the address's own look (#326)
  if (!POPOUT && !leitchSite() && !apkTheme() && head().length === 1 && !MODES.includes(head()[0].split('-')[0] as LowerUnitMode)) {
    let last = '';
    try { last = localStorage.getItem(LAST_VIEW_KEY) ?? ''; } catch { /* private window */ }
    if (MODES.includes(last.split('-')[0] as LowerUnitMode)) history.replaceState(null, '', `${location.pathname}${location.search}#${[last, ...location.hash.slice(1).split('/').filter(Boolean)].join('/')}`);
  }
  hashSlots();
  setMode(fromHash(), hashPage());
  // an address typed or followed wins over one not written yet (writeAddress)
  // (and Back / Forward over the views the user picked, #171: popstate, and hashchange after it, the second a no-op)
  const followAddress = () => {
    addressDue = null;
    let moved = hashSlots();
    const mode = fromHash(), page = hashPage();
    // APK.audio, an address naming no bottom rack (#faders/apk): its partner under it, as a fresh load opens it, also when
    // the view is already up top (coordinator, 2026-12-13: "should switch both racks just as a fresh load does")
    const partnerView = apkTheme() && !head().slice(1).some((pair) => pair.startsWith('b=')) ? (mode === 'mxl' ? transmitterSource(page) : PARTNER[mode] ?? null) : null;
    if (partnerView && partnerView !== mode && (secondRack !== partnerView || secondPage !== 0)) { secondRack = partnerView; secondPage = 0; secondFromAddress = moved = true; }
    if (moved || mode !== currentMode || page !== currentPage) setMode(mode, page);
  };
  window.addEventListener('hashchange', followAddress);
  window.addEventListener('popstate', followAddress);
  // the Tap said what it carries (tap-modules.ts): the racks show again, a left-out view giving its place
  window.addEventListener('xtm-tap-modules', () => setMode(currentMode, currentPage, false));

  if (bar) {
    let refitFrame = 0;
    const refit = () => { cancelAnimationFrame(refitFrame); refitFrame = 0; fitSoon(); };
    // only a change of width refits: the fit itself changes the bar's height (one row or two), and a refit on that
    // flipped it back and forth for ever (user, 2026-12-04: "the bottom bar is just jiggling all over")
    let lastWidth = -1;
    const onWidth = () => { const now = Math.round(bar.clientWidth); if (now !== lastWidth) { lastWidth = barWidth = now; refit(); } };
    // (the ResizeObserver only, after the layout: the window 'resize' that each switch sends forced a layout here, #86)
    new ResizeObserver(onWidth).observe(bar);
    document.fonts?.ready.then(() => { barSignature = ''; refit(); }).catch(() => {});
    // and when the main stylesheet is in (index.html xtmCssSplit: until then only the critical rules dress the keys). A fit
    // made before it found the keys wider than they are, and kept them tight by chance (XTM#254, #178)
    (window as { xtmCssReady?: Promise<void> }).xtmCssReady?.then(() => { barSignature = ''; refit(); });
    // a theme changes the keys' lettering, not the bar's width: fit them again
    const theme = () => [...document.body.classList].filter((bodyClass) => bodyClass.startsWith('theme-')).join(' ');
    let was = theme();
    new MutationObserver(() => { const current = theme(); if (current !== was) { was = current; refit(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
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
    else if (!wasApk && now && currentMode === 'loudness') setMode(firstRack, firstPage, false);
    else setMode(currentMode, currentPage);
    wasApk = now;
  });
  // the quadrants come and go with the window's size and the monitors it is on
  let quadFrame = 0;
  watchMonitorSeam(() => setMode(currentMode, currentPage));
  // the meters are drawn after the first layout: their real height sets the columns
  window.setTimeout(() => { if (document.documentElement.classList.contains('xtm-quad')) quadColumns(); }, 1500);
  window.addEventListener('resize', () => {
    cancelAnimationFrame(quadFrame);
    quadFrame = requestAnimationFrame(() => {
      const classes = document.documentElement.classList;
      if (apkTheme() !== classes.contains('xtm-apk') || (!apkTheme() && tinyFits() !== classes.contains('xtm-tiny')) || (!apkTheme() && (smallFits() !== classes.contains('xtm-small') || (smallFits() && landFits()) !== classes.contains('xtm-land')))
        || (!apkTheme() && !classes.contains('xtm-tiny') && !classes.contains('xtm-small') && quadFits() !== classes.contains('xtm-quad'))) setMode(currentMode, currentPage);
      else if (document.documentElement.classList.contains('xtm-quad')) quadColumns();
      fitSideKeys();
    });
  });

  // a view's own key to another of its tabs (the INTERCOM's MATRIX / PANELS): in two racks, the rack it is on turns
  window.addEventListener('xtm-view-page', (pageEvent) => {
    const { view } = (pageEvent as CustomEvent).detail ?? {};
    let { page } = (pageEvent as CustomEvent).detail ?? {};
    if (!twoRacks() || typeof page !== 'number' || !(view in STAGES)) return;
    // a rack holding the whole view on one tab has no other tab to turn to
    const pages = +(document.getElementById(STAGES[view as LowerUnitMode].ids[0]!)?.dataset.rackPages || 1);
    page = Math.min(page, pages - 1);
    for (let segment = 0; segment < segmentCount; segment++) for (const row of ['a', 'b'] as const) {
      if (slotOf(segment, row)[0] !== view) continue;
      pageEvent.preventDefault();
      if (segment === 0 && row === 'a') setMode(view, page);
      else { setSlot(segment, row, [view, page]); leadIf(view, page); setMode(currentMode, currentPage, false); }
      return;
    }
  });
  (window as any).setLowerUnitMode = (mode: LowerUnitMode) => { if (MODES.includes(mode)) setMode(mode); };
  stepRack = (direction) => {
    // MODE and the AC lamp jump from bucket to bucket, to the first page of each (user, 2026-12-23: "should jump only
    // the first page of the groups of buckets"); the placement maps count as one: the one showing, else the one last shown
    const one = PLACE_VIEWS.includes(currentMode) ? currentMode : placeNow();
    const shown = (view: LowerUnitMode) => !!document.querySelector(`.footer-view-btn[data-view="${view}"]:not([data-left-out]):not([data-unused])`) && (!PLACE_VIEWS.includes(view) || view === one)
      && (!/^(bench|performer)/.test(view) || benchShown());
    const buckets = GROUPS.map(([, views]) => ({ views, first: views.find(shown) })).filter((bucket) => bucket.first);
    if (!buckets.length) return;
    const place = buckets.findIndex((bucket) => bucket.views.includes(currentMode));
    const next = place < 0 ? 0 : (place + direction + buckets.length) % buckets.length;
    setMode(buckets[next]!.first!, 0);
  };
  // a view opened in the other rack, beside the one showing `beside` (the FADERS ROUTE rack over or under the faders);
  // false when there are not two racks or `beside` is not in either
  const before = new Map<LowerUnitMode, [LowerUnitMode, number]>();
  (window as any).xtmBeside = (view: LowerUnitMode, beside: LowerUnitMode): boolean => {
    if (!twoRacks() || !MODES.includes(view)) return false;
    if (firstRack === beside) { before.set(view, [secondRack, secondPage]); putSecond(view, 0); return true; }
    if (secondRack === beside) { before.set(view, [firstRack, firstPage]); setMode(view, 0); return true; }
    return false;
  };
  // and back: the rack holding `v` shows what it had before
  (window as any).xtmRackBack = (view: LowerUnitMode): void => {
    // nothing before it (opened from the menu or an address): its partner, the FADER ROUTE's faders, never the router
    // (user, 2026-12-09: "pushing the fader button goes to the router for some reason")
    const [previousView, previousPage] = before.get(view) ?? [PARTNER[view] ?? 'routing', 0];
    before.delete(view);
    if (firstRack === view) setMode(previousView === secondRack && twoRacks() ? (PARTNER[view] && PARTNER[view] !== secondRack ? PARTNER[view]! : 'routing') : previousView, previousPage);
    else if (secondRack === view) putSecond(previousView === firstRack ? 'monitoring' : previousView, previousPage);
  };
  // a view closed (user, 2026-12-09: `"the schematic view needs a close and should close on esc key"`): its rack shows
  // what it had before
  // the placement picked in another window (one copy, the statebase): the map shown here follows
  // …but a map named in the address (#places/Arctic-Moose, a link) is the one shown: the copy the statebase sends back
  // while it loads is the older one, and the address's is said to it again
  // the picked place is built (hidden) in every window, so the faders here move the place the core is on, not the STAGE
  onPlaceNeeded((id) => { if (!PLACE_VIEWS.includes(id as LowerUnitMode)) return false; mountView(id as LowerUnitMode); return true; });
  const linked = PLACE_VIEWS.includes(fromHash()) ? fromHash() : null, loadedAt = performance.now();
  if (!PLACE_WINDOW) onState((key) => key === PLACE_KEY, () => {
    if (linked && performance.now() - loadedAt < 10000 && placeNow() !== linked) { try { localStorage.setItem(PLACE_KEY, linked); } catch {} return; }
    const view = placeNow();
    placementPicked();
    if (PLACE_VIEWS.includes(firstRack) && firstRack !== view) setMode(view, 0, false);
    else if (PLACE_VIEWS.includes(secondRack) && secondRack !== view) putSecond(view, 0);
  });
  (window as any).xtmCloseView = (view: LowerUnitMode): void => {
    if (firstRack === view) setMode(firstBefore[0] === view ? 'routing' : firstBefore[0], firstBefore[1]);
    else if (secondRack === view) putSecond(secondBefore[0] === view || secondBefore[0] === firstRack ? 'monitoring' : secondBefore[0], secondBefore[1]);
  };
  (window as any).cycleLowerUnitMode = () => setMode(MODES[(MODES.indexOf(currentMode) + 1) % MODES.length]);
}
