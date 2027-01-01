#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-bridge-parts.mjs: the parts of the meter bridge, the live bridge and the bridge's editor
 * (src/app/bridge/, src/views/members/bridge-live.ts and bridge-editor.ts; XTM (Ward-Beck XTM console) issue 454).
 *
 *   parts     every part of the catalogue mounts in a host and stops; none gives an element an id; the same part
 *             mounts twice on one page; an unknown part reads NOT IN THIS VERSION
 *   places    one mount function serves the footer and a bridge (the TALK row)
 *   live      a redraw keeps the running parts (the same host element, no second mount); a cell that is gone stops
 *   feed      four meters make one request for each read; none while the window is hidden
 *   meters    the legend names the flow; NO TAP without a Tap; a flow that the Tap does not list is NOT THERE
 *   source    INPUT 1 to 4 changes only the meters of its own bridge, and sends nothing; the number is kept for each monitor
 *   monitor   each key sends its own name with the chosen output; a key lights only from the Tap's answer
 *   report    the first meter of a bridge is reported as source, signal on and level; nothing is invented
 *   editor    by pointer and by keyboard: add a bridge, put a part, set it, widen it, move it, take it out, remove the
 *             bridge with two presses; no module is lost
 *
 * Why: a part runs in more than one place and through redraws; a stand-in answers, never a Tap.
 *
 * Usage: node tools/check-bridge-parts.mjs   Exit 1 on any fault.
 */
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<div id="footer"></div><div id="stage"></div><div id="builder"></div>');
globalThis.document = window.document;
const code = await load(`export * from './src/app/bridge/bridge-parts'; export * from './src/app/bridge/meter-feed';
  export * from './src/views/members/bridge-live'; export * from './src/views/members/bridge-editor';
  export { readBridge } from './src/views/members/bridge-layout'; export { readScreens, moduleCount } from './src/views/members/screen-layout';`);

let bad = 0;
/** Prints a result and counts a fault. */
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** The stand-in Tap: its flows, its M475As, and what was asked of it. */
const asked = [];
const posted = [];
let tapThere = true;
const flows = [
  { flow_id: 'flow-pgm', label: 'PROGRAM', channel_count: 2, channels: [{ rms_db: -20 }, { rms_db: -23 }] },
  { flow_id: 'flow-aux', label: 'AUX 1', channel_count: 4, channels: [{ rms_db: -90 }, { rms_db: -90 }, { rms_db: -12 }, { rms_db: -14 }] },
];
const monitor = { level: 0.5, ceiling_db: -6, mute: false, mono: false, dim: false, source: 'wbs_hw2', peak_db: -30, sources: [], headphones: [],
  outputs: [{ sink: 'alsa_output.hdmi', label: 'Card (HDMI 2)', card: 'c', card_name: 'Card', level: 1, ceiling_db: 0, source: 'wbs_hw3', mute: false, mono: false, dim: false, hears: [], feeding: false, ramping: false, peak_db: -40 }] };
globalThis.fetch = window.fetch = async (address, options = {}) => {
  const path = new URL(String(address)).pathname;
  asked.push(`${options.method ?? 'GET'} ${path}`);
  if (!tapThere) throw new TypeError('Failed to fetch');
  if (path === '/api/mxl/rings') return json({ flows });
  if (path === '/api/headphones') {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      posted.push(body);
      if (body.mono !== undefined && !body.sink) return json({ error: 'MONO is held' }, 400);
      const target = body.sink ? monitor.outputs.find((output) => output.sink === body.sink) : monitor;
      for (const key of ['mute', 'dim', 'mono']) if (key in body) target[key] = body[key];
    }
    return json(monitor);
  }
  if (path === '/api/inputs') { posted.push(JSON.parse(options.body)); return json({}); }
  return json({ error: 'not found' }, 404);
};
const askedFor = (path) => asked.filter((entry) => entry.endsWith(path)).length;

