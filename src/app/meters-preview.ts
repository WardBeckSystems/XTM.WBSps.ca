/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The "Display for Meters" card of the settings drawer: three sub tabs (Analog VU · PPM · Bargraph) with a live
 * preview of the related meters above them.
 *
 * Why it is a separate file: the preview is one job, and src/app.ts starts it. Used by: src/app.ts.
 *
 * The preview is a pair of SVG <use> references to the real meters. Thus it is the real display, and the browser
 * keeps it the same. Needles, lamps, dial faces and scales change with the settings, with no more drawing work.
 */

import { setNeedleMirror } from '../views/xtm/runtime/needle-layer';

/** The sub tabs of the card. */
export type Tab = 'vu' | 'ppm' | 'bar';

/** The SVG namespace. */
const SVG_NS = 'http://www.w3.org/2000/svg';
/** The localStorage key of the last sub tab. Why: the card opens on the sub tab that the user used last. */
const TAB_KEY = 'xtm.meters_tab';

/** The ids of the left and right meters of each pair. The left meter stays in its slot; the right one moves next to it. */
const PAIRS: Record<'vu' | 'ppm', [string, string]> = {
  vu: ['xtm_meter_group_0', 'xtm_meter_group_2'],
  ppm: ['xtm_meter_group_1', 'xtm_meter_group_3'],
};

/** Gives the SVG bounding box of the element `id`, or null. Why: the preview frames the meters with it. */
function bbox(id: string): DOMRect | null {
  const el = document.getElementById(id) as unknown as SVGGraphicsElement | null;
  try { return el ? el.getBBox() : null; } catch { return null; }
}

/** Makes an SVG element with the attributes. Why: a short helper for the preview. */
function svg(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Gives an SVG with the left and right meters of `tab` side by side, or null when the meters are not built. */
function meterPair(tab: 'vu' | 'ppm'): SVGSVGElement | null {
  const [l, r] = PAIRS[tab];
  const bl = bbox(l), br = bbox(r);
  if (!bl || !br) return null;
  const gap = 24;
  const shift = bl.x + bl.width + gap - br.x; // Move R next to L.
  const pad = 8;
  const w = bl.width * 2 + gap + pad * 2;
  const h = Math.max(bl.height, br.height) + pad * 2;
  const out = svg('svg', { viewBox: `${bl.x - pad} ${bl.y - pad} ${w} ${h}`, preserveAspectRatio: 'xMidYMid meet' }) as SVGSVGElement;
  out.append(svg('use', { href: `#${l}` }), svg('use', { href: `#${r}`, transform: `translate(${shift} 0)` }));
  return out;
}

/** Gives an SVG with the POD-22 bar graph, or null when it is not built. */
function bargraph(): SVGSVGElement | null {
  const pod = document.querySelector('#pod22Stage svg') as SVGSVGElement | null;
  if (!pod) return null;
  if (!pod.id) pod.id = 'pod22_svg';
  const vb = pod.viewBox.baseVal;
  const W = vb && vb.width ? vb.width : 3200, H = vb && vb.height ? vb.height : 192;
  // Show the whole bar in one strip. Stretch it vertically, so that the LEDs are easy to read at the drawer width.
  const out = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' }) as SVGSVGElement;
  out.append(svg('use', { href: `#${pod.id}`, width: String(W), height: String(H) }));
  return out;
}

/** The samples on screen. Why: the panel's own SVG needles turn while any sample shows (#112), whichever it is. */
const shown = new Set<Element>();
const seen = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) shown.add(e.target); else shown.delete(e.target);
  setNeedleMirror(shown.size > 0);
});
/** Turns the panel's needles while `el` is on screen. */
function watchShown(el: Element): void { seen.observe(el); }

/**
 * Gives a live sample of one meter type: the VU pair, the PPM pair or the POD-22 bar, drawn again when a setting
 * changes (any change event in the page) or the window is resized.
 *
 * Why: each meter's settings module shows its own meter (user, 2026-12-13: "each 2 wide needs their respective VU
 * meter sample"); stepping a setting changes the sample.
 */
export function meterSample(tab: Tab): HTMLElement {
  const box = document.createElement('div');
  box.className = 'meters-preview meter-sample';
  box.dataset.tab = tab;
  box.setAttribute('aria-hidden', 'true');
  const draw = () => {
    const el = tab === 'bar' ? bargraph() : meterPair(tab);
    if (el) box.replaceChildren(el);
    else { box.replaceChildren(); setTimeout(draw, 500); } // the meters are not built yet
  };
  document.addEventListener('change', () => requestAnimationFrame(draw));
  window.addEventListener('resize', () => requestAnimationFrame(draw));
  watchShown(box);
  requestAnimationFrame(draw);
  return box;
}

/**
 * Connects the sub tabs (click and arrow keys) and draws the preview of the selected one.
 *
 * Why: the user sees the meter that a setting changes, next to the setting. src/app.ts calls it once.
 */
export function initMetersPreview(): void {
  // the settings page: its modules hold the sub tabs and every meter setting (settings-modules.ts); the old card before
  const card = document.getElementById('settingsStage') ?? document.querySelector('.meters-card');
  const box = document.getElementById('metersPreview');
  if (!card || !box) return;
  const tabs = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-mtab]'));
  const panes = Array.from(card.querySelectorAll<HTMLElement>('[data-mpane]'));
  let current: Tab = 'vu';

  const draw = () => {
    const el = current === 'bar' ? bargraph() : meterPair(current);
    box.replaceChildren(el ?? document.createTextNode('Meters not built yet'));
    box.dataset.tab = current;
  };

  const select = (tab: Tab, persist = true) => {
    current = tab;
    for (const t of tabs) {
      const on = t.dataset.mtab === tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    }
    for (const p of panes) p.hidden = p.dataset.mpane !== tab;
    draw();
    if (persist) try { localStorage.setItem(TAB_KEY, tab); } catch {}
  };

  for (const t of tabs) {
    t.addEventListener('click', (e) => { e.stopPropagation(); select(t.dataset.mtab as Tab); });
    t.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(t);
      const next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i + tabs.length - 1) % tabs.length] : null;
      if (next) { e.preventDefault(); next.focus(); select(next.dataset.mtab as Tab); }
    });
  }

  // The meter geometry changes with the style, the skin and the window size. Frame the preview again.
  card.addEventListener('change', () => requestAnimationFrame(draw));
  window.addEventListener('resize', () => requestAnimationFrame(draw));

  // The console's needles are layers over the panel (#112); the panel's own SVG needles, which the <use> copies show,
  // are turned too only while this preview is on screen.
  watchShown(box);

  let saved: Tab = 'vu';
  try { const v = localStorage.getItem(TAB_KEY); if (v === 'vu' || v === 'ppm' || v === 'bar') saved = v; } catch {}
  // Wait one frame, so that the meter SVGs are there and have a layout.
  requestAnimationFrame(() => select(saved, false));
}
