/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: which view a module name or a channel bank belongs to.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: APK (APK.audio (the two-rack APK.audio layout and site)).
 */

import { type LowerUnitMode, MODES, STAGES } from './view-table';
import { BANK, BANKS, setBanksOnScreen } from '../../../SUB MODULE - Channels.WBSps.ca/web/channels';
import { domainOfBucket, DOMAIN_SHAPES } from '../../core/domains';
import { GROUPS } from './view-groups';

/** The rack that feeds each transmitters page (data-stream-view.ts names the pages by group: txGroup); a TURRET is an
 *  M7886 announcer turret, in the INTERCOM (the AutoFaders are `AUTOFADER`) */
const TRANSMITTER_SOURCE: Record<string, LowerUnitMode> = {
  ROUTER: 'routing', TONES: 'reftones', CBC: 'cbc', SPITTERS: 'generators', TEST: 'generators', LTC: 'ltc', TIMER: 'timer', 'SPEAKER TIMING': 'speaker', 'UP/DOWN TIMERS': 'updown', 'APK-4483': 'updown', 'M752C-T': 'updown', 'M752C-P': 'updown', 'PARLIAMENTARY CLOCK': 'updown', SCTE: 'scte', M450: 'radiomix', 'RADIO MIXER': 'radiomix', 'SCTE 104': 'scte', 'SCTE 35': 'scte', 'AD BREAKS': 'scte', 'SPEAKER TIMER': 'speaker', 'SPEAKER RUNDOWN': 'speaker', 'CUE LIGHT': 'speaker', PAGING: 'paging', M718P: 'paging', 'PAGING ROUTER': 'paging', 'UP/DOWN TIMER': 'timer', 'LEITCH CLOCKS': 'clocks', CLOCKS: 'clocks', CLOCK: 'clocks', M752C: 'clocks', 'STUDIO CLOCK': 'clocks', 'TIME FRAME': 'timeframe', TIMEFRAME: 'timeframe', M752F: 'timeframe', M752N: 'timeframe', 'TIME CODE FRAME': 'timeframe', 'GNSS / NTP COMPARE': 'timeframe', GNSS: 'timeframe', UDT: 'timer', FILTERS: 'filters', M464V: 'filters', 'VARIABLE FILTER': 'filters',
  'TOUCH PANEL': 'touchpanel', D4N: 'a566', 'GANGED DELAY': 'gangdelay', DTMF: 'dtmf', 'DIAL PAD': 'dtmf', 'TIME SOUP': 'gangdelay', 'AUTOMATIC GAIN REDUCTION': 'a566', AUTOMIXER: 'a566', 'TOUCH PANEL BUILDER': 'touchpanel', 'ON AIR SCREEN': 'onair', S482: 'receivers', 'AUDIO MONITOR': 'receivers', DYNAMICS: 'compressor', PROCESSING: 'filters', ECHO: 'echo', 'AEC-1': 'echo', 'CTC-1': 'echo', M705E: 'echo', M705C: 'echo', TRIM: 'trim', M425: 'trim', SHUFFLER: 'shuffler', M468S: 'shuffler', 'CHANNEL SHUFFLER': 'shuffler', CROSSOVER: 'crossover', CINEMA: 'cinema', M419: 'cinema', M419B: 'cinema', 'B-CHAIN': 'cinema', 'B-CHAIN EQ': 'cinema', 'CINEMA PROCESSOR': 'cinema', M418: 'crossover', 'FIR FILTER': 'filters', FIR: 'filters', M404F: 'filters', M402G: 'loudspeakers', 'GRAPHIC EQUALIZER': 'loudspeakers', M417: 'loudspeakers', 'AMBIENT COMPENSATOR': 'loudspeakers', M462P: 'filters', 'PARAMETRIC EQUALIZER': 'filters', LEVEL: 'level', 'PEAK LIMITER': 'level', 'TRUE PEAK LIMITER': 'level', M406L: 'level', LEVELER: 'level', AGC: 'level', M467E: 'level', EXPANDER: 'level', M466R: 'level', M466X: 'level', 'MULTIBAND LIMITER': 'level', 'RMS LIMITER': 'level', FADES: 'p160', FADE: 'p160', 'LONG DELAY': 'longdelay', M423: 'longdelay', M423C: 'cld', M401F: 'echo', FEEDBACK: 'echo', 'FEEDBACK SUPPRESSOR': 'echo', REVERB: 'reverb', DELAY: 'reverb', 'DLY-1K': 'reverb', RBX30: 'reverb', REMT: 'reverb', M426: 'reverb', PITCH: 'reverb', 'PITCH SHIFTER': 'reverb', M465E: 'reverb', 'MULTI-TAP ECHO': 'reverb', M427: 'reverb', FLANGER: 'reverb', M428: 'reverb', 'FREQUENCY SHIFTER': 'reverb', 'FREQ SHIFTER': 'reverb', PL800: 'carts', 'LOOP PLAYER': 'carts', 'CM-14': 'scanalyzers', RTA: 'scanalyzers', 'REAL-TIME ANALYSER': 'scanalyzers', 'CM-15': 'scanalyzers', T760: 'analyzer', LISSAJOUS: 'analyzer', 'TRANSFER FUNCTION': 'scanalyzers', 'RMA-404': 'reverb', SONIC: 'reverb', M459S: 'reverb', M465S: 'reverb', M465P: 'reverb', M423K: 'reverb', M400F: 'reverb', DIST: 'reverb', DISTORTION: 'reverb', 'PRE-MIX': 'premix', M460: 'm460', 'M460 ROUTER': 'm460', M460A: 'm460', M460M: 'm460', 'M460-MX': 'm460', 'M460-BUS': 'm460', STAGE: 'stage', ARENA: 'arena', STADIUM: 'stadium', STUDIO: 'studio', GATHERING: 'gathering', AUDIENCE: 'audience', 'CONCERT HALL': 'concerthall', 'OPEN FIELD': 'openfield', BOBSLEIGH: 'bobsleigh', TENNIS: 'tennis', 'PING PONG': 'pingpong', HOCKEY: 'hockey', BOXING: 'boxing', SWIMMING: 'swimming', SPORTS: 'sports', PLACES: 'places', FADERS: 'faders', SNAPSHOT: 'snapshots', CUES: 'snapshots', STATEBASE: 'statebase', 'STATE-A-BASE': 'statebase', SUMMING: 'summing', M473: 'summing', A566: 'a566', MATRIX: 'matrix', M826: 'matrix', 'MIX-MINUS': 'matrix', CHANGEOVER: 'changeover', M445: 'changeover', AUTOFADER: 'p160', 'STUDIO AUDIENCE': 'audience', TURRET: 'coms', SPROCKET: 'sprockets', CARTS: 'carts', CLD: 'cld', 'CRAZY LONG DELAY': 'cld', ANC: 'anc', ANCILLARY: 'anc', 'ADG-40': 'anc', 'ADR-40': 'anc', 'ADC-40': 'anc', M5040G: 'anc', M5040R: 'anc', M5040T: 'anc', M5040C: 'anc', 'ANC CHAT': 'anc', 'CHAT ROOM': 'anc', '2110-40': 'anc', NDI: 'ndi', 'WEB RTC': 'webrtc', WEBRTC: 'webrtc', WHIP: 'webrtc', WHEP: 'webrtc', CODEC: 'codec', 'CODEC LINK': 'codec', M429: 'codec', MP3: 'codec', AAC: 'codec', OPUS: 'codec', 'MXL EXPLORER': 'mxlexplorer', 'NMOS EXPLORER': 'nmosexplorer', 'DOMAIN EXPLORER': 'mxlexplorer', 'STREAM DECK': 'streamdeck', STREAMDECK: 'streamdeck', RPC: 'rpc', OBS: 'obs', 'OBS PLUGIN': 'obs', 'OBS LINK': 'obs', M830: 'obs', M830L: 'obs', 'SPORTS CONTROLLER': 'sportscontrol', S750: 'sportscontrol', GAME: 'show1', 'GAME RACK': 'show1', S751: 'timer', S760: 'show1', S761: 'show1', S770: 'show1', S771: 'show1',
};
/** Gives the view of a bucket or module name (INTERCOM, M468S, CARTS …) or a view's own name, else undefined. Why: the
 *  POOL MANAGER opens the module of a stopped flow (user, 2026-12-17: "the devices that are off clicking should take
 *  them to the module"). */
