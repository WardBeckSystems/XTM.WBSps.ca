/**
 * Tony Kuzub's signature. It goes into the ENGINEERED BY box of each drawing (user, 2026-12-08).
 *
 * Why a separate file: the stroke data is long, and only the title block needs it. schematic-view.ts uses it.
 * The strokes are in their own 825 × 600 box. The ink spans x 135…680 and y 92…530.
 */
/** The SVG (Scalable Vector Graphics) paths of the signature. Why: the drawing draws the hand as vector strokes, not as a picture. */
const STROKES = [
  'M 200,174 C 165,188 142,208 146,213 C 154,221 215,204 285,172 C 345,144 415,112 436,108',
  'M 328,167 C 325,185 304,225 272,276 C 238,330 202,388 184,421',
  'M 347,200 C 333,210 321,236 324,248 C 327,257 340,250 351,231 C 361,214 358,197 347,200 Z',
  'M 358,207 C 368,200 381,195 384,200 C 387,206 372,232 371,241 C 370,247 382,235 397,214 C 409,197 418,187 420,192 C 422,197 407,219 410,224 C 414,229 441,202 459,183 C 467,175 471,175 468,181 C 464,190 444,212 448,217 C 452,221 471,209 485,199',
  'M 476,204 C 455,232 411,284 388,303 C 377,312 378,298 389,282 C 412,249 478,202 548,161 C 605,128 654,104 672,100',
  'M 360,275 C 322,292 268,325 227,354',
  'M 244,342 C 245,355 241,384 245,393 C 249,401 267,388 282,369 C 292,356 297,348 296,356 C 295,367 293,380 299,383 C 306,386 324,366 336,353 C 344,344 352,337 354,341 C 357,347 340,367 342,374 C 344,380 364,376 368,386 C 373,399 351,439 321,476 C 295,508 273,522 270,516 C 266,508 293,473 336,437 C 375,404 416,374 434,358 C 441,352 443,352 439,359 C 433,370 426,386 430,391 C 434,395 451,382 465,367 C 472,359 476,357 473,365 C 469,375 466,387 471,390 C 477,393 498,376 522,346 C 553,307 586,253 593,234 C 596,227 591,231 582,243 C 562,271 523,337 517,366 C 513,382 522,385 533,372 C 544,360 552,343 555,337 C 557,333 556,341 566,344 C 578,348 604,346 619,344',
];

/**
 * Gives the signature as an SVG group, centred on (`centreLeft`, `centreTop`) and `h` tall, in the ink of the sheet.
 *
 * Why: the title block of each schematic sheet shows the engineer's signature.
 */
export function signature(centreLeft: number, centreTop: number, height: number): string {
  const scale = height / 438, left = centreLeft - 407.5 * scale, top = centreTop - 311 * scale;
  return `<g class="sc-sig" transform="translate(${left.toFixed(1)} ${top.toFixed(1)}) scale(${scale.toFixed(4)})">`
    + STROKES.map((pathData) => `<path d="${pathData}"/>`).join('') + `</g>`;
}
