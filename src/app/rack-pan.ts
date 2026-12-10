/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Grab and pan (user, 2026-12-05: "if there is not enough space on screen to show all the modules touching any
 * aluminium module extrusion should act like a grab and pan and scan"): where a rack's modules run past the screen,
 * a drag on a module's aluminium (its top strip, its trims and foot, a blank panel) moves the rack under the hand,
 * both ways. Keys, knobs, screens and screws keep their own clicks; a press that does not move is still a click
 * (a hold on the model number still opens the deep settings), one that pans eats the click that follows.
 */

/** The aluminium: the module's own face (trims, foot, the room between its groups) or the bay behind it (pressed
 *  on themselves), its top strip and a blank panel (anything in them) */
const FACE = '.wbs-mod, .dv-m498, .wbs-bay, .wr-grid-card, .wr-wire-wrap, .wr-grid :is(th, td):not(.wr-td-crosspoint)';
/** the router's are its table's top and foot rows and the M498's top strip */
const GRAB = '.wbs-mod-top, .rack-blank, .dv-m498-top, .wr-grid .wr-mod-top, .wr-grid .wr-mod-foot';
/** what is never a handle, even on the aluminium */
const NOT = 'button, a, input, select, textarea, label, canvas, svg, [role="button"], [role="slider"], [tabindex], .wbs-screw, .dv-screw, .wr-td-crosspoint, .dm-name, .wbs-mod-meter';
const MOVE = 4; // px before a press is a pan

const isHandle = (t: Element): boolean => {
  if (t.closest(NOT)) return false;
  return t.matches(FACE) || !!t.closest(GRAB);
};

/** the nearest box that scrolls and holds more than it shows */
function scroller(from: Element): HTMLElement | null {
  for (let el = from as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    const s = getComputedStyle(el);
    const x = /auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
    const y = /auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
    if (x || y) return el;
  }
  return null;
}

export function initRackPan(): void {
  // the hand shows on the aluminium only where there is more rack than screen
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
    // touch pans the rack by itself; only the left button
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
        // a pan is not a hold (the model number's deep settings) either
        t.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: e.pointerId }));
        window.getSelection()?.removeAllRanges();
      }
      ev.preventDefault();
      // instant: a rack that scrolls smoothly would chase the hand and fall behind it
      box.scrollTo({ left: l0 - dx, top: t0 - dy, behavior: 'instant' as ScrollBehavior });
    };
    const up = (ev: Event) => {
      if (!ev.isTrusted) return; // our own pointercancel, sent to stop a hold, is not the end of the pan
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.documentElement.classList.remove('rack-panning');
      // a pan is not a click on what it ended over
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