export const viewOfName = (name: string): string | undefined => TRANSMITTER_SOURCE[name.toUpperCase()] ?? (MODES.includes(name.toLowerCase() as LowerUnitMode) ? name.toLowerCase() : undefined);
/** A view's partner, opened under it in APK.audio's two racks (the transmitters' pages: txSource) */
export const PARTNER: Partial<Record<LowerUnitMode, LowerUnitMode>> = { faders: 'fadersroute', fadersroute: 'faders', auxiliarysends: 'faders' };
/** The CONSOLE's two views of one bank of channels: wherever both show, the same bank (user, 2026-12-10: "these should
 *  always be the right pairs"); FADER ROUTE n over FADERS n, a bank changed on either moves the other */
export const CONSOLE_PAIR: readonly LowerUnitMode[] = ['fadersroute', 'faders'];
/** every CONSOLE view of a bank of eight, each with its CHANNELS module (Channels.WBSps.ca): the pair, the `CONSOLE EQ` and the auxiliary sends bucket (#431)
 *  (user, 2026-12-12: `"the channel and eq selectors with the EQ as well"`); a bank picked on any moves the others */
export const CONSOLE_BANKED: readonly LowerUnitMode[] = [...CONSOLE_PAIR, 'consoleeq', 'auxiliarysends'];
/** A console strip's order, top to bottom, for racks stacked one over the other (user, 2026-12-14: `"EQ, compression, routing, then faders"`) */
export const STRIP_ORDER: readonly LowerUnitMode[] = ['consoleeq', 'compressor', 'fadersroute', 'auxiliarysends', 'faders'];
/** channels to a bank (SUB MODULE - Channels.WBSps.ca/web/channels.ts BANK) */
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
export const banksOnScreenSoon = (): void => { if (!banksFrame) banksFrame = requestAnimationFrame(() => { banksFrame = 0; paintBanksOnScreen(); }); };
/** the bank on a tab of a CONSOLE view: its first channel's, else its CHANNELS module's (the `CONSOLE EQ`; rack-ratio.ts
 *  writes each module's data-rack-page) */
