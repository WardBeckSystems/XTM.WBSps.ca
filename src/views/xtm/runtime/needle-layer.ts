/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The needles of the four console meters as layers over the dial (XTM.WBSps.ca#112, GPU (Graphics Processing Unit) Offload Audit 3.2): each
 * needle is its own small HTML (HyperText Markup Language) box (holding the needle's SVG (Scalable Vector Graphics) art) over the panel, turned by CSS (Cascading Style Sheets) `transform: rotate()`
 * with `will-change: transform`, so
 * the compositor turns it on the GPU and the dial under it is never painted again. The art of the meter that lies
 * over the needle (the glass shadows, the sheen, the cracks, the bezel, the masking tape) goes in a second SVG over
 * the needles, so the order of the layers is the same as in the one-SVG panel.
 *
 * Why: in the panel SVG a needle is an SVG child, and an SVG child that turns makes the whole panel paint again at each
 * frame (bench, 48 needles, GPU: 15 milliseconds CPU (Central Processing Unit) a frame as an SVG attribute, 5 milliseconds as a layer).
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
 * meter's own clip (MXL (Media eXchange Layer): every housing, its movement moved, scaled and turned as mxl-square.ts draws it). A theme not
 * in it (APK.audio draws no console meters) and the dual-meter mode keep the SVG needles (runtime/needles.ts writes
 * either).
 * Used by: views/xtm-view.ts.
 */
import { VIEW_WIDTH, VIEW_HEIGHT, METER_CENTRES_LEFT, METER_WIDTH, METER_HEIGHT, METER_CENTRE_TOP } from '../layout/wbs-layout';
import { mxlSquareGeometry } from '../meter/mxl-square';
import { measure, mutate } from '../../../app/frame-batch';

/** The window a needle is seen through, in panel units; `round` for a round dial. */
interface NeedleWindow { left: number; top: number; width: number; height: number; radius: number; round: boolean }
/** The opening of the bezel of meter centre `centreLeft`, per theme done: [left, top, width, height], or null for the meter's own clip
 *  (meter-shell.ts / mxl-square.ts xmcN: the MXL housings, whose windows are round, square or quad). */
const WINDOW: Record<string, (centreLeft: number) => [number, number, number, number] | null> = {
  // Ward-Beck.ca: the window of the half-thickness Bakelite bezel (meter/chamber.ts bezelRim, .bezel-wbs).
  'theme-wbs-ca': (centreLeft) => [centreLeft - 288, METER_CENTRE_TOP - METER_HEIGHT / 2, 576, 211],
  // British Ward Beck: the same Bakelite bezel (css/themes/wbs-uk.css is a copy of Ward-Beck.ca).
  'theme-wbs-uk': (centreLeft) => [centreLeft - 288, METER_CENTRE_TOP - METER_HEIGHT / 2, 576, 211],
  // Ward-Beck.com: the thin modern rim (.modern-bezel): the whole window of the meter (its clip, meter-shell.ts xmcN).
  'theme-wbs-dark': (centreLeft) => [centreLeft - METER_WIDTH / 2, METER_CENTRE_TOP - METER_HEIGHT / 2, METER_WIDTH, METER_HEIGHT],
  // LEITCHclocks.com: a copy of Ward-Beck.com, the same thin rim.
  'theme-leitch': (centreLeft) => [centreLeft - METER_WIDTH / 2, METER_CENTRE_TOP - METER_HEIGHT / 2, METER_WIDTH, METER_HEIGHT],
  // McCurdyRadio.com: the same thin modern rim.
  'theme-mccurdy': (centreLeft) => [centreLeft - METER_WIDTH / 2, METER_CENTRE_TOP - METER_HEIGHT / 2, METER_WIDTH, METER_HEIGHT],
  // McCurdyRadio.ca: the window of the full-thickness Bakelite bezel (chamber.ts bezelRim, .bezel-mc).
  'theme-mccurdy-dark': (centreLeft) => [centreLeft - 274, METER_CENTRE_TOP - METER_HEIGHT / 2, 548, 212],
  // MXL: each housing's own face window (round, DIN square, quad, bend), moved by the theme's shift (frames.ts MXL_SHIFT).
  'theme-mxl': () => null,
};

/** The base turn of each needle layer (an MXL corner movement turns its law onto the corner). */
const TURN = new WeakMap<HTMLElement, number>();
/** The pivot x of the SVG needle of each layer, for the mirror. */
const PIVOT_LEFT = new WeakMap<HTMLElement, number>();

/**
 * Turns a needle layer to `ang` degrees of its law (the compositor turns it), and its hidden SVG needle too while the
 * preview shows it. Why: runtime/needles.ts calls it at each frame for a layer.
 */
export function turnLayer(element: HTMLElement, angle: number, pivotTop: number): void {
  element.style.transform = `rotate(${(angle + (TURN.get(element) ?? 0)).toFixed(2)}deg)`;
  if (mirror) SOURCE_GROUP.get(element)?.setAttribute('transform', `rotate(${angle.toFixed(2)} ${PIVOT_LEFT.get(element) ?? 0} ${pivotTop})`);
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
/** The needle box around the pivot, in panel units (generous: the art of every style fits). */
const BOX_HALF_WIDTH = 90, BOX_UP = 340, BOX_DOWN = 30;

/** True when a CSS rotate of the element turns the needle (an HTML-level layer), false for an SVG needle group. */
export function isLayerNeedle(element: Element): element is HTMLElement {
  return element.classList.contains('xtm-ndl');
}

/** True while a copy of the panel's SVG needles is on screen (the meter preview of Settings: a <use> of the groups). */
let mirror = false;
/** The panel's SVG needle group of each needle layer. */
const SOURCE_GROUP = new WeakMap<HTMLElement, SVGGElement>();
/** Writes the angles to the panel's own (hidden) SVG needles too, while `on`. Why: app/meters-preview.ts shows them. */
export function setNeedleMirror(on: boolean): void { mirror = on; }

/** Percent of `v` in `of`, as CSS. */
const pc = (value: number, of: number) => `${(value / of * 100).toFixed(4)}%`;

/** The layers of one built panel. */
export class NeedleLayer {
  /** The needle layer (HTML), the top SVG, and the observer that keeps them on the panel's box. */
  private layer: HTMLDivElement | null = null;
  private top: SVGSVGElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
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
    for (const [element, parent, next] of this.moved) if (parent.isConnected) parent.insertBefore(element, next);
    this.moved = [];
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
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
    const theme = Object.keys(WINDOW).find((themeClass) => document.body.classList.contains(themeClass));
    if (!theme) return false;
    const groups = [0, 1, 2, 3].map((meterIndex) => panel.querySelector<SVGGElement>(`#xtm_meter_group_${meterIndex}`));
    // Each meter group in the panel, or in the MXL theme's shift group (a plain translate).
    const shift: number[] = [];
    for (const group of groups) {
      if (!group) return false;
      const groupParent = group.parentNode as Element;
      if (groupParent === panel) { shift.push(0); continue; }
      const translateMatch = /^translate\(\s*([-\d.]+)[ ,]+0\s*\)$/.exec(groupParent.getAttribute('transform') ?? '');
      if (!groupParent.classList.contains('xtm-mxl-shift') || groupParent.parentNode !== panel || !translateMatch) return false;
      shift.push(Number(translateMatch[1]));
    }
    this.container = container;
    const layer = document.createElement('div');
    layer.className = 'xtm-ndl-layer';
    layer.setAttribute('aria-hidden', 'true');
    const top = document.createElementNS(SVG_NAMESPACE, 'svg') as SVGSVGElement;
    top.setAttribute('class', 'xtm-ndl-top');
    top.setAttribute('viewBox', `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`);
    top.setAttribute('aria-hidden', 'true');

    for (let meterIndex = 0; meterIndex < 4; meterIndex++) {
      const group = groups[meterIndex]!, meterShift = shift[meterIndex]!, centreLeft = METER_CENTRES_LEFT[meterIndex] ?? 0;
      const windowBox = WINDOW[theme]!(centreLeft);
      let meterWindow: NeedleWindow | null = windowBox ? { left: windowBox[0] + meterShift, top: windowBox[1], width: windowBox[2], height: windowBox[3], radius: 0, round: false } : null;
      if (!meterWindow) {
        const clip = group.querySelector(`#xmc${meterIndex}`)?.firstElementChild;
        const attributeNumber = (attributeName: string) => Number(clip?.getAttribute(attributeName) ?? 0);
        if (clip?.localName === 'circle') meterWindow = { left: attributeNumber('cx') - attributeNumber('r') + meterShift, top: attributeNumber('cy') - attributeNumber('r'), width: 2 * attributeNumber('r'), height: 2 * attributeNumber('r'), radius: 0, round: true };
        else if (clip?.localName === 'rect') meterWindow = { left: attributeNumber('x') + meterShift, top: attributeNumber('y'), width: attributeNumber('width'), height: attributeNumber('height'), radius: attributeNumber('rx'), round: false };
        else { this.teardown(); return false; }
      }
      // The movement: the round shell turns about (`centreLeft`, `PIVOT_TOP`) as drawn; the MXL square one is moved onto its pivot,
      // scaled and turned (mxl-square.ts movement).
      const squareGeometry = group.classList.contains('meter-style-mxl_square') ? mxlSquareGeometry(centreLeft, METER_CENTRE_TOP) : null;
      const move = (pivotLeft: number, pivotTop: number) => squareGeometry ? { left: squareGeometry.pivot[0] + meterShift, top: squareGeometry.pivot[1], scale: squareGeometry.k, turn: squareGeometry.turn } : { left: pivotLeft + meterShift, top: pivotTop, scale: 1, turn: 0 };
      const main = group.querySelector<SVGGElement>(`#xtm_needle_${meterIndex}`);
      const green = group.querySelector<SVGGElement>(`#xtm_phase_needle_${meterIndex}`);
      if (main) this.needles[meterIndex] = this.addNeedle(layer, main, meterWindow, move, '');
      if (green) this.phase[meterIndex] = this.addNeedle(layer, green, meterWindow, move, 'xtm-phase-needle');
      const last = green ?? main;
      if (last) this.lift(top, panel, group, last, meterIndex);
    }
    container.append(layer, top);
    container.classList.add('xtm-layered');
    this.layer = layer;
    this.top = top;
    // Keep both on the panel's box (it is centred in the small and tiny sizes); only on a change of size. Each write is
    // only of a new box: the settling frames below call this in each frame, and a write of the same box still made the
    // next frame's read lay the page out again (XTM.WBSps.ca#237).
    let placed = '';
    // Two boxes: the glass above is an SVG with the panel's view box, so it takes the element's box and centres itself
    // as the panel does. The needle layers are HTML in percent of the drawing, so they take the box of the drawing: the
    // SVG centres its view box in an element of another shape (the tiny size), and layers on the whole element cut the
    // needles outside the meter windows (user, 2026-12-29: "the mask layer for the panel leaves the needle and pivot
    // exposed").
    const boxNow = (): { layer: string; top: string } => {
      // In the container's own CSS pixels (a scaled ancestor scales both rects alike).
      const panelBox = panel.getBoundingClientRect(), containerBox = container.getBoundingClientRect();
      const scale = containerBox.width ? container.offsetWidth / containerBox.width : 1;
      const styleOf = (box: { left: number; top: number; width: number; height: number }) =>
        `left:${(box.left - containerBox.left) * scale - container.clientLeft}px;top:${(box.top - containerBox.top) * scale - container.clientTop}px;`
        + `width:${box.width * scale}px;height:${box.height * scale}px`;
      const drawnScale = Math.min(panelBox.width / VIEW_WIDTH, panelBox.height / VIEW_HEIGHT);
      const width = VIEW_WIDTH * drawnScale, height = VIEW_HEIGHT * drawnScale;
      const drawn = { left: panelBox.left + (panelBox.width - width) / 2, top: panelBox.top + (panelBox.height - height) / 2, width, height };
      return { layer: styleOf(drawn), top: styleOf(panelBox) };
    };
    const write = (boxes: { layer: string; top: string }) => {
      if (boxes.layer + boxes.top === placed) return;
      placed = boxes.layer + boxes.top;
      layer.style.cssText = boxes.layer;
      top.style.cssText = boxes.top;
    };
    const place = () => write(boxNow());
    // Not measured here: the panel's SVG was just replaced, so a read now would lay out the whole new page inside the
    // build (XTM.WBSps.ca#237). The observer's first call places both, after the browser's own layout. Until then they
    // are hidden: shown unplaced, they jumped into place (a layout shift of 0.35 at launch, 2026-12-20).
    layer.style.visibility = top.style.visibility = 'hidden';
    this.resizeObserver = new ResizeObserver(place);
    this.resizeObserver.observe(panel);
    this.resizeObserver.observe(container);
    // The panel can move without a change of size (member mode hides the footer and side bars and the console slides
    // over; user, 2026-12-19: "sometimes the meter glass slides when the menus go away"): when the window itself is
    // resized, or member mode changes, place again each frame for 0.6 s, while the layout settles and its transitions
    // run. The 'resize' that the console sends itself (each change of view) places one time, in the read phase of the
    // next frame (frame-batch.ts): each frame of those 0.6 s was a layout of the whole page (XTM.WBSps.ca#353).
    let until = 0, animationFrame = 0;
    const settle = () => {
      place();
      animationFrame = performance.now() < until ? requestAnimationFrame(settle) : 0;
    };
    const follow = () => { until = performance.now() + 600; if (!animationFrame) animationFrame = requestAnimationFrame(settle); };
    const onResize = (resize: Event) => { if (resize.isTrusted) follow(); else measure(() => { const boxes = boxNow(); mutate(() => write(boxes)); }); };
    addEventListener('resize', onResize);
    addEventListener('xtm-member', follow);
    this.unplace = () => { removeEventListener('resize', onResize); removeEventListener('xtm-member', follow); cancelAnimationFrame(animationFrame); until = 0; };
    return true;
  }

  /** Makes the layer of one needle: a clip box at the bezel's window, and in it the needle's art turning about its pivot. */
  private addNeedle(layer: HTMLDivElement, source: SVGGElement, meterWindow: NeedleWindow,
                    move: (pivotLeft: number, pivotTop: number) => { left: number; top: number; scale: number; turn: number }, className: string): HTMLElement {
    const rotateMatch = /rotate\(\s*([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(source.getAttribute('transform') ?? '');
    const angle = rotateMatch ? Number(rotateMatch[1]) : 0, pivotLeft = rotateMatch ? Number(rotateMatch[2]) : 0, pivotTop = rotateMatch ? Number(rotateMatch[3]) : 0;
    const { left: windowLeft, top: windowTop, width: windowWidth, height: windowHeight } = meterWindow;
    const clip = document.createElement('div');
    clip.className = `xtm-ndl-clip${className ? ` ${className}` : ''}`;
    const radius = meterWindow.round ? ';border-radius:50%' : '';
    clip.style.cssText = `left:${pc(windowLeft, VIEW_WIDTH)};top:${pc(windowTop, VIEW_HEIGHT)};width:${pc(windowWidth, VIEW_WIDTH)};height:${pc(windowHeight, VIEW_HEIGHT)}${radius}`;
    // The needle's own box (its drawn units) and where it lies on the panel: its pivot on the movement's pivot.
    const boxLeft = pivotLeft - BOX_HALF_WIDTH, boxTop = pivotTop - BOX_UP, boxWidth = 2 * BOX_HALF_WIDTH, boxHeight = BOX_UP + BOX_DOWN;
    const moved = move(pivotLeft, pivotTop);
    const layerLeft = moved.left - BOX_HALF_WIDTH * moved.scale, layerTop = moved.top - BOX_UP * moved.scale;
    // The turning layer is an HTML box (a transform change of an HTML layer goes straight to the compositor; an <svg>
    // root's does not), the needle's art an SVG filling it.
    const turner = document.createElement('div');
    turner.className = 'xtm-ndl';
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg') as SVGSVGElement;
    svg.setAttribute('viewBox', `${boxLeft} ${boxTop} ${boxWidth} ${boxHeight}`);
    turner.style.cssText = `left:${pc(layerLeft - windowLeft, windowWidth)};top:${pc(layerTop - windowTop, windowHeight)};width:${pc(boxWidth * moved.scale, windowWidth)};height:${pc(boxHeight * moved.scale, windowHeight)};`
      + `transform-origin:${pc(pivotLeft - boxLeft, boxWidth)} ${pc(pivotTop - boxTop, boxHeight)};transform:rotate(${angle + moved.turn}deg)`;
    TURN.set(turner, moved.turn);
    PIVOT_LEFT.set(turner, pivotLeft);
    svg.innerHTML = source.innerHTML;
    svg.querySelectorAll('title').forEach((titleElement) => titleElement.remove());
    turner.appendChild(svg);
    clip.appendChild(turner);
    layer.appendChild(clip);
    source.classList.add('xtm-ndl-src');
    SOURCE_GROUP.set(turner, source);
    return turner;
  }

  /**
   * Puts into `top` a copy of each part of meter group `g` that is painted after the needle `last` (inside the same
   * clips), and makes the panel's own parts transparent (`.xtm-ovl-src`). The masking tape is moved, not copied.
   */
  private lift(top: SVGSVGElement, panel: SVGSVGElement, group: SVGGElement, last: Element, meterIndex: number): void {
    const units: Element[] = [];
    for (let node: Element | null = last; node && node !== group; node = node.parentElement) {
      for (let sibling = node.nextElementSibling; sibling; sibling = sibling.nextElementSibling) units.push(sibling);
    }
    units.sort((first, second) => (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    for (const unit of units) {
      const tag = unit.localName;
      if (tag === 'title' || tag === 'clipPath' || tag === 'defs' || tag === 'mask' || tag === 'filter') continue;
      // The parents of the part inside the meter group (the clip of the window): copied without ids.
      let host: Element = top;
      const chain: Element[] = [];
      for (let ancestor: Element | null = unit.parentElement; ancestor && ancestor !== panel; ancestor = ancestor.parentElement) chain.unshift(ancestor);
      for (const ancestor of chain) {
        const wrapper = document.createElementNS(SVG_NAMESPACE, 'g');
        for (const attributeName of ['class', 'transform', 'clip-path']) { const attributeValue = ancestor.getAttribute(attributeName); if (attributeValue) wrapper.setAttribute(attributeName, attributeValue); }
        host.appendChild(wrapper);
        host = wrapper;
      }
      if (unit.classList.contains('xt-chin')) {
        this.moved.push([unit, unit.parentElement!, unit.nextSibling as Element | null]);
        host.appendChild(unit); // the live tape, edited in place
        continue;
      }
      const copy = unit.cloneNode(true) as Element;
      for (const element of [copy, ...Array.from(copy.querySelectorAll('[id]'))]) element.removeAttribute('id');
      host.appendChild(copy);
      // Not painted in the panel: hidden when it takes no pointer (cheaper: nothing to paint), else transparent and
      // still hit-tested (the bezel's trim screw, titles).
      unit.classList.add(unit.getAttribute('pointer-events') === 'none' || unit.classList.contains('vu-glass-shatter') ? 'xtm-ovl-off' : 'xtm-ovl-src');
      if (copy.classList.contains('vu-glass-shatter')) this.shatter[meterIndex] = copy as SVGElement;
    }
  }
}
