#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The batched text fit of the signal-flow graph (src/views/text-fit.ts) against the old fit by halving (XTM.WBSps.ca#351).
 *
 * Purpose: the labels must be cut as before, and measured once.
 * Function: loads a page of SVG (Scalable Vector Graphics) labels in its own headless Chrome, fits one copy by the old
 * halving and one by fitTexts, and compares the results and the widths. No server, no network, no Audio Tap.
 * Reads: src/views/text-fit.ts. Writes: a temporary Chrome profile, removed. Status: current. Rerun: safe.
 * Needs: Node 22.13 or later (stripTypeScriptTypes), Chrome or Chromium ($CHROME names another).
 * Usage: node tools/check-text-fit.mjs
 * Exit: 0 the same, 1 a difference, 2 the browser did not start.
 * Related: tools/check-looks.mjs
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NO_TAP } from './no-tap.mjs';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/views/text-fit.ts', import.meta.url), 'utf8')).replace(/^export /gm, '');

/** Runs in the page: both fits of the same labels, and what differs. */
const inPage = `(() => {
  ${source}
  const words = ['PipeWire', 'monitor', 'of', 'Built-in', 'Audio', 'Analog', 'Stereo', 'AES67', '48 kHz', 'WAVE', 'AV To Office', 'MXL', 'Ťruck', '→', '__', 'iiiiii', 'MMMMMM'];
  const styles = ['', 'letter-spacing:1.5px', 'text-transform:uppercase', 'font-weight:900;font-size:13px', 'font-family:monospace'];
  const svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  svg.setAttribute('width', '2000'); svg.setAttribute('height', '20000');
  const make = (text, style) => {
    const element = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'text'));
    element.setAttribute('style', style); element.setAttribute('class', 'label' + styles.indexOf(style)); element.setAttribute('x', '10'); element.setAttribute('y', '100');
    element.textContent = text;
    return element;
  };
  const cases = [];
  for (let index = 0; index < 600; index++) {
    const text = Array.from({ length: 1 + (index % 7) }, (_, wordIndex) => words[(index * 7 + wordIndex * 5) % words.length]).join(' ');
    cases.push({ text, style: styles[index % styles.length], width: 20 + ((index * 37) % 190) });
  }
  const halving = (element, maximumWidth) => {
    const full = element.textContent;
    if (element.getComputedTextLength() <= maximumWidth) return;
    let low = 0, high = full.length;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      element.textContent = full.slice(0, middle).trimEnd() + '…';
      if (element.getComputedTextLength() <= maximumWidth) low = middle; else high = middle - 1;
    }
    element.textContent = full.slice(0, low).trimEnd() + '…';
  };
  const old = cases.map((one) => { const element = make(one.text, one.style); halving(element, one.width); return element; });
  const rooms = cases.map((one) => ({ element: make(one.text, one.style), maximumWidth: one.width }));
  const measured = fitTexts(rooms, 'look');
  const different = [], tooWide = [];
  rooms.forEach(({ element, maximumWidth }, index) => {
    if (element.textContent !== old[index].textContent) different.push([cases[index].text, maximumWidth, old[index].textContent, element.textContent]);
    if (element.textContent.length > 1 && element.getComputedTextLength() > maximumWidth + 0.5) tooWide.push([element.textContent, maximumWidth, element.getComputedTextLength()]);
  });
  // A second fit of the same labels takes them from the results kept, and measures nothing.
  const again = cases.map((one) => ({ element: make(one.text, one.style), maximumWidth: one.width }));
  let reads = 0;
  const count = SVGTextContentElement.prototype.getComputedTextLength;
  SVGTextContentElement.prototype.getComputedTextLength = function () { reads++; return count.call(this); };
  fitTexts(again, 'look');
  SVGTextContentElement.prototype.getComputedTextLength = count;
  const keptDifferent = again.filter(({ element }, index) => element.textContent !== rooms[index].element.textContent).length;
  // A hidden drawing cannot be measured: the labels stay whole, and the fit says so.
  svg.style.display = 'none';
  const hidden = make('A label of a hidden drawing', '');
  const hiddenMeasured = fitTexts([{ element: hidden, maximumWidth: 10 }], 'hidden');
  return { total: cases.length, cut: old.filter((element) => element.textContent.endsWith('…')).length, measured, different: different.length, examples: different.slice(0, 5), tooWide: tooWide.slice(0, 5), readsAgain: reads, keptDifferent, hiddenMeasured, hiddenText: hidden.textContent };
})()`;

const profile = mkdtempSync(join(tmpdir(), 'check-text-fit-'));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', [NO_TAP, '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-pipe', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let buffered = '', sequence = 0;
const waiting = new Map();
chrome.stdio[4].on('data', (chunk) => {
  const parts = (buffered + chunk).split('\0');
  buffered = parts.pop();
  for (const part of parts) { const message = JSON.parse(part); waiting.get(message.id)?.(message); waiting.delete(message.id); }
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const identifier = ++sequence;
  waiting.set(identifier, (message) => (message.error ? reject(new Error(message.error.message)) : resolve(message.result)));
  chrome.stdio[3].write(`${JSON.stringify({ id: identifier, method, params, sessionId })}\0`);
});
let status = 2;
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const answer = await send('Runtime.evaluate', { expression: inPage, returnByValue: true }, sessionId);
  if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description);
  const result = answer.result.value;
  console.log(JSON.stringify(result));
  // Kerning against the ellipsis can move a cut by one character: allowed for one label in a hundred, never too wide.
  const good = result.measured && result.cut > 100 && result.different <= result.total / 100 && !result.tooWide.length && !result.readsAgain && !result.keptDifferent && !result.hiddenMeasured && result.hiddenText === 'A label of a hidden drawing';
  console.log(good ? 'text fit: ok' : 'text fit: FAILED');
  status = good ? 0 : 1;
} catch (failure) {
  console.error(String(failure));
} finally {
  chrome.kill('SIGKILL');
  await new Promise((resolve) => setTimeout(resolve, 300));
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(status);
