/**
 * The footer's theme logos as one loop (user, 2026-12-18: "this is so many logos that it should be in a loop like a
 * swipe left and right to pick the mode"; "the APK.audio should go into that list").
 *
 * The logos ride round a drum that never stops turning (user, 2026-12-18: "i love this it should never stop moving in a
 * circular pattern"): the front of the drum is full size, the sides shrink and fade, the back is hidden. The logo of the
 * theme showing is lit wherever it is. A drag or swipe, the mouse wheel, or ←/→ on a focused logo spins the drum; a
 * logo clicked does what its own key always did (a new theme; again: the next meter scale, MXL the next language,
 * APK.audio the next rack theme; CTRL: background). A reader who asks for less motion gets a drum that turns only by hand.
 * Why: eight logos took a third of the bar from the keys.
 *
 * The order is index.html's (user, 2026-12-18): the .ca logos, APK.audio, MXL, the .com logos, then MXL and APK.audio
 * again, round. The second MXL and APK.audio are made here (TWINS), so only the turning loop shows them twice.
 */

/** The keys shown twice, in the order their copies close the loop. */
const TWINS = ['btnMxl', 'btnApk'];

/** The theme a logo's key picks: its switchOrCycleTab('…') argument. */
const modeOf = (b: HTMLElement) => /switchOrCycleTab\('([^']+)'/.exec(b.getAttribute('onclick') ?? '')?.[1] ?? '';

/** The theme showing, in switchOrCycleTab's names. */
function modeNow(): string {
  if (document.documentElement.classList.contains('xtm-apk-layout')) return document.documentElement.classList.contains('xtm-apk-pod') ? 'like' : 'apk';
  const c = document.body.classList;
  if (c.contains('theme-wbs-ca')) return 'wbs-ca';
  if (c.contains('theme-wbs-dark')) return 'wbs-dark';
  if (c.contains('theme-leitch')) return 'leitch';
  if (c.contains('theme-mccurdy-dark')) return 'mccurdy-dark';
  if (c.contains('theme-mccurdy')) return 'mccurdy-light';
  if (c.contains('theme-mxl')) return 'mxl';
  return '';
}

/** The drum's turn per second when left alone, in logos. */
const DRIFT = 0.12;
/** Half the drum's width on the bar, in px: a logo at the side is this far from the middle. */
const RX = 150;
/** The pixels of drag for one logo of turn. */
const PX_PER_LOGO = 60;

export function initLogoLoop(): void {
  const box = document.querySelector<HTMLElement>('.drawer-toggle-right');
  // a lone panel moves the logos down its right edge instead (lower-unit-switcher.ts PANEL)
  if (!box || document.documentElement.classList.contains('xtm-panel')) return;
  for (const id of TWINS) {
    const k = document.getElementById(id);
    if (!k || k.parentElement !== box) continue;
    const c = k.cloneNode(true) as HTMLElement;
    c.id = `${id}2`;
    box.append(c);
  }
  const keys = [...box.querySelectorAll<HTMLElement>(':scope > .footer-style-btn')];
  if (keys.length < 2) return;
  const n = keys.length;
  box.classList.add('logo-loop');
  // every other address over its logo, the rest under, so neighbours' long addresses never run into each other
  // (user, 2026-12-19: "half the odd domain names above the logo even below")
  keys.forEach((k, i) => k.classList.toggle('loop-up', i % 2 === 1));
  box.setAttribute('role', 'group');
  box.setAttribute('aria-roledescription', 'carousel');
  box.setAttribute('aria-label', 'Themes: drag or use the arrow keys to turn');

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /** The drum's turn, in logos (0: the first logo at the front). */
  let turn = 0;
  /** True while a finger or the mouse holds the drum. */
  let held = false;
  let last = performance.now();

  /** Places each logo on the drum: x along the bar, size, fade and stacking by its depth. */
  const lay = () => {
    keys.forEach((k, i) => {
      const a = ((i - turn) / n) * 2 * Math.PI;
      const x = Math.sin(a) * RX, z = Math.cos(a); // z 1 = front, -1 = back
      const front = (z + 1) / 2;
      k.style.setProperty('--loop-x', `${x.toFixed(1)}px`);
      k.style.setProperty('--loop-s', (0.62 + 0.38 * front).toFixed(3));
      // only the front third of the drum shows: the sides fade out before their names can overlap
      const show = Math.max(0, Math.min(1, (z - 0.45) / 0.45));
      k.style.opacity = (show * show).toFixed(3);
      k.style.zIndex = String(Math.round(front * 100));
      k.style.visibility = show > 0 ? '' : 'hidden';
      k.tabIndex = z > 0.9 ? 0 : -1;
    });
  };
  /** Lights the logo of the theme showing (picked anywhere: SETTINGS ▸ THEME, an address, a logo). */
  const light = () => {
    const m = modeNow();
    keys.forEach((k) => k.classList.toggle('loop-on', !!m && modeOf(k) === m));
  };

  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!held && !still.matches && !document.hidden) { turn = (turn + DRIFT * dt) % n; lay(); }
    requestAnimationFrame(tick);
  };

  // drag or swipe: the drum follows the finger; a drag is not a click
  let x0 = 0, t0 = 0, id = -1, dragged = false;
  box.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    x0 = e.clientX; t0 = turn; id = e.pointerId; dragged = false; held = true;
  });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0;
    if (!dragged && Math.abs(dx) < 6) return;
    if (!dragged) { dragged = true; box.setPointerCapture(id); box.classList.add('dragging'); }
    turn = (((t0 - dx / PX_PER_LOGO) % n) + n) % n;
    lay();
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1; held = false;
    box.classList.remove('dragging');
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
  // the mouse over the drum holds it, so a logo can be clicked where it is
  box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') held = true; });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && id < 0) held = false; });

  // the wheel turns the drum
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    turn = (((turn + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 120) % n) + n) % n;
    lay();
  }, { passive: false });

  // ←/→: one logo round, and the one at the front takes the focus
  box.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation();
    turn = (((Math.round(turn) + (e.key === 'ArrowLeft' ? -1 : 1)) % n) + n) % n;
    lay();
    keys[turn]!.focus({ preventScroll: true });
  });

  // the drum starts with the theme showing at the front
  const m = modeNow();
  const at = keys.findIndex((k) => modeOf(k) === m);
  if (at >= 0) turn = at;
  lay();
  light();
  requestAnimationFrame(tick);
  new MutationObserver(light).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(light).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
