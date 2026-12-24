/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of the names on the set: no name covers a different name.
 *
 * floorNames writes the words of the floor (FRONT, FINISH …), labelsOut the names of the columns, labelsNear all others
 * (the speakers, the zones, the intercom gear). The last two take the boxes of the names that are written already, and
 * add their own to them.
 *
 * Why: the user asked for it (user, 2026-12-12: "the text here should turn into arrows outside the area with arrows").
 * Why a separate file: it is a layout of text on a canvas, not part of the camera or the hand of the set.
 * Used by: set.ts.
 */
import { measure, textPicture, type HeldText } from './glow-pics';
import { shows } from './layers';

/** The name of a column to write: its usual location (centred, its foot at y) and the top of the column that it names. */
export interface Label {
  text: string; horizontal: number; vertical: number; anchorHorizontal: number; anchorVertical: number; font: string; fill: string; first: boolean;
  /** The same name from long to short. Why: names too wide for their row are made shorter, all in the same way. */
  kinds?: readonly string[];
  /** True for a name below its item: y is then its head. */
  under?: boolean;
}
/**
 * Keeps the names whose item is in the window: an item outside it gets no name, not one pulled in to the edge (user,
 * 2026-12-20: "only the stuff within the window deserves a label").
 */
const inWindow = (labels: Label[], canvasWidth: number, canvasHeight: number): Label[] =>
  labels.filter((label) => label.anchorHorizontal >= 0 && label.anchorHorizontal <= canvasWidth && label.anchorVertical >= 0 && label.anchorVertical <= canvasHeight);
/** The box of a name: left, top, right, bottom. */
export type Box = [number, number, number, number];
const over = (first: Box, second: Box) => first[0] < second[2] && first[2] > second[0] && first[1] < second[3] && first[3] > second[1];

/** The widths of the names as measured, by font and text. Why: the names are laid out in each frame. */
const widths = new Map<string, number>();
/** Gives the width and the height that a name needs. Measured off the page (#106): a font set on the set's canvas restyles the page. */
function sizeOf(text: string, font: string, pixelRatio: number): [number, number] {
  const key = `${font}|${text}`;
  let width = widths.get(key);
  if (width === undefined) {
    width = measure(text, font, 'bottom')?.width ?? text.length * 8 * pixelRatio;
    if (widths.size > 2000) widths.clear();
    widths.set(key, width);
  }
  return [width + 4 * pixelRatio, parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '12') * 1.1];
}

/** Draws the arrow from a name that moved to its item, and a dark plate under the name, so that you can read it over the floor. */
function arrow(context: CanvasRenderingContext2D, box: Box, label: Label, pixelRatio: number): void {
  // ARROWS off (layers.ts): the name keeps its plate, without the line to its item
  if (!shows('arr')) { context.fillStyle = 'rgba(0,0,0,0.55)'; context.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); return; }
  const edgeHorizontal = Math.max(box[0], Math.min(box[2], label.anchorHorizontal)), edgeVertical = Math.max(box[1], Math.min(box[3], label.anchorVertical));
  const angle = Math.atan2(label.anchorVertical - edgeVertical, label.anchorHorizontal - edgeHorizontal), headLength = 6 * pixelRatio;
  context.strokeStyle = label.fill; context.fillStyle = label.fill; context.lineWidth = pixelRatio;
  context.beginPath(); context.moveTo(edgeHorizontal, edgeVertical); context.lineTo(label.anchorHorizontal, label.anchorVertical); context.stroke();
  context.beginPath(); context.moveTo(label.anchorHorizontal, label.anchorVertical);
  context.lineTo(label.anchorHorizontal - headLength * Math.cos(angle - 0.4), label.anchorVertical - headLength * Math.sin(angle - 0.4));
  context.lineTo(label.anchorHorizontal - headLength * Math.cos(angle + 0.4), label.anchorVertical - headLength * Math.sin(angle + 0.4));
  context.closePath(); context.fill();
  context.fillStyle = 'rgba(0,0,0,0.55)'; context.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
}

/** Gives the free place for a w × h name that is the nearest to the middle (x, y), or null when the set is full. */
function nearest(horizontal: number, vertical: number, width: number, height: number, free: (box: Box) => boolean, far: number): Box | null {
  for (let radius = height * 0.5; radius < far; radius += height * 0.5) {
    const count = Math.max(8, Math.ceil(radius / height) * 8);
    for (let index = 0; index < count; index++) {
      // Straight up first, then to each side in turn.
      const angle = -Math.PI / 2 + (index % 2 ? 1 : -1) * Math.ceil(index / 2) * ((2 * Math.PI) / count);
      const centreHorizontal = horizontal + Math.cos(angle) * radius, centreVertical = vertical + Math.sin(angle) * radius, box: Box = [centreHorizontal - width / 2, centreVertical - height / 2, centreHorizontal + width / 2, centreVertical + height / 2];
      if (free(box)) return box;
    }
  }
  return null;
}

