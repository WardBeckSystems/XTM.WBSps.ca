/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy Radio extended-range 31-step attenuator with two scales (Model 023 / SA14023):
 * - A light-grey skirt (r = 60).
 * - A barrel with 14 flutes and molded grooves.
 * - A cadmium-yellow bezel ring with a highlight, and a yellow cap.
 * - A black index pointer on the skirt and a hollow black triangle on the cap.
 * - A ring of two concentric 31-step scales (-30 to +30 inner, -50 to +10 outer).
 *
 * Why: the dual-knob section, the dual-channel centre and the style guide show the same knob.
 * Used by: controls/mccurdy-dual-knobs.ts, controls/mccurdy-dual-channel-center.ts, controls/index.ts,
 * styleguide/controls.ts.
 */

/**
 * Gives the SVG (Scalable Vector Graphics) path of a fluted knob outline: a circle of baseRadius with fluteCount waves of fluteDepth.
 * Why: the barrel of the attenuator has flutes. The path is centred on 0, 0.
 */
export function buildFlutedKnobPath(baseRadius: number, fluteDepth: number, fluteCount: number): string {
  const samples = fluteCount * 16;
  let path = '';
  for (let sampleIndex = 0; sampleIndex <= samples; sampleIndex++) {
    const theta = (sampleIndex / samples) * Math.PI * 2 - Math.PI / 2;
    const radius = baseRadius + fluteDepth * Math.cos(fluteCount * (theta + Math.PI / 2));
    const pointLeft = (radius * Math.cos(theta)).toFixed(2);
    const pointTop = (radius * Math.sin(theta)).toFixed(2);
    path += sampleIndex === 0 ? `M ${pointLeft},${pointTop}` : ` L ${pointLeft},${pointTop}`;
  }
  return path + ' Z';
}

/**
 * Gives the SVG of the two concentric scales around the attenuator.
 * Why: the active range ('low' = outer scale, 'high' = inner scale) shows bright; the other scale shows dim.
 */
export function renderMcCurdyDualScale(centreLeft: number, centreTop: number, activeRange: 'low' | 'high' = 'low', color = '#edeae0'): string {
  const font = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;
  let markup = `<g class="mccurdy-dual-scale" ${font} font-weight="700">`;

  // 31 detents in 337.5° = 11.25° for each step (from -258.75° to +78.75°).
  // Click 15 = -90° (9 o'clock).
  for (let stepIndex = 0; stepIndex <= 30; stepIndex++) {
    const degrees = -258.75 + stepIndex * 11.25;
    const radians = ((degrees - 90) * Math.PI) / 180;
    const lowValue = -50 + stepIndex * 2;
    const highValue = -30 + stepIndex * 2;

    const lowText = (lowValue > 0 ? '+' : '') + lowValue;
    const highText = (highValue > 0 ? '+' : '') + highValue;

    // The tick lines.
    const tickStartLeft = centreLeft + 62 * Math.cos(radians);
    const tickStartTop = centreTop + 62 * Math.sin(radians);
    const tickEndLeft = centreLeft + 69.5 * Math.cos(radians);
    const tickEndTop = centreTop + 69.5 * Math.sin(radians);

    markup += `<line x1="${tickStartLeft.toFixed(1)}" y1="${tickStartTop.toFixed(1)}" x2="${tickEndLeft.toFixed(1)}" y2="${tickEndTop.toFixed(1)}" stroke="${color}" stroke-width="${stepIndex % 5 === 0 ? '1.8' : '1.1'}" />`;

    // The numbers of the inner scale (r = 79.5).
    const innerLabelLeft = centreLeft + 79.5 * Math.cos(radians);
    const innerLabelTop = centreTop + 79.5 * Math.sin(radians);
    const inOpacity = activeRange === 'high' ? '1' : '0.45';
    markup += `<text x="${innerLabelLeft.toFixed(1)}" y="${(innerLabelTop + 3.5).toFixed(1)}" font-size="${Math.abs(highValue) >= 10 ? '9.5' : '10.5'}" fill="${color}" fill-opacity="${inOpacity}" text-anchor="middle">${highText}</text>`;

    // The numbers of the outer scale (r = 96.5).
    const outerLabelLeft = centreLeft + 96.5 * Math.cos(radians);
    const outerLabelTop = centreTop + 96.5 * Math.sin(radians);
    const outOpacity = activeRange === 'low' ? '1' : '0.45';
    markup += `<text x="${outerLabelLeft.toFixed(1)}" y="${(outerLabelTop + 3.5).toFixed(1)}" font-size="${Math.abs(lowValue) >= 10 ? '9.5' : '10.5'}" fill="${color}" fill-opacity="${outOpacity}" text-anchor="middle">${lowText}</text>`;
  }

  markup += `</g>`;
  return markup;
}

