/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The centre console sections of the McCurdy themes:
 * 1. McCurdyRadio.com (the ATS-100 cream console):
 *    - The red 2-digit LED RANGE window (xmc_digits).
 *    - The UP / DOWN arrows.
 *    - The blue INPUT box with four phone jacks, one for each input (INPUT_1 … INPUT_4).
 * 2. McCurdyRadio.ca (the all-blue studio panel):
 *    - The 31-step attenuator knob with two concentric scales, as on the McCurdy SA14023 Model 023: the outer scale
 *      -50 to +10 (-20 at 9 o'clock), the inner scale -30 to +30, radial ticks, a silver skirt with a black pointer,
 *      a barrel with 14 flutes and a gold rim with a yellow cap.
 *    - The push-button input selectors 1, 2, 3, 4 below the knob.
 *    - No red RANGE digits (only the .com ATS-100 has them).
 *
 * Why: each McCurdy theme has its own centre. CSS (Cascading Style Sheets) shows one of the two (mc-com-only, mc-ca-only).
 * Used by: views/xtm/shell/center-console.ts, views/xtm-view.ts.
 */
import { inputCaption } from '../../../../app/input-assign';
import { MCCURDY_WINDOW } from '../../layout/mccurdy-layout';
import { escapeMarkup } from '../../../../core/escape-markup';
import { renderInputListKey } from '../input-list-key';

/** Gives the outline of a fluted barrel (count flutes of fluteDepth on radius baseR), centred on 0, 0. */
function buildFlutedPath(baseRadius: number, fluteDepth: number, count: number): string {
  const samples = count * 16;
  let path = '';
  for (let sampleIndex = 0; sampleIndex <= samples; sampleIndex++) {
    const theta = (sampleIndex / samples) * Math.PI * 2 - Math.PI / 2;
    const radius = baseRadius + fluteDepth * Math.cos(count * (theta + Math.PI / 2));
    const pointLeft = (radius * Math.cos(theta)).toFixed(2);
    const pointTop = (radius * Math.sin(theta)).toFixed(2);
    path += sampleIndex === 0 ? `M ${pointLeft},${pointTop}` : ` L ${pointLeft},${pointTop}`;
  }
  return path + ' Z';
}

/** Gives the SVG (Scalable Vector Graphics) of the McCurdyRadio.com centre (the ATS-100 cream console). Why: the theme-mccurdy centre. */
export function renderMcCurdyComCenter(): string {
  const font = `font-family="Helvetica, Arial, sans-serif" font-weight="700"`;
  const window = MCCURDY_WINDOW;

  return `<g class="mc-com-only">
      <defs>
        <linearGradient id="mc_led" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#221011"/><stop offset="50%" stop-color="#36181a"/><stop offset="100%" stop-color="#1e0d0e"/>
        </linearGradient>
        <filter id="mc_redglow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <!-- RANGE section: rounded border around the LED window and UP/DOWN buttons -->
      <rect class="mc-range-box" x="1494" y="66" width="212" height="200" rx="14" fill="#e9e5da" stroke="#232325" stroke-width="3"/>
      <!-- RANGE LED window -->
      <rect x="${window.left - 4}" y="${window.top - 4}" width="${window.width + 8}" height="${window.height + 8}" rx="3" fill="#1b1c1e"/>
      <rect x="${window.left}" y="${window.top}" width="${window.width}" height="${window.height}" rx="2" fill="url(#mc_led)"/>
      <g id="xmc_digits" filter="url(#mc_redglow)"></g>
      <text class="mc-range-text" x="1600" y="${window.top + window.height + 22}" text-anchor="middle" ${font} font-size="17" letter-spacing="0.6" fill="#232325">RANGE</text>
      <!-- UP / DOWN arrows either side of the moved buttons -->
      <path class="mc-range-arrow" d="M1522 248 V214 M1514 224 L1522 212 L1530 224" stroke="#232325" stroke-width="3" fill="none"/>
      <path class="mc-range-arrow" d="M1678 212 V246 M1670 236 L1678 248 L1686 236" stroke="#232325" stroke-width="3" fill="none"/>
      <!-- INPUT box: four jacks, one per input (same INPUT_n buttons as the .ca selectors) -->
      <rect class="mc-input-box" x="1430" y="274" width="340" height="120" rx="8" fill="url(#mc_blue)" stroke="#1b1c1e" stroke-width="2.5"/>
      <text class="mc-input-text" x="1600" y="296" text-anchor="middle" ${font} font-size="16" fill="#181b1e">INPUT</text>
      ${[1, 2, 3, 4].map((jackIndex) => {
        const jackLeft = 1600 + (jackIndex - 2.5) * 80;
        return `
      <text class="mc-input-text" x="${jackLeft}" y="386" text-anchor="middle" ${font} font-size="15" fill="#181b1e">${jackIndex}</text>
      <g class="xtm-btn mc-jack" id="mc_jack_${jackIndex}" data-btn="INPUT_${jackIndex}" data-input="${jackIndex}" style="cursor:pointer" role="button" tabindex="0" aria-label="Input ${jackIndex}">
        <title>Input ${jackIndex}: ${escapeMarkup(inputCaption(jackIndex))}</title>
        <circle cx="${jackLeft}" cy="340" r="23" fill="url(#mc_jack)" stroke="#1b1c1e" stroke-width="2"/>
      </g>
      ${renderInputListKey(jackIndex, jackLeft + 30, 320)}`;
      }).join('')}
    </g>`;
}

/** Gives the SVG of the McCurdyRadio.ca centre (the all-blue panel, the attenuator in the centre, the input selectors below). Why: the McCurdy .ca theme. */
export function renderMcCurdyCaCenter(): string {
  const font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;

  // Centred horizontally in the centre bay (x 1350 to 1850, centre 1600).
  // 30 % larger. ky = 186 leaves space for the input buttons below (by = 374).
  const knobLeft = 1600, knobTop = 186;

  let scaleTicks = '';
  // British Ward Beck: each numbered step's line runs on from the scale to the knob's centre, under the knob (user,
  // 2026-12-20: "the lines need to extend to the knob's center under the knob"); hidden in the other themes.
  let scaleRays = '';
  let scaleInnerNumbers = '';
  let scaleOuterNumbers = '';

  // 31 steps in 270°, clockwise from 135° (4:30) to 405° = 45° (1:30).
  // Step 0:  135° (4:30)  -> outer -50, inner -30
  // Step 5:  180° (6:00)  -> outer -40, inner -20
  // Step 15: 270° (9:00)  -> outer -20, inner 0 (horizontal, left)
  // Step 25: 360° (12:00) -> outer 0,   inner +20 (centre, top)
  // Step 30: 405° (1:30)  -> outer +10, inner +30
  // All radii are 30 % larger (× 1.30).
  const outerNumberRadius = 164;
  const tickOuterRadius = 150;
  const majorTickInnerRadius = 135;
  const minorTickInnerRadius = 139;
  const innerNumberRadius = 120;

  for (let stepIndex = 0; stepIndex <= 30; stepIndex++) {
    const clockDegrees = 135 + stepIndex * 9;
    const radians = (clockDegrees * Math.PI) / 180;
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);

    const outerValue = -50 + stepIndex * 2;
    const innerValue = -30 + stepIndex * 2;

    const outerText = (outerValue > 0 ? '+' : '') + outerValue;
    const innerText = (innerValue > 0 ? '+' : '') + innerValue;

    const isMajor = (stepIndex % 5 === 0);
    const tickInnerRadius = isMajor ? majorTickInnerRadius : minorTickInnerRadius;

    // The radial ticks (from the centre outward, on the panel).
    const tickStartLeft = (knobLeft + tickInnerRadius * sine).toFixed(1);
    const tickStartTop = (knobTop - tickInnerRadius * cosine).toFixed(1);
    const tickEndLeft = (knobLeft + tickOuterRadius * sine).toFixed(1);
    const tickEndTop = (knobTop - tickOuterRadius * cosine).toFixed(1);

    // each ray is 100 units long, from the scale in toward the centre (user, 2026-12-22: "the lines should be just 100 pixels long towards the center in this bwb knob")
    const rayStartLeft = (knobLeft + (tickOuterRadius - 100) * sine).toFixed(1), rayStartTop = (knobTop - (tickOuterRadius - 100) * cosine).toFixed(1);
    if (isMajor) scaleRays += `<line class="mc-uk-ray" display="none" x1="${rayStartLeft}" y1="${rayStartTop}" x2="${tickEndLeft}" y2="${tickEndTop}"/>`;
    scaleTicks += `<line x1="${tickStartLeft}" y1="${tickStartTop}" x2="${tickEndLeft}" y2="${tickEndTop}" stroke="#ffffff" stroke-width="${isMajor ? '2.2' : '1.3'}" stroke-opacity="${isMajor ? '0.95' : '0.8'}"/>`;

    // The numbers of the inner scale (r = 120).
    const innerLabelLeft = (knobLeft + innerNumberRadius * sine).toFixed(1);
    const innerLabelTop = (knobTop - innerNumberRadius * cosine + 3.5).toFixed(1);
    // The reference step: +4 (dBu) on the inner scale, −16 (dBFS) on the outer, bigger and bold, the +4 orange (user,
    // 2026-12-20: "+4 should be special, -16 dBFS should be special", "4 should be orange", "bigger and bold only").
    const isReference = innerValue === 4;
    scaleInnerNumbers += isReference
      ? `<text class="mc-scale-reference" x="${innerLabelLeft}" y="${innerLabelTop}" font-size="14" font-weight="900" fill="#f97316" text-anchor="middle">${innerText}</text>`
      : `<text x="${innerLabelLeft}" y="${innerLabelTop}" font-size="${Math.abs(innerValue) >= 10 ? '10' : '11'}" font-weight="700" fill="#cbd5e1" text-anchor="middle">${innerText}</text>`;

    // The numbers of the outer scale (r = 164).
    const outerLabelLeft = (knobLeft + outerNumberRadius * sine).toFixed(1);
    const outerLabelTop = (knobTop - outerNumberRadius * cosine + 4.0).toFixed(1);
    scaleOuterNumbers += isReference
      ? `<text class="mc-scale-reference" x="${outerLabelLeft}" y="${outerLabelTop}" font-size="15" font-weight="900" fill="#f8fafc" text-anchor="middle">${outerText}</text>`
      : `<text x="${outerLabelLeft}" y="${outerLabelTop}" font-size="${Math.abs(outerValue) >= 10 ? '11' : '12'}" font-weight="800" fill="#f8fafc" text-anchor="middle">${outerText}</text>`;
  }

  // The barrel with 14 flutes (30 % larger: baseRadius = 63.7, fluteDepth = 3.38, count = 14).
  const flutedPath = buildFlutedPath(63.7, 3.38, 14);
  let grooves = '';
  for (let gripIndex = 0; gripIndex < 14; gripIndex++) {
    const angle = (gripIndex * 360) / 14 + 360 / 28;
    const radians = (angle * Math.PI) / 180;
    grooves += `<line x1="${(55.9 * Math.cos(radians)).toFixed(2)}" y1="${(55.9 * Math.sin(radians)).toFixed(2)}" x2="${(63.7 * Math.cos(radians)).toFixed(2)}" y2="${(63.7 * Math.sin(radians)).toFixed(2)}"/>`;
  }

  return `<g class="mc-ca-only">
      <defs>
        <linearGradient id="mc_skirt_silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d8dce2"/><stop offset="45%" stop-color="#bfc4cd"/><stop offset="100%" stop-color="#9aa0ab"/>
        </linearGradient>
        <linearGradient id="mc_barrel_grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b6bbc4"/><stop offset="100%" stop-color="#888e99"/>
        </linearGradient>
        <linearGradient id="mc_gold_rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d97706"/><stop offset="50%" stop-color="#b45309"/><stop offset="100%" stop-color="#78350f"/>
        </linearGradient>
        <linearGradient id="mc_yellow_cap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="30%" stop-color="#facc15"/>
          <stop offset="70%" stop-color="#eab308"/>
          <stop offset="100%" stop-color="#ca8a04"/>
        </linearGradient>
      </defs>

      <!-- ================================================================= -->
      <!-- CENTERPIECE: CENTERED MCCURDY ATTENUATOR KNOB & DUAL SCALE       -->
      <!-- (30% larger, engraved directly on blue panel with no disc shadow) -->
      <!-- ================================================================= -->
      <g id="mccurdy-vintage-knob-assembly" class="xtm-btn mccurdy-knob" style="cursor:grab; touch-action:none; user-select:none;">
        <title>McCurdy Dual-Concentric Attenuator (-50 to +10 dB / -30 to +30 dB)</title>

        <!-- Silkscreen Scales Group (Inner -30 to +30, Outer -50 to +10) -->
        <g id="mc-knob-scales" ${font}>
          <g id="mc_scale_rays">${scaleRays}</g>
          ${scaleTicks}
          <g id="mc_scale_inner_group">${scaleInnerNumbers}</g>
          <g id="mc_scale_outer_group">${scaleOuterNumbers}</g>
        </g>

        <!-- the part that turns is the slider for the keyboard and a screen reader; the MODE switch stays outside it -->
        <g class="xtm-knob-slider" role="slider" tabindex="0" aria-label="Attenuator" aria-valuemin="-60" aria-valuemax="30">
        <!-- Silver Skirt Base Disc (r=92, 30% larger) with Inner Bevel Line -->
        <circle cx="${knobLeft}" cy="${knobTop}" r="92" fill="url(#mc_skirt_silver)" stroke="#555a64" stroke-width="1.6"/>
        <circle cx="${knobLeft}" cy="${knobTop}" r="72" fill="none" stroke="#8a909c" stroke-width="1.1"/>

        <!-- Rotating 14-Flute Barrel Body with Solid Triangle Pointer and Yellow Cap -->
        <g id="mccurdy_vintage_knob_rotor" data-cx="${knobLeft}" data-cy="${knobTop}" transform="translate(${knobLeft}, ${knobTop})">
          <!-- Solid Black Pointer Arrow at 9 o'clock (-91px to -72px on rotating skirt) -->
          <polygon points="-91,0 -72,-9 -72,9" fill="#141517"/>

          <!-- 14-Flute Barrel Body (30% larger) -->
          <path d="${flutedPath}" fill="url(#mc_barrel_grad)" stroke="#4b505a" stroke-width="1.4"/>
          <g stroke="#666c77" stroke-width="1.2" stroke-linecap="round">
            ${grooves}
          </g>

          <!-- Outer Raised Gold Bezel Ring (r=46) & Specular Highlight -->
          <circle cx="0" cy="0" r="46" fill="none" stroke="url(#mc_gold_rim)" stroke-width="2.6"/>
          <path d="M -32.5,-32.5 A 46,46 0 0 1 32.5,-32.5" fill="none" stroke="#fde68a" stroke-width="1.6" stroke-opacity="0.85"/>

          <!-- Bright Cadmium Yellow Cap Face (r=43) matching authentic vintage hardware -->
          <circle cx="0" cy="0" r="43" fill="url(#mc_yellow_cap)" stroke="#9c7a0b" stroke-width="1.0"/>

          <!-- Solid Black Index Line pointing at 9 o'clock (aligned with skirt pointer) -->
          <line x1="-4" y1="0" x2="-40" y2="0" stroke="#141517" stroke-width="3" stroke-linecap="round"/>
          <!-- British Ward Beck: the red Marconi knob with two wings (user, 2026-12-17). Only css/themes/wbs-uk.css shows it.
               Its white line points at 9 o'clock, as the index line above. -->
          <g class="mc-uk-wing" display="none" stroke="none">
            <defs>
              <linearGradient id="mc_uk_wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8323a"/><stop offset="0.45" stop-color="#75161d"/><stop offset="1" stop-color="#3a080c"/></linearGradient>
              <linearGradient id="mc_uk_crown" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4525a"/><stop offset="0.5" stop-color="#a8222b"/><stop offset="1" stop-color="#6b1118"/></linearGradient>
              <radialGradient id="mc_uk_cap" cx="0.4" cy="0.35" r="0.65"><stop offset="0" stop-color="#cc474f"/><stop offset="0.6" stop-color="#a01f28"/><stop offset="1" stop-color="#701219"/></radialGradient>
            </defs>
            <circle r="92" fill="#cbd5e1" fill-opacity="0.22" stroke="#8b98a6" stroke-width="1.6"/>
            <ellipse cx="2" cy="5" rx="88" ry="60" fill="#05080c" fill-opacity="0.4"/>
            <g fill="url(#mc_uk_wall)" stroke="#16070a" stroke-width="1.6"><rect x="-90" y="-22" width="180" height="44" rx="7"/><circle r="56"/></g>
            <g fill="url(#mc_uk_crown)"><rect x="-86" y="-18" width="172" height="36" rx="5"/><circle r="52"/></g>
            <circle r="44" fill="url(#mc_uk_cap)" stroke="#4a0c12" stroke-width="2.4"/>
            <path d="M-31-31A44 44 0 0 1 31-31" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M-87-2.6L-47-2.2L-47 2.2L-87 2.6Z" fill="#f8fafc"/>
          </g>
        </g>
        </g>
        <!-- the middle of the knob is the MODE switch (user, 2026-12-24); the rest of the knob turns -->
        <circle class="xtm-btn xtm-knob-mode" data-btn="MODE" cx="${knobLeft}" cy="${knobTop}" r="36" fill="transparent" style="cursor:pointer" role="button" tabindex="0" aria-label="MODE (middle of the knob)"><title>MODE: the next bucket (Control: the one before; hold: SETUP)</title></circle>
      </g>

      <!-- ================================================================= -->
      <!-- BOTTOM SECTION: INPUT 1 2 3 4 SELECTORS (CENTERED BELOW)          -->
      <!-- ================================================================= -->
      <g id="mc-bottom-selectors" ${font}>
        ${[1, 2, 3, 4].map(stepIndex => {
          const buttonLeft = 1600 + (stepIndex - 2.5) * 72;
          const buttonTop = 374;
          return `
        <g class="xtm-btn mc-selector-btn ${stepIndex === 1 ? 'mc-btn-latched' : ''}" id="mc_input_btn_${stepIndex}" data-btn="INPUT_${stepIndex}" data-input="${stepIndex}" style="cursor:pointer" transform="translate(${buttonLeft}, ${buttonTop})" role="button" tabindex="0" aria-label="Input ${stepIndex}">
          <title>Input ${stepIndex} Selector Switch (Push to select, snaps up when another is pushed)</title>
          <!-- Outer Bezel & Well -->
          <circle cx="0" cy="0" r="17" fill="url(#chromeMetalGrad)" stroke="#152636" stroke-width="1.3"/>
          <circle cx="0" cy="0" r="13" fill="#0d141c" stroke="#080e14" stroke-width="1"/>
          <!-- Pushbutton Cap (Latches down / snaps up) -->
          <circle class="mc-btn-cap" cx="0" cy="0" r="10.5" fill="#1e293b" stroke="#475569" stroke-width="1"/>
          <text class="mc-btn-label" x="0" y="4" font-size="11.5" font-weight="900" fill="#f8fafc" text-anchor="middle">${stepIndex}</text>
          <!-- Input Label Below Switch -->
          <text x="0" y="27" font-size="9.5" font-weight="700" fill="#cbd5e1" text-anchor="middle" letter-spacing="0.5">${escapeMarkup(inputCaption(stepIndex))}</text>
        </g>
        ${renderInputListKey(stepIndex, buttonLeft + 25, buttonTop - 8)}`;
        }).join('')}
      </g>
    </g>`;
}

/** Gives both McCurdy centres. Why: the centre console draws both; CSS shows the one of the theme. */
export function renderMcCurdyCenter(): string {
  return renderMcCurdyComCenter() + renderMcCurdyCaCenter();
}