/**
 * Writes the words of a floor. A word that is only a part in the picture moves in (one that is all outside is not
 * written), and a word that would cover an earlier one goes to the nearest free place.
 */
export function floorNames(context: CanvasRenderingContext2D, texts: HeldText[], canvasWidth: number, canvasHeight: number): void {
  const taken: Box[] = [];
  for (const heldText of texts) {
    if (heldText.right <= 0 || heldText.bottom <= 0 || heldText.left >= canvasWidth || heldText.top >= canvasHeight) continue;
    const width = heldText.right - heldText.left, height = heldText.bottom - heldText.top, leftEdge = Math.max(0, Math.min(canvasWidth - width, heldText.left)), topEdge = Math.max(0, Math.min(canvasHeight - height, heldText.top));
    const free = (box: Box) => box[0] >= 0 && box[1] >= 0 && box[2] <= canvasWidth && box[3] <= canvasHeight && !taken.some((other) => over(box, other));
    let box: Box = [leftEdge, topEdge, leftEdge + width, topEdge + height];
    if (!free(box)) box = nearest(leftEdge + width / 2, topEdge + height / 2, width + 2, height + 2, free, Math.max(canvasWidth, canvasHeight)) ?? box;
    taken.push(box);
    textPicture(context, heldText.text, heldText.x + (box[0] + box[2]) / 2 - (heldText.left + heldText.right) / 2, heldText.y + (box[1] + box[3]) / 2 - (heldText.top + heldText.bottom) / 2, heldText.font, heldText.fill, heldText.baseline, heldText.blur);
  }
}

/** The last layout of each list of names. Why: most frames have the same names at the same places as the frame before. */
const kept = new WeakMap<CanvasRenderingContext2D, Map<string, { signature: string; at: { box: Box; text: string; moved: boolean }[] }>>();

/**
 * Writes names at their usual places, each clear of `boxes` and of the others, and adds them to `boxes`. `list` is the
 * name of the list (its layout is kept).
 * - Names with `kinds`: when two of them would touch, all of them take the next shorter kind.
 * - A name whose item is outside the window is not written. A name past the edge of the set moves in. A name that still touches goes to the nearest free place, with an arrow to its item.
 *
 * Why: the names of the announcers along the front of a set ran into each other (a fault report, 2026-12-17).
 */
export function labelsNear(context: CanvasRenderingContext2D, list: string, allLabels: Label[], pixelRatio: number, canvasWidth: number, canvasHeight: number, boxes: Box[]): void {
  const labels = inWindow(allLabels, canvasWidth, canvasHeight);
  if (!labels.length) return;
  const signature = JSON.stringify([canvasWidth, canvasHeight, labels.map((label) => [label.kinds ?? label.text, Math.round(label.horizontal), Math.round(label.vertical), label.font]), boxes.map((box) => box.map(Math.round))]);
  let mine = kept.get(context);
  if (!mine) kept.set(context, (mine = new Map()));
  let was = mine.get(list);
  if (was?.signature !== signature) {
    const usual = (label: Label, text: string): Box => {
      const [width, height] = sizeOf(text, label.font, pixelRatio), horizontal = Math.max(width / 2, Math.min(canvasWidth - width / 2, label.horizontal)), vertical = Math.max(0, Math.min(canvasHeight - height, label.under ? label.vertical : label.vertical - height));
      return [horizontal - width / 2, vertical, horizontal + width / 2, vertical + height];
    };
    const row = labels.filter((label) => label.kinds), say = (label: Label, kindIndex: number) => label.kinds?.[kindIndex] ?? label.text;
    let kindIndex = 0;
    for (const last = Math.max(0, ...row.map((label) => label.kinds!.length - 1)); kindIndex < last; kindIndex++) {
      const rowBoxes = row.map((label) => usual(label, say(label, kindIndex)));
      if (!rowBoxes.some((firstBox, firstIndex) => rowBoxes.some((secondBox, secondIndex) => secondIndex > firstIndex && over(firstBox, secondBox)))) break;
    }
    const taken = [...boxes], free = (box: Box) => box[0] >= 0 && box[1] >= 0 && box[2] <= canvasWidth && box[3] <= canvasHeight && !taken.some((other) => over(box, other));
    was = { signature, at: labels.map((label) => {
      const text = say(label, kindIndex), usualBox = usual(label, text), width = usualBox[2] - usualBox[0], height = usualBox[3] - usualBox[1];
      const box = free(usualBox) ? usualBox : nearest((usualBox[0] + usualBox[2]) / 2, (usualBox[1] + usualBox[3]) / 2, width, height, free, Math.max(canvasWidth, canvasHeight)) ?? usualBox;
      taken.push(box);
      return { box, text, moved: Math.hypot(box[0] - usualBox[0], box[1] - usualBox[1]) > height * 1.2 };
    }) };
    mine.set(list, was);
  }
  was.at.forEach(({ box: box, text: text, moved }, index) => {
    const label = labels[index]!;
    if (moved) arrow(context, box, label, pixelRatio);
    textPicture(context, text, (box[0] + box[2]) / 2, box[3], label.font, label.fill, 'bottom');
    boxes.push(box);
  });
}

