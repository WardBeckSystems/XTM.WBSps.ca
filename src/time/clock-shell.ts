/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws the dial of the studio clock as a meter face: the definitions, the bezel, the scale and the numerals.
 *
 * Why: the clock must look like a broadcast meter. The stylesheet connects the dial to the active meter skin (WBS (Ward-Beck Systems)
 * Vintage, WBS Modern, McCurdy Dark, McCurdy Light). The dial has no middle box. The scale has a solid yellow
 * warning/cue band from 10 to 12 o'clock. A separate file, because the dial is drawn once and the hands turn.
 *
 * Used by: clock-renderer.ts.
 */

import type { ClockTheme } from './types';
import { WBS_LOGO_PATH } from '../views/xtm/lib/wbs-logo';

/** The outer edge of the WBS badge. Why: it is filled behind the logo, so that the logo shows on each dial colour. */
const WBS_BADGE_OUTLINE = 'M-0.03 3.81 C-0.03 7.93 -0.03 13.59 -0.03 17.71 C-0.03 21.6 31.29 21.6 33.55 21.6 C35.9 21.6 38.28 21.6 40.67 21.6 C42.87 21.6 74.06 21.6 74.06 17.71 L74.06 3.81 C74.06 -0 42.87 -0 40.67 -0 C36.81 -0 37.4 -0 33.55 -0 C31.29 -0 -0.03 -0 -0.03 3.81 Z';

/** The solid yellow of the warning/cue band. */
export const WARN_YELLOW = '#facc15';

/** Gives the SVG (Scalable Vector Graphics) path of a ring sector from `startDeg` to `endDeg` (0° = 12 o'clock). Why: the solid yellow band. */
function makeAnnularBand(innerRadius: number, outerRadius: number, startDegrees: number, endDegrees: number): string {
  const toRadians = (degrees: number) => (degrees - 90) * (Math.PI / 180);
  const a1 = toRadians(startDegrees);
  const a2 = toRadians(endDegrees);

  const startInnerHorizontal = Math.cos(a1) * innerRadius;
  const startInnerVertical = Math.sin(a1) * innerRadius;
  const endInnerHorizontal = Math.cos(a2) * innerRadius;
  const endInnerVertical = Math.sin(a2) * innerRadius;

  const startOuterHorizontal = Math.cos(a1) * outerRadius;
  const startOuterVertical = Math.sin(a1) * outerRadius;
  const endOuterHorizontal = Math.cos(a2) * outerRadius;
  const endOuterVertical = Math.sin(a2) * outerRadius;

  return `M ${startInnerHorizontal.toFixed(2)} ${startInnerVertical.toFixed(2)} ` +
         `A ${innerRadius} ${innerRadius} 0 0 1 ${endInnerHorizontal.toFixed(2)} ${endInnerVertical.toFixed(2)} ` +
         `L ${endOuterHorizontal.toFixed(2)} ${endOuterVertical.toFixed(2)} ` +
         `A ${outerRadius} ${outerRadius} 0 0 0 ${startOuterHorizontal.toFixed(2)} ${startOuterVertical.toFixed(2)} Z`;
}

