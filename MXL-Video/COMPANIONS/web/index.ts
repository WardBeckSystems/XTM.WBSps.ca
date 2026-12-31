/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The COMPANIONS rack (under NMOS (Networked Media Open Specifications)): the connection plugins written for Bitfocus Companion, run by the Audio Tap with
 * no Companion.
 *
 * Why: the user asked for it (user, 2026-12-24: "under control I would like a rack called \"Companions\" and this should
 * instantiate a companion device"). The plugins and their wrapper are Bitfocus's and their authors', under their own
 * licences (docs/companions/INDEX.md).
 *
 *   X790 COMPANION LIBRARY  SEARCH, eight plugins of the catalogue a page, CAPTURE ALL (every plugin onto this computer)
 *   X791 COMPANION          the picked plugin: IMPORT, START, STOP, its state and its settings
 *   X792 COMPANION ACTIONS  its actions (a press picks one), the options of the picked action, RUN, and its values
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName } from '../../../src/views/xtm/lib/dot-name';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { companions, type Action, type Field, type Instance } from './companions';
import './companions.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (#vbcompanions), its footer name and its place. */
export const bucket = { id: 'companions', title: 'COMPANIONS', order: 160 };

const PLUGIN_ROWS = 8;
const FIELD_ROWS = 5;
const ACTION_ROWS = 5;
const OPTION_ROWS = 3;
const VALUE_ROWS = 2;
const POLL_MILLISECONDS = 1500;

const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
const wink = (label: string, attributes: string, title: string, colour: 'amber' | 'green' | 'red' = 'amber'): string =>
  `<span class="cp-key"><span class="cp-silk">${label}</span><button type="button" class="mf-wink mf-wink-key mf-wink-${colour}" aria-label="${label}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}"><span class="mf-lens"></span></button></span>`;
const screen = (attributes: string, title = ''): string => `<span class="dm-name cp-screen" role="button" tabindex="0" ${attributes} title="${escapeMarkup(title)}"></span>`;
const rows = (count: number, attribute: string, title: string): string => Array.from({ length: count }, (_, row) => screen(`${attribute}="${row}"`, title)).join('');
const group = (title: string, inner: string): string => `<div class="wbs-mod-grp" data-title="${title}">${inner}</div>`;
const keys = (inner: string, columns: number): string => `<div class="cp-keys" style="--cp-keys:${columns}">${inner}</div>`;
const module = (model: string, name: string, inner: string): string =>
  `<section class="wbs-mod cp-mod" data-rack-units="2" style="--rack-units:2" aria-label="${model} ${name}">${top(model)}${inner}<div class="wbs-mod-does">${name}</div></section>`;
const turn = (which: string): string => keys(wink('BACK', `data-cp-turn="${which}" data-cp-by="-1"`, 'the page before') + wink('NEXT', `data-cp-turn="${which}" data-cp-by="1"`, 'the page after'), 2);

function html(): string {
  const library = module('X790', 'COMPANION LIBRARY', group('SEARCH', screen('data-cp-search', 'type a maker, a device or a word'))
    + group('PLUGINS', rows(PLUGIN_ROWS, 'data-cp-plugin', 'press to pick'))
    + screen('data-cp-count') + turn('plugin')
    + group('LIBRARY', screen('data-cp-capture-state') + keys(wink('CAPTURE ALL', 'data-cp-capture', 'download every plugin to this computer, with its credits', 'green'), 1)));
  const picked = module('X791', 'COMPANION', screen('data-cp-name') + screen('data-cp-about') + screen('data-cp-state')
    + keys(wink('IMPORT', 'data-cp-do="import"', 'download this plugin, check it and unpack it') + wink('START', 'data-cp-do="start"', 'run it', 'green') + wink('STOP', 'data-cp-do="stop"', 'end it', 'red'), 3)
    + group('SETTINGS', rows(FIELD_ROWS, 'data-cp-field', 'press to change')) + turn('field'));
  const actions = module('X792', 'COMPANION ACTIONS', group('ACTIONS', rows(ACTION_ROWS, 'data-cp-action', 'press to pick')) + turn('action')
    + group('OPTIONS', rows(OPTION_ROWS, 'data-cp-option', 'press to change'))
    + keys(wink('RUN', 'data-cp-run', 'do the picked action', 'green'), 1)
    + group('VALUES', rows(VALUE_ROWS, 'data-cp-value', 'a value the plugin reports')));
  return `<div class="wbs-bay cp-bay" data-rack-group="COMPANIONS">${library}${picked}${actions}</div>`;
}

