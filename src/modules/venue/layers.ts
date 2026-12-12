/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the M456 shows (user, 2026-12-12: "in the footer of the placement i would like buttons to turn on the channels,
 * the outputs and the intercom and the turrets"): four keys in its foot, left of the screw, each lit while what it
 * names is drawn on the set (if it glows it goes). Kept in this browser, one set for every place.
 *
 *   CHANNELS   the positions (their columns, marks and what stands on them)
 *   OUTPUTS    the speakers of the format and the PA's zones
 *   INTERCOM   the M7880 line panels and the headsets (beltpacks) round the field
 *   TURRETS    the M7886 announcer turrets, each with its headset
 */

export type Layer = 'ch' | 'out' | 'ic' | 'tur';
export const LAYERS: [Layer, string, string][] = [
  ['ch', 'CHANNELS', 'the channels: every position, its column and what stands there'],
  ['out', 'OUTPUTS', 'the outputs: the speakers of the format and the PA\'s zones'],
  ['ic', 'INTERCOM', 'the intercom: the M7880 panels and the headsets'],
  ['tur', 'TURRETS', 'the M7886 announcer turrets and their headsets'],
];

const KEY = 'xtm.place.layers';
const off: Partial<Record<Layer, boolean>> = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();

/** is this layer drawn */
export const shows = (l: Layer): boolean => !off[l];

export function toggle(l: Layer): void {
  if (off[l]) delete off[l]; else off[l] = true;
  try { localStorage.setItem(KEY, JSON.stringify(off)); } catch {}
  document.querySelectorAll<HTMLElement>(`[data-vn-layer="${l}"]`).forEach((b) => { b.classList.toggle('lit', shows(l)); b.setAttribute('aria-pressed', String(shows(l))); });
}

export const layersHtml = (): string => `<div class="vn-layers" role="group" aria-label="What the place shows">${LAYERS.map(([k, n, t]) =>
  `<button type="button" class="vn-layer${shows(k) ? ' lit' : ''}" data-vn-layer="${k}" aria-pressed="${shows(k)}" title="${n}: ${t}. Lit while shown"><i></i><b>${n}</b></button>`).join('')}</div>`;
