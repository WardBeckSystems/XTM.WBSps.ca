#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks that every module has its circuit board: the standard one (docs/MODULE-PCB.md).
 *
 * Function: opens a build in Chrome, goes to every view and every tab of it, and opens the board of each module that has
 *   a name of its own there (one hold with the pointer in each view, then the keyboard: a hold takes 0.6 s). On each:
 *   - the boards are IN, GUIDE, CIRCUIT, SETTINGS, OUT, in this order, nine units wide (no SETTINGS: CIRCUIT has five),
 *   - they have the height of the module beside them, and none lies over another or past the window,
 *   - GUIDE has the purpose and each job of the manual, 2 steps or more, and no page of it goes over its keys,
 *   - CIRCUIT has the keys ARCHIVE, CODE, BACK END and CLOSE; ARCHIVE and CODE are links, or they are off,
 *   - SETTINGS shows whole rows, on every page of it, and no key cuts its name,
 *   - nothing on it is cut off, and no text on it is smaller than 9 pixels on the screen,
 *   - it is the board of the module that was held,
 *   - the address names it (and alone, with no tab in it, opens the tab that the module is on), and after it closes the bucket is as it was and the focus is on the name.
 *   Then it counts the requests for meters after the boards closed: there must be none.
 *
 * The Tap is a small one in this file: it has a device for each card, and levels that do not stand still. No request
 * leaves this machine's loopback.
 *
 * Reads:   the build (--dir), src/app/lower-unit-switcher.ts (the views), public/module-cards.json
 * Writes:  nothing (a temporary Chrome profile, removed); with --shots FOLDER a picture of each board
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     node tools/check-module-pcb.mjs --dir /tmp/build                                  # every module, two looks
 *     node tools/check-module-pcb.mjs --dir /tmp/build --views filters --looks all --only M462 --shots /tmp/shots
 *     node tools/check-module-pcb.mjs --dir /tmp/build --no-tap                          # as with no Tap
 *     node tools/check-module-pcb.mjs --dir /tmp/build --looks wbs-ca --list             # only the names that it would hold
 *
 * Exit: 0 every board is standard, 1 a fault, 2 a usage or start error.
 * Related: tools/check-looks.mjs (its Chrome and its server), tools/build-module-cards.mjs (the cards)
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { LOOKS, openLook, serve, startChrome, VIEWS } from './check-looks.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, views: { type: 'string', default: 'all' }, looks: { type: 'string', default: 'wbs-ca,apk' }, only: { type: 'string' }, shots: { type: 'string' }, size: { type: 'string', default: '1600x1000' }, 'no-tap': { type: 'boolean' }, back: { type: 'boolean' }, list: { type: 'boolean' } } });
if (!options.dir) { console.error('--dir: the folder of a build'); process.exit(2); }
const buildDirectory = resolve(options.dir), [width, height] = options.size.split('x').map(Number);
const only = options.only?.split(','), looks = options.looks === 'all' ? LOOKS : options.looks.split(','), views = options.views === 'all' ? Object.keys(VIEWS) : options.views.split(',');
const { modules: cards } = JSON.parse(readFileSync(join(buildDirectory, 'module-cards.json'), 'utf8'));
if (options.shots) mkdirSync(options.shots, { recursive: true });

