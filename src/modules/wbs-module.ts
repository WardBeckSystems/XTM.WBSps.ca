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

export { fitBays, watchBays } from './bay-fit';

/** The attributes of an element: true writes the name only; false and undefined write nothing. */
type Attributes = Record<string, string | number | boolean | undefined>;

/** A latching push button. It is lit (green) while it is latched. Why: key() draws it. */
export interface WbsKey {
  label: string;
  title?: string;
  on?: boolean;
  /** More classes, for example the hook class of the view. */
  cls?: string;
  /** The data-* and aria-* attributes that the view listens for. */
  attrs?: Attributes;
}

/**
 * A group below a small engraved legend: a set of keys, or (strip) one scribble strip with one line for each choice
 * and the column of latching keys next to it (M457 / M451). Why: group() draws it.
 */
export interface WbsGroup {
  title?: string;
  /** The number of keys across (default 3). A strip is always one column. */
  cols?: number;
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
  cls?: string;
  attrs?: Attributes;
  /** The width of the module in pixels. The default is narrow (M451 / M475). */
  width?: number;
}

/** The narrow blank module between sections. Why: views put it between groups of modules. */
export const SPACER = '<i class="wbs-spacer" aria-hidden="true"></i>';

/** Escapes text for HTML (HyperText Markup Language). Why: labels and titles go into the markup; views import it too. */
export const esc = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** Gives the HTML of the attributes. */
const attributesHtml = (attributeMap?: Attributes): string =>
  attributeMap ? Object.entries(attributeMap).filter(([, value]) => value !== undefined && value !== false).map(([name, value]) => (value === true ? ` ${name}` : ` ${name}="${esc(value)}"`)).join('') : '';

/** Gives the HTML of one latching key. Why: group() and views draw keys with it. */
export function key(keyDefinition: WbsKey): string {
  return `<button type="button" class="wbs-key${keyDefinition.on ? ' active' : ''}${keyDefinition.cls ? ` ${keyDefinition.cls}` : ''}"${keyDefinition.title ? ` title="${esc(keyDefinition.title)}"` : ''} aria-pressed="${!!keyDefinition.on}"${attributesHtml(keyDefinition.attrs)}>${esc(keyDefinition.label)}</button>`;
}

/** Gives the HTML of one line of a scribble strip: the words on the strip and its latching key next to it. Why: group() draws strips with it. */
export function sel(keyDefinition: WbsKey): string {
  return `<button type="button" class="wbs-sel${keyDefinition.on ? ' active' : ''}${keyDefinition.cls ? ` ${keyDefinition.cls}` : ''}"${keyDefinition.title ? ` title="${esc(keyDefinition.title)}"` : ''} aria-pressed="${!!keyDefinition.on}"${attributesHtml(keyDefinition.attrs)}><span>${esc(keyDefinition.label)}</span></button>`;
}

/** Gives the HTML of one group of keys or one scribble strip. Why: module() draws its groups with it. */
export function group(groupDefinition: WbsGroup): string {
  const body = groupDefinition.strip
    ? `<div class="wbs-sels">${groupDefinition.keys.map(sel).join('')}</div>`
    : `<div class="wbs-keys"${groupDefinition.cols ? ` style="--wbs-keys:${groupDefinition.cols}"` : ''}>${groupDefinition.keys.map(key).join('')}</div>`;
  return `<div class="wbs-mod-grp"${groupDefinition.title ? ` data-title="${esc(groupDefinition.title)}"` : ''}>${body}</div>`;
}

/** Gives the HTML of one module. Why: this is the reference markup of the module contract. */
export function module(moduleDefinition: WbsModule): string {
  return `<section class="wbs-mod${moduleDefinition.cls ? ` ${moduleDefinition.cls}` : ''}"${moduleDefinition.width ? ` style="--wbs-mod-w:${moduleDefinition.width}px;--wbs-mod-max:${moduleDefinition.width}px"` : ''}${attributesHtml(moduleDefinition.attrs)}>
    <div class="wbs-mod-top"><span>${esc(moduleDefinition.brand ?? 'WBS')}</span><i class="wbs-screw"></i><span>${esc(moduleDefinition.model)}</span></div>
    ${moduleDefinition.does ? `<div class="wbs-mod-does">${esc(moduleDefinition.does)}</div>` : ''}
    ${moduleDefinition.meter !== undefined ? `<div class="wbs-mod-meter">${moduleDefinition.meter}</div>` : ''}
    ${moduleDefinition.label ? `<div class="wbs-mod-label">${esc(moduleDefinition.label)}</div>` : ''}
    ${moduleDefinition.body ?? ''}
    ${(moduleDefinition.groups ?? []).map(group).join('')}
  </section>`;
}

/** Gives the HTML of a bay: extrusions at the top and bottom, modules side by side, no gaps, never a scroll bar. Why: each sub tab is one bay. */
export function bay(parts: string[], attributeMap?: Attributes): string {
  return `<div class="wbs-bay"${attributesHtml(attributeMap)}>${parts.join('')}</div>`;
}
