/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Loads the McCurdyRadio.ca metal trim of the console meters (mccurdy-metal-trim.ts) on its first use, not at launch.
 *
 * Why: the launch script has a size limit (docs/perf-baseline.json, the deploy's performance gate) and only the
 * McCurdy dark look wears the trim. The first meter drawn in that look gets an empty group in the trim's place; the
 * group is filled when the trim's code arrives. From then on the trim is drawn with the meter, as before.
 * Used by: views/xtm/meter/meter-shell.ts.
 */

/** Draws the trim of one meter: its number, the centre of the meter, and whether it is a PPM (Peak Programme Meter). */
type TrimDrawing = (meter: number, centreLeft: number, isPpm: boolean) => string;

/** The trim's drawing, once its code is in. */
let trimDrawing: TrimDrawing | null = null;
/** The load of the trim's code, started by the first meter that needs it. */
let trimLoad: Promise<void> | null = null;

/** True in the McCurdy dark look (McCurdyRadio.ca), the one look that wears the trim. Why: meter-shell.ts draws it then. */
export function hasMcCurdyMetalTrim(): boolean {
  return typeof document !== 'undefined' && !!document.body?.classList.contains('theme-mccurdy-dark');
}

/**
 * Gives the SVG (Scalable Vector Graphics) of the trim of meter `meter`: the trim itself once its code is in;
 * before that an empty group, which is filled in place when the code arrives.
 */
export function mcCurdyMetalTrimMarkup(meter: number, centreLeft: number, isPpm: boolean): string {
  if (trimDrawing) return trimDrawing(meter, centreLeft, isPpm);
  trimLoad ??= import('./mccurdy-metal-trim').then((trimModule) => { trimDrawing = trimModule.renderMcCurdyMetalTrim; });
  const placeId = `mc_metal_trim_place_${meter}`;
  void trimLoad.then(() => {
    const place = document.getElementById(placeId);
    if (place && trimDrawing) place.innerHTML = trimDrawing(meter, centreLeft, isPpm);
  });
  return `<g id="${placeId}"></g>`;
}
