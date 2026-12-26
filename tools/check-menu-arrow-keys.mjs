#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-menu-arrow-keys.mjs: checks the arrow, Home and End keys of the footer's menus (src/app/menu-arrow-keys.ts,
 * XTM (Ward-Beck XTM console) issue 336).
 *
 *   the bar        Left, Right, Home and End move along the group keys; Down and Up open a list at its first or last key
 *   an open list   Up, Down, Home and End move in it; Left and Right shut it and go to the group key beside
 *   the page       Up and Down move over every key; Left and Right go to the group beside
 *   left alone     a box that is typed in, a key with Control held, a key already used
 *
 * Why: the lists say that they are menus, and the arrow keys did nothing in them. Runs the module in jsdom on a small
 * copy of the footer's markup.
 *
 * Usage: node tools/check-menu-arrow-keys.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';

const groupMarkup = (name, keys) => `<div class="fv-group" data-group="${name}"><button type="button" class="fv-group-btn" id="${name}">${name}</button><div class="fv-group-list">${keys}</div></div>`;
const keyMarkup = (id, more = '') => `<button type="button" id="${id}" ${more}>${id}</button>`;
const dom = new JSDOM(`<!doctype html><body><div id="menu" class="inline" tabindex="-1">${
  groupMarkup('find', '<input id="box">')
}${groupMarkup('inputs', keyMarkup('one') + keyMarkup('two') + keyMarkup('aired', 'style="order:-1"'))}${groupMarkup('clocks', keyMarkup('three') + keyMarkup('four'))}</div></body>`);
const { window } = dom;
const { document } = window;

const out = await build({ input: 'src/app/menu-arrow-keys.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { menuArrowKeys } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

const menu = document.getElementById('menu');
const openList = (group) => menu.querySelectorAll('.fv-group').forEach((other) => other.classList.toggle('open', other === group));
/** On screen as the style sheet has it: on the bar a list shows only when its group is open; on the page every list does. */
menuArrowKeys(menu, openList, (element) => !menu.classList.contains('inline') || !element.closest('.fv-group-list') || !!element.closest('.fv-group.open'));

/** Presses `key` on the focused element; gives the id of the element that has the focus then. */
const press = (key, more = {}) => {
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
  return document.activeElement.id;
};
const open = () => menu.querySelector('.fv-group.open')?.dataset.group ?? '';
const focus = (id) => document.getElementById(id).focus();

focus('menu');
assert.equal(press('Home'), 'find', 'Home from the menu itself: its first key');
assert.equal(press('ArrowRight'), 'inputs');
assert.equal(press('End'), 'clocks');
assert.equal(press('ArrowRight'), 'find', 'round the end');
assert.equal(press('ArrowLeft'), 'clocks');
focus('inputs');
assert.equal(press('ArrowDown'), 'aired', 'Down opens the list at the key seen first');
assert.equal(open(), 'inputs');
assert.equal(press('ArrowDown'), 'one');
assert.equal(press('ArrowDown'), 'two');
assert.equal(press('ArrowDown'), 'aired', 'round the end');
assert.equal(press('ArrowUp'), 'two');
assert.equal(press('Home'), 'aired');
assert.equal(press('End'), 'two');
assert.equal(press('ArrowRight'), 'clocks', 'Right: the next group key');
assert.equal(open(), '', 'its list shut');
assert.equal(press('ArrowUp'), 'four', 'Up opens the list at its last key');
assert.equal(press('ArrowLeft'), 'inputs');
focus('find');
assert.equal(press('ArrowDown'), 'box', 'FIND opens at its box');
assert.equal(press('ArrowLeft'), 'box', 'the box keeps its keys');
assert.equal(press('Home'), 'box');
openList(null);
focus('inputs');
assert.equal(press('ArrowRight', { ctrlKey: true }), 'inputs', 'a key with Control is the browser\'s');

menu.classList.remove('inline');
focus('two');
assert.equal(press('ArrowDown'), 'clocks', 'on the page: on into the next group');
assert.equal(press('ArrowDown'), 'three');
assert.equal(press('ArrowLeft'), 'inputs', 'Left: the previous group');
assert.equal(press('End'), 'four');
assert.equal(press('Home'), 'find');
console.log('footer menus: the arrow, Home and End keys move the focus');
