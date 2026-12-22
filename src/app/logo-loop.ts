/**
 * The footer's theme logos as one loop (user, 2026-12-18: "this is so many logos that it should be in a loop like a
 * swipe left and right to pick the mode"; "the APK.audio should go into that list").
 *
 * The logos ride round a drum that never stops turning (user, 2026-12-18: "i love this it should never stop moving in a
 * circular pattern"): the front of the drum is full size, the sides shrink and fade, the back is hidden. The logo of the
 * theme showing is lit wherever it is. A drag or swipe, the mouse wheel, or ←/→ on a focused logo spins the drum; a
 * logo clicked does what its own key always did (a new theme; again: the next meter scale, MXL (Media eXchange Layer) the next language,
 * APK.audio the next rack theme; `CTRL`: background). A reader who asks for less motion gets a drum that turns only by hand.
 * Why: eight logos took a third of the bar from the keys.
 *
 * The order is index.html's (user, 2026-12-18): the .ca logos, APK.audio, MXL, the .com logos, then MXL and APK.audio
 * again, round. The second MXL and APK.audio are made here (TWINS), so only the turning loop shows them twice.
 */

/** The keys shown twice, in the order their copies close the loop. */
const TWINS = ['btnMxl', 'btnApk'];

/** The theme a logo's key picks: its switchOrCycleTab('…') argument. */
const modeOf = (key: HTMLElement) => /switchOrCycleTab\('([^']+)'/.exec(key.getAttribute('onclick') ?? '')?.[1] ?? '';

/** The theme showing, in switchOrCycleTab's names. */
function modeNow(): string {
  if (document.documentElement.classList.contains('xtm-apk-layout')) return document.documentElement.classList.contains('xtm-apk-pod') ? 'like' : 'apk';
  const bodyClasses = document.body.classList;
  if (bodyClasses.contains('theme-wbs-ca')) return 'wbs-ca';
  if (bodyClasses.contains('theme-wbs-dark')) return 'wbs-dark';
  if (bodyClasses.contains('theme-leitch')) return 'leitch';
  if (bodyClasses.contains('theme-mccurdy-dark')) return 'mccurdy-dark';
  if (bodyClasses.contains('theme-mccurdy')) return 'mccurdy-light';
  if (bodyClasses.contains('theme-mxl')) return 'mxl';
  return '';
}

/** The drum's turn per second when left alone, in logos. */
const DRIFT = 0.12;
/** Half the drum's width on the bar, in pixels: a logo at the side is this far from the middle. */
const RADIUS_ACROSS = 150;
/** The pixels of drag for one logo of turn. */
const PIXELS_PER_LOGO = 60;

export function initialiseLogoLoop(): void {
  const box = document.querySelector<HTMLElement>('.drawer-toggle-right');
  // a lone panel moves the logos down its right edge instead (lower-unit-switcher.ts PANEL)
  if (!box || document.documentElement.classList.contains('xtm-panel')) return;
  for (const id of TWINS) {
    const key = document.getElementById(id);
    if (!key || key.parentElement !== box) continue;
    const copy = key.cloneNode(true) as HTMLElement;
    copy.id = `${id}2`;
    box.append(copy);
  }
  const keys = [...box.querySelectorAll<HTMLElement>(':scope > .footer-style-btn')];
  if (keys.length < 2) return;
  const keyCount = keys.length;
  box.classList.add('logo-loop');
  // every other address over its logo, the rest under, so neighbours' long addresses never run into each other
  // (user, 2026-12-19: "half the odd domain names above the logo even below")
  keys.forEach((key, keyIndex) => key.classList.toggle('loop-up', keyIndex % 2 === 1));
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
    keys.forEach((key, keyIndex) => {
      const angle = ((keyIndex - turn) / keyCount) * 2 * Math.PI;
      const across = Math.sin(angle) * Math.min(RADIUS_ACROSS, box.clientWidth / 2 - 24), depth = Math.cos(angle); // z 1 = front, -1 = back
      const front = (depth + 1) / 2;
      key.style.setProperty('--loop-x', `${across.toFixed(1)}px`);
      key.style.setProperty('--loop-s', (0.62 + 0.38 * front).toFixed(3));
      // only the front third of the drum shows: the sides fade out before their names can overlap
      const show = Math.max(0, Math.min(1, (depth - 0.45) / 0.45));
      key.style.opacity = (show * show).toFixed(3);
      key.style.zIndex = String(Math.round(front * 100));
      key.style.visibility = show > 0 ? '' : 'hidden';
      key.tabIndex = depth > 0.9 ? 0 : -1;
    });
  };
  /** Lights the logo of the theme showing (picked anywhere: SETTINGS ▸ THEME, an address, a logo). */
  const light = () => {
    const mode = modeNow();
    keys.forEach((key) => key.classList.toggle('loop-on', !!mode && modeOf(key) === mode));
  };

  const tick = (now: number) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!held && !still.matches && !document.hidden) { turn = (turn + DRIFT * elapsed) % keyCount; lay(); }
    requestAnimationFrame(tick);
  };

  // drag or swipe: the drum follows the finger; a drag is not a click
  let startLeft = 0, startTurn = 0, id = -1, dragged = false;
  box.addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.button !== 0) return;
    startLeft = pointerEvent.clientX; startTurn = turn; id = pointerEvent.pointerId; dragged = false; held = true;
  });
  box.addEventListener('pointermove', (pointerEvent) => {
    if (pointerEvent.pointerId !== id) return;
    const dx = pointerEvent.clientX - startLeft;
    if (!dragged && Math.abs(dx) < 6) return;
    if (!dragged) { dragged = true; box.setPointerCapture(id); box.classList.add('dragging'); }
    turn = (((startTurn - dx / PIXELS_PER_LOGO) % keyCount) + keyCount) % keyCount;
    lay();
  });
  const up = (pointerEvent: PointerEvent) => {
    if (pointerEvent.pointerId !== id) return;
    id = -1; held = false;
    box.classList.remove('dragging');
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener('click', (clickEvent) => { if (dragged) { clickEvent.stopPropagation(); clickEvent.preventDefault(); dragged = false; } }, true);
  // the mouse over the drum holds it, so a logo can be clicked where it is
  box.addEventListener('pointerenter', (pointerEvent) => { if (pointerEvent.pointerType === 'mouse') held = true; });
  box.addEventListener('pointerleave', (pointerEvent) => { if (pointerEvent.pointerType === 'mouse' && id < 0) held = false; });

  // the wheel turns the drum
  box.addEventListener('wheel', (wheelEvent) => {
    wheelEvent.preventDefault();
    turn = (((turn + (Math.abs(wheelEvent.deltaX) > Math.abs(wheelEvent.deltaY) ? wheelEvent.deltaX : wheelEvent.deltaY) / 120) % keyCount) + keyCount) % keyCount;
    lay();
  }, { passive: false });

  // ←/→: one logo round, and the one at the front takes the focus
  box.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'ArrowLeft' && keyEvent.key !== 'ArrowRight') return;
    keyEvent.preventDefault(); keyEvent.stopPropagation();
    turn = (((Math.round(turn) + (keyEvent.key === 'ArrowLeft' ? -1 : 1)) % keyCount) + keyCount) % keyCount;
    lay();
    keys[turn]!.focus({ preventScroll: true });
  });

  // the drum starts with the theme showing at the front
  const currentMode = modeNow();
  const at = keys.findIndex((key) => modeOf(key) === currentMode);
  if (at >= 0) turn = at;
  lay();
  light();
  requestAnimationFrame(tick);
  new MutationObserver(light).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(light).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
