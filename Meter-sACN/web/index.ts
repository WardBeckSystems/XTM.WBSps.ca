/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * METERS AS sACN: the SACN DMX OUTPUT key and the settings of the meters' lighting output.
 *
 * Why: the user (2026-12-19): "in the pod 22, I would like the ability to express this as SACN lighting", "the number
 * of lights as fixtures", "each is a COLOUR", "AND THE DMX gets generated for all the VU meters", "there should be a
 * button for sacn dmx output". Not a module of its own: the key and the settings mount where the meters are set
 * (SETTINGS ▸ METERS, the POD-22's deep settings) and on the Tap page. The Tap does the work
 * (Ward-Beck-Audio-Tap/apps/x-meter-sacn, docs/SACN.md): every segment of every bar meter is one fixture in its colour.
 *
 * Two mounts:
 * - `mountSacnKey(el)`: the SACN DMX OUTPUT key alone (square LED push button, lit = sending, the lamp blinks with the
 *   packets) and a red dot-matrix readout of the packets a second (OFF when off). It drives the plugin's
 *   `meter-sacn/enabled` parameter through POST /api/params. Default off.
 * - `mountSacnSettings(el)`: the key, then the rings: UNIVERSE, FIXTURE (RGB / RGBW / DIMMER), SCALE (STD 41 / EXT 57
 *   / WIDE 16), LAW (POD-22 / VU / PPM), UNLIT (0 / 5 / 10 / 25 %), COLOURS (CLASSIC / MXL), DEST (MULTICAST /
 *   UNICAST: a click on the screen types the address), and the yellow label of the universes in use.
 *
 * Without the Tap the key is dark and disabled, and the readout says NO TAP.
 */
import './meter-sacn.css';
import { dotNameSvg, setDotAlarm, clearDotAlarm } from '../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { watch, setEnabled, setSettings, sacnState, universesText, type SacnState } from './sacn-api';

export { watch as watchSacn, type SacnState } from './sacn-api';

/** Escapes text for HTML attributes. */
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The HTML of the key and its readout. Why: the Tap page can print it inside its own markup, then call bindSacnKey. */
export function sacnKeyHtml(): string {
  return `<div class="msacn-key" role="group" aria-label="SACN DMX OUTPUT">`
    + `<button type="button" class="wr-ams-btn msacn-btn" aria-pressed="false" disabled title="SACN DMX OUTPUT: every lamp of every meter as a DMX fixture in its colour (sACN, ANSI E1.31)"><span>SACN DMX OUTPUT</span></button>`
    + `<span class="msacn-rate" aria-live="off"></span></div>`;
}

/** Paints a key group from the state. */
function paintKey(g: HTMLElement, s: SacnState | null): void {
  const b = g.querySelector<HTMLButtonElement>('.msacn-btn');
  const r = g.querySelector<HTMLElement>('.msacn-rate');
  if (!b || !r) return;
  const on = !!s?.enabled;
  const sending = on && !!s?.running && (s?.packets_per_s ?? 0) > 0;
  b.disabled = !s;
  b.classList.toggle('active', on);
  b.classList.toggle('msacn-blink', sending);
  if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
  if (!s) { setDotAlarm(r, 'NO TAP: start the Ward-Beck Audio Tap', 8); return; }
  if (s.error) { setDotAlarm(r, `SACN FAULT: ${s.error}`, 8); return; }
  clearDotAlarm(r);
  const text = on ? `${s.packets_per_s}/S` : 'OFF';
  if (r.dataset.dm !== text) {
    r.dataset.dm = text;
    r.title = on ? `${s.packets_per_s} packets a second, ${s.sent} sent; ${universesText(s) || 'no universe yet'}` : 'SACN DMX OUTPUT is off';
    r.innerHTML = dotNameSvg(text, 8, on ? 'green' : 'red');
  }
}

/** Binds a key group printed by sacnKeyHtml inside `root`. Gives the unsubscribe. */
export function bindSacnKey(root: HTMLElement): () => void {
  const g = root.querySelector<HTMLElement>('.msacn-key');
  if (!g) return () => {};
  g.querySelector('.msacn-btn')?.addEventListener('click', () => void setEnabled(!sacnState()?.enabled));
  return watch((s) => paintKey(g, s));
}

/** Mounts the SACN DMX OUTPUT key alone into `el`. Gives the unsubscribe. */
export function mountSacnKey(el: HTMLElement): () => void {
  el.innerHTML = sacnKeyHtml();
  return bindSacnKey(el);
}

/** The universes of the ring: 1 … 64, and the current one when it is past them (set through the API or IS-12). */
const uniOpts = (cur: number): StepOpt[] => {
  const n = Array.from({ length: 64 }, (_, i) => i + 1);
  if (!n.includes(cur)) n.push(cur);
  return n.map((u) => [String(u), `UNIVERSE ${u}`, `the first bar's universe (239.255.${u >> 8}.${u & 255})`, ['UNIV', String(u)]] as const);
};
/** The other rings: setting → its states. */
const RINGS: Record<string, readonly StepOpt[]> = {
  mode: [['RGB', 'RGB', '3 channels a fixture: red, green, blue', ['FIXTURE', 'RGB']], ['RGBW', 'RGBW', '4 channels: the white is the grey part', ['FIXTURE', 'RGBW']], ['DIMMER', 'DIMMER', '1 channel: the lamp level only', ['FIXTURE', 'DIMMER']]],
  scale: [['STD', 'STD 41', 'the POD-22 / micro POD-22: 41 fixtures a bar', ['SCALE', 'STD 41']], ['EXT', 'EXT 57', 'the extended range: 57 a bar', ['SCALE', 'EXT 57']], ['WIDE', 'WIDE 16', 'the 5.1 strip bars: 16 a bar', ['SCALE', 'WIDE 16']]],
  law: [['POD-22', 'POD-22', 'RMS bar, PPM hold dot, PK', ['LAW', 'POD-22']], ['VU', 'VU', 'a needle VU as a bar: 300 ms, no dot', ['LAW', 'VU']], ['PPM', 'PPM', 'peak bar, Type II fall', ['LAW', 'PPM']]],
  unlit: [['0', 'UNLIT 0 %', 'unlit lamps black', ['UNLIT', '0 %']], ['5', 'UNLIT 5 %', '', ['UNLIT', '5 %']], ['10', 'UNLIT 10 %', '', ['UNLIT', '10 %']], ['25', 'UNLIT 25 %', '', ['UNLIT', '25 %']]],
  colours: [['CLASSIC', 'CLASSIC', 'green, amber, orange, red', ['COLOURS', 'CLASSIC']], ['MXL', 'MXL', 'blue for green, purple for yellow', ['COLOURS', 'MXL']]],
  dest: [['', 'MULTICAST', '239.255.hi.lo : 5568, one group a universe', ['DEST', 'MCAST']], ['unicast', 'UNICAST', 'one address: click the screen to type it', ['DEST', 'UNICAST']]],
};
/** The titles of the rings. */
const TITLES: Record<string, string> = { universe: 'UNIVERSE', mode: 'FIXTURE', scale: 'SCALE', law: 'LAW', unlit: 'UNLIT', colours: 'COLOURS', dest: 'DEST' };

/** Gives the ring of a setting. */
const optsOf = (k: string, s: SacnState | null): readonly StepOpt[] => (k === 'universe' ? uniOpts(s?.universe ?? 1) : RINGS[k] ?? []);
/** Gives the ring value of a setting now. */
const valOf = (k: string, s: SacnState): string => (k === 'dest' ? (s.dest ? 'unicast' : '') : String((s as unknown as Record<string, unknown>)[k] ?? ''));

/** Asks for the unicast address on the dot keyboard, then sets it. */
function askAddress(s: SacnState | null): void {
  openDotKeyboard({
    title: 'SACN UNICAST ADDRESS', value: s?.dest ?? '', max: 15,
    done: (v) => void setSettings({ dest: v.trim() }),
  });
}

/** Mounts the whole sACN settings group (the key and the rings) into `el`. Gives the unsubscribe. */
export function mountSacnSettings(el: HTMLElement): () => void {
  el.innerHTML = `<div class="msacn" aria-label="METERS sACN">`
    + `<span class="msacn-label" title="the universes in use"></span>`
    + sacnKeyHtml()
    + Object.keys(TITLES).map((k) => stepHtml(TITLES[k]!, k, `SACN ${TITLES[k]}`)).join('')
    + `</div>`;
  const root = el.querySelector<HTMLElement>('.msacn')!;
  const offKey = bindSacnKey(root);
  root.addEventListener('click', (e) => {
    const s = sacnState();
    if (stepScreenClick(e, (g) => optsOf(g.dataset.step ?? '', s), (_g, v) => ({ 'sacn-val': v }))) return;
    const scr = (e.target as Element).closest('.dm-step[data-step="dest"] .dm-step-scr');
    if (scr && s?.dest) { askAddress(s); return; }
    const k = (e.target as Element).closest<HTMLButtonElement>('[data-step-dir]');
    const g = k?.closest<HTMLElement>('.dm-step');
    if (!k || !g || k.disabled) return;
    const key = g.dataset.step ?? '', v = k.dataset.sacnVal ?? '';
    if (key === 'dest') { if (v) askAddress(s); else void setSettings({ dest: '' }); return; }
    const num = key === 'universe' || key === 'unlit';
    void setSettings({ [key]: num ? Number(v) : v });
  });
  const off = watch((s) => {
    const label = root.querySelector<HTMLElement>('.msacn-label')!;
    const u = universesText(s) || (s ? 'NO BARS' : '');
    if (label.dataset.dm !== u) { label.dataset.dm = u; label.innerHTML = dotNameSvg(u.slice(0, 8), 8, 'yellow'); label.title = s ? `${s.map.bars.length} bars of ${s.map.fixtures_per_bar ?? 0} fixtures; ${s.map.unpatched.length} not patched` : ''; }
    root.classList.toggle('wbs-dim', !s?.enabled);
    root.querySelectorAll<HTMLElement>('.dm-step').forEach((g) => {
      const k = g.dataset.step ?? '';
      paintStep(g, optsOf(k, s), s ? valOf(k, s) : '', (v) => ({ 'sacn-val': v }), !!s?.enabled);
      g.querySelectorAll<HTMLButtonElement>('[data-step-dir]').forEach((b) => { b.disabled = !s; });
      if (k === 'dest' && s?.dest) g.querySelector('.dm-step-scr')?.setAttribute('title', `UNICAST ${esc(s.dest)}: click to change`);
    });
  });
  return () => { off(); offKey(); };
}

/**
 * Mounts the sACN face for the Tap page: one module (spec top right, E1.31, as the NMOS faces carry theirs) with the
 * SACN DMX OUTPUT key and the settings. Not a WBS model: the meters' output is a setting, not a module (user,
 * 2026-12-19: "the tap should talk about this", "there should be a button for sacn dmx output"). Gives the unsubscribe.
 */
export function mountSacnTapFace(el: HTMLElement): () => void {
  el.innerHTML = `<section class="wbs-mod msacn-mod" aria-label="METERS sACN" title="METERS AS sACN: every lamp of every meter a DMX fixture in its colour (ANSI E1.31, UDP 5568)">`
    + `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>E1.31</span></div>`
    + `<div class="msacn-body"></div><div class="wbs-mod-does">METERS sACN</div></section>`;
  return mountSacnSettings(el.querySelector<HTMLElement>('.msacn-body')!);
}

/**
 * Mounts the POD-22's OUTPUT on its circuit board (hold the model number): the POD-22 exports DMX through the Tap's
 * sACN plugin (user, 2026-12-19, with the board on screen: "this is where the POD 22 should export DMX", "via the SACN
 * tap").
 *
 * - `out`: the board's OUT section (`.pcb-out`). Its red screen reads NO OUTPUT while off, and SACN U<first>-<last>
 *   over the packets a second while on (green); the SACN DMX OUTPUT key is under it. The board's own state screen
 *   and bars are put away there (one screen says it, not two).
 * - `circuit`: the board's CIRCUIT section (`.pcb-circuit`). While on, its signal path ends in an OUT arrow to an
 *   "sACN" end (the universes in its title).
 *
 * Gives the unsubscribe (the board calls it on close): it takes everything out again.
 */
export function mountPod22SacnOut(out: HTMLElement, circuit?: HTMLElement | null): () => void {
  const box = document.createElement('div');
  box.className = 'msacn-pcb';
  box.innerHTML = `<span class="msacn-pcb-scr" role="status"><span class="msacn-pcb-l1"></span><span class="msacn-pcb-l2"></span></span>${sacnKeyHtml()}`;
  out.classList.add('msacn-pcb-out');
  (out.querySelector('.pcb-meter') ?? out).after(box);
  const offKey = bindSacnKey(box);
  const l1 = box.querySelector<HTMLElement>('.msacn-pcb-l1')!, l2 = box.querySelector<HTMLElement>('.msacn-pcb-l2')!;
  const row = (el: HTMLElement, t: string, c: 'red' | 'green') => { const k = `${t}|${c}`; if (el.dataset.dm !== k) { el.dataset.dm = k; el.innerHTML = t ? dotNameSvg(t, 10, c) : ''; } };
  const path = circuit?.querySelector<HTMLElement>('.pcb-path') ?? null;
  const offWatch = watch((s) => {
    const on = !!s?.enabled;
    // the second line names the key under it (its own legend is put away on the narrow board)
    if (!s) { row(l1, 'NO TAP', 'red'); row(l2, 'SACN DMX', 'red'); }
    else if (!on) { row(l1, 'NO OUTPUT', 'red'); row(l2, 'SACN DMX', 'red'); }
    else { row(l1, `SACN ${universesText(s) || 'U-'}`.slice(0, 10), 'green'); row(l2, s.error ? 'FAULT' : `${s.packets_per_s}/S`, s.error ? 'red' : 'green'); }
    box.title = s?.error ? `sACN: ${s.error}` : on ? `sACN DMX: ${s!.map.bars.length} bars, ${s!.packets_per_s} packets a second` : 'The POD-22 sends DMX through the Tap when SACN DMX OUTPUT is lit';
    if (!path) return;
    let end = path.querySelector<HTMLElement>('.msacn-pcb-end');
    if (on && !end) {
      end = document.createElement('li');
      end.className = 'pcb-end msacn-pcb-end lit';
      end.textContent = 'sACN';
      path.append(end);
    } else if (!on && end) end.remove();
    if (end && s) end.title = `OUT: sACN DMX, ${universesText(s)} (ANSI E1.31, UDP 5568)`;
  });
  return () => {
    offWatch(); offKey();
    box.remove();
    out.classList.remove('msacn-pcb-out');
    path?.querySelector('.msacn-pcb-end')?.remove();
  };
}
