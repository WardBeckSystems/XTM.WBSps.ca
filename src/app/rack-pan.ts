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
/** The distance in pixels that a press must move before it is a pan. */
const MOVE = 4;

/** Tells if a press on `t` can pan the rack. */
const isHandle = (element: Element): boolean => {
  if (element.closest(NOT)) return false;
  return element.matches(FACE) || !!element.closest(GRAB);
};

/** Gives the nearest parent that scrolls and has more content than it shows, or null. Why: that box is the one to pan. */
function scroller(from: Element): HTMLElement | null {
  for (let element = from as HTMLElement | null; element && element !== document.body; element = element.parentElement) {
    const style = getComputedStyle(element);
    const scrollsAcross = /auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1;
    const scrollsDown = /auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1;
    if (scrollsAcross || scrollsDown) return element;
  }
  return null;
}

/**
 * Starts the pan: the hand cursor on hover and the drag on pointerdown (left button, no modifier, not touch).
 *
 * Why: src/app.ts calls it once. Touch scrolls the rack by itself, so this file ignores touch.
 */
export function initialiseRackPan(): void {
  // The hand cursor shows on the aluminium only where the rack is larger than the screen.
  let hovered: HTMLElement | null = null;
  document.addEventListener('pointerover', (pointerEvent) => {
    if (pointerEvent.pointerType === 'touch') return;
    const target = pointerEvent.target as Element;
    const scrollBox = isHandle(target) ? scroller(target) : null;
    if (hovered && hovered !== scrollBox) hovered.classList.remove('rack-pannable');
    hovered = scrollBox;
    scrollBox?.classList.add('rack-pannable');
  });

  document.addEventListener('pointerdown', (pointerEvent) => {
    // Touch scrolls the rack by itself. Use the left button only.
    if (pointerEvent.pointerType === 'touch' || pointerEvent.button !== 0 || pointerEvent.ctrlKey || pointerEvent.metaKey || pointerEvent.shiftKey) return;
    const target = pointerEvent.target as Element;
    if (!isHandle(target)) return;
    const box = scroller(target);
    if (!box) return;
    const startLeft = pointerEvent.clientX, startTop = pointerEvent.clientY, startScrollLeft = box.scrollLeft, startScrollTop = box.scrollTop;
    let panning = false;
    const move = (moveEvent: PointerEvent) => {
      const movedLeft = moveEvent.clientX - startLeft, movedTop = moveEvent.clientY - startTop;
      if (!panning) {
        if (Math.hypot(movedLeft, movedTop) < MOVE) return;
        panning = true;
        document.documentElement.classList.add('rack-panning');
        // A pan is not a hold (the deep settings of the model number). Cancel the hold.
        target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: pointerEvent.pointerId }));
        window.getSelection()?.removeAllRanges();
      }
      moveEvent.preventDefault();
      // Scroll instantly. A smooth scroll is slower than the pointer.
      box.scrollTo({ left: startScrollLeft - movedLeft, top: startScrollTop - movedTop, behavior: 'instant' as ScrollBehavior });
    };
    const up = (upEvent: Event) => {
      if (!upEvent.isTrusted) return; // Our own pointercancel stops a hold. It is not the end of the pan.
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.documentElement.classList.remove('rack-panning');
      // A pan is not a click on the element under the pointer at the end. Stop that click.
      if (!panning) return;
      const eat = (clickEvent: Event) => { clickEvent.stopPropagation(); clickEvent.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 60);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}
