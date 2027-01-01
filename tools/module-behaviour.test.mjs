/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// The behaviour contract (src/modules/module-behaviour.ts, docs/MASTER-GUIDE.md): states of states and lists of lists.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { healthOf, motionOf, flattenChoices, signOf } from '../src/modules/module-behaviour.ts';

const state = (health, parts, redundant) => ({ label: health, health, parts, redundant });

test('a state of states takes its worst part', () => {
  assert.equal(healthOf(state('nominal', [state('nominal'), state('caution')])), 'caution');
  assert.equal(healthOf(state('degraded', [state('nominal')])), 'degraded');
  assert.equal(healthOf(state('nominal', [state('nominal', [state('dead')])])), 'dead');
});

test('redundant parts: one leg down is degraded, all down is dead', () => {
  assert.equal(healthOf(state('nominal', [state('nominal'), state('nominal')], true)), 'nominal');
  assert.equal(healthOf(state('nominal', [state('nominal'), state('dead')], true)), 'degraded');
  assert.equal(healthOf(state('nominal', [state('dead'), state('dead')], true)), 'dead');
});

test('a part that is off does not make its parent worse', () => {
  assert.equal(healthOf(state('nominal', [state('off'), state('nominal')])), 'nominal');
  assert.equal(healthOf(state('nominal', [state('off')])), 'off');
});

test('a list of lists keeps its path as the heading, its own choices first', () => {
  const choices = flattenChoices([{ label: 'CARD 1', entries: [{ label: 'SDI', entries: [{ label: 'CH 1', value: '1' }] }, { label: 'ALL' }] }, { label: 'OFF' }]);
  assert.deepEqual(choices.map((choice) => [choice.group, choice.value]), [[undefined, 'OFF'], ['CARD 1', 'ALL'], ['CARD 1 / SDI', '1']]);
});

test('colour first: a motion shows only from a state of the colour of its parent', () => {
  const part = (health, motion) => ({ label: health, health, motion });
  assert.equal(motionOf(state('nominal', [part('nominal', 'pulse'), part('nominal')])), 'pulse');
  assert.equal(motionOf(state('nominal', [part('caution', 'pulse'), part('nominal', 'blink')])), 'pulse');
  assert.equal(motionOf(state('nominal', [part('dead', 'fast-blink'), part('caution', 'blink')])), 'fast-blink');
  assert.equal(motionOf(state('nominal', [part('nominal')])), 'steady');
});

test('the sign of a state: only dead is inverted, and away is offline (XTM #428)', () => {
  const away = { label: 'gone', health: 'dead', away: true };
  assert.equal(signOf(state('nominal')), 'plain');
  assert.equal(signOf(state('off')), 'plain');
  assert.equal(signOf(state('caution')), 'watch');
  assert.equal(signOf(state('degraded')), 'watch');
  assert.equal(signOf(state('dead')), 'error');
  assert.equal(signOf(away), 'offline');
  assert.equal(signOf(state('nominal', [away, away])), 'offline');
  assert.equal(signOf(state('nominal', [away, state('dead')])), 'error');
  assert.equal(signOf(state('nominal', [away, state('nominal')], true)), 'watch');
  assert.equal(signOf(state('nominal', [away, away], true)), 'offline');
  assert.equal(signOf(state('nominal', [state('off'), state('nominal')])), 'plain');
});