/**
 * Writes the names of the columns, with no name over a different name. Each name stays at its usual location if it
 * fits. A name that would cover a different name moves out, away from the middle of the crowd, as far as necessary,
 * and an arrow from it points at its column. The picked name goes first, then near to far.
 *
 * Why: the set calls it after it draws all columns.
 */
export function labelsOut(context: CanvasRenderingContext2D, allLabels: Label[], pixelRatio: number, canvasWidth: number, canvasHeight: number, boxes: Box[] = []): void {
  const labels = inWindow(allLabels, canvasWidth, canvasHeight);
  if (!labels.length) return;
  const tight = labels.filter((label) => labels.some((other) => other !== label && Math.hypot(other.anchorHorizontal - label.anchorHorizontal, other.anchorVertical - label.anchorVertical) < 80 * pixelRatio));
  const middle = tight.length ? tight : labels;
  const centreHorizontal = middle.reduce((sum, label) => sum + label.anchorHorizontal, 0) / middle.length, centreVertical = middle.reduce((sum, label) => sum + label.anchorVertical, 0) / middle.length;
  // The reach of the crowd: the columns that are less than two name widths from a different column. Columns that are alone stay where they are.
  const near = (label: Label) => labels.some((other) => other !== label && Math.hypot(other.anchorHorizontal - label.anchorHorizontal, other.anchorVertical - label.anchorVertical) < 80 * pixelRatio);
  const crowd = labels.filter(near);
  const reach = crowd.length ? Math.max(...crowd.map((label) => Math.hypot(label.anchorHorizontal - centreHorizontal, label.anchorVertical - centreVertical))) : 0;
  const hit = (box: Box) => box[0] < 0 || box[2] > canvasWidth || box[1] < 0 || box[3] > canvasHeight || boxes.some((other) => over(box, other));
  // The picked name first, then the nearest (the last drawn: the far columns are drawn first).
  const order = [...labels].reverse().sort((left, right) => Number(right.first) - Number(left.first));
  for (const label of order) {
    const [width, height] = sizeOf(label.text, label.font, pixelRatio);
    const at = (horizontal: number, vertical: number): Box => [horizontal - width / 2, vertical - height, horizontal + width / 2, vertical];
    let horizontal = label.horizontal, vertical = label.vertical, moved = false;
    if (hit(at(horizontal, vertical))) {
      // Out from the middle of the crowd, one step at a time, and a little to each side of straight out.
      // Start past the farthest column of the crowd, then go out until the name fits.
      const startAngle = Math.atan2(label.anchorVertical - centreVertical, label.anchorHorizontal - centreHorizontal) || -Math.PI / 2;
      search: for (let radius = reach + height; radius < Math.max(canvasWidth, canvasHeight); radius += height * 0.9) {
        for (const turn of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5]) {
          const nextHorizontal = centreHorizontal + Math.cos(startAngle + turn) * radius, nextVertical = centreVertical + Math.sin(startAngle + turn) * radius;
          if (!hit(at(nextHorizontal, nextVertical))) { horizontal = nextHorizontal; vertical = nextVertical; moved = true; break search; }
        }
      }
    }
    if (!moved && hit(at(horizontal, vertical))) {
      // No free place out there: the nearest free one.
      const box = nearest(horizontal, vertical - height / 2, width, height, (other) => !hit(other), Math.max(canvasWidth, canvasHeight));
      if (box) { horizontal = (box[0] + box[2]) / 2; vertical = box[3]; moved = true; }
    }
    boxes.push(at(horizontal, vertical));
    if (moved) arrow(context, at(horizontal, vertical), label, pixelRatio);
    textPicture(context, label.text, horizontal, vertical, label.font, label.fill, 'bottom');
  }
}
