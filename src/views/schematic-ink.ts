/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small SVG ink helpers of the SCHEMATIC sheets: text, lines, dots and value formats.
 *
 * Why a separate file: each sheet file draws with the same pen. One copy of the helpers keeps the sheets the same.
 * Users: schematic-mixer.ts, schematic-racks.ts, schematic-intercom.ts, schematic-routing.ts, schematic-lists.ts.
 */

/** Escapes text for SVG (Scalable Vector Graphics). */
import { tapBase } from '../core/tap-base';
export const escapeText = (text: unknown) => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** Cuts a text to n characters with an ellipsis. */
export const cut = (text: string, maximumLength: number) => (text.length > maximumLength ? `${text.slice(0, maximumLength - 1)}…` : text);
/** Gives an SVG text at (x, y). */
export const svgText = (left: number, top: number, text: string, className = '', anchor = 'start') => `<text x="${left.toFixed(1)}" y="${top.toFixed(1)}" class="sc-t ${className}" text-anchor="${anchor}">${text}</text>`;
/** Gives an SVG line. */
export const inkLine = (fromLeft: number, fromTop: number, toLeft: number, toTop: number, className = 'sc-ink', extra = '') => `<line x1="${fromLeft.toFixed(1)}" y1="${fromTop.toFixed(1)}" x2="${toLeft.toFixed(1)}" y2="${toTop.toFixed(1)}" class="${className}"${extra}/>`;
/** Gives a filled dot (a joint). */
export const dot = (left: number, top: number, radius = 2.6) => `<circle cx="${left.toFixed(1)}" cy="${top.toFixed(1)}" r="${radius}" class="sc-dot"/>`;
/** Gives a level in decibels as text (-60 decibels or less = OFF). */
export const decibelText = (value: unknown) => (typeof value === 'number' ? (value <= -60 ? 'OFF' : `${value > 0 ? '+' : ''}${value.toFixed(1)} dB`) : '—');
/** Gives the highest value of a meter reading (a number or an array), or -120. */
export const peak = (value: unknown): number => (Array.isArray(value) ? (value.length ? Math.max(...value.map(Number)) : -120) : typeof value === 'number' ? value : -120);
/** Gives the place of v between low and high, 0 … 1. Why: a knob wiper is drawn at this fraction. */
export const fraction = (value: number, low: number, high: number) => Math.max(0, Math.min(1, (value - low) / (high - low)));
/** The address of the TAP. Why: the EXTERNAL CONTROL bus writes the full URL (Uniform Resource Locator). */
export const DAEMON_URL = tapBase();
/** A JSON (JavaScript Object Notation) status of a rack. */
export type JsonObject = Record<string, any>;
