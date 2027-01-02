#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-asset-catalogue.mjs: the ASSETS face (SUB MODULE - Asset-Catalogue.WBSps.ca/web) against a stand-in Audio Tap.
 *
 *   rules         nothing is asked while the face does not show; no POST without a press; every request goes to
 *                 tapBase(); no native text field; the token of a privileged action is sent once and kept nowhere
 *   find          the question, the ranked takes, why each one was found; a private reason stays private
 *   one asset     titles, people (a name only when that person agreed), description, format, loudness, state and
 *                 hold, tier and place, lineage, the waveform of /api/proxies
 *   edit          a title typed on the keyboard is sent with the revision that was read; the save of a second editor
 *                 is refused and said; a technical and a rights field are locked and say why
 *   audition      player 1, MATCH on and off and not measured, A/B in a stack
 *   notes         list, write at a sample, answer, close; a refusal of the Tap is said; a hostile text stays text
 *   unregistered  the files, and REGISTER
 *   store         import, quarantine, ledger, tiers; SET HOLD with who and why; LIFT with the token
 *
 * Why: the face is the only page of the production asset management (WardBeckSystems/WBSps.ca-Site-building-tools #136,
 * #150 to #163). A stand-in answers, never a Tap. UUID (Universally Unique Identifier).
 *
 * Usage: node tools/check-asset-catalogue.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<main><div id="assetsStage"></div></main>');

/** An observer that says that an element shows only when the test says so. */
class Shown {
  static all = [];
  constructor(report) { this.report = report; this.targets = new Set(); Shown.all.push(this); }
  observe(target) { this.targets.add(target); }
  unobserve(target) { this.targets.delete(target); }
  disconnect() { this.targets.clear(); }
  takeRecords() { return []; }
  static set(target, on) {
    for (const observer of Shown.all) if (observer.targets.has(target)) observer.report([{ target, isIntersecting: on, intersectionRatio: on ? 1 : 0 }], observer);
  }
}
window.IntersectionObserver = globalThis.IntersectionObserver = Shown;

const page = await load(`
  export { AssetsView } from './SUB MODULE - Asset-Catalogue.WBSps.ca/web';
  export { tapBase } from './src/core/tap-base';
  export { lockWords } from './SUB MODULE - Asset-Catalogue.WBSps.ca/web/details';
  export { matchWords } from './SUB MODULE - Asset-Catalogue.WBSps.ca/web/audition';
  export { personWords, formatWords, loudnessWords, reasonWords, clockWords, bytesWords } from './SUB MODULE - Asset-Catalogue.WBSps.ca/web/words';
`);

/* ── the stand-in Tap ─────────────────────────────────────────────────────────────────────────────────────────── */

const ASSET = '0195d3a0-0000-7000-8000-0000000000aa', SOURCE = '0195d3a0-0000-7000-8000-0000000000bb', MIX = '0195d3a0-0000-7000-8000-0000000000cc';
const STACK = '0195d3a0-0000-7000-8000-00000000057a', TOKEN = 'the-token-of-the-tap';
const HOSTILE = `A&amp;B" data-hostile="1" x='"><b data-hostile>'`;
const SECRET_NAME = 'Quentin Private';

const tap = {
  gets: [], posts: [], addresses: [],
  /** the next answers to a POST of this action, in place of the usual one: [status, body] */
  next: {},
  asset: {
    uuid: ASSET, role: 'archived', revision: 4, files: [{ path: '/recordings/2026-12-30/2026-12-30 21-00-00.wav' }],
    entries: {
      titles: [{ entry_id: 11, value: { kind: 'main', texts: [{ language: 'en', text: 'Harbour at night' }, { language: 'fr', text: 'Le port la nuit' }] }, source: { kind: 'operator' } }],
      descriptions: [{ entry_id: 12, value: { texts: [{ text: 'Loons and a distant ferry' }] } }],
      people: [
        { entry_id: 13, value: { kind: 'creator', party: { who: 'person', names: [{ text: 'Ada Recordist' }], agreed: true } } },
        { entry_id: 14, value: { kind: 'contributor', party: { who: 'person', names: [{ text: SECRET_NAME }] } } },
        { entry_id: 15, value: { kind: 'publisher', party: { who: 'organisation', names: [{ text: HOSTILE }] } } },
      ],
      formats: [{ entry_id: 16, value: { container: { name: 'WAVE' }, audio: { sampling_rate: 48000, sample_size: 24, channels: 2 }, duration: { units: 4800000, rate: 48000 } } }],
      loudness: [{ entry_id: 17, value: { integrated_loudness: { state: 'measured', value: -23.04, unit: 'LUFS' }, true_peak: { state: 'measured', value: -1.2, unit: 'dBTP' } } }],
      rights: [{ entry_id: 18, value: { holder: 'somebody' }, may_leave: false }],
    },
  },
  lifecycle: { uuid: ASSET, state: 'approved', may_become: ['in_cut', 'archived'], held: false, reason: null, holds: [] },
  notes: [
    { asset: SOURCE, steps: 1, revision: 1, reason: null, places: [{ sample: 96000, sample_rate: 48000, certainty: 'nearest' }], note: { identifier: 'from-source', text: HOSTILE, state: 'open' } },
    { asset: ASSET, steps: 0, revision: 2, reason: null, places: [{ sample: 480000, sample_rate: 48000, certainty: 'exact' }], note: { identifier: 'own', text: 'Door slam', state: 'answered', answers: [{ identifier: 'first', text: 'Cut it' }] } },
  ],
  unregistered: [
    { path: '/recordings/old/take 7.wav', folder: '/recordings/old', bytes: 23040000, uuid: null, in_catalogue: false },
    { path: `/recordings/old/${HOSTILE}.wav`, folder: '/recordings/old', bytes: 1200, uuid: MIX, in_catalogue: true },
  ],
  players: [1, 2, 3, 4].map((player) => ({ player, state: 'empty', uuid: null, position: null, last_sample: null, error: null, match: { on: false, state: 'off', gain_decibels: 0, held_by_peak: false, reason: null } })),
  compare: null,
  measured: true,
};
const dataTypes = [['titles', 'descriptive', true], ['descriptions', 'descriptive', true], ['people', 'descriptive', true], ['formats', 'technical', false], ['loudness', 'technical', false], ['rights', 'rights', false]]
  .map(([name, tier, editable]) => ({ name, tier, editable }));
const playersReply = () => ({ sample_rate: 48000, players: tap.players, compare: tap.compare, stalls: 0 });

function catalogueGet(query) {
  if (query.has('uuid')) return query.get('uuid') === ASSET ? [tap.asset] : [{ error: 'no such asset' }, 404];
  if (query.has('lifecycle')) return [tap.lifecycle];
  if (query.has('lineage')) return [{ relations: [], ancestors: [{ uuid: SOURCE, steps: 1, in_catalogue: true }], descendants: [{ uuid: MIX, steps: 1, in_catalogue: true }, { uuid: STACK, steps: 2, in_catalogue: false }], complete: true }];
  if (query.has('address')) return [{ address: query.get('address'), uuid: ASSET, state: 'found', files: [{ path: tap.asset.files[0].path, from: 'catalogue', tier: 'hot' }], reason: null, away: [] }];
  if (query.has('assets')) return [{ assets: [{ uuid: ASSET, role: 'archived', revision: tap.asset.revision, changed_at: '2026-12-31T08:00:00Z' }, { uuid: MIX, role: 'export', revision: 1, changed_at: '2026-12-30T08:00:00Z' }] }];
  return [{ state: 'ready', assets: 2, write_back: {}, data_types: dataTypes, profiles: [] }];
}
function cataloguePost(body, headers) {
  if (body.action === 'change' || body.action === 'add') {
    if (body.revision !== tap.asset.revision) return [{ error: 'somebody else changed the asset' }, 409];
    if (body.action === 'change') tap.asset.entries[Object.keys(tap.asset.entries).find((name) => tap.asset.entries[name].some((entry) => entry.entry_id === body.entry_id))].find((entry) => entry.entry_id === body.entry_id).value = body.value;
    else (tap.asset.entries[body.data_type] ??= []).push({ entry_id: 99, value: body.value });
    tap.asset.revision += 1;
    return [tap.asset];
  }
  if (body.action === 'hold') {
    tap.lifecycle = { ...tap.lifecycle, held: true, reason: 'held by hold-1', holds: [{ hold: 'hold-1', asset: ASSET, through: 'itself' }] };
    return [{ hold: 'hold-1' }];
  }
  if (body.action === 'lift') {
    if (headers.Authorization !== `Bearer ${TOKEN}`) return [{ error: 'a privileged action needs the token of this computer' }, 400];
    tap.lifecycle = { ...tap.lifecycle, held: false, reason: null, holds: [] };
    return [{}];
  }
  return [{ error: 'unknown action' }, 400];
}
function notesPost(body) {
  const note = tap.notes.find((each) => each.note.identifier === (body.note?.identifier ?? body.note));
  if (body.action === 'add') { tap.notes.push({ asset: body.uuid, steps: 0, revision: 1, reason: null, places: [{ ...body.note.position, certainty: 'exact' }], note: { ...body.note, state: 'open' } }); return [{ known: false }]; }
  if (body.action === 'answer') { (note.note.answers ??= []).push(body.answer); note.note.state = 'answered'; note.revision += 1; return [{ known: false }]; }
  if (body.action === 'change') {
    if (body.revision !== note.revision) return [{ error: 'somebody changed the note' }, 409];
    note.note.state = body.state; note.revision += 1;
    return [{ known: false }];
  }
  return [{ error: 'unknown action' }, 400];
}
function playerPost(body) {
  const named = (body.players ?? [body.player]).map((number) => tap.players[number - 1]);
  if (body.action === 'load') Object.assign(named[0], { state: 'stopped', uuid: body.uuid, position: body.first_sample ?? 0, last_sample: body.last_sample ?? 4799999 });
  if (body.action === 'play') named.forEach((player) => { player.state = 'playing'; });
  if (body.action === 'stop') named.forEach((player) => { player.state = 'stopped'; });
  if (body.action === 'unload') { named.forEach((player) => Object.assign(player, { state: 'empty', uuid: null, position: null })); tap.compare = null; }
  if (body.action === 'match') tap.players.forEach((player) => { player.match = tap.measured ? { on: body.on, state: body.on ? 'matched' : 'off', gain_decibels: -3.2, held_by_peak: false, reason: null } : { on: body.on, state: 'not measured', gain_decibels: 0, held_by_peak: false, reason: 'the recording was not measured yet' }; });
  if (body.action === 'choose') tap.compare.chosen = body.player;
  return [playersReply()];
}
const ROUTES = {
  'GET /api/catalogue': catalogueGet,
  'POST /api/catalogue': (_query, body, headers) => cataloguePost(body, headers),
  'GET /api/catalogue/takes': (query) => [{ count: 2, takes: [
    { uuid: ASSET, grade: 0.92, title: 'Harbour at night', audition: { uuid: ASSET, first_sample: 48000, last_sample: 95999, sample_rate: 48000, is_part: true },
      reasons: [{ part: 'words', grade: 0.92, text: `Harbour at night (${query.get('words')})`, data_type: 'titles', entry_id: 11, confidence: null }, { part: 'words', grade: 0.5, text: null, data_type: 'descriptions', entry_id: 12, confidence: null }, { part: 'tempo', grade: 0.6, text: '120', data_type: null, entry_id: null, confidence: 0.8 }] },
    { uuid: MIX, grade: 0.4, title: null, audition: { uuid: MIX, first_sample: 0, last_sample: null, sample_rate: 48000, is_part: false }, reasons: [{ part: 'words', grade: 0.4, text: HOSTILE, data_type: 'titles', entry_id: 3, confidence: null }] },
  ] }],
  'GET /api/catalogue/stacks': () => [{ uuid: STACK, revision: 1, titles: [{ text: 'Harbour' }], members: [{ uuid: ASSET, role: 'take', is_current: false }, { uuid: MIX, role: 'mix', is_current: true }] }],
  'POST /api/catalogue/stacks': (_query, body) => { tap.compare = { players: [1, 2], chosen: 1, aligned: true, distance: 0, equally_loud: !!body.match }; tap.players[0].uuid = body.first; tap.players[1].uuid = body.second; return [{ aligned_by: 'timecode', offset: 0, notes: ['one channel is heard on both sides'], level: { difference: 3.1 } }]; },
  'GET /api/catalogue/notes': () => [{ uuid: ASSET, sample_rate: 48000, notes: tap.notes, cut_away: 1, not_followed: [] }],
  'POST /api/catalogue/notes': (_query, body) => notesPost(body),
  'GET /api/catalogue/unregistered': () => [{ files: tap.unregistered, count: tap.unregistered.length, complete: false, being_recorded: 0, folders: [], not_read: [] }],
  'POST /api/catalogue/unregistered': (_query, body) => { tap.unregistered = tap.unregistered.filter((file) => file.path !== body.path); return [{ ...tap.asset }]; },
  'GET /api/catalogue/tiers': () => [{ tiers: [{ name: 'hot', speed: 'hot', connected: true }, { name: 'vault', speed: 'cold', connected: false, reason: 'not connected' }], rules: {} }],
  'GET /api/import': (query) => (query.has('quarantine')
    ? [{ quarantine: [{ uuid: null, path: '/srv/assets/Quarantine/bad.wav', source_name: 'bad.wav', reasons: ['the sample rate is 44100'] }], closed: [] }]
    : [{ error: null, sources: [], stores: [{ store: '/srv/assets', open: true, assets: 12 }, { store: '/mnt/away', open: false }], uploads: [], watch: { waiting: 2, importing: 0, failed: [], error: null }, jobs: [{ job: 1, state: 'running' }] }]),
  'GET /api/ledger': () => [{ state: 'ready', head: { sequence: 40 }, missed: 0, scrub: { running: false, error: null, run: { number: 3, started: '2026-12-30T02:00:00Z', finished: '2026-12-30T02:40:00Z' }, outcomes: {}, problem_count: 2 } }],
  'GET /api/recording-player': () => [playersReply()],
  'POST /api/recording-player': (_query, body) => playerPost(body),
};
globalThis.fetch = async (address, options = {}) => {
  const url = new URL(String(address)), method = options.method ?? 'GET';
  const body = options.body ? JSON.parse(options.body) : null, headers = options.headers ?? {};
  tap.addresses.push(url.origin);
  (method === 'POST' ? tap.posts : tap.gets).push({ path: url.pathname, query: url.search, body, headers });
  const route = ROUTES[`${method} ${url.pathname}`];
  if (!route) return json({ error: 'no such route' }, 404);
  const usual = () => route(url.searchParams, body, headers);
  return json(...(method === 'POST' && tap.next[body.action]?.length ? tap.next[body.action].shift() : usual()));
};

/* ── the hands of the test ────────────────────────────────────────────────────────────────────────────────────── */

const stage = document.getElementById('assetsStage');
const screen = (name) => document.querySelector(`[data-ac-screen="${name}"]`);
/** The words of a screen as they were written, before the dots shortened them. */
const says = (name) => screen(name).dataset.acSays;
const key = (action, row) => [...document.querySelectorAll(`[data-ac="${action}"]`)].find((each) => row === undefined || each.dataset.acRow === String(row));
const press = (action, row) => key(action, row).click();
const posted = (path, action) => tap.posts.filter((post) => post.path === path && (!action || post.body.action === action));
const wait = async (ready, what) => assert.ok(await until(ready), typeof what === 'function' ? what() : what);
/** Types on the dot keyboard of the console, which a press has opened, and keeps the text with Enter. */
async function type(title, text, clear = true) {
  await wait(() => document.querySelector('.dm-kbd-title')?.textContent === `NAME · ${title}`, () => `the keyboard ${title} did not open: ${document.querySelector('.dm-kbd-title')?.textContent}`);
  if (clear) document.querySelector('.dm-kbd [data-k="CLEAR"]').click();
  for (const character of [...text, 'Enter']) document.dispatchEvent(new window.KeyboardEvent('keydown', { key: character, bubbles: true, cancelable: true }));
  assert.equal(document.querySelector('.dm-kbd'), null, 'the keyboard stayed open');
}
const pickInMenu = (words) => [...document.querySelectorAll('.dm-menu .dm-opt')].find((option) => option.textContent.includes(words)).click();
const clean = (what) => assert.deepEqual([...document.querySelectorAll('[data-hostile]')].map((element) => element.outerHTML.slice(0, 200)), [], what);

/* ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────── */

test('the words of the screens', () => {
  const person = (party) => ({ entry_id: 1, value: { kind: 'creator', party } });
  assert.equal(page.personWords(person({ who: 'person', names: [{ text: 'Ada' }], agreed: true })), 'CREATOR: Ada');
  assert.equal(page.personWords(person({ who: 'person', names: [{ text: 'Ada' }] })), 'CREATOR: NAME NOT AGREED');
  assert.equal(page.personWords(person({ who: 'person', names: [{ text: 'Ada' }], agreed: false })), 'CREATOR: NAME NOT AGREED');
  assert.equal(page.formatWords(undefined), 'NOT DECLARED');
  assert.equal(page.loudnessWords(undefined), 'NOT MEASURED');
  assert.equal(page.loudnessWords({ entry_id: 1, value: { integrated_loudness: { state: 'not_measured', reason: 'too short' } } }), 'NOT MEASURED: too short');
  assert.equal(page.reasonWords({ part: 'words', grade: 1, text: null }), 'WORDS: PRIVATE');
  assert.equal(page.clockWords(48000 * 3725, 48000), '01:02:05');
  assert.equal(page.bytesWords(23040000), '23.0 MB');
  assert.equal(page.matchWords({ on: true, state: 'matched', gain_decibels: -3.21, held_by_peak: true, reason: null }), '-3.2 DB PEAK');
  assert.match(page.lockWords('FORMAT', 'technical'), /^FORMAT IS LOCKED: A TECHNICAL FIELD/);
  assert.match(page.lockWords('RIGHTS', 'rights'), /^RIGHTS IS LOCKED: A RIGHTS FIELD/);
});

test('rules: nothing is asked while the face does not show, and it has no native text field', async () => {
  new page.AssetsView(stage).build();
  assert.equal(stage.querySelectorAll('.wbs-mod').length, 6);
  assert.deepEqual([...stage.querySelectorAll('.wbs-mod-does')].map((foot) => foot.textContent), ['ASSETS', 'DETAILS', 'AUDITION', 'NOTES', 'UNREGISTERED', 'STORE']);
  assert.deepEqual([...stage.querySelectorAll('.wbs-mod-top > span:last-child')].map((model) => model.textContent), ['', '', '', '', '', ''], 'the model number slot is not empty');
  assert.equal(stage.querySelectorAll('input, textarea, select').length, 0);
  await new Promise((resolve) => setTimeout(resolve, 1300));
  assert.equal(tap.gets.length + tap.posts.length, 0, 'the face asked the Tap while it did not show');
  assert.equal(says('says'), 'NO TAP');
  press('find-run');
  assert.equal(tap.gets.length + tap.posts.length, 0, 'a key asked the Tap before the Tap answered');
});

test('find: with no question every asset is listed; a question gives ranked takes and why', async () => {
  Shown.set(stage, true);
  await wait(() => says('says') === 'READY: 2 ASSETS', () => says('says'));
  await wait(() => says('take-0').startsWith(`0195D3A0 archived`), () => says('take-0'));
  assert.equal(says('find-count'), '1-2 OF 2');
  press('find-type-words');
  await type('FIND WORDS', 'harbour');
  await wait(() => says('take-0').startsWith('92% Harbour at night'), () => says('take-0'));
  assert.ok(tap.gets.some((get) => get.path === '/api/catalogue/takes' && get.query.includes('words=harbour') && get.query.includes('limit=8')));
  assert.ok(says('take-1').startsWith('40% 0195D3A0'), says('take-1'));
  press('find-pick', 0);
  await wait(() => says('why-0') === 'WORDS: Harbour at night (harbour)', () => says('why-0'));
  assert.equal(says('why-1'), 'WORDS: PRIVATE');
  assert.equal(says('why-2'), 'TEMPO: 120 (HEARD, 80 %)');
  assert.equal(screen('take-0').getAttribute('aria-selected'), 'true');
  clean('the list of takes');
});

test('one asset: its record, with a name only when that person agreed', async () => {
  await wait(() => says('titles').startsWith('Harbour at night'), () => says('titles'));
  assert.equal(says('asset'), '0195D3A0 archived REVISION 4');
  assert.equal(screen('asset').title, ASSET);
  assert.ok(says('descriptions').startsWith('Loons and a distant ferry'));
  assert.ok(says('people-0').startsWith('CREATOR: Ada Recordist'), says('people-0'));
  assert.ok(says('people-1').startsWith('CONTRIBUTOR: NAME NOT AGREED +1'), says('people-1'));
  assert.ok(!document.body.innerHTML.includes(SECRET_NAME), 'the name of a person who did not agree is on the page');
  assert.ok(says('formats').startsWith('WAVE 48000 HZ 24 BIT 2 CH'), says('formats'));
  assert.ok(says('loudness') === '-23.0 LUFS PEAK -1.2', says('loudness'));
  assert.ok(says('state').startsWith('approved'));
  assert.ok(says('hold').startsWith('NOT HELD'));
  assert.equal(says('place'), 'hot: 2026-12-30 21-00-00.wav');
  assert.ok(says('ancestors').startsWith('1 RECORDING') && says('descendants').startsWith('2 RECORDINGS'));
  assert.equal(stage.querySelector('.ac-mod img.ac-wave').getAttribute('src'), `${page.tapBase()}/api/proxies/picture?uuid=${ASSET}`);
  press('people-list');
  assert.ok(!document.querySelector('.dm-menu').textContent.includes(SECRET_NAME));
  clean('the list of people');
  document.querySelector('.dm-menu .dm-opt').click();
  press('lineage-descendants');
  const [known, unknown] = document.querySelectorAll('.dm-menu .dm-opt');
  assert.ok(!known.disabled && unknown.disabled, 'a recording that is not in the catalogue can be picked');
  document.body.click();
});

test('edit: a title is sent with the revision; a second editor is refused and told; technical and rights are locked', async () => {
  const before = tap.posts.length;
  press('edit-titles');
  await type('TITLE', 'Harbour at dawn');
  await wait(() => says('says') === 'TITLE KEPT', () => says('says'));
  const [change] = posted('/api/catalogue', 'change');
  assert.deepEqual(change.body, { action: 'change', entry_id: 11, value: { kind: 'main', texts: [{ language: 'en', text: 'Harbour at dawn' }, { language: 'fr', text: 'Le port la nuit' }] }, uuid: ASSET, revision: 4, source: { kind: 'operator' } });
  assert.ok(says('titles').startsWith('Harbour at dawn') && screen('asset').dataset.dm.includes('REVISION 5'));

  // somebody else saves between the read and the save of this page
  press('edit-descriptions');
  tap.asset.revision = 9;
  await type('DESCRIPTION', 'Mine');
  await wait(() => says('says').startsWith('DESCRIBED NOT CHANGED: SOMEBODY ELSE CHANGED THE ASSET'), () => says('says'));
  assert.ok(says('descriptions').startsWith('Loons and a distant ferry'), 'the change of the other editor was written over');
  assert.ok(screen('asset').dataset.dm.includes('REVISION 9'), 'the asset was not read again');

  const sent = tap.posts.length;
  for (const [name, words] of [['formats', 'FORMAT IS LOCKED: A TECHNICAL FIELD'], ['loudness', 'LOUDNESS IS LOCKED: A TECHNICAL FIELD'], ['rights', 'RIGHTS IS LOCKED: A RIGHTS FIELD']]) {
    assert.equal(stage.querySelector(`[data-ac-lock="${name}"]`).hidden, false, `${name} does not show LOCKED`);
    assert.ok(screen(name).title.includes(words), screen(name).title);
    press(`locked-${name}`);
    assert.ok(says('says').startsWith(words), says('says'));
    assert.equal(document.querySelector('.dm-kbd'), null, `${name} opened the keyboard`);
  }
  assert.equal(stage.querySelector('[data-ac-lock="titles"]').hidden, true);
  assert.equal(tap.posts.length, sent, 'a locked field sent a change');
  assert.equal(tap.posts.length - before, 2);
});

test('audition: player 1, MATCH shown and switched, A/B in the stack', async () => {
  press('player-load');
  await wait(() => posted('/api/recording-player', 'load').length === 1, 'no load');
  assert.deepEqual(posted('/api/recording-player', 'load')[0].body, { action: 'load', player: 1, uuid: ASSET, first_sample: 48000, last_sample: 95999 });
  await wait(() => says('player').startsWith('stopped 0195D3A0'), () => says('player'));
  assert.equal(screen('position').dataset.dm, '00:00:01');
  assert.equal(says('match'), 'MATCH OFF');
  press('player-match');
  await wait(() => says('match') === '-3.2 DB', () => says('match'));
  assert.equal(key('player-match').getAttribute('aria-pressed'), 'true');
  press('player-match');
  await wait(() => says('match') === 'MATCH OFF', () => says('match'));
  assert.equal(key('player-match').getAttribute('aria-pressed'), 'false');
  tap.measured = false;
  press('player-match');
  await wait(() => screen('match').dataset.dm === 'NOT MEASURED', () => says('match'));
  assert.ok(screen('match').title.includes('the recording was not measured yet'));
  tap.measured = true;
  press('player-match');
  press('player-play');
  await wait(() => key('player-play').getAttribute('aria-pressed') === 'true', 'PLAY is not lit');

  assert.equal(says('stack'), 'Harbour');
  assert.ok(says('first').startsWith('A take 0195D3A0') && says('second').startsWith('B mix 0195D3A0'), `${says('first')} / ${says('second')}`);
  press('stack-compare');
  await wait(() => posted('/api/catalogue/stacks', 'compare').length === 1, 'no compare');
  assert.deepEqual(posted('/api/catalogue/stacks', 'compare')[0].body, { action: 'compare', stack: STACK, first: ASSET, second: MIX, match: false });
  await wait(() => key('choose-first').getAttribute('aria-pressed') === 'true', 'A is not lit');
  assert.ok(says('compared').startsWith('ALIGNED BY timecode') && screen('compared').title.includes('one channel is heard on both sides'), screen('compared').title);
  press('choose-second');
  await wait(() => key('choose-second').getAttribute('aria-pressed') === 'true', 'B is not lit');
  assert.deepEqual(posted('/api/recording-player', 'choose')[0].body, { action: 'choose', player: 2 });
  assert.equal(key('choose-first').getAttribute('aria-pressed'), 'false');
});

test('notes: on the waveform at a sample; write, answer, close; a refusal is said', async () => {
  assert.ok(says('note-0').includes(HOSTILE) && screen('note-0').title.includes('nearest sample') && screen('note-0').title.includes('from the source'), screen('note-0').title);
  clean('the list of notes');
  assert.equal(says('note-count'), '2 NOTES, 1 CUT AWAY');
  const marks = () => [...stage.querySelectorAll('.ac-mark:not(.ac-mark-at)')].map((mark) => mark.style.left);
  assert.deepEqual(marks(), ['2%', '10%']);

  press('note-at');
  await type('SAMPLE OF THE NOTE', '144000');
  await wait(() => says('at').startsWith('00:00:03 SAMPLE 144000'), () => says('at'));
  press('note-write');
  await type('NOTE', 'Too loud here');
  await wait(() => says('says') === 'NOTE KEPT', () => says('says'));
  const added = posted('/api/catalogue/notes', 'add')[0].body;
  assert.deepEqual({ ...added, note: { ...added.note, identifier: '' } }, { action: 'add', uuid: ASSET, note: { identifier: '', text: 'Too loud here', position: { sample: 144000, sample_rate: 48000 } } });
  assert.match(added.note.identifier, /^note-[0-9a-f]{32}$/);
  assert.equal(marks().length, 3);

  press('note-pick', 1);
  assert.ok(says('answer-0').startsWith('ANSWER: Cut it'), says('answer-0'));
  press('note-answer');
  await type('ANSWER', 'Done in the mix');
  await wait(() => says('says') === 'ANSWER KEPT', () => says('says'));
  const answer = posted('/api/catalogue/notes', 'answer')[0].body;
  assert.deepEqual([answer.uuid, answer.note, answer.answer.text], [ASSET, 'own', 'Done in the mix']);
  press('note-done');
  await wait(() => says('says') === 'NOTE CLOSED', () => says('says'));
  assert.deepEqual(posted('/api/catalogue/notes', 'change')[0].body, { action: 'change', uuid: ASSET, note: 'own', state: 'done', revision: 3 });
  assert.equal(key('note-done').textContent, 'REOPEN');

  // a note of the source is changed on the source; somebody else was there first
  press('note-pick', 0);
  tap.notes[0].revision = 7;
  press('note-done');
  await wait(() => says('says').startsWith('NOTE NOT CHANGED: SOMEBODY ELSE'), () => says('says'));
  assert.equal(posted('/api/catalogue/notes', 'change')[1].body.uuid, SOURCE);
  // a recording under a legal hold: the Tap refuses, and its words are shown
  tap.next.change = [[{ error: 'the recording is under a legal hold: the state of a note stays' }, 400]];
  press('note-done');
  await wait(() => says('says') === 'NOTE: the recording is under a legal hold: the state of a note stays', () => says('says'));
  press('note-here');
  assert.ok(says('says').startsWith('PLAYER 1') || says('at').includes('SAMPLE'), says('says'));
});

test('unregistered: the files that the catalogue does not know, and REGISTER', async () => {
  assert.equal(says('file-count'), '2 FILES AND MORE');
  assert.equal(says('file-0'), 'take 7.wav');
  assert.equal(screen('file-0').title, '/recordings/old/take 7.wav');
  clean('the list of files');
  press('file-register');
  assert.equal(says('says'), 'PICK A FILE FIRST');
  press('file-pick', 0);
  assert.ok(says('file-facts').startsWith('23.0 MB NO UUID'), says('file-facts'));
  press('file-register');
  await wait(() => says('says') === 'REGISTERED take 7.wav', () => says('says'));
  assert.deepEqual(posted('/api/catalogue/unregistered')[0].body, { path: '/recordings/old/take 7.wav' });
  await wait(() => says('file-count') === '1 FILE AND MORE', () => says('file-count'));
});

test('store: import, quarantine, ledger and tiers are read; SET HOLD asks who and why; LIFT sends the token once', async () => {
  assert.equal(says('stores'), '1 OF 2 OPEN');
  assert.equal(says('jobs'), '1 JOB RUN');
  assert.equal(says('watch'), 'WATCH 2 WAIT');
  assert.ok(says('quarantine').startsWith('1 FILE'));
  assert.equal(says('ledger'), 'READY');
  assert.equal(says('checked'), 'CHECKED 2026-12-30');
  assert.equal(screen('problems').dataset.dm, '2 MISMATCHES');
  assert.ok(says('tiers').startsWith('2 TIERS 1 AWAY'));
  press('quarantine-list');
  assert.ok(document.querySelector('.dm-menu').textContent.includes('bad.wav: the sample rate is 44100'));
  document.body.click();

  await wait(() => says('held') === 'NOT HELD', () => says('held'));
  press('hold-set');
  await type('HOLD: YOUR NAME', 'Keeper');
  await type('HOLD: WHY', 'A claim came');
  await wait(() => says('says') === 'HOLD PLACED', () => says('says'));
  assert.deepEqual(posted('/api/catalogue', 'hold')[0].body, { action: 'hold', uuid: ASSET, by: 'Keeper', why: 'A claim came' });
  assert.equal(posted('/api/catalogue', 'hold')[0].headers.Authorization, undefined);
  assert.equal(screen('held').dataset.dm, 'HELD 1');
  assert.ok(says('hold').startsWith('HELD: held by hold-1'));

  press('hold-lift');
  await type('LIFT: YOUR NAME', 'Keeper');
  await type('LIFT: WHY', 'Settled');
  await type('LIFT: TOKEN OF THE TAP', 'wrong');
  await wait(() => says('says') === 'NOT LIFTED: a privileged action needs the token of this computer', () => says('says'));
  press('hold-lift');
  await type('LIFT: YOUR NAME', 'Keeper');
  await type('LIFT: WHY', 'Settled');
  // the keyboard asks again and is empty: the page did not keep what was typed before
  await wait(() => document.querySelector('.dm-kbd-title')?.textContent === 'NAME · LIFT: TOKEN OF THE TAP', 'the token is not asked again');
  await type('LIFT: TOKEN OF THE TAP', TOKEN, false);
  await wait(() => says('says') === 'HOLD LIFTED', () => says('says'));
  const lifts = posted('/api/catalogue', 'lift');
  assert.deepEqual(lifts.at(-1).body, { action: 'lift', hold: 'hold-1', by: 'Keeper', why: 'Settled' });
  assert.equal(lifts.at(-1).headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(tap.posts.filter((post) => post.headers.Authorization).length, 2, 'the token went with another request');
  const kept = JSON.stringify([Object.entries(window.localStorage), Object.entries(window.sessionStorage)]) + document.documentElement.outerHTML;
  assert.ok(!kept.includes(TOKEN), 'the token is kept in the page');
  assert.equal(window.localStorage.length + window.sessionStorage.length, 0, 'the face keeps something in the storage of the browser');
});

test('rules: every request went to tapBase(), and nothing more is asked when the face is put away', async () => {
  assert.deepEqual([...new Set(tap.addresses)], [new URL(page.tapBase()).origin]);
  assert.equal(stage.querySelectorAll('input, textarea, select').length, 0);
  clean('the whole face');
  Shown.set(stage, false);
  await new Promise((resolve) => setTimeout(resolve, 300));
  const asked = tap.gets.length + tap.posts.length;
  await new Promise((resolve) => setTimeout(resolve, 1300));
  assert.equal(tap.gets.length + tap.posts.length, asked, 'the face asked the Tap while it did not show');
});
