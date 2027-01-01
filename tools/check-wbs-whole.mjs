#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-wbs-whole.mjs: checks that the whole-console .WBS file keeps one copy of the LOGIC programs (issue #89), and
 * that the MXL (Media eXchange Layer) VIDEO names reach it (#189, #196).
 *
 *   TAP on    the export leaves `xtm.logic.programs` out of the browser section (logic.json in tap.files holds it)
 *   TAP off   the export keeps the browser copy (it is then the only copy)
 *   import    with logic.json from the TAP: the key is not written, the old copy of this browser is removed
 *   import    TAP failed: nothing is removed
 *   names     the PTZ (Pan-Tilt-Zoom) camera names (`xtm.ptz.names`) and the video router's monitor names (`xtm.vrouter.names`), kept
 *             in STATEBASE and mirrored in localStorage, go into the file's scribble group as JSON (JavaScript Object Notation) and come back
 *             as the same text; the Tap's own copies (ptz.json, vrouter.json, statebase.json) ride in tap.files
 *
 * Why: src/config/config-whole.ts had both copies in the file (367 kilobytes each). Runs config-whole.ts with stub storage.
 *
 * Usage: node tools/check-wbs-whole.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';

/** Makes a stub Storage from a plain object. Why: config-whole.ts reads localStorage and sessionStorage. */
function store(initialEntries = {}) {
  const entries = new Map(Object.entries(initialEntries));
  return { get length() { return entries.size; }, key: (position) => [...entries.keys()][position] ?? null, getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, String(value)), removeItem: (key) => entries.delete(key), entries };
}
globalThis.location ??= { protocol: 'http:', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173' };
globalThis.sessionStorage = store();
const NAMES = { 'xtm.ptz.names': '{"1":"WIDE","9":"JIB"}', 'xtm.vrouter.names': '{"rx-1":"MON 1"}' };
globalThis.localStorage = store({ 'xtm.logic.programs': '[{"id":"a","mode":"off"}]', 'xtm.theme': 'mxl', ...NAMES });

const out = await build({ input: 'src/config/config-whole.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const wbsWhole = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
const has = (bundle) => Object.values(bundle).some((group) => 'xtm.logic.programs' in group);
const tap = { files: { 'logic.json': { programs: [] } } };

check(!has(wbsWhole.browserSettings(tap)), 'TAP on: the browser copy of the LOGIC programs is in the file');
check(has(wbsWhole.browserSettings(null)), 'TAP off: the browser copy of the LOGIC programs is not in the file');
check(has(wbsWhole.browserSettings({ files: {} })), 'TAP without logic.json: the browser copy is not in the file');

const set = [], removed = [];
wbsWhole.restoreBrowser({ selectors: { 'xtm.logic.programs': [], 'xtm.x': 1 } }, (key) => set.push(key), tap, (key) => removed.push(key));
check(!set.includes('xtm.logic.programs') && set.includes('xtm.x'), `import with logic.json wrote ${set.join(', ')}`);
check(removed.includes('xtm.logic.programs'), 'import with logic.json kept the old browser copy');
const removed2 = [];
wbsWhole.restoreBrowser({}, () => {}, null, (key) => removed2.push(key));
check(!removed2.length, 'import, TAP failed: the browser copy was removed');

// the MXL VIDEO names (#189, #196): in the scribble group, as JSON, and back as the same text
const tapFiles = { files: { 'ptz.json': { cameras: [{ number: 1, name: 'WIDE' }] }, 'vrouter.json': { aliases: { 'rx-1': 'MON 1' } }, 'statebase.json': {} } };
const exported = JSON.parse(JSON.stringify(wbsWhole.browserSettings(tapFiles)));
for (const [key, value] of Object.entries(NAMES)) {
  check(JSON.stringify(exported.scribble?.[key]) === JSON.stringify(JSON.parse(value)), `${key} is not in the scribble group of the file`);
}
const back = new Map();
wbsWhole.restoreBrowser(exported, (key, value) => back.set(key, value), tapFiles, () => {});
for (const [key, value] of Object.entries(NAMES)) check(back.get(key) === JSON.stringify(JSON.parse(value)), `${key} did not come back from the file`);

// a file that is shared (security, site-building-tools #41): no password goes out, no markup comes in
localStorage.setItem('xtm.vlc', '{"host":"127.0.0.1","port":8080,"password":"s3cret","connected":true}');
const shared = JSON.parse(JSON.stringify(wbsWhole.browserSettings(null)));
check(!JSON.stringify(shared).includes('s3cret'), 'the VLC password is in the file');
// no access token either (site-building-tools #141), and what the carousels keep in the TAP is in the file: small, and not a secret
const REFERENCE = { 'file-1': { uuid: '019b7141-0000-7000-8000-000000000001', sha256: 'a'.repeat(64), bytes: 9, name: 'HORN', type: 'audio/wav' } };
localStorage.setItem('placements.token', 'github_s3cret');
localStorage.setItem('xtm.carousel.kept.v1', JSON.stringify(REFERENCE));
const kept = JSON.parse(JSON.stringify(wbsWhole.browserSettings(null)));
check(!JSON.stringify(kept).includes('github_s3cret'), 'the token of the placements editor is in the file');
check(JSON.stringify(kept).includes(REFERENCE['file-1'].uuid), 'the references of the carousels are not in the file');
const restored = new Map();
wbsWhole.restoreBrowser({ ...kept, selectors: { ...kept.selectors, 'placements.token': 'of another person' } }, (key, value) => restored.set(key, value), null, () => {});
check(JSON.stringify(JSON.parse(restored.get('xtm.carousel.kept.v1') ?? '0')) === JSON.stringify(REFERENCE), 'the references of the carousels did not come back');
check(!restored.has('placements.token'), 'a file wrote an access token');
const written = new Map(), refused = [];
const restore = (browser) => { written.clear(); refused.length = 0; wbsWhole.restoreBrowser(browser, (key, value) => written.set(key, value), null, () => {}, (key) => localStorage.getItem(key), refused); };
restore(shared);
check(written.get('xtm.vlc')?.includes('s3cret'), 'the import lost the VLC password of this browser');
restore({ selectors: { 'xtm.vlc': { host: 'elsewhere', port: 8080 } } });
check(!written.get('xtm.vlc')?.includes('s3cret'), 'the VLC password of this browser went to another address');
for (const [key, value] of [
  ['xtm.crew.groups.v1', [{ name: '<img src=x onerror=alert(1)>' }]],
  ['xtm.crew.groups.v1', '[{"name":"\\u003cimg src=x onerror=alert(1)>"}]'],
  ['xtm.sports.v1', { people: [{ id: 'a" autofocus onfocus="alert(1)' }] }],
  ['xtm.sports.v1', { people: [{ id: 'a" tabindex=1 onfocus="alert(1)' }] }],
  ['xtm.sports.v1', { people: [{ id: 'a"onfocus="alert(1)' }] }],
  ['xtm.<svg>', 1],
]) {
  restore({ selectors: { [key]: value } });
  check(!written.size && refused.length === 1, `markup was written: ${key} ${JSON.stringify(value)}`);
}
restore({ selectors: { 'xtm.faders.names': { 1: 'HOST "A" <- on', 2: "TERRY'S ON=AIR" } } });
check(written.size === 1, 'a name with quotes was refused');
restore({ selectors: { 'xtm.faders.names': { 1: '" '.repeat(120000) } } });
check(written.size === 1, 'a long name with many quotes was refused');
// the address of the Tap is of this browser: another person's file must not send the page to another Tap
for (const key of ['xtm.tap', 'xtm.params.tap', 'xtm.logic.tap']) {
  restore({ selectors: { [key]: 'http://elsewhere.test:8467', 'xtm.x': 1 } });
  check([...written.keys()].join() === 'xtm.x', `the file changed the address of the Tap: ${key}`);
}
// the shows of the Tap and their on-air states are not settings: a file must not carry them or bring them back (#399)
restore({ selectors: { 'xtm.shows.v1': { known: true, shows: [{ id: 'a', state: 'on_air' }], ended: [] }, 'xtm.x': 1 } });
check([...written.keys()].join() === 'xtm.x', 'the file brought the shows of another Tap');
localStorage.setItem('xtm.shows.v1', '{"known":true,"shows":[],"ended":[]}');
check(!Object.values(wbsWhole.browserSettings(tap)).some((group) => 'xtm.shows.v1' in group), 'the shows of the Tap are in the file');
// what one window shows (its pinned strips, #441; its picked auxiliary, #431) is a view: a file must not set it
for (const key of ['xtm.window.pinned.v1', 'xtm.window.auxiliarysends.v1']) {
  restore({ selectors: { [key]: { channels: [1] }, 'xtm.x': 1 } });
  check([...written.keys()].join() === 'xtm.x', `the file changed a setting of one window: ${key}`);
}
// the TAP's files of a shared file are checked too: the TAP gives their names back to the pages
const refusedFiles = [];
const safe = wbsWhole.safeTapSettings({ files: { 'crew.json': { name: '<img src=x onerror=alert(1)>' }, 'router.json': { names: ['STUDIO <- A'] } } }, refusedFiles);
check(Object.keys(safe.files).join() === 'router.json' && refusedFiles.join() === 'crew.json', `a TAP file with markup was not refused: ${JSON.stringify([safe, refusedFiles])}`);

console.log(bad ? `${bad} fault(s)` : 'whole .WBS: one copy of the LOGIC programs; the PTZ and video router names go in and come back');
process.exit(bad ? 1 : 0);
