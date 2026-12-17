#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-patch-in-place.mjs: checks that src/modules/patch-in-place.ts updates a live module in place (#43).
 *
 *   values     a lit key, a level, a label: written into the live elements, no element added or removed
 *   kept       classes, style properties and attributes that other code set on the live module stay
 *   input      a changed value attribute also sets the input's value
 *   shape      an element that comes or goes, a <select> that changes, or live children that differ: returns false
 *   mutations  a change of values only makes no childList record of elements (bay-fit.ts does not fit again)
 *   same rack  patchRack with the HTML it drew last does nothing; a change, or a module that other code took out, draws
 *   foot title a module drawn again keeps its name at the foot on both sides of the screw; a new name is measured again (#163)
 *
 * Why: before #43, a rack replaced a whole module for each lit key. This file proves that the update writes only
 * values and keeps the elements. Runs patch-in-place.ts in jsdom.
 *
 * Usage: node tools/check-patch-in-place.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
for (const k of ['document', 'Node', 'HTMLElement', 'HTMLInputElement', 'MutationObserver']) globalThis[k] = dom.window[k];

const out = await build({ input: 'src/modules/patch-in-place.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { updateInPlace } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Parses one element. */
const parse = (h) => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstElementChild; };
/** Puts a module on the page, as patchRack drew it, and gives it. */
const mount = (h) => { document.body.innerHTML = h; return document.body.firstElementChild; };

const A = '<section class="wbs-mod mf" data-mf-mod="3" style="--pos:0.5"><button class="mf-key" data-mf-key="on" aria-pressed="false">ON</button><span class="mf-name">VOX</span><input data-mf="lvl" value="0.5"><i class="strip-bars"></i></section>';
const B = '<section class="wbs-mod mf" data-mf-mod="3" style="--pos:0.7"><button class="mf-key lit" data-mf-key="on" aria-pressed="true">ON</button><span class="mf-name">GTR</span><input data-mf="lvl" value="0.7"><i class="strip-bars"></i></section>';

// values: written in place, the same elements
{
  const live = mount(A);
  live.classList.add('rack-w2'); live.style.setProperty('--strip-vu-w', '9px'); live.setAttribute('data-vu-w', '20');
  const key = live.querySelector('button'), bars = live.querySelector('.strip-bars');
  key.classList.add('ir-holding'); bars.appendChild(document.createElement('b')); // a meter that bound its bars
  const input = live.querySelector('input'); input.value = '0.1'; // a user drag left its value
  const recs = [];
  const mo = new MutationObserver((r) => recs.push(...r)); mo.observe(document.body, { childList: true, subtree: true });
  const ok = updateInPlace(live, parse(A), parse(B));
  recs.push(...mo.takeRecords()); mo.disconnect();
  check(ok, 'values: updateInPlace returned false for a change of values only');
  check(document.body.firstElementChild === live && live.querySelector('button') === key, 'values: an element was replaced');
  check(key.classList.contains('lit') && key.getAttribute('aria-pressed') === 'true', 'values: the key is not lit');
  check(live.querySelector('.mf-name').textContent === 'GTR', 'values: the label text did not change');
  check(live.style.getPropertyValue('--pos') === '0.7', 'values: the style property --pos did not change');
  check(input.value === '0.7', `values: the input value is ${input.value}, not 0.7`);
  // kept
  check(live.classList.contains('rack-w2') && key.classList.contains('ir-holding'), 'kept: a class that other code added was removed');
  check(live.style.getPropertyValue('--strip-vu-w') === '9px', 'kept: a style property that other code set was removed');
  check(live.getAttribute('data-vu-w') === '20', 'kept: an attribute that other code set was removed');
  check(bars.childElementCount === 1, 'kept: the bound meter lost its elements');
  // mutations
  check(!recs.some((r) => [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1)), 'mutations: an element was added or removed');
  check(recs.some((r) => r.addedNodes.length), 'mutations: the new label text made no childList record (tape-fit.ts would not fit it)');
}

// a class taken off
{
  const live = mount(B);
  check(updateInPlace(live, parse(B), parse(A)) && !live.querySelector('button').classList.contains('lit'), 'values: lit was not taken off');
}

// shape: returns false
{
  const C = A.replace('<i class="strip-bars"></i>', '');
  check(!updateInPlace(mount(A), parse(A), parse(C)), 'shape: an element that goes was not refused');
  const S1 = '<div class="m"><select><option>a</option></select></div>', S2 = '<div class="m"><select><option>b</option></select></div>';
  check(!updateInPlace(mount(S1), parse(S1), parse(S2)), 'shape: a <select> change was not refused');
  // a dot screen after the label (other code added it): a write there is refused
  const live = mount(A);
  live.querySelector('.mf-name').after(document.createElement('canvas'));
  check(!updateInPlace(live, parse(A), parse(B)), 'shape: live children unlike the old drawing were not refused');
  check(!updateInPlace(mount(A), parse(A), parse(A.replace(/section/g, 'article'))), 'shape: a new tag was not refused');
}

// the same drawing: true, nothing written
{
  const live = mount(A);
  check(updateInPlace(live, parse(A), parse(A)) && live.outerHTML === A, 'same: the same drawing changed the module');
}

// same rack: patchRack (rack-patch.ts) skips the HTML that it drew last into the same elements
{
  // rack-ratio.ts (the fit) is a page module: its swapPiece is replaced by a plain replaceWith here.
  const stub = { name: 'stub-rack-ratio', resolveId: (id) => (id.endsWith('/rack-ratio') ? '\0rack-ratio' : null),
    load: (id) => (id === '\0rack-ratio' ? 'export const swapPiece = (o, n) => o.replaceWith(n);' : null) };
  const rp = await build({ input: 'src/modules/rack-patch.ts', plugins: [stub], write: false, output: { format: 'esm' }, logLevel: 'silent' });
  const { patchRack } = await import(`data:text/javascript;base64,${Buffer.from(rp.output[0].code).toString('base64')}`);
  const host = document.createElement('div'); document.body.replaceChildren(host);
  const rack = (a, b) => `<div class="wbs-bay">${a}${b}</div>`;
  check(patchRack(host, rack(A, A)), 'same rack: the first drawing drew nothing');
  const first = host.querySelector('section');
  const recs = [];
  const mo = new MutationObserver((r) => recs.push(...r)); mo.observe(host, { childList: true, subtree: true, attributes: true, characterData: true });
  const mk = document.createElement.bind(document);
  let parsed = 0;
  document.createElement = (tag, ...r) => { if (tag === 'template') parsed++; return mk(tag, ...r); };
  check(!patchRack(host, rack(A, A)), 'same rack: the same HTML drew again');
  document.createElement = mk;
  check(parsed === 0, `same rack: the same HTML was parsed again (${parsed} template(s))`);
  recs.push(...mo.takeRecords());
  check(!recs.length, `same rack: the same HTML made ${recs.length} change(s)`);
  check(patchRack(host, rack(A, B)) && host.querySelector('section') === first, 'same rack: a changed module was not drawn, or the other was replaced');
  host.querySelector('.wbs-bay').lastElementChild.replaceWith(document.createElement('section')); // other code took a module out
  check(patchRack(host, rack(A, B)) && host.querySelectorAll('.mf-name')[1]?.textContent === 'GTR', 'same rack: a module taken out by other code was not drawn again');
  mo.disconnect();
}

// foot title: a module drawn again keeps the two halves and the letters of its name (foot-title.ts, for rack-ratio.ts swapPiece)
{
  const stub = { name: 'stub-rosetta', resolveId: (id) => (id.endsWith('/rosetta') ? '\0rosetta' : null), load: (id) => (id === '\0rosetta' ? 'export const englishText = (e) => e.textContent;' : null) };
  const ft = await build({ input: 'src/modules/foot-title.ts', plugins: [stub], write: false, output: { format: 'esm' }, logLevel: 'silent' });
  const { keepFootTitles } = await import(`data:text/javascript;base64,${Buffer.from(ft.output[0].code).toString('base64')}`);
  const mod = (foot) => parse(`<section>${foot}</section>`), plain = (t) => `<div class="wbs-mod-does">${t}</div>`;
  const laid = () => mod('<div class="wbs-mod-does does-split" data-does="ECHO CANCELLER" style="font-size:9px;letter-spacing:0"><span class="does-l">ECHO</span><span class="does-r">CANCELLER</span></div>');
  const nu = mod(plain('ECHO CANCELLER')), el = nu.firstElementChild;
  check(keepFootTitles(laid(), nu) && el.matches('.does-split') && el.children.length === 2 && el.dataset.does === 'ECHO CANCELLER' && el.style.fontSize === '9px' && el.style.letterSpacing !== '', 'foot title: a module drawn again lost the layout of its name');
  check(!keepFootTitles(laid(), mod(plain('CROSSTALK'))), 'foot title: a new name took the layout of the old one');
  check(!keepFootTitles(mod(plain('ECHO CANCELLER')), mod(plain('ECHO CANCELLER'))), 'foot title: a name that was never laid out counts as laid out');
  check((await (await import('node:fs/promises')).readFile('src/app/rack-ratio.ts', 'utf8')).includes('keepFootTitles(old, nu)'), 'foot title: swapPiece does not keep the names');
}

console.log(bad ? `${bad} fault(s)` : 'patch-in-place: values written in place, elements kept, shape changes refused');
process.exit(bad ? 1 : 0);
