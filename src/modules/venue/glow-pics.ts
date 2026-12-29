/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The glows and the labels of the sets (the venue set, the intercom gear, the AMS-81 columns, the STAGE) as pictures:
 * each is drawn one time, for its size, colour and blur, into a small canvas, and each frame copies it (drawImage).
 *
 * Why: GPU (Graphics Processing Unit) audit 3.8 (XTM.WBSps.ca#115; user, 2026-12-13: "I would like to offload some of the website rendering to
 * the gpu"). A `shadowBlur` on the set's canvas ran a blur for each lit speaker, box and ring in each frame (the venue
 * set 17-65 ms/s of the main thread, `#stage` 91 milliseconds of CPU (Central Processing Unit) a frame). A picture is only copied by the GPU. The same
 * way as the POD-22 glow (SUB MODULE - POD22.WBSps.ca/web/pod22/dom.ts glowUrl / bloomOf).
 *
 * A picture holds what the old code drew: the shape with its shadow, in the same order. It is placed on a whole pixel
 * and its shape is rounded (a box: to a pixel, and the caller strokes its edge again where it is; a ring of a column:
 * to half a pixel), so a picture serves every frame until the shape changes. A picture is an ImageBitmap (of an
 * OffscreenCanvas): the GPU keeps it as a texture (a small canvas was copied again in each frame: measured).
 *
 * Used by: set.ts, set-labels.ts, sport.ts, pick-floor.ts, coms-gear.ts, meter-column.ts, SUB MODULE - PLACE.STAGE.WBSps.ca/web/set.ts.
 */

/** A 2D context of a picture: of an OffscreenCanvas, or of a canvas where there is none. */
export type DrawingContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/**
 * Gives a w × h surface to draw a picture on, and its context.
 * Why: an OffscreenCanvas becomes an ImageBitmap (frozen), which the GPU keeps as one texture and only copies.
 */
export function surface(width: number, height: number): [OffscreenCanvas | HTMLCanvasElement, DrawingContext | null] {
  if (typeof OffscreenCanvas !== 'undefined') { const canvas = new OffscreenCanvas(width, height); return [canvas, canvas.getContext('2d')]; }
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}
/** Gives the finished picture: an ImageBitmap of an OffscreenCanvas, else the canvas itself. */
export const frozen = (canvas: OffscreenCanvas | HTMLCanvasElement): CanvasImageSource => ('transferToImageBitmap' in canvas ? canvas.transferToImageBitmap() : canvas);
/** Takes a picture out of its map and frees its memory. */
export function drop<T>(cache: Map<string, T>, key: string): void {
  const value = cache.get(key) as unknown;
  cache.delete(key);
  const bitmap = (value as { canvas?: unknown })?.canvas ?? value;
  if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) bitmap.close();
}

/** The most pictures kept. Why: a camera move makes new shapes; the oldest unused go first. */
const MOST_PICTURES = 2000;
/** The pictures by key, the last used last (a Map keeps its order). */
const pictures = new Map<string, CanvasImageSource>();

/**
 * Gives the picture of `key`: made the first time, w × h pixels with `pad` pixels around it, by `paint` (its context is
 * moved by pad, so the shape is drawn at 0 … w, 0 … h), with a shadow of `blur` pixels in `glow` on all it draws.
 *
 * Why: the shape and its shadow are drawn one time; each frame copies them. The only shadowBlur of the sets is here,
 * on the picture's own canvas, never on a set's canvas.
 */
export function glowPicture(key: string, width: number, height: number, pad: number, glow: string, blur: number, paint: (context: DrawingContext) => void): CanvasImageSource {
  const hit = pictures.get(key);
  if (hit) { pictures.delete(key); pictures.set(key, hit); return hit; }
  const [canvas, context] = surface(Math.max(1, Math.ceil(width + 2 * pad)), Math.max(1, Math.ceil(height + 2 * pad)));
  if (context) { context.translate(pad, pad); context.shadowColor = glow; context.shadowBlur = blur; paint(context); }
  const picture = frozen(canvas);
  pictures.set(key, picture);
  if (pictures.size > MOST_PICTURES) drop(pictures, pictures.keys().next().value!);
  return picture;
}

