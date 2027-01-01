/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tiles of the ON AIR screen: their markup and what they show now.
 *
 * Why a separate file: a tile is drawn once and then written at each answer; ../onair-view.ts has the touches, the keys
 * and the edit mode.
 */
import { escapeMarkup } from '../../core/escape-markup';
import { healthOf, motionOf, MOTION_CLASS } from '../../modules/module-behaviour';
import { readSource, warnings, type Answers, type Endpoint, type Microphones, type Tile } from './onair-state';

/** The second lights of the clock. */
const SECONDS = 60;
const ring = Array.from({ length: SECONDS }, (_, second) => {
  const angle = (second / SECONDS) * Math.PI * 2;
  return `<circle cx="${(50 + Math.sin(angle) * 46).toFixed(2)}" cy="${(50 - Math.cos(angle) * 46).toFixed(2)}" r="${second % 5 ? 1.1 : 1.8}" data-second="${second}"/>`;
}).join('');

const INSIDE: Record<Tile['kind'], (tile: Tile) => string> = {
  clock: () => `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="onair-ring">${ring}</g>
    <text class="onair-hours" x="50" y="55"></text><text class="onair-seconds" x="50" y="70"></text><text class="onair-date" x="50" y="32"></text></svg>`,
  lamp: (tile) => `<b class="onair-name">${escapeMarkup(tile.name)}</b><span class="onair-words"></span><span class="onair-time"></span>`,
  text: (tile) => `<b class="onair-name">${escapeMarkup(tile.name)}</b>`,
  warning: () => '<span class="onair-alarms" role="status" aria-live="polite"></span>',
};

/** Where a tile stands on the grid. */
export function place(element: HTMLElement, tile: Tile): void {
  element.style.gridColumn = `${tile.column + 1} / span ${tile.columns}`;
  element.style.gridRow = `${tile.row + 1} / span ${tile.rows}`;
}

/** Draws one tile. In edit mode each tile can be picked; else only one with something for a touch to do. */
export function drawTile(tile: Tile, editing: boolean, picked: boolean): HTMLElement {
  const element = document.createElement('div');
  element.className = `onair-tile onair-${tile.kind} onair-ink-${tile.ink}${picked ? ' picked' : ''}`;
  element.dataset.onairTile = tile.key;
  if (tile.kind === 'lamp') element.dataset.onairLamp = tile.key;
  element.setAttribute('aria-label', tile.name);
  if (editing || tile.kind === 'warning' || (tile.kind === 'lamp' && tile.touch !== 'nothing')) {
    element.setAttribute('role', 'button');
    element.tabIndex = 0;
  }
  element.innerHTML = INSIDE[tile.kind](tile) + (editing ? '<i class="onair-grip" data-grip title="drag to size"></i>' : '');
  place(element, tile);
  return element;
}

const write = (element: Element | null, words: string): void => { if (element && element.textContent !== words) element.textContent = words; };
const two = (value: number): string => String(value).padStart(2, '0');
/** Minutes and seconds, with hours when there are some. */
export function duration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000), hours = Math.floor(seconds / 3600);
  return `${hours ? `${hours}:` : ''}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

/** The time of this computer. */
export function paintClock(element: HTMLElement, now: Date): void {
  write(element.querySelector('.onair-hours'), `${two(now.getHours())}:${two(now.getMinutes())}`);
  write(element.querySelector('.onair-seconds'), two(now.getSeconds()));
  write(element.querySelector('.onair-date'), now.toDateString().slice(0, 10).toUpperCase());
  element.querySelectorAll<SVGCircleElement>('[data-second]').forEach((light) => light.classList.toggle('lit', Number(light.dataset.second) <= now.getSeconds()));
}

/** When each lamp was seen to come on. A lamp that was lit when the screen first saw it has no count. */
export class Timers {
  private dark = new Set<string>();
  private since = new Map<string, number>();

  note(key: string, known: boolean, lit: boolean, now: number): void {
    if (!known) { this.dark.delete(key); this.since.delete(key); return; }
    if (!lit) { this.dark.add(key); this.since.delete(key); return; }
    if (this.dark.delete(key)) this.since.set(key, now);
  }

  restart(key: string, now: number): void { if (this.since.has(key)) this.since.set(key, now); }
  shown(key: string, now: number): string { const start = this.since.get(key); return start === undefined ? '' : duration(now - start); }
}

export function paintLamp(element: HTMLElement, tile: Tile, answers: Answers, microphones: Microphones, timers: Timers): void {
  const found = readSource(tile.source, answers, microphones), now = performance.now();
  timers.note(tile.key, found.known, found.lit, now);
  element.classList.toggle('lit', found.lit);
  // a rehearsal is amber whatever colour the tile has: it must never look like ON AIR
  element.classList.toggle('onair-rehearse', !!found.rehearse);
  element.classList.toggle('health-blink', found.blink);
  element.classList.toggle('unknown', tile.source !== 'none' && !found.known);
  element.setAttribute('aria-label', `${tile.name}: ${found.rehearse ? 'REHEARSE' : found.lit ? 'ON' : found.known ? 'OFF' : 'NOT KNOWN'}`);
  write(element.querySelector('.onair-words'), tile.source === 'none' ? 'NO SOURCE' : found.words);
  write(element.querySelector('.onair-time'), timers.shown(tile.key, now));
}

/** The warning line; `acknowledged` are the words that a touch has stopped from blinking. Gives the words shown. */
export function paintWarning(element: HTMLElement, answers: Answers, asked: readonly Endpoint[], acknowledged: string): string {
  const list = warnings(answers, asked), words = list.map((alarm) => alarm.words).join('   ·   ');
  const state = { label: 'WARNING', health: 'nominal' as const, parts: list.map((alarm) => ({ label: alarm.words, health: alarm.health, motion: 'blink' as const })) };
  const motion = words === acknowledged ? '' : MOTION_CLASS[motionOf(state)];
  element.dataset.health = list.length ? healthOf(state) : '';
  element.classList.toggle('health-blink', motion === 'health-blink');
  write(element.querySelector('.onair-alarms'), words);
  return words;
}
