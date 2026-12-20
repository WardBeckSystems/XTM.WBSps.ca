/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Ward-Beck Systems M405 rotary attenuator knob and its dial:
 * - A vintage black Bakelite skirt (r = 71).
 * - A barrel with 14 flutes (r = 44).
 * - A glossy cap with a white pointer line and an index triangle.
 * - The RANGE scale (- 0 +, 10 to 50 at the left, 10 to 30 at the right, dots at 2, 4, 6, 8), as on the
 *   engineering drawings of the Ward-Beck M405 console.
 *
 * Why: the M405 panel and the style guide show this knob. The small controls of the M405 are in wbs-m405-filter.ts.
 * Used by: controls/index.ts, styleguide/controls.ts.
 */

/** Gives the SVG (Scalable Vector Graphics) of the RANGE scale around the knob at `centreLeft`, `centreTop`. Why: the scale is fixed; the knob turns above it. */
export function renderWbsM405Scale(centreLeft: number, centreTop: number, color = '#3a3936'): string {
  const font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;
  let markup = `<g class="wbs-m405-scale" ${font} fill="${color}" stroke="${color}">
      <text x="${centreLeft}" y="${centreTop - 112}" font-size="13.5" font-weight="700" text-anchor="middle" stroke="none" letter-spacing="1">RANGE</text>
      <text x="${centreLeft - 13}" y="${centreTop - 96}" font-size="12" font-weight="600" text-anchor="middle" stroke="none">–</text>
      <text x="${centreLeft}" y="${centreTop - 95}" font-size="12.5" font-weight="700" text-anchor="middle" stroke="none">0</text>
      <text x="${centreLeft + 13}" y="${centreTop - 96}" font-size="12" font-weight="600" text-anchor="middle" stroke="none">+</text>

      <!-- Center Zero Index Line -->
      <g transform="translate(${centreLeft}, ${centreTop})">
        <line x1="0" y1="-68" x2="0" y2="-86" stroke-width="1.8" />
      </g>`;

  // The major ticks and labels at the left (-10 to -50).
  const leftAngles = [
    { deg: -36, label: '10' },
    { deg: -72, label: '20' },
    { deg: -108, label: '30' },
    { deg: -144, label: '40' },
    { deg: -180, label: '50' }
  ];

  leftAngles.forEach(({ deg: degrees, label }) => {
    markup += `
      <g transform="translate(${centreLeft}, ${centreTop}) rotate(${degrees})">
        <line x1="0" y1="-68" x2="0" y2="-86" stroke-width="1.6" />
        <text x="0" y="-91" font-size="12" font-weight="600" text-anchor="middle" stroke="none" transform="rotate(${-degrees}, 0, -95)">${label}</text>
      </g>`;
  });

  // The major ticks and labels at the right (+10 to +30).
  const rightAngles = [
    { deg: 36, label: '10' },
    { deg: 72, label: '20' },
    { deg: 108, label: '30' }
  ];

  rightAngles.forEach(({ deg: degrees, label }) => {
    markup += `
      <g transform="translate(${centreLeft}, ${centreTop}) rotate(${degrees})">
        <line x1="0" y1="-68" x2="0" y2="-86" stroke-width="1.6" />
        <text x="0" y="-91" font-size="12" font-weight="600" text-anchor="middle" stroke="none" transform="rotate(${-degrees}, 0, -95)">${label}</text>
      </g>`;
  });

  // The dots of the subdivisions (2, 4, 6, 8).
  for (let tickDegrees = -172.8; tickDegrees <= 108; tickDegrees += 7.2) {
    if (Math.abs(tickDegrees % 36) > 2) {
      markup += `
        <g transform="translate(${centreLeft}, ${centreTop}) rotate(${tickDegrees.toFixed(1)})">
          <circle cx="0" cy="-77" r="1.4" stroke="none" fill="${color}" opacity="0.8"/>
        </g>`;
    }
  }

  markup += `
      <text x="${centreLeft}" y="${centreTop + 104}" font-size="11.5" font-weight="600" text-anchor="middle" stroke="none" fill="${color}" letter-spacing="0.5">(dBm)</text>
    </g>`;

  return markup;
}

/** Gives the SVG of the M405 knob, turned by angleDeg. Why: the rotor turns; the skirt and the index arrow stay fixed. */
export function renderWbsM405Knob(centreLeft: number, centreTop: number, angleDegrees = 0): string {
  return `
    <g class="wbs-m405-knob-assembly" filter="url(#knobDropShadow)">
      <!-- Skirt Base Flange -->
      <circle cx="${centreLeft}" cy="${centreTop}" r="71" fill="url(#skirtGrad)" stroke="#090a0b" stroke-width="1.2" />
      <path d="M ${centreLeft - 65},${centreTop - 28} A 71,71 0 0 1 ${centreLeft + 58},${centreTop - 41}" fill="none" stroke="#52565c" stroke-width="1.1" stroke-opacity="0.65" />

      <!-- Fixed Index Arrow Triangle on Housing -->
      <g transform="translate(${centreLeft}, ${centreTop})">
        <polygon points="0,-69 -7,-52 7,-52" fill="#eceae2" stroke="#18191b" stroke-width="0.8" />
      </g>

      <!-- Rotating Fluted Knob Barrel & Cap Assembly -->
      <g class="wbs-m405-knob-rotor" transform="translate(${centreLeft}, ${centreTop}) rotate(${angleDegrees.toFixed(1)})">
        <!-- Fluted Knob Barrel -->
        <g fill="url(#knobBodyGrad)" stroke="#0b0c0d" stroke-width="0.8">
          <circle cx="0" cy="0" r="44" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(0)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(25.7)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(51.4)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(77.1)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(102.8)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(128.5)" />
          <rect x="-4.8" y="-47" width="9.6" height="94" rx="3.8" transform="rotate(154.2)" />
        </g>
        <!-- Glossy Face Cap Disc -->
        <circle cx="0" cy="0" r="38" fill="url(#knobCapGrad)" stroke="#070809" stroke-width="1.2" />
        <!-- Top Reflection Arc -->
        <path d="M -30,-22 A 37,37 0 0 1 32,-18" fill="none" stroke="#686d75" stroke-width="1.2" />
        <!-- Needle Pointer Line & Scallop Tip -->
        <line x1="0" y1="3" x2="0" y2="-37" stroke="#f2f0ea" stroke-width="3" stroke-linecap="round" />
        <line x1="0" y1="-38" x2="0" y2="-48" stroke="#dcdad2" stroke-width="2.4" stroke-linecap="round" />
      </g>
    </g>`;
}
