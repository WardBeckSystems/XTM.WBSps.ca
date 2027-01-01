/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Every rack has an API (Application Programming Interface) card (product audit 2.1, #28): where no rack's own resolver answers (api-hover.ts), a control
 * in any view gets its card from the Tap's parameter registry (params.ts, GET /api/params).
 *
 *   1. the view's Tap modules (VIEW_MODULES, else the view's own name): the parameter whose label fits the control
 *      best (its module's words and its own: `"M470F fader CH 3"` + `"3 level"` → `FADERS 3 · LEVEL`; every number in the
 *      label must be there), with its value, range, POST + body, read-back, and its path (IS-07 / IS-12 / /api/params)
 *   2. no parameter fits: the module's card (GET /api/params?module=…: everything it can be told)
 *   3. a view with no Tap module: the control lives in the page (LOCAL). The page posts no tallies (XTM (Ward-Beck XTM console) #42); the
 *      IS-07 tallies are the Tap's own parameters
 *
 * A parameter that can be set also shows its last changes (REWINDLE, rewindle.ts): who, old → new, when.
 *
 * Lazy: a module's list is read when the pointer first rests on one of its controls (at most every 2 s), so by the
 * time the card opens (api-hover's API_MS) it is there.
 */

import { registerApiFallback, type ApiTarget } from './api-hover';
import { parameterPathOf } from '../core/parameter-of-control';
import { bodyOf, knownParameters, rangeOf, readParameters, shown, type Parameter } from './params';
// REWINDLE: the X-WBS-Client header, `Ctrl+Z`, and the last changes on the card.
import { changeLine, recentOf } from './rewindle';

/** XTM view (its `…Stage` id less "Stage") → the Tap modules (plugin names) whose parameters it shows */
const VIEW_MODULES: Record<string, string[]> = {
  faders: ['faders'], fadersRoute: ['faders'], summing: ['faders'], consoleeq: ['racks'], summingfx: ['racks'],
  coms: ['coms'], ifb: ['coms'],
  monitor: ['headphones', 'bluetooth'],
  p160: ['pods'], a566: ['a566'], matrix: ['matrix'], changeover: ['changeover'], telephone: ['telephone'], transportstream: ['transport-stream'], cinema: ['cinema'], premix: ['premix'], carts: ['carts'], distribution: ['dist'], cld: ['cld'], anc: ['anc'], ndi: ['ndi'], webrtc: ['webrtc'], mxlexplorer: ['mxl-explorer'], nmosexplorer: ['is04', 'mxl-explorer'], streamdeck: ['streamdeck'], touchpanel: ['touchpanel'], rpc: ['rpc'],
  stage: ['stage'], sprockets: ['sprockets'], ltc: ['ltc'], timing: ['ltc'], timer: ['timer'], updown: ['timer'], presence: ['signal-presence'], tcreaders: ['ltc'],
  filters: ['racks'], compressor: ['racks'], echo: ['racks'], trim: ['racks'], shuffler: ['racks'], level: ['racks'], longdelay: ['racks'], gangdelay: ['racks'], reverb: ['racks'],
  router: ['router'], routing: ['router'], receivers: ['receivers'], mxl: ['mxl'],
};

const CONTROL = 'button, input, select, textarea, [role="slider"], [role="switch"], [role="checkbox"], [role="radio"], [aria-pressed]';
/** no card: Settings is controls of the page itself, LOGIC and the IS-07 face have their own */
const OUT = '#settingsStage, #logicStage, [data-is07-skip], .api-hover';

const words = (text: string): string[] =>
  text.toUpperCase().replace(/[·:,()/\-–—_]+/g, ' ').split(/\s+/).filter(Boolean).map((word) => (word.length > 3 && word.endsWith('S') ? word.slice(0, -1) : word));
const isNumber = (word: string) => /^\d+$/.test(word);

/** The parameter whose label fits these words best: every number of the label among them, the most of its words. */
export function bestParameter(list: Parameter[], said: string): Parameter | null {
  const have = new Set(words(said));
  let best: Parameter | null = null, score = 0;
  for (const parameter of list) {
    const labelWords = words(parameter.label);
    if (labelWords.some((word) => isNumber(word) && !have.has(word))) continue;
    const hit = labelWords.filter((word) => have.has(word));
    if (!hit.some((word) => !isNumber(word))) continue;
    const matchScore = hit.length / labelWords.length + hit.length * 0.01;
    if (matchScore > score) { score = matchScore; best = parameter; }
  }
  return score >= 0.5 ? best : null;
}

const stageOf = (element: Element) => element.closest('[id$="Stage"]');

/** what the control says about itself, and its module around it */
function said(element: Element): string {
  const own = element.getAttribute('aria-label') || element.getAttribute('title') || (element.textContent ?? '').trim().slice(0, 40);
  const moduleElement = element.closest('section[aria-label], .wbs-mod[aria-label], [data-mod-label]');
  return `${moduleElement?.getAttribute('aria-label') ?? moduleElement?.getAttribute('data-mod-label') ?? ''} ${own}`;
}

function valueOf(element: Element): string {
  const pressed = element.getAttribute('aria-pressed') ?? element.getAttribute('aria-checked');
  if (pressed !== null) return pressed === 'true' ? 'ON' : pressed === 'mixed' ? 'PARTLY' : 'OFF'; // mixed: on for only some of its parts (partly-lit.ts, XTM #409)
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return element.value || '—';
  return (element.textContent ?? '').trim().slice(0, 24) || '—';
}

function parameterCard(parameter: Parameter): ApiTarget {
  const now = parameter.kind === 'action' ? null : parameter.value;
  return {
    module: parameter.module.toUpperCase(), control: parameter.label, value: shown(parameter), range: rangeOf(parameter) + (parameter.on_air ? ' · ON AIR: can take signal off air' : ''),
    method: 'POST', path: parameter.set?.path ?? '/api/params', body: parameter.set ? bodyOf(parameter, now) : { path: parameter.path, value: now },
    read: parameter.get ? `${parameter.get.path} → ${parameter.get.pointer}` : undefined, parameter: parameter.path,
    history: parameter.set && parameter.kind !== 'action' ? recentOf(parameter.path).map((change) => changeLine(change, parameter.kind === 'number' ? parameter.unit : '')) : undefined,
  };
}

registerApiFallback((element) => {
  if (!element.matches(CONTROL) || element.closest(OUT)) return null;
  const stage = stageOf(element);
  if (!stage) return null;
  const view = stage.id.replace(/Stage$/, '');
  const mods = VIEW_MODULES[view] ?? [view];
  const control = (element.getAttribute('aria-label') || element.getAttribute('title') || (element.textContent ?? '').trim() || element.tagName).slice(0, 60);
  // read (or read again) what the modules hold; the card itself uses what is here now
  let known = false;
  const list: Parameter[] = [];
  for (const moduleName of mods) {
    void readParameters(moduleName);
    const knownList = knownParameters(moduleName);
    if (knownList) { known = true; list.push(...knownList); }
  }
  // a control that names its parameter (`data-parameter`, #442) gets that one; else the guess from its words
  const named = parameterPathOf(element);
  const parameter = list.find((candidate) => candidate.path === named) ?? bestParameter(list, said(element));
  if (parameter) return parameterCard(parameter);
  if (known && list.length) {
    const moduleName = list[0].module;
    return { module: moduleName.toUpperCase(), does: `${list.length} parameters on the Tap, each an IS-07 tally and an IS-12 object`, control, value: valueOf(element),
      method: 'GET', path: `/api/params?module=${moduleName}`, read: `/api/params?module=${moduleName} (POST /api/params {"path", "value"} sets one)` };
  }
  // no Tap module behind this view: the control lives in the page alone
  return { module: view.toUpperCase(), control, value: valueOf(element), method: 'LOCAL', path: 'this page (no Tap module behind this bucket)' };
});
