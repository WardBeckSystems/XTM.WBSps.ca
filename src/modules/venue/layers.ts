/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layers that the M456 shows: four keys in its foot, left of the screw. Each key is lit while the set shows
 * what it names (if it glows it goes). This browser keeps them, one set for all places.
 *
 * Why: the user asked for it (user, 2026-12-12: "in the footer of the placement i would like buttons to turn on the
 * channels, the outputs and the intercom and the turrets").
 *
 *   CHANNELS   The positions (their columns, marks and what stands on them).
 *   OUTPUTS    The speakers of the format and the zones of the PA.
 *   INTERCOM   The M7880 line panels and the headsets (beltpacks) around the field.
 *   TURRETS    The M7886 announcer turrets, each with its headset.
 *
 * Why a separate file: the set, the faces and the intercom gear all ask if a layer shows. Used by: view.ts, set.ts,
 * faces.ts and coms-gear.ts.
 */

/** One layer. */
export type Layer = 'ch' | 'out' | 'ic' | 'tur';
/** The layers: [key, name, tooltip]. */
export const LAYERS: [Layer, string, string][] = [
  ['ch', 'CHANNELS', 'the channels: every position, its column and what stands there'],
  ['out', 'OUTPUTS', 'the outputs: the speakers of the format and the PA\'s zones'],
  ['ic', 'INTERCOM', 'the intercom: the M7880 panels and the headsets'],
  ['tur', 'TURRETS', 'the M7886 announcer turrets and their headsets'],
];

/** The localStorage key of the layers that are off. */
const KEY = 'xtm.place.layers';
/** The layers that are off. */
const off: Partial<Record<Layer, boolean>> = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();

/** Returns true when the set shows this layer. Why: the drawing of each layer asks it. */
export const shows = (l: Layer): boolean => !off[l];

/** Turns a layer on or off, keeps it, and lights its keys. Why: a click on a layer key. */
export function toggle(l: Layer): void {
  if (off[l]) delete off[l]; else off[l] = true;
  try { localStorage.setItem(KEY, JSON.stringify(off)); } catch {}
  document.querySelectorAll<HTMLElement>(`[data-vn-layer="${l}"]`).forEach((b) => { b.classList.toggle('lit', shows(l)); b.setAttribute('aria-pressed', String(shows(l))); });
}

/** Gives the four layer keys. Why: the M456 face puts them in its foot. */
export const layersHtml = (): string => `<div class="vn-layers" role="group" aria-label="What the place shows">${LAYERS.map(([k, n, t]) =>
  `<button type="button" class="vn-layer${shows(k) ? ' lit' : ''}" data-vn-layer="${k}" aria-pressed="${shows(k)}" title="${n}: ${t}. Lit while shown"><i></i><b>${n}</b></button>`).join('')}</div>`;
