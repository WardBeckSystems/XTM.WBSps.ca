#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-memory-key.mjs: checks the NOT KEPT mark, the status and the ALLOW MEMORY key (src/app/consent-banner.ts, XTM
 * (Ward-Beck XTM console) issue 304).
 *
 * Why: NOT KEPT led to a page with no key that allows memory, and it stayed lit after memory was allowed.
 *
 * How: the module runs in jsdom with the real consent code; the settings page and the save are replacements.
 *
 * Usage: node tools/check-memory-key.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const page = new JSDOM(`<!doctype html><button id="btnSettingsNotKept" hidden>NOT KEPT</button><span id="consentStatusText"></span>
  <div id="wbsConsentBanner"></div><button id="btnConsentAllow">ALLOW MEMORY</button><button id="btnResetConsent">CHANGE</button><button id="btnForgetKept">FORGET</button>`, { url: 'http://localhost:5173/' }).window;
for (const name of ['window', 'document', 'localStorage', 'sessionStorage', 'Element']) globalThis[name] = page[name];
/** Replaces the modules that need the whole console. */
const replacements = {
  name: 'replacements',
  resolveId: (source) => (/\/(app-context|banner-place|settings-modules)$/.test(source) ? `\0${source.split('/').pop()}` : null),
  load: (identity) => ({
    '\0app-context': 'export const saveApplicationConfiguration = () => { globalThis.saves = (globalThis.saves ?? 0) + 1; };',
    '\0banner-place': 'export const keepAboveFooter = () => {};',
    '\0settings-modules': 'export const showMemory = () => { globalThis.opened = true; };',
  })[identity] ?? null,
};
const bundle = await build({ input: 'src/app/consent-banner.ts', plugins: [replacements], write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { allowMemory, initialiseConsentBanner, onConsent } = await import(`data:text/javascript;base64,${Buffer.from(bundle.output[0].code).toString('base64')}`);

const [mark, status, allow, change, forget] = ['btnSettingsNotKept', 'consentStatusText', 'btnConsentAllow', 'btnResetConsent', 'btnForgetKept'].map((name) => document.getElementById(name));
const consent = () => localStorage.getItem('wbs_storage_consent');
let heard = 0;
onConsent(() => { heard++; });
initialiseConsentBanner({});
/** Checks that the page says what the consent is. */
const shows = (allowed) => {
  assert.equal(mark.hidden, allowed);
  assert.equal(allow.hidden, allowed);
  assert.match(status.textContent, allowed ? /^ALLOWED/ : /NOT ASKED|SESSION ONLY/);
};

test('memory is off until a press; NOT KEPT opens CONSOLE MEMORY and allows nothing itself', async () => {
  shows(false);
  mark.click();
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(globalThis.opened, true);
  assert.equal(consent(), null);
  shows(false);
});

test('ALLOW MEMORY in SETTINGS: the mark and the status change at once, the settings are saved; CHANGE takes it back', () => {
  allow.click();
  assert.equal(consent(), 'allowed');
  assert.equal(globalThis.saves, 1);
  shows(true);
  change.click();
  assert.equal(consent(), null);
  shows(false);
});

test('ALLOW MEMORY on the key under the cup does the same', () => {
  allowMemory();
  shows(true);
  change.click();
});

test('FORGET needs two presses, then answers SESSION ONLY (the storage guard empties the disk) and hides', () => {
  allowMemory();
  assert.equal(forget.hidden, false);
  forget.click();
  assert.equal(forget.textContent, 'PRESS AGAIN');
  assert.equal(consent(), 'allowed', 'one press changes nothing');
  forget.dispatchEvent(new window.Event('blur'));
  assert.equal(forget.textContent, 'FORGET', 'the first press is dropped when the key loses the focus');
  forget.click();
  forget.click();
  assert.equal(consent(), 'session_only');
  assert.match(status.textContent, /SESSION ONLY/);
  assert.equal(forget.hidden, true);
  shows(false);
  change.click();
  assert.equal(forget.hidden, false, 'asked again: an older visit can have left settings');
});

test('an answer in another window shows here at once', () => {
  const before = heard;
  for (const [answer, allowed] of [['allowed', true], ['session_only', false], ['allowed', true], [null, false]]) {
    if (answer) localStorage.setItem('wbs_storage_consent', answer); else localStorage.removeItem('wbs_storage_consent');
    window.dispatchEvent(new window.StorageEvent('storage', { key: 'wbs_storage_consent', newValue: answer }));
    shows(allowed);
  }
  assert.equal(heard, before + 4);
});
