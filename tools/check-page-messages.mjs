/**
 * Tests the messages on the face, src/app/page-message.ts, and that the .WBS import and the CSV (Comma-Separated Values)
 * export open no browser message box (issue #306).
 *
 * Why: a browser message box stops the whole page, the meters too.
 *
 * How: the module runs against a pretend document and session storage, with pretend timers.
 *
 * Usage: node tools/check-page-messages.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** A pretend element with only what the module uses. */
function element() {
  let text = '';
  const attributes = {};
  return {
    children: [], attributes, listeners: {},
    setAttribute(name, value) { attributes[name] = value; },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    append(...more) { this.children.push(...more); },
    get textContent() { return text + this.children.map((child) => child.textContent).join(''); },
    set textContent(value) { text = value; this.children = []; },
  };
}

const body = element();
const find = (from, id) => (from.id === id ? from : from.children.map((child) => find(child, id)).find(Boolean) ?? null);
const stored = {};
globalThis.document = { body, createElement: element, getElementById: (id) => find(body, id) };
globalThis.sessionStorage = {
  getItem: (key) => stored[key] ?? null,
  setItem: (key, value) => { stored[key] = value; },
  removeItem: (key) => { delete stored[key]; },
};
mock.timers.enable({ apis: ['setTimeout'] });
const { showPageMessage, keepPageMessage, showKeptPageMessage } = await import('../src/app/page-message.ts');
const region = (kind) => find(body, `xtmPageMessage-${kind}`);

test('a notice is a status region, is written after the region is there, and goes away', () => {
  showPageMessage('no log yet');
  assert.equal(region('status').attributes.role, 'status');
  assert.equal(region('status').textContent, '');
  mock.timers.tick(60);
  assert.equal(region('status').textContent, 'no log yetCLOSE');
  mock.timers.tick(8000);
  assert.equal(region('status').textContent, '');
});

test('an error is an alert region and stays until CLOSE', () => {
  showPageMessage('bad file', 'alert');
  mock.timers.tick(60000);
  assert.equal(region('alert').attributes.role, 'alert');
  assert.equal(region('alert').textContent, 'bad fileCLOSE');
  region('alert').children[1].listeners.click();
  assert.equal(region('alert').textContent, '');
});

test('a kept message shows one time after the next load', () => {
  keepPageMessage('not restored');
  showKeptPageMessage();
  mock.timers.tick(60);
  assert.equal(region('alert').textContent, 'not restoredCLOSE');
  assert.deepEqual(stored, {});
});

test('the .WBS import and the CSV export call no alert()', () => {
  for (const file of ['../src/app/wbs-profile.ts', '../src/app/csv-export.ts']) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), 'utf8'), /\balert\(/, file);
  }
});