// ---- the Tap of this test
const flow = (id, label, channels) => ({ id, label, channels, rate: 48000, domain: 'test' });
const FLOWS = [flow('test-in', 'TEST TONE', 2), flow('test-out', 'TEST OUT', 2), flow('test-wide', 'TWELVE CH', 12)];
/** One device for each card, and a second one where the card's name for it has a number. */
const plugins = () => {
  const by = new Map();
  for (const card of cards) {
    if (!card.engine) continue;
    const devicePattern = card.engine.device ?? '*', audio = (side) => card.io?.[side] === 'audio';
    const ids = devicePattern.includes('*') ? [devicePattern.replace(/[.-]?\*/, (match) => (match === '*' ? '1' : '')), devicePattern.replace('*', '2')] : [devicePattern];
    const list = by.get(card.engine.plugin) ?? by.set(card.engine.plugin, new Map()).get(card.engine.plugin);
    for (const id of ids) list.set(id, { id, label: card.name, kind: 'test', on: true, reads: audio('in') ? ['test-in', 'test-wide'] : [], writes: audio('out') ? ['test-out'] : [], endpoints: [], extra: { requests: 12, sent: 34 } });
  }
  return [...by].map(([name, devices]) => ({ name, endpoints: [], devices: [...devices.values()] }));
};
const parameter = (of, path, label, more) => ({ path: `${of}/${path}`, label: `${of.toUpperCase()} · ${label}`, module: of.split('/')[0], set: { path: `/api/${of.split("/")[0]}`, body: '{"x": $v}' }, rev: 1, ...more });
let meters = 0;
/** What the page sent with a POST, and the part of it that a view sends by itself, before a board opened. */
const posts = new Set(), usual = new Set();
let boardOpen = false;
function tap(url, method) {
  const query = url.searchParams, moduleName = query.get('module');
  if (method !== 'GET') { if (!/stream|wants?$|heartbeat/.test(url.pathname)) (boardOpen ? posts : usual).add(url.pathname); return undefined; }
  switch (url.pathname) {
    case '/api/plugins': meters++; return plugins().filter((plugin) => !query.get('plugin') || plugin.name === query.get('plugin'));
    case '/api/racks/flows': return { flows: FLOWS };
    case '/api/params': { if (!moduleName) return undefined; meters++; const of = query.get('path')?.split(',')[0] ?? moduleName; return { rev: 1, params: [parameter(of, 'enable', 'ENABLE', { kind: 'bool', value: true }), parameter(of, 'level', 'LEVEL', { kind: 'number', min: -80, max: 15, unit: 'dB', step: 0.1, value: -20.25 }), parameter(of, 'src', 'INPUT', { kind: 'text', value: 'wbs-flow-tone-transmitter' }), ...[1, 2, 3, 4, 5, 6, 7, 8].map((subNumber) => parameter(of, `sub/${subNumber}`, `SUB ${subNumber}`, { kind: 'bool', value: subNumber % 2 === 0 })),
      // the longest names of the Tap, and more rows than a board holds
      parameter(of, 'gain', 'GAIN', { kind: 'number', min: -20, max: 20, unit: 'dB', value: 0 }), parameter(of, 'comp', 'COMPRESSOR INSERT', { kind: 'bool', value: true }), parameter(of, 'art', 'ART (moving ASCII art)', { kind: 'bool', value: false }), parameter(of, 'meters', "METERS (the main meters' L and R)", { kind: 'bool', value: false }), parameter(of, 'safe', 'MONITOR OVERLOAD PROTECTION', { kind: 'bool', value: true }),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((tapNumber) => parameter(of, `ms${tapNumber}`, `TAP${tapNumber} MS`, { kind: 'number', min: 1, max: 2000, unit: 'ms', value: 125 * tapNumber }))] }; }
    case '/api/mxl/explorer/flow': {
      meters++;
      const askedFlow = FLOWS.find((candidate) => candidate.id === query.get('flow'));
      return askedFlow && { id: askedFlow.id, peak_dbfs: Array.from({ length: askedFlow.channels }, (_, channelIndex) => -20 - 3 * channelIndex + 4 * Math.sin(Date.now() / 300 + channelIndex)), metering: { source: 'test' } };
    }
    default: return undefined;
  }
}

// ---- in the page
/** The modules with a name that show now (one for each name), as marks on them; `all` also those of a tab not shown.
 * `again` marks them all anew, also the names seen before: a view that redraws a module takes its mark off. */
