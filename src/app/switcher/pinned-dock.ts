/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The place of the PINS bucket: the pinned strips of this window stand at the right end of the console bucket.
 *
 * Why: a pinned strip stays under the hand while the banks change, and never hides a strip of the bank behind it (XTM
 * (Ward-Beck XTM console) #441). The bucket is a stage of its own (`pinnedStage`), not a view: no menu key and no
 * address. It stands right of FADERS, or else of FADER ROUTE, or else of the console equalisers. That host stage keeps
 * its box and gives up room at its right (a padding, `data-rack-reserve` for rack-ratio.ts); the side panel of the rack
 * is placed by the host's box, so it stays right of the pins. Console buckets stacked over the host give up the same
 * room, so that the strips stay under their routing. `data-rack-least` keeps the banks of a wide row: the modules get a
 * little smaller in place of a bank lost (rack-lay.ts pinnedLayout).
 *
 * Nothing pinned, another view, one module in its own window, or a small screen: no bucket, and the layout is as
 * without this file. The list is kept all the same (src/core/pinned-strips.ts).
 *
 * Used by: src/app.ts.
 */

import { measure, mutate } from '../frame-batch';
import { pinnedLayout } from '../rack-lay';
import { pinnedChannels, PINNED_STRIPS_EVENT } from '../../core/pinned-strips';

/** The stages that can hold the pins at their right, the first that shows wins: FADERS, FADER ROUTE, the console equalisers. */
const HOST_STAGES = ['fadersStage', 'fadersRouteStage', 'auxiliarySendsStage', 'consoleEqStage'];
/** Below this width of the window there is no PINS bucket: a bank needs the whole width. */
const SMALLEST_WINDOW = 700;

/** What one look at the page found: the host, the console stages stacked with it, and the box for the pins. */
interface Found { host: HTMLElement | null; stacked: HTMLElement[]; reserve: number; least: number; left: number; top: number; height: number }

/** Says whether a stage is on screen: shown, not parked, with a size. */
const onScreen = (stage: HTMLElement): boolean => stage.style.display !== 'none' && !stage.classList.contains('xtm-parked') && stage.clientWidth > 0 && stage.clientHeight > 0;

/** Takes the room for the pins off a stage. */
function release(stage: HTMLElement): void {
  if (stage.dataset.rackReserve === undefined) return;
  stage.style.removeProperty('padding-right');
  delete stage.dataset.rackReserve;
  delete stage.dataset.rackLeast;
}

/** Gives a stage the room for the pins: a padding at its right that the racks stay out of (important: the stages' own rule sets no padding, with force). */
function reserve(stage: HTMLElement, width: number, least: number): void {
  const text = String(width);
  if (stage.dataset.rackReserve !== text) { stage.style.setProperty('padding-right', `${width}px`, 'important'); stage.dataset.rackReserve = text; }
  if (least) { if (stage.dataset.rackLeast !== String(least)) stage.dataset.rackLeast = String(least); } else if (stage.dataset.rackLeast !== undefined) delete stage.dataset.rackLeast;
}

/** Reads the page: which stage holds the pins, and where they stand. No host: no bucket. */
function look(stages: HTMLElement[], count: number): Found {
  const none: Found = { host: null, stacked: [], reserve: 0, least: 0, left: 0, top: 0, height: 0 };
  const root = document.documentElement;
  if (!count || root.classList.contains('xtm-panel') || window.innerWidth < SMALLEST_WINDOW) return none;
  const shown = stages.filter(onScreen);
  const host = shown[0];
  if (!host) return none;
  const box = host.getBoundingClientRect(), layout = pinnedLayout(host.clientWidth, host.clientHeight, count);
  // the console buckets that stand over or under the host with its width: their strips stay in line with the host's
  const stacked = shown.slice(1).filter((stage) => { const other = stage.getBoundingClientRect(); return Math.abs(other.left - box.left) < 1 && Math.abs(other.width - box.width) < 1; });
  return { host, stacked, reserve: layout.width, least: layout.least, left: box.right - layout.width, top: box.top, height: box.height };
}

/**
 * Starts the PINS bucket. It is built the first time a strip is pinned and a console bucket shows.
 * `build` makes the view in the stage (the Faders module's PinnedStripsView), one time.
 */
export function initialisePinnedDock(build: (stage: HTMLElement) => void): void {
  const dock = document.getElementById('pinnedStage');
  const stages = HOST_STAGES.map((id) => document.getElementById(id)).filter((stage): stage is HTMLElement => !!stage);
  if (!dock || !stages.length) return;
  let built = false, reserved: HTMLElement[] = [];
  const write = (found: Found): void => {
    const keep = found.host ? [found.host, ...found.stacked] : [];
    reserved.forEach((stage) => { if (!keep.includes(stage)) release(stage); });
    keep.forEach((stage) => reserve(stage, found.reserve, found.least));
    reserved = keep;
    if (!found.host) { if (!dock.hidden) dock.hidden = true; return; }
    dock.style.left = `${found.left}px`;
    dock.style.top = `${found.top}px`;
    dock.style.width = `${found.reserve}px`;
    dock.style.height = `${found.height}px`;
    if (dock.hidden) dock.hidden = false;
    if (!built) { built = true; build(dock); }
  };
  const place = (): void => measure(() => { const found = look(stages, pinnedChannels().length); mutate(() => write(found)); });
  // the border box: the padding this file sets does not call it again
  const seen = new ResizeObserver(place);
  stages.forEach((stage) => seen.observe(stage, { box: 'border-box' }));
  const stack = document.querySelector('.meter-stack');
  if (stack) { seen.observe(stack, { box: 'border-box' }); stack.addEventListener('scroll', place, { passive: true }); }
  window.addEventListener('resize', place);
  window.addEventListener(PINNED_STRIPS_EVENT, place);
  // a view shown or hidden, a rack turned: the stage's own style or class changes
  const turned = new MutationObserver(place);
  stages.forEach((stage) => turned.observe(stage, { attributes: true, attributeFilter: ['style', 'class'] }));
  place();
}
