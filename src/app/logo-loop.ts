/**
 * The footer's theme logos as one loop (user, 2026-12-18: "this is so many logos that it should be in a loop like a
 * swipe left and right to pick the mode"; "the APK.audio should go into that list").
 *
 * The logos ride round a drum that never stops turning (user, 2026-12-18: "i love this it should never stop moving in a
 * circular pattern"): the front of the drum is full size, the sides shrink and fade, the rest are hidden. The logo of the
 * theme showing is lit wherever it is. A drag or swipe, the mouse wheel, or ←/→ on a focused logo spins the drum; a
 * logo clicked does what its own key does (a new theme; again: LEITCH (Leitch Technology) the next plate, APK.audio the next rack theme,
 * Like.audio the next video pair; `CTRL`: background; no push resets or cycles the meter scale or the language, XTM#334). A reader who asks for less motion gets a drum that turns only by hand.
 * Why: eight logos took a third of the bar from the keys.
 *
 * 2026-12-22 (user: "no more than 3 logos at once"): three logos at most showing.
 *
 * 2026-12-23 (user: "remove the auto change and speed up the rolling"): the turning loop never changes the theme; only a
 * logo clicked does. One logo in about 6 seconds.
 *
 * 2026-12-23 (user: "this needs to continually loops in random orders"): the row no longer bounces end to end. It goes on
 * without an end, and each lap of the logos is dealt in a new random order (not index.html's order).
 */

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

/** The turn per second when left alone, in logos (user, 2026-12-23: "speed up the rolling"): one logo in about 6 seconds. */
const DRIFT = 0.16;
/** The most space between two logos on the bar, in pixels. */
const RADIUS_ACROSS = 150;
/** The pixels of drag for one logo of turn. */
const PIXELS_PER_LOGO = 60;

