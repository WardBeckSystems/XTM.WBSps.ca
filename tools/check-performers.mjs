/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-performers.mjs: tests what an import does to the list of performers, and where the AIR SPACE puts them
 * (SUB MODULE - Performers.WBSps.ca/web). The data here is made up. The parsers of the reports have their own tests (SUB MODULE - Performers.WBSps.ca/wireless).
 *
 * Reads:   SUB MODULE - Performers.WBSps.ca/web
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, node_modules
 * Usage:   node tools/check-performers.mjs
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const kept = new Map();
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, value); } };
globalThis.window = new EventTarget();
beforeEach(() => kept.clear());

const ENTRY = 'virtual-performers';
const FILES = ['import', 'preview', 'store', 'floors', 'spot', 'families', 'picture', 'export', 'spectrum', 'reservations', 'air-look', 'analyzer', 'voice', 'credentials'];
const { output } = await build({
  input: ENTRY, cwd: ROOT, write: false, output: { format: 'esm' }, logLevel: 'silent', moduleTypes: { '.css': 'empty' }, external: [/wireless\/wireless/],
  plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? FILES.map((file) => `export * from ${JSON.stringify(`${ROOT}SUB MODULE - Performers.WBSps.ca/web/${file}.ts`)};`).join('\n') : null) }],
});
const performers = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
/** The same code loaded as a new page does: it reads the list of instruments again. */
const fresh = () => import(`data:text/javascript;base64,${Buffer.from(`${output[0].code}\n// fresh`).toString('base64')}`);
const row = (name, group, frequency, more = {}) => ({ name, group, frequency, ear: false, equipment: '', categories: {}, ...more });
const TABLE = 'ZONE,GROUP,DEVICE,NAME,FREQ,COLOUR\n04.NEWS,,Pack PSM900,Ann,513.35,red\n04.NEWS,Desk,Handheld,Ben,600,\n04.NEWS,,Handheld,,601.5,blue\n04.NEWS,,Handheld,Ben,42,blue\n';

test('a table keeps every column: the unknown one is a category, and the zone stands in for an empty group', () => {
  const table = performers.readTable(TABLE), rows = performers.tableRows(table);
  assert.deepEqual(table.roles, ['ZONE', 'GROUP', 'TYPE', 'NAME', 'FREQUENCY', 'CATEGORY']);
  assert.deepEqual(rows.map(({ name, group, frequency, ear }) => [name, group, frequency, ear]),
    [['Ann', '04.NEWS', '513.350', true], ['Ben', 'Desk', '600.000', false], ['Handheld 601.500', '04.NEWS', '601.500', false], ['Ben', '04.NEWS', '', false]]);
  assert.deepEqual(rows[0].categories, { EQUIPMENT: 'Pack PSM900', ZONE: '04.NEWS', COLOUR: 'red' });
});

test('a role for one column goes away from the column that had it', () => {
  const table = performers.readTable(TABLE), roles = performers.withRole(table.roles, 5, 'GROUP');
  assert.deepEqual(roles, ['ZONE', 'CATEGORY', 'TYPE', 'NAME', 'FREQUENCY', 'GROUP']);
  assert.equal(performers.tableRows({ ...table, roles })[0].group, 'red');
});

test('a file for a different module is refused with the name of its module', () => {
  const bytes = (text) => new TextEncoder().encode(text);
  assert.throws(() => performers.checkKind('SOUNDBASE', bytes('%PDF-1.6')), /Use the PDF module/);
  assert.throws(() => performers.checkKind('CSV', bytes('\uFEFF<?xml version="1.0"?>\n<html>')), /Use the IAS module/);
  assert.throws(() => performers.checkKind('SOUNDBASE', bytes('PK\u0003')), /Save it in the format/);
  for (const [source, text] of [['PDF', '%PDF-1.6'], ['IAS', 'PK'], ['WWB', 'PK'], ['CSV', 'PK'], ['WWB', '<show>'], ['CSV', TABLE]]) performers.checkKind(source, bytes(text));
});

test('each row has its state against the running list', () => {
  performers.merge([row('Ann', 'Desk', '500.000'), row('Ben', 'Desk', '501.000')]);
  const rows = [row('ann', 'desk', '500'), row('Ben', 'Desk', '502.000'), row('Cy', 'Desk', '501.000'), row('Di', 'Desk', '503.000')];
  const found = performers.compare(rows, performers.groups(), '');
  assert.deepEqual(found.map(({ state, listed }) => [state, listed]), [['SAME', '500.000'], ['CHANGES', '501.000'], ['CLASH', 'Ben (DESK)'], ['NEW', '']]);
  assert.equal(performers.compare(rows, performers.groups(), 'OTHER')[0].state, 'CLASH', 'in a different group it is a different performer');
});

test('the preview changes nothing, and the push keeps what the person set', () => {
  performers.merge([row('Ann', 'Desk', '500.000')]);
  const all = performers.groups();
  Object.assign(all[0].performers[0], { microphone: 'flow', role: 'PRESENTER', picture: 'data:' });
  performers.save(all);
  const rows = [row('Ann', 'Desk', '510.000', { categories: { COLOUR: 'red' } }), row('Ben', 'Desk', '490.000')], after = performers.listAfter(rows, all, '');
  assert.deepEqual(after.map(({ name, frequency, added }) => [name, frequency, added]), [['Ben', '490.000', true], ['Ann', '510.000', true]]);
  assert.equal(performers.groups()[0].performers.length, 1);
  assert.equal(performers.merge(rows), 2);
  const { microphone, role, picture, microphoneFrequency, categories } = performers.groups()[0].performers[0];
  assert.deepEqual([microphone, role, picture, microphoneFrequency, categories], ['flow', 'PRESENTER', 'data:', '510.000', { COLOUR: 'red' }]);
});

test('the filter needs each word of the search, and the group, state and category', () => {
  const [one] = performers.compare([row('Ann', 'Desk', '500.000', { categories: { COLOUR: 'red' } })], [], '');
  const passes = (more) => performers.passes(one, { ...performers.NO_FILTER, ...more });
  assert.ok(passes({ search: 'ann 500 red' }) && passes({ group: 'DESK', state: 'NEW', category: 'COLOUR: red' }));
  assert.ok(!passes({ search: 'ann blue' }) && !passes({ state: 'SAME' }) && !passes({ category: 'COLOUR: blue' }));
});

test('PLACE ALL reads the floor from the name, and leaves a placed group where it is', () => {
  const group = (name, spot) => ({ name, performers: [], ...(spot && { spot }) }), spot = { floor: '1', across: 0.5, ahead: 0 };
  const made = performers.placeAll([group('04.NEWS'), group('04.DESK'), group('GUESTS'), group('10 MICS', spot)], performers.floors());
  const levelOf = (place) => made.floors.find((floor) => floor.id === made.all[place].spot.floor).level;
  assert.deepEqual([0, 1, 2].map(levelOf), [4, 4, 1]);
  assert.deepEqual(made.all[3].spot, spot);
  assert.notDeepEqual(made.all[0].spot, made.all[1].spot, 'two groups of one floor are not on one point');
});

test('a performer is at the place of the group, or at its own; a venue that is gone gives no place', () => {
  const person = (name, spot) => ({ ...performers.newPerformer(name), ...(spot && { spot }) }), own = { floor: '1', across: 0, ahead: 1 };
  const all = [{ name: 'A', spot: { floor: '1', across: 0, ahead: 0 }, performers: [person('one'), person('two', own)] }, { name: 'B', spot: { floor: '9', across: 0, ahead: 0 }, performers: [person('three')] }];
  assert.deepEqual(performers.placedPerformers(all, performers.floors()).map(({ name, own: alone }) => [name, alone]), [['one', false], ['two', true]]);
});

test('a frequency of two performers is found, and one of a single performer is not', () => {
  performers.merge([row('Ann', 'Desk', '500.000'), row('Ann', 'Desk', '500.000', { ear: true }), row('Ben', 'Desk', '501.000'), row('Cy', 'Hall', '501.000')]);
  assert.deepEqual([...performers.repeatedFrequencies(performers.groups())], [['501.000', ['Ben (DESK)', 'Cy (HALL)']]]);
});

test('a spot comes back from its point, and stays on the floor', () => {
  // a round floor, 10 by 6 metres, with its middle at 20 ahead
  const place = {
    clamp: (across, ahead) => { const reach = Math.max(1, Math.hypot(across, ahead)); return [across / reach, ahead / reach]; },
    toWorld: (across, ahead) => [across * 10, 20 + ahead * 6], fromWorld: (across, ahead) => [across / 10, (ahead - 20) / 6],
  };
  assert.deepEqual(performers.pointOf(place, { across: 0.5, ahead: -0.5 }), [5, 17]);
  const back = performers.spotOf(place, 5, 17), edge = performers.spotOf(place, 50, 20);
  assert.deepEqual([back.across, back.ahead, edge.across, edge.ahead].map((value) => Math.round(value * 1000) / 1000), [0.5, -0.5, 1, 0]);
});

test('groups that start alike are one family, in the order of their names', () => {
  const names = ['10.ST.41', 'CBC ENG', '04.ST.53', '10 CBC MICS', '.MN', '04.ST.50', "SIMPLE PLAN IEM'S", 'SIMPLE PLAN BACKLINE', '101.HALL'];
  assert.deepEqual(performers.familiesOf(names).map(({ name, slots }) => [name, slots]),
    [['04', [5, 2]], ['10', [3, 0]], ['101', [8]], ['CBC', [1]], ['MN', [4]], ['SIMPLE', [7, 6]]]);
});

test('a link is a web address; a closed site is named, and an open one is asked', () => {
  const address = performers.webAddress;
  for (const text of ['javascript:alert(1)', 'data:image/png,x', 'not a link', 'word', '']) assert.equal(address(text), null, text);
  assert.equal(address('linkedin.com/in/name').href, 'https://linkedin.com/in/name');
  assert.equal(performers.closedSite(address('https://ca.linkedin.com/in/name')), 'LinkedIn');
  assert.equal(performers.closedSite(address('https://media.licdn.com/picture.jpg')), undefined, 'the address of a picture is no profile');
  assert.equal(performers.closedSite(address('https://notlinkedin.com/in/name')), undefined);
  assert.equal(performers.profileRequest(address('https://github.com/name')).ask, 'https://api.github.com/users/name');
  assert.equal(performers.profileRequest(address('https://bsky.app/profile/name.example')).field, 'avatar');
  assert.equal(performers.profileRequest(address('https://social.example/@name')).ask, 'https://social.example/api/v1/accounts/lookup?acct=name');
  assert.equal(performers.profileRequest(address('https://example.org/picture.png')), null);
});

test('the exports have each field, and the CSV comes back as rows', () => {
  const ann = { ...performers.newPerformer('Ann'), microphone: 'flow-1', auxiliary: 2, microphoneFrequency: '500.000', earFrequency: '600.000', role: 'PRESENTER', picture: 'data:image/jpeg;base64,AA', pictureLink: 'https://example.org/a',
    spot: { floor: '1', across: 0, ahead: 0 }, categories: { ZONE: '=A+1', NAME: 'say "hi", you' } };
  const all = [{ name: 'DESK', performers: [ann] }], names = { floors: performers.floors(), flows: [['flow-1', 'MIC 1']] };
  const text = performers.csvText(all, names), [heading, line] = performers.table(text.replace(/^\uFEFF/, ''));
  assert.deepEqual(heading, ['PICTURE', 'PICTURE LINK', 'NAME', 'GROUP NAME', 'ROLE', 'VENUE', 'FREQUENCY MHz', 'MICROPHONE', 'IN-EAR FROM', 'IN-EAR MHz', 'ZONE', 'OVERFLOW NAME']);
  assert.deepEqual(line, ['data:image/jpeg;base64,AA', 'https://example.org/a', 'Ann', 'DESK', 'PRESENTER', performers.floors()[0].name, '500.000', 'MIC 1', 'AUX 2', '600.000', "'=A+1", 'say "hi", you']);
  const [row] = performers.tableRows(performers.readTable(text));
  assert.deepEqual([row.name, row.group, row.frequency, row.categories.PICTURE], ['Ann', 'DESK', '500.000', undefined]);
  const [group] = JSON.parse(performers.jsonText(all, names)).groups;
  assert.deepEqual([group['GROUP NAME'], group.performers[0].NAME, group.performers[0].flow, group.performers[0].OVERFLOW], ['DESK', 'Ann', 'flow-1', ann.categories]);
});

test('the spectrum has each frequency in its venue, and knows a shared one', () => {
  const person = (name, microphoneFrequency, earFrequency, spot) => ({ ...performers.newPerformer(name), microphoneFrequency, earFrequency, spot });
  const all = [{ name: 'DESK', spot: { floor: '1', across: 0, ahead: 0 }, performers: [person('Ann', '500.100', '600'), person('Ben', '490,5', '', { floor: '2', across: 0, ahead: 0 })] },
    { name: 'FIELD', spot: { floor: 'gone', across: 0, ahead: 0 }, performers: [person('Cat', '500.1', 'none')] }];
  const carriers = performers.carriersOf(all, [{ id: '1' }, { id: '2' }]);
  assert.deepEqual(carriers.map(({ megahertz, performer, kind, floor, slot }) => [megahertz, performer, kind, floor, slot]),
    [[490.5, 'Ben', 'microphone', '2', 0], [500.1, 'Ann', 'microphone', '1', 0], [500.1, 'Cat', 'microphone', '', 1], [600, 'Ann', 'ear', '1', 0]]);
  assert.deepEqual([...performers.sharedFrequencies(carriers)], [500.1]);
  assert.equal(carriers.filter((carrier) => performers.isShown(carrier, { groups: ['FIELD'], floors: ['2'], kinds: ['ear'] })).length, 1);
});

test('a place has the rules of the places around it, and can change them', () => {
  const edit = (change) => { const all = performers.reservations(); change(all); performers.saveReservations(all); return performers.reservations(); };
  const at = (megahertz, venue = '') => performers.verdictOf(megahertz, performers.rulesInVenue(performers.reservations(), venue)).effect;
  assert.equal(at(100), null, 'with no country there are no rules');
  edit((all) => { all.here = 'canada/ontario'; });
  assert.deepEqual([at(100), at(2420), at(500)], ['RESERVED', 'SHARED', null], 'a province has the bands of its country');
  edit((all) => { performers.addPlace(all, 'TORONTO'); performers.pushChannel(all, '19'); });
  edit((all) => performers.addPlace(all, 'ARENA'));
  assert.deepEqual([at(502), at(507)], ['RESERVED', null], 'a building has the television channels of its city');
  const arena = edit((all) => performers.pushChannel(all, '19')).here;
  assert.equal(at(502), null, 'an inherited channel goes off in the building only');
  edit((all) => performers.addRule(all, { kind: 'RULE', name: 'LICENCE', from: 452, to: 451, effect: 'OPEN' }));
  assert.deepEqual([at(451.5), at(453)], ['OPEN', 'RESERVED'], 'an open rule frees its own part of a reserved band');
  edit((all) => { performers.addPlace(all, 'STAGE'); performers.setVenue(all, '2'); performers.addRule(all, { kind: 'ANTENNA', name: 'MAST', from: 451.5, to: 451.5, effect: 'RESERVED' }); });
  edit((all) => { all.here = arena; });
  assert.deepEqual([at(451.5, '1'), at(451.5, '2')], ['OPEN', 'RESERVED'], 'a zone acts in its own venue only');
  edit((all) => { all.here = all.places.find(({ name }) => name === 'TORONTO').id; });
  assert.deepEqual([at(502), at(451.5)], ['RESERVED', 'RESERVED'], 'the city stays as it was');
  const left = edit((all) => performers.removePlace(all));
  assert.deepEqual([left.here, left.places.some(({ name }) => name === 'ARENA' || name === 'STAGE')], ['canada/ontario', false]);
  assert.throws(() => edit((all) => performers.addRule(all, { kind: 'RULE', name: 'NO', from: 0, to: 5, effect: 'OPEN' })), /MHz/);
  edit((all) => performers.setEffect(all, 'canada:FM Broadcast', 'OFF'));
  assert.equal(at(100), null);
  kept.set('xtm.performers.reservations.v1', '{"places":[{"id":"canada"},5],"here":"gone"}');
  assert.equal(performers.reservations().here, '');
});

test('the channels and bands of the data are right', () => {
  const channel = (country, name) => performers.channelsOn([{ id: country, rules: [], effects: {} }]).find((one) => one.name === name);
  for (const [country, name, from, to] of [['canada', '14', 470, 476], ['canada', '36', 602, 608], ['united-kingdom', '21', 470, 478], ['australia', '28', 526, 533]])
    assert.deepEqual([channel(country, name).from, channel(country, name).to], [from, to], `${country} ${name}`);
  for (const country of performers.reservations().places.filter(({ parent }) => !parent)) {
    const rules = performers.rulesOn([country]);
    assert.ok(rules.length >= 12 && rules.every(({ from, to }) => from > 0 && to >= from), country.name);
  }
});

test('each group has a mark of its own, and near markers go in a pile', () => {
  const marks = Array.from({ length: performers.GROUP_SLOTS }, (_, slot) => JSON.stringify(performers.markOf(slot)));
  assert.equal(new Set(marks).size, performers.GROUP_SLOTS);
  assert.deepEqual(performers.pile([0, 4, 8, 11, 30], 10), [0, 1, 2, 0, 0]);
  assert.deepEqual([470, 475.9, 476, 607, 608, 400].map(performers.televisionChannel), [14, 14, 15, 36, null, null]);
});

/** A trace of 461 levels: noise near -98 dBm, and a carrier of `over` decibels at `offset` MHz from the middle of 2 MHz. */
const airTrace = (over, offset = 0) => Array.from({ length: 461 }, (_, place) => -98 + (place % 5) + over * Math.exp(-(((place - 230 - offset * 230) / 10) ** 2)));

test('the air at a frequency is active with a carrier there, and dead with none or with one beside it', () => {
  const judged = (levels) => performers.judge({ time: 0, megahertz: 518.2, spanMegahertz: 2, levels: performers.keptLevels(levels).join() }).isActive;
  assert.deepEqual([airTrace(50), airTrace(0), airTrace(50, 0.5), airTrace(8)].map(judged), [true, false, false, false]);
  assert.ok(performers.keptLevels(airTrace(50)).length <= 241);
  const look = { time: 0, megahertz: 518.2, spanMegahertz: 2, levels: '1,2,3' };
  assert.deepEqual([performers.lookAt(look, 518.2), performers.lookAt(look, 518.3), performers.lookAt({ ...look, levels: 'x,y,z' }, 518.2), performers.lookAt(undefined, 1)], [look, null, null, null]);
});

test('the analyzer gets the centre and then the span, and its trace is read once', async () => {
  const sent = [];
  let taken = null;
  kept.set('xtm.bench.devices', JSON.stringify([{ id: 'sa', model: 'N9340B', link: 'usb' }]));
  globalThis.fetch = async (address, { body }) => {
    sent.push(`${address.split('/').at(-1)} ${body}`);
    const said = address.endsWith('/set') ? { readings: [{ question: ':FREQuency:CENTer?', value: String(taken ?? JSON.parse(body).value) }, { question: ':FREQuency:SPAN?', value: String(JSON.parse(body).value) }] }
      : { answer: body === ':TRACe1:DATA?' ? airTrace(50).join(',') : '0.001' };
    return { ok: true, status: 200, json: async () => said };
  };
  const { lookWithAnalyzer } = await fresh();
  const look = await lookWithAnalyzer(518.2);
  assert.deepEqual(sent, ['set {"control":"FREQUENCY/TUNE/CENTER","value":518200000}', 'set {"control":"FREQUENCY/TUNE/SPAN","value":2000000}', 'query :SENSe:SWEep:TIME?', 'query :TRACe1:DATA?']);
  assert.ok(performers.judge(look).isActive && look.megahertz === 518.2);
  taken = 1e9;
  await assert.rejects(lookWithAnalyzer(518.2), /DID NOT TAKE THE CENTER/);
});

test('a speaker of the rundown is a performer, and a new name is no second person', () => {
  assert.equal(performers.keepSpeaker({ name: 'SPEAKER 4', organization: '', title: '' }), true);
  performers.keepSpeaker({ name: 'ADA', organization: 'WBS', title: 'NOISE' }, 'SPEAKER 4');
  const [group] = performers.groups();
  assert.equal(group.name, performers.SPEAKERS);
  assert.deepEqual(group.performers.map(({ name, role, categories }) => [name, role, categories]), [['ADA', 'PRESENTER', { ORGANIZATION: 'WBS', TITLE: 'NOISE' }]]);
  performers.keepSpeaker({ name: 'ADA', organization: '', title: 'NOISE' });
  assert.deepEqual(performers.groups()[0].performers[0].categories, { TITLE: 'NOISE' });
  performers.save(Array.from({ length: performers.GROUP_SLOTS }, (_, place) => ({ name: `G${place}`, performers: [] })));
  assert.equal(performers.keepSpeaker({ name: 'BOB', organization: '', title: '' }), false, 'every group is used');
});

test('a carrier has its offset and its width, and the neighbours are the others', () => {
  const levels = Array.from({ length: 121 }, () => -100);
  for (const place of [62, 63, 64]) levels[place] = -40;
  levels[20] = -60; levels[100] = -50;
  const look = { time: 1, megahertz: 500, spanMegahertz: 1.2, levels: levels.join() };
  assert.deepEqual(performers.carrierIn(look), { offset: 20, width: 30 });
  assert.equal(performers.carrierIn({ ...look, levels: levels.map(() => -100).join() }), null);
  const wide = { ...look, spanMegahertz: 120 };
  assert.deepEqual(performers.neighboursIn(wide).map(({ megahertz }) => megahertz), [502, 540, 460]);
  assert.equal(performers.decidingLook([wide, look]), look);
});

test('a voice has its level, its pitch and its bands; silence has none', () => {
  const rate = 48000, samples = new Float32Array(rate * 4);
  // a tone of 120 hertz with its harmonics for two seconds, then only a little noise
  for (let place = 0; place < samples.length; place++) {
    samples[place] = (((place * 7919) % 1000) / 1000 - 0.5) * 1e-4;
    if (place < rate * 2) for (const harmonic of [1, 2, 3, 4]) samples[place] += (0.1 / harmonic) * Math.sin((2 * Math.PI * 120 * harmonic * place) / rate);
  }
  const voice = performers.judgeVoice(samples, rate);
  assert.ok(voice.hasVoice && Math.abs(voice.pitch - 120) <= 2, `pitch ${voice.pitch}`);
  assert.ok(Math.abs(voice.level + 21.5) < 1, `level ${voice.level}`);
  assert.ok(voice.noise < -80, `noise ${voice.noise}`);
  assert.equal(voice.bands.split(',').length, performers.BANDS.length);
  assert.equal(voice.bands.split(',')[performers.BANDS.indexOf(125)], '0');
  assert.match(performers.toneOf(voice), /^LOW VOICE · WARM/);
  assert.equal(performers.toneOf(performers.judgeVoice(new Float32Array(rate), rate)), 'NO VOICE HEARD');
});

test('the C2PA data of a picture is read, and a picture with none gives null', () => {
  const text = (words) => [...new TextEncoder().encode(words)];
  const box = (type, inside) => { const length = inside.length + 8; return [length >>> 24, (length >> 16) & 255, (length >> 8) & 255, length & 255, ...text(type), ...inside]; };
  const labelled = (label, ...inside) => box('jumb', [...box('jumd', [...Array(16).fill(0), 3, ...text(label), 0]), ...inside.flat()]);
  const json = (value) => box('json', text(JSON.stringify(value)));
  // the claim as CBOR: a map of two texts
  const word = (words) => [0x78, words.length, ...text(words)];
  const claim = box('cbor', [0xa2, ...word('dc:title'), ...word('face.png'), ...word('claim_generator'), ...word('Camera_App/2.0 more')]);
  const store = labelled('c2pa', labelled('urn:one', labelled('c2pa.claim', claim), labelled('c2pa.assertions',
    labelled('c2pa.actions', json({ actions: [{ action: 'c2pa.created', when: '2026-12-01', digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' }] })),
    labelled('stds.schema-org.CreativeWork', json({ author: [{ name: 'Ada' }] })))));
  const head = [0x89, ...text('PNG'), 13, 10, 26, 10], chunk = (name, inside) => [0, 0, inside.length >> 8, inside.length & 255, ...text(name), ...inside, 0, 0, 0, 0];
  assert.deepEqual(performers.credentialsIn(Uint8Array.from([...head, ...chunk('IHDR', [1, 2]), ...chunk('caBX', store)])),
    { title: 'face.png', madeWith: 'Camera App 2.0', signedBy: '', signedAt: '2026-12-01', authors: ['Ada'], actions: ['created'], isFromMachine: true });
  assert.equal(performers.credentialsIn(Uint8Array.from([...head, ...chunk('IHDR', [1, 2])])), null);
});
