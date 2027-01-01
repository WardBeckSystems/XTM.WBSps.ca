/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The live meter bridge of a console window: the cells of each bridge with their running parts (XTM (Ward-Beck XTM
 * console) issue 454). SHOW, ACTIVE and the folded window of a published console draw it; the builder draws only the
 * names (bridge-editor.ts).
 *
 * - `bridgeHtml` gives the markup of one bridge: an empty host for each cell.
 * - `mountBridges` runs after each redraw of the window. A part that already runs in a cell with the same place, part
 *   and settings **stays**: its host element is put back in place of the new empty one, so a redraw does not stop a
 *   meter or drop a held key. A cell that is gone is stopped.
 * - INPUT 1 to 4 of a bridge belongs to that bridge (`PartSource`). The pressed number is kept for each monitor in
 *   this browser (`xtm.bridge.inputs`), outside the layout: a saved console and a published link do not hold it.
 * - Each 3 seconds the first `meters` part of each of the first four bridges is reported to the Tap as the input of
 *   a page view (`bridge-1` to `bridge-4`: source, signal on, level), like the other meter views (src/app/page-input.ts).
 *   Nothing is invented: a flow that the Tap does not list is reported as `null`.
 *
 * Why a separate file: members-view.ts draws the rows; the life of the parts is one job.
 */
import { escapeMarkup } from '../../core/escape-markup';
import { tapAt } from '../../core/tap-base';
import { mountPart, type PartSource } from '../../app/bridge/bridge-parts';
import { findFlow, watchRings, type RingFlow } from '../../app/bridge/meter-feed';
import type { Bridge, BridgeCell } from './bridge-layout';
import type { Monitor } from './screen-layout';

/** Where the pressed INPUT of each monitor's bridge is kept: `{"0": 2, "1": 1}`. */
const INPUTS_KEY = 'xtm.bridge.inputs';
/** The bridges that report to the Tap: the Tap knows the views bridge-1 to bridge-4. */
const REPORTED_BRIDGES = 4;
/** The time between two reports, in milliseconds (the Tap holds a report for 10 seconds). */
const REPORT_EVERY_MILLISECONDS = 3000;
/** Under this level a flow is reported as silent, in decibels relative to full scale. */
const SILENT_BELOW_DECIBELS = -60;

/** One running part: its host element and the function that stops it. */
interface Running { host: HTMLElement; stop: () => void }
/** The running parts, by the key of their cell. */
const running = new Map<string, Running>();

/** The source of one bridge, with the function that gives it its four flows. */
interface BridgeSource extends PartSource { setInputs(inputs: string[]): void }
/** The source of each monitor's bridge. */
const sources = new Map<number, BridgeSource>();

/** Reads the pressed inputs of all monitors. */
function keptInputs(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(INPUTS_KEY) ?? '{}') as Record<string, number>; } catch { return {}; }
}

/** Gives the source of the bridge of monitor `monitorIndex` (made at the first ask). */
function sourceOf(monitorIndex: number): BridgeSource {
  let source = sources.get(monitorIndex);
  if (source) return source;
  const listeners = new Set<() => void>();
  let inputs: string[] = [];
  let chosen = Math.min(4, Math.max(1, Math.floor(Number(keptInputs()[monitorIndex]) || 1)));
  const tell = (): void => listeners.forEach((listener) => listener());
  source = {
    flow: () => inputs[chosen - 1] ?? '',
    onChange: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    inputs: () => inputs,
    chosen: () => chosen,
    choose: (input) => {
      if (input < 1 || input > 4 || input === chosen) return;
      chosen = input;
      try { localStorage.setItem(INPUTS_KEY, JSON.stringify({ ...keptInputs(), [monitorIndex]: input })); } catch { /* storage blocked: for this page only */ }
      tell();
    },
    setInputs: (next) => { if (next.join('\n') !== inputs.join('\n')) { inputs = next; tell(); } },
  };
  sources.set(monitorIndex, source);
  return source;
}

/** The four flows of a bridge: the settings of its `source` part ('' for an input with none, or with no such part). */
export function bridgeInputs(bridge: Bridge): string[] {
  const settings = bridge.cells.find((cell) => cell.part === 'source')?.settings ?? {};
  return [1, 2, 3, 4].map((input) => String(settings[`input_${input}`] ?? '').trim());
}

/** The key of a cell: its monitor, place, part and settings. A cell with the same key keeps its running part. */
const cellKey = (monitorIndex: number, cell: BridgeCell): string => `${monitorIndex}:${cell.column}:${cell.width}:${cell.part}:${JSON.stringify(cell.settings ?? {})}`;

