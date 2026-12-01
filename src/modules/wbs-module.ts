/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The WBS module contract: every XTM sub tab is a bay of modules, and nothing else.
 * This is the typed reference renderer; the markup it writes is the contract (docs/MODULE-CONTRACT.md),
 * so a repo that cannot import this (Generators, WebRouter) writes the same markup by hand.
 * The look lives in one place: css/components/wbs-modules.css.
 *
 *   bay([module({ model: 'MXL67-1', meter, label: 'Repeater', groups: [...] }), SPACER, ...])
 */

type Attrs = Record<string, string | number | boolean | undefined>;

/** A latching push button: lit (green) while latched. */
export interface WbsKey {
  label: string;
  title?: string;
  on?: boolean;
  /** extra classes (e.g. the view's own hook class) */
  cls?: string;
  /** data-* and aria-* the view listens for */
  attrs?: Attrs;
}

/** A row of keys under a small engraved legend. */
export interface WbsGroup {
  title?: string;
  /** keys across (default 3) */
  cols?: number;
  keys: WbsKey[];
}

/** One module: top (WBS · screw · model), the meter, a designation label, keys, a screw at the foot. */
export interface WbsModule {
  model: string;
  /** left of the top screw (default WBS) */
  brand?: string;
  /** the meter markup: drawn at the top, the module's width less 10 % */
  meter?: string;
  /** the designation strip (white card, black lettering) */
  label?: string;
  /** anything the view draws itself, between the label and the keys */
  body?: string;
  groups?: WbsGroup[];
  cls?: string;
  attrs?: Attrs;
  /** module width in px (narrow by default, M451 / M475) */
  width?: number;
}

/** The narrow blank module between sections. */
export const SPACER = '<i class="wbs-spacer" aria-hidden="true"></i>';

export const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const attrs = (a?: Attrs): string =>
  a ? Object.entries(a).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('') : '';

export function key(k: WbsKey): string {
  return `<button type="button" class="wbs-key${k.on ? ' active' : ''}${k.cls ? ` ${k.cls}` : ''}"${k.title ? ` title="${esc(k.title)}"` : ''} aria-pressed="${!!k.on}"${attrs(k.attrs)}>${esc(k.label)}</button>`;
}

export function group(g: WbsGroup): string {
  return `<div class="wbs-mod-grp"${g.title ? ` data-title="${esc(g.title)}"` : ''}><div class="wbs-keys"${g.cols ? ` style="--wbs-keys:${g.cols}"` : ''}>${g.keys.map(key).join('')}</div></div>`;
}

export function module(m: WbsModule): string {
  return `<section class="wbs-mod${m.cls ? ` ${m.cls}` : ''}"${m.width ? ` style="--wbs-mod-w:${m.width}px;--wbs-mod-max:${m.width}px"` : ''}${attrs(m.attrs)}>
    <div class="wbs-mod-top"><span>${esc(m.brand ?? 'WBS')}</span><i class="wbs-screw"></i><span>${esc(m.model)}</span></div>
    ${m.meter !== undefined ? `<div class="wbs-mod-meter">${m.meter}</div>` : ''}
    ${m.label ? `<div class="wbs-mod-label">${esc(m.label)}</div>` : ''}
    ${m.body ?? ''}
    ${(m.groups ?? []).map(group).join('')}
  </section>`;
}

/** The bay: extrusions top and bottom, modules side by side, no gaps, never a scroll bar. */
export function bay(parts: string[], a?: Attrs): string {
  return `<div class="wbs-bay"${attrs(a)}>${parts.join('')}</div>`;
}
