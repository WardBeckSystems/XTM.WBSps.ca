/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * SETTINGS as racks of modules: each setting is a module (user, 2026-12-13: "each setting is a module").
 *
 * The drawer's cards (index.html .drawer-card) stay the source: every <select>, checkbox, range, key and link keeps
 * its id, its storage and the code that reads it. This file moves each control onto a module face of its own and
 * hides the old form element behind the face:
 *   a choice   the <select> hidden; a red dot-matrix screen with BACK / NEXT (dot-step.ts); a click on the screen
 *              opens the whole list (the setting-rings rule)
 *   on / off   the checkbox hidden; a latching key, lit while on ("if it glows it goes")
 *   a range    the range hidden; a knob with its scale, the value on a red screen below it
 *   an action  the existing button or link, as a key (downloads, OPEN, TEST MODE, CLEAR)
 * A pick sets the hidden control and sends the events the old control sent (input + change; a click on a checkbox),
 * so the code that listens is the same code. A sync paints the faces from the controls (a saved config sets them
 * without events) while the page shows.
 *
 * The modules stand in racks by the old card, each a rack tab (index.html #settingsStage data-rack-page-names):
 * AUDIO · TAP · METERS · PPM · BAR · CHART · MEMORY. Top left the theme's brand, top right the setting's short name, the foot
 * what it acts on (module-face-lettering). The first module, FIND, holds the search over views and settings and the
 * close (lower-unit-switcher.ts puts them in .set-find-home); a hit on a setting opens its tab and flashes its module.
 *
 * The console memory (.WBS, the storage permission) and the data export are the MEMORY rack (user, 2026-12-13: "many
 * settings were lost"; they had moved to LOGGING, which opened them only once it was built).
 *
 * Why a separate file: one job, the faces. Used by: settings-drawer.ts (start-up).
 */
import { esc } from '../modules/wbs-module';
import { knobSvg } from '../modules/insert-panel';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../views/xtm/lib/dot-step';
import { setDotName, dotNameSvg } from '../views/xtm/lib/dot-name';
import { fillOptions, ensureOption } from '../views/xtm/lib/lazy-options';
import { onShown } from '../modules/visible-loop';

/** The tabs of the page, in order. Why: the stage names them (data-rack-page-names) and a found setting opens its own. */
const PAGES = ['AUDIO', 'TAP', 'METERS', 'PPM · BAR', 'CHART', 'MEMORY'] as const;
type Page = typeof PAGES[number];

/** The two screen rows of a choice, by value, where the option's own words do not pack into 2 × 8. */
type Rows = Record<string, readonly [string, string?]>;
const LAMP: Rows = {
  amber: ['AMBER', 'TOP'], amber_bottom: ['AMBER', 'BOTTOM'], tungsten: ['TUNGSTEN', '2700K'], golden: ['GOLDEN', 'HONEY'],
  parchment: ['AGED', 'PARCHMNT'], white: ['WHITE', '5000K'], warm_white: ['WARM WHT', '3200K'], green_glow: ['GREEN', 'PHOSPHOR'],
  dark_night: ['NIGHT', 'DIAL'], unlit: ['UNLIT', 'DAYLIGHT'],
};
const DIAL: Rows = {
  auto: ['AUTO', 'MATCHED'], classic_buff: ['BUFF', 'CREAM'], parchment: ['AGED', 'PARCHMNT'], champagne: ['CHAMPGNE', 'METALLIC'],
  slate_neutral: ['SLATE', 'GREY'], dark_night: ['NIGHT', 'DIAL'], pure_white: ['WHITE', 'TECH'],
};
const ROWS: Record<string, Rows> = {
  selectSysAudioMode: { browser: ['TAB', 'AUDIO'], loopback: ['OS AUDIO', 'BRIDGE'], monitor: ['SCREEN', 'AUDIO'] },
  selectConsoleBackground: {
    'wbs-ca': ['WARDBECK', '.CA'], 'wbs-dark': ['WARDBECK', '.COM'], 'mccurdy-dark': ['MCCURDY', '.CA'], 'mccurdy-light': ['MCCURDY', '.COM'],
    mxl: ['MXL'], apk: ['APK', 'AUDIO'], 'wbs-uk': ['BRITISH', 'WARDBECK'],
  },
  selectMeterStyle: { pimson: ['PIMSON', '42V400C'], fisam: ['FISAM', 'DIR 14'], wbs_m405: ['M405', 'S4 DIAL'], mccurdy_vu: ['MCCURDY', '0-100%'], mxl_square: ['MXL', 'SQUARE'] },
  selectVuBallistics: {
    standard_vu: ['STANDARD', '300 MS'], console_standard: ['CONSOLE', '200/800'], fast_response: ['FAST', '50/200'], slow_response: ['SLOW', '500/2000'],
    super_slow: ['VINTAGE', '1 S/4 S'], master_console: ['MASTER', '300/1500'], compressor_gr: ['COMP GR', '10/100'],
  },
  selectLampColor: LAMP,
  selectDialBackground: DIAL,
  selectPpmLampColor: LAMP,
  selectPpmDialBackground: { ...DIAL, auto: ['AUTO', 'BLACK'] },
  selectPpmBallistics: { type2: ['SCALE 2', 'REF -8'], scale3: ['SCALE 3', 'CLEAN'], type1: ['TYPE I', 'DIN'], nordic: ['NORDIC', 'N9'], fast_peak: ['FAST', 'Q-PEAK'] },
  selectPeakSens: { '-6': ['-6 DB', 'LOW'], '-3': ['-3 DB', 'LEAD'], '0': ['0 DB', 'CAL'], '3': ['+3 DB', 'HIGH'] },
  selectPodScale: { log: ['LOG', 'R128'], vu: ['VU', 'SCALE'], peak: ['PEAK', 'DBFS'], tp: ['TRUE PK', 'DBTP'] },
  selectPodDecay: { type2: ['TYPE 2', '3.0 S'], type1: ['TYPE 1', '1.5 S'], vu: ['VU', '300 MS'], instant: ['INSTANT', '45 DB/S'] },
  selectVfdMetric: { lufs: ['LUFS', 'INTEG'], lus: ['LU S', '3 S'], lum: ['LU M', '400 MS'], lui: ['LU I', 'TARGET'], lra: ['LRA', 'RANGE'] },
  selectScopeLogWarp: { '15': ['STANDARD', 'BETA 15'], '30': ['HIGH', 'BETA 30'], '60': ['SUPER', 'BETA 60'], '120': ['ULTRA', 'BETA 120'], '8': ['GENTLE', 'BETA 8'] },
};

/** Gets an element by id. */
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
/** The paints of the faces from their controls. Why: one sync walks them all. */
const paints: (() => void)[] = [];
/** Paints every face from its control. Why: a pick, a saved config, a view that sets a control without an event. */
const syncAll = () => paints.forEach((p) => p());

/** Drops an old element's inline look (the drawer's colours). Why: the module face and the theme dress it now. */
const bare = <T extends HTMLElement>(el: T): T => { el.removeAttribute('style'); return el; };

/** One module to build: its short name (top right), what it acts on (foot), the words a search finds it by, its tab. */
interface Def { name: string; foot?: string; find?: string; units?: number; page: Page; fill: (body: HTMLElement, mod: HTMLElement) => boolean | void }

/**
 * Gives a module's shell: top (brand · screw · name), the body, the foot over the screw.
 * Why: every settings module has the face of a rack module (wbs-module.ts module()), with its controls moved in.
 */
function shell(d: Def): [HTMLElement, HTMLElement] {
  const m = document.createElement('section');
  m.className = 'wbs-mod set-mod';
  if (d.units && d.units > 1) { m.dataset.rackUnits = String(d.units); m.style.setProperty('--rack-units', String(d.units)); }
  m.innerHTML = `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(d.name)}</span></div><div class="set-body"></div>${d.foot ? `<div class="wbs-mod-does">${esc(d.foot)}</div>` : ''}`;
  m.setAttribute('aria-label', d.name);
  return [m, m.querySelector<HTMLElement>('.set-body')!];
}

/** The text of an option. */
const optText = (o: HTMLOptionElement) => (o.textContent ?? '').replace(/\s+/g, ' ').trim();
/** The words of an option for the screen: before its "(" or "·" detail. */
const short = (t: string) => t.split(/\s[(·]/)[0]!.trim();

/** The most choices a module shows as a list (each a two-row screen); a longer or changing list is a ring. */
const LIST_MAX = 10;
/** Sets a <select> as a pick from its list does (input + change). Why: the code listens to those events. */
function pickSel(sel: HTMLSelectElement, v: string): void {
  if (sel.value === v) return;
  ensureOption(sel, v);
  sel.value = v;
  sel.dispatchEvent(new Event('input', { bubbles: true }));
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  syncAll();
}
/** The two screen rows of an option: its own (ROWS), else its words packed into two rows of eight. */
function rowsOf(o: HTMLOptionElement, rows: Rows): [string, string] {
  const r = rows[o.value];
  if (r) return [r[0], r[1] ?? ''];
  const w = short(optText(o)).toUpperCase().split(' ');
  let a = '';
  while (w.length && (a ? `${a} ${w[0]}` : w[0]!).length <= 8) a = a ? `${a} ${w.shift()}` : w.shift()!;
  return a ? [a, w.join(' ')] : [w.join(' ').slice(0, 8), w.join(' ').slice(8)];
}
/** Two rows of eight, red and green both drawn (CSS shows the green one on the picked line). */
const lineSvg = (a: string, b: string) => [a, b].map((t) => `<span class="dm-line">${dotNameSvg(t.slice(0, 8), 8, 'red').replace('<svg ', '<svg class="dm-r" ')}${dotNameSvg(t.slice(0, 8), 8, 'green').replace('<svg ', '<svg class="dm-g" ')}</span>`).join('');

/**
 * A short choice as a list: every option a red two-row screen with its latching key; the picked line green.
 * Why: the whole setting at a glance on the face; a press on a line picks it (the <select> gets input + change).
 */
function list(body: HTMLElement, sel: HTMLSelectElement, rows: Rows, aria: string): boolean {
  const g = document.createElement('div');
  g.className = 'wbs-mod-grp';
  const box = document.createElement('div');
  box.className = 'wbs-sels wbs-sels-dm set-list';
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', aria);
  g.append(box, sel);
  body.append(g);
  let sig = '';
  const build = () => {
    const opts = Array.from(sel.options);
    const now = opts.map((o) => `${o.value}=${optText(o)}`).join('|');
    if (now === sig) return;
    sig = now;
    box.innerHTML = opts.map((o) => {
      const [a, b] = rowsOf(o, rows);
      return `<button type="button" class="wbs-sel" role="radio" data-set-val="${esc(o.value)}" title="${esc(optText(o))}"${o.disabled ? ' disabled' : ''}><span class="dm-name dm-rows2" style="--dm-cols:8"><span class="dm-sr">${esc(optText(o))}</span>${lineSvg(a, b)}</span></button>`;
    }).join('');
  };
  box.addEventListener('click', (e) => {
    const k = (e.target as Element).closest<HTMLElement>('[data-set-val]');
    if (k && !sel.disabled) pickSel(sel, k.dataset.setVal!);
  });
  paints.push(() => {
    build();
    box.querySelectorAll<HTMLElement>('[data-set-val]').forEach((k) => {
      const on = k.dataset.setVal === sel.value;
      if (k.classList.contains('active') !== on) { k.classList.toggle('active', on); k.setAttribute('aria-checked', String(on)); }
    });
    g.classList.toggle('set-off', sel.disabled);
  });
  return true;
}

/**
 * A choice: the <select> hidden behind a red two-row screen with BACK / NEXT; a click on the screen opens the list.
 * Why: the setting-rings rule (dot-step.ts). The <select> keeps its value and its events; dot-select leaves it alone.
 */
function choice(body: HTMLElement, sel: HTMLSelectElement | null, aria: string): boolean {
  if (!sel) return false;
  sel.dataset.dmUp = '1'; // not a dot-select screen: this face draws its own
  sel.classList.add('dm-hidden-select');
  sel.closest('.drawer-row')?.querySelector('.dm-select')?.remove();
  const rows = ROWS[sel.id] ?? {};
  // a short fixed list shows every choice at once: a red two-row screen a line, its key the selector, the pick green
  // (the setting-rings exception, user 2026-12-05: "dot matrix list like the ifb"; 2026-12-13: "many settings were
  // lost": a ring showed one choice on an empty face)
  if (sel.id !== 'selectDevice' && sel.options.length <= LIST_MAX) return list(body, sel, rows, aria);
  body.insertAdjacentHTML('beforeend', stepHtml('', sel.id, aria));
  const grp = body.lastElementChild as HTMLElement;
  grp.removeAttribute('data-title');
  grp.append(sel);
  const opts = (): StepOpt[] => {
    fillOptions(sel);
    return Array.from(sel.options).filter((o) => !o.disabled).map((o) => {
      const t = optText(o), r = rows[o.value];
      return [o.value, t, undefined, r ?? [short(t)]] as StepOpt;
    });
  };
  const set = (v: string) => pickSel(sel, v);
  grp.addEventListener('click', (e) => {
    if (stepScreenClick(e, () => opts(), (_g, v) => ({ 'set-val': v }))) return;
    const k = (e.target as Element).closest<HTMLElement>('[data-step-dir]');
    if (k?.dataset.setVal !== undefined) set(k.dataset.setVal);
  });
  grp.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).classList.contains('dm-step-scr')) { e.preventDefault(); (e.target as HTMLElement).click(); }
  });
  paints.push(() => {
    paintStep(grp, opts(), sel.value, (v) => ({ 'set-val': v }));
    grp.classList.toggle('set-off', sel.disabled);
  });
  return true;
}

