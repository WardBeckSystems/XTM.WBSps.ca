/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The flat half of GENERIC BLAND that a style sheet cannot do: each SVG (Scalable Vector Graphics) gradient is made one
 * colour, and a canvas draws no glow. css/themes/autocad.css does the rest.
 *
 * Why: the user asked for it (user, 2026-12-25: "in generic bland all the styling shading and layering should be removed
 * from all the controls and meters"). A gradient keeps its own colour (the middle stop), so an amber dial stays amber; a
 * gradient that fades to nothing is a reflection or a shade laid over a face, and it goes away altogether.
 *
 * In every other look nothing is touched; leaving the look gives each stop its own values back.
 */

const FLAT_CLASS = 'theme-autocad';
const GRADIENTS = 'linearGradient, radialGradient';
/** The style each changed stop had, to give it back. */
const before = new Map<Element, string | null>();
let flat = false;

/** Makes every stop of one gradient the same. */
function flatten(gradient: Element): void {
  const stops = [...gradient.querySelectorAll<SVGStopElement>('stop')].filter((stop) => !before.has(stop));
  if (!stops.length) return;
  const styles = stops.map((stop) => getComputedStyle(stop));
  const fades = styles.some((style) => Number(style.stopOpacity) < 0.05 || style.stopColor === 'transparent' || /, 0\)$/.test(style.stopColor));
  const middle = styles[Math.floor(styles.length / 2)]!;
  const colour = middle.stopColor, opacity = fades ? '0' : middle.stopOpacity;
  for (const stop of stops) {
    before.set(stop, stop.getAttribute('style'));
    stop.style.setProperty('stop-color', colour, 'important');
    stop.style.setProperty('stop-opacity', opacity, 'important');
  }
}

/** Flattens the gradients in and under an element. */
function flattenUnder(element: Element): void {
  if (element.matches(GRADIENTS)) flatten(element);
  element.querySelectorAll(GRADIENTS).forEach(flatten);
}

/** Watches for faces drawn later, only while the look is on. */
const added = new MutationObserver((records) => {
  for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) flattenUnder(node);
});

/** Follows the look: flat on, or everything given back. */
function follow(): void {
  const wanted = document.body.classList.contains(FLAT_CLASS);
  if (wanted === flat) return;
  flat = wanted;
  if (flat) {
    flattenUnder(document.body);
    added.observe(document.body, { childList: true, subtree: true });
    return;
  }
  added.disconnect();
  before.forEach((style, stop) => { if (style === null) stop.removeAttribute('style'); else stop.setAttribute('style', style); });
  before.clear();
}

/** A canvas draws its glow with a shadow blur: in the flat look the blur stays zero. */
function stopCanvasGlow(): void {
  const prototype = CanvasRenderingContext2D.prototype;
  const blur = Object.getOwnPropertyDescriptor(prototype, 'shadowBlur');
  if (!blur?.set) return;
  Object.defineProperty(prototype, 'shadowBlur', { ...blur, set(value: number) { blur.set!.call(this, flat ? 0 : value); } });
}

/** Starts to follow the look. Why: src/app.ts calls it one time at start. */
export function initialiseFlatLook(): void {
  stopCanvasGlow();
  new MutationObserver(follow).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  follow();
}
