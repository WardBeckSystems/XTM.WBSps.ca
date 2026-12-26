/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: which layout the window gets (tiny, small, quadrants, APK.audio) and the quadrant sashes.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: VU (Volume Unit), LEITCH (Leitch Technology), XTM (Ward-Beck XTM console).
 */

import { POPOUT } from './panel-windows';
import { monitorSeam } from '../monitor-seam';
import { REFERENCE_HEIGHT, PER_RACK, REFERENCE_WIDTH } from '../rack-ratio';

/**
 * Quadrants (css/components/quad.css), where the geometry calls for them: a window 2400 wide or more (two racks of
 * ten side by side), or one 1600 wide or more that is so short the meter bridge and the POD-22 at full width (their
 * own aspect) would take more than half of it (user, 2026-12-04: a 2576 × 450 window was all meters). Then the
 * loudness scope has its own quadrant and two racks share the bottom: A by a click on a tab, B by Shift + click.
 */
/**
 * A window too short for a rack (user, 2026-12-04, a 1717 × 230 window: "this small should JUST be the vu meters"):
 * the meter bridge alone, as big as the height allows (css/components/tiny.css); no POD-22, loudness, racks or bar.
 */
const TINY_HEIGHT = 420;
export const coarse = () => matchMedia('(pointer: coarse)').matches;
/**
 * A phone or tablet held sideways (user, 2026-12-05: "in the mobile horizontal I want to see VU and pod and loudness"
 * … "the logo and the setting"): the small view with the POD-22 under the meters and the footer bar (the WBSps.ca
 * logo, the settings cog), never the tiny one (css/components/small.css, html.xtm-land).
 */
export const landFits = () => !POPOUT && coarse() && window.innerWidth > window.innerHeight
  && Math.min(window.innerWidth, window.innerHeight) < 1100;
export const tinyFits = () => !POPOUT && !landFits() && window.innerHeight < TINY_HEIGHT;
/**
 * A small screen, a phone or a tablet, or a short window (user, 2026-12-05, a 1734 × 470 window: "when this small like
 * on an iphone or tablet I want the VU and the loudness only"): the meter bridge and the loudness scope, nothing else
 * (css/components/small.css). Under 600 pixels tall, or a touch screen whose short side is under 1100 pixels.
 */
const SMALL_HEIGHT = 600, SMALL_TOUCH = 1100;
export const smallFits = () => !POPOUT && !tinyFits() && (window.innerHeight < SMALL_HEIGHT
  || (coarse() && Math.min(window.innerWidth, window.innerHeight) < SMALL_TOUCH));
/** APK.audio's layout (index.html, html.xtm-apk-layout): two racks, nothing else, in any theme */
export const apkTheme = () => !POPOUT && document.documentElement.classList.contains('xtm-apk-layout');
/** two racks showing (quadrants, or APK.audio): Shift + click puts a view in the second */
/** A LEITCH address: its domains, or the LEITCH look named in the link. */
export const leitchSite = () => /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname) || (window as { xtmLinkSkin?: () => string }).xtmLinkSkin?.() === 'leitch';
export const twoRacks = () => document.documentElement.classList.contains('xtm-quad') || document.documentElement.classList.contains('xtm-apk');
const QUAD_MINIMUM_WIDTH = 2400;
const QUAD_SHORT_MINIMUM_WIDTH = 1600;
export const QUAD_SECOND_RACK_KEY = 'xtm.quad.b.v1';
/** quadrants: what the top right shows (LOUDNESS unless another view is picked at its side panel) */
export const QUAD_TOP_RIGHT_KEY = 'xtm.quad.l.v1';
/** quadrants: what the top left shows (METERS unless another view is picked at its side panel) */
export const QUAD_TOP_LEFT_KEY = 'xtm.quad.m.v1';
let bridgeAspect = 0; // (bridge + POD-22 height) / width, measured at full width
export function quadFits(): boolean {
  if (POPOUT) return false;
  const windowWidth = window.innerWidth, windowHeight = window.innerHeight;
  if (windowWidth < QUAD_SHORT_MINIMUM_WIDTH) return false;
  measureBridge();
  // a window over two monitors: always quadrants, split at the seam (meters never across it)
  if (monitorSeam() !== null) return true;
  return bridgeAspect > 0 && (windowWidth >= QUAD_MINIMUM_WIDTH || windowWidth * bridgeAspect > windowHeight / 2);
}

/**
 * The meters' column in quadrants: half the width, narrower in a short window so the meters take at most 40% of
 * the height and the racks (their modules taller) the rest (user, 2026-12-04: "bigger taller modules").
 */
