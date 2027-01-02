/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layers that the M456 shows: a key for each in its foot, left of the screw. Each key is lit while the set shows
 * what it names (if it glows it goes). This browser keeps them, one set for all places.
 *
 * Why: the user asked for it (user, 2026-12-12: "in the footer of the placement i would like buttons to turn on the
 * channels, the outputs and the intercom and the turrets").
 *
 *   CHANNELS   The positions (their columns, marks and what stands on them).
 *   OUTPUTS    The speakers of the format and the zones of the PA (Public Address).
 *   INTERCOM   The M7880 line panels and the headsets (beltpacks) around the field.
 *   TURRETS    The M7886 announcer turrets, each with its headset.
 *   PERFORMERS The performers that the AIR SPACE put in this venue, with their frequencies (performer-layers.ts).
 *   ANTENNA    The antennas that the AIR SPACE put in this venue.
 *   LABELS     The names on the set: the columns, the speakers, the zones, the gear (the words of the floor stay).
 *   ARROWS     The arrows from a name that moved out of the crowd to its item (user, 2026-12-20: "labels on and off.
 *              and arrows on off").
 *
 * Why a separate file: the set, the faces and the intercom gear all ask if a layer shows. Used by: view.ts, set.ts,
 * faces.ts and coms-gear.ts.
 */
import { popOutKeyHtml } from './pop-out';

/** One layer. */
export type Layer = 'ch' | 'out' | 'ic' | 'tur' | 'perf' | 'ant' | 'lbl' | 'arr';
/** The layers: [key, name, tooltip]. */
export const LAYERS: [Layer, string, string][] = [
  ['ch', 'CHANNELS', 'the channels: every position, its column and what stands there'],
  ['out', 'OUTPUTS', 'the outputs: the speakers of the format and the PA\'s zones'],
  ['ic', 'INTERCOM', 'the intercom: the M7880 panels and the headsets'],
  ['tur', 'TURRETS', 'the M7886 announcer turrets and their headsets'],
  ['perf', 'PERFORMERS', 'the performers that the AIR SPACE put in this venue, each with its frequency'],
  ['ant', 'ANTENNA', 'the antennas that the AIR SPACE put in this venue'],
  ['lbl', 'LABELS', 'the names on the set: the columns, the speakers, the zones and the gear'],
  ['arr', 'ARROWS', 'the arrows from a name that moved out of the crowd to its item'],
];

/** The localStorage key of the layers that are off. */
const KEY = 'xtm.place.layers';
/** The layers that are off. */
const off: Partial<Record<Layer, boolean>> = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();

/** Returns true when the set shows this layer. Why: the drawing of each layer asks it. */
export const shows = (layer: Layer): boolean => !off[layer];

/** Turns a layer on or off, keeps it, and lights its keys. Why: a click on a layer key. */
export function toggle(layer: Layer): void {
  if (off[layer]) delete off[layer]; else off[layer] = true;
  try { localStorage.setItem(KEY, JSON.stringify(off)); } catch {}
  document.querySelectorAll<HTMLElement>(`[data-vn-layer="${layer}"]`).forEach((key) => { key.classList.toggle('lit', shows(layer)); key.setAttribute('aria-pressed', String(shows(layer))); });
}

/** Gives the layer keys. Why: the M456 face puts them in its foot. */
export const layersHtml = (): string => `<div class="vn-layers" role="group" aria-label="What the place shows">${popOutKeyHtml()}${LAYERS.map(([layer, name, meaning]) =>
  `<button type="button" class="vn-layer${shows(layer) ? ' lit' : ''}" data-vn-layer="${layer}" aria-pressed="${shows(layer)}" title="${name}: ${meaning}. Lit while shown"><i></i><b>${name}</b></button>`).join('')}</div>`;

/**
 * The channel banks of the set: the console's 128 channels, 24 at a time (user, 2026-12-14: "at the bottom channels in
 * banks of 24 so 24 at a time can be isolated. 128 is a little much", "the placement now displays channels 1-24 … but we
 * need 25-48 and so on"). One bank shows at a time: 1-24 is the place's positions and CHANNEL 17-24; the other banks are
 * the console channels that have a source, at their spot in the patch list or in rows on the floor.
 */
export const BANK = 24;
/** The console's width (Faders.WBSps.ca CHANNELS). */
const WIDTH = 128;
/** The number of banks: 1-24 … 121-128. */
export const BANKS = Math.ceil(WIDTH / BANK);
/** The first and last channel of bank b (0-based). */
export const bankRange = (bankIndex: number): [number, number] => [bankIndex * BANK + 1, Math.min(WIDTH, (bankIndex + 1) * BANK)];
/** The localStorage key of the shown bank. */
const BANK_KEY = 'xtm.place.bank';
let bank = (() => { const saved = +(localStorage.getItem(BANK_KEY) ?? 0); return Number.isInteger(saved) && saved >= 0 && saved < BANKS ? saved : 0; })();
/** The shown bank (0-based). Why: the set draws only its channels. */
export const bankOf = (): number => bank;
/** Shows bank b, keeps it, and lights its key (one at a time). Why: a click on a bank key. */
export function setBank(bankIndex: number): void {
  if (!(bankIndex >= 0 && bankIndex < BANKS)) return;
  bank = bankIndex;
  try { localStorage.setItem(BANK_KEY, String(bankIndex)); } catch {}
  document.querySelectorAll<HTMLElement>('[data-vn-bank]').forEach((key) => { const on = +key.dataset.vnBank! === bankIndex; key.classList.toggle('lit', on); key.setAttribute('aria-pressed', String(on)); });
}
/** Gives the bank keys. Why: the M456 face puts them in its foot, right of the layers. */
export const banksHtml = (): string => `<div class="vn-banks" role="group" aria-label="Which channels the place shows">${Array.from({ length: BANKS }, (_, bankIndex) => {
  const [firstChannel, lastChannel] = bankRange(bankIndex);
  return `<button type="button" class="vn-layer vn-bank${bankIndex === bank ? ' lit' : ''}" data-vn-bank="${bankIndex}" aria-pressed="${bankIndex === bank}" title="CHANNELS ${firstChannel}-${lastChannel}: show these ${lastChannel - firstChannel + 1} channels on the set. Lit while shown"><i></i><b>${firstChannel}-${lastChannel}</b></button>`;
}).join('')}</div>`;
