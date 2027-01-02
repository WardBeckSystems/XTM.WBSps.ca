/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: the groups of the footer and their views.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: IP (Internet Protocol), EBU (European Broadcasting Union), MOIP (Media over IP (Internet Protocol)), APK (APK.audio (the two-rack APK.audio layout and site)), SDP (Session Description Protocol), NDI (Network Device Interface), RTC (Real-Time Communication), NMOS (Networked Media Open Specifications), MXL (Media eXchange Layer), DMF (Dynamic Media Facility (EBU)), GCA (Group Control Amplifier), LTC (Linear Timecode).
 */

import type { LowerUnitMode } from './view-table';
import { SHOW_VIEWS } from '../../core/shows';
import { PLAYOUT_BUCKETS, PROTOCOL_BUCKETS, videoMode, VIDEO_BUCKETS } from '../video-buckets';
import { BENCH_GROUP, BENCH_STAGES } from '../bench-buckets';
import { PERFORMER_GROUP, PERFORMER_MODES } from '../performer-buckets';
import IS04_CARD from '../../../SUB MODULE - NMOS-IS-04.WBSps.ca/module.json?menu';
import IS05_CARD from '../../../SUB MODULE - NMOS-IS-05.WBSps.ca/module.json?menu';
import IS07_CARD from '../../../SUB MODULE - NMOS-IS-07.WBSps.ca/module.json?menu';
import IS12_CARD from '../../../SUB MODULE - NMOS-IS-12.WBSps.ca/module.json?menu';
import BCP008_CARD from '../../../SUB MODULE - NMOS-BCP-008.WBSps.ca/module.json?menu';
import EMBER_CARD from '../../../SUB MODULE - Ember-Plus.WBSps.ca/module.json?menu';
import SNMP_CARD from '../../../SUB MODULE - SNMP.WBSps.ca/module.json?menu';
import ST2138_CARD from '../../../SUB MODULE - SMPTE-ST2138.WBSps.ca/module.json?menu';
import MIDI_CARD from '../../../SUB MODULE - MIDI.WBSps.ca/module.json?menu';
import OSC_CARD from '../../../SUB MODULE - OSC.WBSps.ca/module.json?menu';
import AES70_CARD from '../../../SUB MODULE - AES70.WBSps.ca/module.json?menu';
import MOS_CARD from '../../../SUB MODULE - MOS.WBSps.ca/module.json?menu';

/**
 * The footer's drop-ups, INPUTS · MOIP · TONES · CONSOLE · MIXERS · PLACEMENT · SPORTS · PROCESSORS · ANALYZERS · CAPTURE · SCIENCE · OUTPUTS · INTERCOM · TURRETS · PANELS (first: user, 2026-12-04: "enough for three drop ups … OUTPUTS … INPUTS and ANALYZERS";
 * "the recorder is an analyzer"). Each view's button moves into its group's list; a group's key shows the view
 * it holds when that view is on. Settings stays on the cog.
 */
export const VENUES: readonly LowerUnitMode[] = ['stage', 'arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield'];
/** the sports with racks of their own, and their columns among the SPORTS catalogue's */
export const SPORT_COLUMNS: readonly [LowerUnitMode, string][] = [['pingpong', 'INDOOR'], ['hockey', 'INDOOR'], ['boxing', 'INDOOR'], ['tennis', 'FIELDS'], ['swimming', 'WATER'], ['bobsleigh', 'MOUNTAIN']];
const SPORT_VIEWS = SPORT_COLUMNS.map(([view]) => view);
/** every placement map: one shows at a time */
export const PLACE_VIEWS: readonly LowerUnitMode[] = [...VENUES, ...SPORT_VIEWS, 'sports', 'places'];
export const PLACE_KEY = 'xtm.placement.v1';
/** the view last shown, as an address names it (view or view-tab): a launch whose address names no view opens it (#326) */
export const LAST_VIEW_KEY = 'xtm.last.view';
/** the PLACEMENT key pressed while a map shows: the next space round (user, 2026-12-09: "pushing the placement button
 *  should cycle through the spaces"); else the one last shown */
export const placeNext = (showing: string): LowerUnitMode =>
  PLACE_VIEWS.includes(showing as LowerUnitMode) ? PLACE_VIEWS[(PLACE_VIEWS.indexOf(showing as LowerUnitMode) + 1) % PLACE_VIEWS.length] : placeNow();
