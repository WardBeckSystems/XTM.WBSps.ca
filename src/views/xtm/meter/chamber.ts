/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The meter chamber: the gradients of the recess shadows, the recess shadow overlay and the molded bezel rim.
 *
 * Why: each meter window sits in a recess behind glass and a bezel. The skins share these parts; CSS (Cascading Style Sheets) shows the
 * bezel of each theme.
 * Used by: views/xtm/meter/meter-shell.ts, views/xtm/shell/defs.ts.
 */
import { METER_WIDTH, METER_HEIGHT } from '../layout/wbs-layout';
import { zeroScrewAttributes, zeroScrewTitle, zeroSlotOpen } from './zero-adjust';

/** The gradients and filters of the chamber and the bezels. Why: the shell `<defs>` holds them one time. */
export const CHAMBER_GRADIENTS = `<linearGradient id="xch_top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.68"/>
          <stop offset="45%" stop-color="#000000" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="xch_bot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="50%" stop-color="#000000" stop-opacity="0.20"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.65"/>
        </linearGradient>
        <linearGradient id="xch_left" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.50"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="xch_right" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.50"/>
        </linearGradient>
        <!-- Vintage Molded Bezel Deep Right & Corner Shadows (Scoped exclusively to .bezel-wbs and .bezel-mc) -->
        <linearGradient id="xch_right_wbs" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="60%" stop-color="#000000" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.60"/>
        </linearGradient>
        <!-- Top-Right Chamber Corner Deep Shadow (casts shadow over red overload scale & lettering in vintage bezels) -->
        <radialGradient id="xch_corner_tr" cx="100%" cy="0%" r="100%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.75"/>
          <stop offset="35%" stop-color="#000000" stop-opacity="0.52"/>
          <stop offset="70%" stop-color="#000000" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <!-- Top-Left Chamber Corner Shadow in vintage bezels -->
        <radialGradient id="xch_corner_tl" cx="0%" cy="0%" r="100%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.65"/>
          <stop offset="35%" stop-color="#000000" stop-opacity="0.40"/>
          <stop offset="70%" stop-color="#000000" stop-opacity="0.15"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <!-- Photorealistic Simpson / McCurdy Bakelite Body -->
        <linearGradient id="bakeliteBody" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stop-color="#2b2d30" />
          <stop offset="4%" stop-color="#111214" />
          <stop offset="50%" stop-color="#18191c" />
          <stop offset="94%" stop-color="#0b0c0e" />
          <stop offset="100%" stop-color="#27292c" />
        </linearGradient>
        <!-- Outer Bezel Rim Highlight -->
        <linearGradient id="bezelRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7c828a" />
          <stop offset="18%" stop-color="#25272b" />
          <stop offset="82%" stop-color="#141517" />
          <stop offset="100%" stop-color="#585d63" />
        </linearGradient>
        <!-- Inner Window Chrome/Aluminum Bevel Frame -->
        <linearGradient id="windowBevel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3c3f44" />
          <stop offset="15%" stop-color="#b5b9be" />
          <stop offset="85%" stop-color="#8b9096" />
          <stop offset="100%" stop-color="#d2d6dc" />
        </linearGradient>
        <!-- Warm Aged Amber/Ochre Dial Face (Vintage Simpson/McCurdy) -->
        <radialGradient id="dialOchre" cx="50%" cy="62%" r="65%" fx="50%" fy="58%">
          <stop offset="0%" stop-color="#dfc06f" />
          <stop offset="68%" stop-color="#cca852" />
          <stop offset="92%" stop-color="#b7913d" />
          <stop offset="100%" stop-color="#9c782d" />
        </radialGradient>
        <!-- Top Shadow Cast by Upper Bezel Lip onto Dial -->
        <linearGradient id="dialTopShadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#261c08" stop-opacity="0.48" />
          <stop offset="12%" stop-color="#261c08" stop-opacity="0.12" />
          <stop offset="28%" stop-color="#261c08" stop-opacity="0" />
        </linearGradient>
        <!-- Glass Curved Specular Sheen -->
        <linearGradient id="glassSheen" x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16" />
          <stop offset="35%" stop-color="#ffffff" stop-opacity="0.03" />
          <stop offset="75%" stop-color="#ffffff" stop-opacity="0" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.08" />
        </linearGradient>
        <!-- Vertical Ribbed Fluting Metallic Ridge Gradient -->
        <linearGradient id="ribRidge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#101113" />
          <stop offset="45%" stop-color="#6b7078" />
          <stop offset="70%" stop-color="#232529" />
          <stop offset="100%" stop-color="#090a0b" />
        </linearGradient>
        <!-- Screw Head Metallic Radial Gradient -->
        <radialGradient id="screwMetal" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#d4d8de" />
          <stop offset="55%" stop-color="#7c8189" />
          <stop offset="85%" stop-color="#3a3d42" />
          <stop offset="100%" stop-color="#18191c" />
        </radialGradient>
        <!-- McCurdy Authentic Vintage Parchment Radial Dial Gradient (from gemini-svg (14).svg & photo) -->
        <radialGradient id="xmccurdy_vintage_dial" cx="50%" cy="62%" r="62%">
          <stop offset="0%" stop-color="#f7eed7" />
          <stop offset="72%" stop-color="#e4d6b5" />
          <stop offset="100%" stop-color="#bfaa82" />
        </radialGradient>
        <radialGradient id="dialCream" cx="50%" cy="62%" r="62%">
          <stop offset="0%" stop-color="#f7eed7" />
          <stop offset="72%" stop-color="#e4d6b5" />
          <stop offset="100%" stop-color="#bfaa82" />
        </radialGradient>
        <linearGradient id="vuTopShadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1f1706" stop-opacity="0.46" />
          <stop offset="22%" stop-color="#1f1706" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="glassShadowTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1a1610" stop-opacity="0.42" />
          <stop offset="22%" stop-color="#1a1610" stop-opacity="0.06" />
          <stop offset="85%" stop-color="#1a1610" stop-opacity="0" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.22" />
        </linearGradient>
        <linearGradient id="housingRimTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a89070" />
          <stop offset="40%" stop-color="#61523f" />
          <stop offset="100%" stop-color="#222526" />
        </linearGradient>
        <linearGradient id="housingFace" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stop-color="#34383a" />
          <stop offset="55%" stop-color="#252829" />
          <stop offset="100%" stop-color="#191b1c" />
        </linearGradient>
        <linearGradient id="bezelInner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#121415" />
          <stop offset="55%" stop-color="#70624d" />
          <stop offset="100%" stop-color="#bfb095" />
        </linearGradient>
        <radialGradient id="screwGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#5d6163" />
          <stop offset="60%" stop-color="#27292b" />
          <stop offset="100%" stop-color="#111213" />
        </radialGradient>
        <linearGradient id="meterGlassSheenGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.14"/>
          <stop offset="35%" stop-color="#ffffff" stop-opacity="0.05"/>
          <stop offset="65%" stop-color="#ffffff" stop-opacity="0.01"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <!-- Outer Molded Bakelite / ABS Bezel Gradient -->
        <linearGradient id="bezelMoldedGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2a2c31" />
          <stop offset="6%" stop-color="#1e2024" />
          <stop offset="50%" stop-color="#16171a" />
          <stop offset="94%" stop-color="#111214" />
          <stop offset="100%" stop-color="#0a0a0c" />
        </linearGradient>
        <!-- Inner Recessed Window Stepped Bezel -->
        <linearGradient id="bezelInnerStepGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0b0c0e" />
          <stop offset="85%" stop-color="#1a1c20" />
          <stop offset="100%" stop-color="#2c2f35" />
        </linearGradient>
        <!-- Trimmer Screw Head Radial Gradient -->
        <radialGradient id="trimScrewHeadGrad" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#3c4048" />
          <stop offset="45%" stop-color="#23262b" />
          <stop offset="80%" stop-color="#141518" />
          <stop offset="100%" stop-color="#0a0b0d" />
        </radialGradient>
        <!-- Four Corner Molded Bezel Screws -->
        <radialGradient id="mcScrewGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#555861"/>
          <stop offset="45%" stop-color="#2d2f34"/>
          <stop offset="85%" stop-color="#18191c"/>
          <stop offset="100%" stop-color="#0b0c0d"/>
        </radialGradient>`;