export function quadColumns(): void {
  const stack = document.querySelector<HTMLElement>('.meter-stack');
  if (!stack) return;
  measureBridge();
  const windowWidth = window.innerWidth, windowHeight = window.innerHeight;
  const split = monitorSeam() ?? windowWidth / 2;
  // the meters and the POD-22 keep their aspect (bridgeAspect); the 5.1 strip under them takes STRIP more
  const auto = bridgeAspect > 0 ? bridgeAspect + STRIP : 0;
  let meterWidth = auto > 0 ? Math.min(split, (0.4 * windowHeight) / auto) : split;
  // the sashes (user, 2026-12-05: "a sash between so the user can make the space of meter to loudness", "all these
  // should be sashable"): each a share of the window, kept per browser; a double-click goes back to automatic
  const widthShare = sashShare('w'), heightShare = sashShare('h');
  if (widthShare !== null) meterWidth = Math.max(SASH_MINIMUM_WIDTH, Math.min(windowWidth - SASH_MINIMUM_LOUDNESS, widthShare * windowWidth));
  let top = auto > 0 ? Math.min(meterWidth * auto, 0.75 * windowHeight) : 0;
  if (heightShare !== null) top = Math.max(SASH_MINIMUM_TOP, Math.min(0.85 * windowHeight, heightShare * windowHeight));
  // automatic: the racks' row only as tall as a rack of ten at the width it has, the top grows into the rest; no
  // empty panel under the modules (user, 2026-12-05: "spaces and free spaces is acordioned in the middle")
  else if (auto > 0) {
    const need = Math.ceil(REFERENCE_HEIGHT * Math.min(split, windowWidth - split) / (PER_RACK * REFERENCE_WIDTH) * 0.999) + 2;
    top = Math.max(top, Math.min(0.85 * windowHeight, (stack.clientHeight || windowHeight) - need));
  }
  // the meters and the POD-22 always whole in the top: narrower when the top is shorter than they are
  if (bridgeAspect > 0 && top) meterWidth = Math.min(meterWidth, top / bridgeAspect);
  stack.style.setProperty('--quad-split', `${Math.floor(split)}px`);
  stack.style.setProperty('--quad-mw', `${Math.floor(meterWidth)}px`);
  // the grid's first two columns: up to the nearer of the meters' edge and the racks' split, then the gap to the other
  const meterColumn = Math.floor(meterWidth), splitColumn = Math.floor(split);
  stack.style.setProperty('--quad-c1', `${Math.min(meterColumn, splitColumn)}px`);
  stack.style.setProperty('--quad-c2', `${Math.abs(meterColumn - splitColumn)}px`);
  document.documentElement.classList.toggle('xtm-quad-wide', meterColumn > splitColumn);
  if (top) stack.style.setProperty('--quad-top', `${Math.floor(top)}px`);
}

/** The 5.1 strip's height for the meters' width, when the sashes are automatic */
const STRIP = 0.15;
const SASH_KEYS = { w: 'xtm.quad.sash.v1', h: 'xtm.quad.sash-h.v1' } as const;
const SASH_MINIMUM_WIDTH = 320; // the meters' narrowest
const SASH_MINIMUM_LOUDNESS = 240; // the loudness's narrowest
const SASH_MINIMUM_TOP = 120; // the top's shortest
function sashShare(axis: 'w' | 'h'): number | null {
  try { const stored = localStorage.getItem(SASH_KEYS[axis]); const share = stored === null ? NaN : +stored; return share > 0 && share < 1 ? share : null; } catch { return null; }
}

/**
 * The sashes in quadrants: the upright one between the meters and the loudness (the meters' width), the level one
 * under the top half (its height: the meters and the POD-22 stay whole, the 5.1 strip and the loudness take the
 * rest, the racks what is left below). Drag to move, double-click: automatic.
 */
export function initialiseQuadSash(): void {
  const stack = document.querySelector<HTMLElement>('.meter-stack');
  if (!stack || stack.querySelector('.quad-sash')) return;
  const make = (axis: 'w' | 'h', title: string) => {
    const sash = document.createElement('div');
    sash.className = `quad-sash quad-sash-${axis}`;
    sash.title = title;
    stack.appendChild(sash);
    sash.addEventListener('pointerdown', (pointerEvent) => {
      pointerEvent.preventDefault();
      sash.setPointerCapture(pointerEvent.pointerId);
      sash.classList.add('dragging');
      const box = stack.getBoundingClientRect();
      const move = (moveEvent: PointerEvent) => {
        const share = axis === 'w' ? (moveEvent.clientX - box.left) / window.innerWidth : (moveEvent.clientY - box.top) / window.innerHeight;
        try { localStorage.setItem(SASH_KEYS[axis], String(Math.min(0.99, Math.max(0.01, share)))); } catch { /* storage blocked */ }
        quadColumns();
      };
      const up = () => {
        sash.classList.remove('dragging');
        sash.removeEventListener('pointermove', move);
        sash.removeEventListener('pointerup', up);
        sash.removeEventListener('pointercancel', up);
        window.dispatchEvent(new Event('resize')); // the loudness and the racks fit their new room
      };
      sash.addEventListener('pointermove', move);
      sash.addEventListener('pointerup', up);
      sash.addEventListener('pointercancel', up);
    });
    sash.addEventListener('dblclick', () => {
      try { localStorage.removeItem(SASH_KEYS[axis]); } catch { /* storage blocked */ }
      quadColumns();
      window.dispatchEvent(new Event('resize'));
    });
  };
  make('w', 'Drag: meters ↔ loudness · double-click: automatic');
  make('h', 'Drag: meters and loudness ↕ buckets · double-click: automatic');
}

/** The bridge's height for its width (the XTM and the POD-22 scale with their width), once they are drawn */
function measureBridge(): void {
  // the meters and the POD-22 itself (#pod22Stage), not its row: in quadrants the row also holds the 5.1 strip
  const visualizer = document.getElementById('visualizerStage'), pod = document.getElementById('pod22Stage');
  const bridgeWidth = visualizer?.offsetWidth ?? 0, bridgeHeight = (visualizer?.offsetHeight ?? 0) + (pod?.offsetHeight ?? 0);
  if (bridgeWidth > 0 && (visualizer?.offsetHeight ?? 0) > 40) bridgeAspect = bridgeHeight / bridgeWidth;
}