/** the placement map last shown (else HOCKEY's rink) */
export const placeNow = (): LowerUnitMode => {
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
  // ASSETS: the catalogue of the recordings (SUB MODULE - Asset-Catalogue.WBSps.ca/web)
  ['RECORDING', ['sprockets', 'automation', 'assets', 'statebase', 'logging']],
  // the console's own channels and sub-groups; the routing over its faders, bank by bank (APK pairs, rack-pages below)
  // MEMBERS last: its key shows to a member only (the coffee cup filled; members.css)
  // the auxiliary sends bucket after FADERS: the sends to one auxiliary bus on faders (#431)
  // OWN CONTROLS after `CH PATH`: eight knobs and eight keys copied from any face (#442)
  // `CH PATH` after FADERS: one channel's whole path (user, 2026-12-20: "so selecting 1. open up the WHOLE signal path based on the SDP")
  ['CONSOLE', ['fadersroute', 'consoleeq', 'faders', 'auxiliarysends', 'channelpath', 'owncontrols', 'snapshots', 'members']],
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
  ['INTERCOM', ['coms', 'telephone', 'crew']],
  // LOGIC: the block canvas over the commands and the API (Application Programming Interface) (docs/LOGIC.md)
  // ON AIR (the studio screen) lives with the remotes, after REMOTE
  // STREAM DECK first (user, 2026-12-25: "stream deck should be the first in the logic")
  ['LOGIC', ['streamdeck', 'logic', 'touchpanel', 'remote', 'onair']],
  // the stand-alone mixers (the `AUTOFADER`, PRE-MIX, the A566 automixer)
  ['MIXERS', ['p160', 'radiomix', 'premix', 'm460', 'a566', 'matrix']],
  // NDI (user, 2026-12-12: "in the MOIP i would like to use the NDI SDK (Software Development Kit)"), WEB RTC (XTM #91)
  // and CODEC: transports of programme audio. DISCOVERY first, with its RAV2SAP tab: everything SAP (Session Announcement
  // Protocol) and RAVENNA (RAVENNA audio-over-IP technology) is here (user, 2026-12-29: "all the SAP and ravenna should be in the MOIP group"). SIGNAL MAP (XTM #107) shut off here for now: only
  // the last sheet of DOCUMENTATION, PRELIMINARY (user, 2026-12-17)
  ['MOIP', ['discovery', 'ndi', 'webrtc', 'codec', 'transportstream']],
  // the IFB (Interruptible Foldback) feeds a rack of their own (user, 2026-12-09: "IFB should be a second rack by itself separate from the Monitors")
  // CINEMA first (user, 2026-12-25: "cinema should be the first in the monitoring")
  ['MONITORING', ['cinema', 'monitoring', 'ifb', 'loudspeakers', 'crossover']],
  // MXL EXPLORER and DMF together, a drop-up of their own (user, 2026-12-13)
  // CBC (Canadian Broadcasting Corporation): the CBC / Radio-Canada MXL test set, under MXL (user, 2026-12-19: "the CBC bucket should be under MXL"; it
  // was under TONES)
  ['MXL', ['mxlexplorer', 'pipeline', 'cbc']],
  // NMOS (user, 2026-12-26: "all things NMOS should have their own group. NMOS should be a main menu item. All the
  // discovery and all the protocols should be within that group"): the DISCOVERY bay and its protocol tabs, the NMOS
  // EXPLORER, RPC (Remote Procedure Call) and the remotes of the old PROTOCOLS bucket; sub-headings and order: nmos-menu.ts
  ['NMOS', ['nmosexplorer', 'rpc', ...PROTOCOL_BUCKETS.map(videoMode)]],
  // the DAs and the transmitters (MONITORING its own drop-up now)
  ['OUTPUTS', ['distribution', 'mxl']],
  // the electronics bench's test gear (bench-buckets.ts)
  [BENCH_GROUP, BENCH_STAGES.map((place) => place.mode)],
  ['KEY PANELS', []],
  // IMPORT, then a bucket for each group of performers (performer-buckets.ts)
  [PERFORMER_GROUP, PERFORMER_MODES],
  // one placement map at a time: the venues, the sports, the places (pick.ts columns, the M456's top screw)
  ['PLACEMENT', [...VENUES, ...SPORT_VIEWS, 'sports', 'places']],
  // PAGING and the cart wall beside CAPTURE, a group of their own (user, 2026-12-13: "paging and the cart wall should be
  // beside the capture with a group called playout")
  ['PLAYOUT', ['carousel', 'paging', 'carts', 'crowd', 'laff', 'vbavplayer']],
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
  // TIMERS (was TIMING, which read like the PTP timing under SYNCH; user, 2026-12-26, #323: keep alphabetical, rename only this)
  ['TIMERS', ['timer', 'updown', 'gangdelay']],
  ['TONES', ['reftones', 'dtmf', 'generators', 'arpeggio']],
  // SPEAKER TIMING is the first turret (user, 2026-12-22: "put speaker timer as the first turret"), then the INTERCOM's announcers
  // the INTERCOM's tabs of M7886 announcer turrets / M7880 line panels, filled as the rack lays them out (rack-pages)
  ['TURRETS', ['speaker']],
  // the MXL VIDEO buckets (XTM #185), PTZ (Pan-Tilt-Zoom) first; shown in every look; OBS (Open Broadcaster Software) with them (user, 2026-12-24: "all the OSB buckets should be under video")
  ['VIDEO', ['obs', ...VIDEO_BUCKETS.filter((bucket) => !PROTOCOL_BUCKETS.includes(bucket.id) && !PLAYOUT_BUCKETS.includes(bucket.id)).map((bucket) => videoMode(bucket.id))]],
  // SCHEMATIC (user, 2026-12-09: "the Schematics and logging needs to be a new group called Documentation"; logging since
  // moved to ANALYZERS); last, at the very bottom of the side menus and the end of the footer (user, 2026-12-11)
  // SCHEMATIC first (user, 2026-12-26: "documentation should start in the schematic then have a button to the API
  // reference"; before, 2026-12-24, the reference was first)
  ['DOCUMENTATION', ['schematic', 'reference']],
];
/** The buckets as the menus show them: in alphabetical order, DOCUMENTATION last (user, 2026-12-23: "alpha betical
 *  always", "Documentation last"). Sorted here, so that a renamed or new bucket cannot stand out of order. */