/** Gives the recess shadows and the glass sheen of a window. It also closes the clip group that the face opened. Why: meter-shell.ts draws them above the needle. */
export function chamberShadows(left: number, top: number): string {
  return `
      <!-- Recessed Chamber Inner Glass Shadows (Standard Modern XTM Lighting) -->
      <rect class="xt-glass" x="${left}" y="${top}" width="${METER_WIDTH}" height="28" fill="url(#xch_top)" pointer-events="none"/>
      <rect class="xt-glass" x="${left}" y="${top + METER_HEIGHT - 28}" width="${METER_WIDTH}" height="28" fill="url(#xch_bot)" pointer-events="none"/>
      <rect class="xt-glass" x="${left}" y="${top}" width="20" height="${METER_HEIGHT}" fill="url(#xch_left)" pointer-events="none"/>
      <rect class="xt-glass" x="${left + METER_WIDTH - 20}" y="${top}" width="20" height="${METER_HEIGHT}" fill="url(#xch_right)" pointer-events="none"/>
      <rect class="xt-glass" x="${left + 1}" y="${top + 1}" width="${METER_WIDTH - 2}" height="${METER_HEIGHT - 2}" rx="5" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="2" pointer-events="none"/>
      <!-- Diagonal Specular Glass Reflection Sheen -->
      <path class="xt-glass" d="M ${left + 6} ${top + 6} L ${left + METER_WIDTH * 0.72} ${top + 6} L ${left + 6} ${top + METER_HEIGHT * 0.82} Z" fill="url(#meterGlassSheenGrad)" pointer-events="none"/>
    </g>`;
}

