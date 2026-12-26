/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The "Display for Meters" card of the settings drawer: three sub tabs (Analog VU (Volume Unit) · PPM (Peak Programme Meter) · Bargraph) with a live
 * preview of the related meters above them.
 *
 * Why it is a separate file: the preview is one job, and src/app.ts starts it. Used by: src/app.ts.
 *
 * The preview is a pair of SVG (Scalable Vector Graphics) <use> references to the real meters. Thus it is the real display, and the browser
 * keeps it the same. Needles, lamps, dial faces and scales change with the settings, with no more drawing work.
 * A <use> copy takes no `body.theme-…` rule, so a look tells the copy which of its pieces to show by custom properties
 * (css/components/mccurdy-panel.css). The masking tape of a meter is drawn by the needle layer, not by the panel, so it is
 * not part of the sample, which is framed on the meters alone.
 */

import { drawWhenShown } from '../modules/visible-loop';
import { setNeedleMirror } from '../views/xtm/runtime/needle-layer';

/** The sub tabs of the card. */
export type Tab = 'vu' | 'ppm' | 'bar';

/** The SVG namespace. */
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
/** The localStorage key of the last sub tab. Why: the card opens on the sub tab that the user used last. */
const TAB_KEY = 'xtm.meters_tab';

/** The ids of the left and right meters of each pair. The left meter stays in its slot; the right one moves next to it. */
const PAIRS: Record<'vu' | 'ppm', [string, string]> = {
  vu: ['xtm_meter_group_0', 'xtm_meter_group_2'],
  ppm: ['xtm_meter_group_1', 'xtm_meter_group_3'],
};

/** Gives the SVG bounding box of the element `id`, or null. Why: the preview frames the meters with it. */
function bbox(id: string): DOMRect | null {
  const element = document.getElementById(id) as unknown as SVGGraphicsElement | null;
  try { return element ? element.getBBox() : null; } catch { return null; }
}

