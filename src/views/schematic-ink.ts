/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small SVG ink helpers of the SCHEMATIC sheets: text, lines, dots and value formats.
 *
 * Why a separate file: each sheet file draws with the same pen. One copy of the helpers keeps the sheets the same.
 * Users: schematic-mixer.ts, schematic-racks.ts, schematic-intercom.ts, schematic-routing.ts, schematic-lists.ts.
 */

/** Escapes text for SVG. */
import { tapBase } from '../core/tap-base';
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Cuts a text to n characters with an ellipsis. */
export const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** Gives an SVG text at (x, y). */
export const T = (x: number, y: number, s: string, cls = '', anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="sc-t ${cls}" text-anchor="${anchor}">${s}</text>`;
/** Gives an SVG line. */
export const L = (x1: number, y1: number, x2: number, y2: number, cls = 'sc-ink', extra = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${cls}"${extra}/>`;
/** Gives a filled dot (a joint). */
export const dot = (x: number, y: number, r = 2.6) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" class="sc-dot"/>`;
/** Gives a level in dB as text (-60 dB or less = OFF). */
export const db = (v: unknown) => (typeof v === 'number' ? (v <= -60 ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`) : '—');
/** Gives the highest value of a meter reading (a number or an array), or -120. */
export const peak = (v: unknown): number => (Array.isArray(v) ? (v.length ? Math.max(...v.map(Number)) : -120) : typeof v === 'number' ? v : -120);
/** Gives the place of v between lo and hi, 0 … 1. Why: a knob wiper is drawn at this fraction. */
export const frac = (v: number, lo: number, hi: number) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
/** The address of the TAP. Why: the EXTERNAL CONTROL bus writes the full URL. */
export const DAEMON_URL = tapBase();
/** A JSON status of a rack. */
export type J = Record<string, any>;