/**
 * Gives the bezel of a meter window:
 * - Ward-Beck.com: a thin modern rim (.modern-bezel).
 * - McCurdyRadio.ca: a molded Bakelite bezel (.bezel-mc, full thickness).
 * - Ward-Beck.ca: a molded Bakelite bezel (.bezel-wbs, half the thickness of the McCurdy bezel).
 * The cut-out of the outer frame has fill-rule="evenodd", so the window is fully open and the dial shows.
 * There is no half-moon cowl over the needle hub (as specified).
 * The trimmer screw in the skirt of each Bakelite bezel is the zero adjust of meter `meter` (zero-adjust.ts); with no
 * meter it is drawn still.
 * Why: meter-shell.ts draws it as the top layer of each meter.
 */
export function bezelRim(left: number, top: number, centreLeft: number = left + METER_WIDTH / 2, meter?: number): string {
  // The zero-adjust screw's head group and its turning part (the head with its slot), or a still head with no meter.
  const trimmerScrew = (restingSlotDegrees: number): { open: string; slot: string } => meter === undefined
    ? { open: ' class="trim-screw-interactive">', slot: `<g transform="rotate(${restingSlotDegrees})">` }
    : { open: zeroScrewAttributes(meter).replace('class="', 'class="trim-screw-interactive ') + '>' + zeroScrewTitle(meter), slot: zeroSlotOpen(meter, restingSlotDegrees) };
  // 1. McCurdyRadio.ca: the Bakelite bezel of a broadcast console (broadcast aspect ratio, as in uploaded_media_0 and PE1000-A).
  const bezelWidthMcCurdy = 608;
  const bezelHeightMcCurdy = 360; // Ends at y = 407.
  const bezelLeftMcCurdy = centreLeft - 304; // 14 pixels outside the `METER_WIDTH` = 580 window on each side (no yellow ears show).
  const bezelTopMcCurdy = 47;
  const bezelRadiusMcCurdy = 14;

  const windowWidth = 548;
  const windowHeight = 212; // Ends at y = 277.
  const windowLeft = centreLeft - 274;
  const windowTop = 65;
  const windowRadius = 10;
  const windowBottom = windowTop + windowHeight; // 277

  const seamTopMcCurdy = 294;
  const screwTopMcCurdy = 345;

  // The outer housing rectangle with the window cut-out (the evenodd rule keeps the dial open).
  const housingPathMc = `M ${bezelLeftMcCurdy + bezelRadiusMcCurdy} ${bezelTopMcCurdy} h ${bezelWidthMcCurdy - 2 * bezelRadiusMcCurdy} a ${bezelRadiusMcCurdy} ${bezelRadiusMcCurdy} 0 0 1 ${bezelRadiusMcCurdy} ${bezelRadiusMcCurdy} v ${bezelHeightMcCurdy - 2 * bezelRadiusMcCurdy} a ${bezelRadiusMcCurdy} ${bezelRadiusMcCurdy} 0 0 1 -${bezelRadiusMcCurdy} ${bezelRadiusMcCurdy} h -${bezelWidthMcCurdy - 2 * bezelRadiusMcCurdy} a ${bezelRadiusMcCurdy} ${bezelRadiusMcCurdy} 0 0 1 -${bezelRadiusMcCurdy} -${bezelRadiusMcCurdy} v -${bezelHeightMcCurdy - 2 * bezelRadiusMcCurdy} a ${bezelRadiusMcCurdy} ${bezelRadiusMcCurdy} 0 0 1 ${bezelRadiusMcCurdy} -${bezelRadiusMcCurdy} Z M ${windowLeft + windowRadius} ${windowTop} h ${windowWidth - 2 * windowRadius} a ${windowRadius} ${windowRadius} 0 0 1 ${windowRadius} ${windowRadius} v ${windowHeight - 2 * windowRadius} a ${windowRadius} ${windowRadius} 0 0 1 -${windowRadius} ${windowRadius} h -${windowWidth - 2 * windowRadius} a ${windowRadius} ${windowRadius} 0 0 1 -${windowRadius} -${windowRadius} v -${windowHeight - 2 * windowRadius} a ${windowRadius} ${windowRadius} 0 0 1 ${windowRadius} -${windowRadius} Z`;

  // 2. Ward-Beck.ca: a border of half the thickness and a taller lower skirt (a vintage lower bezel bar).
  const bezelWidthWbs = 612;
  const bezelLeftWbs = centreLeft - 306;
  const bezelTopWbs = 48;
  const bezelHeightWbs = 338;      // Ends at y = 386: a lower bezel bar of 110 pixels.
  const bezelRadiusWbs = 10;

  const windowWidthWbs = 576;      // A thin side border of 18 pixels.
  const windowLeftWbs = centreLeft - 288;
  const windowTopWbs = 65;       // Aligned with the meter face at y0 = 65, so no plate edge shows.
  const windowHeightWbs = 211;      // Ends at y = 276.
  const windowRadiusWbs = 7;
  const windowBottomWbs = windowTopWbs + windowHeightWbs; // 276

  const seamTopWbs = 292;
  const screwTopWbs = 339;

  const housingPathWbs = `M ${bezelLeftWbs + bezelRadiusWbs} ${bezelTopWbs} h ${bezelWidthWbs - 2 * bezelRadiusWbs} a ${bezelRadiusWbs} ${bezelRadiusWbs} 0 0 1 ${bezelRadiusWbs} ${bezelRadiusWbs} v ${bezelHeightWbs - 2 * bezelRadiusWbs} a ${bezelRadiusWbs} ${bezelRadiusWbs} 0 0 1 -${bezelRadiusWbs} ${bezelRadiusWbs} h -${bezelWidthWbs - 2 * bezelRadiusWbs} a ${bezelRadiusWbs} ${bezelRadiusWbs} 0 0 1 -${bezelRadiusWbs} -${bezelRadiusWbs} v -${bezelHeightWbs - 2 * bezelRadiusWbs} a ${bezelRadiusWbs} ${bezelRadiusWbs} 0 0 1 ${bezelRadiusWbs} -${bezelRadiusWbs} Z M ${windowLeftWbs + windowRadiusWbs} ${windowTopWbs} h ${windowWidthWbs - 2 * windowRadiusWbs} a ${windowRadiusWbs} ${windowRadiusWbs} 0 0 1 ${windowRadiusWbs} ${windowRadiusWbs} v ${windowHeightWbs - 2 * windowRadiusWbs} a ${windowRadiusWbs} ${windowRadiusWbs} 0 0 1 -${windowRadiusWbs} ${windowRadiusWbs} h -${windowWidthWbs - 2 * windowRadiusWbs} a ${windowRadiusWbs} ${windowRadiusWbs} 0 0 1 -${windowRadiusWbs} -${windowRadiusWbs} v -${windowHeightWbs - 2 * windowRadiusWbs} a ${windowRadiusWbs} ${windowRadiusWbs} 0 0 1 ${windowRadiusWbs} -${windowRadiusWbs} Z`;

  return `
    <!-- Modern Sleek Bezel (Ward-Beck.com / McCurdyRadio.com) -->
    <g class="modern-bezel">
      <path d="M${left - 4} ${top + METER_HEIGHT - 24} L${left - 4} ${top + METER_HEIGHT - 18} A24 24 0 0 0 ${left + 18} ${top + METER_HEIGHT + 4} L${left + METER_WIDTH - 18} ${top + METER_HEIGHT + 4} A24 24 0 0 0 ${left + METER_WIDTH + 4} ${top + METER_HEIGHT - 18} L${left + METER_WIDTH + 4} ${top + METER_HEIGHT - 24}" stroke="rgba(0,0,0,0.85)" stroke-width="3" fill="none"/>
      <rect x="${left - 2}" y="${top - 2}" width="${METER_WIDTH + 4}" height="${METER_HEIGHT + 4}" rx="29" fill="none" stroke="#14181f" stroke-width="3"/>
      <rect x="${left}" y="${top}" width="${METER_WIDTH}" height="${METER_HEIGHT}" rx="28" fill="none" stroke="#0a0c0f" stroke-width="2.5"/>
    </g>

    <!-- McCurdyRadio.ca Vintage 3D Molded Bakelite Bezel Housing (Authentic Broadcast Console, uploaded_media_0) -->
    <g class="vintage-bezel-3d bezel-mc">
      <!-- Molded Bakelite Housing Body with Window Aperture Cutout -->
      <path fill-rule="evenodd" fill="url(#bakeliteBody)" stroke="url(#bezelRim)" stroke-width="2.2" d="${housingPathMc}"/>

      <!-- Top Edge Specular Highlight Line -->
      <path d="M ${bezelLeftMcCurdy + 16} ${bezelTopMcCurdy + 2} L ${bezelLeftMcCurdy + bezelWidthMcCurdy - 16} ${bezelTopMcCurdy + 2}" stroke="#484d56" stroke-width="1.4" stroke-linecap="round" pointer-events="none"/>

      <!-- Molded Flange Perimeter Groove -->
      <rect x="${bezelLeftMcCurdy + 6}" y="${bezelTopMcCurdy + 6}" width="${bezelWidthMcCurdy - 12}" height="${bezelHeightMcCurdy - 12}" rx="${bezelRadiusMcCurdy - 3}" fill="none" stroke="#25272c" stroke-width="1.0" pointer-events="none"/>

      <!-- Inner Stepped Recessed Window Frame Rim (Transparent fill="none" keeps dial face 100% visible) -->
      <rect x="${windowLeft - 1.5}" y="${windowTop - 1.5}" width="${windowWidth + 3}" height="${windowHeight + 3}" rx="${windowRadius + 1}" fill="none" stroke="url(#windowBevel)" stroke-width="2.2" pointer-events="none"/>
      <rect x="${windowLeft}" y="${windowTop}" width="${windowWidth}" height="${windowHeight}" rx="${windowRadius}" fill="none" stroke="#18191b" stroke-width="1.4" pointer-events="none"/>

      <!-- Window Glass Top Shadow & Specular Curved Sheen -->
      <rect x="${windowLeft}" y="${windowTop}" width="${windowWidth}" height="28" fill="url(#vuTopShadow)" pointer-events="none"/>
      <path class="xt-glass" d="M ${windowLeft + 6} ${windowTop + 6} L ${windowLeft + windowWidth * 0.65} ${windowTop + 6} L ${windowLeft + 6} ${windowBottom - 12} Z" fill="url(#meterGlassSheenGrad)" pointer-events="none"/>

      <!-- Lower Skirt Horizontal Seam Line -->
      <line x1="${bezelLeftMcCurdy + 2}" y1="${seamTopMcCurdy}" x2="${bezelLeftMcCurdy + bezelWidthMcCurdy - 2}" y2="${seamTopMcCurdy}" stroke="#0c0d0f" stroke-width="2.0" pointer-events="none"/>
      <line x1="${bezelLeftMcCurdy + 2}" y1="${seamTopMcCurdy + 1.8}" x2="${bezelLeftMcCurdy + bezelWidthMcCurdy - 2}" y2="${seamTopMcCurdy + 1.8}" stroke="#2c2f36" stroke-width="1.1" pointer-events="none"/>

      <!-- Corner Fluted Vents (from gemini-code-1795317269161.html & photo) -->
      <g stroke="#101113" stroke-width="2.6" pointer-events="none">
        <line x1="${bezelLeftMcCurdy + 38}" y1="${seamTopMcCurdy + 10}" x2="${bezelLeftMcCurdy + 38}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 16}" />
        <line x1="${bezelLeftMcCurdy + 52}" y1="${seamTopMcCurdy + 12}" x2="${bezelLeftMcCurdy + 52}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 14}" />
        <line x1="${bezelLeftMcCurdy + bezelWidthMcCurdy - 52}" y1="${seamTopMcCurdy + 12}" x2="${bezelLeftMcCurdy + bezelWidthMcCurdy - 52}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 14}" />
        <line x1="${bezelLeftMcCurdy + bezelWidthMcCurdy - 38}" y1="${seamTopMcCurdy + 10}" x2="${bezelLeftMcCurdy + bezelWidthMcCurdy - 38}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 16}" />
      </g>
      <g stroke="#484d56" stroke-width="1.2" pointer-events="none">
        <line x1="${bezelLeftMcCurdy + 39.5}" y1="${seamTopMcCurdy + 10}" x2="${bezelLeftMcCurdy + 39.5}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 16}" />
        <line x1="${bezelLeftMcCurdy + 53.5}" y1="${seamTopMcCurdy + 12}" x2="${bezelLeftMcCurdy + 53.5}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 14}" />
        <line x1="${bezelLeftMcCurdy + bezelWidthMcCurdy - 50.5}" y1="${seamTopMcCurdy + 12}" x2="${bezelLeftMcCurdy + bezelWidthMcCurdy - 50.5}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 14}" />
        <line x1="${bezelLeftMcCurdy + bezelWidthMcCurdy - 36.5}" y1="${seamTopMcCurdy + 10}" x2="${bezelLeftMcCurdy + bezelWidthMcCurdy - 36.5}" y2="${bezelHeightMcCurdy + bezelTopMcCurdy - 16}" />
      </g>

      <!-- Corner Mounting Screws (Chrome slotted) -->
      <g transform="translate(${centreLeft - 208}, ${screwTopMcCurdy})" pointer-events="none">
        <circle cx="0" cy="0" r="14" fill="#121314"/>
        <circle cx="0" cy="0" r="11" fill="url(#screwMetal)" stroke="#232830" stroke-width="0.8"/>
        <line x1="-8" y1="-5" x2="8" y2="5" stroke="#111213" stroke-width="2.6"/>
        <line x1="-7.5" y1="-4" x2="8.5" y2="6" stroke="#7c8189" stroke-width="1.0"/>
      </g>
      <g transform="translate(${centreLeft + 208}, ${screwTopMcCurdy})" pointer-events="none">
        <circle cx="0" cy="0" r="14" fill="#121314"/>
        <circle cx="0" cy="0" r="11" fill="url(#screwMetal)" stroke="#232830" stroke-width="0.8"/>
        <line x1="7" y1="-7" x2="-7" y2="7" stroke="#111213" stroke-width="2.6"/>
        <line x1="7.8" y1="-6.2" x2="-6.2" y2="7.8" stroke="#7c8189" stroke-width="1.0"/>
      </g>

      <!-- Center Mechanical Zero-Adjust Trimmer Screw Assembly -->
      <g transform="translate(${centreLeft}, ${screwTopMcCurdy})"><g${trimmerScrew(-38).open}
        <circle cx="0" cy="0" r="18" fill="#0d0e10" stroke="#2c2f36" stroke-width="1.3"/>
        <circle cx="0" cy="0" r="16.5" fill="none" stroke="#08090a" stroke-width="0.9"/>
        ${trimmerScrew(-38).slot}
          <circle cx="0" cy="0" r="14.2" fill="url(#screwMetal)" stroke="#111214" stroke-width="1.1"/>
          <rect x="-12.5" y="-2.0" width="25" height="4.0" rx="0.9" fill="#090a0c"/>
          <line x1="-11.8" y1="2.1" x2="11.8" y2="2.1" stroke="#4e525b" stroke-width="0.8"/>
        </g>
      </g></g>

    </g>

    <!-- Ward-Beck.ca Vintage 3D Molded Bakelite Bezel Housing (1/2 Thickness of McCurdy) -->
    <g class="vintage-bezel-3d bezel-wbs">
      <!-- Molded Housing Body -->
      <path fill-rule="evenodd" fill="url(#bezelMoldedGrad)" stroke="#090a0c" stroke-width="1.1" d="${housingPathWbs}"/>

      <!-- Top Edge Specular Highlight Line (Subtle) -->
      <path d="M ${bezelLeftWbs + 14} ${bezelTopWbs + 1.5} L ${bezelLeftWbs + bezelWidthWbs - 14} ${bezelTopWbs + 1.5}" stroke="rgba(255, 255, 255, 0.12)" stroke-width="0.75" stroke-linecap="round" pointer-events="none"/>

      <!-- Molded Flange Perimeter Groove -->
      <rect x="${bezelLeftWbs + 4}" y="${bezelTopWbs + 4}" width="${bezelWidthWbs - 8}" height="${bezelHeightWbs - 8}" rx="${bezelRadiusWbs - 2}" fill="none" stroke="#25272c" stroke-width="0.8" pointer-events="none"/>

      <!-- Inner Stepped Recessed Window Frame Rim -->
      <rect x="${windowLeftWbs - 1.5}" y="${windowTopWbs - 1.5}" width="${windowWidthWbs + 3}" height="${windowHeightWbs + 3}" rx="${windowRadiusWbs + 1}" fill="none" stroke="#08090b" stroke-width="1.6" pointer-events="none"/>
      <rect x="${windowLeftWbs}" y="${windowTopWbs}" width="${windowWidthWbs}" height="${windowHeightWbs}" rx="${windowRadiusWbs}" fill="none" stroke="#23252a" stroke-width="0.8" stroke-opacity="0.6" pointer-events="none"/>

      <!-- Window Specular Glass Reflection Sheen -->
      <path class="xt-glass" d="M ${windowLeftWbs + 6} ${windowTopWbs + 6} L ${windowLeftWbs + windowWidthWbs * 0.65} ${windowTopWbs + 6} L ${windowLeftWbs + 6} ${windowBottomWbs - 12} Z" fill="url(#meterGlassSheenGrad)" pointer-events="none"/>

      <!-- Lower Skirt Molded Horizontal Seam Line -->
      <line x1="${bezelLeftWbs + 2}" y1="${seamTopWbs}" x2="${bezelLeftWbs + bezelWidthWbs - 2}" y2="${seamTopWbs}" stroke="#0c0d0f" stroke-width="1.4" pointer-events="none"/>
      <line x1="${bezelLeftWbs + 2}" y1="${seamTopWbs + 1.2}" x2="${bezelLeftWbs + bezelWidthWbs - 2}" y2="${seamTopWbs + 1.2}" stroke="#2c2f36" stroke-width="0.8" pointer-events="none"/>

      <!-- Mechanical Zero-Adjust Trimmer Screw Assembly in Center of Skirt -->
      <g transform="translate(${centreLeft}, ${screwTopWbs})"><g${trimmerScrew(-38).open}
        <circle cx="0" cy="0" r="14" fill="#0d0e10" stroke="#2c2f36" stroke-width="1.1"/>
        <circle cx="0" cy="0" r="12.6" fill="none" stroke="#08090a" stroke-width="0.8"/>
        ${trimmerScrew(-38).slot}
          <circle cx="0" cy="0" r="11" fill="url(#trimScrewHeadGrad)" stroke="#111214" stroke-width="1.0"/>
          <rect x="-9.2" y="-1.6" width="18.4" height="3.2" rx="0.7" fill="#090a0c"/>
          <line x1="-8.6" y1="1.7" x2="8.6" y2="1.7" stroke="#4e525b" stroke-width="0.7"/>
        </g>
      </g></g>
    </g>`;
}