/**
 * On / off: the checkbox hidden behind a latching key, lit while on.
 * Why: a click on the key is a click on the checkbox (its change event, its storage), so nothing that reads it changes.
 */
function toggle(body: HTMLElement, chk: HTMLInputElement | null, legend: string, title: string, says?: string): boolean {
  if (!chk) return false;
  const k = document.createElement('button');
  k.type = 'button';
  k.className = 'wbs-key set-latch';
  k.innerHTML = `<span>${esc(legend)}</span>`;
  k.title = title;
  k.addEventListener('click', () => { chk.click(); syncAll(); });
  const hold = document.createElement('span');
  hold.className = 'set-hidden';
  hold.append(chk.closest('label') ?? chk);
  body.append(k, hold);
  // what it does, engraved under the key (the old row's words; the key says only its name)
  const cap = says ?? title.replace(/^[^:]*:\s*/, '');
  if (cap && cap.toUpperCase() !== legend) body.insertAdjacentHTML('beforeend', `<p class="set-says">${esc(cap)}</p>`);
  paints.push(() => {
    const on = chk.checked;
    if (k.classList.contains('active') !== on) { k.classList.toggle('active', on); k.setAttribute('aria-pressed', String(on)); }
    k.disabled = chk.disabled;
  });
  return true;
}

