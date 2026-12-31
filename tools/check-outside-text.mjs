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

/** Bundles one source file and gives its exports. */
async function load(input) {
  const bundle = await build({ input, write: false, output: { format: 'esm', codeSplitting: false }, logLevel: 'silent' });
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
