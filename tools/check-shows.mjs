#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-shows.mjs: the on-air state of the shows in the page (XTM (Ward-Beck XTM console) issue 399, issue 450).
 *
 *   states     the console state is the strictest state of its shows; a show in REHEARSE is active but not ON AIR
 *   alone      with no Audio Tap the page works from what the sports kept, with the same rules as the Tap
 *   shared     with the Tap's answer the page shows the Tap's states, slots and blocks of banks
 *   two pages  two pages that read the same answer show the same state
 *   404        a Tap from before the shows: the page works alone, and the footer says NOT SHARED
 *   reads      a read that began before a change is thrown away; one lost answer changes nothing
 *   joining    the first page declares its shows; later the Tap wins; an ended show goes; the automatic first show
 *              of a new browser is not declared
 *   recall     only leaving OFF AIR recalls the console set-up, and only for the first show
 *   venue      VENUE moves only the shown show; the venues of the ON AIR lights are the venues of the shows
 *   lamps      the line of a venue on X749 TALLY LAMPS, and the venue that the VENUE key gives next
 *
 * Why: these rules decide what the console and an ON AIR light say. Runs the page's own files with stub storage.
 *
 * Usage: node tools/check-shows.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

const kept = new Map();
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
globalThis.window = new EventTarget();
globalThis.location ??= { protocol: 'http:', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173', pathname: '/', search: '', hash: '' };
const root = decodeURIComponent(new URL('..', import.meta.url).pathname);
const files = ['src/core/shows.ts', 'src/core/show-sync.ts', 'src/app/show-state-mark.ts', 'SUB MODULE - Timer.WBSps.ca/web/sports/game.ts', 'SUB MODULE - Timer.WBSps.ca/web/sports/show-tap.ts', 'SUB MODULE - MXL-Video.WBSps.ca/TALLY/web/lamp-venues.ts', 'src/views/onair/onair-state.ts', 'SUB MODULE - Timer.WBSps.ca/web/sports/profiles.ts'];
const bundled = join(mkdtempSync(join(tmpdir(), 'shows-')), 'shows.mjs');
// one bundle of all: the shows are one state
const entry = { name: 'entry', resolveId: (id) => (id === 'shows' ? id : null), load: (id) => (id === 'shows' ? files.map((file) => `export * from ${JSON.stringify(`${root}${file}`)};`).join('\n') : null) };
await build({ input: 'shows', plugins: [entry], output: { file: bundled }, logLevel: 'silent' });
const page = await import(bundled);

/** One show as the Tap gives it. */
const tapShow = (slot, id, state, change = {}) => ({ slot, id, label: id.toUpperCase(), sport: 'hockey', venue: 'arena', banks: 3, first_bank: null, state, since: slot, ...change });
/** An answer of the Tap. */
const answer = (shows, change = {}) => ({ revision: 1, known: true, console: page.strictest(shows.map((show) => show.state)), limit: 2, shows, ended: [], venue_states: [], ...change });
/** Puts an answer where show-sync keeps it, as a read does. */
const keep = (tap) => { if (tap) kept.set(page.SHARED_SHOWS_KEY, JSON.stringify(tap)); else kept.delete(page.SHARED_SHOWS_KEY); };
/** What the sports keep in this browser. */
const sports = (change) => kept.set('xtm.sports.v1', JSON.stringify({ games: {}, ...change }));
const game = (slot, sport = 'hockey', venue = 'arena', change = {}) => ({ slot, label: sport.toUpperCase(), sport, venue, ...change });

test('states: the strictest wins', () => {
  assert.equal(page.strictest([]), 'off_air');
  assert.equal(page.strictest(['off_air', 'rehearse']), 'rehearse');
  assert.equal(page.strictest(['rehearse', 'on_air', 'off_air']), 'on_air');
  assert.deepEqual(Object.keys(page.SHOW_STATE_WORDS), page.SHOW_STATES);
});

test('alone: the page works from what the sports kept; a show kept before the states is ON AIR while aired', () => {
  keep(null);
  sports({ games: { a: game(1), b: game(2, 'tennis'), c: game(3, 'soccer') }, aired: ['a', 'b'], onAir: 'b', states: { a: 'rehearse', b: 'on_air' } });
  assert.deepEqual(['a', 'b', 'c', 'nobody'].map(page.showState), ['rehearse', 'on_air', 'off_air', 'off_air']);
  assert.equal(page.consoleState(), 'on_air');
  assert.deepEqual(page.activeShows().map((show) => [show.id, show.state, show.current]), [['a', 'rehearse', false], ['b', 'on_air', true]]);
  assert.deepEqual(page.showsOnAir().map((show) => show.id), ['b'], 'REHEARSE is not ON AIR');
  sports({ games: { a: game(1) }, aired: ['a'], onAir: 'a' });
  assert.equal(page.showState('a'), 'on_air');
  sports({ games: { a: game(1) } });
  assert.equal(page.consoleState(), 'off_air');
  assert.equal(page.bankInUse(7), true, 'with every show OFF AIR each bank is in use');
});

test('shared: the Tap gives the states, the slots and the blocks of banks; two shows hold different states', () => {
  sports({ games: { a: game(9) }, onAir: 'b' });
  keep(answer([tapShow(1, 'a', 'rehearse', { first_bank: 0 }), tapShow(2, 'b', 'on_air', { first_bank: 3, venue: 'studio', sport: 'talkshow' }), tapShow(3, 'c', 'off_air')]));
  assert.deepEqual(['a', 'b', 'c'].map(page.showState), ['rehearse', 'on_air', 'off_air']);
  assert.equal(page.consoleState(), 'on_air', 'the console shows ON AIR while any show is ON AIR');
  assert.deepEqual(page.activeShows().map((show) => [show.view, show.firstBank, show.banks, show.place, show.current]), [['show1', 0, 3, 'hockey', false], ['show2', 3, 3, 'studio', true]]);
  assert.equal(page.showLabels().get('show2'), 'B');
  assert.equal(page.showStateOfChannel(3), 'rehearse', 'a strip of the first block belongs to the show in REHEARSE');
  assert.equal(page.showStateOfChannel(25), 'on_air');
  assert.equal(page.showStateOfChannel(100), 'on_air', 'a strip of no show has the console state');
  assert.equal(page.bankInUse(5), true);
  assert.equal(page.bankInUse(6), false);
  assert.equal(page.channelOffset(), 24);
  // a show with no free block: no bank, and no offset below channel 1
  keep(answer([tapShow(1, 'a', 'on_air')]));
  assert.deepEqual(page.activeShows().map((show) => [show.firstBank, show.banks]), [[-1, 0]]);
  assert.equal(page.channelOffset(), 0);
  // a Tap that knows no show yet is not shared: the page still works alone
  keep(answer([], { known: false, console: '' }));
  assert.equal(page.sharedShows(), null);
});

test('two pages: the same answer gives the same state, also after a change', () => {
  const first = answer([tapShow(1, 'a', 'rehearse')]);
  keep(first);
  const seen = [page.consoleState(), page.parseTapShows(JSON.stringify(first)).shows[0].state];
  assert.deepEqual(seen, ['rehearse', 'rehearse']);
  keep(answer([tapShow(1, 'a', 'on_air')]));
  assert.equal(page.consoleState(), 'on_air');
  assert.equal(page.parseTapShows('{"shows": 1}'), null, 'an answer that is no list of shows is no answer');
  assert.equal(page.parseTapShows('not json'), null);
});

test('reads: 404 means alone; one lost answer changes nothing; a read from before a change is thrown away', () => {
  const state = { sharing: 'unknown', misses: 0, changes: 0, text: '' };
  // a Tap from before the shows answers 404: the first read already says alone
  assert.equal(page.takeRead(state, null, 0), 'drop');
  assert.equal(state.sharing, 'alone');
  assert.equal(page.takeRead(state, null, 0), 'nothing');
  const tap = answer([tapShow(1, 'a', 'on_air')]);
  assert.equal(page.takeRead(state, tap, 0), 'keep');
  assert.equal(state.sharing, 'shared');
  assert.equal(page.takeRead(state, tap, 0), 'nothing', 'the same answer again');
  assert.equal(page.takeRead(state, null, 0), 'nothing', 'one lost answer');
  assert.equal(page.takeRead(state, null, 0), 'nothing', 'two lost answers');
  assert.equal(state.sharing, 'shared');
  assert.equal(page.takeRead(state, null, 0), 'drop', 'three lost answers: the page works alone');
  assert.equal(page.takeRead(state, tap, 0), 'keep');
  state.changes = 2;
  assert.equal(page.takeRead(state, answer([tapShow(1, 'a', 'off_air')]), 1), 'nothing', 'the read began before the change');
  assert.equal(JSON.parse(state.text).shows[0].state, 'on_air');
});

test('the footer: the state in words, and NOT SHARED while no Tap holds the shows', () => {
  assert.equal(page.markWords('on_air', 'shared'), 'ON AIR');
  assert.equal(page.markWords('rehearse', 'alone'), 'REHEARSE · NOT SHARED');
  assert.equal(page.markWords('off_air', 'unknown'), 'OFF AIR');
  assert.match(page.markTitle('on_air', 'alone'), /NOT SHARED/);
  assert.match(page.markTitle('rehearse', 'shared'), /It refuses nothing/);
});

test('joining: the first page declares its own shows; later the Tap wins', () => {
  const unknown = answer([], { known: false });
  assert.deepEqual(page.joinPlan(['a', 'b'], unknown, ''), { declare: ['a', 'b'], drop: [], make: [] });
  const tap = answer([tapShow(1, 'a', 'on_air'), tapShow(2, 'c', 'off_air')], { ended: ['b'] });
  const plan = page.joinPlan(['a', 'b', 'd'], tap, '');
  assert.deepEqual([plan.declare, plan.drop, plan.make.map((show) => show.id)], [['d'], ['b'], ['c']]);
  // a new browser's automatic first show is dropped, not declared, when the Tap has shows; else it is declared
  assert.deepEqual(page.joinPlan(['arena:hockey'], tap, 'arena:hockey').drop, ['arena:hockey']);
  assert.deepEqual(page.joinPlan(['arena:hockey'], answer([]), 'arena:hockey').declare, ['arena:hockey']);
  // a show that was ended and declared again is the Tap's, not ended
  assert.deepEqual(page.joinPlan(['a'], answer([tapShow(1, 'a', 'off_air')], { ended: ['a'] }), '').drop, []);
});

test('joining: the page takes the Tap\'s shows, states, venue and banks; an ended show goes', () => {
  const posted = [];
  globalThis.fetch = async (address, request) => { posted.push(JSON.parse(request.body)); return new Response('{"error": "not now"}', { status: 400 }); };
  for (const id of Object.keys(page.sportsEvent.games)) delete page.sportsEvent.games[id];
  const mine = page.declareShow('arena', 'hockey');
  const gone = page.declareShow('arena', 'tennis');
  const tap = answer([tapShow(4, mine.id, 'rehearse', { venue: 'studio', first_bank: 6, banks: 2, label: 'HOCKEY · FINAL' }), tapShow(5, 'studio:talkshow', 'on_air', { sport: 'talkshow', venue: 'studio', label: 'TALK SHOW' })], { ended: [gone.id] });
  page.join(tap);
  const games = page.sportsEvent.games;
  assert.deepEqual(Object.keys(games).sort(), [mine.id, 'studio:talkshow'].sort(), 'the ended show went, the Tap\'s show came');
  assert.deepEqual([games[mine.id].slot, games[mine.id].venue, games[mine.id].title, games[mine.id].channelBank, games[mine.id].channelBanks], [4, 'studio', 'FINAL', 6, 2]);
  assert.deepEqual([page.stateOfShow(mine.id), page.stateOfShow('studio:talkshow')], ['rehearse', 'on_air']);
  assert.deepEqual(page.sportsEvent.aired, [mine.id, 'studio:talkshow']);
  assert.equal(posted.length, 0, 'nothing of this page went to the Tap: the Tap had it all');
  // a show of a type that this build does not know is left out, and nothing breaks
  page.join(answer([tapShow(4, mine.id, 'off_air'), tapShow(6, 'x', 'on_air', { sport: 'no such sport' })]));
  assert.equal(games.x, undefined);
  assert.equal(page.stateOfShow(mine.id), 'off_air');
});

test('alone: the same rules as the Tap; a third show ON AIR is refused, REHEARSE is not', () => {
  for (const id of Object.keys(page.sportsEvent.games)) delete page.sportsEvent.games[id];
  page.sportsEvent.aired = []; page.sportsEvent.states = {}; page.sportsEvent.onAir = '';
  const ids = ['hockey', 'tennis', 'soccer'].map((sport) => page.declareShow('arena', sport).id);
  assert.equal(page.setStateAlone(ids[0], 'on_air'), '');
  assert.equal(page.setStateAlone(ids[1], 'on_air'), '');
  assert.match(page.setStateAlone(ids[2], 'on_air'), /2 SHOWS ARE ON AIR/);
  assert.equal(page.stateOfShow(ids[2]), 'off_air');
  assert.equal(page.setStateAlone(ids[2], 'rehearse'), '');
  assert.deepEqual(ids.map(page.stateOfShow), ['on_air', 'on_air', 'rehearse']);
  const blocks = ids.map((id) => page.sportsEvent.games[id].channelBank);
  assert.equal(new Set(blocks).size, 3, 'each show that is not OFF AIR has its own block of banks');
  assert.equal(page.setStateAlone(ids[0], 'off_air'), '');
  assert.equal(page.setStateAlone(ids[2], 'on_air'), '');
  assert.deepEqual(ids.map(page.stateOfShow), ['off_air', 'on_air', 'on_air']);
  assert.equal(page.setStateAlone('nobody', 'on_air'), 'NO SUCH SHOW');
});

test('recall: only leaving OFF AIR recalls the console set-up, and only for the first show', () => {
  assert.equal(page.recallsConsole('off_air', 'rehearse', true), true);
  assert.equal(page.recallsConsole('off_air', 'on_air', true), true);
  assert.equal(page.recallsConsole('rehearse', 'on_air', true), false, 'REHEARSE to ON AIR changes nothing on the console');
  assert.equal(page.recallsConsole('off_air', 'on_air', false), false, 'another show is already there');
  assert.equal(page.recallsConsole('on_air', 'off_air', true), false);
});

test('venue: VENUE moves only the shown show', () => {
  for (const id of Object.keys(page.sportsEvent.games)) delete page.sportsEvent.games[id];
  const first = page.declareShow('arena', 'hockey'), second = page.declareShow('arena', 'tennis');
  page.sportsEvent.shown = second.id;
  page.setVenue('studio');
  assert.deepEqual([first.venue, second.venue, page.userVenue()], ['arena', 'studio', 'studio']);
  assert.deepEqual(page.sportsEvent.assignments, { arena: ['hockey'], studio: ['tennis'] });
});

test('venue: the venues of the ON AIR lights are the venues of the shows', () => {
  assert.deepEqual([...page.VENUE_NAMES], [...page.VENUES]);
});

test('lamps: the line of a venue says its state, its lamps and what is not proven; VENUE steps through the venues', () => {
  assert.equal(page.venueWords({ name: 'arena', state: 'on_air', lamps: [4, 5], unproven: [] }), 'ARENA ON AIR · LAMP 4, 5');
  assert.equal(page.venueWords({ name: 'studio', state: 'rehearse', lamps: [2], unproven: [2] }), 'STUDIO REHEARSE · LAMP 2 · NOT PROVEN 2');
  assert.equal(page.venueWords({ name: 'stage', state: '', lamps: [1], unproven: [] }), 'STAGE NOT KNOWN · LAMP 1');
  assert.equal(page.nextVenue('lamp 3'), 'venue stage');
  assert.equal(page.nextVenue('venue stage'), 'venue arena');
  assert.equal(page.nextVenue('venue openfield'), 'venue stage');
});