/** The travel of a knob from the bottom of its drag, in px for the whole scale. Why: a finger or a mouse, one feel. */
const DRAG_PX = 160;

/**
 * A range: the <input type=range> hidden behind a knob with its scale; the value the code writes (its own span) on a
 * red screen below. A drag up turns it up (touch too), the wheel and the arrows a step; input while it turns, change
 * when it is let go (the code saves on change).
 * Why: "a range = knob with a scale" (user, 2026-12-13).
 */
function knob(body: HTMLElement, range: HTMLInputElement | null, read: HTMLElement | null, scale: [string, string], cap: 'black' | 'red' | 'white' | 'amber' = 'black'): boolean {
  if (!range) return false;
  const num = (a: string, d: number) => (Number.isFinite(parseFloat(a)) ? parseFloat(a) : d);
  const lim = () => { const min = num(range.min, 0), max = num(range.max, 100), step = num(range.step, 1) || 1; return { min, max, step }; };
  const tOf = (v: number) => { const { min, max } = lim(); return max > min ? (v - min) / (max - min) : 0; };
  const ticks = () => { const { min, max, step } = lim(); const n = Math.round((max - min) / step) + 1; return n <= 13 ? n : 11; };
  const k = document.createElement('div');
  k.className = 'ir-knob set-knob';
  k.tabIndex = 0;
  k.setAttribute('role', 'slider');
  k.setAttribute('aria-label', range.closest('.drawer-row')?.querySelector('label')?.textContent?.trim() ?? range.id);
  const legends = document.createElement('div');
  legends.className = 'set-scale';
  legends.innerHTML = `<span>${esc(scale[0])}</span><span>${esc(scale[1])}</span>`;
  const scr = document.createElement('span');
  scr.className = 'dm-name set-read';
  const hold = document.createElement('span');
  hold.className = 'set-hidden';
  hold.append(range);
  if (read) hold.append(read);
  body.append(k, legends, scr, hold);
  let drawn = '';
  const draw = () => {
    const v = num(range.value, 0), key = `${v}|${range.max}|${range.min}`;
    if (key !== drawn) {
      drawn = key;
      k.innerHTML = knobSvg(tOf(v), { cap, ticks: ticks() });
      k.setAttribute('aria-valuemin', range.min); k.setAttribute('aria-valuemax', range.max); k.setAttribute('aria-valuenow', String(v));
    }
    const text = (read?.textContent ?? String(v)).replace(/\s*\(.*$/, '').trim().toUpperCase();
    setDotName(scr, text, 8, 'red');
    k.title = `${k.getAttribute('aria-label')}: ${read?.textContent?.trim() ?? v}`;
    k.classList.toggle('set-off', range.disabled);
  };
  paints.push(draw);
  /** Sets the range to `v` (snapped to its step and limits), sends input; `done` sends change too. */
  const put = (v: number, done = false) => {
    const { min, max, step } = lim();
    const s = Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));
    const str = String(+s.toFixed(6));
    if (range.value !== str) { range.value = str; range.dispatchEvent(new Event('input', { bubbles: true })); }
    if (done) range.dispatchEvent(new Event('change', { bubbles: true }));
    draw();
  };
  k.addEventListener('pointerdown', (e) => {
    if (range.disabled || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const y0 = e.clientY, t0 = tOf(num(range.value, 0)), pid = e.pointerId;
    const { min, max } = lim();
    // on the window, so a finger or a mouse that leaves the knob keeps turning it (touch-screen-controls)
    const move = (m: PointerEvent) => { if (m.pointerId === pid) put(min + Math.min(1, Math.max(0, t0 + (y0 - m.clientY) / DRAG_PX)) * (max - min)); };
    const up = (m: PointerEvent) => {
      if (m.pointerId !== pid) return;
      removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
      put(num(range.value, 0), true);
    };
    addEventListener('pointermove', move, true);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
    try { k.setPointerCapture(pid); } catch { /* the window listeners carry the drag */ }
    k.focus({ preventScroll: true });
  });
  k.addEventListener('wheel', (e) => {
    if (range.disabled) return;
    e.preventDefault();
    put(num(range.value, 0) + (e.deltaY < 0 ? 1 : -1) * lim().step, true);
  }, { passive: false });
  k.addEventListener('keydown', (e) => {
    const { min, max, step } = lim();
    const v = num(range.value, 0);
    const to = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? v + step : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? v - step
      : e.key === 'PageUp' ? v + step * 5 : e.key === 'PageDown' ? v - step * 5 : e.key === 'Home' ? min : e.key === 'End' ? max : null;
    if (to === null) return;
    e.preventDefault();
    put(to, true);
  });
  return true;
}

