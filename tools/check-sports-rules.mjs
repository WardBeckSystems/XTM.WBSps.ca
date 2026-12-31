/**
 * Tests the rules of the sports games (SUB MODULE - Timer.WBSps.ca/web/sports/game.ts).
 *
 *   score      stops at 199 and at 0
 *   clock      a countdown reaches 0 and stops
 *   shut off   three pushes end a show, two do not
 *   soccer     the first half starts at 0:00, the second at 45:00
 *   innings    the runs stay when an inning closes; the points of a set go to 0
 *   ends       an end is written, written again and taken back, also the extra end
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
const folder = decodeURIComponent(new URL('../SUB MODULE - Timer.WBSps.ca/web/sports/', import.meta.url).pathname);
const bundled = join(mkdtempSync(join(tmpdir(), 'sports-')), 'rules.mjs');
// one bundle of all: the games are one state
const entry = { name: 'entry', resolveId: (id) => (id === 'rules' ? id : null), load: (id) => (id === 'rules' ? ['game', 'periods', 'profiles'].map((file) => `export * from ${JSON.stringify(`${folder}${file}.ts`)};`).join('\n') : null) };
await build({ input: 'rules', plugins: [entry], output: { file: bundled }, logLevel: 'silent' });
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

test('soccer: the first half starts at 0:00, the second at 45:00; a countdown starts at its length', () => {
  const game = rules.assignSport('arena', 'soccer');
  assert.equal(rules.clockNow(game), 0);
  assert.equal(rules.clockStart(rules.SPORTS.soccer, 2), 45 * 60 * 1000);
  assert.equal(rules.clockStart(rules.SPORTS.hockey, 3), rules.SPORTS.hockey.clockSeconds * 1000);
});

test('innings: the runs stay when an inning closes; the points of a set go to 0', () => {
  for (const [sport, left] of [['baseball', 4], ['softball', 4], ['cricket', 4], ['tennis', 0]]) {
    const game = rules.assignSport('arena', sport);
    rules.score(game, 0, 4);
    rules.closePeriod(game, 0);
    assert.deepEqual([game.sides[0].score, game.sides[0].won, game.period], [left, 1, 2], sport);
  }
});

test('ends: an end is written, written again and taken back, also the extra end', () => {
  const game = rules.assignSport('arena', 'curling');
  for (let end = 1; end <= 10; end++) rules.writeEnd(game, 0, 1);
  rules.writeEnd(game, 1, 2);
  assert.deepEqual([game.period, game.sides[0].score, game.sides[1].score], [11, 10, 2]);
  rules.writeEnd(game, 1, 3);
  assert.deepEqual([game.sides[1].score, game.sides[1].won], [3, 1]);
  rules.undoEnd(game);
  assert.deepEqual([game.period, game.sides[0].score, game.sides[1].score, game.ends[0][9]], [11, 10, 0, 1]);
  rules.undoEnd(game);
  assert.deepEqual([game.period, game.sides[0].score, game.ends[0][9]], [10, 9, null]);
});
