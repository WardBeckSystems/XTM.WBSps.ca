/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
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

/** A group under a small engraved legend: a gang of keys, or (strip) one scribble strip with a line per
 *  choice and the column of latching keys beside it (M457 / M451). */
export interface WbsGroup {
  title?: string;
  /** keys across (default 3; a strip is always one column) */
  cols?: number;
  /** one scribble strip, a line per key (the label on the strip, not on the cap) */
  strip?: boolean;
  keys: WbsKey[];
}

/** One module: top (brand · screw · model number), the meter, a designation label, keys, and at the foot what
 *  the module does, over its screw (user, 2026-12-03). */
export interface WbsModule {
  /** the model number, top right */
  model: string;
  /** what the module does, at its foot */
  does?: string;
  /** left of the top screw: the theme's (--mod-brand: WBS, MXL, none for McCurdy), whatever this says */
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

/** A line of a scribble strip: the words on the strip, its latching key beside it. */
export function sel(k: WbsKey): string {
  return `<button type="button" class="wbs-sel${k.on ? ' active' : ''}${k.cls ? ` ${k.cls}` : ''}"${k.title ? ` title="${esc(k.title)}"` : ''} aria-pressed="${!!k.on}"${attrs(k.attrs)}><span>${esc(k.label)}</span></button>`;
}

export function group(g: WbsGroup): string {
  const body = g.strip
    ? `<div class="wbs-sels">${g.keys.map(sel).join('')}</div>`
    : `<div class="wbs-keys"${g.cols ? ` style="--wbs-keys:${g.cols}"` : ''}>${g.keys.map(key).join('')}</div>`;
  return `<div class="wbs-mod-grp"${g.title ? ` data-title="${esc(g.title)}"` : ''}>${body}</div>`;
}

export function module(m: WbsModule): string {
  return `<section class="wbs-mod${m.cls ? ` ${m.cls}` : ''}"${m.width ? ` style="--wbs-mod-w:${m.width}px;--wbs-mod-max:${m.width}px"` : ''}${attrs(m.attrs)}>
    <div class="wbs-mod-top"><span>${esc(m.brand ?? 'WBS')}</span><i class="wbs-screw"></i><span>${esc(m.model)}</span></div>
    ${m.does ? `<div class="wbs-mod-does">${esc(m.does)}</div>` : ''}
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

/* ───── Fit: one row pitch for the whole bay ─────
 * Every choice line and key row sits on --wbs-row (css/skins/data-themes.css). When a bay is too short for
 * its modules (a module's content spills past its foot), the pitch shrinks for that whole bay, a pixel at a
 * time down to MIN_ROW, never for one group; when there is room again it goes back to the theme's pitch.
 * One watcher for the document, so Generators and WebRouter bays (which cannot import this) are fitted too. */
const MIN_ROW = 15;
const MODULES = '.wbs-mod, .dv-m498';

/** The element whose --wbs-row a module follows: its bay, else the box holding it. */
const holder = (m: Element): HTMLElement | null => (m.closest('.wbs-bay') ?? m.parentElement) as HTMLElement | null;

const spills = (mods: HTMLElement[]): boolean => mods.some((m) => m.scrollHeight > m.clientHeight + 1);

/** Fit every visible bay under `root` to the common pitch (or less, if it must). */
export function fitBays(root: ParentNode = document): void {
  const byHolder = new Map<HTMLElement, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>(MODULES).forEach((m) => {
    // hidden tab; a module still under its loading mask (rack-ratio.ts) is fitted once it is uncovered
    if (m.classList.contains('rack-mask') || !m.getClientRects().length) return;
    const h = holder(m);
    if (!h) return;
    (byHolder.get(h) ?? byHolder.set(h, []).get(h)!).push(m);
  });
  // every bay read first (one layout): only a bay that spills, or that was shrunk and may grow back, is worked on
  // (#66, a trace 2026-12-11: each bay was written then read in turn, a layout of the page per bay)
  const todo = [...byHolder].filter(([h, mods]) => h.style.getPropertyValue('--wbs-row') || spills(mods));
  todo.forEach(([h, mods]) => {
    const was = h.style.getPropertyValue('--wbs-row');
    h.style.removeProperty('--wbs-row');
    const full = parseFloat(getComputedStyle(h).getPropertyValue('--wbs-row')) || 22;
    let row = full;
    while (row > MIN_ROW && spills(mods)) h.style.setProperty('--wbs-row', `${--row}px`);
    if (!spills(mods) && row === full && was) h.style.removeProperty('--wbs-row');
  });
}

let watching = false;
/** Keep every bay fitted: on resize, on a tab switch, and when a view redraws its modules. */
export function watchBays(): void {
  if (watching) return;
  watching = true;
  let raf = 0;
  const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fitBays()); };
  window.addEventListener('resize', refit);
  // a rack's modules uncovered (rack-ratio.ts liftMasks): fitted now
  document.addEventListener('rack-revealed', refit, true);
  new ResizeObserver(refit).observe(document.body);
  // views redraw their modules (lists growing, a tab's size changing): elements added or removed inside a
  // bay only, so ticking readouts (text) and our own style writes never wake it
  // (a screen redrawing its dots, a picker's screen put up, a module uncovered: not a change of the bay's rows)
  const inBay = (n: Node) => !!(n as Element).closest?.('.wbs-bay, .wbs-mod, .dv-m498') && !(n as Element).closest('.dm-name, svg');
  const isEl = (l: NodeList) => Array.prototype.some.call(l, (n: Node) => n.nodeType === 1);
  new MutationObserver((recs) => { if (recs.some((r) => inBay(r.target) && (isEl(r.addedNodes) || isEl(r.removedNodes)))) refit(); })
    .observe(document.body, { childList: true, subtree: true });
  refit();
}
