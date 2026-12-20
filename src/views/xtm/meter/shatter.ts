/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The broken glass of a VU (Volume Unit) meter, made at random: a spider-web fracture pattern that is different each time, with
 * radial cracks from the impact, jagged concentric rings, small branches and glints on the glass. The view can make
 * a new pattern and lets the glass heal (fade out) smoothly.
 *
 * Why: the broken glass is an effect of the VU meter, separate from its dial. The view shows it on meters 0 and 2.
 * Used by: views/xtm/meter/meter-shell.ts, views/xtm-view.ts.
 */

/** Gives the inside of the overlay: a new random fracture pattern around an impact near `centreLeft`, `centreTop`. */
export function generateShatterInner(centreLeft: number, centreTop: number, id: number): string {
  // The impact point: at random in the zone where the needle pins at +1 to +3 VU.
  const impactLeft = centreLeft + 55 + (Math.random() * 60);
  const impactTop = centreTop - 45 + (Math.random() * 45);

  const rayCount = 9 + Math.floor(Math.random() * 4); // 9 to 12 radial cracks
  const baseStep = (Math.PI * 2) / rayCount;

  interface Point { x: number; y: number }
  const rays: Point[][] = [];
  const rings = [22, 58, 112, 175, 245];

  // 1. Make random radial rays with jagged points between their ends.
  for (let rayIndex = 0; rayIndex < rayCount; rayIndex++) {
    const angle = (rayIndex * baseStep) + ((Math.random() - 0.5) * baseStep * 0.55);
    const rayPoints: Point[] = [{ x: impactLeft, y: impactTop }];
    let currentRadius = 0;
    const maximumRadius = 250 + Math.random() * 75;

    for (let step = 0; step < rings.length; step++) {
      currentRadius = rings[step] + (Math.random() - 0.5) * 16;
      if (currentRadius > maximumRadius) break;
      const jitteredAngle = angle + ((Math.random() - 0.5) * 0.28);
      rayPoints.push({
        x: Math.round(impactLeft + Math.cos(jitteredAngle) * currentRadius),
        y: Math.round(impactTop + Math.sin(jitteredAngle) * currentRadius)
      });
    }
    // The end point.
    const endRadius = maximumRadius + Math.random() * 30;
    const endAngle = angle + ((Math.random() - 0.5) * 0.35);
    rayPoints.push({
      x: Math.round(impactLeft + Math.cos(endAngle) * endRadius),
      y: Math.round(impactTop + Math.sin(endAngle) * endRadius)
    });
    rays.push(rayPoints);
  }

  // 2. Make the SVG (Scalable Vector Graphics) path data of the rays.
  let radialPath = '';
  for (const ray of rays) {
    radialPath += `M ${ray[0].x} ${ray[0].y} `;
    for (let pointIndex = 1; pointIndex < ray.length; pointIndex++) {
      radialPath += `L ${ray[pointIndex].x} ${ray[pointIndex].y} `;
    }
  }

  // 3. Make the jagged concentric fracture rings.
  let ringPath = '';
  for (let ringIndex = 1; ringIndex < rings.length; ringIndex++) {
    let started = false;
    for (let rayIndex = 0; rayIndex < rayCount; rayIndex++) {
      const ray = rays[rayIndex];
      const point = ray[ringIndex] || ray[ray.length - 1];
      if (!started) {
        ringPath += `M ${point.x} ${point.y} `;
        started = true;
      } else {
        ringPath += `L ${point.x} ${point.y} `;
      }
    }
    ringPath += 'Z ';
  }

  // 4. Make random small cracks that branch off the rays.
  let microPath = '';
  const shootCount = 12 + Math.floor(Math.random() * 8);
  for (let shootIndex = 0; shootIndex < shootCount; shootIndex++) {
    const ray = rays[Math.floor(Math.random() * rays.length)];
    const pointIndex = 1 + Math.floor(Math.random() * (ray.length - 2));
    const origin = ray[pointIndex];
    const shootAngle = (Math.random() * Math.PI * 2);
    const shootLength = 14 + Math.random() * 26;
    const shootEndLeft = Math.round(origin.x + Math.cos(shootAngle) * shootLength);
    const shootEndTop = Math.round(origin.y + Math.sin(shootAngle) * shootLength);
    microPath += `M ${origin.x} ${origin.y} L ${shootEndLeft} ${shootEndTop} `;
  }

  // 5. Make the glint polygons of the shards.
  let shardsPath = '';
  const shardCount = 3 + Math.floor(Math.random() * 3);
  for (let sh = 0; sh < shardCount; sh++) {
    const firstRay = Math.floor(Math.random() * (rayCount - 1));
    const secondRay = firstRay + 1;
    const depth = 1 + Math.floor(Math.random() * (rings.length - 2));
    const firstPoint = rays[firstRay][depth];
    const secondPoint = rays[firstRay][depth + 1] || rays[firstRay][depth];
    const thirdPoint = rays[secondRay][depth + 1] || rays[secondRay][depth];
    const fourthPoint = rays[secondRay][depth];
    if (firstPoint && secondPoint && thirdPoint && fourthPoint) {
      const opacity = (0.07 + Math.random() * 0.08).toFixed(2);
      shardsPath += `<polygon points="${firstPoint.x},${firstPoint.y} ${secondPoint.x},${secondPoint.y} ${thirdPoint.x},${thirdPoint.y} ${fourthPoint.x},${fourthPoint.y}" fill="#ffffff" opacity="${opacity}"/>`;
    }
  }

  return `
    <!-- Subtle fractured glass desaturation / micro-crystalline veil -->
    <radialGradient id="shatterGlow_${id}" cx="${impactLeft.toFixed(1)}" cy="${impactTop.toFixed(1)}" r="230" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.38"/>
      <stop offset="25%" stop-color="#ffffff" stop-opacity="0.20"/>
      <stop offset="60%" stop-color="#c8e4f5" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.0"/>
    </radialGradient>
    <circle cx="${impactLeft.toFixed(1)}" cy="${impactTop.toFixed(1)}" r="225" fill="url(#shatterGlow_${id})"/>

    <!-- Primary Impact Center Crater -->
    <circle cx="${impactLeft.toFixed(1)}" cy="${impactTop.toFixed(1)}" r="4.5" fill="#ffffff" opacity="0.95"/>
    <circle cx="${impactLeft.toFixed(1)}" cy="${impactTop.toFixed(1)}" r="9.5" fill="none" stroke="#ffffff" stroke-width="2.2" opacity="0.88"/>
    <circle cx="${impactLeft.toFixed(1)}" cy="${impactTop.toFixed(1)}" r="16" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.75"/>

    <!-- Dark Crevice Fracture Shadows (Depth behind cracks) -->
    <g stroke="#05070a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" fill="none">
      <path d="${radialPath}"/>
      <path d="${ringPath}"/>
      <path d="${microPath}"/>
    </g>

    <!-- Sharp White Specular Fractures & Cracks (Light-catching glass edges) -->
    <g stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.95" fill="none">
      <path d="${radialPath}"/>
      <path d="${ringPath}"/>
    </g>

    <!-- Fine Micro-Fissures -->
    <path d="${microPath}" stroke="#ffffff" stroke-width="0.8" opacity="0.8" fill="none"/>

    <!-- Specular Shard Highlights (Prismatic glass facets) -->
    ${shardsPath}
  `;
}

/** Gives the hidden overlay group of meter `id`, clipped to its glass. Why: the view shows it when the glass breaks. */
export function renderGlassShatter(centreLeft: number, centreTop: number, id: number): string {
  return `
    <!-- VU Meter Shattered Glass Fracture Overlay with Smooth Self-Healing Support (Clipped strictly to glass pane) -->
    <g class="vu-glass-shatter" id="vu_shatter_${id}" data-cx="${centreLeft}" data-cy="${centreTop}" data-id="${id}" clip-path="url(#xshatter_clip_${id})" style="display: none; opacity: 0; transition: opacity 1.8s ease-out; pointer-events: none;">
      ${generateShatterInner(centreLeft, centreTop, id)}
    </g>
  `;
}

/** Puts a new random pattern into the overlay `el`. Why: each break looks different. */
export function updateRandomShatter(element: SVGElement, centreLeft: number, centreTop: number, id: number): void {
  element.innerHTML = generateShatterInner(centreLeft, centreTop, id);
}
