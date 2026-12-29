/**
 * Tests the rules of the sports games (SUB MODULE - Timer.WBSps.ca/web/sports/game.ts).
 *
 *   score      stops at 199 and at 0
 *   clock      a countdown reaches 0 and stops
 *   shut off   three pushes end a show, two do not
 *   goal       the goal light is on for 5000 milliseconds after a goal
 *
 * Why: XTM (Ward-Beck XTM console) issue 256, these rules had no test.
 * Run: node tools/check-sports-rules.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

const kept = new Map();
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)) };
globalThis.window = new EventTarget();
const bundled = join(mkdtempSync(join(tmpdir(), 'sports-')), 'game.mjs');
await build({ input: decodeURIComponent(new URL('../SUB MODULE - Timer.WBSps.ca/web/sports/game.ts', import.meta.url).pathname), output: { file: bundled }, logLevel: 'silent' });
const rules = await import(bundled);

test('score: stops at 199 and at 0', () => {
  const game = rules.assignSport('arena', 'hockey');
  rules.score(game, 0, 500);
  assert.equal(game.sides[0].score, 199);
  rules.score(game, 0, -500);
  assert.equal(game.sides[0].score, 0);
});

test('clock: a countdown reaches 0 and stops', (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const game = rules.assignSport('arena', 'hockey');
  rules.setClock(game, 2000);
  rules.toggleClock(game);
  context.mock.timers.setTime(2000);
  rules.tick(game);
  assert.equal(game.running, true);
  context.mock.timers.setTime(9000);
  rules.tick(game);
  assert.equal(game.running, false);
  assert.equal(rules.clockNow(game), 0);
});

test('shut off: three pushes end a show, two do not', () => {
  assert.equal(rules.countShutOffClick('arena:hockey'), false);
  assert.equal(rules.countShutOffClick('arena:hockey'), false);
  assert.equal(rules.countShutOffClick('arena:hockey'), true);
  assert.equal(rules.countShutOffClick('arena:hockey'), false);
});

test('goal: the goal light is on for 5000 milliseconds', (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: 100000 });
  const game = rules.assignSport('arena', 'hockey');
  rules.score(game, 1, 1);
  assert.equal(game.goalUntil, 105000);
});