/** Gives the SVG of the attenuator knob, turned by angleDeg. Why: the knob shows the step of the attenuator. */
export function renderMcCurdyAttenuatorKnob(centreLeft: number, centreTop: number, angleDegrees = -90): string {
  const flutePath = buildFlutedKnobPath(41.5, 2.0, 14);

  // 14 molded radial grooves on the flutes of the barrel.
  let grooves = '';
  for (let gripIndex = 0; gripIndex < 14; gripIndex++) {
    const angle = (gripIndex * 360) / 14 + 360 / 28;
    const radians = (angle * Math.PI) / 180;
    grooves += `<line x1="${(36 * Math.cos(radians)).toFixed(2)}" y1="${(36 * Math.sin(radians)).toFixed(2)}" x2="${(41 * Math.cos(radians)).toFixed(2)}" y2="${(41 * Math.sin(radians)).toFixed(2)}" />`;
  }

  return `
    <g class="mccurdy-attenuator-assembly" filter="url(#mainKnobShadow)">
      <!-- Light-Grey Skirt Base Flange (r=60) -->
      <circle class="knob-skirt-disc" cx="${centreLeft}" cy="${centreTop}" r="60" fill="url(#lightGreySkirt)" stroke="#85837a" stroke-width="1.1" />
      <circle cx="${centreLeft}" cy="${centreTop}" r="43.5" fill="none" stroke="#9e9b91" stroke-width="0.9" />

      <!-- Concentric Rotor Group -->
      <g id="knob-main-rotor" transform="translate(${centreLeft}, ${centreTop}) rotate(${angleDegrees.toFixed(1)})">
        <!-- Solid Black Triangular Index Pointer Printed on Skirt -->
        <polygon points="0,-59.5 -7.5,-43.5 7.5,-43.5" fill="#141517" />

        <!-- 14-Flute Barrel Body -->
        <path id="knob-main-flutes" class="knob-flute-body" d="${flutePath}" fill="url(#lightGreyBarrel)" stroke="#626059" stroke-width="1.1" />
        <g id="knob-main-grooves" class="knob-flute-stripe" stroke="#78766e" stroke-width="0.95" stroke-linecap="round">
          ${grooves}
        </g>

        <!-- Raised Cadmium Yellow Bezel Ring & Highlight (r=36) -->
        <circle class="knob-yellow-rim" cx="0" cy="0" r="36" fill="url(#yellowRimGrad)" stroke="#8a6c08" stroke-width="1" />
        <path d="M -26,-24 A 35,35 0 0 1 26,-24" fill="none" stroke="#fff3a8" stroke-width="1.2" stroke-opacity="0.8" />

        <!-- Recessed Textured Yellow Cap (r=31.8) -->
        <circle class="knob-yellow-cap" cx="0" cy="0" r="31.8" fill="url(#yellowCapGrad)" stroke="#9c7a0b" stroke-width="0.9" />

        <!-- Hollow Black Triangle Pointer (Matching Vintage Hardware Photo) -->
        <polygon points="0,-29 -8.5,14 8.5,14" fill="none" stroke="#161719" stroke-width="2.6" stroke-linejoin="round" />
        <!-- Radial Line Index Axis -->
        <line x1="0" y1="-29" x2="0" y2="-3" stroke="#161719" stroke-width="1.5" stroke-linecap="round" />
      </g>
    </g>`;
}
