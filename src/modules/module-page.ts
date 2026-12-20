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
 * Used by: src/app.ts (initModulePage).
 */
import { englishText } from '../../Rosetta.WBSps.ca/web/rosetta';
import { showRackPage } from '../app/rack-ratio';
import { board, findHeld, heldOf } from './board-parts';
import { layMeterSpots, spotAt } from './meter-spots';

/** The hold time in milliseconds that opens the board. */
const HOLD_MS = 600;
/** A module on a bucket. The modules of the ROUTER are the columns of one table: the head of a column is its module. */
export const MODULE = '.wbs-mod:not(.rack-blank, .rack-gap, .ir-pcb), .dv-m498:not(.rack-blank), .dbfs-frame-graph, .wr-grid th:has(> .dv-m498-top), .mp-spot';
/** The strip at the top of a module: the maker, then the model number. */
const TOP = ':scope > :is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)';

/** Gives the module around `t` (the outer one), or null. A blank panel is not a module. */
const moduleOf = (t: Element | null): HTMLElement | null => t?.closest<HTMLElement>(MODULE) ?? null;
/** Gives the name that is held: the model number, else the name at the foot. Null for a face with neither. */
export function nameOf(mod: Element): HTMLElement | null {
  if (mod.matches('.mp-spot')) return mod as HTMLElement;
  const top = mod.querySelector<HTMLElement>(TOP);
  return top?.textContent?.trim() ? top : footOf(mod);
}
/** Gives the model number of a module, '' for none. The top can be a link (RAVENNA (RAVENNA audio-over-IP technology) on the SAP (Session Announcement Protocol) modules): then the name at the foot is held. */
export const modelOf = (mod: Element): string => (mod.matches('.mp-spot') ? textOf(mod) : mod.querySelector(`${TOP}, :scope > .dv-m498-top > a:last-child`)?.textContent?.trim() ?? '');
/** Gives the name at the foot of a module. */
export const footOf = (mod: Element): HTMLElement | null => mod.querySelector<HTMLElement>(':scope > .wbs-mod-does, :scope > .dbfs-foot > span');
/** Gives the (English) text of a name. A foot title can be in two halves (foot-title.ts keeps the whole). */
export const textOf = (name: Element): string => (name as HTMLElement).dataset.model ?? ((name as HTMLElement).classList.contains('wbs-mod-does') && (name as HTMLElement).dataset.does || englishText(name)).replace(/\s+/g, ' ').trim();

/** Gives the address name of a module: its face's, else its name and its number among those of the same name in the bucket. */
export function idOf(mod: HTMLElement): { id: string; copy: number } {
  const h = heldOf(mod);
  const slug = (m: Element) => { const n = nameOf(m); return n ? textOf(n).toLowerCase().replace(/[^a-z0-9.+]+/g, '-').replace(/^-|-$/g, '') : ''; };
  const own = slug(mod);
  const mates = [...(mod.closest('.meter-unit') ?? document).querySelectorAll<HTMLElement>(MODULE)].filter((m) => slug(m) === own);
  const k = Math.max(1, mates.indexOf(mod) + 1);
  return { id: h?.id ?? (k > 1 ? `${own}.${k}` : own), copy: h?.copy ?? k };
}

/** Gives the name under a point, or null. Why: the name at the foot lets the pointer through to the module. */
function nameAt(t: Element, x: number, y: number): HTMLElement | null {
  if (t.closest('button, select, input, textarea, a, .pcb-host')) return null;
  const mod = moduleOf(t), name = mod && nameOf(mod);
  if (!name) return mod ? null : spotAt(t, x, y);
  if (name.contains(t)) return name;
  if (!name.classList.contains('wbs-mod-does')) return null;
  const r = name.getBoundingClientRect();
  return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 6 && y <= r.bottom + 6 ? name : null;
}

/** Loads the panel, the first time. */
const panel = () => import('./module-board');
/** Opens the board of the module around `name`, or closes it when it is open. */
function openBy(name: HTMLElement): void {
  const mod = moduleOf(name);
  if (mod) void panel().then((p) => p.toggleBoard(mod));
}

