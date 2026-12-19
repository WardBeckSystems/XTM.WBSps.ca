/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The needles of the four console meters as layers over the dial (XTM.WBSps.ca#112, GPU Offload Audit 3.2): each
 * needle is its own small HTML box (holding the needle's SVG art) over the panel, turned by CSS `transform: rotate()`
 * with `will-change: transform`, so
 * the compositor turns it on the GPU and the dial under it is never painted again. The art of the meter that lies
 * over the needle (the glass shadows, the sheen, the cracks, the bezel, the masking tape) goes in a second SVG over
 * the needles, so the order of the layers is the same as in the one-SVG panel.
 *
 * Why: in the panel SVG a needle is an SVG child, and an SVG child that turns makes the whole panel paint again at each
 * frame (bench, 48 needles, GPU: 15 ms CPU a frame as an SVG attribute, 5 ms as a layer).
 *
 * How it keeps everything else: the panel SVG stays whole (each meter group keeps its needle and its glass), because
 * other places copy it (the meter preview of Settings by <use>, the PHASE meter and the router meters by cloneNode).
 * Only in the live panel the SVG needle is hidden (`.xtm-ndl-src`) and the glass above it is made transparent
 * (`.xtm-ovl-src`, still hit-tested, so clicks and titles are as before; `.xtm-ovl-off`, not painted at all, where
 * the part takes no pointer); css/components/meter-stack.css. The masking tape is moved (not copied) into the top
 * SVG, because it is edited in place.
 *
 * Themes: one at a time (the audit's rule). WINDOW names the themes done and gives, per theme, the opening of the
 * bezel that the needle is seen through (the layer is clipped to it, as the bezel covered the rest), or null for the
 * meter's own clip (MXL: every housing, its movement moved, scaled and turned as mxl-square.ts draws it). A theme not
 * in it (APK.audio draws no console meters) and the dual-meter mode keep the SVG needles (runtime/needles.ts writes
 * either).
 * Used by: views/xtm-view.ts.
 */
import { VW, VH, MX, MW, MH, MYc } from '../layout/wbs-layout';
import { mxlSquareGeom } from '../meter/mxl-square';

/** The window a needle is seen through, in panel units; `round` for a round dial. */
interface Win { x: number; y: number; w: number; h: number; r: number; round: boolean }
/** The opening of the bezel of meter centre cx, per theme done: [x, y, w, h], or null for the meter's own clip
 *  (meter-shell.ts / mxl-square.ts xmcN: the MXL housings, whose windows are round, square or quad). */
const WINDOW: Record<string, (cx: number) => [number, number, number, number] | null> = {
  // Ward-Beck.ca: the window of the half-thickness Bakelite bezel (meter/chamber.ts bezelRim, .bezel-wbs).
  'theme-wbs-ca': (cx) => [cx - 288, MYc - MH / 2, 576, 211],
  // British Ward Beck: the same Bakelite bezel (css/themes/wbs-uk.css is a copy of Ward-Beck.ca).
  'theme-wbs-uk': (cx) => [cx - 288, MYc - MH / 2, 576, 211],
  // Ward-Beck.com: the thin modern rim (.modern-bezel): the whole window of the meter (its clip, meter-shell.ts xmcN).
  'theme-wbs-dark': (cx) => [cx - MW / 2, MYc - MH / 2, MW, MH],
  // LEITCHclocks.com: a copy of Ward-Beck.com, the same thin rim.
  'theme-leitch': (cx) => [cx - MW / 2, MYc - MH / 2, MW, MH],
  // McCurdyRadio.com: the same thin modern rim.
  'theme-mccurdy': (cx) => [cx - MW / 2, MYc - MH / 2, MW, MH],
  // McCurdyRadio.ca: the window of the full-thickness Bakelite bezel (chamber.ts bezelRim, .bezel-mc).
  'theme-mccurdy-dark': (cx) => [cx - 274, MYc - MH / 2, 548, 212],
  // MXL: each housing's own face window (round, DIN square, quad, bend), moved by the theme's shift (frames.ts MXL_SHIFT).
  'theme-mxl': () => null,
};

/** The base turn of each needle layer (an MXL corner movement turns its law onto the corner). */
const TURN = new WeakMap<HTMLElement, number>();
/** The pivot x of the SVG needle of each layer, for the mirror. */
const PIVOT_X = new WeakMap<HTMLElement, number>();

/**
 * Turns a needle layer to `ang` degrees of its law (the compositor turns it), and its hidden SVG needle too while the
 * preview shows it. Why: runtime/needles.ts calls it at each frame for a layer.
 */
export function turnLayer(el: HTMLElement, ang: number, py: number): void {
  el.style.transform = `rotate(${(ang + (TURN.get(el) ?? 0)).toFixed(2)}deg)`;
  if (mirror) SRC.get(el)?.setAttribute('transform', `rotate(${ang.toFixed(2)} ${PIVOT_X.get(el) ?? 0} ${py})`);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** The needle box around the pivot, in panel units (generous: the art of every style fits). */
const BOX_HALF_W = 90, BOX_UP = 340, BOX_DOWN = 30;

/** True when a CSS rotate of the element turns the needle (an HTML-level layer), false for an SVG needle group. */
export function isLayerNeedle(el: Element): el is HTMLElement {
  return el.classList.contains('xtm-ndl');
}

/** True while a copy of the panel's SVG needles is on screen (the meter preview of Settings: a <use> of the groups). */
let mirror = false;
/** The panel's SVG needle group of each needle layer. */
const SRC = new WeakMap<HTMLElement, SVGGElement>();
/** Writes the angles to the panel's own (hidden) SVG needles too, while `on`. Why: app/meters-preview.ts shows them. */
export function setNeedleMirror(on: boolean): void { mirror = on; }

/** Percent of `v` in `of`, as CSS. */
const pc = (v: number, of: number) => `${(v / of * 100).toFixed(4)}%`;

/** The layers of one built panel. */
export class NeedleLayer {
  /** The needle layer (HTML), the top SVG, and the observer that keeps them on the panel's box. */
  private layer: HTMLDivElement | null = null;
  private top: SVGSVGElement | null = null;
  private ro: ResizeObserver | null = null;
  /** Stops the window's resize watch (and its settling frames). */
  private unplace: (() => void) | null = null;
  private container: HTMLElement | null = null;
  /** The needle layers by meter (main needle, green needle), null where the SVG needle is used. */
  needles: (HTMLElement | null)[] = [null, null, null, null];
  phase: (HTMLElement | null)[] = [null, null, null, null];
  /** The live crack overlays (the copies in the top SVG), by meter. */
  shatter: (SVGElement | null)[] = [null, null, null, null];

  /** The masking tapes moved into the top SVG, with their place in the panel. */
  private moved: [Element, Element, Element | null][] = [];

  /** Takes the layers away and shows the SVG needles and glass again (the tapes go back to their place). */
  teardown(): void {
    for (const [el, parent, next] of this.moved) if (parent.isConnected) parent.insertBefore(el, next);
    this.moved = [];
    this.ro?.disconnect();
    this.ro = null;
    this.unplace?.();
    this.unplace = null;
    this.layer?.remove();
    this.top?.remove();
    this.layer = this.top = null;
    this.container?.classList.remove('xtm-layered');
    this.needles = [null, null, null, null];
    this.phase = [null, null, null, null];
    this.shatter = [null, null, null, null];
  }

  /**
   * Builds the layers over `panel` (just built into `container`), when the theme is done and the panel can have them.
   * Returns true when the needles are layers. Why: xtm-view.ts initDom() calls it after each build.
   */
  build(container: HTMLElement, panel: SVGSVGElement | null): boolean {
    this.teardown();
    if (!panel || panel.classList.contains('xtm-expanded-meters')) return false;
    const theme = Object.keys(WINDOW).find((t) => document.body.classList.contains(t));
    if (!theme) return false;
    const groups = [0, 1, 2, 3].map((i) => panel.querySelector<SVGGElement>(`#xtm_meter_group_${i}`));
    // Each meter group in the panel, or in the MXL theme's shift group (a plain translate).
    const shift: number[] = [];
    for (const g of groups) {
      if (!g) return false;
      const p = g.parentNode as Element;
      if (p === panel) { shift.push(0); continue; }
      const t = /^translate\(\s*([-\d.]+)[ ,]+0\s*\)$/.exec(p.getAttribute('transform') ?? '');
      if (!p.classList.contains('xtm-mxl-shift') || p.parentNode !== panel || !t) return false;
      shift.push(Number(t[1]));
    }
    this.container = container;
    const layer = document.createElement('div');
    layer.className = 'xtm-ndl-layer';
    layer.setAttribute('aria-hidden', 'true');
    const top = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
    top.setAttribute('class', 'xtm-ndl-top');
    top.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    top.setAttribute('aria-hidden', 'true');

    for (let i = 0; i < 4; i++) {
      const g = groups[i]!, dx = shift[i]!, cx = MX[i] ?? 0;
      const w = WINDOW[theme]!(cx);
      let win: Win | null = w ? { x: w[0] + dx, y: w[1], w: w[2], h: w[3], r: 0, round: false } : null;
      if (!win) {
        const c = g.querySelector(`#xmc${i}`)?.firstElementChild;
        const n = (a: string) => Number(c?.getAttribute(a) ?? 0);
        if (c?.localName === 'circle') win = { x: n('cx') - n('r') + dx, y: n('cy') - n('r'), w: 2 * n('r'), h: 2 * n('r'), r: 0, round: true };
        else if (c?.localName === 'rect') win = { x: n('x') + dx, y: n('y'), w: n('width'), h: n('height'), r: n('rx'), round: false };
        else { this.teardown(); return false; }
      }
      // The movement: the round shell turns about (cx, PY) as drawn; the MXL square one is moved onto its pivot,
      // scaled and turned (mxl-square.ts movement).
      const sq = g.classList.contains('meter-style-mxl_square') ? mxlSquareGeom(cx, MYc) : null;
      const move = (px: number, py: number) => sq ? { x: sq.pivot[0] + dx, y: sq.pivot[1], k: sq.k, turn: sq.turn } : { x: px + dx, y: py, k: 1, turn: 0 };
      const main = g.querySelector<SVGGElement>(`#xtm_needle_${i}`);
      const green = g.querySelector<SVGGElement>(`#xtm_phase_needle_${i}`);
      if (main) this.needles[i] = this.addNeedle(layer, main, win, move, '');
      if (green) this.phase[i] = this.addNeedle(layer, green, win, move, 'xtm-phase-needle');
      const last = green ?? main;
      if (last) this.lift(top, panel, g, last, i);
    }
    container.append(layer, top);
    container.classList.add('xtm-layered');
    this.layer = layer;
    this.top = top;
    // Keep both on the panel's box (it is centred in the small and tiny sizes); only on a change of size.
    const place = () => {
      // In the container's own CSS pixels (a scaled ancestor scales both rects alike).
      const a = panel.getBoundingClientRect(), b = container.getBoundingClientRect();
      const k = b.width ? container.offsetWidth / b.width : 1;
      const s = `left:${(a.left - b.left) * k - container.clientLeft}px;top:${(a.top - b.top) * k - container.clientTop}px;`
        + `width:${a.width * k}px;height:${a.height * k}px`;
      layer.style.cssText = s;
      top.style.cssText = s;
    };
    place();
    this.ro = new ResizeObserver(place);
    this.ro.observe(panel);
    this.ro.observe(container);
    // The panel can move without a change of size (member mode hides the footer and side bars and the console slides
    // over; user, 2026-12-19: "sometimes the meter glass slides when the menus go away"): on a resize of the window,
    // place again each frame for 0.6 s, while the layout settles and its transitions run.
    let until = 0, raf = 0;
    const settle = () => {
      place();
      raf = performance.now() < until ? requestAnimationFrame(settle) : 0;
    };
    const onResize = () => { until = performance.now() + 600; if (!raf) raf = requestAnimationFrame(settle); };
    addEventListener('resize', onResize);
    this.unplace = () => { removeEventListener('resize', onResize); cancelAnimationFrame(raf); };
    return true;
  }

  /** Makes the layer of one needle: a clip box at the bezel's window, and in it the needle's art turning about its pivot. */
  private addNeedle(layer: HTMLDivElement, src: SVGGElement, win: Win,
                    move: (px: number, py: number) => { x: number; y: number; k: number; turn: number }, cls: string): HTMLElement {
    const m = /rotate\(\s*([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(src.getAttribute('transform') ?? '');
    const ang = m ? Number(m[1]) : 0, px = m ? Number(m[2]) : 0, py = m ? Number(m[3]) : 0;
    const { x: wx, y: wy, w: ww, h: wh } = win;
    const clip = document.createElement('div');
    clip.className = `xtm-ndl-clip${cls ? ` ${cls}` : ''}`;
    const radius = win.round ? ';border-radius:50%' : '';
    clip.style.cssText = `left:${pc(wx, VW)};top:${pc(wy, VH)};width:${pc(ww, VW)};height:${pc(wh, VH)}${radius}`;
    // The needle's own box (its drawn units) and where it lies on the panel: its pivot on the movement's pivot.
    const bx = px - BOX_HALF_W, by = py - BOX_UP, bw = 2 * BOX_HALF_W, bh = BOX_UP + BOX_DOWN;
    const mv = move(px, py);
    const lx = mv.x - BOX_HALF_W * mv.k, ly = mv.y - BOX_UP * mv.k;
    // The turning layer is an HTML box (a transform change of an HTML layer goes straight to the compositor; an <svg>
    // root's does not), the needle's art an SVG filling it.
    const turner = document.createElement('div');
    turner.className = 'xtm-ndl';
    const svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
    svg.setAttribute('viewBox', `${bx} ${by} ${bw} ${bh}`);
    turner.style.cssText = `left:${pc(lx - wx, ww)};top:${pc(ly - wy, wh)};width:${pc(bw * mv.k, ww)};height:${pc(bh * mv.k, wh)};`
      + `transform-origin:${pc(px - bx, bw)} ${pc(py - by, bh)};transform:rotate(${ang + mv.turn}deg)`;
    TURN.set(turner, mv.turn);
    PIVOT_X.set(turner, px);
    svg.innerHTML = src.innerHTML;
    svg.querySelectorAll('title').forEach((t) => t.remove());
    turner.appendChild(svg);
    clip.appendChild(turner);
    layer.appendChild(clip);
    src.classList.add('xtm-ndl-src');
    SRC.set(turner, src);
    return turner;
  }

  /**
   * Puts into `top` a copy of each part of meter group `g` that is painted after the needle `last` (inside the same
   * clips), and makes the panel's own parts transparent (`.xtm-ovl-src`). The masking tape is moved, not copied.
   */
  private lift(top: SVGSVGElement, panel: SVGSVGElement, g: SVGGElement, last: Element, i: number): void {
    const units: Element[] = [];
    for (let n: Element | null = last; n && n !== g; n = n.parentElement) {
      for (let s = n.nextElementSibling; s; s = s.nextElementSibling) units.push(s);
    }
    units.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    for (const u of units) {
      const tag = u.localName;
      if (tag === 'title' || tag === 'clipPath' || tag === 'defs' || tag === 'mask' || tag === 'filter') continue;
      // The parents of the part inside the meter group (the clip of the window): copied without ids.
      let host: Element = top;
      const chain: Element[] = [];
      for (let p: Element | null = u.parentElement; p && p !== panel; p = p.parentElement) chain.unshift(p);
      for (const p of chain) {
        const c = document.createElementNS(SVG_NS, 'g');
        for (const a of ['class', 'transform', 'clip-path']) { const v = p.getAttribute(a); if (v) c.setAttribute(a, v); }
        host.appendChild(c);
        host = c;
      }
      if (u.classList.contains('xt-chin')) {
        this.moved.push([u, u.parentElement!, u.nextSibling as Element | null]);
        host.appendChild(u); // the live tape, edited in place
        continue;
      }
      const copy = u.cloneNode(true) as Element;
      for (const el of [copy, ...Array.from(copy.querySelectorAll('[id]'))]) el.removeAttribute('id');
      host.appendChild(copy);
      // Not painted in the panel: hidden when it takes no pointer (cheaper: nothing to paint), else transparent and
      // still hit-tested (the bezel's trim screw, titles).
      u.classList.add(u.getAttribute('pointer-events') === 'none' || u.classList.contains('vu-glass-shatter') ? 'xtm-ovl-off' : 'xtm-ovl-src');
      if (copy.classList.contains('vu-glass-shatter')) this.shatter[i] = copy as SVGElement;
    }
  }
}
