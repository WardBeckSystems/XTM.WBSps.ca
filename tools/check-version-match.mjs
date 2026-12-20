/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/core/version-match.ts: this XTM (Ward-Beck XTM console) build against the XTM build that the Tap serves (Ward-Beck-Audio-Tap#4).
 *
 * Why: the three cases must stay apart. Same build or no site: nothing. A page from the Tap with a different build:
 * one reload, never a loop. A hosted page with a different build: the VERSION alarm, both versions in its text.
 *
 * Usage: node tools/check-version-match.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { versionAct } from '../src/core/version-match.ts';

const APP = '26.12.12-32';
/** Gives an answer of /api/version with the site build `site` (null: no site-version.json). */
const answer = (site) => ({ tap_version: '26.12.12', site: { dir: '/site', source: 'env', xtm_version: site, xtm_commit: 'cfbfcb5', built: '2026-12-11T00:00:00Z' } });

test('same build: nothing, from the Tap or hosted', () => {
  assert.deepEqual(versionAct(answer(APP), APP, true), { act: 'none' });
  assert.deepEqual(versionAct(answer(APP), APP, false), { act: 'none' });
});

test('no Tap, no site, or a site without site-version.json: nothing', () => {
  assert.deepEqual(versionAct(null, APP, false), { act: 'none' });
  assert.deepEqual(versionAct({ tap_version: '26.12.12', site: null }, APP, false), { act: 'none' });
  assert.deepEqual(versionAct({ tap_version: '26.12.12' }, APP, true), { act: 'none' });
  assert.deepEqual(versionAct(answer(null), APP, false), { act: 'none' });
});

test('from the Tap, a different build: one reload for each site build', () => {
  assert.deepEqual(versionAct(answer('26.12.11-27'), APP, true), { act: 'reload', site: '26.12.11-27' });
  assert.deepEqual(versionAct(answer('26.12.11-27'), APP, true, '26.12.11-27'), { act: 'none' }, 'reloaded already: no loop');
  assert.deepEqual(versionAct(answer('26.12.13-1'), APP, true, '26.12.11-27'), { act: 'reload', site: '26.12.13-1' }, 'a new site build: reload again');
});

test('hosted, a different build: the VERSION alarm with both versions', () => {
  const action = versionAct(answer('26.12.11-27'), APP, false);
  assert.equal(action.act, 'alarm');
  assert.equal(action.message, 'VERSION: this XTM is 26.12.12-32; the Tap serves XTM 26.12.11-27 (Tap 26.12.12)');
  assert.equal(action.message.split(':')[0], 'VERSION', 'the head on the dot matrix is VERSION');
});