/** Moves existing keys or links onto a module as keys, each with its short legend. Why: actions are keys. */
function keys(body: HTMLElement, list: [HTMLElement | null, string][], cols = 1, cls = ''): boolean {
  const ok = list.filter((x): x is [HTMLElement, string] => !!x[0]);
  if (!ok.length) return false;
  const g = document.createElement('div');
  g.className = `wbs-mod-grp set-keys${cls ? ` ${cls}` : ''}`;
  g.style.setProperty('--set-cols', String(cols));
  for (const [el, legend] of ok) {
    bare(el);
    el.classList.add('wbs-key', 'set-key');
    el.classList.remove('scope-clear-btn');
    if (legend) el.textContent = legend;
    g.append(el);
  }
  body.append(g);
  return true;
}

/** Small engraved links (all releases, uninstall). Why: the reference links stay, below the keys, as small text. */
function links(body: HTMLElement, head: string, list: (HTMLAnchorElement | null)[], legend?: (a: HTMLAnchorElement) => string): void {
  const ok = list.filter((a): a is HTMLAnchorElement => !!a);
  if (!ok.length) return;
  const g = document.createElement('div');
  g.className = 'set-links';
  if (head) g.innerHTML = `<b>${esc(head)}</b>`;
  for (const a of ok) { bare(a); if (legend) a.textContent = legend(a); g.append(a); }
  body.append(g);
}

