#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-window-signs.mjs: holds the rule of XTM (Ward-Beck XTM console) #428 (docs/MASTER-GUIDE.md section 1).
 *
 *   colour     colour says the function: each function has one token and one rule, each footer group and view of the
 *              table exists, and each function colour reads on the glass of a dot screen
 *   inverted   inverted dots mean error or offline, and nothing else: only data-sign inverts a window; no style sheet
 *              inverts a window that can be changed (.dm-edit), and no source writes the window states of before
 *   the sign   a window that can be changed starts with `:`: each line of a screen holds the sign from its first
 *              draw; it is in no name, no tooltip and no text for a screen reader; a key, a disabled control and
 *              NO TAP get none; a read-out gets none; a screen that is marked two times keeps its elements
 *   looks      each look that keeps one ink says so in its own file
 *
 * Why: the rule replaces the one of 2026-12-29 (windows that can be changed were inverted). This check fails when a
 * face or a look goes back to it.
 *
 * Usage: node tools/check-window-signs.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { readFileSync, readdirSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const globalName of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'SVGElement', 'SVGSVGElement', 'MutationObserver', 'CustomEvent', 'getComputedStyle', 'location', 'HTMLTemplateElement', 'requestAnimationFrame']) globalThis[globalName] = dom.window[globalName];
globalThis.localStorage = dom.window.localStorage;

const scratch = mkdtempSync(join(tmpdir(), 'check-window-signs-'));
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
/** Bundles one source file of the console into the scratch folder and gives its exports. */
async function load(input) {
  const out = await build({ input: join(root, input), write: false, output: { format: 'esm' }, logLevel: 'silent' });
  const file = join(scratch, `${input.replace(/[^a-z0-9]+/gi, '-')}.mjs`);
  writeFileSync(file, out.output[0].code);
  return import(pathToFileURL(file).href);
}

const { CONSOLE_FUNCTIONS, LISTEN_FUNCTIONS, FUNCTION_OF_GROUP, FUNCTION_OF_VIEW, functionOfView } = await load('src/core/functions.ts');
const { dotName, dotRow, setDotName, setDotAlarm, clearDotAlarm } = await load('src/views/xtm/lib/dot-name.ts');
const { markScreen, widenView, canChange, leadStyle } = await load('src/app/window-lead.ts');
const { signOf, setSign } = await load('src/modules/module-behaviour.ts');

// ---------------------------------------------------------------- colour says the function
const tokens = read('css/base/tokens.css');
const sheet = read('css/components/function-colours.css');
/** Gives the relative luminance of a colour #rrggbb. */
const luminance = (colour) => {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(colour.slice(start, start + 2), 16) / 255).map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
/** Gives the contrast of two colours. */
const contrast = (first, second) => { const [light, dark] = [luminance(first), luminance(second)].sort((left, right) => right - left); return (light + 0.05) / (dark + 0.05); };
const GLASS = '#060606';
check(CONSOLE_FUNCTIONS.length === 10, `ten functions, found ${CONSOLE_FUNCTIONS.length}`);
const shades = new Set();
for (const name of CONSOLE_FUNCTIONS) {
  const token = new RegExp(`--function-${name}: (#[0-9a-f]{6});`).exec(tokens);
  check(!!token && tokens.split(`--function-${name}:`).length === 2, `one token --function-${name} in css/base/tokens.css`);
  check(sheet.includes(`[data-function="${name}"] { --function-ink: var(--function-${name}); }`), `one rule for data-function="${name}"`);
  if (token) { shades.add(token[1]); check(contrast(token[1], GLASS) >= 4.5, `--function-${name} ${token[1]} reads on the glass: ${contrast(token[1], GLASS).toFixed(1)} : 1`); }
}
check(shades.size === CONSOLE_FUNCTIONS.length, 'each function has its own shade');
for (const name of LISTEN_FUNCTIONS) check(tokens.includes(`--function-${name}:`), `the listen key token --function-${name}`);
const groups = read('src/app/switcher/view-groups.ts');
for (const group of Object.keys(FUNCTION_OF_GROUP)) check(groups.includes(`['${group}',`) || groups.includes(`${group.replace(/ /g, '_')}_GROUP`) || read('src/app/performer-buckets.ts').includes(`'${group}'`), `the footer group ${group} of the function table exists`);
for (const view of Object.keys(FUNCTION_OF_VIEW)) check(new RegExp(`'${view}'`).test(groups), `the view ${view} of the function table exists`);
for (const name of [...Object.values(FUNCTION_OF_GROUP), ...Object.values(FUNCTION_OF_VIEW)]) check(CONSOLE_FUNCTIONS.includes(name), `${name} is a function`);
check(functionOfView('consoleeq', 'CONSOLE') === 'equalizer' && functionOfView('faders', 'CONSOLE') === 'input' && functionOfView('timing', 'SYNCH') === 'system', 'a view takes its own function, then its group, then system');
check(read('src/app/switcher/launch-stages.ts').includes('functionOfView('), 'each stage gets its function (launch-stages.ts)');

