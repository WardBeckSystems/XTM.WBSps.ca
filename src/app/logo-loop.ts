/**
 * The footer's theme logos as one loop (user, 2026-12-18: "this is so many logos that it should be in a loop like a
 * swipe left and right to pick the mode"; "the APK.audio should go into that list").
 *
 * The logo of the theme showing sits in the middle, its two neighbours faded either side; the others wait off the bar.
 * A drag or swipe left/right, the mouse wheel, or ←/→ on a focused logo steps the loop, and the logo stepped to is
 * pushed (its theme comes up, as its own key did). A faded neighbour clicked steps to it. The middle logo clicked does
 * what it always did (again: the next meter scale, MXL the next language, APK.audio the next rack theme; CTRL: background).
 * Why: eight logos took a third of the bar from the keys.
 */

/** The theme a logo's key picks: its switchOrCycleTab('…') argument. */
const modeOf = (b: HTMLElement) => /switchOrCycleTab\('([^']+)'/.exec(b.getAttribute('onclick') ?? '')?.[1] ?? '';

/** The theme showing, in switchOrCycleTab's names. */
function modeNow(): string {
  if (document.documentElement.classList.contains('xtm-apk-layout')) return 'apk';
  const c = document.body.classList;
  if (c.contains('theme-wbs-ca')) return 'wbs-ca';
  if (c.contains('theme-wbs-dark')) return 'wbs-dark';
  if (c.contains('theme-leitch')) return 'leitch';
  if (c.contains('theme-mccurdy-dark')) return 'mccurdy-dark';
  if (c.contains('theme-mccurdy')) return 'mccurdy-light';
  if (c.contains('theme-mxl')) return 'mxl';
  return '';
}

/** The pixels of drag that make one step. */
const STEP_PX = 48;
/** localStorage: which of the keys of one theme (the three LEITCH badges) was last picked. */
const KEY = 'xtm.logo-loop';

export function initLogoLoop(): void {
  const box = document.querySelector<HTMLElement>('.drawer-toggle-right');
  // a lone panel moves the logos down its right edge instead (lower-unit-switcher.ts PANEL)
  if (!box || document.documentElement.classList.contains('xtm-panel')) return;
  const keys = [...box.querySelectorAll<HTMLElement>(':scope > .footer-style-btn')];
  if (keys.length < 2) return;
  const n = keys.length;
  box.classList.add('logo-loop');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-roledescription', 'carousel');
  box.setAttribute('aria-label', 'Themes: swipe or use the arrow keys');

  let at = 0;
  try { at = Math.max(0, Math.min(n - 1, +(localStorage.getItem(KEY) ?? 0))); } catch {}
  /** True while the loop itself pushes a key (its click must reach the key). */
  let passing = false;

  /** Places the keys: the one at `at` in the middle, its neighbours either side, the rest hidden. */
  const lay = () => {
    keys.forEach((k, i) => {
      const d = ((i - at + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
      k.dataset.loop = d === 0 ? 'mid' : d === -1 ? 'prev' : d === 1 ? 'next' : 'off';
      k.tabIndex = d === 0 ? 0 : -1;
      k.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
    });
  };
  /** Follows the theme showing (picked anywhere: SETTINGS ▸ THEME, an address, a logo). */
  const follow = () => {
    const m = modeNow();
    if (!m || modeOf(keys[at]!) === m) return;
    const i = keys.findIndex((k) => modeOf(k) === m);
    if (i >= 0) { at = i; lay(); }
  };
  /** Steps the loop by d and pushes the logo stepped to, when its theme is not the one showing. */
  const step = (d: number) => {
    if (!d) return;
    at = (((at + d) % n) + n) % n;
    try { localStorage.setItem(KEY, String(at)); } catch {}
    lay();
    const k = keys[at]!;
    if (modeOf(k) !== modeNow()) { passing = true; try { k.click(); } finally { passing = false; } }
    k.focus({ preventScroll: true });
  };

  // a faded neighbour clicked steps to it (its own key's click would skip the loop)
  let dragged = false;
  box.addEventListener('click', (e) => {
    if (passing) return;
    const k = (e.target as HTMLElement).closest<HTMLElement>('.footer-style-btn');
    if (dragged || (k && k.dataset.loop !== 'mid')) {
      e.stopPropagation(); e.preventDefault();
      if (!dragged && k) step(k.dataset.loop === 'prev' ? -1 : 1);
    }
    dragged = false;
  }, true);

  // drag or swipe: the logos follow the finger, and let go they step one logo per STEP_PX
  let x0 = 0, id = -1;
  box.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    x0 = e.clientX; id = e.pointerId; dragged = false;
  });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0;
    if (!dragged && Math.abs(dx) < 6) return;
    if (!dragged) { dragged = true; box.setPointerCapture(id); box.classList.add('dragging'); }
    box.style.setProperty('--loop-dx', `${dx}px`);
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    box.classList.remove('dragging');
    box.style.removeProperty('--loop-dx');
    if (dragged) step(-Math.round((e.clientX - x0) / STEP_PX) || -Math.sign(e.clientX - x0));
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', (e) => { if (e.pointerId === id) { id = -1; dragged = false; box.classList.remove('dragging'); box.style.removeProperty('--loop-dx'); } });

  // the wheel: one notch, one logo (a trackpad's run of small deltas adds up first)
  let acc = 0, quiet = 0;
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    const now = performance.now();
    if (now - quiet > 400) acc = 0;
    quiet = now;
    acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(acc) >= 40) { step(Math.sign(acc)); acc = 0; quiet = now + 250; }
  }, { passive: false });

  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowLeft' ? -1 : 1); }
  });

  lay();
  follow();
  new MutationObserver(follow).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(follow).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