/** Gives the SVG (Scalable Vector Graphics) `defs` definitions (gradients and filters) of the dial and the hands. Why: the dial, the bezel and the hub fill from them. */
export function renderClockDefinitions(): string {
  return `<defs>
    <!-- Outer Molded Meter Bezel Gradient -->
    <linearGradient id="clockBezelRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#5a6068" />
      <stop offset="18%" stop-color="#212327" />
      <stop offset="50%" stop-color="#121316" />
      <stop offset="82%" stop-color="#212327" />
      <stop offset="100%" stop-color="#464a52" />
    </linearGradient>

    <!-- Inner Metallic Window Bevel Frame -->
    <linearGradient id="clockWindowBevel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2e3238" />
      <stop offset="25%" stop-color="#8a9099" />
      <stop offset="75%" stop-color="#4c525a" />
      <stop offset="100%" stop-color="#a8b0ba" />
    </linearGradient>

    <!-- Dark Broadcast Meter Dial Face Background -->
    <radialGradient id="meterDialDark" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#191c23" />
      <stop offset="60%" stop-color="#111318" />
      <stop offset="90%" stop-color="#0a0c0f" />
      <stop offset="100%" stop-color="#050608" />
    </radialGradient>

    <!-- Vintage Ward-Beck Cream Parchment Face -->
    <radialGradient id="clockDialCream" cx="50%" cy="50%" r="68%">
      <stop offset="0%" stop-color="#faf5e6" />
      <stop offset="65%" stop-color="#f0e4c8" />
      <stop offset="90%" stop-color="#e3d2ab" />
      <stop offset="100%" stop-color="#cca852" />
    </radialGradient>

    <!-- McCurdy Studio Neutral Dark Face -->
    <radialGradient id="clockDialMcCurdyDark" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#20242c" />
      <stop offset="65%" stop-color="#15171d" />
      <stop offset="92%" stop-color="#0e1014" />
      <stop offset="100%" stop-color="#060709" />
    </radialGradient>

    <!-- McCurdy ATS-100 Console Light Cream Face -->
    <radialGradient id="clockDialMcCurdyBlue" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#2a5280" />
      <stop offset="60%" stop-color="#1e3a5f" />
      <stop offset="90%" stop-color="#142842" />
      <stop offset="100%" stop-color="#0b1b2b" />
    </radialGradient>

    <radialGradient id="clockDialMcCurdyLight" cx="50%" cy="50%" r="68%">
      <stop offset="0%" stop-color="#fdfbf5" />
      <stop offset="65%" stop-color="#eee9db" />
      <stop offset="90%" stop-color="#ded8c7" />
      <stop offset="100%" stop-color="#c8bfab" />
    </radialGradient>

    <!-- Warm Filament Halo Glow -->
    <radialGradient id="clockFilamentGlow" cx="50%" cy="25%" r="72%">
      <stop offset="0%" stop-color="#ffb74d" stop-opacity="0.18" />
      <stop offset="50%" stop-color="#ff9800" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>

    <!-- Recess Chamber Drop Shadow -->
    <radialGradient id="clockChamberShadow" cx="50%" cy="50%" r="50%">
      <stop offset="80%" stop-color="#000000" stop-opacity="0" />
      <stop offset="94%" stop-color="#000000" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.85" />
    </radialGradient>

    <!-- Curved Specular Glass Sheen -->
    <linearGradient id="clockGlassSheen" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.14" />
      <stop offset="30%" stop-color="#ffffff" stop-opacity="0.03" />
      <stop offset="65%" stop-color="#ffffff" stop-opacity="0" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.07" />
    </linearGradient>

    <!-- Center Boss Metallic Collar -->
    <linearGradient id="clockBossGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#444a52" />
      <stop offset="30%" stop-color="#181a1e" />
      <stop offset="70%" stop-color="#0c0d10" />
      <stop offset="100%" stop-color="#2e3238" />
    </linearGradient>
  </defs>`;
}