/** The pixels a shadow reaches past its shape: three of its sigma (a shadowBlur b is a Gaussian of sigma b / 2), and 2 more. */
export const reach = (blur: number) => Math.ceil(blur * 1.5) + 2;

/**
 * Draws a box (fillRect and strokeRect) with a glow of `blur` pixels in `glow`, as the old code did with shadowBlur,
 * and then its stroke again where it is. x, y is its top-left corner.
 *
 * Why: the speakers of the sets (set.ts, STAGE set.ts): a blur in each frame for each lit speaker.
 */
export function glowBox(context: CanvasRenderingContext2D, leftEdge: number, topEdge: number, width: number, height: number, blur: number, glow: string, fill: string, stroke: string, lineWidth: number): void {
  const roundedBlur = Math.round(blur);
  context.fillStyle = fill; context.strokeStyle = stroke; context.lineWidth = lineWidth;
  if (roundedBlur < 1) { context.fillRect(leftEdge, topEdge, width, height); context.strokeRect(leftEdge, topEdge, width, height); return; }
  const roundedWidth = Math.round(width), roundedHeight = Math.round(height), pad = reach(roundedBlur) + Math.ceil(lineWidth);
  const picture = glowPicture(`box|${roundedWidth}|${roundedHeight}|${roundedBlur}|${glow}|${fill}|${stroke}|${lineWidth}`, roundedWidth, roundedHeight, pad, glow, roundedBlur, (pictureContext) => {
    pictureContext.fillStyle = fill; pictureContext.strokeStyle = stroke; pictureContext.lineWidth = lineWidth;
    pictureContext.fillRect(0, 0, roundedWidth, roundedHeight); pictureContext.strokeRect(0, 0, roundedWidth, roundedHeight);
  });
  context.drawImage(picture, Math.round(leftEdge + (width - roundedWidth) / 2) - pad, Math.round(topEdge + (height - roundedHeight) / 2) - pad);
  context.strokeRect(leftEdge, topEdge, width, height);
}

/** The context that measures text: of a canvas outside the page, made on first use. */
let ruler: DrawingContext | null = null;
/**
 * Measures `s` in `font` (centred, on `baseline`), on a canvas that is not in the page.
 *
 * Why (XTM.WBSps.ca#106): a font set, a measureText or a fillText on a canvas in the page makes Chrome resolve that
 * canvas's style first, and when the frame has written a class, that is a style recalc of the whole page (measured:
 * 23 milliseconds each with 20k elements). A canvas outside the page (an OffscreenCanvas, or one not added) has no page style.
 */
export function measure(text: string, font: string, baseline: CanvasTextBaseline = 'alphabetic'): TextMetrics | null {
  ruler ??= surface(1, 1)[1];
  if (!ruler) return null;
  if (ruler.font !== font) ruler.font = font;
  ruler.textAlign = 'center'; ruler.textBaseline = baseline;
  return ruler.measureText(text);
}

/** A label picture: the canvas, where its anchor (the x, y of fillText) is in it, and how far its letters reach from the anchor. */
interface TextPicture { canvas: CanvasImageSource; anchorLeft: number; anchorTop: number; at: [number, number, number, number] }
/** A text on a canvas and the box of its letters, in canvas pixels. */
export interface TextBox { text: string; left: number; top: number; right: number; bottom: number }
/** The list that takes the texts now, or null. */
let log: TextBox[] | null = null;
/**
 * Runs `draw` and gives the texts that it wrote with textPicture.
 * Why: a set keeps its other names off them (set-labels.ts), and SUB MODULE - Placements.WBSps.ca/tools/check-set-labels.mjs reads them.
 */