const FIND = `(stage,again)=>{
  const M='.wbs-mod:not(.rack-blank,.rack-gap,.ir-pcb,.cp-head,.cp-plate-mod),.dv-m498:not(.rack-blank),.dbfs-frame-graph,.wr-grid th:has(> .dv-m498-top)',T=':scope > :is(.wbs-mod-top,.dv-m498-top) > span:last-child:not(:first-child)';
  const s=document.getElementById(stage),out=[],none=[];
  const seen=again?new Set():window.PCB_SEEN??=new Set();
  document.querySelectorAll('[data-pcb-test]').forEach(e=>delete e.dataset.pcbTest);
  // (the console meters have no name: the places to hold on them are laid at a Tab, src/modules/meter-spots.ts)
  if(stage==='dbfsStage')document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true}));
  for(const m of stage==='dbfsStage'?document.querySelectorAll('.mp-spot'):[])if(m.offsetWidth&&!seen.has(m.ariaLabel)){seen.add(m.ariaLabel);m.dataset.pcbTest=out.length;out.push(m.dataset.model+' | '+m.ariaLabel)}
  for(const m of s.querySelectorAll(M)){
    if(m.parentElement.closest(M)||!m.offsetWidth)continue;
    const t=m.querySelector(T),n=t?.textContent.trim()?t:m.querySelector(':scope > .wbs-mod-does,:scope > .dbfs-foot > span');
    if(!n){none.push(m.className);continue}
    const k=(n.dataset.does||n.textContent).replace(/\\s+/g,' ').trim()+(n===t&&m.querySelector(':scope > .wbs-mod-does,:scope > .dbfs-foot > span')?' | '+(m.querySelector(':scope > .wbs-mod-does,:scope > .dbfs-foot > span').dataset.does||m.querySelector(':scope > .wbs-mod-does,:scope > .dbfs-foot > span').textContent).trim():'');
    // (a module and its copies are one: M470F 1 … 32)
    const key=k.replace(/\\d+$/,'#').replace(/([ .-])\\d+( \\| )/,'$1#$2');
    if(seen.has(key))continue;
    seen.add(key);
    n.dataset.pcbTest=out.length;out.push(k)
  }
  return {out,none}}`;