/** The markup of one live bridge: a host for each cell, in its columns. */
export function bridgeHtml(bridge: Bridge, monitorIndex: number): string {
  return `<div class="mb-bridge mb-bridge-live" data-bridge="${monitorIndex}" role="group" aria-label="Meter bridge">${bridge.cells.map((cell) =>
    `<div class="mb-bcell" data-part="${escapeMarkup(cell.part)}" data-cell-key="${escapeMarkup(cellKey(monitorIndex, cell))}" style="grid-column:${cell.column + 1} / span ${cell.width}"></div>`).join('')}</div>`;
}

/** The layout that the reports read: the screens of the last `mountBridges`. */
let shownScreens: Monitor[] = [];
/** The last flows that the meter reader gave, for the reports. */
let lastFlows: RingFlow[] | null = null;
/** The timer of the reports (0 before the first bridge). */
let reportTimer = 0;
/** The function that stops the reports' own watch of the rings. */
let stopReportFeed: (() => void) | null = null;

/** What one bridge reports: the flow of its first `meters` part, whether signal is on, and its level. */
export function bridgeReport(bridge: Bridge, chosenFlow: string, flows: RingFlow[] | null): { source: string; state: 'null' | 'silent' | 'active'; 'level_db': number | null } | null {
  const meters = bridge.cells.find((cell) => cell.part === 'meters');
  if (!meters) return null;
  const fixed = String(meters.settings?.flow ?? '').trim();
  const wanted = !fixed || fixed.toLowerCase() === 'source' ? chosenFlow : fixed;
  const flow = findFlow(flows, wanted);
  if (!flow) return { source: '', state: 'null', 'level_db': null };
  const first = Math.max(1, Math.floor(Number(meters.settings?.channel) || 1)) - 1;
  const levels = [flow.channels[first]?.rms_db, flow.channels[first + 1]?.rms_db].filter((level): level is number => typeof level === 'number' && Number.isFinite(level));
  const loudest = levels.length ? Math.max(...levels) : -Infinity;
  const active = loudest > SILENT_BELOW_DECIBELS;
  return { source: flow.label || flow.flow_id, state: active ? 'active' : 'silent', 'level_db': active ? Math.round(loudest) : null };
}

/** Sends the report of each bridge with a meter. A Tap without the route, or from before the bridge, refuses: left alone. */
function report(): void {
  if (document.hidden || !lastFlows) return;
  shownScreens.slice(0, REPORTED_BRIDGES).forEach((monitor, monitorIndex) => {
    if (!monitor.bridge || !document.querySelector(`.mb-bridge-live[data-bridge="${monitorIndex}"]`)) return;
    const body = bridgeReport(monitor.bridge, sourceOf(monitorIndex).flow(), lastFlows);
    if (body) void fetch(`${tapAt()}/api/inputs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ view: `bridge-${monitorIndex + 1}`, ...body }) }).catch(() => {});
  });
}

/**
 * Mounts the parts of each live bridge under `root`, after a redraw. Running parts stay; parts whose cell is gone stop.
 */
export function mountBridges(root: HTMLElement, screens: Monitor[]): void {
  shownScreens = screens;
  screens.forEach((monitor, monitorIndex) => { if (monitor.bridge) sourceOf(monitorIndex).setInputs(bridgeInputs(monitor.bridge)); });
  const seen = new Set<string>();
  for (const bridgeElement of root.querySelectorAll<HTMLElement>('.mb-bridge-live')) {
    const monitorIndex = Number(bridgeElement.dataset.bridge);
    const bridge = screens[monitorIndex]?.bridge;
    for (const placeholder of bridgeElement.querySelectorAll<HTMLElement>(':scope > .mb-bcell')) {
      const key = placeholder.dataset.cellKey!;
      const cell = bridge?.cells.find((candidate) => cellKey(monitorIndex, candidate) === key);
      if (!cell || seen.has(key)) continue;
      seen.add(key);
      const kept = running.get(key);
      if (kept) { if (kept.host !== placeholder) placeholder.replaceWith(kept.host); continue; }
      running.set(key, { host: placeholder, stop: mountPart(cell.part, placeholder, { place: 'bridge', settings: cell.settings ?? {}, source: sourceOf(monitorIndex) }) });
    }
  }
  for (const [key, part] of running) if (!seen.has(key)) { part.stop(); running.delete(key); }
  const anyMeter = [...seen].some((key) => running.get(key)?.host.dataset.part === 'meters');
  if (anyMeter && !reportTimer) {
    stopReportFeed = watchRings(root, (flows) => { lastFlows = flows; });
    reportTimer = window.setInterval(report, REPORT_EVERY_MILLISECONDS);
  } else if (!anyMeter && reportTimer) {
    window.clearInterval(reportTimer); reportTimer = 0;
    stopReportFeed?.(); stopReportFeed = null;
  }
}

/** The number of parts that run now. Why: the check counts them after a redraw and after a stop. */
export const runningParts = (): number => running.size;