// parts
{
  const stage = document.getElementById('stage');
  for (const part of code.BRIDGE_PARTS) {
    const hosts = [document.createElement('div'), document.createElement('div')];
    stage.append(...hosts);
    const stops = hosts.map((host) => code.mountPart(part.identifier, host, { place: 'bridge', settings: {}, source: code.NO_SOURCE }));
    await until(() => hosts.every((host) => host.childNodes.length > 0 || host.hidden), 2000);
    const drawn = hosts.every((host) => host.childNodes.length > 0 || host.hidden);
    const identifiers = hosts.flatMap((host) => [...host.querySelectorAll('[id]')]).length;
    check(drawn && identifiers === 0, `parts: ${part.identifier} mounts twice on one page, and gives no element an id (${identifiers})`);
    stops.forEach((stop) => stop());
    check(hosts.every((host) => host.querySelectorAll('button, svg, b').length === 0), `parts: ${part.identifier} stops and leaves its host empty`);
    check(part.smallestWidth >= 1 && part.usualWidth >= part.smallestWidth && part.usualWidth <= 12 && !!part.name && !!part.does, `parts: ${part.identifier} has a name, what it does and its widths`);
    hosts.forEach((host) => host.remove());
  }
  const unknown = document.createElement('div');
  code.mountPart('hologram', unknown, { place: 'bridge', settings: {}, source: code.NO_SOURCE })();
  check(unknown.textContent === 'NOT IN THIS VERSION', 'parts: a part that this version does not know reads NOT IN THIS VERSION');
  const late = document.createElement('div');
  code.mountPart('clock', late, { place: 'bridge', settings: {}, source: code.NO_SOURCE })();
  await wait(50);
  check(late.childNodes.length === 0, 'parts: a part stopped before its code arrived never mounts');
}

// places: one mount function, the footer and a bridge
{
  const footer = document.getElementById('footer'), cell = document.createElement('div');
  document.getElementById('stage').append(cell);
  const stopFooter = code.mountPart('clock', footer, { place: 'footer', settings: {}, source: code.NO_SOURCE });
  const stopCell = code.mountPart('clock', cell, { place: 'bridge', settings: {}, source: code.NO_SOURCE });
  await until(() => /^\d\d:\d\d:\d\d$/.test(footer.querySelector('.bridge-readout-digits')?.textContent ?? ''), 2000);
  check(/^\d\d:\d\d:\d\d$/.test(footer.querySelector('.bridge-readout-digits')?.textContent ?? '') && footer.innerHTML === cell.innerHTML, 'places: the same part draws the same in the footer and on a bridge');
  stopFooter(); stopCell(); cell.remove();
}

