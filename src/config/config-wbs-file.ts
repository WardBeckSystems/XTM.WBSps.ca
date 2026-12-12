/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The .WBS profile file: JSON (user, 2026-12-12: "json it is"). YAML put every number on its own indented line —
 * a whole-console file was 5.1 MB of YAML for 1.8 MB of data. Objects are indented so the file reads; anything short
 * (up to LINE characters), any list of plain values, and anything deeper than DEPTH stays on one line. Older YAML .WBS files still import.
 */

import * as yaml from 'js-yaml';
import type { WbsConsoleConfig } from './config-types';

const ABOUT = [
  'WARD-BECK SYSTEMS - CONSOLE PROFILE (.WBS): THE WHOLE CONSOLE',
  'console / ballistics / pod22 / scope: the XTM-4 meter and POD-22',
  'browser: racks, routes (ins and outs), selectors, scribble, masking tape (and its pencil), look',
  "tap: the Audio Tap's saved state, every app (router, faders, intercom, carts, stage, racks …)",
  'Compatible with: https://xtm.wbsps.ca/',
];

/** Values this short (as compact JSON) stay on one line. */
const LINE = 200;
/** Deeper than this, everything stays on one line (LOGIC's Blockly chains nest dozens deep). */
const DEPTH = 5;

const flat = (v: unknown): boolean => v === null || typeof v !== 'object';
/** A list kept on one line: plain values, or lists of plain values. */
const inline = (a: unknown[]): boolean => a.every(v => flat(v) || (Array.isArray(v) && v.every(flat)));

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

export function configToWbsJson(config: WbsConsoleConfig): string {
  return write({ about: ABOUT, ...config }, '') + '\n';
}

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

/** A .WBS file: JSON, or the older YAML. */
export function parseWbsText(text: string): WbsConsoleConfig {
  const t = text.replace(/^﻿/, '').trimStart();
  const loaded: unknown = t.startsWith('{') ? JSON.parse(t) : yaml.load(t);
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