/** The red screen that mirrors a text the code writes (the version stamp). */
function mirror(body: HTMLElement, src: HTMLElement | null, cols: number, say?: (t: string) => string): void {
  if (!src) return;
  const scr = document.createElement('span');
  scr.className = 'dm-name set-read set-mirror';
  scr.tabIndex = 0;
  const hold = document.createElement('span');
  hold.className = 'set-hidden';
  hold.append(src);
  body.append(scr, hold);
  scr.addEventListener('click', () => (src.querySelector('span') ?? src).click());
  paints.push(() => {
    const t = (src.textContent ?? '').replace(/[⟳⚡]/g, '').trim();
    const upd = /update/i.test(t);
    setDotName(scr, upd ? 'UPDATE' : (say ? say(t) : t).toUpperCase(), cols, upd ? 'yellow' : 'red', say ? 2 : 1);
    scr.title = upd ? `${t}: click to reload` : t;
    scr.classList.toggle('set-upd', upd);
  });
}

/** The rows of a card (the anchors of the links that belong to a heading). */
const row = (el: Element | null | undefined) => el?.closest('.drawer-row') ?? null;

/** The modules, in rack order. Each `fill` moves its controls in; false leaves the module out (its control is gone). */
function defs(): Def[] {
  const tapRow = row($('btnDownloadRouter'));
  const tapDl = tapRow?.nextElementSibling;
  const plugRow = Array.from(document.querySelectorAll('.audio-card .drawer-row')).find((r) => /plug-ins/i.test(r.textContent ?? '')) ?? null;
  const plugDl = plugRow?.nextElementSibling;
  const dl = (r: Element | null | undefined) => Array.from(r?.querySelectorAll<HTMLAnchorElement>('a.tap-dl') ?? []);
  const os = (a: HTMLAnchorElement) => (/linux/i.test(a.href) ? 'LINUX' : /mac/i.test(a.href) ? 'MACOS' : 'WINDOWS');
  return [
    // ── AUDIO ──
    { name: 'FIND', foot: 'SETTINGS', page: 'AUDIO', fill: (b) => { b.innerHTML = '<div class="set-find-home"></div>'; } },
    { name: 'INPUT', foot: 'AUDIO DEVICE', find: 'audio input device soundcard source', page: 'AUDIO', fill: (b) => {
      const ok = choice(b, $('selectDevice'), 'Audio input device');
      const badge = $('drawerSourceBadge');
      if (badge) { badge.className = 'set-note'; b.append(badge); }
      return ok;
    } },
    { name: 'SYS AUDIO', foot: 'SYSTEM AUDIO', find: 'system audio mode bridge os loopback banner', page: 'AUDIO', fill: (b) => {
      const ok = choice(b, $('selectSysAudioMode'), 'System audio mode');
      const br = $('btnBridgeOsAudio');
      if (br) { br.title = 'Bridge the OS system audio (banner-free)'; keys(b, [[br, 'BRIDGE']]); }
      return ok;
    } },
    { name: 'TRIM', foot: 'INPUT LEVEL', find: 'input sensitivity trim gain', page: 'AUDIO', fill: (b) => knob(b, $('inputGainSlider'), $('inputGainVal'), ['-24', '+24']) },
    { name: 'LISTEN', foot: 'MONITOR', find: 'listen through monitor audible output', page: 'AUDIO', fill: (b) => toggle(b, $('chkMonitor'), 'LISTEN', 'Listen through: the input audible on this computer') },
    { name: 'MON LEVEL', foot: 'MONITOR', find: 'monitor volume level', page: 'AUDIO', fill: (b) => knob(b, $('monitorVolSlider'), $('monitorVolVal'), ['0', '100']) },
    { name: 'SOFT START', foot: 'OVERLOAD', find: 'monitor overload protection soft start fade up limiter', page: 'AUDIO', fill: (b) => toggle(b, $('chkSoftStart'), 'SOFT START', $('chkSoftStart')?.closest('label')?.title || 'Every M475A feed fades up from -40 dB over 3 s when it starts') },
    { name: 'HPF', foot: 'RUMBLE CUT', find: 'high-pass filter 80 hz rumble', page: 'AUDIO', fill: (b) => toggle(b, $('chkHpf'), '80 HZ', 'High-pass filter: 80 Hz rumble cut') },
    { name: '600 OHM', foot: 'TERMINATION', find: 'termination load 600 low-z bridging', page: 'AUDIO', fill: (b) => toggle(b, $('chkTerm'), 'LOW-Z', 'Termination load: 600 Ω low-Z (bridging when off)') },
    // ── TAP ──
    { name: 'TAP', foot: 'AUDIO TAP', find: 'ward-beck audio tap download install uninstall linux macos windows releases', page: 'TAP', fill: (b) => {
      const ok = keys(b, dl(tapDl).map((a) => [a, os(a)] as [HTMLElement, string]));
      links(b, '', [$<HTMLAnchorElement>('btnDownloadRouter')], () => 'ALL RELEASES');
      links(b, 'UNINSTALL', Array.from(document.querySelectorAll<HTMLAnchorElement>('.tap-uninstall a')), os);
      return ok;
    } },
    { name: 'PLUG-INS', foot: 'VST3 · CLAP · AAX', find: 'plug-ins plugins vst3 clap aax download', page: 'TAP', fill: (b) => {
      const ok = keys(b, dl(plugDl).map((a) => [a, os(a)] as [HTMLElement, string]));
      links(b, '', [plugRow?.querySelector<HTMLAnchorElement>('a') ?? null], () => 'ALL PLUG-INS');
      return ok;
    } },
    { name: 'TAP PAGE', foot: ':8467', find: 'open ward beck tap page mxl ring buffer', page: 'TAP', fill: (b) => keys(b, [[$('btnOpenMxlTab'), 'OPEN']]) },
    { name: 'TEST MODE', foot: 'TEST TX', find: 'test mode transmitters tones', page: 'TAP', fill: (b) => keys(b, [[document.querySelector<HTMLElement>('.test-mode-key'), 'TEST MODE']], 1, 'set-big') },
    { name: 'VERSION', foot: 'XTM', find: 'version build update', page: 'TAP', fill: (b) => { mirror(b, document.querySelector<HTMLElement>('.build-stamp'), 12); } },
    // ── METERS ──
    { name: 'THEME', foot: 'CONSOLE', find: 'theme console look style', page: 'METERS', fill: (b) => choice(b, $('selectConsoleBackground'), 'Theme') },
    { name: 'TAPE', foot: 'LABELS', find: 'tape style masking labels handwritten', page: 'METERS', fill: (b) => {
      const k = $('tapeStyleKeys');
      if (!k) return false;
      bare(k);
      k.classList.remove('scope-tabs-group', 'tape-style-keys');
      k.classList.add('set-tape');
      k.querySelectorAll<HTMLElement>('[data-tape-key]').forEach((t) => { t.classList.remove('scope-tab-btn'); t.classList.add('wbs-key'); });
      b.append(k);
      return true;
    } },
    { name: 'PREVIEW', foot: 'VU · PPM · BAR', units: 2, find: 'meter preview analog vu ppm bargraph', page: 'METERS', fill: (b) => {
      const p = $('metersPreview'), tabs = document.querySelector<HTMLElement>('.meters-subtabs');
      if (!p) return false;
      b.append(p);
      if (tabs) {
        tabs.classList.add('set-keys');
        tabs.style.setProperty('--set-cols', '3');
        tabs.querySelectorAll<HTMLElement>('[data-mtab]').forEach((t) => { t.classList.remove('meters-subtab'); t.classList.add('wbs-key'); t.textContent = t.dataset.mtab === 'bar' ? 'BAR' : t.dataset.mtab!.toUpperCase(); });
        b.append(tabs);
      }
      return true;
    } },
    { name: 'VU MOVE', foot: 'VU METER', find: 'vu meter movement style', page: 'METERS', fill: (b) => choice(b, $('selectMeterStyle'), 'VU meter movement') },
    { name: 'VU BALLIST', foot: 'VU METER', find: 'vu ballistics standard', page: 'METERS', fill: (b) => choice(b, $('selectVuBallistics'), 'VU ballistics') },
    { name: 'VU LAMP', foot: 'VU METER', find: 'vu meter lighting lamp colour', page: 'METERS', fill: (b) => choice(b, $('selectLampColor'), 'VU meter lighting') },
    { name: 'VU DIAL', foot: 'VU METER', find: 'vu meter dial face background', page: 'METERS', fill: (b) => choice(b, $('selectDialBackground'), 'VU meter dial face') },
    { name: 'REL NEEDLE', foot: 'VU METER', find: 'green needle relative percent stronger', page: 'METERS', fill: (b) => toggle(b, $('chkRelNeedle'), 'GREEN NEEDLE', 'Green needle: each channel as a % of the stronger') },
    { name: 'MAGNIFIER', foot: 'HOVER', find: 'magnifier hover lens zoom', page: 'METERS', fill: (b) => toggle(b, $('chkHoverLens'), 'ZOOM', 'Magnifier: hover zooms controls and meters') },
    // ── PPM · BAR ──
    { name: 'PPM LAMP', foot: 'PPM METER', find: 'ppm meter lighting lamp', page: 'PPM · BAR', fill: (b) => choice(b, $('selectPpmLampColor'), 'PPM meter lighting') },
    { name: 'PPM DIAL', foot: 'PPM METER', find: 'ppm dial face background', page: 'PPM · BAR', fill: (b) => choice(b, $('selectPpmDialBackground'), 'PPM meter dial face') },
    { name: 'PPM SCALE', foot: 'PPM METER', find: 'ppm ballistics standard scale', page: 'PPM · BAR', fill: (b) => choice(b, $('selectPpmBallistics'), 'PPM ballistics standard / scale') },
    { name: 'PEAK TRIM', foot: 'PPM METER', find: 'peak sensitivity trim', page: 'PPM · BAR', fill: (b) => choice(b, $('selectPeakSens'), 'Peak sensitivity trim') },
    { name: 'BAR SCALE', foot: 'POD-22', find: 'bargraph scale mode pod-22', page: 'PPM · BAR', fill: (b, m) => { m.title = 'MODE on the POD-22 cycles Analog / Digital / Test; SOURCE toggles the input source'; return choice(b, $('selectPodScale'), 'Bargraph scale mode'); } },
    { name: 'BAR DECAY', foot: 'POD-22', find: 'bargraph ballistics decay', page: 'PPM · BAR', fill: (b) => choice(b, $('selectPodDecay'), 'Bargraph ballistics / decay') },
    { name: 'LED METRIC', foot: 'POD-22', find: 'led display metric lufs loudness', page: 'PPM · BAR', fill: (b) => choice(b, $('selectVfdMetric'), 'LED display metric') },
    { name: 'LED 22', foot: 'POD-22', find: 'extended led 22 range -100 dbfs', page: 'PPM · BAR', fill: (b) => toggle(b, $('chkExtendedLed22'), '-100 … +22', 'Extended LED 22: -100 dBFS to +22 dB') },
    { name: 'PEAK HOLD', foot: 'POD-22', find: 'peak hold dot', page: 'PPM · BAR', fill: (b) => toggle(b, $('chkPodHold'), 'HOLD 1.5 S', 'Peak hold dot (1.5 s hold)') },
    // ── CHART ──
    { name: 'TIME SCALE', foot: 'CHART', find: 'time scale log linear samples super transient', page: 'CHART', fill: (b) => {
      const g = $('btnScopeLog')?.parentElement;
      if (!g) return false;
      g.className = 'wbs-mod-grp set-keys set-ico';
      g.style.setProperty('--set-cols', '2');
      g.querySelectorAll<HTMLElement>('button').forEach((k) => { k.classList.remove('scope-tab-btn', 'scope-tab-icon'); k.classList.add('wbs-key'); });
      b.append(g);
      return true;
    } },
    { name: 'LOG WARP', foot: 'CHART', find: 'logarithmic warp beta', page: 'CHART', fill: (b, m) => {
      const r = $('scopeLogOptionsRow');
      const ok = choice(b, $('selectScopeLogWarp'), 'Logarithmic warp');
      // the old row stays, empty and hidden: the time scale still shows it or not, and the module follows (dimmed)
      if (r) { r.replaceChildren(); r.classList.add('set-hidden'); b.append(r); paints.push(() => m.classList.toggle('set-dim', r.style.display === 'none')); }
      return ok;
    } },
    { name: 'LENGTH', foot: 'CAPTURE', find: 'capture length clear ring buffer', page: 'CHART', fill: (b) => {
      const ok = knob(b, $('scopeLengthSlider'), $('scopeLengthVal'), ['1 S', 'MAX']);
      keys(b, [[$('btnScopeClear'), 'CLEAR']]);
      return ok;
    } },
    { name: 'SPEED', foot: 'CAPTURE', find: 'capture speed fps frame rate', page: 'CHART', fill: (b) => {
      const ok = knob(b, $('scopeSpeedSlider'), $('scopeSpeedVal'), ['SLOW', 'FAST']);
      const w = $('scopeSpeedWarning');
      if (w) { w.removeAttribute('style'); w.style.display = 'none'; w.className = 'set-note set-warn'; b.append(w); }
      return ok;
    } },
    { name: 'FADE', foot: 'WAVEFORM', find: 'waveform fade distance visibility', page: 'CHART', fill: (b) => {
      const ok = toggle(b, $<HTMLInputElement>('chkEnableFade'), 'FADE', 'Waveform fade (on: the older waveform fades)');
      knob(b, $('hfFadeSlider'), $('hfFadeVal'), ['10%', 'FULL']);
      return ok;
    } },
    { name: 'PHASE', foot: 'CHART', find: 'scope phase plot across time', page: 'CHART', fill: (b) => toggle(b, $('chkPhasePlot'), 'PHASE PLOT', 'Scope phase plot: phase across time') },
    { name: '0 DBFS', foot: 'CHART', find: '0 dbfs red ceiling line', page: 'CHART', fill: (b) => toggle(b, $('chk0DbfsLine'), 'CEILING', '0 dBFS red ceiling line') },
    { name: 'HOVER HUD', foot: 'CHART', find: 'hover telemetry hud floating', page: 'CHART', fill: (b) => toggle(b, $('chkHoverTelemetry'), 'FLOATING', 'Hover telemetry HUD: a floating readout follows the pointer over the chart') },
    { name: 'DOCK HUD', foot: 'CHART', find: 'pin dock hud pinned in scope', page: 'CHART', fill: (b) => toggle(b, $('chkDockHud'), 'PINNED', 'Dock HUD: the readout pinned inside the scope') },
    { name: 'CURSOR', foot: 'CHART', find: 'cursor trace line crosshair readout', page: 'CHART', fill: (b) => toggle(b, $('chkCursorTrace'), 'CROSSHAIR', 'Cursor trace line: crosshair readout') },
    // ── MEMORY: the console's memory and the telemetry export (user, 2026-12-13: on the settings racks, not only in LOGGING) ──
    { name: '.WBS', foot: 'CONSOLE MEMORY', find: 'console profile memory wbs yaml export import save load', page: 'MEMORY', fill: (b) => {
      const ok = keys(b, [[$('btnExportWbs'), 'EXPORT'], [$('btnImportWbs'), 'IMPORT']], 1, 'set-big');
      const f = $('inputImportWbs');
      if (f) { const h = document.createElement('span'); h.className = 'set-hidden'; h.append(f); b.append(h); }
      b.insertAdjacentHTML('beforeend', '<p class="set-says">the whole console, every page and the Tap\'s settings, in one .WBS file</p>');
      return ok;
    } },
    { name: 'MEMORY', foot: 'STORAGE', find: 'memory storage permission consent local storage change', page: 'MEMORY', fill: (b) => {
      mirror(b, $('consentStatusText'), 8, (t) => (/allow/i.test(t) ? 'ALLOWED' : /session/i.test(t) ? 'SESSION ONLY' : /prompt/i.test(t) ? 'ASKING' : t));
      return keys(b, [[$('btnResetConsent'), 'CHANGE']]);
    } },
    { name: 'CSV', foot: 'DATA EXPORT', find: 'telemetry data export csv test super transient log', page: 'MEMORY', fill: (b) => {
      const ok = keys(b, [[$('btnExportCsvTest'), 'EXPORT CSV'], [$('btnExportTransientLog'), 'TRANSIENT LOG']]);
      b.insertAdjacentHTML('beforeend', '<p class="set-says">the telemetry as CSV · the super transient log</p>');
      return ok;
    } },
    { name: 'HOURLY LOG', foot: 'DATA EXPORT', find: 'hourly telemetry log auto export', page: 'MEMORY', fill: (b) => toggle(b, $('chkAutoExportHourly'), 'HOURLY', 'Hourly telemetry log: auto-export every hour') },
  ];
}