export const pageBank = (view: LowerUnitMode, page: number): number => {
  const firstChannel = consoleStage(view)?.querySelector<HTMLElement>(`[data-mf-mod][data-rack-page="${page}"]`);
  if (firstChannel) return Math.floor((+firstChannel.dataset.mfMod! - 1) / BANK_WIDTH);
  const channelsModule = consoleStage(view)?.querySelector<HTMLElement>(`.mf-banks[data-mf-bank][data-rack-page="${page}"]`);
  return channelsModule ? +channelsModule.dataset.mfBank! : page;
};
/** the tab a bank is on in a CONSOLE view */
export const bankPage = (view: LowerUnitMode, bank: number): number => {
  const stage = consoleStage(view), at = (stage?.querySelector<HTMLElement>(`[data-mf-mod="${bank * BANK_WIDTH + 1}"]`) ?? stage?.querySelector<HTMLElement>(`.mf-banks[data-mf-bank="${bank}"]`))?.dataset.rackPage;
  const pages = +(stage?.dataset.rackPages || 0);
  return at !== undefined && at !== '' ? +at : pages ? Math.min(bank, pages - 1) : bank;
};
/** Views whose two tabs pair with each other in APK's two racks, the first up top, the second below (user, 2026-12-06:
 *  "bottom button in APK mode loads sprockets up top and `MAG` writer below") */
// (the ROUTER's two parts no longer pair: user, 2026-12-25: "router 2 should be its own bucket")
export const SELF_PAIR: readonly LowerUnitMode[] = ['sprockets'];
export const transmitterSource = (page: number): LowerUnitMode | null =>
  TRANSMITTER_SOURCE[document.getElementById('mxlStage')?.dataset.rackPageGroups?.split('|')[page] ?? ''] ?? null;
