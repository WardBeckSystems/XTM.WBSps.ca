/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TONE OFF key of the footer (XTM (Ward-Beck XTM console) issue 403): one press takes line-up tone off every
 * path of the console. The generators keep running: other users keep their tone.
 *
 * - The Audio Tap finds the tone (FADERS `rust/src/tone.rs`). The key asks GET /api/faders/tone once a second while
 *   the page shows: `{on_console, channels, groups, left, looked}`.
 * - The key is lit while a press would change something, or while tone is left on an INTERCOM talk.
 * - A press sends POST /api/faders {"tone_off": true}. It takes one press, also ON AIR: it only turns things off.
 *   The foot line then says what was closed (each channel and sub-group by its number), or "NO TONE".
 * - The key is made when the Tap first answers, not at launch. An older Tap answers 404: no key. No Tap: the key is
 *   disabled.
 *
 * Why a separate file: the key is one job. Used by: src/app.ts (the footer, beside CHANGES).
 */
import { tapBase } from '../core/tap-base';
import { footLine } from './foot-line';
import '../../css/components/tone-off-key.css';

/** What GET /api/faders/tone gives. */
export interface ToneAnswer {
  /** A press would change something, or something is left. */
  on_console: boolean;
  /** The channels that a press closes (their channel ON key goes off). */
  channels: number[];
  /** The sub-groups whose input or INSERT a press takes off. */
  groups: number[];
  /** What carries tone and is not changed (an INTERCOM talk on an auxiliary bus). */
  left: string[];
  /** The Tap has looked at least once. */
  looked: boolean;
}

/** What the key shows. */
export interface ToneKeyLook {
  lit: boolean;
  disabled: boolean;
  title: string;
}

/** The time between two asks, in milliseconds. */
const ASK_MILLISECONDS = 1000;
/** The time between two asks of a Tap that does not have the route, in milliseconds. */
const OLDER_TAP_MILLISECONDS = 30_000;

/** Gives the whole numbers of a list (anything else is left out). */
function numbers(list: unknown): number[] {
  return Array.isArray(list) ? list.filter((entry): entry is number => Number.isInteger(entry)) : [];
}

/**
 * Reads the answer of GET /api/faders/tone. Null: not an answer of that route.
 * Why: the key never trusts the shape of an answer.
 */
export function parseTone(value: unknown): ToneAnswer | null {
  if (typeof value !== 'object' || value === null) return null;
  const answer = value as Record<string, unknown>;
  if (typeof answer.on_console !== 'boolean') return null;
  const left = Array.isArray(answer.left) ? answer.left.filter((entry): entry is string => typeof entry === 'string') : [];
  return { on_console: answer.on_console, channels: numbers(answer.channels), groups: numbers(answer.groups), left, looked: answer.looked === true };
}

/** Gives the names of what a press closes: each channel, then each sub-group, with its number. */
function closedNames(answer: ToneAnswer): string {
  return [...answer.channels.map((channel) => `CH ${channel}`), ...answer.groups.map((group) => `SUB ${group}`)].join(', ');
}

/**
 * Gives the sentence of a press, from what the Tap said just before it: what was closed, what is left, or NO TONE.
 * Why: the operator must read what the one key did, and a screen reader must say it.
 */
export function pressWords(answer: ToneAnswer | null): string {
  if (!answer) return 'TONE OFF: NO TAP';
  const closed = closedNames(answer);
  const left = answer.left.length ? `STILL TONE ON ${answer.left.join(', ')}` : '';
  if (!closed) return left || 'NO TONE';
  return left ? `TONE OFF: ${closed}. ${left}` : `TONE OFF: ${closed}`;
}

/**
 * Gives the look of the key for an answer (null: the Tap does not answer).
 * Why: one place decides lit, disabled and the tooltip.
 */
export function keyLook(answer: ToneAnswer | null): ToneKeyLook {
  if (!answer) return { lit: false, disabled: true, title: 'NO TAP: start the Ward-Beck Audio Tap to take tone off' };
  if (!answer.looked) return { lit: false, disabled: false, title: 'TONE OFF: the Audio Tap has not looked for tone yet' };
  const closed = closedNames(answer);
  const left = answer.left.length ? ` Tone stays on ${answer.left.join(', ')}: close it there.` : '';
  if (!closed) return { lit: answer.on_console, disabled: false, title: `TONE OFF: no channel carries tone.${left}` };
  return { lit: true, disabled: false, title: `TONE OFF: one press closes ${closed}. The generators keep running.${left}` };
}

/** Asks the Tap. Gives the answer, 'older' for a Tap without the route, or null when no Tap answers. */
async function ask(): Promise<ToneAnswer | 'older' | null> {
  try {
    const response = await fetch(`${tapBase()}/api/faders/tone`, { cache: 'no-store' });
    if (response.status === 404) return 'older';
    return response.ok ? parseTone(await response.json()) : null;
  } catch {
    return null;
  }
}

/** Sends the press. True: the Tap took it. */
async function sendToneOff(): Promise<boolean> {
  try {
    const response = await fetch(`${tapBase()}/api/faders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tone_off: true }) });
    return response.ok;
  } catch {
    return false;
  }
}

/** Makes the key in `host`. */
function makeKey(host: HTMLElement): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'recent-changes-key tone-off-key';
  button.id = 'btnToneOff';
  button.textContent = 'TONE OFF';
  button.setAttribute('aria-label', 'Tone off: close every channel that carries line-up tone');
  host.append(button);
  return button;
}

/** Draws `look` on the key. */
function paint(button: HTMLButtonElement, look: ToneKeyLook): void {
  button.disabled = look.disabled;
  button.classList.toggle('active', look.lit);
  button.title = look.title;
}

/**
 * Puts the TONE OFF key in `host` (the footer, beside CHANGES) when the Tap first answers, and keeps it true.
 * Why: one key for the whole console, in a place that every view has.
 */
export function mountToneOffKey(host: HTMLElement | null): void {
  if (!host || host.querySelector('.tone-off-key')) return;
  let button: HTMLButtonElement | null = null;
  let last: ToneAnswer | null = null;
  const press = async (): Promise<void> => {
    // Ask first: the sentence names what this press closes.
    const before = await ask();
    last = before === 'older' ? null : before;
    const taken = last !== null && (await sendToneOff());
    footLine(taken ? pressWords(last) : 'TONE OFF: NO TAP', { onAir: taken && closedNames(last!) !== '' });
    void round();
  };
  const round = async (): Promise<number> => {
    if (document.hidden) return ASK_MILLISECONDS;
    const answer = await ask();
    if (answer === 'older') {
      button?.remove();
      button = null;
      return OLDER_TAP_MILLISECONDS;
    }
    // The key is made on the first answer: a page with no Tap, and the launch, have no key.
    if (answer && !button) {
      button = makeKey(host);
      button.addEventListener('click', () => void press());
    }
    last = answer;
    if (button) paint(button, keyLook(answer));
    return ASK_MILLISECONDS;
  };
  const loop = async (): Promise<void> => {
    const wait = await round();
    setTimeout(() => void loop(), wait);
  };
  void loop();
}