/** Gives the SVG of the dial for `theme`: bezel, yellow band, 60 ticks, 12-hour and 24-hour numerals, logo. Why: the clock draws it once. */
export function renderClockDialFace(theme: ClockTheme = 'wbs-dark'): string {
  const arcRadius = 168;
  const bandOuterRadius = 188;

  // The solid yellow warning band: 10 o'clock to 12 o'clock (-60° to 0° / 300° to 360°).
  // The user's words: "no black in here solid yellow fill".
  const yellowBandSvg = makeAnnularBand(arcRadius, bandOuterRadius, -60, 0);

  // Make 60 ticks around the ring.
  let ticksSvg = '';
  for (let tickIndex = 0; tickIndex < 60; tickIndex++) {
    const degrees = tickIndex * 6;
    const angleRadians = (degrees - 90) * (Math.PI / 180);
    const isMajor = tickIndex % 5 === 0;
    const isQuarter = tickIndex % 15 === 0;
    const inYellowBand = (tickIndex >= 50 && tickIndex <= 59) || tickIndex === 0;

    if (inYellowBand) {
      // Solid black ticks in the yellow band, as on the photo of the meter.
      const tickInner = arcRadius;
      const tickOuter = isMajor ? bandOuterRadius - 2 : arcRadius + 12;
      const innerHorizontal = Math.cos(angleRadians) * tickInner;
      const innerVertical = Math.sin(angleRadians) * tickInner;
      const outerHorizontal = Math.cos(angleRadians) * tickOuter;
      const outerVertical = Math.sin(angleRadians) * tickOuter;
      const strokeWidth = isMajor ? 3.8 : 2.2;
      ticksSvg += `<line class="clock-tick clock-tick-warn" x1="${innerHorizontal.toFixed(1)}" y1="${innerVertical.toFixed(1)}" x2="${outerHorizontal.toFixed(1)}" y2="${outerVertical.toFixed(1)}" stroke="#111317" stroke-width="${strokeWidth}" stroke-linecap="butt"/>`;
    } else {
      // Standard ticks. The stylesheet sets their colour.
      const tickInner = isQuarter ? arcRadius + 2 : arcRadius + 2;
      const tickOuter = isQuarter ? arcRadius + 24 : (isMajor ? arcRadius + 20 : arcRadius + 12);
      const innerHorizontal = Math.cos(angleRadians) * tickInner;
      const innerVertical = Math.sin(angleRadians) * tickInner;
      const outerHorizontal = Math.cos(angleRadians) * tickOuter;
      const outerVertical = Math.sin(angleRadians) * tickOuter;
      const strokeWidth = isQuarter ? 3.5 : (isMajor ? 2.8 : 1.3);
      ticksSvg += `<line class="clock-tick clock-tick-std" x1="${innerHorizontal.toFixed(1)}" y1="${innerVertical.toFixed(1)}" x2="${outerHorizontal.toFixed(1)}" y2="${outerVertical.toFixed(1)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;
    }
  }

  // The 12-hour numerals.
  const numerals = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
  let numbersSvg = '';
  for (let tickIndex = 0; tickIndex < 12; tickIndex++) {
    const degrees = tickIndex * 30;
    const angleRadians = (degrees - 90) * (Math.PI / 180);
    const numberRadius = 140;
    const numberHorizontal = Math.cos(angleRadians) * numberRadius;
    const ny = Math.sin(angleRadians) * numberRadius + 7;
    const isWarnZone = (tickIndex === 10 || tickIndex === 11 || tickIndex === 0);
    const numberClass = isWarnZone ? 'clock-num clock-num-warn' : 'clock-num clock-num-std';
    numbersSvg += `<text class="${numberClass}" x="${numberHorizontal.toFixed(1)}" y="${ny.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="24" font-weight="800" text-anchor="middle">${numerals[tickIndex]}</text>`;
  }

  // The meter reference marks: 0 above 10 and +4 above 12, as on the user's photo of the meter.
  const toRadians = (degrees: number) => (degrees - 90) * (Math.PI / 180);
  const a0 = toRadians(-60); // 10 o'clock (the 0 VU (Volume Unit) mark)
  const a4 = toRadians(0);   // 12 o'clock (the +4 VU mark)
  const [zeroMarkerHorizontal, zeroMarkerVertical] = [Math.cos(a0) * 198, Math.sin(a0) * 198 + 4];
  const [fourMarkerHorizontal, fourMarkerVertical] = [Math.cos(a4) * 198, Math.sin(a4) * 198 + 4];
  const meterScaleMarkers = `
    <text class="clock-num-warn" x="${zeroMarkerHorizontal.toFixed(1)}" y="${zeroMarkerVertical.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="14" font-weight="900" text-anchor="middle">0</text>
    <text class="clock-num-warn" x="${fourMarkerHorizontal.toFixed(1)}" y="${fourMarkerVertical.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="14" font-weight="900" text-anchor="middle">+4</text>
  `;

  // The inner 24-hour scale (13 to 24).
  const numbers24 = ['24', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23'];
  let numbers24Svg = '';
  for (let tickIndex = 0; tickIndex < 12; tickIndex++) {
    const degrees = tickIndex * 30;
    const angleRadians = (degrees - 90) * (Math.PI / 180);
    const numberRadius = 112;
    const numberHorizontal = Math.cos(angleRadians) * numberRadius;
    const ny = Math.sin(angleRadians) * numberRadius + 4;
    numbers24Svg += `<text class="clock-num-24" x="${numberHorizontal.toFixed(1)}" y="${ny.toFixed(1)}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${numbers24[tickIndex]}</text>`;
  }

  return `
    <!-- Molded Bezel Rim (Meter Style) -->
    <circle cx="0" cy="0" r="236" fill="url(#clockBezelRim)" />
    <circle cx="0" cy="0" r="226" fill="#14161a" stroke="url(#clockWindowBevel)" stroke-width="3" />
    <circle cx="0" cy="0" r="214" fill="#090b0e" />

    <!-- Meter Dial Face Plate (styled via stylesheet) -->
    <circle class="clock-dial-plate xt-face" cx="0" cy="0" r="206" />

    <!-- Warm Filament Halo Glow -->
    <circle cx="0" cy="0" r="206" fill="url(#clockFilamentGlow)" pointer-events="none" />

    <!-- SOLID YELLOW FILL Overload/Cue Warning Band (no black in here, solid yellow fill) -->
    <path class="clock-yellow-band" d="${yellowBandSvg}" stroke="none" />

    <!-- Continuous Baseline Arc (at r = ${arcRadius}) -->
    <circle class="clock-baseline-arc" cx="0" cy="0" r="${arcRadius}" fill="none" stroke-width="3.5" />

    <!-- Chapter Ring Inner Track -->
    <circle class="clock-inner-track" cx="0" cy="0" r="126" fill="none" stroke-width="0.8" stroke-dasharray="2,3" />

    <!-- Ticks & Numerals -->
    <g class="clock-ticks-group">${ticksSvg}</g>
    <g class="clock-numbers-group">${numbersSvg}</g>
    <g class="clock-numbers-24">${numbers24Svg}</g>
    <g class="meter-scale-markers">${meterScaleMarkers}</g>

    <!-- Brand Badges (Theme Connected at Stylesheet) -->
    <g class="clock-brand clock-brand-wbs-modern wbs-modern-only" style="cursor:pointer;" title="Ward-Beck Systems VU Master Clock">
      <!-- The WBS logo itself, no words: green on black -->
      <g transform="translate(-48.2 -72) scale(1.3)">
        <path d="${WBS_BADGE_OUTLINE}" fill="#0b0d10"/>
        <path d="${WBS_LOGO_PATH}" fill="#22c55e" fill-rule="evenodd"/>
      </g>
    </g>

    <g class="clock-brand clock-brand-wbs-vintage wbs-ca-only" style="cursor:pointer;" title="Ward-Beck Systems Vintage Master Clock">
      <!-- The WBS logo itself, no words: orange on white -->
      <g transform="translate(-48.2 -72) scale(1.3)">
        <path d="${WBS_BADGE_OUTLINE}" fill="#ffffff"/>
        <path d="${WBS_LOGO_PATH}" fill="#f97316" fill-rule="evenodd"/>
      </g>
    </g>

    <!-- McCurdy Dark: vintage meter-dial cartouche (styleguide-mccurdy-meter-logo.html) -->
    <g class="clock-brand clock-brand-mc-vintage" transform="translate(-60, -80) scale(0.2)" style="cursor:pointer;" title="McCurdy Radio Industries Studio Clock">
      <path d="M 294,14 Q 300,12.5 306,14 L 556,48 Q 566,49.5 562,60 L 517,156 Q 514,162 506,163 L 306,204 Q 300,205.5 294,204 L 94,163 Q 86,162 83,156 L 38,60 Q 34,49.5 44,48 Z" fill="#f5ede3" stroke="#1a1715" stroke-width="6"/>
      <path fill="#1a1715" d="M 101,46 L 139,46 L 139,62 C 149,49 164,43 181,43 C 199,43 213,50 221,63 C 231,49 246,43 263,43 C 289,43 306,59 306,87 L 306,156 L 317,156 L 317,163 L 271,163 L 271,156 L 281,156 L 281,89 C 281,71 271,61 255,61 C 239,61 227,72 227,91 L 227,156 L 238,156 L 238,163 L 192,163 L 192,156 L 202,156 L 202,89 C 202,71 192,61 176,61 C 160,61 148,72 148,91 L 148,156 L 159,156 L 159,163 L 113,163 L 113,156 L 123,156 L 123,54 L 101,54 Z"/>
      <text x="323" y="84" font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="33" fill="#1a1715">C</text>
      <text x="349" y="109" font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="56" letter-spacing="1.5" fill="#1a1715">CURDY</text>
      <path fill="#1a1715" d="M 264,118 L 523,118 A 11,11 0 0 1 523,140 L 264,140 A 11,11 0 0 1 264,118 Z"/>
      <text x="396" y="133.5" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="12.5" letter-spacing="1.2" text-anchor="middle" fill="#f5ede3">RADIO INDUSTRIES LIMITED</text>
    </g>

    <!-- McCurdy ATS: the new McCurdy wordmark -->
    <g class="clock-brand clock-brand-mc-new" style="cursor:pointer;" title="McCurdy Radio Industries Studio Clock">
      <rect x="-56" y="-76" width="112" height="38" rx="6" fill="#142842" stroke="#ffffff" stroke-width="2.4"/>
      <text x="0" y="-50" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="21" font-weight="800" fill="#ffffff" text-anchor="middle">McCurdy</text>
    </g>

    <!-- NRC-CNRC Official Time Alignment Inscription & Canadian Broadcast Logo (Canada) -->
    <g class="clock-nrc-inscription" transform="translate(0, 52)">
      <!-- Official Canadian Maple Leaf Badge -->
      <g class="clock-nrc-leaf-badge" transform="translate(0, -1)">
        <!-- The flag's leaf to its official construction (Flag of Canada, DPW drawing 6430, 1965): drawn in flag
             units (white square 4800 × 4800, x 2400 … 7200), stem foot 2.47 units up, 3.6 units in from each side;
             scaled × 0.00527 to the badge (19.6 wide) about the leaf's centre (4800, 2415). -->
        <path class="clock-nrc-leaf-path" d="M0.474 10.619 l-0.237 -4.548 a0.501 0.501 0 0 1 0.585 -0.516 l4.527 0.796 l-0.611 -1.686 a0.343 0.343 0 0 1 0.105 -0.385 l4.959 -4.016 l-1.117 -0.522 a0.343 0.343 0 0 1 -0.179 -0.416 l0.98 -3.014 l-2.856 0.606 a0.343 0.343 0 0 1 -0.385 -0.2 l-0.553 -1.302 l-2.229 2.393 a0.343 0.343 0 0 1 -0.585 -0.3 l1.075 -5.544 l-1.723 0.996 a0.343 0.343 0 0 1 -0.48 -0.142 l-1.75 -3.436 l-1.75 3.436 a0.343 0.343 0 0 1 -0.48 0.142 l-1.723 -0.996 l1.075 5.544 a0.343 0.343 0 0 1 -0.585 0.3 l-2.229 -2.393 l-0.553 1.302 a0.343 0.343 0 0 1 -0.385 0.2 l-2.856 -0.606 l0.98 3.014 a0.343 0.343 0 0 1 -0.179 0.416 l-1.117 0.522 l4.959 4.016 a0.343 0.343 0 0 1 0.105 0.385 l-0.611 1.686 l4.527 -0.796 a0.501 0.501 0 0 1 0.585 0.516 l-0.237 4.548 Z" fill="#d52b1e" />
      </g>
      <text x="0" y="17" font-family="'Helvetica Neue', Arial, sans-serif" font-size="8.5" font-weight="800" text-anchor="middle" letter-spacing="1.8" class="clock-nrc-lbl">NRC · CNRC OFFICIAL TIME</text>
      <text x="0" y="28" font-family="'Helvetica Neue', Arial, sans-serif" font-size="7" font-weight="700" text-anchor="middle" letter-spacing="1.2" class="clock-nrc-sub">CANADIAN BROADCAST STANDARD</text>
      <text x="0" y="39" font-family="'Helvetica Neue', Arial, sans-serif" font-size="7.5" font-weight="700" text-anchor="middle" letter-spacing="1.1" class="clock-nrc-srv">time.nrc.ca</text>
      <text x="0" y="49" font-family="'Helvetica Neue', Arial, sans-serif" font-size="7.5" font-weight="700" text-anchor="middle" letter-spacing="1.1" class="clock-nrc-srv">time.chu.nrc.ca</text>
    </g>

    <!-- Chamber Recess Shadows -->
    <circle cx="0" cy="0" r="206" fill="url(#clockChamberShadow)" pointer-events="none" />

    <!-- Glass Curved Specular Sheen -->
    <circle cx="0" cy="0" r="206" fill="url(#clockGlassSheen)" pointer-events="none" />
  `;
}
