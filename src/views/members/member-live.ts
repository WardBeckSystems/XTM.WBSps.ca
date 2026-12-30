/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The live modules of a console window, all in the one page that the window loaded.
 *
 * Why: each slot was an iframe with the whole application in it, up to 20 a window (user, 2026-12-30: "very slow to
 * load the console"). Now only the views that the console's modules are in are built. A module is not moved: it stays
 * in its stage, so its view's listeners and styles still reach it. The stage and the boxes around the module are styled
 * `display: contents`, their other children hidden, and the module is fixed over its slot.
 */
import './member-live.css';
import { mountNow } from '../../app/lazy-mount';
import { racks } from '../../audio/engine/racks';
import { consoleName } from '../../config/consoles';
import { consoleSlug, publishedConsoleName } from './console-page';
import { modelOf } from '../../app/rack-ratio';
import { STAGES, type LowerUnitMode } from '../../app/switcher/view-table';

/** The height and the width of one module at zoom 1, in pixels (css/components/wbs-modules.css). */
const MODULE_HEIGHT = 574.2, MODULE_WIDTH = 175;
/** How often the slots are looked at again, in milliseconds: a view draws its modules late, and may draw them again. */
const SETTLE_MILLISECONDS = 250;

/** The module placed in each slot. */
const placed = new Map<HTMLElement, HTMLElement>();
/** The console window's root, once it has live slots. */
let host: HTMLElement | null = null;

/** True when the modules of `view` can be shown in the console's own page. */
export const canHost = (view: string | null | undefined): boolean => !!view && view in STAGES;

/** Takes the box of an element away, so that it does not show and its children still do. */
function unbox(element: HTMLElement): void {
  element.classList.add('mb-path');
  element.classList.remove('rack-mask'); // no rack fit runs here to lift it
  if (element.style.display !== 'contents') element.style.setProperty('display', 'contents', 'important');
}

/**
 * What is fixed over the slot: the module, or its insert rack's slot with it. Why: a console has no router, so the screw
 * at the foot of a module is its input (user, 2026-12-30: "all the lower screws shall be a inputs in the console
 * mode"). The screw and the RECEIVER it opens stand in that slot, beside the module.
 */
const frameOf = (module: HTMLElement): HTMLElement => module.closest<HTMLElement>('.ir-slot') ?? module;

/** Fixes a module over its slot, as large as the slot allows. */
function place(module: HTMLElement, slot: HTMLElement): void {
  const frame = frameOf(module);
  for (let element = frame.parentElement; element && element !== document.body; element = element.parentElement) unbox(element);
  for (const element of [frame, module]) element.classList.remove('rack-spill', 'rack-mask');
  frame.classList.add('mb-placed');
  module.dataset.rackSeen = '1';
  const units = Number(getComputedStyle(module).getPropertyValue('--rack-units')) || 1;
  slot.style.setProperty('--mb-units', String(units));
  const box = slot.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const width = MODULE_WIDTH * units;
  const zoom = Math.min(box.width / width, box.height / MODULE_HEIGHT);
  frame.style.setProperty('--rack-z', zoom.toFixed(4));
  // on the module itself: in an insert rack the zoom is the slot's, which has no box now
  frame.style.setProperty('zoom', zoom.toFixed(4), 'important');
  // its size too: a face that is not a rack's (the Sound Server's) has no module width of its own
  for (const [name, length] of [['width', width], ['min-width', width], ['max-width', width], ['height', MODULE_HEIGHT]] as const) frame.style.setProperty(name, `${length}px`, 'important');
  // the lengths of a zoomed element are zoomed too
  frame.style.setProperty('left', `${(box.left + (box.width - width * zoom) / 2) / zoom}px`);
  frame.style.setProperty('top', `${(box.top + (box.height - MODULE_HEIGHT * zoom) / 2) / zoom}px`);
}

/** Builds the views that the slots need, and puts each module over its slot. */
function settle(): void {
  if (!host) return;
  for (const [slot, module] of placed) if (!slot.isConnected || !module.isConnected) { frameOf(module).classList.remove('mb-placed'); placed.delete(slot); }
  const taken = new Set(placed.values());
  for (const slot of host.querySelectorAll<HTMLElement>('.mb-alive')) {
    let module = placed.get(slot);
    for (const id of STAGES[slot.dataset.view as LowerUnitMode]?.ids ?? []) {
      const stage = document.getElementById(id);
      if (!stage) continue;
      unbox(stage);
      mountNow(stage);
      module ??= [...stage.querySelectorAll<HTMLElement>('.wbs-mod, .dv-m498')].find((candidate) => !taken.has(candidate) && modelOf(candidate) === slot.dataset.model!.toUpperCase());
    }
    if (!module) continue;
    placed.set(slot, module);
    taken.add(module);
    place(module, slot);
  }
}

/** Shows the live modules of the slots (`.mb-alive`) under `root`, and keeps them there. */
export function hostModules(root: HTMLElement): void {
  if (!root.querySelector('.mb-alive')) return;
  if (!host) {
    window.setInterval(settle, SETTLE_MILLISECONDS);
    window.addEventListener('resize', settle);
  }
  host = root;
  // before a view is built: the console's modules are its own in the Tap, named after it
  racks.console = consoleSlug(publishedConsoleName() || consoleName()) || 'CONSOLE';
  // the console's own boxes are never hidden with the rest
  for (let element: HTMLElement | null = root; element && element !== document.body; element = element.parentElement) element.classList.add('mb-keep');
  settle();
}