/** Gives the words of a value for a screen: a choice by its label, a secret as stars. */
function words(field: Field, value: unknown): string {
  if (field.type.startsWith('secret')) return value ? '********' : '-';
  const choice = field.choices?.find((candidate) => candidate.id === value);
  if (choice) return choice.label;
  return value === undefined || value === null || value === '' ? '-' : typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** Asks for the next value of a field: a choice and a check box step, the others are typed. */
function change(field: Field, value: unknown, done: (next: unknown) => void): void {
  if (field.type === 'checkbox') done(!value);
  else if (field.choices?.length) done(field.choices[(field.choices.findIndex((candidate) => candidate.id === value) + 1) % field.choices.length]!.id);
  else if (field.type !== 'static-text') {
    openDotKeyboard({ title: field.label ?? field.id, value: field.type.startsWith('secret') ? '' : String(value ?? ''), maximum: 64, anyCase: true, done: (typed) => done(field.type === 'number' ? Number(typed) : typed) });
  }
}

/** Mounts the rack in `stage`. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = html();
  const root = stage.querySelector<HTMLElement>('.cp-bay')!;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  let search = '';
  let pickedAction = '';
  const options: Record<string, unknown> = {};
  const page: Record<string, number> = { plugin: 0, field: 0, action: 0 };

  const matches = () => {
    const wanted = search.toLowerCase().split(/\s+/).filter(Boolean);
    return companions.catalogue.filter((plugin) => {
      const text = [plugin.name, plugin.manufacturer, ...plugin.products, ...plugin.keywords].join(' ').toLowerCase();
      return wanted.every((word) => text.includes(word));
    });
  };
  const instance = (): Instance | undefined => companions.reply?.instances.find((candidate) => candidate.module === companions.selected);
  const actionList = (): Action[] => { const list = instance()?.actions; return Array.isArray(list) ? list : []; };
  const lit = (element: Element, on: boolean) => { element.classList.toggle('lit', on); element.setAttribute('aria-pressed', String(on)); };
  /** Fills one group of rows with a page of a list. */
  const fill = <Entry>(attribute: string, list: Entry[], count: number, first: number, show: (entry: Entry) => [string, 'red' | 'green' | 'yellow']) => {
    for (let row = 0; row < count; row++) {
      const element = find(`[${attribute}="${row}"]`);
      const entry = list[first + row];
      const [text, colour] = entry === undefined ? ['', 'red' as const] : show(entry);
      setDotName(element, text, 16, colour);
      element.title = text;
    }
  };
  const clampPage = (which: string, length: number, count: number) => { page[which] = Math.max(0, Math.min(page[which]!, Math.ceil(length / count) - 1)); return page[which]! * count; };

  const paint = () => {
    const reply = companions.reply;
    const found = matches();
    const importedNames = new Set(reply?.imported.map((plugin) => plugin.module));
    setDotName(find('[data-cp-search]'), search || 'ALL', 16, 'yellow');
    const first = clampPage('plugin', found.length, PLUGIN_ROWS);
    fill('data-cp-plugin', found, PLUGIN_ROWS, first, (plugin) => [plugin.name, plugin.id === companions.selected ? 'yellow' : importedNames.has(plugin.id) ? 'green' : 'red']);
    setDotName(find('[data-cp-count]'), companions.catalogueError || `${found.length} PLUGINS`, 16, companions.catalogueError ? 'yellow' : 'red');
    const library = reply?.library;
    const tapWords = companions.tap === false ? 'NO TAP' : companions.tap === 'old' ? 'NEW TAP' : '';
    setDotName(find('[data-cp-capture-state]'), tapWords || (library?.running ? `${library.done} / ${library.total}` : `${library?.captured ?? 0} CAPTURED`), 16, library?.running ? 'green' : 'red');
    lit(find('[data-cp-capture]'), !!library?.running);

    const listed = companions.catalogue.find((plugin) => plugin.id === companions.selected);
    const running = instance();
    const local = reply?.imported.find((plugin) => plugin.module === companions.selected);
    setDotName(find('[data-cp-name]'), listed?.name ?? 'PICK A PLUGIN', 16, 'yellow', 2);
    setDotName(find('[data-cp-about]'), listed ? `${listed.license} ${local ? local.version : listed.latestVersionNumber ?? ''}` : '-', 16, 'red');
    const stateWords = tapWords || companions.refusal || (running ? `${running.status} ${running.message ?? ''}`.trim() : local ? 'IMPORTED' : listed ? 'NOT IMPORTED' : '-');
    setDotName(find('[data-cp-state]'), stateWords.toUpperCase(), 16, companions.refusal || tapWords ? 'yellow' : running?.status === 'ok' ? 'green' : 'red', 2);
    find('[data-cp-state]').title = stateWords; // a long reason does not fit on the screen
    lit(find('[data-cp-do="import"]'), !!local);
    lit(find('[data-cp-do="start"]'), !!running && running.status !== 'stopped');
    lit(find('[data-cp-do="stop"]'), !!local && !running);
    const fields = running?.fields.filter((field) => field.type !== 'static-text') ?? [];
    const firstField = clampPage('field', fields.length, FIELD_ROWS);
    fill('data-cp-field', fields, FIELD_ROWS, firstField, (field) => [`${field.label ?? field.id}: ${words(field, running!.settings[field.id])}`, 'yellow']);

    const list = actionList();
    const firstAction = clampPage('action', list.length, ACTION_ROWS);
    fill('data-cp-action', list, ACTION_ROWS, firstAction, (action) => [action.name, action.id === pickedAction ? 'green' : 'red']);
    const action = list.find((candidate) => candidate.id === pickedAction);
    fill('data-cp-option', action?.options.filter((option) => option.type !== 'static-text') ?? [], OPTION_ROWS, 0,
      (option) => [`${option.label ?? option.id}: ${words(option, options[option.id] ?? option.default)}`, 'yellow']);
    const values = running && Array.isArray(running.variables) ? running.variables.filter((variable) => variable.value !== undefined && variable.value !== '') : [];
    fill('data-cp-value', values, VALUE_ROWS, 0, (variable) => [`${variable.name}: ${String(variable.value)}`, 'green']);
  };

  root.addEventListener('click', (clickEvent) => {
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!target) return;
    const data = target.dataset;
    if (data.cpSearch !== undefined) openDotKeyboard({ title: 'SEARCH', value: search, maximum: 24, done: (typed) => { search = typed; page.plugin = 0; paint(); } });
    else if (data.cpPlugin !== undefined) {
      const plugin = matches()[page.plugin! * PLUGIN_ROWS + +data.cpPlugin];
      if (plugin) { companions.selected = plugin.id; companions.refusal = ''; pickedAction = ''; page.field = page.action = 0; paint(); void companions.ask('status'); }
    } else if (data.cpTurn) { page[data.cpTurn] = page[data.cpTurn]! + +data.cpBy!; paint(); }
    else if (data.cpCapture !== undefined) void companions.ask('capture');
    else if (data.cpDo && companions.selected) { companions.refusal = data.cpDo === 'import' ? 'IMPORTING' : ''; paint(); void companions.ask(data.cpDo); }
    else if (data.cpField !== undefined) {
      const running = instance();
      const field = running?.fields.filter((candidate) => candidate.type !== 'static-text')[page.field! * FIELD_ROWS + +data.cpField];
      if (field) change(field, running!.settings[field.id], (next) => { void companions.ask('configure', { settings: { [field.id]: next } }); });
    } else if (data.cpAction !== undefined) {
      const action = actionList()[page.action! * ACTION_ROWS + +data.cpAction];
      if (action) { pickedAction = action.id; for (const name of Object.keys(options)) delete options[name]; paint(); }
    } else if (data.cpOption !== undefined) {
      const option = actionList().find((candidate) => candidate.id === pickedAction)?.options.filter((candidate) => candidate.type !== 'static-text')[+data.cpOption];
      if (option) change(option, options[option.id] ?? option.default, (next) => { options[option.id] = next; paint(); });
    } else if (data.cpRun !== undefined && pickedAction) void companions.ask('action', { action: pickedAction, options });
  });

  companions.onChange(paint);
  new ShownTimer(POLL_MILLISECONDS, () => { void companions.readCatalogue(); void companions.ask('status'); }).watch(root);
  paint();
}
