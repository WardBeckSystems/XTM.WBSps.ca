#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The test of DOCUMENTATION in the browser: its key opens the SCHEMATIC, the schematic's API (Application Programming
 * Interface) REFERENCE key opens the reference, the reference's SCHEMATIC link goes back, both from the keyboard, the
 * focus follows, Escape leaves to the rack shown before, the old addresses still open, the CSV (comma-separated values)
 * and JSON (JavaScript Object Notation) files are saved and hold what is shown, and the keys can be read in every look.
 *
 * Why: the user asked for it (user, 2026-12-26: "documentation should start in the schematic then have a button to the
 * API reference and in the API reference it should have a link to the schematic").
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs), the Audio Tap never reached
 * Writes:  a folder of downloads in the temporary directory (removed at the end); with --shots, pictures
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir BUILD --emptyOutDir
 *     npm run test:documentation -- --dir BUILD [--shots FOLDER]
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { LOOKS, openLook, serve, startChrome } from './check-looks.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, shots: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-documentation.mjs --dir BUILD [--shots FOLDER]');
  process.exit(options.help ? 0 : 2);
}
const wait = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds));
let chrome, failed = 0;
const check = (name, ok, got) => {
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name}${ok ? '' : `: ${JSON.stringify(got)}`}`);
};
/** What the page shows now: the address, the element with the focus, the parts of both documentation pages. */
const STATE = `(()=>{const seen=(selector)=>{const element=document.querySelector(selector);return !!element&&element.getClientRects().length>0&&!element.closest('.xtm-parked')&&getComputedStyle(element).visibility!=='hidden'};
  const focus=document.activeElement;
  return {address:location.hash.split('/')[0].split('+')[0],focus:focus?.className||focus?.tagName,schematic:seen('#schematicStage .sc-reference'),reference:seen('#referenceStage .ref-schematic'),
    sheet:localStorage.getItem('xtm.schematic.sheet')}})()`;
/** The least contrast of the keys of `selector` against their own ground, and whether each is on top where it stands. */
const readable = (selector) => `(()=>{const light=(colour)=>{const [red,green,blue]=colour.match(/[\\d.]+/g).slice(0,3).map((part)=>{const share=part/255;return share<=0.04045?share/12.92:((share+0.055)/1.055)**2.4});return 0.2126*red+0.7152*green+0.0722*blue};
  return [...document.querySelectorAll(${JSON.stringify(selector)})].map((element)=>{const style=getComputedStyle(element),bounds=element.getBoundingClientRect();
    const [high,low]=[light(style.color),light(style.backgroundColor)].sort((first,second)=>second-first);
    const top=document.elementFromPoint(bounds.left+bounds.width/2,bounds.top+bounds.height/2);
    return {name:element.className,contrast:(high+0.05)/(low+0.05),onTop:element===top||element.contains(top),width:bounds.width}})})()`;

const server = await serve(resolve(options.dir));
const downloads = mkdtempSync(join(tmpdir(), 'xtm-documentation-'));
try {
  chrome = await startChrome();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const contexts = async () => (await chrome.send('Target.getBrowserContexts')).browserContextIds;
  const openPage = async (look) => {
    const before = await contexts();
    const page = await openLook(chrome, base, look, false, { width: 1600, height: 900 });
    const browserContextId = (await contexts()).find((id) => !before.includes(id));
    await chrome.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, browserContextId });
    return page;
  };
  /** Presses a key as the keyboard does. */
  const press = async (page, key, code, text) => {
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, ...(text ? { text } : {}) });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code });
    await wait(2000);
  };
  const click = async (page, selector) => { await page.run(`document.querySelector(${JSON.stringify(selector)}).click()`); await wait(2000); };
  const downloaded = async (name) => {
    for (let tries = 0; tries < 100; tries++) {
      if (readdirSync(downloads).includes(name)) return readFileSync(join(downloads, name), 'utf8');
      await wait(100);
    }
    throw new Error(`${name} was not saved (${readdirSync(downloads).join(', ') || 'no file'})`);
  };

  const page = await openPage('wbs-dark');
  await page.open('faders');
  await click(page, '.fv-group[data-group="DOCUMENTATION"] .fv-group-btn');
  let state = await page.run(STATE);
  check('the DOCUMENTATION key opens the schematic', state.address === '#schematic' && state.schematic && !state.reference, state);
  check('its key is named API REFERENCE, and the page has one heading',
    await page.run(`document.querySelector('.sc-reference').textContent==='API REFERENCE'&&document.querySelectorAll('#schematicStage h1').length===1`), null);
  const sheet = state.sheet;
  await page.run(`document.querySelector('.sc-reference').focus()`);
  await press(page, 'Enter', 13, '\r');
  state = await page.run(STATE);
  check('Enter on API REFERENCE: the reference, the focus on its heading', state.address === '#reference' && state.reference && state.focus === 'ref-title', state);
  check('the heading and the link', await page.run(`(()=>{const link=document.querySelector('.ref-schematic');return document.querySelector('.ref-title').textContent==='API REFERENCE'&&link.tagName==='A'&&link.textContent==='SCHEMATIC'&&link.getAttribute('href')==='#schematic/wbs-dark'})()`), null);
  await press(page, 'Tab', 9);
  check('Tab from the heading reaches the SCHEMATIC link', (await page.run(STATE)).focus === 'ref-schematic', await page.run(STATE));

  const noteCount = () => page.run(`+document.querySelector('.ref-note').textContent.match(/\\d+/)[0]`);
  const all = await noteCount();
  await click(page, '[data-export="json"]');
  const json = JSON.parse(await downloaded('ward-beck-api-reference.json'));
  check(`EXPORT JSON saves all ${all} entries with their fields`, json.count === all && json.entries.length === all
    && Object.keys(json.entries[0]).join() === 'group,kind,name,method,path,parameters,description', { count: json.count, all });
  await click(page, '[data-export="csv"]');
  const csv = await downloaded('ward-beck-api-reference.csv');
  check('EXPORT CSV saves a head line, quoted cells and the Tap calls',
    csv.startsWith('\uFEFF"group","kind","name","method","path","parameters","description"\r\n') && csv.includes('"POST","/api/shepard"'), csv.slice(0, 200));
  await page.run(`(()=>{const find=document.querySelector('.ref-find');find.value='/api/shepard';find.dispatchEvent(new Event('input'))})()`);
  const some = await noteCount();
  check('with a filter the note says that the shown entries are exported',
    some > 0 && some < all && await page.run(`document.querySelector('.ref-note').textContent==='export: the ${some} entries shown'`), { some, all });
  await click(page, '[data-export="json"]');
  const part = JSON.parse(await downloaded('ward-beck-api-reference-filtered.json'));
  check('the filtered JSON holds what is shown, and the filter', part.filter === '/api/shepard' && part.count === some && part.entries.length === some
    && part.entries.every((entry) => JSON.stringify(entry).toLowerCase().includes('shepard')), part);
  await click(page, '[data-export="csv"]');
  check('the filtered CSV has one line for each entry shown', (await downloaded('ward-beck-api-reference-filtered.csv')).split('\r\n').length === some + 2, some);

  await page.run(`document.querySelector('.ref-schematic').focus()`);
  await press(page, 'Enter', 13, '\r');
  state = await page.run(STATE);
  check('Enter on SCHEMATIC: the schematic at the same sheet, the focus on API REFERENCE',
    state.address === '#schematic' && state.schematic && !state.reference && state.focus === 'sc-reference' && state.sheet === sheet, state);
  await press(page, 'Escape', 27);
  state = await page.run(STATE);
  check('Escape on the schematic: the rack shown before DOCUMENTATION, not the reference', state.address === '#faders' && !state.reference && !state.schematic, state);
  await click(page, '.footer-view-btn[data-view="reference"]');
  await press(page, 'Escape', 27);
  state = await page.run(STATE);
  check('Escape on the reference: the rack shown before', state.address === '#faders' && !state.reference, state);
  check('no error in the page', !page.errors.length, page.errors);
  await page.close();

  for (const look of LOOKS) {
    const looked = await openPage(look);
    await looked.open('reference');
    state = await looked.run(STATE);
    const referenceKeys = await looked.run(readable('#referenceStage :is(.ref-schematic, .ref-export, .ref-close)'));
    if (options.shots) await looked.shot(join(options.shots, `reference-${look}.png`));
    await click(looked, '.ref-schematic');
    const schematicKeys = await looked.run(readable('#schematicStage .sc-reference'));
    const turned = await looked.run(STATE);
    if (options.shots) await looked.shot(join(options.shots, `schematic-${look}.png`));
    const keys = [...referenceKeys, ...schematicKeys];
    check(`${look}: #reference opens, the link reaches the schematic, every key is on top and reads (4.5 : 1)`,
      state.address === '#reference' && state.reference && turned.address === '#schematic' && turned.schematic && keys.length === 5
      && keys.every((key) => key.onTop && key.width > 20 && key.contrast >= 4.5) && !looked.errors.length, { state, turned, keys, errors: looked.errors });
    await looked.close();
  }
} finally { await chrome?.close(); server.close(); rmSync(downloads, { recursive: true, force: true }); }
process.exitCode = failed ? 1 : 0;