/**
 * Opens the settings tab of a module and flashes it. Why: a search hit on a setting (lower-unit-switcher.ts makeFind
 * clicks the module it found; only that synthetic click comes here).
 */
function go(m: HTMLElement): void {
  // the tab the rack put it on (rack-ratio.ts data-rack-page), else its card's, one rack a tab, before a first fit
  const p = m.dataset.rackPage !== undefined ? +m.dataset.rackPage : PAGES.indexOf(m.dataset.setPage as Page);
  const key = document.querySelector<HTMLElement>(p > 0 ? `[data-view="settings"][data-page="${p}"]` : '[data-view="settings"]:not([data-page])');
  key?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  requestAnimationFrame(() => {
    m.classList.remove('set-found');
    void m.offsetWidth;
    m.classList.add('set-found');
    setTimeout(() => m.classList.remove('set-found'), 1600);
  });
}

/**
 * Builds the settings racks out of the drawer's cards, once, into #settingsStage.
 * Why: settings-drawer.ts calls it at start-up, after the TEST MODE key and the Tap faces are in the drawer and before
 * the switcher puts FIND and the close in the FIND module.
 */
export function initSettingsModules(): void {
  const stage = $('settingsStage'), grid = document.querySelector<HTMLElement>('#auxDrawer > .drawer-grid, .drawer-grid');
  if (!stage || !grid || stage.querySelector('.set-bay')) return;
  // the page is a rack stage like the others (rack-ratio.ts fits .meter-unit.routing-unit), its tabs named by card
  // (one rack a tab until the first fit names them by the racks each holds)
  stage.classList.add('meter-unit');
  stage.dataset.rackPageNames = PAGES.join('|');
  const bay = document.createElement('div');
  bay.className = 'wbs-bay set-bay';
  bay.setAttribute('aria-label', 'Settings');
  let page: Page | '' = '';
  const put = (m: HTMLElement, pg: Page) => {
    m.dataset.setPage = pg;
    // each card its own rack, named: a tab holds as many whole racks as fit one above the other (rack-ratio.ts groups)
    if (pg !== page) { m.dataset.rackBreak = 'rack'; m.dataset.rackGroup = pg; m.dataset.rackGroupName = pg; page = pg; }
    bay.append(m);
  };
  for (const d of defs()) {
    const [m, body] = shell(d);
    if (d.fill(body, m) === false) continue;
    if (d.name !== 'FIND') {
      m.dataset.find = d.name;
      m.dataset.findMore = d.find ?? '';
      if (!m.title) m.title = d.find ? `${d.name}: ${d.find}` : d.name;
    }
    put(m, d.page);
    // the Tap's own faces (sound server, Profile) stand after TEST MODE, as the modules they are
    if (d.name === 'TEST MODE') document.querySelectorAll<HTMLElement>('.tap-faces > .wbs-mod').forEach((f) => { f.dataset.setPage = 'TAP'; bay.append(f); });
  }
  stage.append(bay);
  grid.remove();
  // a search hit on a setting: the switcher clicks its module (a synthetic click, never the user's own)
  bay.addEventListener('click', (e) => {
    const m = e.target as HTMLElement;
    if (!e.isTrusted && m.matches?.('.set-mod[data-find]')) go(m);
  });
  // paint the faces now, after each change in the page, and while the page shows (a saved config sets controls without events)
  bay.addEventListener('change', () => requestAnimationFrame(syncAll));
  bay.addEventListener('input', () => requestAnimationFrame(syncAll));
  let poll = 0;
  onShown(bay, (on) => {
    if (on) { syncAll(); poll ||= window.setInterval(syncAll, 500); } else if (poll) { clearInterval(poll); poll = 0; }
  });
  requestAnimationFrame(syncAll);
}
