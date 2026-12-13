/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The grab and pan of a rack.
 *
 * Why: the user asked for it (user, 2026-12-05: "if there is not enough space on screen to show all the modules
 * touching any aluminium module extrusion should act like a grab and pan and scan").
 * - When a rack's modules are wider or taller than the screen, a drag on a module's aluminium moves the rack with
 *   the pointer, in the two directions. The aluminium is the top strip, the trims, the foot and a blank panel.
 * - Keys, knobs, screens and screws keep their own clicks.
 * - A press that does not move is a click. A hold on the model number still opens the deep settings.
 * - A press that pans stops the click that comes after it.
 *
 * Used by: src/app.ts.
 */

/**
 * The aluminium that is a handle only when the press is on it directly: the module's face (trims, foot, the space
 * between its groups) and the bay behind it. GRAB holds the parts that are handles with all their contents.
 */
const FACE = '.wbs-mod, .dv-m498, .wbs-bay, .wr-grid-card, .wr-wire-wrap, .wr-grid :is(th, td):not(.wr-td-crosspoint)';
/** The parts that are handles with all their contents: top strips, blank panels, the router table's top and foot rows. */
const GRAB = '.wbs-mod-top, .rack-blank, .dv-m498-top, .wr-grid .wr-mod-top, .wr-grid .wr-mod-foot';
/** The elements that are never a handle, also on the aluminium. Why: they keep their own clicks. */
const NOT = 'button, a, input, select, textarea, label, canvas, svg, [role="button"], [role="slider"], [tabindex], .wbs-screw, .dv-screw, .wr-td-crosspoint, .dm-name, .wbs-mod-meter';
/** The distance in px that a press must move before it is a pan. */
const MOVE = 4;

/** Tells if a press on `t` can pan the rack. */
const isHandle = (t: Element): boolean => {
  if (t.closest(NOT)) return false;
  return t.matches(FACE) || !!t.closest(GRAB);
};

/** Gives the nearest parent that scrolls and has more content than it shows, or null. Why: that box is the one to pan. */
function scroller(from: Element): HTMLElement | null {
  for (let el = from as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    const s = getComputedStyle(el);
    const x = /auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
    const y = /auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
    if (x || y) return el;
  }
  return null;
}

/**
 * Starts the pan: the hand cursor on hover and the drag on pointerdown (left button, no modifier, not touch).
 *
 * Why: src/app.ts calls it once. Touch scrolls the rack by itself, so this file ignores touch.
 */
export function initRackPan(): void {
  // The hand cursor shows on the aluminium only where the rack is larger than the screen.
  let hovered: HTMLElement | null = null;
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const t = e.target as Element;
    const s = isHandle(t) ? scroller(t) : null;
    if (hovered && hovered !== s) hovered.classList.remove('rack-pannable');
    hovered = s;
    s?.classList.add('rack-pannable');
  });

  document.addEventListener('pointerdown', (e) => {
    // Touch scrolls the rack by itself. Use the left button only.
    if (e.pointerType === 'touch' || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target as Element;
    if (!isHandle(t)) return;
    const box = scroller(t);
    if (!box) return;
    const x0 = e.clientX, y0 = e.clientY, l0 = box.scrollLeft, t0 = box.scrollTop;
    let panning = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!panning) {
        if (Math.hypot(dx, dy) < MOVE) return;
        panning = true;
        document.documentElement.classList.add('rack-panning');
        // A pan is not a hold (the deep settings of the model number). Cancel the hold.
        t.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: e.pointerId }));
        window.getSelection()?.removeAllRanges();
      }
      ev.preventDefault();
      // Scroll instantly. A smooth scroll is slower than the pointer.
      box.scrollTo({ left: l0 - dx, top: t0 - dy, behavior: 'instant' as ScrollBehavior });
    };
    const up = (ev: Event) => {
      if (!ev.isTrusted) return; // Our own pointercancel stops a hold. It is not the end of the pan.
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.documentElement.classList.remove('rack-panning');
      // A pan is not a click on the element under the pointer at the end. Stop that click.
      if (!panning) return;
      const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 60);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}
