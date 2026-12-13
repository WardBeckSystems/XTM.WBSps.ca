/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The broken glass of a VU meter, made at random: a spider-web fracture pattern that is different each time, with
 * radial cracks from the impact, jagged concentric rings, small branches and glints on the glass. The view can make
 * a new pattern and lets the glass heal (fade out) smoothly.
 *
 * Why: the broken glass is an effect of the VU meter, separate from its dial. The view shows it on meters 0 and 2.
 * Used by: views/xtm/meter/meter-shell.ts, views/xtm-view.ts.
 */

/** Gives the inside of the overlay: a new random fracture pattern around an impact near cx, cy. */
export function generateShatterInner(cx: number, cy: number, id: number): string {
  // The impact point: at random in the zone where the needle pins at +1 to +3 VU.
  const ox = cx + 55 + (Math.random() * 60);
  const oy = cy - 45 + (Math.random() * 45);

  const numRays = 9 + Math.floor(Math.random() * 4); // 9 to 12 radial cracks
  const baseStep = (Math.PI * 2) / numRays;

  interface Pt { x: number; y: number }
  const rays: Pt[][] = [];
  const rings = [22, 58, 112, 175, 245];

  // 1. Make random radial rays with jagged points between their ends.
  for (let r = 0; r < numRays; r++) {
    const angle = (r * baseStep) + ((Math.random() - 0.5) * baseStep * 0.55);
    const rayPts: Pt[] = [{ x: ox, y: oy }];
    let curR = 0;
    const maxR = 250 + Math.random() * 75;

    for (let step = 0; step < rings.length; step++) {
      curR = rings[step] + (Math.random() - 0.5) * 16;
      if (curR > maxR) break;
      const jAng = angle + ((Math.random() - 0.5) * 0.28);
      rayPts.push({
        x: Math.round(ox + Math.cos(jAng) * curR),
        y: Math.round(oy + Math.sin(jAng) * curR)
      });
    }
    // The end point.
    const endR = maxR + Math.random() * 30;
    const endAng = angle + ((Math.random() - 0.5) * 0.35);
    rayPts.push({
      x: Math.round(ox + Math.cos(endAng) * endR),
      y: Math.round(oy + Math.sin(endAng) * endR)
    });
    rays.push(rayPts);
  }

  // 2. Make the SVG path data of the rays.
  let radialPathD = '';
  for (const ray of rays) {
    radialPathD += `M ${ray[0].x} ${ray[0].y} `;
    for (let p = 1; p < ray.length; p++) {
      radialPathD += `L ${ray[p].x} ${ray[p].y} `;
    }
  }

  // 3. Make the jagged concentric fracture rings.
  let ringPathD = '';
  for (let ringIdx = 1; ringIdx < rings.length; ringIdx++) {
    let started = false;
    for (let r = 0; r < numRays; r++) {
      const ray = rays[r];
      const pt = ray[ringIdx] || ray[ray.length - 1];
      if (!started) {
        ringPathD += `M ${pt.x} ${pt.y} `;
        started = true;
      } else {
        ringPathD += `L ${pt.x} ${pt.y} `;
      }
    }
    ringPathD += 'Z ';
  }

  // 4. Make random small cracks that branch off the rays.
  let microPathD = '';
  const numShoots = 12 + Math.floor(Math.random() * 8);
  for (let s = 0; s < numShoots; s++) {
    const ray = rays[Math.floor(Math.random() * rays.length)];
    const ptIdx = 1 + Math.floor(Math.random() * (ray.length - 2));
    const origin = ray[ptIdx];
    const shootAng = (Math.random() * Math.PI * 2);
    const shootLen = 14 + Math.random() * 26;
    const mx = Math.round(origin.x + Math.cos(shootAng) * shootLen);
    const my = Math.round(origin.y + Math.sin(shootAng) * shootLen);
    microPathD += `M ${origin.x} ${origin.y} L ${mx} ${my} `;
  }

  // 5. Make the glint polygons of the shards.
  let shardsD = '';
  const numShards = 3 + Math.floor(Math.random() * 3);
  for (let sh = 0; sh < numShards; sh++) {
    const r1 = Math.floor(Math.random() * (numRays - 1));
    const r2 = r1 + 1;
    const depth = 1 + Math.floor(Math.random() * (rings.length - 2));
    const p1 = rays[r1][depth];
    const p2 = rays[r1][depth + 1] || rays[r1][depth];
    const p3 = rays[r2][depth + 1] || rays[r2][depth];
    const p4 = rays[r2][depth];
    if (p1 && p2 && p3 && p4) {
      const op = (0.07 + Math.random() * 0.08).toFixed(2);
      shardsD += `<polygon points="${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}" fill="#ffffff" opacity="${op}"/>`;
    }
  }

  return `
    <!-- Subtle fractured glass desaturation / micro-crystalline veil -->
    <radialGradient id="shatterGlow_${id}" cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="230" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.38"/>
      <stop offset="25%" stop-color="#ffffff" stop-opacity="0.20"/>
      <stop offset="60%" stop-color="#c8e4f5" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.0"/>
    </radialGradient>
    <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="225" fill="url(#shatterGlow_${id})"/>

    <!-- Primary Impact Center Crater -->
    <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="4.5" fill="#ffffff" opacity="0.95"/>
    <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="9.5" fill="none" stroke="#ffffff" stroke-width="2.2" opacity="0.88"/>
    <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="16" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.75"/>

    <!-- Dark Crevice Fracture Shadows (Depth behind cracks) -->
    <g stroke="#05070a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" fill="none">
      <path d="${radialPathD}"/>
      <path d="${ringPathD}"/>
      <path d="${microPathD}"/>
    </g>

    <!-- Sharp White Specular Fractures & Cracks (Light-catching glass edges) -->
    <g stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.95" fill="none">
      <path d="${radialPathD}"/>
      <path d="${ringPathD}"/>
    </g>

    <!-- Fine Micro-Fissures -->
    <path d="${microPathD}" stroke="#ffffff" stroke-width="0.8" opacity="0.8" fill="none"/>

    <!-- Specular Shard Highlights (Prismatic glass facets) -->
    ${shardsD}
  `;
}

/** Gives the hidden overlay group of meter `id`, clipped to its glass. Why: the view shows it when the glass breaks. */
export function renderGlassShatter(cx: number, cy: number, id: number): string {
  return `
    <!-- VU Meter Shattered Glass Fracture Overlay with Smooth Self-Healing Support (Clipped strictly to glass pane) -->
    <g class="vu-glass-shatter" id="vu_shatter_${id}" data-cx="${cx}" data-cy="${cy}" data-id="${id}" clip-path="url(#xshatter_clip_${id})" style="display: none; opacity: 0; transition: opacity 1.8s ease-out; pointer-events: none;">
      ${generateShatterInner(cx, cy, id)}
    </g>
  `;
}

/** Puts a new random pattern into the overlay `el`. Why: each break looks different. */
export function updateRandomShatter(el: SVGElement, cx: number, cy: number, id: number): void {
  el.innerHTML = generateShatterInner(cx, cy, id);
}
