/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * TOUCH THE CONTROL: the operator touches a control on any face, and the caller gets its parameter.
 *
 * Why: the long lists of parameters are slow, and the operator knows the control by where it is (XTM (Ward-Beck XTM
 * console) #442). While picking, a clear shield lies over the racks, below the footer and its menus. It takes the
 * press and finds what is under it, so the source never moves and nothing is sent. The footer still works, and a key
 * that only turns a page (`data-view-key`, a bank or a view key of the CHANNELS module) is passed on, so the operator
 * can go to the control. A control that is not sure, or of the wrong kind, says why and the picking goes on.
 * It ends on a pick, on Escape, on a touch of a free place of the own controls, or after 60 seconds.
 *
 * Used by: src/views/own-controls-view.ts.
 */
import type { Parameter } from './params';
import { readParameters } from './params';
import { rackTargetOf } from './api-hover';
import { footLine } from './foot-line';
import { announce } from './announce';
import { findParameter, parameterPathOf, type ControlCall } from '../core/parameter-of-control';
import { whyNot, type ControlRange, type PlaceKind } from '../core/own-controls';

/** What the caller asks for. */
export interface ControlPickOptions {
  /** The kinds the caller takes: numbers and choices (a knob), or switches and actions (a key). */
  kinds: Parameter['kind'][];
  /** What the foot line says while picking. */
  words: string;
  /** Called with the picked parameter, and the range of its face where the face has one. The picking has ended. */
  picked: (found: { parameter: Parameter; range?: ControlRange }) => void;
  /** Called when the picking ends, picked or not. */
  ended?: () => void;
}

/** The picking ends by itself after this time, in milliseconds. */
const PICK_MILLISECONDS = 60_000;
/** A key that only turns a page: its press is passed on. */
const PAGE_KEY = '[data-view-key], [data-rack-to], [data-bank-key]';
/** What can be a control. */
const CONTROL = 'input, select, button, [role="button"], [role="slider"], [role="switch"], [data-parameter]';

/** Ends the picking that is on, if one is. */
let endNow: (() => void) | null = null;

/** Says whether a pick is on. */
export const pickingControl = (): boolean => endNow !== null;
/** Ends the pick that is on. */
export function endControlPick(): void { endNow?.(); }

/** Gives the call of a control's card, when its rack has one that sets something. */
function callOf(control: Element): ControlCall | null {
  const target = rackTargetOf(control) as (ReturnType<typeof rackTargetOf> & { range_limits?: ControlRange }) | null;
  return target && target.method === 'POST' ? { path: target.path, body: target.body ?? null, ...(target.range_limits ? { range_limits: target.range_limits } : {}) } : null;
}

/** Gives the control under a point, below the shield: the first element there that is, or is in, a control. */
function controlAt(shield: HTMLElement, horizontal: number, vertical: number): Element | null {
  for (const element of document.elementsFromPoint(horizontal, vertical)) {
    if (element === shield) continue;
    const control = element.closest(CONTROL);
    if (control) return control;
  }
  return null;
}

/** Starts the picking. A pick that is on ends first. */
export function pickControl(options: ControlPickOptions): void {
  endNow?.();
  const place: PlaceKind = options.kinds.includes('number') ? 'knobs' : 'keys';
  const racks = document.querySelector<HTMLElement>('.meter-stack') ?? document.body;
  const shield = document.createElement('div');
  shield.className = 'control-pick-shield';
  shield.setAttribute('aria-hidden', 'true');
  const lay = () => { const box = racks.getBoundingClientRect(); Object.assign(shield.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` }); };
  const say = (text: string) => { footLine(text, { milliseconds: PICK_MILLISECONDS, key: { lettering: 'END', name: 'End the picking of a control', press: () => endNow?.() } }); announce(text); };
  let busy = false;

  /** Tries a control: sure and of the right kind, it is picked; else the reason is said and the picking goes on. */
  const tryControl = async (control: Element): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      const found = await findParameter(parameterPathOf(control), callOf(control), (module) => readParameters(module));
      if (endNow !== end) return;
      if (!found.sure) { say(`${found.reason}. ${options.words}`); return; }
      const why = whyNot(place, found.parameter, found.range ?? null);
      if (why) { say(`${found.parameter.label}: ${why}. ${options.words}`); return; }
      end();
      options.picked({ parameter: found.parameter, ...(found.range ? { range: found.range } : {}) });
    } finally { busy = false; }
  };
  const pressed = (pointerEvent: PointerEvent) => {
    pointerEvent.preventDefault();
    pointerEvent.stopPropagation();
    const control = controlAt(shield, pointerEvent.clientX, pointerEvent.clientY);
    if (!control) { say(`No control there. ${options.words}`); return; }
    // a free place of the own controls: the picking ends there, and the place gets its press
    if (control.closest('[data-own-place]')) { end(); (control as HTMLElement).click(); return; }
    if (control.closest(PAGE_KEY)) { (control.closest(PAGE_KEY) as HTMLElement).click(); requestAnimationFrame(lay); return; }
    void tryControl(control);
  };
  const keyed = (keyEvent: KeyboardEvent) => {
    if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); keyEvent.stopPropagation(); end(); return; }
    if (keyEvent.key === 'Tab') return;
    const focused = document.activeElement;
    if (!focused || !racks.contains(focused)) return;
    // the focused control is picked, never worked: the arrows do nothing while picking
    keyEvent.preventDefault();
    keyEvent.stopImmediatePropagation();
    if (keyEvent.type === 'keydown' && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) {
      if (focused.closest('[data-own-place]')) { end(); return; }
      void tryControl(focused.closest(CONTROL) ?? focused);
    }
  };
  const timer = window.setTimeout(() => { say('The picking of a control ended: no control was touched'); end(); }, PICK_MILLISECONDS);
  function end(): void {
    if (endNow !== end) return;
    endNow = null;
    window.clearTimeout(timer);
    shield.remove();
    window.removeEventListener('resize', lay);
    for (const eventName of ['keydown', 'keyup', 'keypress'] as const) window.removeEventListener(eventName, keyed, true);
    document.documentElement.classList.remove('xtm-control-pick');
    options.ended?.();
  }
  endNow = end;
  lay();
  shield.addEventListener('pointerdown', pressed);
  for (const eventName of ['click', 'dblclick', 'contextmenu', 'wheel'] as const) shield.addEventListener(eventName, (pageEvent) => { pageEvent.preventDefault(); pageEvent.stopPropagation(); }, { passive: false });
  window.addEventListener('resize', lay);
  for (const eventName of ['keydown', 'keyup', 'keypress'] as const) window.addEventListener(eventName, keyed, true);
  document.body.appendChild(shield);
  document.documentElement.classList.add('xtm-control-pick');
  say(options.words);
}
