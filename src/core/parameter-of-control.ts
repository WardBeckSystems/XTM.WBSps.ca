/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Says which parameter of the Audio Tap's registry a control on a face is.
 *
 * Why: a face does not say which parameter a control is, and a guess from its words must never bind a control (XTM
 * (Ward-Beck XTM console) #442: the words of auxiliary send 1 of channel 3 fit `FADERS 1 · AUX 1 · PRE`). So a control is sure in
 * two ways only: it, or a parent, carries `data-parameter="faders/3/pan"`; or the card of its rack names a call that
 * exactly one `set` template of the registry fits. Anything else gives candidates and a reason, never a binding.
 * The functions that need no page are pure, so tools/check-parameter-of-control.mjs runs them without a browser.
 *
 * Used by: src/app/control-pick.ts (the pick of OWN CONTROLS), src/app/params-api-card.ts (the card, before its guess).
 */
import type { Parameter } from '../app/params';
import type { ControlRange } from './own-controls';

/** What was found for a control: one sure parameter, or candidates with the reason why none is sure. */
export type FoundControl =
  | { sure: true; parameter: Parameter; range?: ControlRange }
  | { sure: false; candidates: Parameter[]; reason: string };

/** A call that sets something: the POST path and its body, as the card of a rack has them. */
export interface ControlCall { path: string; body?: Record<string, unknown> | null; range_limits?: ControlRange }

/** The registry, read for one module ('' for all). The page gives readParameters of src/app/params.ts. */
export type ReadRegistry = (module: string) => Promise<Parameter[] | null>;

/** Gives the path that a control names: `data-parameter` on it or on a parent, else null. */
export function parameterPathOf(element: Element): string | null {
  return element.closest('[data-parameter]')?.getAttribute('data-parameter') || null;
}

/** Says whether a body fits a `set` template: the same keys and values, with any value in the place of `$v`. */
function fitsTemplate(template: unknown, body: unknown): boolean {
  if (template === '$v') return body !== undefined;
  if (template === null || typeof template !== 'object') return template === body;
  if (body === null || typeof body !== 'object' || Array.isArray(template) !== Array.isArray(body)) return false;
  const templateKeys = Object.keys(template), bodyKeys = Object.keys(body as object);
  return templateKeys.length === bodyKeys.length && templateKeys.every((key) => key in (body as object) && fitsTemplate((template as Record<string, unknown>)[key], (body as Record<string, unknown>)[key]));
}

/** Gives the parameters whose `set` template a call fits: the same POST path and a body of the same shape. */
export function parametersOfCall(list: readonly Parameter[], call: ControlCall): Parameter[] {
  return list.filter((parameter) => {
    if (!parameter.set || parameter.set.path !== call.path) return false;
    try { return fitsTemplate(JSON.parse(parameter.set.body.replace(/\$v/g, '"$v"')), call.body ?? {}); } catch { return false; }
  });
}

/**
 * Finds the parameter of a control from what the face says: its named path, else the call of its card.
 * `named`: the `data-parameter` path, or null. `call`: the POST of the card of its rack, or null.
 */
export async function findParameter(named: string | null, call: ControlCall | null, read: ReadRegistry): Promise<FoundControl> {
  const all = (await read('')) ?? null;
  if (!all) return { sure: false, candidates: [], reason: 'This Audio Tap has no list of parameters' };
  if (named) {
    const parameter = all.find((entry) => entry.path === named);
    return parameter ? { sure: true, parameter, ...(call?.range_limits ? { range: call.range_limits } : {}) } : { sure: false, candidates: [], reason: `The Audio Tap does not have ${named}` };
  }
  if (!call) return { sure: false, candidates: [], reason: 'This control does not name its parameter' };
  const fitting = parametersOfCall(all, call);
  if (fitting.length === 1) return { sure: true, parameter: fitting[0], ...(call.range_limits ? { range: call.range_limits } : {}) };
  return { sure: false, candidates: fitting, reason: fitting.length ? 'More than one parameter fits this control' : 'No parameter fits this control' };
}
