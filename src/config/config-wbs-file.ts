/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Writes, downloads and reads the .WBS profile file.
 *
 * Why: the .WBS file is JSON (user, 2026-12-12: "json it is"). YAML (YAML Ain't Markup Language) put each number on its own indented line, and a
 * whole-console file was 5.1 MB of YAML for 1.8 MB of data. A separate file, because it holds the file format only.
 *
 * The format:
 * - Objects are indented, so that a person can read the file.
 * - A short value (max. LINE characters) stays on one line.
 * - A list of plain values stays on one line.
 * - A value deeper than DEPTH stays on one line.
 * - Older YAML .WBS files still import.
 *
 * Used by: src/config/config-manager.ts.
 */

import type { WbsConsoleConfig } from './config-types';

/** The lines at the top of each file. Why: a person who opens the file sees what it holds and which page reads it. */
const ABOUT = [
  'WARD-BECK SYSTEMS - CONSOLE PROFILE (.WBS): THE WHOLE CONSOLE',
  'console / ballistics / pod22 / scope: the XTM-4 meter and POD-22',
  'browser: buckets, routes (ins and outs), selectors, scribble, masking tape (and its pencil), look',
  "tap: the Audio Tap's saved state, every app (router, faders, intercom, carts, stage, buckets …)",
  'Compatible with: https://xtm.wbsps.ca/',
];

/** The max. length of a value (as compact JSON (JavaScript Object Notation)) that stays on one line. Why: short objects read better on one line. */
const LINE = 200;
/** The max. depth with indents. Below it, all stays on one line. Why: LOGIC's Blockly chains nest dozens deep. */
const DEPTH = 5;

/** True for a plain value (not an object, not a list). Why: plain values never need their own lines. */
const flat = (v: unknown): boolean => v === null || typeof v !== 'object';
/** True for a list that stays on one line: plain values, or lists of plain values. Why: number lists (levels, pairs) stay short. */
const inline = (a: unknown[]): boolean => a.every(v => flat(v) || (Array.isArray(v) && v.every(flat)));

/**
 * Writes `v` as JSON with the indent `pad`, by the format rules above.
 *
 * Why: JSON.stringify gives one line or one value on each line. The file needs a mix of the two.
 */
function write(v: unknown, pad: string): string {
  if (v === undefined || typeof v === 'function') return 'null';
  if (flat(v) || (v as { toJSON?: unknown }).toJSON) return JSON.stringify(v) ?? 'null';
  const one = JSON.stringify(v);
  if (one.length <= LINE || pad.length >= DEPTH * 2 || (Array.isArray(v) && inline(v))) return one;
  const inner = pad + '  ';
  if (Array.isArray(v)) {
    return '[\n' + v.map(x => inner + write(x, inner)).join(',\n') + '\n' + pad + ']';
  }
  const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined && typeof x !== 'function');
  return '{\n' + entries.map(([k, x]) => inner + JSON.stringify(k) + ': ' + write(x, inner)).join(',\n') + '\n' + pad + '}';
}

/** Gives the text of a .WBS file for `config`, with the ABOUT lines first. Why: the export and the save write this text. */
export function configToWbsJson(config: WbsConsoleConfig): string {
  return write({ about: ABOUT, ...config }, '') + '\n';
}

/**
 * Downloads `content` as a .WBS file (default name WBS-Console-Config-<date>.WBS).
 *
 * Why: the browser has no file system. A temporary link starts the download, and it is removed after 150 milliseconds.
 */
export function downloadWbsText(content: string, customFilename?: string): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = customFilename || `WBS-Console-Config-${dateStr}.WBS`;

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 150);
}

/**
 * Reads the text of a .WBS file (JSON, or the older YAML) into a profile. Throws when the text is not a profile.
 *
 * Why: the import must accept old and new files, and must stop a file that has no meter sections. The YAML reader (45 kilobytes)
 * loads only for an older file: it was in the launch JS of every page (#157).
 */
export async function parseWbsText(text: string): Promise<WbsConsoleConfig> {
  const t = text.replace(/^﻿/, '').trimStart();
  const loaded: unknown = t.startsWith('{') ? JSON.parse(t) : (await import('js-yaml')).load(t);
  if (!loaded || typeof loaded !== 'object') {
    throw new Error('Invalid .WBS configuration file format.');
  }
  const c = loaded as Partial<WbsConsoleConfig> & { about?: unknown };
  if (!c.console && !c.ballistics && !c.scope) {
    throw new Error('Unrecognized WBS configuration structure: missing console, ballistics, or scope blocks.');
  }
  delete c.about;
  return c as WbsConsoleConfig;
}
