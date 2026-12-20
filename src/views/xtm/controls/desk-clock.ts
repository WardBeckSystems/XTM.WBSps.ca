/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tiny LEITCH (Leitch Technology) desk clock in the MXL (Media eXchange Layer) black margin, under MONITOR and HP (user, 2026-12-19: "this mxl view needs the
 * tiny leitch 3d desktop clock right here. with a blue face"; "the user should be able to sweep the face 10 degrees
 * each direction").
 *
 * - A small box in CSS (Cascading Style Sheets) 3D (front, top, sides) in a foreignObject; the front is a round blue dial with hands and a sweep
 *   second, LEITCH over it.
 * - It turns its face toward the mouse, slowly, at most 20° each way (user, 2026-12-19: "should tilt more like 20
 *   degrees and it should be following the mouse slowly pointing the clock face there", "slowly turns there"): the
 *   face points at the mouse as if it were a hand's breadth in front of the screen; the turn eases over about a second.
 *   With reduced motion it stands still, a little turned.
 * - Its face follows the console's language and country (desk-faces.ts: Big Ben for English, the cat clock for
 *   Ukrainian, a Paris dress watch for French, a cuckoo clock for German, a Swiss watch in Switzerland; LEITCH else).
 * - Drawn only in the MXL theme (center-console.ts); runDeskClock() moves the hands and follows the mouse on the
 *   document, so it keeps working after the shell is drawn again.
 */

import { FACE_NAMES, faceOf, faceSvg } from './desk-faces';

/** Where it stands in the console's SVG (Scalable Vector Graphics): the left margin (x 0 … 156) under the HP knob. */
const CLOCK_LEFT = 10, CLOCK_TOP = 262, CLOCK_WIDTH = 136, CLOCK_HEIGHT = 150;
/** The most it turns each way, in degrees. */
const TURN_MAXIMUM = 20;
/** How far in front of the screen the mouse is taken to be, in pixels: smaller turns harder. */
const DEPTH = 260;
/** The ease of the turn, s: about this long to get most of the way. */
const EASE_SECONDS = 0.9;
/** The turn when it stands still (reduced motion, or before the mouse moves). */
const REST = { yaw: 8, pitch: -6 };

/** Gives the SVG of the clock (a foreignObject). */
export function renderDeskClock(): string {
  const face = faceOf(document.documentElement.lang);
  return `<foreignObject class="xtm-desk-clock" x="${CLOCK_LEFT}" y="${CLOCK_TOP}" width="${CLOCK_WIDTH}" height="${CLOCK_HEIGHT}">
    <div xmlns="http://www.w3.org/1999/xhtml" class="dk-stage" title="${FACE_NAMES[face]}: it turns to look at the mouse">
      <div class="dk-box" style="transform: rotateX(${REST.pitch}deg) rotateY(${REST.yaw}deg)">
        <div class="dk-top"></div><div class="dk-left"></div><div class="dk-right"></div><div class="dk-back"></div>
        <div class="dk-front" data-face="${face}">${faceSvg(face)}</div>
      </div>
      <div class="dk-shadow"></div>
    </div>
  </foreignObject>`;
}

/** Moves the hands of every drawn clock to now. */
function paint(): void {
  const clocks = document.querySelectorAll('.xtm-desk-clock');
  if (!clocks.length) return;
  const currentTime = new Date(), seconds = currentTime.getSeconds() + currentTime.getMilliseconds() / 1000, minutes = currentTime.getMinutes() + seconds / 60, hours = (currentTime.getHours() % 12) + minutes / 60;
  const face = faceOf(document.documentElement.lang);
  const swing = Math.sin(2 * Math.PI * seconds);
  // the cuckoo comes out for 4 s on the hour and the half hour
  const cuckoo = currentTime.getMinutes() % 30 === 0 && seconds < 4;
  clocks.forEach((clock) => {
    // the language changed: the face of its country
    const front = clock.querySelector<HTMLElement>('.dk-front');
    if (front && front.dataset.face !== face) {
      front.dataset.face = face;
      front.innerHTML = faceSvg(face);
      clock.querySelector<HTMLElement>('.dk-stage')?.setAttribute('title', `${FACE_NAMES[face]}: it turns to look at the mouse`);
    }
    clock.querySelector('.dk-eyes')?.setAttribute('transform', `translate(${(swing * 2.4).toFixed(2)} 0)`);
    clock.querySelector('.dk-tail')?.setAttribute('transform', `translate(0 32) rotate(${(-swing * 22).toFixed(1)})`);
    clock.querySelector('.dk-pend')?.setAttribute('transform', `translate(0 28) rotate(${(swing * 12).toFixed(1)})`);
    clock.querySelector('.dk-bird')?.setAttribute('transform', cuckoo ? 'translate(0 0) scale(1)' : 'translate(0 0) scale(0)');
    clock.querySelector('.dk-door')?.setAttribute('transform', cuckoo ? 'scale(0.15 1)' : '');
    const date = clock.querySelector('.dk-date');
    if (date && date.textContent !== String(currentTime.getDate())) date.textContent = String(currentTime.getDate());
    clock.querySelector('.dk-h')?.setAttribute('transform', `rotate(${(hours * 30).toFixed(2)})`);
    clock.querySelector('.dk-m')?.setAttribute('transform', `rotate(${(minutes * 6).toFixed(2)})`);
    clock.querySelector('.dk-s')?.setAttribute('transform', `rotate(${(seconds * 6).toFixed(1)})`);
  });
}

const clamp = (degrees: number) => Math.max(-TURN_MAXIMUM, Math.min(TURN_MAXIMUM, degrees));
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

let running = false;

/** Starts the hands (a sweep, 10 times a second) and the turn toward the mouse. Once. */
export function runDeskClock(): void {
  if (running) return;
  running = true;
  paint();
  setInterval(() => { if (!document.hidden) paint(); }, 100);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const now = { ...REST };
  let mouse: { x: number; y: number } | null = null, frame = 0, last = 0;
  // one frame: ease toward the mouse; stops when there (so no frame runs while the mouse rests)
  const step = (time: number) => {
    frame = 0;
    const box = document.querySelector<HTMLElement>('.xtm-desk-clock .dk-box');
    if (!box || !mouse) return;
    const boxRectangle = box.getBoundingClientRect();
    const yaw = clamp(toDegrees(Math.atan2(mouse.x - (boxRectangle.left + boxRectangle.width / 2), DEPTH)));
    const pitch = clamp(toDegrees(Math.atan2((boxRectangle.top + boxRectangle.height / 2) - mouse.y, DEPTH)));
    const deltaSeconds = last ? Math.min(0.1, (time - last) / 1000) : 0.016;
    last = time;
    const easing = 1 - Math.exp(-deltaSeconds / (EASE_SECONDS / 3));
    now.yaw += (yaw - now.yaw) * easing; now.pitch += (pitch - now.pitch) * easing;
    document.querySelectorAll<HTMLElement>('.xtm-desk-clock .dk-box').forEach((boxElement) => { boxElement.style.transform = `rotateX(${now.pitch.toFixed(2)}deg) rotateY(${now.yaw.toFixed(2)}deg)`; });
    if (Math.abs(yaw - now.yaw) + Math.abs(pitch - now.pitch) > 0.05) frame = requestAnimationFrame(step); else last = 0;
  };
  document.addEventListener('pointermove', (pointerEvent) => {
    mouse = { x: pointerEvent.clientX, y: pointerEvent.clientY };
    if (!frame && !document.hidden) frame = requestAnimationFrame(step);
  }, { passive: true });
}
