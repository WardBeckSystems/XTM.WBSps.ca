/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The vintage centre console of Ward-Beck Systems (Ward-Beck.ca):
 * - Top: the DR differential decade / vernier dial scale in the centre, with a fluted Bakelite knob.
 *   A click on DR toggles the auto-range.
 * - Top right: the AC pilot lamp with a jewel lens, a chrome collar and a warm filament glow.
 * - Bottom: the 4-gang interlocked wink-switch selector (INPUT 1 2 3 4; a button comes up when another is pushed).
 *
 * Why: the Ward-Beck.ca theme has its own centre. CSS (Cascading Style Sheets) shows it only in that theme (wbs-ca-only).
 * Used by: views/xtm/shell/center-console.ts, styleguide/controls.ts.
 */

import { inputCaption } from '../../../../app/input-assign';
import { escapeMarkup } from '../../../../core/escape-markup';
import { renderInputListKey } from '../input-list-key';

/** Gives the SVG (Scalable Vector Graphics) of the vintage centre. isPowered lights the pilot lamp. Why: center-console.ts draws it for the .ca theme. */
export function renderVintageWbsCenter(isPowered = true): string {
  return `<g class="wbs-ca-only" id="vintage-wbs-center">
    <!-- 1. Centered DR Vernier Dial Scale + Fluted Instrument Knob (Centered at x=1600, y=184 (5 px lower, user 2026-12-05), Scale=1.32 - 20% Larger) -->
    <g transform="translate(1600, 184) scale(1.32)">
      <!-- DR Differential Decade / Vernier Dial Scale & Markings (Origin at 0, 0) -->
      <g id="dr-dial-scale" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" fill="#2A2B2A" stroke="#2A2B2A">
        <!-- Top Header "DR" and "- 0 +" with interactive Auto-Range toggle -->
        <g class="xtm-btn dr-auto-btn" data-btn="TOGGLE_AUTORANGE" style="cursor: pointer;">
          <title>Click to toggle Auto-Range VU Sensitivity</title>
          <text x="0" y="-112" font-size="14" font-weight="700" text-anchor="middle" stroke="none" letter-spacing="1.2">DR</text>
          <text id="dr_auto_badge" x="22" y="-112" font-size="9" font-weight="800" text-anchor="start" stroke="none" fill="#16a34a" style="display: none;">AUTO</text>
        </g>
        <text x="-13" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none">–</text>
        <text x="0" y="-95" font-size="12.5" font-weight="700" text-anchor="middle" stroke="none">0</text>
        <text x="13" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none">+</text>

        <!-- Center Zero Index Line (0 deg) -->
        <g>
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
        </g>

        <!-- LEFT SIDE SCALE (-10 to -50, every 36 deg per 10 units = 7.2 deg per 2 units) -->
        <!-- Major Ticks & Labels (-10, -20, -30, -40, -50) -->
        <g transform="rotate(-36)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(36, 0, -100)">10</text>
        </g>
        <g transform="rotate(-72)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(72, 0, -100)">20</text>
        </g>
        <g transform="rotate(-108)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(108, 0, -100)">30</text>
        </g>
        <g transform="rotate(-144)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(144, 0, -100)">40</text>
        </g>
        <g transform="rotate(-180)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(180, 0, -100)">50</text>
        </g>

        <!-- Left Sub-Numerals (2, 4, 6, 8 between each major division) -->
        <g font-size="7.5" font-weight="700" text-anchor="middle" stroke="none" fill="#454C59">
          <!-- 0 to -10 -->
          <text x="-11" y="-85">2</text>
          <text x="-22" y="-83">4</text>
          <text x="-33" y="-80">6</text>
          <text x="-43" y="-75">8</text>
          <!-- -10 to -20 -->
          <text x="-62" y="-63">2</text>
          <text x="-70" y="-55">4</text>
          <text x="-76" y="-46">6</text>
          <text x="-82" y="-36">8</text>
          <!-- -20 to -30 -->
          <text x="-88" y="-14">2</text>
          <text x="-89" y="-3">4</text>
          <text x="-89" y="8">6</text>
          <text x="-87" y="19">8</text>
          <!-- -30 to -40 -->
          <text x="-80" y="40">2</text>
          <text x="-74" y="50">4</text>
          <text x="-67" y="59">6</text>
          <text x="-59" y="67">8</text>
          <!-- -40 to -50 -->
          <text x="-40" y="79">2</text>
          <text x="-30" y="84">4</text>
          <text x="-20" y="87">6</text>
          <text x="-10" y="89">8</text>
        </g>

        <!-- RIGHT SIDE SCALE (+10 to +30, every 36 deg per 10 units) -->
        <!-- Major Ticks & Labels (+10, +20, +30) -->
        <g transform="rotate(36)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(-36, 0, -100)">10</text>
        </g>
        <g transform="rotate(72)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(-72, 0, -100)">20</text>
        </g>
        <g transform="rotate(108)">
          <line x1="0" y1="-72" x2="0" y2="-91" stroke-width="1.8" />
          <text x="0" y="-96" font-size="12" font-weight="700" text-anchor="middle" stroke="none" transform="rotate(-108, 0, -100)">30</text>
        </g>

        <!-- Right Sub-Numerals (2, 4, 6, 8 between major divisions) -->
        <g font-size="7.5" font-weight="700" text-anchor="middle" stroke="none" fill="#454C59">
          <!-- 0 to +10 -->
          <text x="11" y="-85">2</text>
          <text x="22" y="-83">4</text>
          <text x="33" y="-80">6</text>
          <text x="43" y="-75">8</text>
          <!-- +10 to +20 -->
          <text x="62" y="-63">2</text>
          <text x="70" y="-55">4</text>
          <text x="76" y="-46">6</text>
          <text x="82" y="-36">8</text>
          <!-- +20 to +30 -->
          <text x="88" y="-14">2</text>
          <text x="89" y="-3">4</text>
          <text x="89" y="8">6</text>
          <text x="87" y="19">8</text>
        </g>
      </g>

      <!-- Skirted Fluted Instrument Knob (Centered at 0, 0) -->
      <g id="instrument-knob" class="xtm-btn wbs-vintage-knob" style="cursor:grab; touch-action:none; user-select:none;" filter="url(#knobDropShadow)">
        <!-- the part that turns is the slider for the keyboard and a screen reader; the MODE switch stays outside it -->
        <g class="xtm-knob-slider" role="slider" tabindex="0" aria-label="DR, dynamic range" aria-valuemin="-60" aria-valuemax="30">
        <title>DR · Dynamic Range (drag slowly or scroll to adjust)</title>
        <!-- Outer Skirt Base Disc -->
        <circle cx="0" cy="0" r="76" fill="url(#skirtGrad)" stroke="#090a0b" stroke-width="1.2" />
        <!-- Subtle Specular Rim Highlight on Skirt -->
        <path d="M -70,-30 A 76,76 0 0 1 62,-44" fill="none" stroke="#52565c" stroke-width="1.1" stroke-opacity="0.65" />

        <!-- Fluted Barrel & Glossy Cap (Centered at 0, 0 to align with arrow pointer) -->
        <g id="wbs_vintage_knob_rotor" transform="rotate(15)">
          <!-- Fluted Ribs / Scallops around Barrel -->
          <g fill="url(#knobBodyGrad)" stroke="#0b0c0d" stroke-width="0.8">
            <circle cx="0" cy="0" r="47" />
            <!-- 14 Molded Grip Ribs -->
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(0)" />
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(25.7)" />
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(51.4)" />
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(77.1)" />
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(102.8)" />
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(128.5)" />
            <rect x="-5" y="-50" width="10" height="100" rx="4" transform="rotate(154.2)" />
          </g>

          <!-- Front Glossy Cap -->
          <circle cx="0" cy="0" r="41" fill="url(#knobCapGrad)" stroke="#070809" stroke-width="1.2" />
          <!-- Chamfered Cap Rim Highlight -->
          <path d="M -32,-24 A 40,40 0 0 1 34,-20" fill="none" stroke="#686d75" stroke-width="1.2" />
        </g>

        <!-- White Silk Screen Pointer Arrow & Radial Line Rendered ON TOP of Knob Detail -->
        <g id="wbs_vintage_knob_pointer" transform="rotate(15)">
          <!-- White Radial Indicator Line on Cap & Top Flute running straight to middle of arrow head -->
          <line x1="0" y1="2" x2="0" y2="-40" stroke="#f2f0ea" stroke-width="3.2" stroke-linecap="round" />
          <line x1="0" y1="-39" x2="0" y2="-55" stroke="#eceae2" stroke-width="2.8" stroke-linecap="butt" />
          <!-- White Triangular Pointer on Skirt -->
          <polygon points="0,-74 -8.5,-54 8.5,-54" fill="#eceae2" stroke="#18191b" stroke-width="0.6" />
        </g>
        </g>
        <!-- the middle of the knob is the MODE switch (user, 2026-12-24); the rest of the knob turns -->
        <circle class="xtm-btn xtm-knob-mode" data-btn="MODE" cx="0" cy="0" r="30" fill="transparent" style="cursor:pointer" role="button" tabindex="0" aria-label="MODE (middle of the knob)"><title>MODE: the next bucket (Control: the one before; hold: SETUP)</title></circle>
      </g>
    </g>

    <!-- 2. AC Pilot Indicator Lamp Assembly (Placed in Right Margin at cx=1785, cy=180) -->
    <g id="ac-pilot-lamp" class="wbs-ac-pilot-lamp xtm-btn" data-btn="RACKS" style="cursor:pointer" role="button" tabindex="0" aria-label="The next bucket" transform="translate(1785, 180)" filter="url(#lampDropShadow)">
      <title>AC: the next bucket</title>
      <!-- Outer Chrome Mounting Collar / Nut -->
      <ellipse cx="-4" cy="-1" rx="17.5" ry="18.5" fill="url(#chromeBezelGrad)" stroke="#383c42" stroke-width="0.9" />
      <!-- Inner Bezel Step -->
      <ellipse cx="-1" cy="0" rx="13.5" ry="14.5" fill="#70767e" stroke="#2c3036" stroke-width="0.8" />
      <!-- Protruding Clear/Frosted Cylindrical Glass Jewel Lens -->
      <ellipse cx="5" cy="3" rx="11.5" ry="12.2" fill="${isPowered ? 'url(#lensOnGrad)' : 'url(#lensGrad)'}" stroke="#88909a" stroke-width="0.9" />
      ${isPowered ? `<circle cx="5" cy="3" r="16" fill="#f59e0b" opacity="0.32" filter="url(#xglow)" pointer-events="none" />` : ''}
      <!-- Internal Bulb Filament / Refractor Ring -->
      <ellipse cx="6" cy="3" rx="6.2" ry="6.8" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.85" />
      <circle cx="5" cy="2" r="2.8" fill="#ffffff" fill-opacity="0.9" />

      <!-- "AC" Panel Silkscreen Label -->
      <text x="0" y="38" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="12.5" font-weight="700" fill="#2A2B2A" text-anchor="middle" letter-spacing="0.8">AC</text>
    </g>

    <!-- 4. Lower Input 1 2 3 4 Wink Switch Selector Assembly Across the Bottom -->
    ${renderWinkSwitchCluster(isPowered)}
  </g>`;
}

