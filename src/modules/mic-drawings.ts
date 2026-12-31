/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the microphone drawings (the microphones/ folder): the body and pattern SVGs (Scalable Vector
 * Graphics) and the pattern renderer (microphones/render.ts).
 *
 * Why: the M470R microphone panel draws the microphone of a channel with its polar pattern. A module does not import another
 * module (docs/DOCUMENTATION.md §4). Only this file knows where the microphone drawings are.
 *
 * Used by: SUB MODULE - Faders.WBSps.ca/web/mic-panel.ts.
 */

export { renderPatterns } from '../../microphones/render';

/** The SVG (Scalable Vector Graphics) of each microphone body, by path. Why: the microphone panel finds a body by its file name (Vite loads them at build time). */
export const BODIES = import.meta.glob('../../microphones/body/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
/** The SVG of each polar pattern, by path. Why: the microphone panel lays the pattern of the microphone over its body. */
export const PATTERNS = import.meta.glob('../../microphones/pattern/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
