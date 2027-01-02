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
 * so the code that listens is the same code. A sync paints the faces from the controls (a saved configuration sets them
 * without events) while the page shows.
 *
 * The modules stand in racks, each a rack tab (index.html #settingsStage data-rack-page-names; since 2026-12-14 CONSOLE also holds TAP and MEMORY): CONSOLE (QUOTES, FIND,
 * THEME, the monitor's protection) · TAP (the Audio Tap and the plug-ins, twins) · METERS (one module per meter type,
 * 2 wide, its own sample on top: VU (Volume Unit), PPM (Peak Programme Meter), BAR) · MEMORY. Some live in their own view (user, 2026-12-13): INPUT and `SYS` AUDIO on INPUTS ▸
 * BROWSER; the chart's settings in LOUDNESS's panel (hold LOUDNESS). The input trim, listen and monitor level are gone
 * (trim 0 decibels, listen off; the router's Speakers fader is the monitor level). Top left the theme's brand, top right the model number
 * (since 2026-12-17: no face without a number), the foot the setting's name (module-face-lettering). The first module, FIND, holds the search over views and settings and the
 * close (lower-unit-switcher.ts puts them in .set-find-home); a hit on a setting opens its tab and flashes its module.
 *
 * The console memory (the storage permission, .WBS) and the data export are one MEMORY module in the MEMORY rack (user,
 * 2026-12-13: "many settings were lost"; they had moved to LOGGING, which opened them only once it was built; then
 * "this can be one module").
 *
 * Why a separate file: one job, the faces. Used by: settings-drawer.ts (start-up).
 */
import { boardSource, openBoardOf } from '../modules/board-parts';
import { knobSvg } from '../modules/insert-panel';
import { knobDrag, knobPositions, wheelNotches, wheelTurn } from '../modules/knob-drag';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../views/xtm/lib/dot-step';
import { setDotName, dotNameSvg } from '../views/xtm/lib/dot-name';
import { fillOptions, ensureOption } from '../views/xtm/lib/lazy-options';
import { onShown } from '../modules/visible-loop';
import { meterSample, type Tab as MeterTab } from './meters-preview';
import { mountSacnKey } from '../../SUB MODULE - Meter-sACN.WBSps.ca/web';
import { footerBucketsFace } from './footer-buckets';
import { onlyHereFace } from './browser-stores-face';
import { onTapVersion } from '../core/tap-version';
import { onSourceWords, sourceWords } from './google-link';
import { tapBase } from '../core/tap-base';
import { escapeMarkup } from '../core/escape-markup';

/** The tabs of the page, in order. Why: the stage names them (data-rack-page-names) and a found setting opens its own. */
// CONSOLE holds the TAP and MEMORY modules too: one full rack, no empty space (user, 2026-12-14: "empty space...")
const PAGES = ['CONSOLE', 'METERS'] as const;
/**
 * Where a module stands: a SETTINGS tab, or the view it belongs to (user, 2026-12-13): INPUT and `SYS` AUDIO on INPUTS ▸
 * BROWSER beside the WEB BROWSER RECEIVER; the chart's settings in LOUDNESS's own panel (hold the LOUDNESS key).
 */
type Page = typeof PAGES[number] | 'INPUTS' | 'LOUDNESS';

/** The two screen rows of a choice, by value, where the option's own words do not pack into 2 × 8. */
type Rows = Record<string, readonly [string, string?]>;
const LAMP: Rows = {
  amber: ['AMBER', 'TOP'], amber_bottom: ['AMBER', 'BOTTOM'], tungsten: ['TUNGSTEN', '2700K'], golden: ['GOLDEN', 'HONEY'],
  parchment: ['AGED', 'PARCHMNT'], white: ['WHITE', '5000K'], warm_white: ['WARM WHT', '3200K'], green_glow: ['GREEN', 'PHOSPHOR'],
  dark_night: ['NIGHT', 'DIAL'], unlit: ['UNLIT', 'DAYLIGHT'], mxl_blue: ['MXL', 'BLUE'],
};
const DIAL: Rows = {
  auto: ['AUTO', 'MATCHED'], classic_buff: ['BUFF', 'CREAM'], parchment: ['AGED', 'PARCHMNT'], champagne: ['CHAMPGNE', 'METALLIC'],
  slate_neutral: ['SLATE', 'GREY'], dark_night: ['NIGHT', 'DIAL'], pure_white: ['WHITE', 'TECH'], mxl_blue: ['MXL', 'BLUE'],
};
const NEEDLE_TYPE: Rows = { auto: ['AUTO', 'MOVEMENT'], lance: ['LANCE', 'TEARDROP'], knife: ['KNIFE', 'EDGE'], blade: ['BLADE', 'FLAT'] };
const NEEDLE_COLOR: Rows = { auto: ['AUTO', 'MOVEMENT'], black: ['BLACK'], white: ['WHITE'], orange: ['ORANGE'], red: ['RED'] };
const ROWS: Record<string, Rows> = {
  selectSysAudioMode: { browser: ['TAB', 'AUDIO'], loopback: ['OS AUDIO', 'BRIDGE'], monitor: ['SCREEN', 'AUDIO'] },
  selectConsoleBackground: {
    'wbs-ca': ['WARDBECK', '.CA'], 'wbs-dark': ['WARDBECK', '.COM'], 'mccurdy-dark': ['MCCURDY', '.CA'], 'mccurdy-light': ['MCCURDY', '.COM'],
    mxl: ['MXL'], apk: ['APK', 'AUDIO'], 'wbs-uk': ['BRITISH', 'WARDBECK'], leitch: ['LEITCH', 'CLOCKS'],
    'leitch-cream': ['LEITCH', 'CREAM'], 'leitch-baby': ['LEITCH', 'BABY'], 'leitch-grey': ['LEITCH', 'GREY'], wireframe: ['LIKE', '.AUDIO'], autocad: ['GENERIC', 'BLAND'],
  },
  selectMeterStyle: { theme: ['THEME', 'OWN'], pimson: ['PIMSON', '42V400C'], fisam: ['FISAM', 'DIR 14'], wbs_m405: ['M405', 'S4 DIAL'], mccurdy_vu: ['MCCURDY', '0-100%'], mxl_square: ['MXL', 'SQUARE'] },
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
  selectVuNeedleType: NEEDLE_TYPE, selectPpmNeedleType: NEEDLE_TYPE,
  selectVuNeedleColor: NEEDLE_COLOR, selectPpmNeedleColor: NEEDLE_COLOR,
  selectPodColors: { auto: ['AUTO', 'THEME'], classic: ['BROADCST', 'GREEN'], mxl_blue: ['MXL', 'BLUE'] },
  selectPodDecay: { type2: ['TYPE 2', '3.0 S'], type1: ['TYPE 1', '1.5 S'], vu: ['VU', '300 MS'], instant: ['INSTANT', '45 DB/S'] },
  selectVfdMetric: { lufs: ['LUFS', 'INTEG'], lus: ['LU S', '3 S'], lum: ['LU M', '400 MS'], lui: ['LU I', 'TARGET'], lra: ['LRA', 'RANGE'] },
  selectLoudnessStandard: { a85: ['A/85', '-24 LKFS'], r128: ['R128', '-23 LUFS'] },
  selectScopeLogWarp: { '15': ['STANDARD', 'BETA 15'], '30': ['HIGH', 'BETA 30'], '60': ['SUPER', 'BETA 60'], '120': ['ULTRA', 'BETA 120'], '8': ['GENTLE', 'BETA 8'] },
};

/** Gets an element by id. */
const $ = <ElementType extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as ElementType | null;
/** The paints of the faces from their controls. Why: one sync walks them all. */
const paints: (() => void)[] = [];
/** Paints every face from its control. Why: a pick, a saved configuration, a view that sets a control without an event. */
const syncAll = () => paints.forEach((paint) => paint());

/** Drops an old element's inline look (the drawer's colours). Why: the module face and the theme dress it now. */
const bare = <ElementType extends HTMLElement>(element: ElementType): ElementType => { element.removeAttribute('style'); return element; };

/** One module to build: its model number (top right), its name (the key of a search), its foot, the words a search finds it by, its tab. */
interface Definition { no: string; name: string; foot?: string; find?: string; units?: number; page: Page; also?: [name: string, find: string][]; fill: (body: HTMLElement, moduleElement: HTMLElement) => boolean | void }

/**
 * Gives a module's shell: top (brand · screw · model number), the body, the foot over the screw.
 * Why: every settings module has the face of a rack module (wbs-module.ts module()), with its controls moved in.
 */
function shell(definition: Definition): [HTMLElement, HTMLElement] {
  const moduleElement = document.createElement('section');
  moduleElement.className = 'wbs-mod set-mod';
  if (definition.units && definition.units > 1) { moduleElement.dataset.rackUnits = String(definition.units); moduleElement.style.setProperty('--rack-units', String(definition.units)); }
  moduleElement.innerHTML = `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${escapeMarkup(definition.no)}</span></div><div class="set-body"></div>${definition.foot ? `<div class="wbs-mod-does">${escapeMarkup(definition.foot)}</div>` : ''}`;
  moduleElement.setAttribute('aria-label', definition.name);
  return [moduleElement, moduleElement.querySelector<HTMLElement>('.set-body')!];
}

/** The text of an option. */
const optionText = (option: HTMLOptionElement) => (option.textContent ?? '').replace(/\s+/g, ' ').trim();
/** The words of an option for the screen: before its "(" or "·" detail. */
const short = (text: string) => text.split(/\s[(·]/)[0]!.trim();

/** The most choices a module shows as a list (each a two-row screen); a longer or changing list is a ring. */
const LIST_MAXIMUM = 10;
/** Sets a <select> as a pick from its list does (input + change). Why: the code listens to those events. */
function pickSelected(select: HTMLSelectElement, value: string): void {
  if (select.value === value) return;
  ensureOption(select, value);
  select.value = value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  syncAll();
}
/** The two screen rows of an option: its own (ROWS), else its words packed into two rows of eight. */
function rowsOf(option: HTMLOptionElement, rows: Rows): [string, string] {
  const row = rows[option.value];
  if (row) return [row[0], row[1] ?? ''];
  const words = short(optionText(option)).toUpperCase().split(' ');
  let first = '';
  while (words.length && (first ? `${first} ${words[0]}` : words[0]!).length <= 8) first = first ? `${first} ${words.shift()}` : words.shift()!;
  return first ? [first, words.join(' ')] : [words.join(' ').slice(0, 8), words.join(' ').slice(8)];
}
/** Two rows of eight, red and green both drawn (CSS (Cascading Style Sheets) shows the green one on the picked line). */
const lineSvg = (first: string, second: string) => [first, second].map((line) => `<span class="dm-line">${dotNameSvg(line.slice(0, 8), 8, 'red').replace('<svg ', '<svg class="dm-r" ')}${dotNameSvg(line.slice(0, 8), 8, 'green').replace('<svg ', '<svg class="dm-g" ')}</span>`).join('');

/**
 * A short choice as a list: every option a red two-row screen with its latching key; the picked line green.
 * Why: the whole setting at a glance on the face; a press on a line picks it (the <select> gets input + change).
 */
function list(body: HTMLElement, select: HTMLSelectElement, rows: Rows, aria: string): boolean {
  const group = document.createElement('div');
  group.className = 'wbs-mod-grp';
  const box = document.createElement('div');
  box.className = 'wbs-sels wbs-sels-dm set-list';
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', aria);
  group.append(box, select);
  body.append(group);
  let signature = '';
  const build = () => {
    const options = Array.from(select.options);
    const now = options.map((option) => `${option.value}=${optionText(option)}`).join('|');
    if (now === signature) return;
    signature = now;
    box.innerHTML = options.map((option) => {
      const [first, second] = rowsOf(option, rows);
      return `<button type="button" class="wbs-sel" role="radio" data-set-val="${escapeMarkup(option.value)}" title="${escapeMarkup(optionText(option))}"${option.disabled ? ' disabled' : ''}><span class="dm-name dm-rows2" style="--dm-cols:8"><span class="dm-sr">${escapeMarkup(optionText(option))}</span>${lineSvg(first, second)}</span></button>`;
    }).join('');
  };
  box.addEventListener('click', (domEvent) => {
    const key = (domEvent.target as Element).closest<HTMLElement>('[data-set-val]');
    if (key && !select.disabled) pickSelected(select, key.dataset.setVal!);
  });
  paints.push(() => {
    build();
    box.querySelectorAll<HTMLElement>('[data-set-val]').forEach((key) => {
      const on = key.dataset.setVal === select.value;
      if (key.classList.contains('active') !== on) { key.classList.toggle('active', on); key.setAttribute('aria-checked', String(on)); }
    });
    group.classList.toggle('set-off', select.disabled);
  });
  return true;
}

/**
 * A choice: the <select> hidden behind a red two-row screen with BACK / NEXT; a click on the screen opens the list.
 * Why: the setting-rings rule (dot-step.ts). The <select> keeps its value and its events; dot-select leaves it alone.
 */
function choice(body: HTMLElement, select: HTMLSelectElement | null, aria: string, ring = false, confirm = false): boolean {
  if (!select) return false;
  select.dataset.dmUp = '1'; // not a dot-select screen: this face draws its own
  select.classList.add('dm-hidden-select');
  select.closest('.drawer-row')?.querySelector('.dm-select')?.remove();
  const rows = ROWS[select.id] ?? {};
  // a short fixed list shows every choice at once: a red two-row screen a line, its key the selector, the pick green
  // (the setting-rings exception, user 2026-12-05: "dot matrix list like the ifb"; 2026-12-13: "many settings were
  // lost": a ring showed one choice on an empty face)
  if (!ring && !confirm && select.id !== 'selectDevice' && select.options.length <= LIST_MAXIMUM) return list(body, select, rows, aria);
  body.insertAdjacentHTML('beforeend', stepHtml('', select.id, aria));
  const group = body.lastElementChild as HTMLElement;
  group.removeAttribute('data-title');
  group.append(select);
  const options = (): StepOption[] => {
    fillOptions(select);
    return Array.from(select.options).filter((option) => !option.disabled).map((option) => {
      const text = optionText(option), row = rows[option.value];
      return [option.value, text, undefined, row ?? [short(text)]] as StepOption;
    });
  };
  // confirm: BACK / NEXT and the list only show a choice; the red SELECT key applies it (the theme: user, 2026-12-13,
  // "a red select button"); a choice not yet applied keeps SELECT lit
  let pending: string | null = null;
  const go = confirm ? document.createElement('button') : null;
  if (go) {
    go.type = 'button';
    go.className = 'wbs-key set-select';
    go.textContent = 'SELECT';
    go.addEventListener('click', () => { if (pending !== null) { const value = pending; pending = null; pickSelected(select, value); } syncAll(); });
    group.append(go);
  }
  const set = (value: string) => { if (confirm) { pending = value === select.value ? null : value; syncAll(); } else pickSelected(select, value); };
  group.addEventListener('click', (domEvent) => {
    if (stepScreenClick(domEvent, () => options(), (_group, value) => ({ 'set-val': value }))) return;
    const key = (domEvent.target as Element).closest<HTMLElement>('[data-step-dir]');
    if (key?.dataset.setVal !== undefined) set(key.dataset.setVal);
  });
  group.addEventListener('keydown', (domEvent) => {
    if ((domEvent.key === 'Enter' || domEvent.key === ' ') && (domEvent.target as Element).classList.contains('dm-step-scr')) { domEvent.preventDefault(); (domEvent.target as HTMLElement).click(); }
  });
  paints.push(() => {
    if (pending === select.value) pending = null;
    paintStep(group, options(), pending ?? select.value, (value) => ({ 'set-val': value }));
    if (go) {
      const armed = pending !== null;
      if (go.classList.contains('active') !== armed) go.classList.toggle('active', armed);
      go.title = armed ? `SELECT: apply ${optionText(Array.from(select.options).find((option) => option.value === pending) ?? select.options[0]!)}` : 'SELECT: the one shown is in use';
    }
    group.classList.toggle('set-off', select.disabled);
  });
  return true;
}

/**
 * On / off: the checkbox hidden behind a latching key, lit while on.
 * Why: a click on the key is a click on the checkbox (its change event, its storage), so nothing that reads it changes.
 */
function toggle(body: HTMLElement, checkbox: HTMLInputElement | null, legend: string, title: string, says?: string): boolean {
  if (!checkbox) return false;
  const key = document.createElement('button');
  key.type = 'button';
  key.className = 'wbs-key set-latch';
  key.innerHTML = `<span>${escapeMarkup(legend)}</span>`;
  key.title = title;
  key.addEventListener('click', () => { checkbox.click(); syncAll(); });
  const hold = document.createElement('span');
  hold.className = 'set-hidden';
  hold.append(checkbox.closest('label') ?? checkbox);
  body.append(key, hold);
  // what it does, engraved under the key (the old row's words; the key says only its name)
  const cap = says ?? title.replace(/^[^:]*:\s*/, '');
  if (cap && cap.toUpperCase() !== legend) body.insertAdjacentHTML('beforeend', `<p class="set-says">${escapeMarkup(cap)}</p>`);
  paints.push(() => {
    const on = checkbox.checked;
    if (key.classList.contains('active') !== on) { key.classList.toggle('active', on); key.setAttribute('aria-pressed', String(on)); }
    key.disabled = checkbox.disabled;
  });
  return true;
}

/**
 * A range: the <input type=range> hidden behind a knob with its scale; the value the code writes (its own span) on a
 * red screen below. A drag up turns it up (touch too), the wheel and the arrows a step; input while it turns, change
 * when it is let go (the code saves on change).
 * Why: "a range = knob with a scale" (user, 2026-12-13).
 */
function knob(body: HTMLElement, range: HTMLInputElement | null, read: HTMLElement | null, scale: [string, string], cap: 'black' | 'red' | 'white' | 'amber' = 'black'): boolean {
  if (!range) return false;
  const numberOr = (text: string, fallback: number) => (Number.isFinite(parseFloat(text)) ? parseFloat(text) : fallback);
  const limits = () => { const minimum = numberOr(range.min, 0), maximum = numberOr(range.max, 100), step = numberOr(range.step, 1) || 1; return { min: minimum, max: maximum, step }; };
  const fractionOf = (value: number) => { const { min: minimum, max: maximum } = limits(); return maximum > minimum ? (value - minimum) / (maximum - minimum) : 0; };
  const ticks = () => { const { min: minimum, max: maximum, step } = limits(); const count = Math.round((maximum - minimum) / step) + 1; return count <= 13 ? count : 11; };
  const knobKey = document.createElement('div');
  knobKey.className = 'ir-knob set-knob';
  knobKey.tabIndex = 0;
  knobKey.setAttribute('role', 'slider');
  knobKey.setAttribute('aria-label', range.closest('.drawer-row')?.querySelector('label')?.textContent?.trim() ?? range.id);
  const legends = document.createElement('div');
  legends.className = 'set-scale';
  legends.innerHTML = `<span>${escapeMarkup(scale[0])}</span><span>${escapeMarkup(scale[1])}</span>`;
  const screen = document.createElement('span');
  screen.className = 'dm-name set-read';
  const hold = document.createElement('span');
  hold.className = 'set-hidden';
  hold.append(range);
  if (read) hold.append(read);
  body.append(knobKey, legends, screen, hold);
  let drawn = '';
  const draw = () => {
    const value = numberOr(range.value, 0), key = `${value}|${range.max}|${range.min}`;
    if (key !== drawn) {
      drawn = key;
      knobKey.innerHTML = knobSvg(fractionOf(value), { cap, ticks: ticks() });
      knobKey.setAttribute('aria-valuemin', range.min); knobKey.setAttribute('aria-valuemax', range.max); knobKey.setAttribute('aria-valuenow', String(value));
    }
    const text = (read?.textContent ?? String(value)).replace(/\s*\(.*$/, '').trim().toUpperCase();
    setDotName(screen, text, 8, 'red');
    knobKey.title = `${knobKey.getAttribute('aria-label')}: ${read?.textContent?.trim() ?? value}`;
    knobKey.classList.toggle('set-off', range.disabled);
  };
  paints.push(draw);
  /** Sets the range to `v` (snapped to its step and limits), sends input; `done` sends change too. */
  const put = (value: number, done = false) => {
    const { min: minimum, max: maximum, step } = limits();
    const stepped = Math.min(maximum, Math.max(minimum, Math.round((value - minimum) / step) * step + minimum));
    const stepText = String(+stepped.toFixed(6));
    if (range.value !== stepText) { range.value = stepText; range.dispatchEvent(new Event('input', { bubbles: true })); }
    if (done) range.dispatchEvent(new Event('change', { bubbles: true }));
    draw();
  };
  // The drag law (knob-drag.ts): up / down, 200 pixels for the sweep (a step each 24 pixels when it has 12 or fewer), fine
  // with Shift / Control / a second finger; input while it turns, change when it is let go.
  knobKey.addEventListener('pointerdown', (domEvent) => {
    if (range.disabled || domEvent.button > 0) return;
    domEvent.stopPropagation();
    const { min: minimum, max: maximum, step } = limits();
    const positions = knobPositions({ minimum: minimum, maximum: maximum, step });
    knobKey.focus({ preventScroll: true });
    const end = () => put(numberOr(range.value, 0), true);
    if (positions) knobDrag(domEvent, knobKey, { steps: positions, from: Math.round((numberOr(range.value, 0) - minimum) / step), to: (index) => put(minimum + index * step), end });
    else knobDrag(domEvent, knobKey, { from: fractionOf(numberOr(range.value, 0)), to: (fraction) => put(minimum + fraction * (maximum - minimum)), end });
  });
  knobKey.addEventListener('wheel', (domEvent) => {
    if (range.disabled) return;
    domEvent.preventDefault();
    const { min: minimum, max: maximum, step } = limits();
    const ticks = knobPositions({ minimum: minimum, maximum: maximum, step }) ? wheelNotches(domEvent) * step : wheelTurn(domEvent, maximum > minimum ? step / (maximum - minimum) : 0) * (maximum - minimum);
    if (ticks) put(numberOr(range.value, 0) + ticks, true);
  }, { passive: false });
  knobKey.addEventListener('keydown', (domEvent) => {
    const { min: minimum, max: maximum, step } = limits();
    const value = numberOr(range.value, 0);
    const to = domEvent.key === 'ArrowUp' || domEvent.key === 'ArrowRight' ? value + step : domEvent.key === 'ArrowDown' || domEvent.key === 'ArrowLeft' ? value - step
      : domEvent.key === 'PageUp' ? value + step * 5 : domEvent.key === 'PageDown' ? value - step * 5 : domEvent.key === 'Home' ? minimum : domEvent.key === 'End' ? maximum : null;
    if (to === null) return;
    domEvent.preventDefault();
    put(to, true);
  });
  return true;
}

/** Moves existing keys or links onto a module as keys, each with its short legend. Why: actions are keys. */
function keys(body: HTMLElement, list: [HTMLElement | null, string][], columns = 1, className = ''): boolean {
  const ok = list.filter((entry): entry is [HTMLElement, string] => !!entry[0]);
  if (!ok.length) return false;
  const group = document.createElement('div');
  group.className = `wbs-mod-grp set-keys${className ? ` ${className}` : ''}`;
  group.style.setProperty('--set-cols', String(columns));
  for (const [element, legend] of ok) {
    bare(element);
    element.classList.add('wbs-key', 'set-key');
    element.classList.remove('scope-clear-btn', 'btn-consent-allow');
    if (legend) element.textContent = legend;
    group.append(element);
  }
  body.append(group);
  return true;
}

/** Small engraved links (all releases, uninstall). Why: the reference links stay, below the keys, as small text. */
function links(body: HTMLElement, head: string, list: (HTMLAnchorElement | null)[], legend?: (anchor: HTMLAnchorElement) => string): void {
  const ok = list.filter((anchor): anchor is HTMLAnchorElement => !!anchor);
  if (!ok.length) return;
  const group = document.createElement('div');
  group.className = 'set-links';
  if (head) group.innerHTML = `<b>${escapeMarkup(head)}</b>`;
  for (const anchor of ok) { bare(anchor); if (legend) anchor.textContent = legend(anchor); group.append(anchor); }
  body.append(group);
}

/** The red screen that mirrors a text the code writes (the version stamp). */
function mirror(body: HTMLElement, source: HTMLElement | null, columns: number, say?: (text: string) => string): void {
  if (!source) return;
  const screen = document.createElement('span');
  screen.className = 'dm-name set-read set-mirror';
  screen.tabIndex = 0;
  const hold = document.createElement('span');
  hold.className = 'set-hidden';
  hold.append(source);
  body.append(screen, hold);
  screen.addEventListener('click', () => (source.querySelector('span') ?? source).click());
  paints.push(() => {
    const text = (source.textContent ?? '').replace(/[⟳⚡]/g, '').trim();
    const update = /update/i.test(text);
    setDotName(screen, update ? 'UPDATE' : (say ? say(text) : text).toUpperCase(), columns, update ? 'yellow' : 'red', say ? 2 : 1);
    screen.title = update ? `${text}: click to reload` : text;
    screen.classList.toggle('set-upd', update);
  });
}

/**
 * A column of a wide module, its name engraved over it. Why: one module per meter type (user, 2026-12-13: "a separate
 * module for configuring each meter type"): its settings side by side on one face, each column one setting.
 */
function column(body: HTMLElement, title: string, fill: (column: HTMLElement) => boolean | void): boolean {
  let row = body.querySelector<HTMLElement>(':scope > .set-cols');
  if (!row) { row = document.createElement('div'); row.className = 'set-cols'; body.append(row); }
  const column = document.createElement('div');
  column.className = 'wbs-mod-grp set-col';
  column.dataset.title = title;
  row.append(column);
  if (fill(column) === false) { column.remove(); return false; }
  return true;
}

/**
 * Gives this computer's system, as the download keys name it, or '' when the Tap has no build for it: a phone, a tablet
 * (an iPad says Macintosh, but it has a touch screen), ChromeOS or an unknown system.
 * Why: its key is lit ("if it glows it goes"); with '' no key is lit.
 */
export function mySystem(): '' | 'LINUX' | 'MACOS' | 'WINDOWS' {
  const userAgent = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|CrOS|Mobile/i.test(userAgent)) return '';
  if (/Windows/i.test(userAgent)) return 'WINDOWS';
  if (/Macintosh/i.test(userAgent)) return navigator.maxTouchPoints > 1 ? '' : 'MACOS';
  return /Linux/i.test(userAgent) ? 'LINUX' : '';
}

/**
 * A download module's face: its line on a red screen, the three system keys (this computer's lit), its own keys, the
 * small links. Why: the Audio Tap and the plug-ins are twins (user, 2026-12-13: "a module of their own").
 */
function downloads(body: HTMLElement, line: string, downloads: HTMLAnchorElement[], own: [HTMLElement | null, string][], ...links: (() => void)[]): boolean {
  const screen = document.createElement('span');
  screen.className = 'dm-name set-read set-line';
  setDotName(screen, line, Math.max(8, line.length), 'red');
  body.append(screen);
  const os = (anchor: HTMLAnchorElement) => (anchor.classList.contains('tap-dl-docker') ? 'DOCKER' : /linux/i.test(anchor.href) ? 'LINUX' : /mac/i.test(anchor.href) ? 'MACOS' : 'WINDOWS');
  // this computer's build alone (user, 2026-12-23: "display only detected OS"); a system with no build sees each
  const mine = downloads.filter((anchor) => !mySystem() || os(anchor) === mySystem());
  downloads.filter((anchor) => !mine.includes(anchor)).forEach((anchor) => { anchor.hidden = true; });
  const ok = keys(body, mine.map((anchor) => [anchor, os(anchor)] as [HTMLElement, string]));
  downloads.forEach((anchor) => { const me = os(anchor) === mySystem(); anchor.classList.toggle('active', me); if (me) anchor.title = `${anchor.title || os(anchor)} (this computer)`; });
  keys(body, own);
  links.forEach((link) => link());
  if (line === 'AUDIO TAP') howTo(body, downloads, os);
  return ok;
}

/**
 * How to install the Audio Tap, per system: the commands to type (with COPY) and what the installer does. Shown when a
 * download key is pressed, in place of the plug-ins (the module keeps its height), until CLOSE (user, 2026-12-17: "when
 * downloading the linux and windows version, give the command and the information on how to install the tap").
 */
const HOW: Record<string, { command: string; information: string[] }> = {
  LINUX: {
    command: 'cd ~/Downloads\ntar -xzf ward-beck-audio-tap-linux.tar.gz\ncd ward-beck-audio-tap-linux\nbash install.sh',
    information: [
      'In a terminal, from the folder the download went to.',
      'It asks what the Tap may do on the network: LISTEN, LOCAL, FULL or LAB.',
      'Then it shows one list of every change (packages, services, firewall): Enter installs it as marked. It asks for your password once (sudo).',
      'The Tap starts at once and at each sign-in: http://localhost:8467/',
      'To remove it: ward-beck-audio-tap-uninstall',
    ],
  },
  // the Tap and the XTM (Ward-Beck XTM console) in one container (user, 2026-12-18: "a download option that puts everything into a docker
  // container to run with the tap", "so windows linux docker"): the :site image, built for every release (docker.yml)
  DOCKER: {
    command: 'mkdir -p /dev/shm/mxl\ndocker run -d --name wbs-tap --restart unless-stopped --network host \\\n  --user "$(id -u):$(id -g)" --group-add audio --device /dev/snd \\\n  -e XDG_RUNTIME_DIR=/run/user/$(id -u) -e PULSE_SERVER=unix:/run/user/$(id -u)/pulse/native \\\n  -v /run/user/$(id -u)/pulse:/run/user/$(id -u)/pulse \\\n  -v /run/user/$(id -u)/pipewire-0:/run/user/$(id -u)/pipewire-0 \\\n  -v /dev/shm/mxl:/dev/shm/mxl \\\n  ghcr.io/wardbecksystems/ward-beck-audio-tap:site',
    information: [
      'Everything in one container: the Audio Tap and this console (the XTM), for Linux x86_64 and ARM64.',
      'In a terminal, as the user whose desktop plays the sound (the Tap drives that sound server).',
      'It shares the computer\'s network (multicast, :8467), its sound server, /dev/shm/mxl and /dev/snd.',
      'Dante / RAVENNA / NMOS device names are off: the container gets no system D-Bus. docs/deploy/linux-docker.md (the Tap\'s repository) turns them on.',
      'Then open http://localhost:8467/ : the console, served by the container; the Tap\'s own page is /tap.',
      'To stop it: docker stop wbs-tap. To update: docker pull the image, docker rm -f wbs-tap, run it again.',
    ],
  },
  WINDOWS: {
    command: 'cd $env:USERPROFILE\\Downloads\nExpand-Archive ward-beck-audio-tap-dos.zip -DestinationPath . -Force\n.\\ward-beck-audio-tap-dos\\WARD-BECK-TAP.bat',
    information: [
      'No installation. In PowerShell, or unzip it and double-click WARD-BECK-TAP.bat.',
      'It starts the Tap from the folder and opens its text screen: http://localhost:8467/',
      'Close the text screen with Q; the Tap that the file started stops with it.',
      'To remove it: quit with Q, then delete the folder.',
    ],
  },
};
function howTo(body: HTMLElement, downloads: HTMLAnchorElement[], os: (anchor: HTMLAnchorElement) => string): void {
  const box = document.createElement('div');
  box.className = 'set-howto';
  box.hidden = true;
  body.append(box);
  const show = (system: string) => {
    const howTo = HOW[system];
    box.hidden = !howTo;
    body.classList.toggle('set-howto-on', !!howTo);
    if (!howTo) return;
    box.innerHTML = `<b>INSTALL ON ${escapeMarkup(system)}</b><pre class="set-howto-cmd">${escapeMarkup(howTo.command)}</pre><span class="set-howto-keys"><button type="button" class="wbs-key set-howto-copy">COPY</button><button type="button" class="wbs-key set-howto-close">CLOSE</button></span><ol>${howTo.information.map((text) => `<li>${escapeMarkup(text)}</li>`).join('')}</ol>`;
    box.querySelector('.set-howto-close')!.addEventListener('click', () => show(''));
    const copy = box.querySelector<HTMLButtonElement>('.set-howto-copy')!;
    copy.addEventListener('click', () => {
      void navigator.clipboard?.writeText(howTo.command).then(() => { copy.textContent = 'COPIED'; setTimeout(() => { copy.textContent = 'COPY'; }, 1500); }, () => {});
    });
  };
  // a download key pressed: how to install that one (the download goes on as before)
  downloads.forEach((anchor) => anchor.addEventListener('click', () => show(os(anchor))));
}

/** One plug-in checked in with the Tap (GET /api/daw): which module, which host, its version. */
interface DawPlug { model: string; name?: string; host?: string; format?: string; version?: string }

/**
 * Swaps the installers for what is installed: a Tap connected shows its version and a link to it (OPEN TAP) in place
 * of the Tap's downloads; plug-ins that checked in with the Tap (GET /api/daw) are listed in place of theirs. Read with
 * the Tap's version (tap-version.ts) and each 30 s while the module is shown; no Tap or no plug-ins: the installers.
 */
function installed(tapBox: HTMLElement, tapOn: HTMLElement, plugBox: HTMLElement, plugOn: HTMLElement): void {
  let version = '', needed = '', plugs: DawPlug[] = [];
  const draw = () => {
    // a Tap too old for this page: say so, and keep the installers on the face
    const replace = !!needed;
    tapBox.hidden = !!version && !replace; tapOn.hidden = !version;
    if (version) {
      tapOn.innerHTML = '<span class="dm-name set-read set-line"></span><a class="wbs-key set-dl-open" target="_blank" rel="noopener"></a><p class="set-says"></p>';
      setDotName(tapOn.querySelector<HTMLElement>('.dm-name')!, `TAP V${version}`, Math.max(8, `TAP V${version}`.length), replace ? 'red' : 'green');
      const link = tapOn.querySelector<HTMLAnchorElement>('a')!;
      link.href = `${tapBase()}/`; link.textContent = 'OPEN THE TAP';
      link.title = `The Audio Tap installed on this computer, version ${version}: its own page`;
      tapOn.querySelector('p')!.textContent = replace ? `REPLACE THE TAP: install ${needed}` : `installed and connected · ${tapBase().replace(/^https?:\/\//, '')}`;
      tapOn.querySelector('p')!.classList.toggle('set-replace', replace);
    }
    const checkedIn = version !== '' && plugs.length > 0;
    plugBox.hidden = checkedIn; plugOn.hidden = !checkedIn;
    if (checkedIn) {
      plugOn.innerHTML = '<span class="dm-name set-read set-line"></span><ul class="set-dl-plugs"></ul>';
      const words = `${plugs.length} PLUG-IN${plugs.length > 1 ? 'S' : ''} IN`;
      setDotName(plugOn.querySelector<HTMLElement>('.dm-name')!, words, Math.max(8, words.length), 'green');
      plugOn.querySelector('ul')!.innerHTML = plugs.map((plug) => `<li><b>${escapeMarkup(plug.model)}</b> ${escapeMarkup(plug.name ?? '')}<span>${escapeMarkup([plug.format, plug.host, plug.version && `v${plug.version}`].filter(Boolean).join(' · '))}</span></li>`).join('');
    }
  };
  const readPlugs = async () => {
    if (!version || document.hidden) return;
    try {
      const response = await fetch(`${tapBase()}/api/daw`, { cache: 'no-store' });
      const answer = response.ok ? await response.json() as { plugins?: DawPlug[] } : null;
      // in a steady order (model, then name), so a check-in that only reorders the Tap's list draws nothing
      const next = (Array.isArray(answer?.plugins) ? answer!.plugins! : []).slice().sort((first, second) => `${first.model} ${first.name ?? ''} ${first.host ?? ''}`.localeCompare(`${second.model} ${second.name ?? ''} ${second.host ?? ''}`));
      if (JSON.stringify(next) !== JSON.stringify(plugs)) { plugs = next; draw(); }
    } catch { /* an older Tap: no check-ins */ }
  };
  onTapVersion((state) => { const now = state?.tap ?? '', must = state?.replace ?? ''; if (now !== version || must !== needed) { version = now; needed = must; if (!now) plugs = []; draw(); void readPlugs(); } });
  setInterval(() => { if (tapOn.isConnected) void readPlugs(); }, 30_000);
}

/** The rows of a card (the anchors of the links that belong to a heading). */
const row = (element: Element | null | undefined) => element?.closest('.drawer-row') ?? null;

/** The modules, in rack order. Each `fill` moves its controls in; false leaves the module out (its control is gone). */
/**
 * Puts a meter module's live sample on top of its face, its settings in two columns under it. The first module to
 * come hides the old preview and its VU / PPM / BAR keys (kept for their ids and meters-preview.ts).
 */
function meterHead(body: HTMLElement, tab: MeterTab): void {
  body.closest('.set-mod')?.classList.add('set-meter');
  for (const old of [$('metersPreview'), document.querySelector<HTMLElement>('.meters-subtabs')]) if (old && !old.closest('.set-hidden')) {
    const heading = document.createElement('span'); heading.className = 'set-hidden'; old.replaceWith(heading); heading.append(old);
  }
  body.append(meterSample(tab));
}

function definitions(): Definition[] {
  const tapRow = row($('btnDownloadRouter'));
  const tapDownloads = tapRow?.nextElementSibling;
  const plugRow = Array.from(document.querySelectorAll('.audio-card .drawer-row')).find((row) => /plug-ins/i.test(row.textContent ?? '')) ?? null;
  const pluginDownloads = plugRow?.nextElementSibling;
  const downloadLinks = (row: Element | null | undefined) => Array.from(row?.querySelectorAll<HTMLAnchorElement>('a.tap-dl') ?? []);
  const os = (anchor: HTMLAnchorElement) => (anchor.classList.contains('tap-dl-docker') ? 'DOCKER' : /linux/i.test(anchor.href) ? 'LINUX' : /mac/i.test(anchor.href) ? 'MACOS' : 'WINDOWS');
  return [
    // ── CONSOLE ── what people say first (user, 2026-12-13: "the testimonials become the first module"; testimonials.ts fills it)
    { no: 'M5210', name: 'QUOTES', foot: 'QUOTES', units: 2, find: 'testimonials what people say quotes comments version build update', page: 'CONSOLE',
      also: [['VERSION', 'version build update']],
      // the version at the bottom (user, 2026-12-17: "move the version number to the bottom of the quotes")
      fill: (body) => {
        body.innerHTML = '<div class="set-quote-home"></div>';
        mirror(body, document.querySelector<HTMLElement>('.build-stamp'), 12);
        // where the files came from, in plain words: Google Drive, or this site and why (google-link.ts, #308)
        const says = document.createElement('p');
        says.className = 'set-says set-source';
        says.setAttribute('role', 'status');
        const draw = () => { says.textContent = sourceWords(); says.hidden = !sourceWords(); };
        onSourceWords(draw);
        draw();
        body.append(says);
      } },
    // two modules (user, 2026-12-17: "this needs to be two modules"): the look, the labels and the magnifier here, 2
    // wide; the line, the soft start and the TEST MODE in the next one (M5213).
    // FIND is gone from the rack (user, 2026-12-13: "this is not needed"): the footer's FIND searches, Escape closes.
    { no: 'M5211', name: 'THEME', foot: 'THEME', units: 2, find: 'theme console look style skin mxl language french german dutch ukrainian rosetta tape style masking labels handwritten magnifier hover lens zoom', page: 'CONSOLE',
      also: [['THEME', 'theme console look style skin'], ['LANGUAGE', 'mxl language french german dutch ukrainian rosetta'], ['TAPE', 'tape style masking labels handwritten'], ['MAGNIFIER', 'magnifier hover lens zoom']],
      fill: (body, moduleElement) => {
        moduleElement.classList.add('set-meter');
        return [
          column(body, 'THEME', (column) => choice(column, $('selectConsoleBackground'), 'Theme', true, true)),
          column(body, 'LANGUAGE', (column) => choice(column, $('selectLanguage'), 'Language', true, true)),
          column(body, 'TAPE', (column) => {
            const key = $('tapeStyleKeys');
            if (!key) return false;
            bare(key);
            key.classList.remove('scope-tabs-group', 'tape-style-keys');
            key.classList.add('set-tape');
            key.querySelectorAll<HTMLElement>('[data-tape-key]').forEach((tab) => { tab.classList.remove('scope-tab-btn'); tab.classList.add('wbs-key'); });
            column.append(key);
            return true;
          }),
          column(body, 'MAGNIFIER', (column) => toggle(column, $('chkHoverLens'), 'ZOOM', 'Magnifier: hover enlarges a menu item')),
        ].some(Boolean);
      } },
    { no: 'M5213', name: 'LINE', foot: 'LINE TEST MODE', find: 'line input output hardware test mode transmitters tones keyboard shortcuts keys rack report bcp-008 status', page: 'CONSOLE',
      // no 80 hertz / LOW-Z keys (user, 2026-12-18: "these two are stupid"): the HPF (High-Pass Filter) stays on the meter's own HP menu
      also: [['SOFT START', 'monitor overload protection soft start fade up limiter'], ['TEST MODE', 'test mode transmitters tones'], ['SHORTCUTS', 'single key keyboard shortcuts'], ['RACK REPORT', 'rack report to the audio tap on screen bcp-008 nmos status alarms']],
      fill: (body) => {
        return column(body, 'LINE', (column) => {
          const softStart = toggle(column, $('chkSoftStart'), 'SOFT START', 'Soft start: every feed fades up over 3 s');
          const shortcuts = toggle(column, $('chkShortcutKeys'), 'SHORTCUTS', 'Single-key shortcuts: M S D U H P T and the arrows');
          const report = toggle(column, $('chkRackReport'), 'RACK REPORT', 'Rack report: tells the Tap which rack is on screen and its alarms (BCP-008)');
          const test = keys(column, [[document.querySelector<HTMLElement>('.test-mode-key'), 'TEST MODE']], 1, 'set-big');
          return softStart || shortcuts || report || test;
        });
      } },
    // ── INPUTS ▸ BROWSER, beside the WEB BROWSER RECEIVER (user, 2026-12-13): the page's own audio source and how it hears the system ──
    { no: 'M490U', name: 'INPUT', foot: 'AUDIO INPUT', find: 'audio input device soundcard source', page: 'INPUTS', fill: (body) => {
      const ok = choice(body, $('selectDevice'), 'Audio input device');
      const badge = $('drawerSourceBadge');
      if (badge) { badge.className = 'set-note'; body.append(badge); }
      return ok;
    } },
    { no: 'M490Y', name: 'SYS AUDIO', foot: 'SYS AUDIO', find: 'system audio mode bridge os loopback banner tab screen', page: 'INPUTS', fill: (body) => {
      const ok = choice(body, $('selectSysAudioMode'), 'System audio mode');
      const br = $('btnBridgeOsAudio');
      if (br) { br.title = 'Bridge the OS system audio (banner-free)'; keys(body, [[br, 'BRIDGE']]); }
      return ok;
    } },
    // ── TAP: one DOWNLOADS module (the Audio Tap, then the plug-ins) and one TAP module (the sound server, then the
    // install profile) (user, 2026-12-13: "the downloads should be one module", "and the tap should be another with
    // server and profile") ──
    { no: 'M5212', name: 'DOWNLOADS', foot: 'WARD-BECK DOWNLOADS', units: 1, find: 'ward-beck audio tap download install uninstall linux macos windows docker container releases open tap page 8467 plug-ins plugins vst3 clap aax obs plugin', page: 'CONSOLE',
      also: [['TAP', 'ward-beck audio tap download install uninstall releases open 8467'], ['PLUG-INS', 'plug-ins plugins vst3 clap aax download']],
      fill: (body) => {
        // a Tap connected (or plug-ins checked in with it): its installers give way to a link to what is installed
        // (user, 2026-12-19: "link to the installed detected connected tap", "should wipe out all the installers",
        // "ditto the vst check in"); with none, the installers as before
        const box = () => { const holder = document.createElement('div'); holder.className = 'set-dl-box'; body.append(holder); return holder; };
        const tapBox = box(), tapOn = box(), plugBox = box(), plugOn = box();
        tapOn.hidden = plugOn.hidden = true;
        const tap = downloads(tapBox, 'AUDIO TAP', downloadLinks(tapDownloads), [[$('btnOpenMxlTab'), 'OPEN :8467']],
          () => links(tapBox, '', [$<HTMLAnchorElement>('btnDownloadRouter')], () => 'ALL RELEASES'));
        const plug = downloads(plugBox, 'VST3 CLAP AAX', downloadLinks(pluginDownloads), [],
          () => links(plugBox, '', [plugRow?.querySelector<HTMLAnchorElement>('a') ?? null], () => 'ALL PLUG-INS'));
        // outside the boxes, so that it stays when a Tap is connected
        links(body, 'UNINSTALL', Array.from(document.querySelectorAll<HTMLAnchorElement>('.tap-uninstall a')).filter((anchor) => !mySystem() || os(anchor) === mySystem()), os);
        const sites = ([['WBSps.ca', 'https://wbsps.ca/'], ['Ward-Beck.ca', 'https://ward-beck.ca/'], ['Ward-Beck.com', 'https://ward-beck.com/'], ['GitHub', 'https://github.com/WardBeckSystems']] as const).map(([name, address]) => {
          const site = document.createElement('a');
          site.textContent = name;
          site.href = address;
          site.target = '_blank';
          site.rel = 'noopener';
          return site;
        });
        links(body, 'SITES', sites);
        installed(tapBox, tapOn, plugBox, plugOn);
        return tap || plug;
      } },
    // the OBS (Open Broadcaster Software) plugin in a module of its own (user, 2026-12-23: "OBS installer should be a
    // second module"): Linux only
    { no: 'M5214', name: 'OBS PLUGIN', foot: 'OBS PLUGIN', find: 'obs open broadcaster software plugin download install linux wbs tap', page: 'CONSOLE',
      fill: (body) => {
        const line = document.createElement('span');
        line.className = 'dm-name set-read set-line';
        setDotName(line, 'OBS TAP', 8, 'red');
        body.append(line);
        const link = (words: string, address: string, title: string) => {
          const anchor = document.createElement('a');
          anchor.textContent = words;
          anchor.href = address;
          anchor.target = '_blank';
          anchor.rel = 'noopener';
          anchor.title = title;
          return anchor;
        };
        const home = 'https://github.com/WardBeckSystems/Ward-Beck-OBS-Plugin';
        const download = link('LINUX', `${home}/releases/latest/download/wbs-tap-obs-linux-x86_64.tar.gz`, 'Download the WBS TAP plugin for OBS (Linux): unpack it, then run ./install.sh');
        const ok = keys(body, [[download, 'LINUX']]);
        const says = document.createElement('p');
        says.className = 'set-says';
        says.textContent = mySystem() === 'LINUX' || !mySystem() ? 'unpack it, then run ./install.sh' : 'for Linux only';
        body.append(says);
        links(body, 'SITE', [link('ALL RELEASES', `${home}/releases`, 'Every release of the OBS plugin')]);
        return ok;
      } },
    // the Tap's own faces (WebRouter: sound server, Profile) inside one module: their row moves whole, so the faces
    // still find their screens and keys in it (tap-faces.ts)
    { no: 'M8467', name: 'TAP', foot: 'AUDIO TAP', find: 'audio tap sound server clients connected profile listen local full lab install', page: 'CONSOLE',
      also: [['SOUND SERVER', 'sound server clients connected near limit other taps'], ['PROFILE', 'install profile listen local full lab']],
      fill: (body) => {
        const row = document.querySelector<HTMLElement>('.tap-faces');
        if (!row) return false;
        row.classList.add('set-tapfaces');
        row.removeAttribute('style');
        body.append(row);
        // a click on M8467 says what the clients of the sound server are, the limit and the pages connected (a hold
        // still opens the circuit board); the key with no face is the same for a screen reader and the Tab key
        const explain = () => void import('./sound-clients').then(({ openSoundClients }) => openSoundClients());
        const number = body.parentElement!.querySelector<HTMLElement>('.wbs-mod-top > span:last-child')!;
        number.classList.add('set-tap-number');
        number.addEventListener('click', explain);
        const key = document.createElement('button');
        key.type = 'button';
        key.className = 'set-tap-why';
        key.textContent = 'What the sound server clients are';
        key.addEventListener('click', explain);
        body.append(key);
        return true;
      } },
    // What the Tap carries, changed after the install (Ward-Beck-Audio-Tap#84; tap-choice-face.ts). Its code loads
    // when the module is made, not at launch.
    { no: 'M8468', name: 'MODULES', foot: 'TAP MODULES', units: 2, find: 'audio tap modules buckets install choice carry processes memory processor cost', page: 'CONSOLE',
      fill: (body) => {
        void import('./tap-choice-face').then(({ tapChoiceFace }) => tapChoiceFace(body));
        return true;
      } },
    // ── METERS: one module per meter type, 2 wide, its own live sample on top and every setting of its type a red
    // selector under it; stepping one changes the sample (user, 2026-12-13: "these should be 2 module wide", "the lists
    // should turn into red selectors", "pushing it changes the sample", "each 2 wide needs their respective VU meter
    // sample"). The old PREVIEW and its VU / PPM / BAR keys are hidden (kept for their ids). ──
    { no: 'M5215', name: 'VU', foot: 'ANALOG VU', units: 3, find: 'analog vu meter preview movement style ballistics lighting lamp mxl blue needle type colour black white orange red lance knife blade dial face background green needle relative', page: 'METERS', fill: (body) => {
      meterHead(body, 'vu');
      const ok = column(body, 'MOVEMENT', (column) => choice(column, $('selectMeterStyle'), 'VU meter movement', true));
      column(body, 'BALLISTICS', (column) => choice(column, $('selectVuBallistics'), 'VU ballistics', true));
      column(body, 'LAMP', (column) => choice(column, $('selectLampColor'), 'VU meter lighting', true));
      column(body, 'DIAL', (column) => choice(column, $('selectDialBackground'), 'VU meter dial face', true));
      column(body, 'NEEDLE', (column) => choice(column, $('selectVuNeedleType'), 'VU needle type', true));
      column(body, 'COLOUR', (column) => choice(column, $('selectVuNeedleColor'), 'VU needle colour', true));
      column(body, 'RELATIVE', (column) => toggle(column, $('chkRelNeedle'), 'GREEN NEEDLE', 'Green needle: each channel as a % of the stronger'));
      return ok;
    } },
    { no: 'M5216', name: 'PPM', foot: 'PPM', units: 2, find: 'ppm meter preview lighting lamp mxl blue needle type colour black white orange red lance knife blade dial face background ballistics standard scale peak sensitivity trim', page: 'METERS', fill: (body) => {
      meterHead(body, 'ppm');
      const ok = column(body, 'LAMP', (column) => choice(column, $('selectPpmLampColor'), 'PPM meter lighting', true));
      column(body, 'DIAL', (column) => choice(column, $('selectPpmDialBackground'), 'PPM meter dial face', true));
      column(body, 'SCALE', (column) => choice(column, $('selectPpmBallistics'), 'PPM ballistics standard / scale', true));
      column(body, 'PEAK TRIM', (column) => choice(column, $('selectPeakSens'), 'Peak sensitivity trim', true));
      column(body, 'NEEDLE', (column) => choice(column, $('selectPpmNeedleType'), 'PPM needle type', true));
      column(body, 'COLOUR', (column) => choice(column, $('selectPpmNeedleColor'), 'PPM needle colour', true));
      return ok;
    } },
    { no: 'M5217', name: 'BAR', foot: 'BARGRAPH · POD-22', units: 2, find: 'bargraph pod-22 preview colours colors mxl blue green scale mode ballistics decay led display metric lufs loudness extended led 22 -100 dbfs peak hold dot', page: 'METERS', fill: (body, moduleElement) => {
      moduleElement.title = 'MODE on the POD-22 cycles Analog / Digital / Test; SOURCE toggles the input source';
      meterHead(body, 'bar');
      const ok = column(body, 'SCALE', (column) => choice(column, $('selectPodScale'), 'Bargraph scale mode', true));
      column(body, 'DECAY', (column) => choice(column, $('selectPodDecay'), 'Bargraph ballistics / decay', true));
      column(body, 'COLOURS', (column) => choice(column, $('selectPodColors'), 'Bargraph colours', true));
      column(body, 'LED METRIC', (column) => choice(column, $('selectVfdMetric'), 'LED display metric', true));
      column(body, 'LED 22 · HOLD', (column) => {
        const key = toggle(column, $('chkExtendedLed22'), '-100 … +22', 'Extended LED 22: -100 dBFS to +22 dB');
        const holdKey = toggle(column, $('chkPodHold'), 'HOLD 1.5 S', 'Peak hold dot (1.5 s hold)');
        return key || holdKey;
      });
      // METERS AS sACN: the SACN (Streaming Architecture for Control Networks) DMX (Digital Multiplex lighting control) OUTPUT key and its rings (SUB MODULE - Meter-sACN.WBSps.ca/web; user, 2026-12-19: "there should be a
      // button for sacn dmx output"). Every lamp of every meter a DMX fixture, sent by the Tap (docs/SACN.md). The key
      // only: the universes and fixtures are on the Tap page and the POD-22's board (the module must fit the height).
      column(body, 'SACN DMX', (column) => { const box = document.createElement('div'); column.append(box); mountSacnKey(box); return true; });
      return ok;
    } },
    // M5218 FOOTER BUCKETS beside the meters: a wink key a bucket, lit = on the footer; for a member only (the cup filled)
    // (user, 2026-12-19: "click wink button m499 to enable buckets and disable them on the footer", "this is then enabled
    // only by filling the cup"; footer-buckets.ts)
    { no: 'M5218', name: 'FOOTER', foot: 'FOOTER BUCKETS', units: 2, find: 'footer buckets show hide enable disable menu keys member', page: 'METERS', fill: (body, moduleElement) => {
      moduleElement.classList.add('fb-mod');
      return footerBucketsFace(body);
    } },
    // ── LOUDNESS: the chart's settings as one module 2 wide, a column a setting, as VU / PPM / BAR (user, 2026-12-13: "this
    // should be 2 modules wide on the other meter page"). It shows only in LOUDNESS's own panel (homeLoudness; user,
    // 2026-12-16: "out of the meters rack and only when the user touches the loudness"). The HUD keeps its own dock key (DOCK HUD is not here again). ──
    ((): Definition => {
      const parts: [string, string, (body: HTMLElement) => boolean | void][] = [
        ['TIME SCALE', 'time scale log linear samples super transient', (body) => {
          const group = $('btnScopeLog')?.parentElement;
          if (!group) return false;
          group.className = 'wbs-mod-grp set-keys set-ico';
          group.style.setProperty('--set-cols', '2');
          group.querySelectorAll<HTMLElement>('button').forEach((key) => { key.classList.remove('scope-tab-btn', 'scope-tab-icon'); key.classList.add('wbs-key'); });
          body.append(group);
          return true;
        }],
        ['LOG WARP', 'logarithmic warp beta', (body) => {
          const row = $('scopeLogOptionsRow');
          const ok = choice(body, $('selectScopeLogWarp'), 'Logarithmic warp');
          // the old row stays, empty and hidden: the time scale still shows it or not, and the module follows (dimmed)
          if (row) { row.replaceChildren(); row.classList.add('set-hidden'); body.append(row); paints.push(() => body.classList.toggle('set-dim', row.style.display === 'none')); }
          return ok;
        }],
        ['LENGTH', 'capture length clear ring buffer', (body) => {
          const ok = knob(body, $('scopeLengthSlider'), $('scopeLengthVal'), ['1 S', 'MAX']);
          keys(body, [[$('btnScopeClear'), 'CLEAR']]);
          return ok;
        }],
        ['SPEED', 'capture speed fps frame rate', (body) => {
          const ok = knob(body, $('scopeSpeedSlider'), $('scopeSpeedVal'), ['SLOW', 'FAST']);
          const warning = $('scopeSpeedWarning');
          if (warning) { warning.removeAttribute('style'); warning.style.display = 'none'; warning.className = 'set-note set-warn'; body.append(warning); }
          return ok;
        }],
        ['FADE', 'waveform fade distance visibility', (body) => {
          const ok = toggle(body, $<HTMLInputElement>('chkEnableFade'), 'FADE', 'Waveform fade: the older waveform fades');
          knob(body, $('hfFadeSlider'), $('hfFadeVal'), ['10%', 'FULL']);
          return ok;
        }],
        ['STANDARD', 'loudness standard target true peak limit ebu r128 atsc a/85 lufs lkfs', (body) => choice(body, $('selectLoudnessStandard'), 'Loudness standard')],
        // the chart's four switches, one column (user, 2026-12-13: the module 2 wide)
        ['CHART', 'scope phase plot across time 0 dbfs red ceiling line hover telemetry hud floating cursor trace line crosshair readout', (body) => {
          body.classList.add('set-keys');
          return [toggle(body, $('chkPhasePlot'), 'PHASE PLOT', 'Scope phase plot: phase across time'),
            toggle(body, $('chk0DbfsLine'), 'CEILING', '0 dBFS red ceiling line'),
            toggle(body, $('chkHoverTelemetry'), 'FLOATING', 'Hover telemetry HUD: a floating readout follows the pointer over the chart'),
            toggle(body, $('chkCursorTrace'), 'CROSSHAIR', 'Cursor trace line: crosshair readout')].some(Boolean);
        }],
      ];
      return {
        no: 'M437S', name: 'LOUDNESS', foot: 'LOUDNESS OVER TIME', units: 2, page: 'LOUDNESS', find: 'loudness chart over time scope ' + parts.map(([, fill]) => fill).join(' '),
        also: [...parts.map(([name, fill]): [string, string] => [name, fill]), ['PHASE', 'scope phase plot'], ['0 DBFS', '0 dbfs red ceiling line'], ['HOVER HUD', 'hover telemetry hud floating'], ['CURSOR', 'cursor trace line crosshair']],
        // two settings a row, as the other meter modules (.set-meter)
        // and the saving of what it measures (user, 2026-12-23: "saving telemetry should be with the loudness meter setting")
        fill: (body, moduleElement) => {
          moduleElement.classList.add('set-meter', 'set-lz');
          const some = parts.map(([name, , fill]) => column(body, name, fill)).some(Boolean);
          column(body, 'TELEMETRY', (holder) => {
            keys(holder, [[$('btnExportCsvTest'), 'EXPORT CSV'], [$('btnExportTransientLog'), 'TRANSIENT LOG']]);
            toggle(holder, $('chkAutoExportHourly'), 'HOURLY', 'auto-export every hour');
          });
          return some;
        },
      };
    })(),
    // ── MEMORY: the console's memory and the telemetry export (user, 2026-12-13: on the settings racks, not only in LOGGING) ──
    // One module (user, 2026-12-13, on the four: "this can be one module"): the storage permission on top, then the
    // whole console as a .WBS file, then the telemetry export; the old names still find it.
    // two modules wide, a column a section with white silk between them, smaller keys (user, 2026-12-14: "make this 2
    // modules with white silkscreen between the sections and smaller buttons")
    { no: 'M748C', name: 'MEMORY', foot: 'CONSOLE MEMORY', units: 2, find: 'memory storage permission consent local storage change console profile wbs yaml export import save load only in this browser size lost', page: 'CONSOLE',
      also: [['.WBS', 'console profile memory wbs yaml export import save load']],
      fill: (body, moduleElement) => {
        moduleElement.classList.add('set-silk');
        let ok = false;
        column(body, 'LOCAL COOKIE', (column) => {
          mirror(column, $('consentStatusText'), 8, (text) => (/allow/i.test(text) ? 'ALLOWED' : /session/i.test(text) ? 'SESSION ONLY' : /not asked/i.test(text) ? 'NOT ASKED' : text));
          ok = keys(column, [[$('btnConsentAllow'), 'ALLOW MEMORY'], [$('btnResetConsent'), 'CHANGE'], [$('btnForgetKept'), '']]);
        });
        column(body, '.WBS', (column) => {
          keys(column, [[$('btnExportWbs'), 'EXPORT'], [$('btnImportWbs'), 'IMPORT']]);
          const fileInput = $('inputImportWbs');
          if (fileInput) { const hint = document.createElement('span'); hint.className = 'set-hidden'; hint.append(fileInput); column.append(hint); }
          const says = document.createElement('p');
          says.className = 'set-says';
          says.textContent = 'saves the settings: console, Tap core, intercom';
          column.append(says);
        });
        column(body, 'ONLY HERE', onlyHereFace);
        return ok;
      } },
  ];
}

/** Flashes a found module. */
function flash(moduleElement: HTMLElement): void {
  requestAnimationFrame(() => {
    moduleElement.classList.remove('set-found');
    void moduleElement.offsetWidth;
    moduleElement.classList.add('set-found');
    setTimeout(() => moduleElement.classList.remove('set-found'), 1600);
  });
}

/** Shows a view by its mode (lower-unit-switcher.ts). */
const showMode = (mode: string) => (window as unknown as { setLowerUnitMode?: (mode: string) => void }).setLowerUnitMode?.(mode);

/** Opens and closes LOUDNESS's own settings panel (set in homeLoudness). */
let loudnessPanel: ((open: boolean) => void) | null = null;

/**
 * Opens the place of a module and flashes it: its settings tab, INPUTS ▸ BROWSER, or LOUDNESS's panel.
 * Why: a search hit on a setting (lower-unit-switcher.ts makeFind clicks the module it found; only that synthetic
 * click comes here).
 */
function go(moduleElement: HTMLElement): void {
  const pageName = moduleElement.dataset.setPage as Page;
  if (pageName === 'INPUTS') { showMode('browser'); flash(moduleElement); return; }
  if (pageName === 'LOUDNESS') { loudnessPanel?.(true); flash(moduleElement); return; }
  // the tab the rack put it on (rack-ratio.ts data-rack-page), else its card's, one rack a tab, before a first fit
  const page = moduleElement.dataset.rackPage !== undefined ? +moduleElement.dataset.rackPage : PAGES.indexOf(pageName as typeof PAGES[number]);
  const key = document.querySelector<HTMLElement>(page > 0 ? `[data-view="settings"][data-page="${page}"]` : '[data-view="settings"]:not([data-page])');
  key?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  flash(moduleElement);
}

/**
 * Opens the place of a module as go() does, and opens it again when the first fit of the racks puts the module on another
 * tab (maximum 2 s). Why: FIND on a page whose SETTINGS never showed opened the first tab, and a module of a later tab
 * (MEMORY) was not there (XTM (Ward-Beck XTM console) #304, the walk of 2026-12-31).
 */
function goAndFollow(moduleElement: HTMLElement): void {
  let page = moduleElement.dataset.rackPage ?? '0', tries = 40;
  go(moduleElement);
  const look = () => {
    const now = moduleElement.dataset.rackPage ?? '0';
    if (now !== page) { page = now; go(moduleElement); }
    if (moduleElement.offsetWidth === 0 && tries--) setTimeout(look, 50);
  };
  requestAnimationFrame(look);
}

/**
 * Opens SETTINGS at QUOTES with its wall of fame in view. Why: a filled coffee cup thanks the giver and comes here
 * (donate-cup.ts; user, 2026-12-17: "it should thank them for the donation and take them to the wall of fame").
 */
export function showWallOfFame(): void {
  const moduleElement = document.querySelector<HTMLElement>('.set-mod[data-find="QUOTES"]');
  if (!moduleElement) return;
  go(moduleElement);
  setTimeout(() => { const fame = moduleElement.querySelector<HTMLElement>('.set-fame'); fame?.scrollIntoView({ block: 'nearest' }); if (fame) flash(fame); }, 600);
}

/**
 * Opens SETTINGS at DOWNLOADS and puts the focus on the key of this computer's system (on the module when no key is lit).
 * Why: a press on a screen that says NO TAP comes here (no-tap.ts, #151).
 */
export const showDownloads = (): void => showKey('.set-mod[data-find="DOWNLOADS"]', '.set-keys .wbs-key.active');

/** Opens SETTINGS at CONSOLE MEMORY, the focus on ALLOW MEMORY. Why: a press on NOT KEPT comes here (consent-banner.ts, #304). */
export const showMemory = (): void => showKey('.set-mod[data-find="MEMORY"]', '#btnConsentAllow:not([hidden])');

/** Opens SETTINGS at the module `moduleSelector` and puts the focus on its key `keySelector`, or on the module when it has none. */
function showKey(moduleSelector: string, keySelector: string): void {
  const moduleElement = document.querySelector<HTMLElement>(moduleSelector);
  if (!moduleElement) return;
  let page = moduleElement.dataset.rackPage ?? '0', tries = 40;
  go(moduleElement);
  // The racks fit before they show (maximum 2 s here): the focus waits for it. The first fit of a small window can put the
  // module on a later tab: then that tab opens.
  const look = () => {
    const key = moduleElement.querySelector<HTMLElement>(keySelector) ?? moduleElement;
    if (key === moduleElement) moduleElement.tabIndex = -1;
    const now = moduleElement.dataset.rackPage ?? '0';
    if (now !== page) { page = now; go(moduleElement); }
    key.focus({ preventScroll: true });
    if (document.activeElement === key) key.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    else if (tries--) setTimeout(look, 50);
  };
  requestAnimationFrame(look);
}

/**
 * Puts INPUT and `SYS` AUDIO in the BROWSER rack (INPUTS), after the WEB BROWSER RECEIVER, and keeps them there.
 * Why: the rack draws its bay again (SUB MODULE - Browser.WBSps.ca/web/index.ts render sets its innerHTML); these two are this
 * file's, so a watch puts them back after each draw (and in a bay of their own before the rack's first build).
 */
function homeInputs(mods: HTMLElement[]): HTMLElement | null {
  const st = $('browserStage');
  if (!st || !mods.length) return null;
  const place = () => {
    const bay = st.querySelector<HTMLElement>('.bw-bay');
    if (!bay) {
      let own = st.querySelector<HTMLElement>(':scope > .set-in-bay');
      if (!own) { own = document.createElement('div'); own.className = 'wbs-bay set-in-bay'; st.append(own); }
      if (mods.some((moduleElement) => moduleElement.parentElement !== own)) own.append(...mods);
      return;
    }
    // after the space that follows the receiver, when the rack draws one
    const receiver = bay.querySelector<HTMLElement>('.bw-inputs-space') ?? bay.querySelector<HTMLElement>('.bw-rx');
    if (mods[0]!.parentElement !== bay || (receiver && mods[0]!.previousElementSibling !== receiver)) { if (receiver) receiver.after(...mods); else bay.prepend(...mods); }
    st.querySelector(':scope > .set-in-bay')?.remove();
  };
  place();
  new MutationObserver(place).observe(st, { childList: true });
  return st;
}

/** How long LOUDNESS is held for its panel, in milliseconds (the deep settings' hold, deep-panel.ts). */
const HOLD_MILLISECONDS = 600;
/** The scope's model name, top right. A touch opens the panel; a hold opens its circuit board, as on every module (module-board.ts). */
const LOUDNESS_NAME = '#dbfsStage .dbfs-frame-graph > .wbs-mod-top > span:last-child';
/** What opens it: a touch on the scope's name or on the panel's own, and a hold on a LOUDNESS view key. */
const LOUDNESS_HOLD = `[data-view="loudness"], ${LOUDNESS_NAME}, .set-lz-bay .wbs-mod-top > span:last-child`;

/**
 * LOUDNESS's own settings: the chart's modules on a bay over the scope, opened by a touch on LOUDNESS, the name top
 * right of the scope's module, by the key on its circuit board, or by a hold (0.6 s) on a LOUDNESS key;
 * CLOSE, Escape, holding again or another view closes it.
 * Why: user, 2026-12-13: "the CHART settings belong in the LOUDNESS module's own settings, shown when you push and hold
 * LOUDNESS". The HUD's own keys (the traces, its dock) stay on the HUD: nothing twice.
 */
function homeLoudness(mods: HTMLElement[]): HTMLElement | null {
  const st = $('dbfsStage');
  if (!st || !mods.length) return null;
  const bay = document.createElement('div');
  bay.className = 'wbs-bay set-lz-bay';
  bay.setAttribute('role', 'dialog');
  bay.setAttribute('aria-label', 'LOUDNESS settings');
  bay.hidden = true;
  const [close, closeBody] = shell({ no: 'M437S', name: 'LOUDNESS', foot: 'LOUDNESS SETTINGS', page: 'LOUDNESS', fill: () => {} });
  const closeKey = document.createElement('button');
  closeKey.type = 'button';
  closeKey.className = 'wbs-key set-key set-close';
  closeKey.textContent = '✕ CLOSE';
  closeKey.title = 'Close the LOUDNESS settings (Escape)';
  closeBody.append(closeKey);
  closeBody.insertAdjacentHTML('beforeend', '<p class="set-says">touch M437 to open and close</p>');
  // the dock switch stays (its configuration and its sync read it); the HUD's own dock key sets it
  const dock = $('chkDockHud');
  if (dock) { const hint = document.createElement('span'); hint.className = 'set-hidden'; hint.append(dock.closest('label') ?? dock); closeBody.append(hint); }
  bay.append(close);
  bay.append(...mods);
  st.append(bay);
  if (getComputedStyle(st).position === 'static') st.style.position = 'relative';
  const keysOf = () => document.querySelectorAll<HTMLElement>(LOUDNESS_HOLD);
  keysOf().forEach((key) => { if (!key.dataset.view) { key.classList.add('set-hold'); key.title = 'The LOUDNESS settings'; } });
  const set = (open: boolean) => {
    if (open) showMode('loudness');
    bay.hidden = !open;
    keysOf().forEach((key) => key.classList.toggle('set-held', open));
    if (open) syncAll();
  };
  loudnessPanel = set;
  // The circuit boards of this view's modules (VU, LOUDNESS; SCALE is a strip of LOUDNESS with no name) have the key to the panel on SETTINGS.
  st.querySelector('.dbfs-mods')?.removeAttribute('aria-hidden'); // the names in it open the boards from the keyboard
  boardSource({
    root: st,
    of: (moduleElement) => (moduleElement.matches('.dbfs-frame-graph, .dbfs-vu-mod') ? { open: async () => ({
      parts: () => ({ settings: '<button type="button" class="wbs-key pcb-wide" data-lz-panel>CHART SETTINGS</button>' }),
      wire: (root) => root.addEventListener('click', (domEvent) => { if ((domEvent.target as Element).closest('[data-lz-panel]')) { openBoardOf(moduleElement); set(true); } }),
    }) } : null),
  });
  closeKey.addEventListener('click', () => set(false));
  addEventListener('keydown', (domEvent) => { if (domEvent.key === 'Escape' && !bay.hidden) set(false); });
  onShown(st, (on) => { if (!on && !bay.hidden) set(false); });
  // the hold: on any LOUDNESS key (the bar, its drop-up); the click that ends a hold does nothing more
  let timer = 0, held = false;
  document.addEventListener('pointerdown', (domEvent) => {
    const key = (domEvent.target as Element).closest?.(LOUDNESS_HOLD);
    if (!key || domEvent.button > 0) return;
    held = false;
    if (key.matches(LOUDNESS_NAME)) return; // its hold is the circuit board's
    clearTimeout(timer);
    timer = window.setTimeout(() => { held = true; set(!!bay.hidden); }, HOLD_MILLISECONDS);
  }, true);
  const stop = () => clearTimeout(timer);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => document.addEventListener(type, stop, true));
  document.addEventListener('click', (domEvent) => {
    const key = (domEvent.target as Element).closest?.<HTMLElement>(LOUDNESS_HOLD);
    if (key && held) { held = false; domEvent.preventDefault(); domEvent.stopImmediatePropagation(); } else if (key && !key.dataset.view) set(!!bay.hidden);
  }, true);
  document.addEventListener('contextmenu', (domEvent) => { if ((domEvent.target as Element).closest?.(LOUDNESS_HOLD)) domEvent.preventDefault(); }, true);
  return bay;
}

/**
 * Builds the settings racks out of the drawer's cards, once, into #settingsStage (and the modules that live in their
 * own view: INPUTS ▸ BROWSER, LOUDNESS's panel).
 * Why: settings-drawer.ts calls it at start-up, after the TEST MODE key and the Tap faces are in the drawer and before
 * the switcher puts FIND and the close in the FIND module.
 */
export function initialiseSettingsModules(): void {
  const stage = $('settingsStage'), grid = document.querySelector<HTMLElement>('#auxDrawer > .drawer-grid, .drawer-grid');
  if (!stage || !grid || stage.querySelector('.set-bay')) return;
  // the page is a rack stage like the others (rack-ratio.ts fits .meter-unit.routing-unit), its tabs named by card
  // (one rack a tab until the first fit names them by the racks each holds)
  stage.classList.add('meter-unit');
  stage.dataset.rackPageNames = PAGES.join('|');
  const bay = document.createElement('div');
  bay.className = 'wbs-bay set-bay';
  bay.setAttribute('aria-label', 'Settings');
  const away: Record<'INPUTS' | 'LOUDNESS', HTMLElement[]> = { INPUTS: [], LOUDNESS: [] };
  let page: Page | '' = '';
  const put = (moduleElement: HTMLElement, pageName: Page) => {
    moduleElement.dataset.setPage = pageName;
    // (the chart's settings are in LOUDNESS's panel only, not in METERS; user, 2026-12-16)
    if (pageName === 'INPUTS' || pageName === 'LOUDNESS') { moduleElement.dataset.findIn = pageName; away[pageName].push(moduleElement); return; }
    // each card its own rack, named: a tab holds as many whole racks as fit one above the other (rack-ratio.ts groups)
    if (pageName !== page) { moduleElement.dataset.rackBreak = 'rack'; moduleElement.dataset.rackGroup = pageName; moduleElement.dataset.rackGroupName = pageName; page = pageName; }
    bay.append(moduleElement);
  };
  // the modules by tab, each tab's in their own order: a CONSOLE module written after the meters (MEMORY) still stands
  // in the CONSOLE rack, so a tab name comes once (issue #148: CONSOLE | METERS | METERS | CONSOLE)
  const order = (definition: Definition) => { const index = PAGES.indexOf(definition.page as typeof PAGES[number]); return index < 0 ? PAGES.length : index; };
  for (const definition of definitions().map((definition, firstIndex) => [definition, firstIndex] as const).sort(([first, firstIndex], [second, secondIndex]) => order(first) - order(second) || firstIndex - secondIndex).map(([definition]) => definition)) {
    const [moduleElement, body] = shell(definition);
    if (definition.fill(body, moduleElement) === false) continue;
    if (definition.name !== 'FIND') {
      moduleElement.dataset.find = definition.name;
      moduleElement.dataset.findMore = definition.find ?? '';
      if (!moduleElement.title) moduleElement.title = definition.find ? `${definition.name}: ${definition.find}` : definition.name;
      // the settings it holds, each found by its own name (a hit opens the module)
      for (const [name, fill] of definition.also ?? []) {
        const span = document.createElement('span');
        span.className = 'set-find-alias set-hidden';
        span.dataset.find = name;
        span.dataset.findMore = fill;
        span.title = `${name}: ${fill}`;
        moduleElement.append(span);
      }
    }
    put(moduleElement, definition.page);
  }
  stage.append(bay);
  grid.remove();
  const homes = [bay, homeInputs(away.INPUTS), homeLoudness(away.LOUDNESS)].filter((home): home is HTMLElement => !!home);
  let poll = 0, shown = 0;
  for (const home of homes) {
    // a search hit on a setting: the switcher clicks its module (a synthetic click, never the user's own)
    home.addEventListener('click', (domEvent) => {
      const moduleElement = domEvent.target as HTMLElement;
      if (!domEvent.isTrusted && moduleElement.matches?.('.set-mod[data-find], .set-find-alias')) goAndFollow(moduleElement.closest<HTMLElement>('.set-mod')!);
    });
    // paint the faces now, after each change, and while one shows (a saved configuration sets controls without events)
    home.addEventListener('change', () => requestAnimationFrame(syncAll));
    home.addEventListener('input', () => requestAnimationFrame(syncAll));
    let on = false;
    onShown(home, (now) => {
      if (now === on) return;
      on = now;
      shown += now ? 1 : -1;
      if (shown > 0) { syncAll(); poll ||= window.setInterval(syncAll, 500); } else if (poll) { clearInterval(poll); poll = 0; }
    });
  }
  requestAnimationFrame(syncAll);
}
