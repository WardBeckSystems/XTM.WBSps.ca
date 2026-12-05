/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * MXL square meter (meterStyle 'mxl_square', the MediaExchangeLayer.com theme's movement): a square
 * panel meter, MXL blue face with white lettering, its pivot in the bottom-right corner under a raised
 * cover plate with the zero screw, and a 90 deg sweep from horizontal (rest) to vertical (full scale).
 *
 * The same movement and the same law as the centred +-45 deg meters, turned 45 deg (user, 2026-12-04:
 * "same ballistics just rotated 45 degrees"). runtime/needles.ts still writes rotate(angle MX PY) to
 * the needle group; the group around it carries that pivot onto the corner and turns it by TURN.
 * The engravings (VU scale, every PPM standard) are the shared ones, printed about the corner pivot
 * with the same turn, upright, and scaled into the face by K.
 *
 * The housing is drawn in the units of a 920-unit square panel meter (bezel 50, mask 48, face 724)
 * and scaled by G into the console.
 */
import { R, PY } from '../layout/wbs-layout';
import { makePolar, makeArc } from '../lib/svg';
import type { NeedleParts } from '../lib/needle';
import { restAngle } from '../lib/scale-math';
import type { FaceCtx } from '../faces/face-types';
import { renderVuScale } from '../faces/vu/vu-scale';
import { renderPpmFace } from '../faces/ppm/index';

/** The +-45 deg law turned so rest lies horizontal (left) and full scale vertical */
export const TURN = -45;
/** Console units per housing unit: the 920-unit housing is 368 wide, the face 290 */
const G = 0.4;
/** The engraving (scale radius R) scaled to fit the face about the corner pivot */
const K = 0.7;
const SIDE = 920;
/** Housing units: face window and the pivot under the cover plate */
const FACE = { x: 118, y: 115, w: 724, h: 730 };
const PIVOT = { x: 715, y: 735 };
const WHITE = '#ffffff';

export interface MxlSquareGeom {
  /** housing top-left and side, console units */
  ox: number;
  oy: number;
  side: number;
  /** needle pivot (bottom-right corner), console units */
  pivot: [number, number];
  /** the glass window: x y w h r */
  face: [number, number, number, number, number];
  /** engraving scale about the pivot */
  k: number;
}

/** Where the square meter centred on (cx, cy) puts its housing, face and pivot */
export function mxlSquareGeom(cx: number, cy: number): MxlSquareGeom {
  const ox = cx - (SIDE * G) / 2, oy = cy - (SIDE * G) / 2;
  const d = (x: number, y: number): [number, number] => [ox + (x - 20) * G, oy + (y - 20) * G];
  const [fx, fy] = d(FACE.x, FACE.y);
  return { ox, oy, side: SIDE * G, pivot: d(PIVOT.x, PIVOT.y), face: [fx, fy, FACE.w * G, FACE.h * G, 6 * G], k: K };
}

/** Flat pointer pointing up from (px, py): a broad body, a short step, a fine tip on the tick ends */
function squareNeedle(px: number, py: number, len: number, fill: string, line: string): NeedleParts {
  const tip = len * 0.13, step = len * 0.03;
  const yb = py - (len - tip - step), ys = py - (len - tip), yt = py - len;
  const pts = (dx: number) =>
    `${px - 4.6 + dx},${py} ${px + 4.6 + dx},${py} ${px + 3.8 + dx},${yb} ${px + 1.5 + dx},${ys} ${px + 1.1 + dx},${yt} ${px - 1.1 + dx},${yt} ${px - 1.5 + dx},${ys} ${px - 3.8 + dx},${yb}`;
  return {
    shadow: `<polygon points="${pts(3)}" transform="translate(0 4)" fill="rgba(0,0,0,0.38)"/>`,
    body: `<polygon points="${pts(0)}" fill="${fill}"/>
          <line x1="${px}" y1="${py}" x2="${px}" y2="${ys}" stroke="${line}" stroke-width="1.2"/>`
  };
}

/** Bezel, sloped mask and the MXL blue face, in housing units */
function housingBack(id: number, isPowered: boolean, kind: 'vu' | 'ppm'): string {
  const face = isPowered ? ['#2654b4', '#1b3f95', '#142f72'] : ['#1d418f', '#163479', '#10275a'];
  return `
      <defs>
        <linearGradient id="mxsq_bt${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#383c42"/><stop offset="1" stop-color="#17191c"/></linearGradient>
        <linearGradient id="mxsq_bb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141619"/><stop offset="1" stop-color="#2a2d32"/></linearGradient>
        <linearGradient id="mxsq_bl${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3035"/><stop offset="1" stop-color="#16181b"/></linearGradient>
        <linearGradient id="mxsq_br${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16181b"/><stop offset="1" stop-color="#2f3338"/></linearGradient>
        <linearGradient id="mxsq_mt${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#091538"/><stop offset="1" stop-color="#11265f"/></linearGradient>
        <linearGradient id="mxsq_ml${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a173c"/><stop offset="1" stop-color="#12285f"/></linearGradient>
        <linearGradient id="mxsq_mr${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#18347a"/><stop offset="1" stop-color="#22428f"/></linearGradient>
        <linearGradient id="mxsq_mb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a377e"/><stop offset="1" stop-color="#244594"/></linearGradient>
        <radialGradient id="mxsq_face${id}" cx="50%" cy="48%" r="60%"><stop offset="0" stop-color="${face[0]}"/><stop offset="0.75" stop-color="${face[1]}"/><stop offset="1" stop-color="${face[2]}"/></radialGradient>
        <linearGradient id="mxsq_plate${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24479a"/><stop offset="0.6" stop-color="#1a3a84"/><stop offset="1" stop-color="#122c68"/></linearGradient>
        <linearGradient id="mxsq_glass${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.85" stop-color="#fff" stop-opacity="0.03"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
      </defs>
      <rect x="20" y="20" width="920" height="920" rx="14" fill="#181a1d"/>
      <polygon points="20,20 940,20 890,70 70,70" fill="url(#mxsq_bt${id})"/>
      <polygon points="20,940 940,940 890,890 70,890" fill="url(#mxsq_bb${id})"/>
      <polygon points="20,20 70,70 70,890 20,940" fill="url(#mxsq_bl${id})"/>
      <polygon points="940,20 890,70 890,890 940,940" fill="url(#mxsq_br${id})"/>
      <rect x="21" y="21" width="918" height="918" rx="13" fill="none" stroke="#454a52" stroke-width="2"/>
      <rect x="70" y="70" width="820" height="820" rx="4" fill="#13306f"/>
      <polygon points="70,70 890,70 842,115 118,115" fill="url(#mxsq_mt${id})"/>
      <polygon points="70,70 118,115 118,845 70,890" fill="url(#mxsq_ml${id})"/>
      <polygon points="890,70 842,115 842,845 890,890" fill="url(#mxsq_mr${id})"/>
      <polygon points="70,890 118,845 842,845 890,890" fill="url(#mxsq_mb${id})"/>
      <rect class="mxl-sq-face" x="118" y="115" width="724" height="730" rx="6" fill="url(#mxsq_face${id})"/>
      <path d="M118,115 H842 V136 H138 V845 H118 Z" fill="#000" opacity="0.16"/>
      <path d="M118,115 H842 V124 H126 V845 H118 Z" fill="#000" opacity="0.22"/>
      <text x="176" y="290" font-size="68" font-weight="700" letter-spacing="1" fill="${WHITE}" font-family="'DIN Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif">${kind === 'vu' ? 'VU' : 'PPM'}</text>
      <g transform="translate(152 795)" stroke="${WHITE}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
        <path d="M4,22 V10 A6,6 0 0 1 16,10 V22"/><rect x="7.5" y="13" width="5" height="9" stroke-width="1.4"/>
        <g transform="translate(30 0)"><path d="M2,8 Q8,15 2,22"/><path d="M22,8 Q16,15 22,22"/><circle cx="12" cy="15" r="6.5"/></g>
        <path d="M62,15 Q66,9 70,15 T78,15" stroke-width="2"/>
        <g transform="translate(92 0)"><line x1="2" y1="22" x2="18" y2="22" stroke-width="2"/><line x1="10" y1="6" x2="10" y2="22" stroke-width="2"/></g>
      </g>
      <g class="xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;" transform="translate(497 791)">
        <title>Click to cycle meter styles | Ctrl+Alt+Click for Dual Meter mode</title>
        <rect x="0" y="0" width="82" height="31" rx="3" fill="${WHITE}"/>
        <text x="41" y="23.5" text-anchor="middle" fill="#1b3f95" font-family="Arial, Helvetica, sans-serif" font-style="italic" font-weight="900" font-size="22" letter-spacing="1">MXL</text>
      </g>`;
}

/** The raised cover plate over the pivot, its zero screw, then the glass, in housing units */
function housingFront(id: number): string {
  return `
      <path d="M605,845 V730 Q605,672 663,672 H732 V642 H842 V845 Z" fill="url(#mxsq_plate${id})" stroke="#0c1f4d" stroke-width="1.5"/>
      <path d="M607,843 V730 Q607,674 663,674 H734 V644 H840" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.35"/>
      <g transform="translate(756 756)">
        <circle r="35" fill="#16316f" stroke="#0c1f4d" stroke-width="1.5"/>
        <circle r="31" fill="#23262b" stroke="#111315" stroke-width="2"/>
        <circle r="27" fill="none" stroke="#3c4047" stroke-width="2"/>
        <g transform="rotate(42)"><rect x="-28" y="-4.5" width="56" height="9" rx="1.5" fill="#0f1012"/><line x1="-26" y1="4.5" x2="26" y2="4.5" stroke="#484d55" stroke-width="1.2"/></g>
      </g>
      <rect x="118" y="115" width="724" height="730" rx="6" fill="url(#mxsq_glass${id})" pointer-events="none"/>
      <rect x="118" y="115" width="724" height="730" rx="6" fill="none" stroke="#0a1a44" stroke-width="2" pointer-events="none"/>`;
}

/** The whole square meter: same ids and classes as the round-window shell (xtm_needle_N, xt-scale) */
export function renderMxlSquareMeter(id: number, cx: number, cy: number, kind: 'vu' | 'ppm', isPowered: boolean,
                                     isBlackPpm: boolean, ppmStandard: string): string {
  const g = mxlSquareGeom(cx, cy);
  const [qx, qy] = g.pivot;
  const [fx, fy, fw, fh, fr] = g.face;
  const isPpm = kind === 'ppm' || isBlackPpm;
  const P = makePolar(qx, qy, TURN);
  const ctx: FaceCtx = { P, arc: makeArc(P), ink: WHITE, isFisam: false, isSifam: false, x0: fx, y0: fy };
  const housing = `translate(${g.ox.toFixed(1)} ${g.oy.toFixed(1)}) scale(${G}) translate(-20 -20)`;
  const engraving = `translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${K}) translate(${(-qx).toFixed(1)} ${(-qy).toFixed(1)})`;
  // the needle's own frame: its runtime pivot (cx, PY) onto the corner, scaled with the engraving, turned
  const movement = `translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${K}) rotate(${TURN}) translate(${-cx} ${-PY})`;
  const rest = restAngle(false);

  let s = `<g id="xtm_meter_group_${id}" class="xtm-meter-group xtm-meter-${id} meter-style-mxl_square" data-turn="${TURN}">
    <clipPath id="xmc${id}"><rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="${fr}"/></clipPath>
    <g transform="${housing}">${housingBack(id, isPowered, kind)}</g>`;

  s += `<g class="xt-scale" data-ink="${WHITE}" transform="${engraving}">`;
  s += isPpm ? renderPpmFace(ctx, ppmStandard, isBlackPpm) : renderVuScale(ctx);
  s += `</g>`;

  const needle = isPpm ? squareNeedle(cx, PY, R + 22, '#ffd600', '#fffbe6') : squareNeedle(cx, PY, R + 22, '#f4f7ff', '#9fb6e6');
  s += `<g clip-path="url(#xmc${id})" pointer-events="none"><g transform="${movement}">
      <g id="xtm_needle_${id}" transform="rotate(${rest} ${cx} ${PY})">${needle.shadow}${needle.body}</g>`;
  // Green needle on the VU meters: this channel as a percentage of the stronger one (runtime/needles.ts)
  if (kind === 'vu' && !isBlackPpm) {
    s += `<g id="xtm_phase_needle_${id}" class="xtm-phase-needle" transform="rotate(${rest} ${cx} ${PY})">
        <title>This channel as a percentage of the stronger one (the stronger reads 100)</title>
        <line x1="${cx}" y1="${PY}" x2="${cx}" y2="${PY - (R - 46)}" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round"/>
      </g>`;
  }
  s += `</g></g>`;

  s += `<g transform="${housing}" pointer-events="none">${housingFront(id)}</g>`;
  s += `</g>`;
  return s;
}
