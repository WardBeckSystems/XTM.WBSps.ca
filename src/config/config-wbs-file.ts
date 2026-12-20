/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Writes, downloads and reads the .WBS profile file.
 *
 * Why: the .WBS file is JSON (user, 2026-12-12: "json it is"). YAML (YAML Ain't Markup Language) put each number on its own indented line, and a
 * whole-console file was 5.1 MB of YAML for 1.8 MB of data. A separate file, because it holds the file format only.
 *
 * The format:
 * - Objects are indented, so that a person can read the file.
 * - A short value (at most LINE characters) stays on one line.
 * - A list of plain values stays on one line.
 * - A value deeper than DEPTH stays on one line.
 * - Older YAML .WBS files still import.
 *
 * Used by: src/config/config-manager.ts.
 */

import type { WbsConsoleConfiguration } from './config-types';

/** The lines at the top of each file. Why: a person who opens the file sees what it holds and which page reads it. */
const ABOUT = [
  'WARD-BECK SYSTEMS - CONSOLE PROFILE (.WBS): THE WHOLE CONSOLE',
  'console / ballistics / pod22 / scope: the XTM-4 meter and POD-22',
  'browser: buckets, routes (ins and outs), selectors, scribble, masking tape (and its pencil), look',
  "tap: the Audio Tap's saved state, every app (router, faders, intercom, carts, stage, buckets …)",
  'Compatible with: https://xtm.wbsps.ca/',
];

/** The greatest length of a value (as compact JSON (JavaScript Object Notation)) that stays on one line. Why: short objects read better on one line. */
const LINE = 200;
/** The greatest depth with indents. Below it, all stays on one line. Why: LOGIC's Blockly chains nest dozens deep. */
const DEPTH = 5;

/** True for a plain value (not an object, not a list). Why: plain values never need their own lines. */
const flat = (value: unknown): boolean => value === null || typeof value !== 'object';
/** True for a list that stays on one line: plain values, or lists of plain values. Why: number lists (levels, pairs) stay short. */
const inline = (list: unknown[]): boolean => list.every(value => flat(value) || (Array.isArray(value) && value.every(flat)));

/**
 * Writes `v` as JSON with the indent `pad`, by the format rules above.
 *
 * Why: JSON.stringify gives one line or one value on each line. The file needs a mix of the two.
 */
function write(value: unknown, pad: string): string {
  if (value === undefined || typeof value === 'function') return 'null';
  if (flat(value) || (value as { toJSON?: unknown }).toJSON) return JSON.stringify(value) ?? 'null';
  const one = JSON.stringify(value);
  if (one.length <= LINE || pad.length >= DEPTH * 2 || (Array.isArray(value) && inline(value))) return one;
  const inner = pad + '  ';
  if (Array.isArray(value)) {
    return '[\n' + value.map(item => inner + write(item, inner)).join(',\n') + '\n' + pad + ']';
  }
  const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined && typeof item !== 'function');
  return '{\n' + entries.map(([key, item]) => inner + JSON.stringify(key) + ': ' + write(item, inner)).join(',\n') + '\n' + pad + '}';
}

/** Gives the text of a .WBS file for `config`, with the ABOUT lines first. Why: the export and the save write this text. */
export function configurationToWbsJson(configuration: WbsConsoleConfiguration): string {
  return write({ about: ABOUT, ...configuration }, '') + '\n';
}

/**
 * Downloads `content` as a .WBS file (default name WBS-Console-Config-<date>.WBS).
 *
 * Why: the browser has no file system. A temporary link starts the download, and it is removed after 150 milliseconds.
 */
export function downloadWbsText(content: string, customFilename?: string): void {
  const dateText = new Date().toISOString().slice(0, 10);
  const filename = customFilename || `WBS-Console-Config-${dateText}.WBS`;

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 150);
}

/**
 * Reads the text of a .WBS file (JSON, or the older YAML) into a profile. Throws when the text is not a profile.
 *
 * Why: the import must accept old and new files, and must stop a file that has no meter sections. The YAML reader (45 kilobytes)
 * loads only for an older file: it was in the launch JS of every page (#157).
 */
export async function parseWbsText(text: string): Promise<WbsConsoleConfiguration> {
  const trimmed = text.replace(/^﻿/, '').trimStart();
  const loaded: unknown = trimmed.startsWith('{') ? JSON.parse(trimmed) : (await import('js-yaml')).load(trimmed);
  if (!loaded || typeof loaded !== 'object') {
    throw new Error('Invalid .WBS configuration file format.');
  }
  const candidate = loaded as Partial<WbsConsoleConfiguration> & { about?: unknown };
  if (!candidate.console && !candidate.ballistics && !candidate.scope) {
    throw new Error('Unrecognized WBS configuration structure: missing console, ballistics, or scope blocks.');
  }
  delete candidate.about;
  return candidate as WbsConsoleConfiguration;
}
