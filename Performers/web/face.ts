/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** The markup that every PERFORMERS face has in common: a module, a bay, the options of a list. */
import { escapeMarkup } from '../../src/core/escape-markup';

/** A module `units` wide. `body` is markup: escape each value in it. `hook` is the value of its data-performer-module. */
export const moduleHtml = (maker: string, units: number, name: string, body: string, hook = ''): string =>
  `<section class="wbs-mod ir-mod performer-mod" data-performer-module="${escapeMarkup(hook)}" data-rack-units="${Number(units)}" style="--rack-units:${Number(units)}" aria-label="${escapeMarkup(name)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${escapeMarkup(maker)}</span></div>${body}<div class="wbs-mod-does">${escapeMarkup(name)}</div></section>`;
export const bayHtml = (modules: string): string => `<div class="wbs-bay ir-bay performer-bay">${modules}</div>`;

/** The options of a list, from pairs of value and label. */
export const optionsHtml = (choices: [string, string][], chosen: string): string =>
  choices.map(([value, label]) => `<option value="${escapeMarkup(value)}"${value === chosen ? ' selected' : ''}>${escapeMarkup(label)}</option>`).join('');
/** The same for words that are their own value, after a first choice that means nothing picked. */
export const wordOptionsHtml = (first: string, words: string[], chosen: string): string => optionsHtml([['', first], ...words.map((word): [string, string] => [word, word])], chosen);