/** Gives the SVG of the 4 wink switches (INPUT 1 to 4) with their captions. Why: the vintage centre and the style guide show it. */
export function renderWinkSwitchCluster(isPowered = true): string {
  const font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;
  // The captions show the input assigned to each button (hold or right-click a button to choose).
  const switches = [1, 2, 3, 4].map((number) => ({ number: number, sub: escapeMarkup(inputCaption(number)) }));

  const top = 362;
  const buttonWidth = 78;
  const buttonHeight = 38; // Short buttons, as specified.
  const totalWidth = buttonWidth * 4; // 312 pixels wide, centred at 1600.
  const startLeft = 1600 - totalWidth / 2; // 1444

  let out = `
    <!-- INPUT SELECTOR Header & Hairline Rules (Above switches) -->
    <g ${font}>
      <line x1="1400" y1="338" x2="1515" y2="338" stroke="#8C897B" stroke-width="1.2" stroke-opacity="0.8" />
      <text x="1600" y="341.5" font-size="10.5" font-weight="700" fill="#2A2B2A" text-anchor="middle" letter-spacing="2.5">INPUT SELECTOR</text>
      <line x1="1685" y1="338" x2="1800" y2="338" stroke="#8C897B" stroke-width="1.2" stroke-opacity="0.8" />
    </g>

    <!-- Continuous Outer Recessed Bezel Housing for 4 Butted Switches -->
    <rect x="${startLeft - 2}" y="${top - 2}" width="${totalWidth + 4}" height="${buttonHeight + 4}" rx="4" fill="#0c0e11" stroke="#2c323b" stroke-width="1.4" filter="url(#winkButtonShadow)" />
    <rect x="${startLeft}" y="${top}" width="${totalWidth}" height="${buttonHeight}" rx="2.5" fill="#060709" />
  `;

  switches.forEach((sw, switchIndex) => {
    // The buttons touch: no gap.
    const left = startLeft + switchIndex * buttonWidth;
    const inputNumber = sw.number;
    const middleTop = top + buttonHeight / 2;

    out += `
      <!-- WINK SWITCH: INPUT ${inputNumber} -->
      <g class="xtm-btn wink-switch ${inputNumber === 1 ? 'wink-open' : ''}" id="wink_btn_${inputNumber}" data-btn="INPUT_${inputNumber}" data-input="${inputNumber}" style="cursor:pointer" role="button" tabindex="0" aria-label="Input ${inputNumber} (${sw.sub})">
        <title>Input ${inputNumber}: ${sw.sub} (Wink Selector Switch)</title>

        <!-- Divider line between butted switch cells -->
        ${switchIndex > 0 ? `<line x1="${left}" y1="${top}" x2="${left}" y2="${top + buttonHeight}" stroke="#1e2229" stroke-width="1.2" />` : ''}

        <!-- Aperture Clip Path -->
        <clipPath id="wink_clip_${inputNumber}">
          <rect x="${left}" y="${top}" width="${buttonWidth}" height="${buttonHeight}" rx="2" />
        </clipPath>

        <!-- Top Inset Shadow (Visible when switch depresses / pushes downward into aperture) -->
        <rect class="wink-depressed-shadow" x="${left}" y="${top}" width="${buttonWidth}" height="6" fill="url(#depressedShadowGrad)" opacity="0" pointer-events="none" />

        <!-- Button Cap Body (Pushes downward when selected) -->
        <g class="wink-button-cap" clip-path="url(#wink_clip_${inputNumber})">
          <!-- 1. Illuminated Active Neon Core (Revealed when selected / active) -->
          <rect class="wink-neon-core" x="${left}" y="${top}" width="${buttonWidth}" height="${buttonHeight}" fill="${isPowered ? 'url(#winkNeonGrad)' : '#0f2416'}" ${isPowered ? 'filter="url(#winkGlow)"' : ''} />
          <rect x="${left}" y="${top}" width="${buttonWidth}" height="${buttonHeight}" fill="none" stroke="#86efac" stroke-width="1" opacity="0.6" />

          <!-- Inside Illuminated Numeral & Label -->
          <text class="wink-text-inside" x="${left + buttonWidth / 2}" y="${top + 22}" ${font} font-size="18" font-weight="900" fill="#ffffff" text-anchor="middle" letter-spacing="1" filter="drop-shadow(0 1px 2px rgba(0,0,0,0.7))">${inputNumber}</text>
          <text class="wink-subtext-inside" x="${left + buttonWidth / 2}" y="${top + 32}" ${font} font-size="7.5" font-weight="800" fill="#dcfce7" text-anchor="middle" letter-spacing="1">${sw.sub}</text>

          <!-- 2. Mechanical Eyelids / Shutters (Slide open vertically when active) -->
          <!-- Top Shutter Blade -->
          <g class="wink-shutter-top">
            <rect x="${left}" y="${top}" width="${buttonWidth}" height="${buttonHeight / 2}" fill="url(#winkShutterGrad)" stroke="#111317" stroke-width="0.5" />
            <line x1="${left + 2}" y1="${top + 1.5}" x2="${left + buttonWidth - 2}" y2="${top + 1.5}" stroke="#475569" stroke-width="0.8" stroke-opacity="0.6" />
          </g>

          <!-- Bottom Shutter Blade -->
          <g class="wink-shutter-bot">
            <rect x="${left}" y="${middleTop}" width="${buttonWidth}" height="${buttonHeight / 2}" fill="url(#winkShutterGrad)" stroke="#111317" stroke-width="0.5" />
            <line x1="${left + 2}" y1="${top + buttonHeight - 1}" x2="${left + buttonWidth - 2}" y2="${top + buttonHeight - 1}" stroke="#0b0d10" stroke-width="0.8" />
          </g>

          <!-- Center Meeting Slit Line (Visible when closed) -->
          <line class="wink-slit-line" x1="${left}" y1="${middleTop}" x2="${left + buttonWidth}" y2="${middleTop}" stroke="#0a0c0f" stroke-width="1.2" />

          <!-- Inactive / Closed Numeral Etched on Shutter Surface, its input's caption under it (product audit
               2026-12-10: keys 2-4 showed only a number, the caption hid behind the shutter) -->
          <text class="wink-text-closed" x="${left + buttonWidth / 2}" y="${top + 22}" ${font} font-size="18" font-weight="800" fill="#64748b" text-anchor="middle" letter-spacing="1">${inputNumber}</text>
          <text class="wink-text-closed wink-subtext-closed" x="${left + buttonWidth / 2}" y="${top + 32}" ${font} font-size="7.5" font-weight="800" fill="#94a3b8" text-anchor="middle" letter-spacing="1">${sw.sub}</text>

          <!-- 3. Convex Glass Lens Overlay with Specular Glint & Bezel Rim -->
          <rect class="wink-lens" x="${left}" y="${top}" width="${buttonWidth}" height="${buttonHeight}" fill="url(#winkGlassLens)" pointer-events="none" />
          <path class="wink-glint" d="M ${left + 4} ${top + 2.5} L ${left + buttonWidth - 4} ${top + 2.5}" stroke="rgba(255,255,255,0.4)" stroke-width="1" stroke-linecap="round" pointer-events="none" />
          <rect class="wink-bezel" x="${left}" y="${top}" width="${buttonWidth}" height="${buttonHeight}" fill="none" stroke="url(#winkBezelGrad)" stroke-width="1.2" pointer-events="none" />
        </g>
      </g>
      ${renderInputListKey(inputNumber, left + buttonWidth - 10, top + 8)}
    `;
  });

  return out;
}
