/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The glows and the labels of the sets (the venue set, the intercom gear, the AMS-81 columns, the STAGE) as pictures:
 * each is drawn one time, for its size, colour and blur, into a small canvas, and each frame copies it (drawImage).
 *
 * Why: GPU (Graphics Processing Unit) audit 3.8 (XTM.WBSps.ca#115; user, 2026-12-13: "I would like to offload some of the website rendering to
 * the gpu"). A `shadowBlur` on the set's canvas ran a blur for each lit speaker, box and ring in each frame (the venue
 * set 17-65 ms/s of the main thread, `#stage` 91 milliseconds of CPU (Central Processing Unit) a frame). A picture is only copied by the GPU. The same
 * way as the POD-22 glow (POD22.WBSps.ca/web/pod22/dom.ts glowUrl / bloomOf).
 *
 * A picture holds what the old code drew: the shape with its shadow, in the same order. It is placed on a whole pixel
 * and its shape is rounded (a box: to a pixel, and the caller strokes its edge again where it is; a ring of a column:
 * to half a pixel), so a picture serves every frame until the shape changes. A picture is an ImageBitmap (of an
 * OffscreenCanvas): the GPU keeps it as a texture (a small canvas was copied again in each frame: measured).
 *
 * Used by: set.ts, set-labels.ts, sport.ts, pick-floor.ts, coms-gear.ts, meter-column.ts, PLACE.STAGE.WBSps.ca/web/set.ts.
 */

/** A 2D context of a picture: of an OffscreenCanvas, or of a canvas where there is none. */
export type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/**
 * Gives a w × h surface to draw a picture on, and its context.
 * Why: an OffscreenCanvas becomes an ImageBitmap (frozen), which the GPU keeps as one texture and only copies.
 */
export function surface(w: number, h: number): [OffscreenCanvas | HTMLCanvasElement, Ctx | null] {
  if (typeof OffscreenCanvas !== 'undefined') { const cv = new OffscreenCanvas(w, h); return [cv, cv.getContext('2d')]; }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  return [cv, cv.getContext('2d')];
}
/** Gives the finished picture: an ImageBitmap of an OffscreenCanvas, else the canvas itself. */
export const frozen = (cv: OffscreenCanvas | HTMLCanvasElement): CanvasImageSource => ('transferToImageBitmap' in cv ? cv.transferToImageBitmap() : cv);
/** Takes a picture out of its map and frees its memory. */
export function drop<T>(m: Map<string, T>, key: string): void {
  const v = m.get(key) as unknown;
  m.delete(key);
  const bm = (v as { cv?: unknown })?.cv ?? v;
  if (typeof ImageBitmap !== 'undefined' && bm instanceof ImageBitmap) bm.close();
}

/** The most pictures kept. Why: a camera move makes new shapes; the oldest unused go first. */
const MAX = 2000;
/** The pictures by key, the last used last (a Map keeps its order). */
const pics = new Map<string, CanvasImageSource>();

/**
 * Gives the picture of `key`: made the first time, w × h pixels with `pad` pixels around it, by `paint` (its context is
 * moved by pad, so the shape is drawn at 0 … w, 0 … h), with a shadow of `blur` pixels in `glow` on all it draws.
 *
 * Why: the shape and its shadow are drawn one time; each frame copies them. The only shadowBlur of the sets is here,
 * on the picture's own canvas, never on a set's canvas.
 */
export function glowPic(key: string, w: number, h: number, pad: number, glow: string, blur: number, paint: (g: Ctx) => void): CanvasImageSource {
  const hit = pics.get(key);
  if (hit) { pics.delete(key); pics.set(key, hit); return hit; }
  const [cv, g] = surface(Math.max(1, Math.ceil(w + 2 * pad)), Math.max(1, Math.ceil(h + 2 * pad)));
  if (g) { g.translate(pad, pad); g.shadowColor = glow; g.shadowBlur = blur; paint(g); }
  const pic = frozen(cv);
  pics.set(key, pic);
  if (pics.size > MAX) drop(pics, pics.keys().next().value!);
  return pic;
}

/** The pixels a shadow reaches past its shape: three of its sigma (a shadowBlur b is a Gaussian of sigma b / 2), and 2 more. */
export const reach = (blur: number) => Math.ceil(blur * 1.5) + 2;

/**
 * Draws a box (fillRect and strokeRect) with a glow of `blur` pixels in `glow`, as the old code did with shadowBlur,
 * and then its stroke again where it is. x, y is its top-left corner.
 *
 * Why: the speakers of the sets (set.ts, STAGE set.ts): a blur in each frame for each lit speaker.
 */