/** Makes an SVG element with the attributes. Why: a short helper for the preview. */
function svg(tag: string, attributes: Record<string, string>): SVGElement {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

/** Gives an SVG with the left and right meters of `tab` side by side, or null when the meters are not built. */
function meterPair(tab: 'vu' | 'ppm'): SVGSVGElement | null {
  const [leftId, rightId] = PAIRS[tab];
  const leftBox = bbox(leftId), rightBox = bbox(rightId);
  if (!leftBox || !rightBox) return null;
  const gap = 24;
  const shift = leftBox.x + leftBox.width + gap - rightBox.x; // Move R next to L.
  const pad = 8;
  const width = leftBox.width * 2 + gap + pad * 2;
  const height = Math.max(leftBox.height, rightBox.height) + pad * 2;
  const out = svg('svg', { viewBox: `${leftBox.x - pad} ${leftBox.y - pad} ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' }) as SVGSVGElement;
  out.append(svg('use', { href: `#${leftId}` }), svg('use', { href: `#${rightId}`, transform: `translate(${shift} 0)` }));
  return out;
}

/** Gives an SVG with the POD-22 bar graph, or null when it is not built. */
function bargraph(): SVGSVGElement | null {
  const pod = document.querySelector('#pod22Stage svg') as SVGSVGElement | null;
  if (!pod) return null;
  if (!pod.id) pod.id = 'pod22_svg';
  const viewBox = pod.viewBox.baseVal;
  const viewWidth = viewBox && viewBox.width ? viewBox.width : 3200, viewHeight = viewBox && viewBox.height ? viewBox.height : 192;
  // Show the whole bar in one strip. Stretch it vertically, so that the LEDs are easy to read at the drawer width.
  const out = svg('svg', { viewBox: `0 0 ${viewWidth} ${viewHeight}`, preserveAspectRatio: 'none' }) as SVGSVGElement;
  out.append(svg('use', { href: `#${pod.id}`, width: String(viewWidth), height: String(viewHeight) }));
  return out;
}

/** The samples on screen. Why: the panel's own SVG needles turn while any sample shows (#112), whichever it is. */
const shown = new Set<Element>();
const seen = new IntersectionObserver((es) => {
  for (const entry of es) if (entry.isIntersecting) shown.add(entry.target); else shown.delete(entry.target);
  setNeedleMirror(shown.size > 0);
});
/**
 * Gives a redraw that does its work only while `box` is on screen; else one time when it comes on screen.
 *
 * Why: a sample measures the real meters (getBBox), and each change of view sends a 'resize': samples of a hidden
 * settings page laid the whole page out for nothing (XTM.WBSps.ca#353).
 */
function whenSampleShows(box: Element, draw: () => void): () => void {
  const redraw = drawWhenShown(box, draw);
  return () => requestAnimationFrame(redraw);
}
/** Turns the panel's needles while `el` is on screen. */
function watchShown(element: Element): void { seen.observe(element); }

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
    const element = tab === 'bar' ? bargraph() : meterPair(tab);
    if (element) box.replaceChildren(element);
    else { box.replaceChildren(); setTimeout(draw, 500); } // the meters are not built yet
  };
  const redraw = whenSampleShows(box, draw);
  document.addEventListener('change', redraw);
  window.addEventListener('resize', redraw);
  watchShown(box);
  redraw();
  return box;
}

/**
 * Connects the sub tabs (click and arrow keys) and draws the preview of the selected one.
 *
 * Why: the user sees the meter that a setting changes, next to the setting. src/app.ts calls it once.
 */
export function initialiseMetersPreview(): void {
  // the settings page: its modules hold the sub tabs and every meter setting (settings-modules.ts); the old card before
  const card = document.getElementById('settingsStage') ?? document.querySelector('.meters-card');
  const box = document.getElementById('metersPreview');
  if (!card || !box) return;
  const tabs = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-mtab]'));
  const panes = Array.from(card.querySelectorAll<HTMLElement>('[data-mpane]'));
  let current: Tab = 'vu';

  const draw = () => {
    const element = current === 'bar' ? bargraph() : meterPair(current);
    box.replaceChildren(element ?? document.createTextNode('Meters not built yet'));
    box.dataset.tab = current;
  };

  const select = (tab: Tab, persist = true) => {
    current = tab;
    for (const tabKey of tabs) {
      const on = tabKey.dataset.mtab === tab;
      tabKey.classList.toggle('active', on);
      tabKey.setAttribute('aria-selected', on ? 'true' : 'false');
      tabKey.tabIndex = on ? 0 : -1;
    }
    for (const pane of panes) pane.hidden = pane.dataset.mpane !== tab;
    draw();
    if (persist) try { localStorage.setItem(TAB_KEY, tab); } catch {}
  };

  for (const tabKey of tabs) {
    tabKey.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); select(tabKey.dataset.mtab as Tab); });
    tabKey.addEventListener('keydown', (keyEvent) => {
      const tabIndex = tabs.indexOf(tabKey);
      const next = keyEvent.key === 'ArrowRight' ? tabs[(tabIndex + 1) % tabs.length] : keyEvent.key === 'ArrowLeft' ? tabs[(tabIndex + tabs.length - 1) % tabs.length] : null;
      if (next) { keyEvent.preventDefault(); next.focus(); select(next.dataset.mtab as Tab); }
    });
  }

  // The meter geometry changes with the style, the skin and the window size. Frame the preview again.
  const redraw = whenSampleShows(box, draw);
  card.addEventListener('change', redraw);
  window.addEventListener('resize', redraw);

  // The console's needles are layers over the panel (#112); the panel's own SVG needles, which the <use> copies show,
  // are turned too only while this preview is on screen.
  watchShown(box);

  let saved: Tab = 'vu';
  try { const value = localStorage.getItem(TAB_KEY); if (value === 'vu' || value === 'ppm' || value === 'bar') saved = value; } catch {}
  // Wait one frame, so that the meter SVGs are there and have a layout.
  requestAnimationFrame(() => select(saved, false));
}
