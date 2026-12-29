/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL (Media eXchange Layer) meter (meterStyle 'mxl_square', the movement of the MediaExchangeLayer.com theme), in one of the housings
 * of mxl-variants.ts (a click on the MXL logo selects the next one). The quadrants (F96A, F72B) are a square panel
 * meter: an MXL blue face with white lettering, the pivot in the bottom-right corner below a raised cover plate with
 * the zero screw, and a 90° sweep from horizontal (rest) to vertical (full scale).
 *
 * - The movement and the law are those of the centred ±45° meters, turned by 45° (user, 2026-12-04:
 *   "same ballistics just rotated 45 degrees").
 * - runtime/needles.ts still writes `rotate(angle centreLeft PIVOT_TOP)` to the needle group. The group around it moves that pivot
 *   onto the corner and turns it by TURN.
 * - The engravings (the VU (Volume Unit) scale, each PPM (Peak Programme Meter) standard) are the shared ones. They are printed around the corner pivot
 *   with the same turn, upright, and scaled into the face by K.
 * - The housing is drawn in the units of a 920-unit square panel meter (bezel 50, mask 48, face 724) and scaled by G
 *   into the console.
 *
 * Why: the MXL theme uses panel meters in place of the dial movements. The housing parts are exported, so that
 * the COS φ and Lissajous meters of the Phase repository use the same housing.
 * Used by: views/xtm/meter/meter-shell.ts, app.ts, and the faces of Phase (mxl-phase.ts, mxl-lissajous.ts).
 */
import { SCALE_RADIUS, PIVOT_TOP } from '../layout/wbs-layout';
import { makePolar } from '../lib/svg';
import type { NeedleParts } from '../lib/needle';
import { restAngle } from '../lib/scale-math';
import type { PolarFunction, ArcFunction } from '../lib/svg';
import { mxlVariant, mxlGain, type MxlVariant } from './mxl-variants';
import type { FaceContext } from '../faces/face-types';
import { pickNeedle, squareNeedle } from './needle-pick';
import { zeroScrewAttributes, zeroScrewTitle, zeroSlotOpen } from './zero-adjust';
import { renderVuScale } from '../../../../SUB MODULE - VU.WBSps.ca/web/faces/vu-scale';
import { renderPpmFace } from '../../../../SUB MODULE - PPM.WBSps.ca/web/faces/index';

/** The turn of the ±45° law, so that rest is horizontal (left) and full scale is vertical (the quadrants). */
export const TURN = -45;
/** The side of the housing drawing, in housing units. */
const SIDE = 920;
/**
 * The console units for each housing unit at full size: the 920-unit quadrant housing is 396 wide, the full height
 * of the unit (user, 2026-12-05: "make the meters a bit bigger", from 368).
 */
const UNITS_PER_HOUSING_UNIT = 0.43;
/** The side of a full-size housing, in console units. VU, PPM, PHASE and LISSAJOUS all use it. */
export const MXL_FULL = SIDE * UNITS_PER_HOUSING_UNIT;
/** The scale of the quadrant engraving (scale radius R), so that it fits the face around the corner pivot. */
const ENGRAVING_SCALE = 0.7;
/** In housing units: the face window, and the pivot below the cover plate. */
const FACE = { x: 118, y: 115, w: 724, h: 730 };
const PIVOT = { x: 715, y: 735 };
/** The ink of the lettering. */
const WHITE = '#ffffff';
/** Round and DIN: the scale radius as a part of the housing side (75 / 210 on the contact sheet). */
const CENTRE_SCALE = 0.3;
/**
 * DIN: the face is as wide as the quadrant window, in the same bezel and sloped blue frame (user, 2026-12-05:
 * "the vu and ppm have an inner frame missing in the phase and lissajous").
 */
const DIN_FACE = 724;
/** Bend: the offset of the pivot to the right (or left) and down from the centre of the dial, as a part of the housing side. */
const BEND = 0.24;

/** Gives the middle of the glass (the centre of a round dial; not the pivot of a bend). Why: the clip and the Phase faces centre on it. */
export function faceCentre(geometry: MxlSquareGeometry): [number, number] {
  const [faceLeft, faceTop, faceWidth, faceHeight] = geometry.face;
  return [faceLeft + faceWidth / 2, faceTop + faceHeight / 2];
}

