#!/usr/bin/env node
// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
/**
 * Tests that a text from outside the page (its address, a stored name) is drawn as text, never as markup
 * (WardBeckSystems/WBSps.ca-Site-building-tools#41).
 *
 * How: each file under test is bundled and runs in a pretend browser (jsdom); the text holds a tag and a quote, and
 * the drawn card must show it letter for letter and hold no element made from it.
 *
 * Usage: node tools/check-outside-text.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'rolldown';

/** A name with a tag in it, and a quote that would end an attribute. */
const NAME = '<u>A</u>" data-made="1';

/** Makes the pretend page at `address` the one that the bundled files see. */
function openPage(address) {
  const { window } = new JSDOM('<!doctype html><body></body>', { url: address, pretendToBeVisual: true });
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const name of ['window', 'document', 'location', 'navigator', 'localStorage', 'sessionStorage', 'matchMedia', 'addEventListener', 'removeEventListener',
    'HTMLElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'CustomEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'innerWidth', 'innerHeight']) {
    const value = name === 'window' ? window : window[name];
    Object.defineProperty(globalThis, name, { value: typeof value === 'function' && /^[a-z]/.test(name) ? value.bind(window) : value, configurable: true, writable: true });
  }
  return window;
}

/** Bundles one source file and gives its exports. `replacements` gives the text of an imported file in place of the file. */
async function load(input, replacements = {}) {
  const plugins = [{
    name: 'stand-ins',
    resolveId: (source) => (source in replacements ? `\0${source}` : null),
    load: (id) => replacements[id.slice(1)] ?? null,
  }];
  const bundle = await build({ input, plugins, write: false, output: { format: 'esm', codeSplitting: false }, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(bundle.output[0].code).toString('base64')}`);
}

/** Checks that `card` holds nothing made from the name. */
function assertOnlyText(card) {
  assert.ok(card, 'the card was not drawn');
  assert.equal(card.querySelector('u, [data-made]'), null, `markup was made from the text: ${card.innerHTML}`);
}

test('the install card shows the name of the page address as text', async () => {
  const page = openPage(`https://example.test/?popout&app&name=${encodeURIComponent(NAME)}`);
  (await load('src/app/pwa-install.ts')).initialisePopApp();
  const card = page.document.querySelector('.pop-app-card');
  assertOnlyText(card);
  assert.equal(card.querySelector('.wbs-cup-title').textContent, NAME.toUpperCase());
});

test('the pop-out card shows the console name and the model as text', async () => {
  const page = openPage('https://example.test/');
  page.document.body.innerHTML = '<div class="wbs-mod-top"><span>WBS</span><span></span></div>';
  page.document.querySelector('span:last-child').textContent = NAME;
  (await load('src/app/module-pop.ts', {
    '../views/donate-cup': 'export const CUP = "", FAN_ART = "", donateWays = () => "", isMember = () => true;',
    '../config/consoles': `export const consoleName = () => ${JSON.stringify(NAME)};`,
    './lower-unit-switcher': 'export const popOutRack = () => {}, popOutUrl = () => "";',
    './rack-ratio': 'export const placeOf = () => ({}), REFERENCE_WIDTH = 1, REFERENCE_HEIGHT = 1;',
    '../views/members/members-view': 'export const addToConsole = () => {};',
  })).initialiseModulePop();
  page.document.querySelector('span').dispatchEvent(new page.MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  await new Promise((resolve) => { setTimeout(resolve, 700); });
  const card = page.document.querySelector('.pop-card');
  assertOnlyText(card);
  assert.ok(card.querySelector('[data-add]').title.includes(`Add ${NAME} to the console ${NAME}`));
});

test('a side panel lists a footer key by its name as text', async () => {
  openPage('https://example.test/');
  const { sideKeyMarkup } = await load('src/app/switcher/side-key.ts');
  const item = document.createElement('button');
  item.innerHTML = sideKeyMarkup(NAME, true);
  assertOnlyText(item);
  assert.equal(item.textContent, NAME);
  assert.ok(item.querySelector('.footer-view-led.lit-green'));
});

test('the crew sheet and the panel sheet show the production, the groups and the crew as text', async () => {
  const page = openPage('https://example.test/');
  const { crewSheet, panelSheet } = await load('src/views/schematic-crew.ts', {
    '../core/crew': `const NAME = ${JSON.stringify(NAME)};
      export const productionNow = () => ({ key: 'a', name: NAME }), crewEdited = () => true, crewNames = () => ({ a: NAME });
      export const crewGroups = () => [{ name: NAME, room: 'main', positions: [{ seat: 'a', mnemonic: NAME, title: NAME }] }];`,
    '../modules/venue/intercom-show': 'export const placeNow = () => [0, 0];',
    '../../SUB MODULE - COMS.WBSps.ca/SUB MODULE - Microcom-Simulator/src/local/venues':
      `export const VENUES = [{ rack: 0, key: 0, name: ${JSON.stringify(NAME)} }], CREW_PORT = 35, FRONT_ROW = [0];`,
    '../../SUB MODULE - COMS.WBSps.ca/SUB MODULE - Microcom-Simulator/src/local/demo':
      `export const buildVenues = () => [[{ mnemonic: Array(64).fill(${JSON.stringify(NAME)}), desc: Array(64).fill(${JSON.stringify(NAME)}), term: Array(64).fill(0), keys: [] }]];`,
    '../../SUB MODULE - COMS.WBSps.ca/web/keys': `export const keyTarget = () => ${JSON.stringify(NAME)};`,
  });
  for (const sheet of [crewSheet(), panelSheet()]) {
    page.document.body.innerHTML = `<svg>${sheet.body}</svg>`;
    assertOnlyText(page.document.body);
    assert.ok(page.document.querySelector('.sc-head').textContent.endsWith(NAME));
  }
});
