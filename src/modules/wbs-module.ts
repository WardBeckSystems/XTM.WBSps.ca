/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS (Ward-Beck Systems) module contract: each XTM (Ward-Beck XTM console) sub tab is a bay of modules, and nothing else.
 *
 * This file is the typed reference renderer. The markup that it writes is the contract (docs/MODULE-CONTRACT.md).
 * A repository that cannot import this file (Generators, WebRouter) writes the same markup by hand. The look is in
 * one place only: css/components/wbs-modules.css.
 *
 *   bay([module({ model: 'X67-1', meter, label: 'Repeater', groups: [...] }), SPACER, ...])
 *
 * Why a separate file: all views and module faces draw modules with the same markup. bay-fit.ts fits the bays; this
 * file re-exports fitBays and watchBays from it, so the old imports stay correct.
 * Used by: src/app.ts, src/views/data-stream-view.ts, src/styleguide/controls.ts, logic/index.ts, and the faces of
 * Channels, Computer and Visualizers.
 */
import { escapeMarkup } from '../core/escape-markup';
import { litClass, pressedOf, type Lit } from './partly-lit';

export { fitBays, watchBays } from './bay-fit';

/** The attributes of an element: true writes the name only; false and undefined write nothing. */
type Attributes = Record<string, string | number | boolean | undefined>;

/** A latching push button. It is lit (green) while it is latched. Why: key() draws it. */
export interface WbsKey {
  label: string;
  title?: string;
  /** True: lit. 'partly': on for only some of its parts, lit with a cut corner (partly-lit.ts, XTM #409). */
  on?: Lit;
  /** More classes, for example the hook class of the view. */
  className?: string;
  /** The data-* and aria-* attributes that the view listens for. */
  attributes?: Attributes;
}

/**
 * A group below a small engraved legend: a set of keys, or (strip) one scribble strip with one line for each choice
 * and the column of latching keys next to it (M457 / M451). Why: group() draws it.
 */
export interface WbsGroup {
  title?: string;
  /** The number of keys across (default 3). A strip is always one column. */
  columns?: number;
  /** One scribble strip, one line for each key. The label is on the strip, not on the cap. */
  strip?: boolean;
  keys: WbsKey[];
}

/**
 * One module: the top (brand · screw · model number), the meter, a designation label, the keys, and at the foot the
 * text that tells what the module does, over its screw (user, 2026-12-03). Why: module() draws it.
 */
export interface WbsModule {
  /** The model number, at the top right. */
  model: string;
  /** What the module does, at its foot. */
  does?: string;
  /** The brand, left of the top screw. The theme sets the brand that shows (--mod-brand: WBS, MXL (Media eXchange Layer), none for McCurdy), whatever this says. */
  brand?: string;
  /** The markup of the meter. It is at the top, 10 % less wide than the module. */
  meter?: string;
  /** The designation strip (a white card, black letters). */
  label?: string;
  /** The markup that the view draws itself, between the label and the keys. */
  body?: string;
  groups?: WbsGroup[];
  className?: string;
  attributes?: Attributes;
  /** The width of the module in pixels. The default is narrow (M451 / M475). */
  width?: number;
}

/** The narrow blank module between sections. Why: views put it between groups of modules. */
export const SPACER = '<i class="wbs-spacer" aria-hidden="true"></i>';


/** Gives the HTML (HyperText Markup Language) of the attributes. */
const attributesHtml = (attributeMap?: Attributes): string =>
  attributeMap ? Object.entries(attributeMap).filter(([, value]) => value !== undefined && value !== false).map(([name, value]) => (value === true ? ` ${name}` : ` ${name}="${escapeMarkup(value)}"`)).join('') : '';

/** Gives the class of a key for how lit it is, with a space before it. */
const litWord = (lit: Lit | undefined): string => { const word = litClass(lit, 'active'); return word ? ` ${word}` : ''; };

/** Gives the HTML of one latching key. Why: group() and views draw keys with it. */
export function key(keyDefinition: WbsKey): string {
  return `<button type="button" class="wbs-key${litWord(keyDefinition.on)}${keyDefinition.className ? ` ${keyDefinition.className}` : ''}"${keyDefinition.title ? ` title="${escapeMarkup(keyDefinition.title)}"` : ''} aria-pressed="${pressedOf(keyDefinition.on)}"${attributesHtml(keyDefinition.attributes)}>${escapeMarkup(keyDefinition.label)}</button>`;
}

/** Gives the HTML of one line of a scribble strip: the words on the strip and its latching key next to it. Why: group() draws strips with it. */
export function selector(keyDefinition: WbsKey): string {
  return `<button type="button" class="wbs-sel${litWord(keyDefinition.on)}${keyDefinition.className ? ` ${keyDefinition.className}` : ''}"${keyDefinition.title ? ` title="${escapeMarkup(keyDefinition.title)}"` : ''} aria-pressed="${pressedOf(keyDefinition.on)}"${attributesHtml(keyDefinition.attributes)}><span>${escapeMarkup(keyDefinition.label)}</span></button>`;
}

/** Gives the HTML of one group of keys or one scribble strip. Why: module() draws its groups with it. */
export function group(groupDefinition: WbsGroup): string {
  const body = groupDefinition.strip
    ? `<div class="wbs-sels">${groupDefinition.keys.map(selector).join('')}</div>`
    : `<div class="wbs-keys"${groupDefinition.columns ? ` style="--wbs-keys:${groupDefinition.columns}"` : ''}>${groupDefinition.keys.map(key).join('')}</div>`;
  return `<div class="wbs-mod-grp"${groupDefinition.title ? ` data-title="${escapeMarkup(groupDefinition.title)}"` : ''}>${body}</div>`;
}

/** Gives the HTML of one module. Why: this is the reference markup of the module contract. */
export function module(moduleDefinition: WbsModule): string {
  return `<section class="wbs-mod${moduleDefinition.className ? ` ${moduleDefinition.className}` : ''}"${moduleDefinition.width ? ` style="--wbs-mod-w:${moduleDefinition.width}px;--wbs-mod-max:${moduleDefinition.width}px"` : ''}${attributesHtml(moduleDefinition.attributes)}>
    <div class="wbs-mod-top"><span>${escapeMarkup(moduleDefinition.brand ?? 'WBS')}</span><i class="wbs-screw"></i><span>${escapeMarkup(moduleDefinition.model)}</span></div>
    ${moduleDefinition.does ? `<div class="wbs-mod-does">${escapeMarkup(moduleDefinition.does)}</div>` : ''}
    ${moduleDefinition.meter !== undefined ? `<div class="wbs-mod-meter">${moduleDefinition.meter}</div>` : ''}
    ${moduleDefinition.label ? `<div class="wbs-mod-label">${escapeMarkup(moduleDefinition.label)}</div>` : ''}
    ${moduleDefinition.body ?? ''}
    ${(moduleDefinition.groups ?? []).map(group).join('')}
  </section>`;
}

/** Gives the HTML of a bay: extrusions at the top and bottom, modules side by side, no gaps, never a scroll bar. Why: each sub tab is one bay. */
export function bay(parts: string[], attributeMap?: Attributes): string {
  return `<div class="wbs-bay"${attributesHtml(attributeMap)}>${parts.join('')}</div>`;
}