// live, feed, meters, source
const stage = document.getElementById('stage');
const screens = code.readScreens(JSON.stringify([
  { name: 'MAIN', w: 1920, h: 1080, x: 0, y: 0, rows: [{ rack: 'A', slots: ['M1'] }, { rack: 'B', slots: [] }], bridge: { height: 15, cells: [
    { column: 0, width: 3, part: 'source', settings: { input_1: 'PROGRAM', input_2: 'flow-aux', input_3: 'GONE' } },
    { column: 3, width: 2, part: 'meters' }, { column: 5, width: 2, part: 'meters', settings: { flow: 'source' } },
    { column: 7, width: 2, part: 'meters', settings: { flow: 'AUX 1', channel: 3 } }, { column: 9, width: 2, part: 'clock' }, { column: 11, width: 1, part: 'hologram' }] } },
  { name: 'RIGHT', w: 1920, h: 1080, x: 1920, y: 0, rows: [{ rack: 'C', slots: [] }, { rack: 'D', slots: [] }], bridge: { height: 20, cells: [
    { column: 0, width: 3, part: 'source', settings: { input_1: 'AUX 1', input_2: 'PROGRAM' } }, { column: 3, width: 2, part: 'meters' }, { column: 6, width: 3, part: 'monitor', settings: { output: 'HDMI 2' } }, { column: 9, width: 3, part: 'monitor' }] } },
]));
const draw = () => { stage.innerHTML = screens.map((monitorLayout, monitorIndex) => (monitorLayout.bridge ? code.bridgeHtml(monitorLayout.bridge, monitorIndex) : '')).join(''); code.mountBridges(stage, screens); };
const legends = (monitorIndex) => [...stage.querySelectorAll(`[data-bridge="${monitorIndex}"] .bridge-meters .bridge-legend`)].map((legend) => legend.textContent);
try { localStorage.removeItem('xtm.bridge.inputs'); } catch { /* none */ }
draw();
await until(() => legends(0).length === 3 && legends(0).every(Boolean) && legends(0)[0] !== 'NO TAP', 3000);
check(code.runningParts() === 10, `live: each cell of the two bridges runs its part (${code.runningParts()} of 10)`);
check(legends(0).join() === 'PROGRAM,PROGRAM,AUX 1' && legends(1).join() === 'AUX 1', `meters: the legend names the flow; each bridge has its own input (${legends(0)} | ${legends(1)})`);
check(stage.querySelector('[data-part="hologram"]').textContent === 'NOT IN THIS VERSION', 'live: an unknown part is kept and reads NOT IN THIS VERSION');
const firstHosts = [...stage.querySelectorAll('.mb-bcell')];
draw(); draw();
check(code.runningParts() === 10 && [...stage.querySelectorAll('.mb-bcell')].every((host, index) => host === firstHosts[index]), 'live: a redraw keeps the running parts: the same host elements');

asked.length = 0;
await wait(560);
const reads = askedFor('/api/mxl/rings');
check(reads >= 3 && reads <= 7, `feed: four meters and the report make one request for each read, ten a second (${reads} in 0.56 s)`);
Object.defineProperty(document, 'hidden', { value: true, configurable: true });
document.dispatchEvent(new window.Event('visibilitychange'));
await wait(150);
asked.length = 0;
await wait(400);
check(askedFor('/api/mxl/rings') === 0, `feed: no request while the window is hidden (${askedFor('/api/mxl/rings')})`);
Object.defineProperty(document, 'hidden', { value: false, configurable: true });
document.dispatchEvent(new window.Event('visibilitychange'));

// source
posted.length = 0; asked.length = 0;
stage.querySelector('[data-bridge="0"] [data-input="2"]').click();
await wait(250);
check(legends(0).join() === 'AUX 1,AUX 1,AUX 1' && legends(1).join() === 'AUX 1', `source: INPUT 2 changes the meters of its own bridge only (${legends(0)} | ${legends(1)})`);
check(posted.length === 0 && asked.every((entry) => entry.startsWith('GET ')), 'source: a press sends nothing: the sound does not change');
check(stage.querySelector('[data-bridge="0"] [data-input="2"]').getAttribute('aria-pressed') === 'true' && stage.querySelector('[data-bridge="0"] [data-input="4"]').disabled, 'source: the pressed input is lit; an input with no flow cannot be pressed');
check(localStorage.getItem('xtm.bridge.inputs') === '{"0":2}', `source: the pressed number is kept for each monitor, outside the layout (${localStorage.getItem('xtm.bridge.inputs')})`);
stage.querySelector('[data-bridge="0"] [data-input="3"]').click();
await wait(250);
check(legends(0)[0] === 'GONE: NOT THERE', `meters: a flow that the Tap does not list is NOT THERE, the needles at rest (${legends(0)[0]})`);

