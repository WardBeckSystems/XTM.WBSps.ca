#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The FIND test (#324): three characters of a live stream's name list it, and Enter opens it.
 *
 * Why: the fastest route to a feed is its name.
 * A fresh profile on the build, with a pretend Tap on the page's own address that hears one SAP (Session Announcement
 * Protocol) session: FIND lists it, Enter opens DISCOVERY with its row open; a word that is nothing says so.
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs), the Audio Tap never reached
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     npm run test:find -- --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 * Related: src/app/find-names.ts (the names), src/app/lower-unit-switcher.ts (FIND), tools/check-find-names.mjs
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openLook, serve, startChrome } from './check-looks.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-find.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}
const SDP = 'v=0\r\no=- 1 1 IN IP4 192.0.2.7\r\ns=Zebra remote\r\nc=IN IP4 239.69.1.1/16\r\nm=audio 5004 RTP/AVP 96\r\na=rtpmap:96 L24/48000/2\r\n';
const heard = { key: 'sap|zebra', name: 'Zebra remote', protocol: 'sap', sdp: SDP, multicast_ip: '239.69.1.1', port: 5004, channels: 2, sample_rate: 48000 };
const sent = { key: 'tx|yak', name: 'Yak bus', running: true };
const receiver = { id: 'r1', label: 'Walrus monitor', is05: true };
const api = (url) => {
  if (url.pathname === '/api/discovery') return { wild: [heard], mine: [sent], wrapped: [], events: [], listening: true };
  if (url.pathname === '/api/is05') return { apis: [], senders: { rows: [], total: 0, page: 0, pages: 1 }, receivers: { rows: [receiver], total: 1, page: 0, pages: 1 },
    open: url.searchParams.get('open') ? { label: receiver.label, conn: 'x' } : null };
  if (url.pathname === '/api/aoip') return {};
  return undefined;
};
const wait = (milliseconds) => `new Promise((done)=>setTimeout(done,${milliseconds}))`;
/** Types `text` in the bar's FIND, gives the hits as their two texts and the line said instead of hits. */
const find = (text) => `(async()=>{const box=document.querySelector('.fv-group.fv-find .fv-find-box');box.value=${JSON.stringify(text)};box.dispatchEvent(new Event('input'));
  const hits=box.parentElement.querySelector('.fv-find-hits');
  return {hits:[...hits.querySelectorAll('.fv-find-hit')].map((hit)=>[...hit.querySelectorAll('.footer-view-name,.fv-find-in')].map((part)=>part.textContent).join(' | ')),none:hits.querySelector('.fv-find-none')?.textContent??''}})()`;
const enter = `(async()=>{document.querySelector('.fv-group.fv-find .fv-find-box').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await ${wait(5000)};
  return {address:location.hash,row:document.querySelector('#dvWild .dv-row.dv-open .dv-name')?.textContent??'',sdp:document.querySelector('#dvSdpColA [data-sdp]')?.textContent.slice(0,3)??''}})()`;
const server = await serve(resolve(options.dir), api);
const origin = `http://127.0.0.1:${server.address().port}`;
let chrome, failed = 0;
const check = (name, ok, got) => {
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name}: ${JSON.stringify(got)}`);
};
try {
  chrome = await startChrome();
  const page = await openLook(chrome, `${origin}/`, 'wbs-dark', false, { width: 1920, height: 1080 });
  await page.open('loudness');
  // the pretend Tap is this server; the next load asks it
  await page.run(`localStorage.setItem('xtm.tap',${JSON.stringify(origin)})`);
  await page.open('loudness');
  await page.run(wait(3000));
  const listed = await page.run(find('zeb'));
  check('three characters of the live stream list it, first', listed.hits[0] === 'Zebra remote | STREAM · DISCOVERY', listed);
  const opened = await page.run(enter);
  check('Enter opens it: DISCOVERY, its row open, its SDP shown', opened.address.startsWith('#discovery') && opened.row === 'Zebra remote' && opened.sdp === 'v=0', opened);
  // this TAP's own stream is on the RAV2SAP tab of the same bay
  const own = await page.run(find('yak'));
  await page.run(enter);
  const ownRow = await page.run(`(()=>{const row=document.querySelector('#dvMine .dv-row.dv-open');return {name:row?.querySelector('.dv-name')?.textContent??'',seen:!!row?.getClientRects().length}})()`);
  check('a stream of this TAP opens on RAV2SAP', own.hits[0] === 'Yak bus | STREAM · RAV2SAP' && ownRow.name === 'Yak bus' && ownRow.seen, { own, ownRow });
  // an NMOS (Networked Media Open Specifications) receiver is known once the IS-05 tab was read
  await page.run(`(async()=>{[...document.querySelectorAll('#footerViewMenu [data-view="discovery"][data-page], #footerViewMenu [data-nmos]')].find((key)=>key.querySelector('.footer-view-name')?.textContent.trim()==='NMOS IS-05').click();await ${wait(5000)}})()`);
  await page.run(`(async()=>{document.querySelector('.fv-group[data-group="CLOCKS"] .fv-group-btn').click();await ${wait(3000)}})()`);
  const walrus = await page.run(find('walr'));
  await page.run(enter);
  const opened05 = await page.run(`(()=>{const head=document.querySelector('#dvIs05 [data-is05-props] .nmos-head');return {head:head?.textContent??'',seen:!!head?.getClientRects().length}})()`);
  check('an NMOS receiver opens in the IS-05 CONNECTION module', walrus.hits[0] === 'Walrus monitor | NMOS RECEIVER' && opened05.head === 'Walrus monitor' && opened05.seen, { walrus, opened05 });
  const channel = await page.run(find('ch 30'));
  check('a channel by name', channel.hits.includes('CH 30 | CHANNEL'), channel);
  const nothing = await page.run(find('qqqqzz'));
  check('nothing matches: a sentence, not a dash', !nothing.hits.length && nothing.none === 'No bucket or setting matches', nothing);
  // every key and gesture on one page, from FIND (#333)
  const keys = await page.run(find('keys'));
  await page.run(enter);
  const keysPage = await page.run(`({open:!!document.querySelector('#keysAndGestures')?.open,rows:document.querySelectorAll('#keysAndGestures dt').length})`);
  await page.run(`document.querySelector('#keysAndGestures')?.close()`);
  check('FIND keys lists KEYS AND GESTURES first and Enter opens it', keys.hits[0] === 'KEYS AND GESTURES | HELP' && keysPage.open && keysPage.rows > 20, { keys, keysPage });
  if (page.errors.length) check('no page error', false, page.errors);
  await page.close();
} finally { await chrome?.close(); server.close(); }
process.exitCode = failed ? 1 : 0;