const LOOK = `async()=>{
  const h=document.querySelector('.pcb-host');if(!h)return {faults:['no board opened']};
  const f=[],bad=(s)=>f.push(s),bs=[...h.querySelectorAll('[data-board]')].filter(b=>!b.hidden);
  const want=bs.length===4?'in guide circuit out':'in guide circuit settings out',got=bs.map(b=>b.dataset.board).join(' ');
  if(got!==want)bad('the boards are '+got);
  const u=bs.reduce((n,b)=>n+ +b.dataset.rackUnits,0);if(u!==9)bad(u+' units of 9');
  const over=h.classList.contains('pcb-over'),rs=bs.map(b=>b.getBoundingClientRect()),z=+getComputedStyle(h).getPropertyValue('--rack-z')||1;
  if(!over){
    rs.forEach((r,i)=>{if(i&&Math.abs(r.left-rs[i-1].right)>1.5)bad(bs[i].dataset.board+' is '+(r.left-rs[i-1].right).toFixed(1)+' px from the one before')});
    const m=[...document.querySelectorAll('.rack-pinned [data-rack-at]:not(.rack-spill) .wbs-mod, .rack-pinned [data-rack-at].wbs-mod:not(.rack-spill), .rack-pinned .dv-m498')].find(e=>e.offsetWidth&&!e.closest('.rack-one-part.rack-spill'));
    if(!m)bad('the module is not in slot 1');else{const r=m.getBoundingClientRect();if(Math.abs(r.right-rs[0].left)>14*z)bad('the module ends '+(rs[0].left-r.right).toFixed(1)+' px before IN');if(Math.abs(r.bottom-rs[0].bottom)>14*z)bad('the boards end '+(rs[0].bottom-r.bottom).toFixed(1)+' px under the module')}
    if(rs.at(-1).right>innerWidth+1)bad('OUT ends past the window');
  }
  // GUIDE: the words of the manual, every page of it
  for(let i=0;i<40&&!h.querySelector('.pcb-guide-text')?.textContent;i++)await new Promise(r=>setTimeout(r,50));
  const guide=h.querySelector('.pcb-guide'),turn=guide.querySelector('.pcb-pages:not([hidden]) [data-pcb-page="1"]');
  if(h.querySelector('.pcb-steps')&&!guide.querySelector('.pcb-purpose').textContent.trim())bad('GUIDE does not say what the module is for');
  for(let i=0,n=turn?+turn.previousElementSibling.textContent.split('/')[1]:1;i<n&&h.querySelector('.pcb-steps');i++){
    const steps=guide.querySelectorAll('.pcb-steps li').length,name=guide.querySelector('.pcb-does').textContent;
    if(!/^How to ./.test(name)||steps<2)bad('GUIDE page '+(i+1)+': '+name+', '+steps+' steps');
    const foot=(turn??guide.querySelector('[data-pcb-key=manual]')).getBoundingClientRect().top,end=guide.querySelector('.pcb-result').getBoundingClientRect().bottom;
    if(end>foot+1)bad('GUIDE page '+(i+1)+': the text goes '+(end-foot).toFixed(0)+' px over the keys: '+name);
    if(guide.querySelector('[data-pcb-key=manual]').getBoundingClientRect().bottom>guide.getBoundingClientRect().bottom+1)bad('GUIDE page '+(i+1)+': MANUAL is past the board');
    if(turn)turn.click();
  }
  const ks=[...h.querySelectorAll('.pcb-circuit .pcb-keys > *')],kt=ks.map(k=>k.querySelector('b').textContent).join(' ');
  if(kt!=='ARCHIVE CODE BACK END CLOSE')bad('the keys are '+kt);
  for(const k of ks.slice(0,2))if(k.matches('a')?!/^https:\\/\\/github\\.com\\/.|^https:\\/\\/[\\w.-]+\\/./.test(k.href):!k.disabled)bad(k.textContent+' is no link and not off');
  for(const e of h.querySelectorAll('.ir-deep-scr,.pcb-flow')){
    const t=(e.title||e.querySelector('[title]')?.title||'').trim(),n=[...e.querySelectorAll('svg:not(svg svg)')].reduce((a,v)=>a+Math.round((v.viewBox.baseVal.width+.4)/6.2),0);
    if(e.checkVisibility()&&t&&n<t.length)bad('a screen cuts its text: '+t);
  }
  for(const b of bs)for(const e of [b,...b.querySelectorAll('*')]){
    if(!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||e.closest('svg,.mtape,.ir-rx,.dm-name,.dm-step'))continue;
    const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()),cs=getComputedStyle(e);
    if(own&&!e.matches('option,select,input')){
      const px=parseFloat(cs.fontSize)*(e.currentCSSZoom??1);if(px&&px<9)bad(b.dataset.board+': '+px.toFixed(1)+' px text: '+e.textContent.trim().slice(0,30));
      if(px&&e.scrollWidth>e.clientWidth+1&&cs.display!=='inline'&&cs.overflow!=='auto')bad(b.dataset.board+': cut off: '+e.textContent.trim().slice(0,40));
      const r=e.getBoundingClientRect(),q=b.getBoundingClientRect();if(r.right>q.right+1||(r.bottom>q.bottom+1&&!e.closest('.ir-deep-set,.pcb-back')))bad(b.dataset.board+': past its board: '+e.textContent.trim().slice(0,40));
    }
  }
  const own=h.querySelector('.pcb-settings:not([hidden]) .pcb-own'),next=h.querySelector('.pcb-settings .pcb-pages:not([hidden]) [data-pcb-page="1"]');
  let seen=0;const all=own?own.querySelectorAll('tr').length:0;
  for(let i=0,n=next?+next.previousElementSibling.textContent.split('/')[1]:1;own&&i<n;i++){
    const b=own.getBoundingClientRect(),rows=[...own.querySelectorAll('tr')].filter(r=>r.checkVisibility());seen+=rows.length;
    for(const r of rows){const q=r.getBoundingClientRect();if(q.bottom>b.bottom+1||q.top<b.top-1)bad('settings: a row is cut on page '+(i+1)+': '+r.textContent.trim().slice(0,30))}
    for(const k of own.querySelectorAll('.wbs-key'))if(k.checkVisibility()&&(k.scrollWidth>k.clientWidth+1||k.scrollHeight>k.clientHeight+1))bad('settings: a key cuts its name: '+k.textContent.trim());
    if(next)next.click();
  }
  if(own&&[...own.querySelectorAll('.ir-deep-scr > .dm-select')].some(e=>e.checkVisibility({checkOpacity:true})))bad('settings: a list shows its value twice');
  if(seen!==all)bad('settings: '+seen+' of '+all+' rows on its pages');
  const card=!!h.querySelector('.pcb-steps');
  return {name:h.querySelector('.pcb-main b')?.textContent,faults:[...new Set(f)],over,card,id:h.dataset.pcb,hash:location.hash,set:bs.length===5,state:[...h.querySelectorAll('.pcb-meter')].map(m=>m.querySelector('.pcb-flow').getAttribute('aria-label')||m.querySelector('.pcb-flow').textContent.trim())}}`;