export function initialiseLogoLoop(): void {
  const box = document.querySelector<HTMLElement>('.drawer-toggle-right');
  // a lone panel moves the logos down its right edge instead (lower-unit-switcher.ts PANEL)
  if (!box) return;
  const keys = [...box.querySelectorAll<HTMLElement>(':scope > .footer-style-btn')];
  // index.html marks the box as the loop, so that the first paint already holds its final 360 by 40 pixels (XTM (Ward-Beck XTM console) issue 170)
  if (document.documentElement.classList.contains('xtm-panel') || keys.length < 2) {
    box.classList.remove('logo-loop');
    return;
  }
  box.setAttribute('role', 'group');
  box.setAttribute('aria-roledescription', 'carousel');
  box.setAttribute('aria-label', 'Themes: drag or use the arrow keys to turn');

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /** The drum's place, in logos, without an end either way. */
  let turn = 0;
  /** The logos dealt so far, one for each place; `line[0]` is at the place `firstPlace`. */
  const line: HTMLElement[] = [];
  let firstPlace = 0;
  /** A new random order of all the logos, none of the first two being one of the two `neighbours` they join on to. */
  const deal = (neighbours: HTMLElement[]): HTMLElement[] => {
    const lap = [...keys];
    for (let last = lap.length - 1; last > 0; last--) {
      const other = Math.floor(Math.random() * (last + 1));
      [lap[last], lap[other]] = [lap[other]!, lap[last]!];
    }
    // three logos show at once, so a logo must not come again within three places of itself
    const fits = lap.filter((key) => !neighbours.includes(key));
    const head = fits.slice(0, neighbours.length);
    return [...head, ...lap.filter((key) => !head.includes(key))];
  };
  /** The logo at a place; deals more laps before or after the line as they are needed. */
  const keyAt = (place: number): HTMLElement => {
    while (place >= firstPlace + line.length) line.push(...deal(line.slice(-2)));
    while (place < firstPlace) {
      const lap = deal(line.slice(0, 2)).reverse();
      line.unshift(...lap);
      firstPlace -= lap.length;
    }
    return line[place - firstPlace]!;
  };
  /** True while a finger or the mouse holds the drum. */
  let held = false;
  let last = performance.now();
  /**
   * The width of the drum. Why (XTM#237): reading box.clientWidth in each frame, after the writes of the frame before,
   * forced a style recalc and a layout 45 times a second. The observer gives it after the browser's own layout.
   * Until then: the 360 pixels of css/components/footer-bar.css.
   */
  let boxWidth = 360;

  /** Places each logo on the drum: x along the bar, size, fade and stacking by its depth. */
  const lay = () => {
    const spacing = Math.min(RADIUS_ACROSS, boxWidth / 3);
    const showing = new Map<HTMLElement, number>();
    for (let place = Math.ceil(turn - 1.4); place <= Math.floor(turn + 1.4); place++) showing.set(keyAt(place), place);
    keys.forEach((key) => {
      const place = showing.get(key);
      if (place === undefined) { key.style.opacity = '0'; key.style.visibility = 'hidden'; key.tabIndex = -1; return; }
      const away = place - turn; // in logos: 0 is the middle
      const front = Math.max(0, 1 - Math.abs(away) / 1.5);
      // every other address over its logo, the rest under, so neighbours' long addresses never run into each other
      // (user, 2026-12-19: "half the odd domain names above the logo even below"): by place, as the order is random
      key.classList.toggle('loop-up', Math.abs(place % 2) === 1);
      key.style.setProperty('--loop-x', `${(away * spacing).toFixed(1)}px`);
      key.style.setProperty('--loop-s', (0.62 + 0.38 * front).toFixed(3));
      // no more than three logos at once: past one and a third logos from the middle a logo is gone (user, 2026-12-22)
      const show = Math.max(0, Math.min(1, (1.4 - Math.abs(away)) / 0.4));
      key.style.opacity = (show * show).toFixed(3);
      key.style.zIndex = String(Math.round(front * 100));
      key.style.visibility = show > 0 ? '' : 'hidden';
      key.tabIndex = Math.abs(away) < 0.5 ? 0 : -1;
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
    if (!held && !still.matches && !document.hidden) {
      turn += DRIFT * elapsed;
      lay();
    }
    requestAnimationFrame(tick);
  };

  // drag or swipe: the drum follows the finger; a drag is not a click
  let startLeft = 0, startTurn = 0, pointerIdentifier = -1, dragged = false;
  box.addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.button !== 0) return;
    startLeft = pointerEvent.clientX; startTurn = turn; pointerIdentifier = pointerEvent.pointerId; dragged = false; held = true;
  });
  box.addEventListener('pointermove', (pointerEvent) => {
    if (pointerEvent.pointerId !== pointerIdentifier) return;
    const distanceAcross = pointerEvent.clientX - startLeft;
    if (!dragged && Math.abs(distanceAcross) < 6) return;
    if (!dragged) { dragged = true; box.setPointerCapture(pointerIdentifier); box.classList.add('dragging'); }
    turn = startTurn - distanceAcross / PIXELS_PER_LOGO;
    lay();
  });
  const up = (pointerEvent: PointerEvent) => {
    if (pointerEvent.pointerId !== pointerIdentifier) return;
    pointerIdentifier = -1; held = false;
    box.classList.remove('dragging');
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener('click', (clickEvent) => { if (dragged) { clickEvent.stopPropagation(); clickEvent.preventDefault(); dragged = false; } }, true);
  // the mouse over the drum holds it, so a logo can be clicked where it is
  box.addEventListener('pointerenter', (pointerEvent) => { if (pointerEvent.pointerType === 'mouse') held = true; });
  box.addEventListener('pointerleave', (pointerEvent) => { if (pointerEvent.pointerType === 'mouse' && pointerIdentifier < 0) held = false; });

  // the wheel turns the drum
  box.addEventListener('wheel', (wheelEvent) => {
    wheelEvent.preventDefault();
    turn += (Math.abs(wheelEvent.deltaX) > Math.abs(wheelEvent.deltaY) ? wheelEvent.deltaX : wheelEvent.deltaY) / 120;
    lay();
  }, { passive: false });

  // ←/→: one logo round, and the one at the front takes the focus
  box.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'ArrowLeft' && keyEvent.key !== 'ArrowRight') return;
    keyEvent.preventDefault(); keyEvent.stopPropagation();
    turn = Math.round(turn) + (keyEvent.key === 'ArrowLeft' ? -1 : 1);
    lay();
    keyAt(turn).focus({ preventScroll: true });
  });

  // the drum starts with the theme showing at the front
  const currentMode = modeNow();
  const current = keys.find((key) => modeOf(key) === currentMode);
  line.push(...deal([]));
  if (current) turn = line.indexOf(current);
  new ResizeObserver(() => {
    if (!box.clientWidth || box.clientWidth === boxWidth) return;
    boxWidth = box.clientWidth;
    lay();
  }).observe(box);
  lay();
  box.classList.add('loop-laid');
  light();
  // the drum turns after the page has loaded: no frame work during the load
  const start = () => { last = performance.now(); requestAnimationFrame(tick); };
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  new MutationObserver(light).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(light).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
