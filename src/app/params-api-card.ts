/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Every rack has an API card (product audit 2.1, #28): where no rack's own resolver answers (api-hover.ts), a control
 * in any view gets its card from the Tap's parameter registry (params.ts, GET /api/params).
 *
 *   1. the view's Tap modules (VIEW_MODULES, else the view's own name): the parameter whose label fits the control
 *      best (its module's words and its own: "M470F fader CH 3" + "3 level" → FADERS 3 · LEVEL; every number in the
 *      label must be there), with its value, range, POST + body, read-back, and its path (IS-07 / IS-12 / /api/params)
 *   2. no parameter fits: the module's card (GET /api/params?module=…: everything it can be told)
 *   3. a view with no Tap module: the control lives in the page (LOCAL). The page posts no tallies (XTM #42); the
 *      IS-07 tallies are the Tap's own parameters
 *
 * A parameter that can be set also shows its last changes (REWINDLE, rewindle.ts): who, old → new, when.
 *
 * Lazy: a module's list is read when the pointer first rests on one of its controls (at most every 2 s), so by the
 * time the card opens (api-hover's API_MS) it is there.
 */

import { registerApiFallback, type ApiTarget } from './api-hover';
import { bodyOf, knownParams, rangeOf, readParams, shown, type Param } from './params';
// REWINDLE: the X-WBS-Client header, Ctrl+Z, and the last changes on the card.
import { changeLine, recentOf } from './rewindle';

/** XTM view (its `…Stage` id less "Stage") → the Tap modules (plugin names) whose parameters it shows */
const VIEW_MODULES: Record<string, string[]> = {
  faders: ['faders'], fadersRoute: ['faders'], summing: ['faders'], consoleeq: ['racks'], summingfx: ['racks'],
  coms: ['coms'], ifb: ['coms'],
  monitor: ['headphones', 'bluetooth'],
  p160: ['pods'], a566: ['a566'], matrix: ['matrix'], cinema: ['cinema'], premix: ['premix'], carts: ['carts'], distribution: ['dist'], cld: ['cld'], anc: ['anc'], ndi: ['ndi'], webrtc: ['webrtc'], mxlexplorer: ['mxl-explorer'], nmosexplorer: ['is04', 'mxl-explorer'], streamdeck: ['streamdeck'], touchpanel: ['touchpanel'], rpc: ['rpc'],
  stage: ['stage'], sprockets: ['sprockets'], ltc: ['ltc'], timing: ['ltc'], timer: ['timer'], presence: ['signal-presence'],
  filters: ['racks'], compressor: ['racks'], echo: ['racks'], trim: ['racks'], shuffler: ['racks'], level: ['racks'], longdelay: ['racks'], reverb: ['racks'],
  router: ['router'], routing: ['router'], receivers: ['receivers'], mxl: ['mxl'],
};

const CONTROL = 'button, input, select, textarea, [role="slider"], [role="switch"], [role="checkbox"], [role="radio"], [aria-pressed]';
/** no card: Settings is controls of the page itself, LOGIC and the IS-07 face have their own */
const OUT = '#settingsStage, #logicStage, [data-is07-skip], .api-hover';

const words = (s: string): string[] =>
  s.toUpperCase().replace(/[·:,()/\-–—_]+/g, ' ').split(/\s+/).filter(Boolean).map((w) => (w.length > 3 && w.endsWith('S') ? w.slice(0, -1) : w));
const isNum = (w: string) => /^\d+$/.test(w);

/** The parameter whose label fits these words best: every number of the label among them, the most of its words. */
export function bestParam(list: Param[], said: string): Param | null {
  const have = new Set(words(said));
  let best: Param | null = null, score = 0;
  for (const p of list) {
    const w = words(p.label);
    if (w.some((x) => isNum(x) && !have.has(x))) continue;
    const hit = w.filter((x) => have.has(x));
    if (!hit.some((x) => !isNum(x))) continue;
    const s = hit.length / w.length + hit.length * 0.01;
    if (s > score) { score = s; best = p; }
  }
  return score >= 0.5 ? best : null;
}

const stageOf = (el: Element) => el.closest('[id$="Stage"]');

/** what the control says about itself, and its module around it */
function said(el: Element): string {
  const own = el.getAttribute('aria-label') || el.getAttribute('title') || (el.textContent ?? '').trim().slice(0, 40);
  const mod = el.closest('section[aria-label], .wbs-mod[aria-label], [data-mod-label]');
  return `${mod?.getAttribute('aria-label') ?? mod?.getAttribute('data-mod-label') ?? ''} ${own}`;
}

function valueOf(el: Element): string {
  const p = el.getAttribute('aria-pressed') ?? el.getAttribute('aria-checked');
  if (p !== null) return p === 'true' ? 'ON' : 'OFF';
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return el.value || '—';
  return (el.textContent ?? '').trim().slice(0, 24) || '—';
}

function paramCard(p: Param): ApiTarget {
  const now = p.kind === 'action' ? null : p.value;
  return {
    module: p.module.toUpperCase(), control: p.label, value: shown(p), range: rangeOf(p) + (p.on_air ? ' · ON AIR: can take signal off air' : ''),
    method: 'POST', path: p.set?.path ?? '/api/params', body: p.set ? bodyOf(p, now) : { path: p.path, value: now },
    read: p.get ? `${p.get.path} → ${p.get.pointer}` : undefined, param: p.path,
    history: p.set && p.kind !== 'action' ? recentOf(p.path).map((c) => changeLine(c, p.kind === 'number' ? p.unit : '')) : undefined,
  };
}

registerApiFallback((el) => {
  if (!el.matches(CONTROL) || el.closest(OUT)) return null;
  const stage = stageOf(el);
  if (!stage) return null;
  const view = stage.id.replace(/Stage$/, '');
  const mods = VIEW_MODULES[view] ?? [view];
  const control = (el.getAttribute('aria-label') || el.getAttribute('title') || (el.textContent ?? '').trim() || el.tagName).slice(0, 60);
  // read (or read again) what the modules hold; the card itself uses what is here now
  let known = false;
  const list: Param[] = [];
  for (const m of mods) {
    void readParams(m);
    const l = knownParams(m);
    if (l) { known = true; list.push(...l); }
  }
  const p = bestParam(list, said(el));
  if (p) return paramCard(p);
  if (known && list.length) {
    const m = list[0].module;
    return { module: m.toUpperCase(), does: `${list.length} parameters on the Tap, each an IS-07 tally and an IS-12 object`, control, value: valueOf(el),
      method: 'GET', path: `/api/params?module=${m}`, read: `/api/params?module=${m} (POST /api/params {"path", "value"} sets one)` };
  }
  // no Tap module behind this view: the control lives in the page alone
  return { module: view.toUpperCase(), control, value: valueOf(el), method: 'LOCAL', path: 'this page (no Tap module behind this view)' };
});