const startedAt = Date.now(), faults = [], bare = new Map(), noCard = new Set(), overlay = new Set();
let count = 0, server, chrome;
const wait = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
try {
  server = await serve(buildDirectory, options['no-tap'] ? undefined : tap);
  chrome = await startChrome();
} catch (startError) { console.error(startError.message); process.exit(2); }
const base = `http://127.0.0.1:${server.address().port}/`;
try {
  for (const look of looks) {
    const page = await openLook(chrome, base, look, false, { width, height });
    if (!options['no-tap']) { await page.open(views[0]); await page.run(`localStorage.setItem('xtm.tap',location.origin);localStorage.setItem('wbs_storage_consent','allowed')`); } // (the next page reads it)
    for (const view of views) {
      const stage = JSON.stringify(VIEWS[view]), say = (name, fault) => { faults.push(`${look} ${view} ${name}: ${fault}`); console.log(`FAULT ${faults.at(-1)}`); };
      try {
        await page.open(view);
        await page.run('window.PCB_SEEN=new Set(),0');
        let held = false, later = null;
        // the tabs of the view, by their keys (a tab builds its faces when it shows); null is the view as it opened
        for (const tab of [null, ...await page.run(`[...new Set([...document.querySelectorAll('[data-view="${view}"][data-page]')].map(e=>e.dataset.page))]`)]) {
          if (tab !== null) await page.run(`(async()=>{document.querySelector('[data-view="${view}"][data-page="${tab}"]')?.click();await new Promise(r=>setTimeout(r,900))})()`);
          const at = await page.run(`(${FIND})(${stage})`);
          if (options.list) { console.log(`${view} ${tab === null ? '' : `tab ${tab}`}: ${at.out.join(', ') || '-'}`); continue; }
          at.none.forEach((control) => bare.set(`${view} ${control}`, 1));
          for (const [controlIndex, name] of at.out.entries()) {
            if (only && !only.some((part) => name.split(' | ').includes(part))) continue;
            count++;
            boardOpen = true;
            let mark = controlIndex;
            if (!(await page.run(`!!document.querySelector('[data-pcb-test="${mark}"]')`))) mark = (await page.run(`(${FIND})(${stage},true)`)).out.indexOf(name);
            if (mark < 0) { boardOpen = false; say(name, 'the module is gone after the board before it closed'); continue; }
            await page.run(`(async()=>{const n=document.querySelector('[data-pcb-test="${mark}"]');window.PCB_WAS=[...document.querySelectorAll('#'+${stage}+' [data-rack-at]')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width].map(Math.round).join()}).join(' ');
              const r=n.getBoundingClientRect(),o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0,pointerId:1},spot=n.matches('.mp-spot');
              // (the pointer goes through the place on a meter: to what lies under it, not to the logo)
              const under=spot&&[.12,.3,.7,.9].flatMap(a=>[.5,.2,.8].map(b=>[r.x+r.width*a,r.y+r.height*b])).find(([x,y])=>!document.elementFromPoint(x,y)?.closest('.xtm-btn'));if(under)[o.clientX,o.clientY]=under;
              if(${!held}||spot){(under?document.elementFromPoint(...under):n).dispatchEvent(new PointerEvent('pointerdown',o));await new Promise(r=>setTimeout(r,700));document.body.dispatchEvent(new PointerEvent('pointerup',o));await new Promise(r=>setTimeout(r,80))}
              else n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
              for(let t=0;t<60&&!document.querySelector('.pcb-host');t++)await new Promise(r=>setTimeout(r,50));
              await new Promise(r=>setTimeout(r,${options.shots ? 2500 : 350}));return 1})()`);
            held = true;
            const result = await page.run(`(${LOOK})()`);
            result.faults.forEach((fault) => say(name, fault));
            if (result.name && result.name.trim() !== name.split(' | ')[0]) say(name, `the board of ${result.name} opened`);
            if (result.id && +tab > 0) later = { tab, id: result.id };
            if (result.over) overlay.add(`${view} ${name.split(' | ')[0]}`);
            if (!result.card) noCard.add(name);
            const file = `${options.shots}/${name.split(' | ')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${look}`;
            if (options.shots) await page.shot(`${file}.png`);
            if (options.shots && options.back) { await page.run(`document.querySelector('[data-pcb-key=back]').click()`); await wait(300); await page.shot(`${file}-back.png`); }
            if (result.id && !result.hash.toLowerCase().endsWith(`/${encodeURIComponent(result.id).toLowerCase()}`) && !result.hash.toLowerCase().endsWith(`/${result.id}`)) say(name, `the address is ${result.hash}, not …/${result.id}`);
            const after = await page.run(`(async()=>{document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,150));
              const was=window.PCB_WAS,now=[...document.querySelectorAll('#'+${stage}+' [data-rack-at]')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width].map(Math.round).join()}).join(' ');
              return {open:!!document.querySelector('.pcb-host'),same:was===now,focus:!!document.activeElement.closest('.wbs-mod-top,.dv-m498-top,.wbs-mod-does,.dbfs-foot,.mp-spot'),on:document.activeElement.outerHTML.slice(0,90)}})()`);
            boardOpen = false;
            if (after.open) say(name, 'Escape does not close it');
            if (!after.same) say(name, 'the bucket is not as it was');
            if (!after.focus) say(name, `the focus is not on the name: ${after.on}`);
          }
        }
        if (later && look !== 'apk') { // an address with no tab opens the tab of its module too, not the first one behind the board (APK.audio has two tabs on screen)
          await page.open(view);
          const at = await page.run(`(async()=>{location.hash='#${view}/${look}/${later.id}';for(let t=0;t<120&&!document.querySelector('.pcb-host');t++)await new Promise(r=>setTimeout(r,100));
            return [!!document.querySelector('.pcb-host'),document.getElementById(${stage}).dataset.rackPage??'0']})()`);
          if (!at[0]) say(later.id, 'its address opens no board'); else if (at[1] !== String(later.tab)) say(later.id, `its address opens the board over tab ${+at[1] + 1}, it is on tab ${+later.tab + 1}`);
          await page.run(`document.querySelector('[data-pcb-key=close]')?.click()`);
        }
        if (held && !options['no-tap']) { // closed: nothing more is asked for a board
          await wait(400);
          const meterCountBefore = meters;
          await wait(1200);
          if (meters !== meterCountBefore) say('(closed)', `${meters - meterCountBefore} requests for a board that is closed`);
        }
      } catch (viewError) { say('(view)', viewError.message); }
    }
    for (const pageError of new Set(page.errors)) { faults.push(pageError); console.log(`FAULT ${look} page error: ${pageError}`); }
    await page.close();
  }
} finally { await chrome.close(); server.close(); }
const sent = [...posts].filter((post) => !usual.has(post));
if (sent.length) { faults.push('posts'); console.log(`FAULT the boards changed something: ${sent.join(', ')}`); }
if (overlay.size) console.log(`in the overlay (wide, or no bucket): ${[...overlay].join(', ')}`);
if (bare.size) console.log(`a face with no name at all: ${[...bare.keys()].join(', ')}`);
if (noCard.size) console.log(`no card yet: ${[...noCard].join(', ')}`);
console.log(`${faults.length ? `${faults.length} faults` : 'OK'}: ${count} boards, ${looks.length} looks, ${((Date.now() - startedAt) / 1000).toFixed(0)} s`);
process.exit(faults.length ? 1 : 0);
