#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-partly-lit.mjs: "partly on" has one look and one helper (XTM (Ward-Beck XTM console) #409, docs/MASTER-GUIDE.md section 2).
 *
 *   state    litOf: none, all, some, nested, empty; pressedOf, litClass, partlyTitle
 *   markup   key() and selector() write aria-pressed="mixed" and the class partly, never the class active
 *   update   a key that goes off, partly, on is updated in place: the same element
 *   look     one shared rule for [aria-pressed="mixed"], [aria-checked="mixed"] and .partly; a cut, not inverted dots,
 *            and no motion; each look that paints its own lit keys has its own rule
 *
 * Usage: node tools/check-partly-lit.mjs   (Node 22.6+ strips the TypeScript types). Exit 1 on any fault.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { litOf, pressedOf, litClass, partlyTitle, setLit } from '../src/modules/partly-lit.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('litOf: none is off, all is on, some is partly', () => {
  assert.equal(litOf([]), false);
  assert.equal(litOf([false, false]), false);
  assert.equal(litOf([true, true, true]), true);
  assert.equal(litOf([true, false]), 'partly');
  assert.equal(litOf([true]), true);
});

test('litOf: a part that is partly makes the whole partly', () => {
  assert.equal(litOf([litOf([true, false]), true]), 'partly');
  assert.equal(litOf([litOf([true, true]), litOf([true])]), true);
  assert.equal(litOf(['partly']), 'partly');
  assert.equal(litOf([false, 'partly']), 'partly');
});

test('the words for a screen reader, a class and a tooltip', () => {
  assert.deepEqual([pressedOf(true), pressedOf(false), pressedOf('partly'), pressedOf(undefined)], ['true', 'false', 'mixed', 'false']);
  assert.deepEqual([litClass(true, 'active'), litClass(true, 'lit'), litClass(false, 'lit'), litClass('partly', 'active'), litClass('partly', 'lit')], ['active', 'lit', '', 'partly', 'partly']);
  assert.equal(partlyTitle('TALK to all', 3, 5), 'TALK to all: PARTLY, 3 of 5');
});

test('key() and selector(): mixed is never active', async () => {
  const out = await build({ input: 'src/modules/wbs-module.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
  const { key, selector } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
  for (const draw of [key, selector]) {
    const partly = draw({ label: 'ALL', on: 'partly' });
    assert.match(partly, /aria-pressed="mixed"/);
    assert.match(partly, /class="wbs-(key|sel) partly"/);
    assert.doesNotMatch(partly, /\bactive\b/);
    assert.match(draw({ label: 'ALL', on: true }), /class="wbs-(key|sel) active"[^>]* aria-pressed="true"/);
    assert.match(draw({ label: 'ALL' }), /class="wbs-(key|sel)"[^>]* aria-pressed="false"/);
  }
});

test('a key that goes off, partly, on keeps its element', async () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  for (const name of ['document', 'Node', 'HTMLElement', 'HTMLInputElement', 'MutationObserver']) globalThis[name] = dom.window[name];
  const out = await build({ input: 'src/modules/patch-in-place.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
  const { updateInPlace } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
  const parse = (html) => { const template = document.createElement('template'); template.innerHTML = html; return template.content.firstElementChild; };
  const face = (word, pressed) => `<section class="wbs-mod"><button type="button" class="wbs-key${word}" aria-pressed="${pressed}">ALL</button></section>`;
  document.body.innerHTML = face('', 'false');
  const live = document.body.firstElementChild, button = live.querySelector('button');
  assert.equal(updateInPlace(live, parse(face('', 'false')), parse(face(' partly', 'mixed'))), true);
  assert.equal(live.querySelector('button'), button);
  assert.equal(button.getAttribute('aria-pressed'), 'mixed');
  assert.ok(button.classList.contains('partly') && !button.classList.contains('active'));
  assert.equal(updateInPlace(live, parse(face(' partly', 'mixed')), parse(face(' active', 'true'))), true);
  assert.equal(live.querySelector('button'), button);
  assert.ok(button.classList.contains('active') && !button.classList.contains('partly'));
  // setLit writes the same on a live key
  setLit(button, 'partly');
  assert.equal(button.getAttribute('aria-pressed'), 'mixed');
  assert.ok(button.classList.contains('partly') && !button.classList.contains('active'));
  setLit(button, false);
  assert.equal(button.className.trim(), 'wbs-key');
});

test('one shared look: a cut, steady, not inverted', () => {
  const sheet = read('css/components/wbs-modules.css');
  const rule = /\n([^\n{]*\[aria-pressed="mixed"\][^\n{]*)\{\s*\n\s*--partly-cut-image:[^}]*\}/.exec(sheet);
  assert.ok(rule, 'the shared rule');
  for (const selector of ['.wbs-key[aria-pressed="mixed"]', '.wbs-sel[aria-pressed="mixed"]::after', '.partly', '[aria-checked="mixed"]']) assert.ok(rule[1].includes(selector), `the shared rule covers ${selector}`);
  assert.match(rule[0], /linear-gradient\(to bottom right, var\(--partly-dark\)/, 'the cut is at the upper left');
  const partlyRules = [...sheet.matchAll(/[^{}]*(?:\.partly|="mixed"\])[^{}]*\{[^{}]*\}/g)].map((match) => match[0]);
  assert.ok(partlyRules.length >= 4);
  for (const text of partlyRules) assert.doesNotMatch(text, /animation|data-sign/, 'partly on is steady and is no sign');
  // each look that paints its own lit keys says how partly on looks
  for (const look of ['wireframe', 'autocad', 'mxl', 'wbs-uk']) assert.match(read(`css/themes/${look}.css`), /\[aria-pressed="mixed"\]/, `css/themes/${look}.css`);
  // the API (Application Programming Interface) card says PARTLY, not OFF
  assert.match(read('src/app/params-api-card.ts'), /'mixed' \? 'PARTLY'/);
});