/**
 * Gives the button name of a caption, or null. The caption is a key: VU selects the next sweep of the centred meters,
 * PPM the next PPM standard, PHASE (COS φ) the next range. The others (LISSAJOUS) are plain lettering.
 * Why: the view handles the click by the button name.
 */
export function captionKey(caption: string): string | null {
  return caption === 'PPM' ? 'MXL_PPM' : caption === 'VU' ? 'MXL_SWEEP' : caption === 'PHASE' ? 'MXL_COS' : null;
}
/** The tooltip of each caption key. */
const CAPTION_TITLE: Record<string, string> = {
  MXL_SWEEP: 'Click: the next sweep of the round and DIN meters (their own, 90, 120, 270 deg)',
  MXL_PPM: 'Click: the next PPM standard and its scale',
  MXL_COS: 'Click: COS φ over −1 … 1 … −1, or .5 LEAD … 1 … .5 LAG'
};
/** Gives a caption. When it is a key, a click on it selects the next scale option of its meter. */
function captionText(left: number, top: number, size: number, caption: string, anchor: string, extra = '', ink = WHITE): string {
  const key = captionKey(caption);
  if (!key) return `<text x="${left.toFixed(1)}" y="${top.toFixed(1)}" font-size="${size.toFixed(1)}" font-weight="800" text-anchor="${anchor}" fill="${ink}" font-family="'DIN Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif"${extra}>${caption}</text>`;
  return `<text class="xtm-btn mxl-caption" data-btn="${key}" style="cursor: pointer;" x="${left.toFixed(1)}" y="${top.toFixed(1)}" font-size="${size.toFixed(1)}" font-weight="800" text-anchor="${anchor}" fill="${ink}" font-family="'DIN Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif"${extra}><title>${CAPTION_TITLE[key]}</title>${caption}</text>`;
}

/** The geometry of one MXL meter in its housing. Why: the meter, the Phase faces and app.ts place their parts with it. */
export interface MxlSquareGeometry {
  /** The top-left corner and the side of the housing, in console units. */
  ox: number;
  oy: number;
  side: number;
  /** The needle pivot, in console units. */
  pivot: [number, number];
  /** The glass window: x y w h r (a round window: its bounding square, r = w / 2). */
  face: [number, number, number, number, number];
  /** The scale of the engraving around the pivot. */
  k: number;
  /** The turn of the movement and its gain on the ±45° law. */
  turn: number;
  gain: number;
  variant: MxlVariant;
}

/** Gives where the MXL meter centred on (`centreLeft`, `centreTop`) puts its housing, face and pivot, in the current housing. */
export function mxlSquareGeometry(centreLeft: number, centreTop: number, variant: MxlVariant = mxlVariant(), full = SIDE * UNITS_PER_HOUSING_UNIT): MxlSquareGeometry {
  const side = full * variant.size;
  const housingLeft = centreLeft - side / 2, housingTop = centreTop - side / 2;
  const gain = mxlGain(variant);
  // The corner movements turn the law onto the corner: it bends left from the bottom right, or right from the bottom left.
  const turn = variant.right ? -TURN : TURN;
  if (variant.housing === 'quad') {
    const unitScale = (side / SIDE);
    const toConsole = (left: number, top: number): [number, number] => [housingLeft + (left - 20) * unitScale, housingTop + (top - 20) * unitScale];
    const [faceLeft, faceTop] = toConsole(FACE.x, FACE.y);
    return { ox: housingLeft, oy: housingTop, side, pivot: toConsole(variant.right ? 960 - PIVOT.x : PIVOT.x, PIVOT.y), face: [faceLeft, faceTop, FACE.w * unitScale, FACE.h * unitScale, 6 * unitScale], k: (ENGRAVING_SCALE * side) / (SIDE * UNITS_PER_HOUSING_UNIT), turn, gain, variant: variant };
  }
  if (variant.housing === 'bend') {
    // A round dial, with its pivot low on one side and the scale a quarter circle above it.
    const dialWidth = side * 0.79;
    const face: [number, number, number, number, number] = [centreLeft - dialWidth / 2, centreTop - dialWidth / 2, dialWidth, dialWidth, dialWidth / 2];
    return { ox: housingLeft, oy: housingTop, side, pivot: [centreLeft + (variant.right ? -1 : 1) * BEND * side, centreTop + BEND * side], face, k: (0.4 * side) / SCALE_RADIUS, turn, gain, variant: variant };
  }
  // Round: a dial of 0.79 of the side in a black square bezel. DIN: a square face of 0.787 of it. The pivot is in the middle.
  const faceSide = side * (variant.housing === 'round' ? 0.79 : DIN_FACE / SIDE);
  const face: [number, number, number, number, number] = [centreLeft - faceSide / 2, centreTop - faceSide / 2, faceSide, faceSide, variant.housing === 'round' ? faceSide / 2 : 2];
  return { ox: housingLeft, oy: housingTop, side, pivot: [centreLeft, centreTop], face, k: (CENTRE_SCALE * side) / SCALE_RADIUS, turn: 0, gain, variant: variant };
}

