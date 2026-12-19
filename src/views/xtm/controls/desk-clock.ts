/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tiny LEITCH desk clock in the MXL black margin, under MONITOR and HP (user, 2026-12-19: "this mxl view needs the
 * tiny leitch 3d desktop clock right here. with a blue face"; "the user should be able to sweep the face 10 degrees
 * each direction").
 *
 * - A small box in CSS 3D (front, top, sides) in a foreignObject; the front is a round blue dial with hands and a sweep
 *   second, LEITCH over it.
 * - Drag it left or right to swivel it: at most 10° each way. Double-click puts it straight. The angle is kept in
 *   localStorage (xtm.deskClockYaw).
 * - Drawn only in the MXL theme (center-console.ts); runDeskClock() moves the hands and listens for the drag on the
 *   document, so it keeps working after the shell is drawn again.
 */

/** Where it stands in the console's SVG: the left margin (x 0 … 156) under the HP knob. */
const X = 10, Y = 262, W = 136, H = 150;
/** The most it swivels each way, in degrees. */
const YAW_MAX = 10;
/** Pixels of drag for one degree. */
const PX_PER_DEG = 4;
const KEY = 'xtm.deskClockYaw';

/** The 60 ticks of the dial, the hours longer. */
const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = (i * Math.PI) / 30, h = i % 5 === 0, r1 = h ? 37 : 42;
  return `<line x1="${(Math.sin(a) * r1).toFixed(1)}" y1="${(-Math.cos(a) * r1).toFixed(1)}" x2="${(Math.sin(a) * 45).toFixed(1)}" y2="${(-Math.cos(a) * 45).toFixed(1)}" stroke-width="${h ? 2.2 : 0.9}"/>`;
}).join('');

const clampYaw = (d: number) => Math.max(-YAW_MAX, Math.min(YAW_MAX, d));
const savedYaw = (): number => { const v = Number(localStorage.getItem(KEY)); return Number.isFinite(v) ? clampYaw(v) : 0; };

/** Gives the SVG of the clock (a foreignObject). */
export function renderDeskClock(): string {
  return `<foreignObject class="xtm-desk-clock" x="${X}" y="${Y}" width="${W}" height="${H}">
    <div xmlns="http://www.w3.org/1999/xhtml" class="dk-stage" title="LEITCH clock: drag to swivel (10° each way), double-click to face front">
      <div class="dk-box" style="transform: rotateX(-6deg) rotateY(${savedYaw()}deg)">
        <div class="dk-top"></div><div class="dk-left"></div><div class="dk-right"></div><div class="dk-back"></div>
        <div class="dk-front">
          <svg viewBox="-50 -50 100 100" aria-hidden="true">
            <circle r="49" class="dk-bezel"/><circle r="46.5" class="dk-dial"/>
            <g class="dk-ticks">${TICKS}</g>
            <text class="dk-brand" y="-17">LEITCH</text>
            <line class="dk-h" y1="6" y2="-23"/><line class="dk-m" y1="8" y2="-35"/><line class="dk-s" y1="12" y2="-41"/>
            <circle r="2.6" class="dk-pin"/>
            <ellipse class="dk-glass" cx="-12" cy="-20" rx="26" ry="13" transform="rotate(-28)"/>
          </svg>
        </div>
      </div>
      <div class="dk-shadow"></div>
    </div>
  </foreignObject>`;
}

/** Moves the hands of every drawn clock to now. */
function paint(): void {
  const clocks = document.querySelectorAll('.xtm-desk-clock');
  if (!clocks.length) return;
  const n = new Date(), s = n.getSeconds() + n.getMilliseconds() / 1000, m = n.getMinutes() + s / 60, h = (n.getHours() % 12) + m / 60;
  clocks.forEach((c) => {
    c.querySelector('.dk-h')?.setAttribute('transform', `rotate(${(h * 30).toFixed(2)})`);
    c.querySelector('.dk-m')?.setAttribute('transform', `rotate(${(m * 6).toFixed(2)})`);
    c.querySelector('.dk-s')?.setAttribute('transform', `rotate(${(s * 6).toFixed(1)})`);
  });
}

/** Sets the swivel of every drawn clock and keeps it. */
function setYaw(d: number): void {
  const y = clampYaw(d);
  localStorage.setItem(KEY, y.toFixed(1));
  document.querySelectorAll<HTMLElement>('.xtm-desk-clock .dk-box').forEach((b) => { b.style.transform = `rotateX(-6deg) rotateY(${y}deg)`; });
}

let running = false;

/** Starts the hands (a sweep, 10 times a second) and the drag. Once. */
export function runDeskClock(): void {
  if (running) return;
  running = true;
  paint();
  setInterval(() => { if (!document.hidden) paint(); }, 100);
  let drag: { x: number; yaw: number; id: number } | null = null;
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element | null)?.closest?.('.xtm-desk-clock')) return;
    drag = { x: e.clientX, yaw: savedYaw(), id: e.pointerId };
    document.body.classList.add('dk-dragging');
    e.preventDefault();
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    setYaw(drag.yaw + (e.clientX - drag.x) / PX_PER_DEG);
  });
  const end = () => { drag = null; document.body.classList.remove('dk-dragging'); };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener('dblclick', (e) => { if ((e.target as Element | null)?.closest?.('.xtm-desk-clock')) setYaw(0); });
}