// ---------------------------------------------------------------- inverted means error or offline
/** Gives the style sheets of the console and of each module face. */
function styleSheets(folder, depth = 0) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return depth > 5 || /^(node_modules|dist|public|target|vendor|\.git|member-builds)$/.test(entry.name) ? [] : styleSheets(path, depth + 1);
    return entry.name.endsWith('.css') ? [path] : [];
  });
}
/**
 * Tells if the declarations of a rule draw only the sign `:`: its own properties, and a background that is the two
 * dots of the sign or nothing. A rule for a screen that can be changed must not set an ink, a stroke or a field.
 */
function onlyTheSign(body) {
  return body.split(';').map((declaration) => declaration.trim()).filter(Boolean).every((declaration) => {
    const [property, ...rest] = declaration.split(':');
    const value = rest.join(':').replace(/\s*!important\s*$/, '').trim();
    if (/^--dm-lead-[a-z]+$/.test(property.trim())) return true;
    if (property.trim() === 'background-image') return value === 'none' || value === 'var(--dm-lead-dot), var(--dm-lead-dot)';
    return /^background-(repeat|size|position)$/.test(property.trim());
  });
}
const sheets = styleSheets(root).map((path) => ({ path: path.slice(root.length + 1), text: readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));
for (const { path, text } of sheets) {
  for (const rule of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, selector, body] = rule;
    // a window that can be changed shows the sign; it never changes the ink, the stroke or the field of the screen
    if (/\.dm-edit\b/.test(selector)) check(onlyTheSign(body), `${path}: a rule for .dm-edit draws only the sign, found "${selector.trim()} {${body.trim()}}"`);
    check(!/dm-state-(none|flowing|dead)|data-dm-state/.test(selector), `${path}: a window state of before XTM #428 in "${selector.trim()}"`);
    check(!/\.dm-east-inverted\b/.test(selector), `${path}: the lit strip of an inverted window of before XTM #428 in "${selector.trim()}"`);
  }
}
/** Gives the source files of the faces. */
function sources(folder, depth = 0) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return depth > 5 || /^(node_modules|dist|public|target|vendor|\.git|member-builds|rust)$/.test(entry.name) ? [] : sources(path, depth + 1);
    return /\.ts$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [path] : [];
  });
}
for (const path of [...sources(join(root, 'src')), ...readdirSync(root).filter((name) => name.startsWith('SUB MODULE - ') && existsSync(join(root, name, 'web'))).flatMap((name) => sources(join(root, name, 'web')))]) {
  const text = readFileSync(path, 'utf8');
  check(!/dataset\.dmState|data-dm-state|DOT_STATE_INK|stateTail\(/.test(text), `${path.slice(root.length + 1)}: writes a window state of before XTM #428 (use setSign)`);
}
check(/:is\(\[data-sign="offline"\], \[data-sign="error"\]\) \.dm-text > \.dm-dots\.dm-lit \{[^}]*--sign-paper/.test(sheet), 'data-sign offline and error invert the dots');
check(!/\[data-sign="watch"\][^{]*\{[^}]*(background|--sign-paper)/.test(sheet), 'a watch (caution, degraded) is not inverted');

// the sign of a state of states
const state = (health, parts, more = {}) => ({ label: health, health, parts, ...more });
check(signOf(state('nominal')) === 'plain' && signOf(state('off')) === 'plain', 'nominal and off are plain');
check(signOf(state('caution')) === 'watch' && signOf(state('degraded')) === 'watch', 'caution and degraded are a watch, not an error');
check(signOf(state('dead')) === 'error', 'dead is an error');
check(signOf(state('dead', undefined, { away: true })) === 'offline', 'dead because it is not there is offline');
check(signOf(state('nominal', [state('dead', undefined, { away: true }), state('dead')])) === 'error', 'one dead part that is there makes an error');
check(signOf(state('nominal', [state('dead', undefined, { away: true }), state('nominal')], { redundant: true })) === 'watch', 'one leg away of a redundant pair is a watch');
{
  const lamp = document.createElement('i');
  setSign(lamp, 'error', true);
  check(lamp.dataset.sign === 'error' && lamp.dataset.seen === '1', 'setSign writes data-sign and data-seen');
  setSign(lamp, 'offline');
  check(lamp.dataset.sign === 'offline' && lamp.dataset.seen === undefined, 'data-seen goes when it is not given');
  setSign(lamp, 'plain');
  check(!lamp.hasAttribute('data-sign') && !lamp.hasAttribute('data-seen'), 'plain removes both');
  // a face paints plain at each poll: a screen that says NO TAP stays offline until the link is gone
  const noTapKey = document.createElement('button'), noTapScreen = document.createElement('span');
  noTapKey.append(noTapScreen);
  noTapKey.dataset.noTap = '';
  setSign(noTapScreen, 'offline');
  setSign(noTapScreen, 'plain');
  check(noTapScreen.dataset.sign === 'offline', 'plain does not take the sign of a NO TAP screen away');
  delete noTapKey.dataset.noTap;
  setSign(noTapScreen, 'plain');
  check(!noTapScreen.hasAttribute('data-sign'), 'the sign goes when the Tap is back');
}

// ---------------------------------------------------------------- the sign `:`
/** Puts markup on the page and gives its first element. */
const mount = (html) => { document.body.innerHTML = html; return document.body.firstElementChild; };
/** Marks each line of each screen below `element`, as the watch of the page does. */
const markAll = (element) => element.querySelectorAll('.dm-text').forEach((group) => markScreen(group));
/** Tells if the screen in `element` shows the sign. */
const shows = (element) => !!element.querySelector('svg.dm-edit') && element.querySelector('svg.dm-edit').getAttribute('viewBox').startsWith('-2.8 ');

for (const [what, html] of [['dotName', dotName('SOURCE 1', 8)], ['dotRow', dotRow('  ART  ', 8)], ['a long name that scrolls', dotName('A VERY LONG NAME THAT SCROLLS', 8)]]) {
  const window = mount(html);
  const lines = [...window.querySelectorAll('.dm-text')].filter((group) => group.querySelector(':scope > .dm-dots:not(.dm-lit)'));
  check(lines.length >= 1 && !window.querySelector('.dm-lead'), `${what}: the sign adds no element to a screen (the launch has a limit of elements)`);
  check(!(window.dataset.dm ?? '').startsWith(':') && !(window.title ?? '').startsWith(':') && !(window.querySelector('.dm-sr')?.textContent ?? '').startsWith(':'), `${what}: the sign is in no name, tooltip or text for a screen reader`);
}
{
  // a read-out
  const readOut = mount(`<div>${dotName('48 KHZ', 8)}</div>`);
  markAll(readOut);
  check(!shows(readOut) && !readOut.querySelector('.dm-can-change'), 'a read-out has no sign');
  check(readOut.querySelector('svg').getAttribute('viewBox') === '-0.8 -0.8 50.0 9.1', 'a read-out keeps its view box');
  // a window in a control
  const field = mount(`<button type="button" class="dm-name-btn">${dotName('NAME ME', 8)}</button>`);
  markAll(field);
  check(shows(field) && field.querySelector('.dm-name').classList.contains('dm-can-change'), 'a window that can be changed shows the sign and is two columns wider');
  check(field.querySelector('svg').getAttribute('viewBox') === '-2.8 -0.8 52 9.1', `the view box grows by the two columns, found ${field.querySelector('svg').getAttribute('viewBox')}`);
  // the sign is two dots in the background of the screen: its ink, its size and its two places
  const leadScreen = field.querySelector('svg');
  check(leadScreen.dataset.leadInk === '#ff3b2f' && leadScreen.style.getPropertyValue('--dm-lead-own') === '#ff3b2f', 'the screen says the ink of its sign');
  check(leadScreen.style.getPropertyValue('--dm-lead-size') !== '' && leadScreen.style.getPropertyValue('--dm-lead-first') !== leadScreen.style.getPropertyValue('--dm-lead-second'), 'the two dots of the sign have a size and two places');
  check(field.querySelector('.dm-name').dataset.dm === 'NAME ME' && field.querySelector('.dm-name').title === 'NAME ME', 'no `:` gets into the name');
  // marked two times: the same elements, no new write
  const before = field.innerHTML;
  const kept = field.querySelector('svg');
  markAll(field);
  check(field.innerHTML === before && field.querySelector('svg') === kept, 'a screen marked two times keeps its elements');
  // disabled: the sign goes
  field.disabled = true;
  markAll(field);
  check(!shows(field) && field.querySelector('svg').getAttribute('viewBox') === '-0.8 -0.8 50.0 9.1', 'a control that is disabled loses the sign and gets its view box back');
  check(field.querySelector('svg').style.getPropertyValue('--dm-lead-size') === '', 'and the style of the sign goes');
  // a key keeps its look
  for (const key of [`<button class="wbs-sel" aria-pressed="false">${dotName('PINK', 8)}</button>`, `<button class="wbs-key">${dotName('ON', 4)}</button>`, `<button role="tab">${dotName('TAB', 4)}</button>`, `<button aria-pressed="true">${dotName('TALK', 4)}</button>`]) {
    const keyElement = mount(key);
    markAll(keyElement);
    check(!shows(keyElement), `a key has no sign: ${key.slice(0, 40)}`);
  }
  // NO TAP: offline, and it cannot be changed now
  const noTap = mount(`<button type="button" data-no-tap="">${dotName('NO TAP', 8)}</button>`);
  markAll(noTap);
  check(!shows(noTap), 'a window that says NO TAP has no sign');
  // a picker, and a picker that is disabled
  const picker = mount(`<div><select></select><span class="dm-name dm-select" role="button" tabindex="0"></span></div>`);
  setDotName(picker.querySelector('.dm-select'), 'PGM 1', 8);
  markAll(picker);
  check(shows(picker), 'a picker shows the sign');
  picker.querySelector('.dm-select').classList.add('dm-disabled');
  markAll(picker);
  check(!shows(picker), 'a picker that is disabled has no sign');
  // two lines: both lines are wider, the sign is on the first (the style sheet hides the second)
  const two = mount(`<div><span class="dm-select" role="button" tabindex="0"></span></div>`);
  setDotName(two.firstElementChild, 'CAMERA ONE', 8, 'red', 2);
  markAll(two);
  check([...two.querySelectorAll('svg')].filter((svg) => svg.classList.contains('dm-edit')).length === 2, 'both lines of a window of two lines are marked');
  check(read('css/components/dot-name.css').includes('.dm-line ~ .dm-line svg.dm-edit { background-image: none; }'), 'the second line shows blanks, not a second sign');
  check(canChange(two.firstElementChild) === true, 'canChange says yes for a picker');
}
check(widenView('-0.8 -0.8 50.0 9.1', 0, 1) === '-2.8 -0.8 52 9.1', 'widenView adds two columns on the left');
check(widenView('-10 0 60 9', 0, 1) === '-10 0 60 9', 'a screen with room on the left keeps its view box');
{
  // a screen 52 wide and 10 high from (-2.8, -1), dots of pitch 1 and radius 0.5: a dot is 1.35 wide; the sign is at
  // the column -2, on the rows 2 and 4
  const style = leadStyle('-2.8 -1 52 10', ['NAME', 0, 0, 1, '#ffd21f', 'rgba(0,0,0,0)', 1, 0.5]);
  check(style['--dm-lead-own'] === '#ffd21f', 'leadStyle gives the ink of the screen');
  check(style['--dm-lead-size'] === '2.60% 13.50%', `leadStyle gives the size of a dot, found ${style['--dm-lead-size']}`);
  check(style['--dm-lead-first'] === '0.25% 26.88%' && style['--dm-lead-second'] === '0.25% 50.00%', `leadStyle gives the two places, found ${style['--dm-lead-first']} and ${style['--dm-lead-second']}`);
}
{
  // a fault is a sign, in the colour of the face: not a yellow screen
  const alarm = mount('<div></div>');
  setDotAlarm(alarm, 'NOT MUTED: TAP did not answer', 8);
  check(alarm.dataset.sign === 'error', 'a fault on a screen carries the sign error');
  check(!alarm.innerHTML.includes('#ffd21f'), 'a fault is not a yellow screen');
  setDotAlarm(alarm, 'NO TAP', 8);
  check(alarm.dataset.sign === 'offline', 'NO TAP is offline, not an error');
  clearDotAlarm(alarm);
  check(!alarm.hasAttribute('data-sign'), 'a cleared fault leaves no sign');
}

// ---------------------------------------------------------------- the looks
for (const [file, ink] of [['wireframe.css', '--wf-ink'], ['autocad.css', '--generic-ink'], ['mccurdy-com.css', '#161512']]) {
  check(new RegExp(`\\[data-function\\] \\{ --function-ink: [^;]*${ink.replace(/[-#]/g, (character) => `\\${character}`)}`).test(read(`css/themes/${file}`)), `css/themes/${file} keeps one ink for every function`);
}
check(read('css/components/wbs-modules.css').includes('text-indent: 7px') && !/routing-unit[^{]*input[^{]*\{\s*background-color: #e6e4da/.test(read('css/components/wbs-modules.css')), 'a typed field has the sign and is not inverted while all is well');

if (bad) { console.error(`check-window-signs: ${bad} fault(s)`); process.exit(1); }
console.log(`check-window-signs: ${CONSOLE_FUNCTIONS.length} functions, ${sheets.length} style sheets, signs and the leading ":" hold`);