/**
 * The trim of the housing (the sloped mask, the cover plate, the zero screw's ring, the face's edge) in the theme:
 * MXL blue in the MXL theme, black in a dark theme, white in a light one (user, 2026-12-13: "the blue bezel should
 * follow the theme... I would go with black for dark and white for others"). Each MXL blue of the trim maps to its
 * shade; the face (faceStops) is the lamp's and stays.
 */
const TRIM: Record<'dark' | 'light', Record<string, string>> = {
  dark: {
    '#091538': '#0b0c0e', '#11265f': '#1d1f23', '#0a173c': '#0d0e10', '#12285f': '#1f2125', '#18347a': '#24272c', '#22428f': '#2e3137',
    '#1a377e': '#25282d', '#244594': '#30333a', '#13306f': '#16181b', '#24479a': '#34373d', '#1a3a84': '#26292e', '#122c68': '#1a1c20',
    '#0c1f4d': '#08090a', '#16316f': '#1a1c1f', '#0a1a44': '#060708',
  },
  light: {
    '#091538': '#b9bab5', '#11265f': '#d6d7d2', '#0a173c': '#bdbeb9', '#12285f': '#d9dad5', '#18347a': '#e6e7e2', '#22428f': '#f3f3ef',
    '#1a377e': '#e8e9e4', '#244594': '#f6f6f2', '#13306f': '#dcdcd7', '#24479a': '#fafaf7', '#1a3a84': '#ecece7', '#122c68': '#d8d8d3',
    '#0c1f4d': '#8f908b', '#16316f': '#e2e2dd', '#0a1a44': '#7d7e79',
    // the black bezel around the mask, white too (user, 2026-12-13: "there also seems to be a black mask there as well")
    '#181a1d': '#d4d5d0', '#383c42': '#f4f4f0', '#17191c': '#c6c7c2', '#141619': '#bfc0bb', '#2a2d32': '#e0e1dc',
    '#2c3035': '#eaeae6', '#16181b': '#c9cac5', '#2f3338': '#e4e5e0', '#454a52': '#a9aaa5', '#1c1d1f': '#d4d5d0',
    '#0e0e10': '#9d9e99', '#2c2d30': '#c3c4bf',
  },
};
/** Gives the trim of the theme: null in MXL (its blue), else dark or light. */
function trimOf(): Record<string, string> | null {
  const bodyClasses = typeof document !== 'undefined' ? document.body?.classList : undefined;
  if (!bodyClasses || bodyClasses.contains('theme-mxl')) return null;
  const light = bodyClasses.contains('theme-wbs-ca') || bodyClasses.contains('theme-wbs-uk') || (bodyClasses.contains('theme-mccurdy') && !bodyClasses.contains('theme-mccurdy-dark'));
  return TRIM[light ? 'light' : 'dark'];
}
/** Puts the theme's trim on a drawing of the housing. */
function trimmed(svg: string): string {
  const trim = trimOf();
  return trim ? svg.replace(/#[0-9a-f]{6}\b/gi, (colour) => trim[colour.toLowerCase()] ?? colour) : svg;
}

/**
 * The face of an MXL meter when it is not the MXL blue: the fill and the ink of the picked lamp or dial
 * (dial-palette.ts), and whether a filament lamp glows over it. Null: the MXL blue face.
 * Why: the MXL blue is a setting like any lamp (user, 2026-12-13: "this is not golden honey").
 */
export interface FaceLook { fill: string; ink: string; bloom: boolean }

/** Gives the gradient stops of the MXL blue face. The PPM has a darker navy than the VU and COS φ. */
function faceStops(isPowered: boolean, caption: string): string[] {
  // The PPM is darker (user, 2026-12-05: "ppm can be darker").
  if (caption === 'PPM') return isPowered ? ['#0f265a', '#0a1b44', '#061230'] : ['#0b1d46', '#081638', '#050e26'];
  return isPowered ? ['#2654b4', '#1b3f95', '#142f72'] : ['#1d418f', '#163479', '#10275a'];
}

/**
 * Gives the black sloped bezel and the blue sloped frame (mask) in it, around a face window from 118 to 842 across
 * and from top to bot down, with their gradients, in 920-unit housing units (the quadrants and the DIN square).
 */
function bezelAndFrame(id: number, top: number, bot: number): string {
  return `<defs>
        <linearGradient id="mxsq_bt${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#383c42"/><stop offset="1" stop-color="#17191c"/></linearGradient>
        <linearGradient id="mxsq_bb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141619"/><stop offset="1" stop-color="#2a2d32"/></linearGradient>
        <linearGradient id="mxsq_bl${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3035"/><stop offset="1" stop-color="#16181b"/></linearGradient>
        <linearGradient id="mxsq_br${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16181b"/><stop offset="1" stop-color="#2f3338"/></linearGradient>
        <linearGradient id="mxsq_mt${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#091538"/><stop offset="1" stop-color="#11265f"/></linearGradient>
        <linearGradient id="mxsq_ml${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a173c"/><stop offset="1" stop-color="#12285f"/></linearGradient>
        <linearGradient id="mxsq_mr${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#18347a"/><stop offset="1" stop-color="#22428f"/></linearGradient>
        <linearGradient id="mxsq_mb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a377e"/><stop offset="1" stop-color="#244594"/></linearGradient>
      </defs>
      <rect x="20" y="20" width="920" height="920" rx="14" fill="#181a1d"/>
      <polygon points="20,20 940,20 890,70 70,70" fill="url(#mxsq_bt${id})"/>
      <polygon points="20,940 940,940 890,890 70,890" fill="url(#mxsq_bb${id})"/>
      <polygon points="20,20 70,70 70,890 20,940" fill="url(#mxsq_bl${id})"/>
      <polygon points="940,20 890,70 890,890 940,940" fill="url(#mxsq_br${id})"/>
      <rect x="21" y="21" width="918" height="918" rx="13" fill="none" stroke="#454a52" stroke-width="2"/>
      <rect x="70" y="70" width="820" height="820" rx="4" fill="#13306f"/>
      <polygon points="70,70 890,70 842,${top} 118,${top}" fill="url(#mxsq_mt${id})"/>
      <polygon points="70,70 118,${top} 118,${bot} 70,890" fill="url(#mxsq_ml${id})"/>
      <polygon points="890,70 842,${top} 842,${bot} 890,890" fill="url(#mxsq_mr${id})"/>
      <polygon points="70,890 118,${bot} 842,${bot} 890,890" fill="url(#mxsq_mb${id})"/>`;
}

/** Gives the bezel, the sloped mask and the MXL blue face of a quadrant, in housing units. Why: the layer below the scale. */
export function housingBack(id: number, isPowered: boolean, caption: string, right = false, look: FaceLook | null = null): string {
  const face = faceStops(isPowered, caption);
  const ink = look?.ink ?? WHITE;
  return `
      <defs>
        <radialGradient id="mxsq_face${id}" cx="50%" cy="48%" r="60%"><stop offset="0" stop-color="${face[0]}"/><stop offset="0.75" stop-color="${face[1]}"/><stop offset="1" stop-color="${face[2]}"/></radialGradient>
        <linearGradient id="mxsq_plate${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24479a"/><stop offset="0.6" stop-color="#1a3a84"/><stop offset="1" stop-color="#122c68"/></linearGradient>
        <linearGradient id="mxsq_glass${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.85" stop-color="#fff" stop-opacity="0.03"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
      </defs>
      ${bezelAndFrame(id, 115, 845)}
      <rect class="mxl-sq-face" x="118" y="115" width="724" height="730" rx="6" fill="${look?.fill ?? `url(#mxsq_face${id})`}"/>
      <path d="M118,115 H842 V136 H138 V845 H118 Z" fill="#000" opacity="0.16"/>
      <path d="M118,115 H842 V124 H126 V845 H118 Z" fill="#000" opacity="0.22"/>
      ${captionText(right ? 784 : 176, 290, 68, caption, right ? 'end' : 'start', ' letter-spacing="1"', ink)}
      <g class="xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;" transform="translate(${right ? 381 : 497} 791)">
        <title>Click to cycle meter styles | Ctrl+Alt+Click for Dual Meter mode</title>
        <rect x="0" y="0" width="82" height="31" rx="3" fill="${WHITE}"/>
        <text x="41" y="23.5" text-anchor="middle" fill="#1b3f95" font-family="Arial, Helvetica, sans-serif" font-style="italic" font-weight="900" font-size="22" letter-spacing="1">MXL</text>
      </g>`;
}

/**
 * Gives the raised cover plate of a quadrant over the pivot with its zero screw (F72B), or a flush zero screw on the
 * pivot (F96A), then the glass, in housing units. The screw is the meter's zero adjust (zero-adjust.ts): it takes the
 * pointer although the housing's front takes none. Why: the layer above the needle.
 */
export function housingFront(id: number, cover: boolean, right = false): string {
  const plate = cover ? `<g${right ? ' transform="translate(960 0) scale(-1 1)"' : ''}>
      <path d="M605,845 V730 Q605,672 663,672 H732 V642 H842 V845 Z" fill="url(#mxsq_plate${id})" stroke="#0c1f4d" stroke-width="1.5"/>
      <path d="M607,843 V730 Q607,674 663,674 H734 V644 H840" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.35"/></g>` : '';
  const mirrorLeft = (left: number) => (right ? 960 - left : left);
  const screw = cover ? { x: mirrorLeft(756), y: 756, r: 35 } : { x: mirrorLeft(PIVOT.x), y: PIVOT.y, r: 30 };
  return `${plate}
      <g transform="translate(${screw.x} ${screw.y}) scale(${screw.r / 35})">
        <circle r="35" fill="#16316f" stroke="#0c1f4d" stroke-width="1.5"/>
        <g${zeroScrewAttributes(id)}>${zeroScrewTitle(id)}
          <circle r="31" fill="#23262b" stroke="#111315" stroke-width="2"/>
          <circle r="27" fill="none" stroke="#3c4047" stroke-width="2"/>
          ${zeroSlotOpen(id, 42)}<rect x="-28" y="-4.5" width="56" height="9" rx="1.5" fill="#0f1012"/><line x1="-26" y1="4.5" x2="26" y2="4.5" stroke="#484d55" stroke-width="1.2"/></g>
        </g>
      </g>
      <rect x="118" y="115" width="724" height="730" rx="6" fill="url(#mxsq_glass${id})" pointer-events="none"/>
      <rect x="118" y="115" width="724" height="730" rx="6" fill="none" stroke="#0a1a44" stroke-width="2" pointer-events="none"/>`;
}

/**
 * Gives the back of a round, bend or DIN housing (L120 / L96 / L80 and F96 / F72 on the contact sheet), in console
 * units: a black square bezel (round: corner screws and a dark ring around the dial), the MXL blue face, the caption
 * and the MXL logo below the pivot where the sweep leaves space. Why: the layer below the scale.
 */
export function centreHousingBack(id: number, geometry: MxlSquareGeometry, isPowered: boolean, caption: string, logo: boolean, look: FaceLook | null = null): string {
  const ink = look?.ink ?? WHITE;
  const faceFill = look?.fill ?? `url(#mxsq_face${id})`;
  const { ox: housingLeft, oy: housingTop, side: housingSide } = geometry;
  const [faceLeft, faceTop, faceWidth] = geometry.face;
  const [pivotLeft, pivotTop] = geometry.pivot;
  const [centreLeft, centreTop] = faceCentre(geometry);
  const bend = geometry.variant.housing === 'bend';
  const round = geometry.variant.housing === 'round' || bend;
  const face = faceStops(isPowered, caption);
  const sheetUnit = housingSide / 210; // the sheet's units
  let housingMarkup = `
      <defs>
        <radialGradient id="mxsq_face${id}" cx="50%" cy="48%" r="60%"><stop offset="0" stop-color="${face[0]}"/><stop offset="0.75" stop-color="${face[1]}"/><stop offset="1" stop-color="${face[2]}"/></radialGradient>
        <linearGradient id="mxsq_glass${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.85" stop-color="#fff" stop-opacity="0.03"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
      </defs>
      ${round ? `<rect x="${housingLeft}" y="${housingTop}" width="${housingSide}" height="${housingSide}" rx="${16 * sheetUnit}" fill="#1c1d1f" stroke="#0e0e10" stroke-width="${1.5 * sheetUnit}"/>
      <rect x="${housingLeft + 4 * sheetUnit}" y="${housingTop + 4 * sheetUnit}" width="${housingSide - 8 * sheetUnit}" height="${housingSide - 8 * sheetUnit}" rx="${13 * sheetUnit}" fill="none" stroke="#454a52" stroke-width="${sheetUnit}"/>`
        : `<g transform="translate(${housingLeft} ${housingTop}) scale(${housingSide / SIDE}) translate(-20 -20)">${bezelAndFrame(id, 118, 842)}</g>`}`;
  if (round) {
    for (const [horizontalSign, verticalSign] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const screwLeft = centreLeft + horizontalSign * 87 * sheetUnit, screwTop = centreTop + verticalSign * 87 * sheetUnit;
      housingMarkup += `<circle cx="${screwLeft}" cy="${screwTop}" r="${6 * sheetUnit}" fill="#333" stroke="#111" stroke-width="${0.8 * sheetUnit}"/>
        <line x1="${screwLeft - 3 * sheetUnit}" y1="${screwTop}" x2="${screwLeft + 3 * sheetUnit}" y2="${screwTop}" stroke="#666" stroke-width="${sheetUnit}"/>`;
    }
    housingMarkup += `<circle cx="${centreLeft}" cy="${centreTop}" r="${faceWidth / 2 + 5 * sheetUnit}" fill="#2c2d30"/>
      <circle class="mxl-sq-face" cx="${centreLeft}" cy="${centreTop}" r="${faceWidth / 2}" fill="${faceFill}" stroke="#0a1a44" stroke-width="${1.2 * sheetUnit}"/>`;
  } else {
    housingMarkup += `<rect class="mxl-sq-face" x="${faceLeft}" y="${faceTop}" width="${faceWidth}" height="${faceWidth}" fill="${faceFill}" stroke="#0a1a44" stroke-width="${1.2 * sheetUnit}"/>`;
  }
  // Below the pivot: the caption, then the logo (in the open bottom of the sweep). A bend: the caption in the far top
  // corner of the dial, the logo below the rest line of the pivot.
  const side = geometry.variant.right ? 1 : -1;
  const logoWidth = 34 * sheetUnit, logoHeight = 13 * sheetUnit;
  const logoTop = pivotTop + (round ? 52 : 58) * sheetUnit;
  // No logo (the LISSAJOUS): its caption is lower, at the height of the MXL logo of PHASE (user, 2026-12-05).
  housingMarkup += bend ? captionText(centreLeft + side * 0.16 * housingSide, centreTop - 0.1 * housingSide, 15 * sheetUnit, caption, 'middle', '', ink)
    : logo ? captionText(pivotLeft, pivotTop + 44 * sheetUnit, 15 * sheetUnit, caption, 'middle', '', ink)
    : captionText(pivotLeft, logoTop + logoHeight / 2, 15 * sheetUnit, caption, 'middle', ' dominant-baseline="central"', ink);
  if (logo) {
    const [logoPlaceLeft, logoPlaceTop] = bend ? [centreLeft - side * 0.02 * housingSide - logoWidth / 2, pivotTop + 0.035 * housingSide] : [pivotLeft - logoWidth / 2, logoTop];
    housingMarkup += `<g class="xtm-btn dial-logo-interactive" data-btn="CYCLE_STYLE" style="cursor: pointer;" transform="translate(${logoPlaceLeft} ${logoPlaceTop})">
        <title>Click: the next MXL meter housing | Ctrl+Alt+Click for Dual Meter mode</title>
        <rect x="0" y="0" width="${logoWidth}" height="${logoHeight}" rx="${1.2 * sheetUnit}" fill="${WHITE}"/>
        <text x="${logoWidth / 2}" y="${logoHeight * 0.76}" text-anchor="middle" fill="#1b3f95" font-family="Arial, Helvetica, sans-serif" font-style="italic" font-weight="900" font-size="${9.2 * sheetUnit}" letter-spacing="${0.4 * sheetUnit}">MXL</text>
      </g>`;
  }
  return housingMarkup;
}

/** Gives the zero screw of the pivot and the glass, above the needle (round, bend and DIN). screw false: the glass only (no movement). */
export function centreHousingFront(id: number, geometry: MxlSquareGeometry, screw = true): string {
  const [pivotLeft, pivotTop] = geometry.pivot;
  const [faceCentreLeft, faceCentreTop] = faceCentre(geometry);
  const [faceLeft, faceTop, faceWidth] = geometry.face;
  const sheetUnit = geometry.side / 210;
  const round = geometry.variant.housing === 'round' || geometry.variant.housing === 'bend';
  const dome = round ? `<circle cx="${pivotLeft}" cy="${pivotTop}" r="${22 * sheetUnit}" fill="#e2e2df" opacity="0.18" stroke="#9fb6e6" stroke-width="${sheetUnit}"/>` : '';
  const glass = round ? `<circle cx="${faceCentreLeft}" cy="${faceCentreTop}" r="${faceWidth / 2}" fill="url(#mxsq_glass${id})" pointer-events="none"/>`
    : `<rect x="${faceLeft}" y="${faceTop}" width="${faceWidth}" height="${faceWidth}" fill="url(#mxsq_glass${id})" pointer-events="none"/>`;
  if (!screw) return glass;
  // The pivot's screw is the meter's zero adjust (zero-adjust.ts): its slot turns with the trim.
  return `${dome}
      <g transform="translate(${pivotLeft} ${pivotTop})"><g${zeroScrewAttributes(id)}>${zeroScrewTitle(id)}
        <circle r="${(round ? 11 : 14) * sheetUnit}" fill="#252525" stroke="#555" stroke-width="${1.2 * sheetUnit}"/>
        ${zeroSlotOpen(id, 0)}<line x1="${-7 * sheetUnit}" y1="0" x2="${7 * sheetUnit}" y2="0" stroke="#777" stroke-width="${1.2 * sheetUnit}"/></g>
      </g></g>
      ${glass}`;
}

/** Gives the transform that puts the 920-unit drawing of a quadrant housing onto the console. */
export function mxlHousingTransform(geometry: MxlSquareGeometry): string {
  return `translate(${geometry.ox.toFixed(1)} ${geometry.oy.toFixed(1)}) scale(${(geometry.side / SIDE).toFixed(4)}) translate(-20 -20)`;
}

/**
 * Gives the polar and arc helpers of an engraving: the angles of the ±45° law, made wider by the gain and turned.
 * The arcs can go past 180°. Why: the shared scales draw with polar and arc; this makes them draw a wide sweep.
 */
export function widePolar(pivotLeft: number, pivotTop: number, turn: number, gain: number): { polar: PolarFunction; arc: ArcFunction } {
  const base = makePolar(pivotLeft, pivotTop, turn);
  const polar: PolarFunction = (angle, radius) => base(angle * gain, radius);
  const arc: ArcFunction = (startAngle, endAngle, radius, strokeWidth, colour) => {
    const [startLeft, startTop] = polar(startAngle, radius), [endLeft, endTop] = polar(endAngle, radius);
    const span = (endAngle - startAngle) * gain;
    return `<path d="M${startLeft.toFixed(1)} ${startTop.toFixed(1)} A${radius} ${radius} 0 ${Math.abs(span) > 180 ? 1 : 0} ${span >= 0 ? 1 : 0} ${endLeft.toFixed(1)} ${endTop.toFixed(1)}" fill="none" stroke="${colour}" stroke-width="${strokeWidth}"/>`;
  };
  return { polar: polar, arc };
}

/**
 * Gives the whole MXL meter in the current housing, with the same ids and classes as the round-window shell
 * (xtm_needle_N, xt-scale). Why: meter-shell.ts calls it for meterStyle 'mxl_square'; the runtime needs no change.
 */
export function renderMxlSquareMeter(id: number, centreLeft: number, centreTop: number, kind: 'vu' | 'ppm', isPowered: boolean,
                                     isBlackPpm: boolean, ppmStandard: string, look: FaceLook | null = null): string {
  const ink = look?.ink ?? WHITE;
  const geometry = mxlSquareGeometry(centreLeft, centreTop);
  const variant = geometry.variant;
  const [pivotLeft, pivotTop] = geometry.pivot;
  const [faceLeft, faceTop, faceWidth, faceHeight, faceRadius] = geometry.face;
  const isPpm = kind === 'ppm' || isBlackPpm;
  const { polar: polar, arc } = widePolar(pivotLeft, pivotTop, geometry.turn, geometry.gain);
  const context: FaceContext = { polar: polar, arc, ink, isFisam: false, isSifam: false, left: faceLeft, top: faceTop };
  const quad = variant.housing === 'quad';
  const housing = mxlHousingTransform(geometry);
  const engraving = `translate(${pivotLeft.toFixed(1)} ${pivotTop.toFixed(1)}) scale(${geometry.k.toFixed(4)}) translate(${(-pivotLeft).toFixed(1)} ${(-pivotTop).toFixed(1)})`;
  // The own frame of the needle: its runtime pivot (`centreLeft`, `PIVOT_TOP`) goes onto the pivot of the meter, scaled with the
  // engraving, and turned. The runtime multiplies its angle by data-gain (runtime/needles.ts).
  const movement = `translate(${pivotLeft.toFixed(1)} ${pivotTop.toFixed(1)}) scale(${geometry.k.toFixed(4)}) rotate(${geometry.turn}) translate(${-centreLeft} ${-PIVOT_TOP})`;
  const rest = restAngle(false) * geometry.gain;
  const [faceCentreLeft, faceCentreTop] = faceCentre(geometry);
  const clip = variant.housing === 'round' || variant.housing === 'bend' ? `<circle cx="${faceCentreLeft}" cy="${faceCentreTop}" r="${(faceWidth / 2).toFixed(1)}"/>`
    : `<rect x="${faceLeft.toFixed(1)}" y="${faceTop.toFixed(1)}" width="${faceWidth.toFixed(1)}" height="${faceHeight.toFixed(1)}" rx="${faceRadius}"/>`;
  const caption = isPpm ? 'PPM' : 'VU';

  let markup = `<g id="xtm_meter_group_${id}" class="xtm-meter-group xtm-meter-${id} meter-style-mxl_square mxl-${variant.name}" data-turn="${geometry.turn}" data-gain="${geometry.gain}">
    <clipPath id="xmc${id}">${clip}</clipPath>
    ${quad ? `<g transform="${housing}">${housingBack(id, isPowered, caption, !!variant.right, look)}</g>` : centreHousingBack(id, geometry, isPowered, caption, true, look)}`;
  // A filament lamp glows over the face, as on the round movements (meter-shell.ts).
  if (look?.bloom) {
    markup += `<g clip-path="url(#xmc${id})" pointer-events="none"><ellipse class="xt-bloom" cx="${faceCentreLeft.toFixed(1)}" cy="${(faceTop + faceHeight * 0.35).toFixed(1)}" rx="${(faceWidth * 0.46).toFixed(1)}" ry="${(faceHeight * 0.32).toFixed(1)}" fill="url(#xincand_bloom)"/></g>`;
  }

  markup += `<g class="xt-scale" data-ink="${ink}" transform="${engraving}">`;
  markup += isPpm ? renderPpmFace(context, ppmStandard, isBlackPpm) : renderVuScale(context);
  markup += `</g>`;

  const needle = pickNeedle(isPpm, centreLeft, PIVOT_TOP, SCALE_RADIUS, isPpm ? squareNeedle(centreLeft, PIVOT_TOP, SCALE_RADIUS + 22, '#ffd600', '#fffbe6') : squareNeedle(centreLeft, PIVOT_TOP, SCALE_RADIUS + 22, '#f4f7ff', '#9fb6e6'));
  markup += `<g clip-path="url(#xmc${id})" pointer-events="none"><g transform="${movement}">
      <g id="xtm_needle_${id}" transform="rotate(${rest} ${centreLeft} ${PIVOT_TOP})">${needle.shadow}${needle.body}</g>`;
  // The green needle on the VU meters: this channel as a percentage of the stronger channel (runtime/needles.ts).
  if (kind === 'vu' && !isBlackPpm) {
    markup += `<g id="xtm_phase_needle_${id}" class="xtm-phase-needle" transform="rotate(${rest} ${centreLeft} ${PIVOT_TOP})">
        <title>This channel as a percentage of the stronger one (the stronger reads 100)</title>
        <line x1="${centreLeft}" y1="${PIVOT_TOP}" x2="${centreLeft}" y2="${PIVOT_TOP - (SCALE_RADIUS - 46)}" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round"/>
      </g>`;
  }
  markup += `</g></g>`;

  markup += quad ? `<g transform="${housing}" pointer-events="none">${housingFront(id, !!variant.cover, !!variant.right)}</g>` : `<g pointer-events="none">${centreHousingFront(id, geometry)}</g>`;
  markup += `</g>`;
  return trimmed(markup);
}