/** The address opened a board, or asks for one that its view has not built yet. */
let asked = 0;
/** Opens the board that the address names, and closes one that it does not name. */
function fromAddress(): void {
  clearInterval(asked);
  const [view = '', , id = ''] = location.hash.slice(1).split('/');
  if (!id) { if (board.changed) void panel().then((p) => p.closeBoard()); return; }
  const want = decodeURIComponent(id).toLowerCase();
  let left = 40; // 10 s: a view is built, and fitted, some time after its address is read
  const look = () => {
    const stages = [...document.querySelectorAll<HTMLElement>('.meter-unit.rack-fitted')].filter((s) => s.offsetWidth);
    const first = stages.findIndex((s) => s.id.toLowerCase().startsWith(view.split(/[-+]/)[0]!.toLowerCase()));
    if (first > 0) stages.unshift(...stages.splice(first, 1));
    for (const s of stages) {
      const m = findHeld(s, want) ?? [...s.querySelectorAll<HTMLElement>(MODULE)].find((e) => nameOf(e) && idOf(e).id === want);
      if (!m) continue;
      // a strip of a bank not shown yet is an empty panel: show its tab, and look again
      if (!nameOf(m)) { showRackPage(s, +(m.dataset.rackPage ?? 0)); continue; }
      // The module is on a tab that does not show: go to that tab, or the board lies over another one.
      if (m.closest('.rack-spill') && s.id.toLowerCase().startsWith(view.split(/[-+]/)[0]!.toLowerCase()) && left > 20) {
        const at = +(m.closest<HTMLElement>('[data-rack-page]')?.dataset.rackPage ?? 0);
        if (!at || !/^[a-z]+$/i.test(view)) continue; // (the address names the tab: the switcher shows it soon)
        clearInterval(asked);
        location.replace(location.hash.replace(view, `${view}-${at + 1}`)); // (its hashchange looks again)
        return;
      }
      clearInterval(asked);
      void panel().then((p) => p.openBoard(m));
      return;
    }
    layMeterSpots(); // the meters stand over every view
    const meter = [...document.querySelectorAll<HTMLElement>('.mp-spot')].find((e) => e.offsetWidth && idOf(e).id === want);
    if (meter) { clearInterval(asked); void panel().then((p) => p.openBoard(meter)); return; }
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
export function initModulePage(): void {
  board.open = (mod) => void panel().then((p) => p.toggleBoard(mod));
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const name = nameAt(e.target, e.clientX, e.clientY);
    if (!name) return;
    const x = e.clientX, y = e.clientY;
    name.classList.add('mp-holding');
    void panel(); // it loads while the finger is down
    const stop = () => { clearTimeout(timer); name.classList.remove('mp-holding'); document.removeEventListener('pointermove', move); };
    const move = (m: PointerEvent) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 6) stop(); };
    const timer = window.setTimeout(() => {
      stop();
      // The click at the end of the hold is not a click on the module. A finger sends none: then nothing waits for one.
      const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      // (on the window: the masking tape listens on the document)
      addEventListener('click', eat, { capture: true, once: true });
      document.addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', eat, { capture: true }), 60), { once: true });
      openBy(name);
    }, HOLD_MS);
    document.addEventListener('pointermove', move, { passive: true });
    for (const ev of ['pointerup', 'pointercancel'] as const) document.addEventListener(ev, stop, { once: true });
  }, true);
  // A finger held on a name or a momentary key is the hold. Do not open the menu of the browser (touch audit, 2026-12-12).
  document.addEventListener('contextmenu', (e) => {
    const t = e.target;
    if (t instanceof Element && (t.closest('button[data-ir-key="talkback"], button[data-ir-key="flick"], [data-ls-talk]') || nameAt(t, e.clientX, e.clientY))) e.preventDefault();
  });
  document.addEventListener('keydown', (e) => {
    // The first Tab makes each name that shows a tab stop (a bucket drawn later: the next Tab). Why not in the markup:
    // a page has hundreds of names, and only the keyboard needs them.
    if (e.key === 'Tab') {
      layMeterSpots();
      for (const s of document.querySelectorAll<HTMLElement>('.meter-unit')) {
        if (!s.offsetWidth) continue;
        for (const m of s.querySelectorAll(MODULE)) {
          const n = nameOf(m);
          if (n && n.tabIndex < 0) { n.tabIndex = 0; n.setAttribute('role', 'button'); n.setAttribute('aria-label', `${textOf(n)}: circuit board`); }
        }
      }
      return;
    }
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement, mod = moduleOf(t);
    if (!mod || nameOf(mod) !== t) return;
    e.preventDefault();
    e.stopPropagation();
    openBy(t);
  }, true);
  addEventListener('hashchange', fromAddress);
  addEventListener('xtm-address', fromAddress);
  if (location.hash.split('/')[2]) fromAddress();
}