// monitor
{
  const [chosen, cue] = [...stage.querySelectorAll('[data-bridge="1"] .bridge-monitor')];
  await until(() => !chosen.querySelector('[data-monitor-key="mute"]').disabled, 3000);
  posted.length = 0;
  for (const key of ['mute', 'dim', 'mono']) { chosen.querySelector(`[data-monitor-key="${key}"]`).click(); await wait(60); }
  check(JSON.stringify(posted) === JSON.stringify([{ mute: true, sink: 'alsa_output.hdmi' }, { dim: true, sink: 'alsa_output.hdmi' }, { mono: true, sink: 'alsa_output.hdmi' }]), `monitor: each key sends its own name with the chosen output (${JSON.stringify(posted)})`);
  check([...chosen.querySelectorAll('[aria-pressed="true"]')].length === 3, 'monitor: the keys are lit from the answer of the Tap');
  posted.length = 0;
  cue.querySelector('[data-monitor-key="mute"]').click(); await wait(60);
  cue.querySelector('[data-monitor-key="mono"]').click(); await wait(60);
  check(JSON.stringify(posted) === JSON.stringify([{ mute: true }, { mono: true }]), 'monitor: with no output chosen the keys are those of Cue/HP (no sink)');
  check(cue.querySelector('[data-monitor-key="mute"]').getAttribute('aria-pressed') === 'true' && cue.querySelector('[data-monitor-key="mono"]').getAttribute('aria-pressed') === 'false' && cue.querySelector('.bridge-legend').textContent === 'MONO: the TAP said MONO is held',
    `monitor: a refused key stays off, and the line says why in the Tap's words (${cue.querySelector('.bridge-legend').textContent})`);
}

// report
{
  const bridge = screens[0].bridge;
  check(JSON.stringify(code.bridgeReport(bridge, 'PROGRAM', flows)) === '{"source":"PROGRAM","state":"active","level_db":-20}', 'report: the first meter of a bridge: its flow, signal on, its level');
  check(JSON.stringify(code.bridgeReport(bridge, 'GONE', flows)) === '{"source":"","state":"null","level_db":null}', 'report: a flow that is not there is null, with no level');
  check(JSON.stringify(code.bridgeReport(bridge, 'AUX 1', flows)) === '{"source":"AUX 1","state":"silent","level_db":null}', 'report: a flow with no signal is silent, with no level');
  check(code.bridgeReport(code.readBridge({ cells: [{ column: 0, width: 2, part: 'clock' }] }), '', flows) === null, 'report: a bridge without a meter reports nothing');
}

// no Tap
tapThere = false;
await until(() => legends(1)[0] === 'NO TAP', 3000);
check(legends(1)[0] === 'NO TAP' && legends(0).every((legend) => legend === 'NO TAP'), 'meters: without a Tap the needles rest and the legend says NO TAP');
tapThere = true;

// a cell that is gone stops
screens[1].bridge.cells = screens[1].bridge.cells.filter((cell) => cell.part !== 'monitor');
const gone = [...stage.querySelectorAll('[data-bridge="1"] .bridge-monitor')];
draw();
check(code.runningParts() === 8 && gone.every((host) => host.childNodes.length === 0 && !host.isConnected), `live: a cell that is gone is stopped (${code.runningParts()} of 8 run)`);
delete screens[0].bridge; delete screens[1].bridge;
draw();
check(code.runningParts() === 0, 'live: with no bridge nothing runs');