export function written(draw: () => void): TextBox[] {
  const was = log, mine: TextBox[] = [];
  log = mine;
  try { draw(); } finally { log = was; }
  return mine;
}
/** A text that waits to be written: what textPicture got, and the box of its letters. */
export interface HeldText extends TextBox { x: number; y: number; font: string; fill: string; baseline: CanvasTextBaseline; blur: number }
/** The list that holds the texts back now, or null. */
let hold: HeldText[] | null = null;
/** Runs `draw` with its texts held back, and gives them. Why: the floor of a place says its words where they are; the set then keeps them apart (set-labels.ts floorNames). */
export function held(draw: () => void): HeldText[] {
  const was = hold, mine: HeldText[] = [];
  hold = mine;
  try { draw(); } finally { hold = was; }
  return mine;
}

/** The label pictures by key, the last used last. */
const texts = new Map<string, TextPicture>();

/**
 * Writes `s` as fillText would (font, colour, centred, baseline; a glow of its colour when `blur`), from a picture made the first time.
 *
 * Why: the names over the speakers, the zones and the intercom gear are the same in each frame; a picture is copied by
 * the GPU, where fillText lays out the text again. The picture sits on a whole pixel, so the text stays sharp.
 */
export function textPicture(context: CanvasRenderingContext2D, text: string, horizontal: number, vertical: number, font: string, fill: string, baseline: CanvasTextBaseline, blur = 0): void {
  if (!text) return;
  const key = `${font}|${fill}|${baseline}|${blur}|${text}`;
  let picture = texts.get(key);
  if (picture) { texts.delete(key); texts.set(key, picture); }
  else {
    // Measured and written off the page (#106): nothing here touches the set's own context but the copy.
    // A glow (`blur`, the shadowBlur of the old code, in its own colour) reaches about 1.5 blur past the letters.
    const metrics = measure(text, font, baseline), pad = 2 + Math.ceil(blur * 1.5);
    if (!metrics) { context.font = font; context.textAlign = 'center'; context.textBaseline = baseline; context.fillStyle = fill; context.fillText(text, horizontal, vertical); return; }
    const left = Math.ceil(metrics.actualBoundingBoxLeft) + pad, right = Math.ceil(metrics.actualBoundingBoxRight) + pad;
    const up = Math.ceil(metrics.actualBoundingBoxAscent) + pad, down = Math.ceil(metrics.actualBoundingBoxDescent) + pad;
    const [canvas, pictureContext] = surface(Math.max(1, left + right), Math.max(1, up + down));
    if (!pictureContext) { context.font = font; context.textAlign = 'center'; context.textBaseline = baseline; context.fillStyle = fill; context.fillText(text, horizontal, vertical); return; }
    pictureContext.font = font; pictureContext.textAlign = 'center'; pictureContext.textBaseline = baseline; pictureContext.fillStyle = fill;
    if (blur > 0) { pictureContext.shadowColor = fill; pictureContext.shadowBlur = blur; }
    pictureContext.fillText(text, left, up);
    picture = { canvas: frozen(canvas), anchorLeft: left, anchorTop: up, at: [pad - left, pad - up, right - pad, down - pad] };
    texts.set(key, picture);
    if (texts.size > MOST_PICTURES) drop(texts, texts.keys().next().value!);
  }
  const roundedHorizontal = Math.round(horizontal), roundedVertical = Math.round(vertical);
  const box = { text, left: roundedHorizontal + picture.at[0], top: roundedVertical + picture.at[1], right: roundedHorizontal + picture.at[2], bottom: roundedVertical + picture.at[3] };
  if (hold) { hold.push({ ...box, x: horizontal, y: vertical, font, fill, baseline, blur }); return; }
  log?.push(box);
  context.drawImage(picture.canvas, roundedHorizontal - picture.anchorLeft, roundedVertical - picture.anchorTop);
}
