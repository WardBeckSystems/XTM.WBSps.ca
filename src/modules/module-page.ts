/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The hold that opens the circuit board of a module.
 *
 * Why: the user asked for it (user, 2026-12-17: "all modules need to have a click and hold on the model number to open up
 * the PCB (Printed Circuit Board) of the device"; before, 2026-12-10: "Any and all modules should have a click and hold Module page"). The
 * standard is docs/MODULE-PCB.md.
 *
 * - Hold the model number (top right) for 0.6 s, by mouse or finger. A face with no model number holds its name at the
 *   foot (.wbs-mod-does).
 * - A console meter (VU (Volume Unit), PPM (Peak Programme Meter), POD-22, the 5.1 strip) has no name: meter-spots.ts says where to hold it.
 * - From the keyboard: Tab to the name, then Enter. The names become tab stops at the first Tab.
 * - #<view>/<look>/<model> opens the board of that module (#filters/mxl/m462.2: the second one).
 *
 * Why a separate file: this is all that loads at launch. The panel (module-board.ts), its CSS (Cascading Style Sheets), the cards and the meters
 * load on the first hold.
 * Used by: src/app.ts (initialiseModulePage).
 */
import { englishText } from '../../SUB MODULE - Rosetta.WBSps.ca/web/rosetta';
import { showRackPage } from '../app/rack-ratio';
import { board, findHeld, heldOf } from './board-parts';
import { layMeterSpots, spotAt } from './meter-spots';

/** The hold time in milliseconds that opens the board. */
const HOLD_MILLISECONDS = 600;
/** A module on a bucket. The modules of the ROUTER are the columns of one table: the head of a column is its module. */
export const MODULE = '.wbs-mod:not(.rack-blank, .rack-gap, .ir-pcb), .dv-m498:not(.rack-blank), .dbfs-frame-graph, .wr-grid th:has(> .dv-m498-top), .mp-spot';
/** The strip at the top of a module: the maker, then the model number. */
const TOP = ':scope > :is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)';

/** Gives the module around `t` (the outer one), or null. A blank panel is not a module. */
const moduleOf = (target: Element | null): HTMLElement | null => target?.closest<HTMLElement>(MODULE) ?? null;
/** Gives the name that is held: the model number, else the name at the foot. Null for a face with neither. */
export function nameOf(moduleElement: Element): HTMLElement | null {
  if (moduleElement.matches('.mp-spot')) return moduleElement as HTMLElement;
  const top = moduleElement.querySelector<HTMLElement>(TOP);
  return top?.textContent?.trim() ? top : footOf(moduleElement);
}
/** Gives the model number of a module, '' for none. The top can be a link (RAVENNA (RAVENNA audio-over-IP technology) on the SAP (Session Announcement Protocol) modules): then the name at the foot is held. */
export const modelOf = (moduleElement: Element): string => (moduleElement.matches('.mp-spot') ? textOf(moduleElement) : moduleElement.querySelector(`${TOP}, :scope > .dv-m498-top > a:last-child`)?.textContent?.trim() ?? '');
/** Gives the name at the foot of a module. */
export const footOf = (moduleElement: Element): HTMLElement | null => moduleElement.querySelector<HTMLElement>(':scope > .wbs-mod-does, :scope > .dbfs-foot > span');
/** Gives the (English) text of a name. A foot title can be in two halves (foot-title.ts keeps the whole). */
export const textOf = (name: Element): string => (name as HTMLElement).dataset.model ?? ((name as HTMLElement).classList.contains('wbs-mod-does') && (name as HTMLElement).dataset.does || englishText(name)).replace(/\s+/g, ' ').trim();

/** Gives the address name of a module: its face's, else its name and its number among those of the same name in the bucket. */
export function idOf(moduleElement: HTMLElement): { id: string; copy: number } {
  const held = heldOf(moduleElement);
  const slug = (candidate: Element) => { const name = nameOf(candidate); return name ? textOf(name).toLowerCase().replace(/[^a-z0-9.+]+/g, '-').replace(/^-|-$/g, '') : ''; };
  const own = slug(moduleElement);
  const mates = [...(moduleElement.closest('.meter-unit') ?? document).querySelectorAll<HTMLElement>(MODULE)].filter((candidate) => slug(candidate) === own);
  const copyNumber = Math.max(1, mates.indexOf(moduleElement) + 1);
  return { id: held?.id ?? (copyNumber > 1 ? `${own}.${copyNumber}` : own), copy: held?.copy ?? copyNumber };
}

/** Gives the name under a point, or null. Why: the name at the foot lets the pointer through to the module. */
function nameAt(target: Element, left: number, top: number): HTMLElement | null {
  if (target.closest('button, select, input, textarea, a, .pcb-host')) return null;
  const moduleElement = moduleOf(target), name = moduleElement && nameOf(moduleElement);
  if (!name) return moduleElement ? null : spotAt(target, left, top);
  if (name.contains(target)) return name;
  if (!name.classList.contains('wbs-mod-does')) return null;
  const box = name.getBoundingClientRect();
  return left >= box.left - 4 && left <= box.right + 4 && top >= box.top - 6 && top <= box.bottom + 6 ? name : null;
}

/** Loads the panel, the first time. */
const panel = () => import('./module-board');
/** Opens the board of the module around `name`, or closes it when it is open. */
function openBy(name: HTMLElement): void {
  const moduleElement = moduleOf(name);
  if (moduleElement) void panel().then((loaded) => loaded.toggleBoard(moduleElement));
}

/** The address opened a board, or asks for one that its view has not built yet. */
let asked = 0;
/** Opens the board that the address names, and closes one that it does not name. */
function fromAddress(): void {
  clearInterval(asked);
  const [view = '', , id = ''] = location.hash.slice(1).split('/');
  if (!id) { if (board.changed) void panel().then((loaded) => loaded.closeBoard()); return; }
  const want = decodeURIComponent(id).toLowerCase();
  let left = 40; // 10 s: a view is built, and fitted, some time after its address is read
  const look = () => {
    const stages = [...document.querySelectorAll<HTMLElement>('.meter-unit.rack-fitted')].filter((stage) => stage.offsetWidth);
    const first = stages.findIndex((stage) => stage.id.toLowerCase().startsWith(view.split(/[-+]/)[0]!.toLowerCase()));
    if (first > 0) stages.unshift(...stages.splice(first, 1));
    for (const stage of stages) {
      const found = findHeld(stage, want) ?? [...stage.querySelectorAll<HTMLElement>(MODULE)].find((candidate) => nameOf(candidate) && idOf(candidate).id === want);
      if (!found) continue;
      // a strip of a bank not shown yet is an empty panel: show its tab, and look again
      if (!nameOf(found)) { showRackPage(stage, +(found.dataset.rackPage ?? 0)); continue; }
      // The module is on a tab that does not show: go to that tab, or the board lies over another one.
      if (found.closest('.rack-spill') && stage.id.toLowerCase().startsWith(view.split(/[-+]/)[0]!.toLowerCase()) && left > 20) {
        const at = +(found.closest<HTMLElement>('[data-rack-page]')?.dataset.rackPage ?? 0);
        if (!at || !/^[a-z]+$/i.test(view)) continue; // (the address names the tab: the switcher shows it soon)
        clearInterval(asked);
        location.replace(location.hash.replace(view, `${view}-${at + 1}`)); // (its hashchange looks again)
        return;
      }
      clearInterval(asked);
      void panel().then((loaded) => loaded.openBoard(found));
      return;
    }
    layMeterSpots(); // the meters stand over every view
    const meter = [...document.querySelectorAll<HTMLElement>('.mp-spot')].find((candidate) => candidate.offsetWidth && idOf(candidate).id === want);
    if (meter) { clearInterval(asked); void panel().then((loaded) => loaded.openBoard(meter)); return; }
    if (--left < 0) clearInterval(asked);
  };
  asked = window.setInterval(look, 250);
  look();
}

/**
 * Starts the listeners: the hold, the keyboard and the address.
 *
 * Why: src/app.ts calls it one time. Then each module has its board without code of its own.
 */
export function initialiseModulePage(): void {
  board.open = (moduleElement) => void panel().then((loaded) => loaded.toggleBoard(moduleElement));
  document.addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.button !== 0 || !(pointerEvent.target instanceof Element)) return;
    const name = nameAt(pointerEvent.target, pointerEvent.clientX, pointerEvent.clientY);
    if (!name) return;
    const startLeft = pointerEvent.clientX, startTop = pointerEvent.clientY;
    name.classList.add('mp-holding');
    void panel(); // it loads while the finger is down
    const stop = () => { clearTimeout(timer); name.classList.remove('mp-holding'); document.removeEventListener('pointermove', move); };
    const move = (moveEvent: PointerEvent) => { if (Math.hypot(moveEvent.clientX - startLeft, moveEvent.clientY - startTop) > 6) stop(); };
    const timer = window.setTimeout(() => {
      stop();
      // The click at the end of the hold is not a click on the module. A finger sends none: then nothing waits for one.
      const eat = (clickEvent: Event) => { clickEvent.stopPropagation(); clickEvent.preventDefault(); };
      // (on the window: the masking tape listens on the document)
      addEventListener('click', eat, { capture: true, once: true });
      document.addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', eat, { capture: true }), 60), { once: true });
      openBy(name);
    }, HOLD_MILLISECONDS);
    document.addEventListener('pointermove', move, { passive: true });
    for (const eventType of ['pointerup', 'pointercancel'] as const) document.addEventListener(eventType, stop, { once: true });
  }, true);
  // A finger held on a name or a momentary key is the hold. Do not open the menu of the browser (touch audit, 2026-12-12).
  document.addEventListener('contextmenu', (menuEvent) => {
    const target = menuEvent.target;
    if (target instanceof Element && (target.closest('button[data-ir-key="talkback"], button[data-ir-key="flick"], [data-ls-talk]') || nameAt(target, menuEvent.clientX, menuEvent.clientY))) menuEvent.preventDefault();
  });
  document.addEventListener('keydown', (keyEvent) => {
    // The names of one bucket are one tab stop, ← and → go from name to name (#180: a stop for each name put 52 presses
    // before the view keys). The first Tab makes it (a bucket drawn later: the next Tab). Why not in the markup: a page has
    // hundreds of names, and only the keyboard needs them.
    const namesIn = (stage: Element) => [...stage.querySelectorAll<HTMLElement>(MODULE)].map(nameOf).filter((name): name is HTMLElement => !!name && name.offsetWidth > 0);
    const oneStop = (names: HTMLElement[], stop: HTMLElement) => names.forEach((name) => {
      name.tabIndex = name === stop ? 0 : -1;
      name.toggleAttribute('data-name-stop', name === stop);
      name.setAttribute('role', 'button');
      name.setAttribute('aria-label', `${textOf(name)}: circuit board`);
    });
    if (keyEvent.key === 'Tab') {
      layMeterSpots();
      for (const stage of document.querySelectorAll<HTMLElement>('.meter-unit')) {
        if (!stage.offsetWidth) continue;
        const names = namesIn(stage);
        const stop = names.find((name) => name.hasAttribute('data-name-stop')) ?? names[0];
        if (stop) oneStop(names, stop);
      }
      return;
    }
    if ((keyEvent.key === 'ArrowLeft' || keyEvent.key === 'ArrowRight') && !keyEvent.altKey && !keyEvent.ctrlKey && !keyEvent.metaKey) {
      const focused = keyEvent.target as HTMLElement, stage = focused.closest?.('.meter-unit');
      const names = stage ? namesIn(stage) : [], place = names.indexOf(focused);
      if (place < 0) return;
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      const next = names[(place + (keyEvent.key === 'ArrowLeft' ? -1 : 1) + names.length) % names.length]!;
      oneStop(names, next);
      next.focus({ preventScroll: true });
      return;
    }
    if ((keyEvent.key !== 'Enter' && keyEvent.key !== ' ') || keyEvent.repeat || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey) return;
    const target = keyEvent.target as HTMLElement, moduleElement = moduleOf(target);
    if (!moduleElement || nameOf(moduleElement) !== target) return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    openBy(target);
  }, true);
  addEventListener('hashchange', fromAddress);
  addEventListener('xtm-address', fromAddress);
  if (location.hash.split('/')[2]) fromAddress();
}