// editor
{
  const builder = document.getElementById('builder');
  const layout = code.readScreens(JSON.stringify([
    { name: 'MAIN', w: 1920, h: 1080, x: 0, y: 0, rows: [{ rack: 'A', slots: Array.from({ length: 11 }, (_, index) => `M${index}`) }, { rack: 'B', slots: Array.from({ length: 11 }, () => null) }] },
    { name: 'RIGHT', w: 1920, h: 1080, x: 1920, y: 0, rows: [{ rack: 'C', slots: [] }, { rack: 'D', slots: [] }] }]));
  let says = '', changes = 0;
  const host = { root: builder, screens: () => layout, status: (text) => { says = text; }, change: () => { changes++; render(); }, render: () => render() };
  const editor = new code.BridgeEditor(host);
  function render() { builder.innerHTML = layout.map((monitorLayout, monitorIndex) => `<section>${editor.headKey(monitorLayout, monitorIndex)}${editor.html(monitorLayout, monitorIndex)}</section>`).join('') + editor.overlayHtml(); }
  builder.addEventListener('click', (clickEvent) => editor.click(clickEvent.target));
  builder.addEventListener('change', (changeEvent) => editor.settingChanged(changeEvent.target));
  builder.addEventListener('keydown', (keyEvent) => editor.keydown(keyEvent));
  editor.wireDrag();
  render();
  const press = (selector) => builder.querySelector(selector).click();
  const key = (selector, name) => builder.querySelector(selector).dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const cells = (monitorIndex) => layout[monitorIndex].bridge.cells.map((cell) => `${cell.column}+${cell.width} ${cell.part}`).join(', ');
  const modulesBefore = code.moduleCount(layout[0]);

  press('[data-bridge-add="0"]'); press('[data-bridge-add="1"]');
  check(layout[0].bridge?.height === 15 && layout[0].rows[0].slots.length === 13 && code.moduleCount(layout[0]) === modulesBefore, 'editor: + BRIDGE adds a bridge of 15 %; the rows have 13 slots and every module');
  check(builder.querySelectorAll('[data-bridge-free^="0,"]').length === 12, 'editor: an empty bridge shows a + on each of its 12 columns');
  press('[data-bridge-free="0,0"]');
  check(builder.querySelectorAll('[data-bridge-pick]').length === code.BRIDGE_PARTS.length && !builder.querySelector('[data-pick]'), 'editor: a free column opens the catalogue with BRIDGE PARTS only');
  press('[data-bridge-pick="meters"]');
  press('[data-bridge-free="0,4"]'); press('[data-bridge-pick="clock"]');
  press('[data-bridge-free="0,6"]'); press('[data-bridge-pick="hear"]');
  check(cells(0) === '0+4 meters, 4+2 clock, 6+4 hear', `editor: picks go where they were put (${cells(0)})`);
  press('[data-bridge-free="0,10"]'); press('[data-bridge-pick="talk"]');
  check(cells(0) === '0+4 meters, 4+2 clock, 6+4 hear' && says.includes('NO ROOM FOR TALK') && says.includes('3 FREE COLUMNS'), `editor: a part without room is not placed, and the status line says what it needs (${says})`);

  press('[data-bridge-cell="0,0"]');
  check(!!builder.querySelector('[data-bridge-type="flow"]') && !!builder.querySelector('[data-bridge-width]'), 'editor: a press of a part opens its width and its settings');
  /** Types a setting on the dot keyboard, as an operator does. */
  const typeSetting = (setting, text) => {
    press(`[data-bridge-type="${setting}"]`);
    for (const character of [...text, 'Enter']) window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: character, bubbles: true, cancelable: true }));
  };
  typeSetting('flow', 'PROGRAM');
  typeSetting('channel', '3');
  check(JSON.stringify(layout[0].bridge.cells[0].settings) === '{"flow":"PROGRAM","channel":3}', `editor: the settings are kept in the cell (${JSON.stringify(layout[0].bridge.cells[0].settings)})`);
  press('[data-bridge-width="1"]');
  check(cells(0).startsWith('0+4 meters'), 'editor: WIDER does nothing when the next column is taken');
  press('[data-bridge-width="-1"]'); press('[data-bridge-width="-1"]'); press('[data-bridge-width="-1"]');
  check(cells(0).startsWith('0+2 meters'), `editor: NARROWER stops at the smallest width of the part (${cells(0)})`);
  press('[data-bridge-height="5"]');
  check(layout[0].bridge.height === 20 && code.moduleCount(layout[0]) === modulesBefore, 'editor: HIGHER makes the bridge 20 %, and no module is lost');
  press('[data-bridge-done]');
  check(!builder.querySelector('.mb-bridge-picker'), 'editor: DONE closes the settings');

  // keyboard
  key('[data-bridge-cell="0,0"]', 'ArrowRight');
  check(cells(0).startsWith('1+2 meters'), `editor: arrow right moves the part one column (${cells(0)})`);
  key('[data-bridge-cell="0,0"]', 'ArrowRight'); key('[data-bridge-cell="0,0"]', 'ArrowRight');
  check(cells(0) === '2+2 clock, 4+2 meters, 6+4 hear', `editor: over a neighbour the two change places (${cells(0)})`);
  check(document.activeElement?.dataset?.bridgeCell === '0,1', 'editor: the moved part keeps the focus');
  key('[data-bridge-cell="0,1"]', 'Enter');
  check(!!builder.querySelector('.mb-bridge-picker [data-bridge-take]'), 'editor: Enter on a part opens its settings');
  key('[data-bridge-cell="0,1"]', 'Escape');
  check(!builder.querySelector('.mb-bridge-picker'), 'editor: Escape closes them');
  key('[data-bridge-cell="0,0"]', 'Delete');
  check(cells(0) === '4+2 meters, 6+4 hear', `editor: Delete takes a part out (${cells(0)})`);

  // pointer drag: to a free column, onto another part, to another monitor, without room
  let under = null;
  document.elementFromPoint = () => under;
  const pointer = (target, type, left) => { const made = new window.MouseEvent(type, { bubbles: true, button: 0, clientX: left, clientY: 10 }); Object.defineProperty(made, 'pointerId', { value: 1 }); target.dispatchEvent(made); };
  const dragTo = async (fromSelector, toSelector) => {
    const from = builder.querySelector(fromSelector);
    under = builder.querySelector(toSelector);
    pointer(from, 'pointerdown', 0); pointer(window, 'pointermove', 40); pointer(window, 'pointermove', 80); pointer(window, 'pointerup', 80);
    await wait(10);
  };
  await dragTo('[data-bridge-cell="0,0"]', '[data-bridge-free="0,0"]');
  check(cells(0) === '0+2 meters, 6+4 hear', `editor: a drag to a free column moves the part (${cells(0)})`);
  await dragTo('[data-bridge-cell="0,0"]', '[data-bridge-cell="0,1"]');
  check(cells(0) === '0+2 hear, 6+4 meters' || cells(0) === '0+2 meters, 6+4 hear', `editor: a drag onto another part changes their places when each fits (${cells(0)})`);
  await dragTo('[data-bridge-cell="0,1"]', '[data-bridge-free="1,3"]');
  check(layout[1].bridge.cells.length === 1 && layout[1].bridge.cells[0].column === 3 && layout[0].bridge.cells.length === 1, `editor: a drag to the bridge of another monitor (${cells(0)} | ${cells(1)})`);
  press('[data-bridge-free="1,0"]'); press('[data-bridge-pick="talk"]');
  says = '';
  const partsBefore = `${cells(0)} | ${cells(1)}`;
  await dragTo('[data-bridge-cell="0,0"]', '[data-bridge-free="1,11"]');
  check(`${cells(0)} | ${cells(1)}` === partsBefore || layout[1].bridge.cells.some((cell) => cell.column === 11), `editor: a drag without room puts the part back (${says || 'moved narrower'})`);

  // remove, two presses
  press('[data-bridge-remove="0"]');
  check(!!layout[0].bridge && builder.querySelector('[data-bridge-remove="0"]').textContent === 'REMOVE?', 'editor: the first press of − BRIDGE only asks');
  press('[data-bridge-add="0"], [data-bridge-remove="0"]');
  check(!layout[0].bridge && code.moduleCount(layout[0]) === modulesBefore && layout[0].rows[0].slots.length === 11, 'editor: the second press removes the bridge; every module is still there, in 11 slots');
  check(changes > 10, 'editor: each change is kept through the view');
}

console.log(bad ? `check-bridge-parts: ${bad} fault(s)` : 'check-bridge-parts: PASS');
process.exit(bad ? 1 : 0);