export function glowBox(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, blur: number, glow: string, fill: string, stroke: string, lw: number): void {
  const b = Math.round(blur);
  g.fillStyle = fill; g.strokeStyle = stroke; g.lineWidth = lw;
  if (b < 1) { g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); return; }
  const W = Math.round(w), H = Math.round(h), pad = reach(b) + Math.ceil(lw);
  const pic = glowPic(`box|${W}|${H}|${b}|${glow}|${fill}|${stroke}|${lw}`, W, H, pad, glow, b, (q) => {
    q.fillStyle = fill; q.strokeStyle = stroke; q.lineWidth = lw;
    q.fillRect(0, 0, W, H); q.strokeRect(0, 0, W, H);
  });
  g.drawImage(pic, Math.round(x + (w - W) / 2) - pad, Math.round(y + (h - H) / 2) - pad);
  g.strokeRect(x, y, w, h);
}

/** The context that measures text: of a canvas outside the page, made on first use. */
let ruler: Ctx | null = null;
/**
 * Measures `s` in `font` (centred, on `baseline`), on a canvas that is not in the page.
 *
 * Why (XTM.WBSps.ca#106): a font set, a measureText or a fillText on a canvas in the page makes Chrome resolve that
 * canvas's style first, and when the frame has written a class, that is a style recalc of the whole page (measured:
 * 23 milliseconds each with 20k elements). A canvas outside the page (an OffscreenCanvas, or one not added) has no page style.
 */
export function measure(s: string, font: string, baseline: CanvasTextBaseline = 'alphabetic'): TextMetrics | null {
  ruler ??= surface(1, 1)[1];
  if (!ruler) return null;
  if (ruler.font !== font) ruler.font = font;
  ruler.textAlign = 'center'; ruler.textBaseline = baseline;
  return ruler.measureText(s);
}

/** A label picture: the canvas, where its anchor (the x, y of fillText) is in it, and how far its letters reach from the anchor. */
interface TextPic { cv: CanvasImageSource; ax: number; ay: number; at: [number, number, number, number] }
/** A text on a canvas and the box of its letters, in canvas pixels. */
export interface TextBox { s: string; x0: number; y0: number; x1: number; y1: number }
/** The list that takes the texts now, or null. */
let log: TextBox[] | null = null;
/**
 * Runs `draw` and gives the texts that it wrote with textPic.
 * Why: a set keeps its other names off them (set-labels.ts), and Placements.WBSps.ca/tools/check-set-labels.mjs reads them.
 */
export function written(draw: () => void): TextBox[] {
  const was = log, mine: TextBox[] = [];
  log = mine;
  try { draw(); } finally { log = was; }
  return mine;
}
/** A text that waits to be written: what textPic got, and the box of its letters. */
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
const texts = new Map<string, TextPic>();

/**
 * Writes `s` as fillText would (font, colour, centred, baseline; a glow of its colour when `blur`), from a picture made the first time.
 *
 * Why: the names over the speakers, the zones and the intercom gear are the same in each frame; a picture is copied by
 * the GPU, where fillText lays out the text again. The picture sits on a whole pixel, so the text stays sharp.
 */
export function textPic(g: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, fill: string, baseline: CanvasTextBaseline, blur = 0): void {
  if (!s) return;
  const key = `${font}|${fill}|${baseline}|${blur}|${s}`;
  let t = texts.get(key);
  if (t) { texts.delete(key); texts.set(key, t); }
  else {
    // Measured and written off the page (#106): nothing here touches the set's own context but the copy.
    // A glow (`blur`, the shadowBlur of the old code, in its own colour) reaches about 1.5 blur past the letters.
    const m = measure(s, font, baseline), pad = 2 + Math.ceil(blur * 1.5);
    if (!m) { g.font = font; g.textAlign = 'center'; g.textBaseline = baseline; g.fillStyle = fill; g.fillText(s, x, y); return; }
    const l = Math.ceil(m.actualBoundingBoxLeft) + pad, r = Math.ceil(m.actualBoundingBoxRight) + pad;
    const up = Math.ceil(m.actualBoundingBoxAscent) + pad, dn = Math.ceil(m.actualBoundingBoxDescent) + pad;
    const [cv, q] = surface(Math.max(1, l + r), Math.max(1, up + dn));
    if (!q) { g.font = font; g.textAlign = 'center'; g.textBaseline = baseline; g.fillStyle = fill; g.fillText(s, x, y); return; }
    q.font = font; q.textAlign = 'center'; q.textBaseline = baseline; q.fillStyle = fill;
    if (blur > 0) { q.shadowColor = fill; q.shadowBlur = blur; }
    q.fillText(s, l, up);
    t = { cv: frozen(cv), ax: l, ay: up, at: [pad - l, pad - up, r - pad, dn - pad] };
    texts.set(key, t);
    if (texts.size > MAX) drop(texts, texts.keys().next().value!);
  }
  const X = Math.round(x), Y = Math.round(y);
  const box = { s, x0: X + t.at[0], y0: Y + t.at[1], x1: X + t.at[2], y1: Y + t.at[3] };
  if (hold) { hold.push({ ...box, x, y, font, fill, baseline, blur }); return; }
  log?.push(box);
  g.drawImage(t.cv, X - t.ax, Y - t.ay);
}
