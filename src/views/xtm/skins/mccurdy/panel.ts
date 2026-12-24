/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy ATS-100 faceplate (light mode). It shows only when <body class="theme-mccurdy">.
 * The meters, the LEDs, the VFD (Vacuum Fluorescent Display) and the ballistics do not change; this file changes only the panel around them.
 *
 * Why: the McCurdy theme needs its own faceplate below the same meters.
 * Used by: views/xtm/shell/build-shell.ts, views/xtm-view.ts.
 */
import { VIEW_WIDTH, VIEW_HEIGHT, METER_WIDTH, METER_HEIGHT, METER_CENTRES_LEFT, METER_CENTRE_TOP } from '../../layout/wbs-layout';
import { MC_BEZEL, MC_LEGENDS } from '../../layout/mccurdy-layout';

/** The gradients and the shadow filter of the panel. */
const PANEL_DEFINITIONS = `<defs>
        <linearGradient id="mc_panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e5e1d5"/><stop offset="50%" stop-color="#dedad0"/><stop offset="100%" stop-color="#d2cec2"/>
        </linearGradient>
        <linearGradient id="mc_panel_blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3d566c"/><stop offset="50%" stop-color="#2e4354"/><stop offset="100%" stop-color="#243543"/>
        </linearGradient>
        <linearGradient id="mc_bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2a2a2c"/><stop offset="100%" stop-color="#141416"/>
        </linearGradient>
        <linearGradient id="mc_blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4ba7e8"/><stop offset="100%" stop-color="#3892d4"/>
        </linearGradient>
        <radialGradient id="mc_jack" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stop-color="#070708"/><stop offset="82%" stop-color="#222326"/>
          <stop offset="94%" stop-color="#5a5c60"/><stop offset="100%" stop-color="#151618"/>
        </radialGradient>
        <filter id="mc_shadow" x="-5%" y="-5%" width="110%" height="115%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.55"/>
        </filter>
      </defs>`;

/** Gives the black stepped bezel behind one meter window (only in the ATS-100 console mode). */
function bezel(centreLeft: number, meterIndex: number): string {
  const { bx, by } = MC_BEZEL;
  const left = centreLeft - METER_WIDTH / 2 - bx, top = METER_CENTRE_TOP - METER_HEIGHT / 2 - by;
  const width = METER_WIDTH + 2 * bx, height = METER_HEIGHT + 2 * by;
  return `<g id="mc_bezel_${meterIndex}" class="mc-com-only" filter="url(#mc_shadow)">
        <rect x="${left}" y="${top}" width="${width}" height="${height}" rx="4" fill="url(#mc_bezel)" stroke="#0d0d0e" stroke-width="2"/>
        <polygon points="${left},${top} ${left + width},${top} ${left + width - bx},${top + by} ${left + bx},${top + by}" fill="#36373a"/>
        <polygon points="${left},${top + height} ${left + width},${top + height} ${left + width - bx},${top + height - by} ${left + bx},${top + height - by}" fill="#111113"/>
        <polygon points="${left},${top} ${left + bx},${top + by} ${left + bx},${top + height - by} ${left},${top + height}" fill="#232426"/>
        <polygon points="${left + width},${top} ${left + width - bx},${top + by} ${left + width - bx},${top + height - by} ${left + width},${top + height}" fill="#191a1c"/>
        <rect x="${left + bx}" y="${top + by}" width="${METER_WIDTH}" height="${METER_HEIGHT}" fill="#0e0e10"/>
      </g>`;
}

/** Gives the INPUT 1 or INPUT 2 legend with its hairlines, below a meter pair (only on the ATS-100 cream console). */
function legend(centreLeft: number, label: string, legendLeft: number | null): string {
  const legendTop = VIEW_HEIGHT - 26;
  return `<g class="mc-com-only">
      ${legendLeft === null ? '' : `<line x1="${legendLeft}" y1="${legendTop}" x2="${centreLeft - 70}" y2="${legendTop}" stroke="#5c5952" stroke-width="1.5"/>`}
      <line x1="${centreLeft + 70}" y1="${legendTop}" x2="${centreLeft + 600}" y2="${legendTop}" stroke="#5c5952" stroke-width="1.5"/>
      <text x="${centreLeft}" y="${legendTop}" dominant-baseline="central" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="20" font-weight="500" letter-spacing="2" fill="#636058">${label}</text>
    </g>`;
}

/** Gives the SVG (Scalable Vector Graphics) of the McCurdy faceplate (class mc-only). Why: build-shell.ts draws it below the meters. */
export function renderMcCurdyPanel(): string {
  const viewWidth = VIEW_WIDTH, viewHeight = VIEW_HEIGHT;
  let markup = `<g class="mc-only">
      ${PANEL_DEFINITIONS}
      <rect class="mc-panel-bg" x="1" y="1" width="${viewWidth - 2}" height="${viewHeight - 2}" rx="6" fill="url(#mc_panel)" stroke="#b5b1a6" stroke-width="2"/>
      <line x1="4" y1="3" x2="${viewWidth - 4}" y2="3" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2"/>`;

  METER_CENTRES_LEFT.forEach((centreLeft, meterIndex) => { markup += bezel(centreLeft, meterIndex); });

  markup += legend(MC_LEGENDS.input1X, 'INPUT 1', null) + legend(MC_LEGENDS.input2X, 'INPUT 2', MC_LEGENDS.input2LineX0);

  markup += `</g>`;
  return markup;
}