/** SHOWS takes its place in the alphabet too (user, 2026-12-25: "alpha betical sorting always"); DOCUMENTATION after it. */
const groupRank = (name: string): number => (name === 'DOCUMENTATION' ? 1 : 0);
export const GROUPS = [...GROUP_LIST].sort(([first], [second]) => groupRank(first) - groupRank(second) || first.localeCompare(second, 'en'));
/** The two pages of DOCUMENTATION: a turn from one to the other keeps the sheet, and what CLOSE gives back. */
export const isDocumentation = (view: string): boolean => view === 'schematic' || view === 'reference';
/**
 * The tooltip of the key of a discovery tab in the NMOS bucket: its first module's name and what it does, from the module's own card
 * (its repository's module.json). Why: #179: the keys are copies of the DISCOVERY key and all said DISCOVERY's text.
 */
const DISCOVERY_TAB_CARDS: [string, { modules: { model: string; name: string; does: string }[] }][] = [
  ['NMOS IS-04', IS04_CARD], ['NMOS IS-05', IS05_CARD], ['NMOS IS-07', IS07_CARD], ['NMOS IS-12', IS12_CARD],
  ['NMOS BCP-008', BCP008_CARD], ['EMBER+', EMBER_CARD], ['SNMP', SNMP_CARD], ['SMPTE ST 2138', ST2138_CARD],
  ['MIDI', MIDI_CARD], ['OSC', OSC_CARD], ['AES70', AES70_CARD], ['MOS', MOS_CARD],
];
/** Views that no Audio Tap serves yet: no tab and no key, and FIND says so (XTM (Ward-Beck XTM console) issue 263).
 *  MIDI (Musical Instrument Digital Interface) 2.0 has no Tap yet. When a Tap serves /api/midi2, the MIDI 2.0 tab
 *  (SUB MODULE - MIDI.WBSps.ca/web/midi2) comes back to src/views/discovery-view.ts and its name leaves this list. */
export const NOT_AVAILABLE_YET = ['MIDI 2.0'];
/** A tab's modules, without those of a view that is not available yet. */
const discoveryTabModules = (tab: string) => (DISCOVERY_TAB_CARDS.find(([tabName]) => tab === tabName || tab.startsWith(`${tabName} `))?.[1].modules ?? [])
  .filter((card) => !NOT_AVAILABLE_YET.some((name) => card.name.startsWith(name)));
function discoveryTabTitle(tab: string): string {
  const firstModule = discoveryTabModules(tab)[0];
  return firstModule ? `${firstModule.name}: ${firstModule.does}` : tab;
}
/** Gives a copy of the DISCOVERY key the tooltip of its own tab (#179). */
export function titleDiscoveryTab(key: HTMLElement, tab: string): void {
  const tooltip = discoveryTabTitle(tab);
  key.title = tooltip;
  key.setAttribute('aria-description', tooltip);
  key.dataset.does = discoveryTabModules(tab)[0]?.does ?? '';
  // FIND reads every module of the tab by model number, name and what it does (#248)
  // (FIND still knows the bucket's old name, PROTOCOLS)
  key.dataset.findMore = `${discoveryTabModules(tab).map((card) => `${card.model} ${card.name} ${card.does}`).join(' · ')} PROTOCOLS`;
}
/** the first group on the footer's second row */
export const ROW2 = 'PLACEMENT';
