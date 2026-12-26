/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * METERS AS sACN: the `SACN DMX OUTPUT` key and the settings of the meters' lighting output, sent as SACN (Streaming
 * Architecture for Control Networks, ANSI (American National Standards Institute) E1.31) carrying DMX (Digital Multiplex lighting control).
 *
 * Why: the user (2026-12-19): "in the pod 22, I would like the ability to express this as SACN lighting", "the number
 * of lights as fixtures", "each is a COLOUR", "AND THE DMX gets generated for all the VU meters", "there should be a
 * button for sacn dmx output". Not a module of its own: the key and the settings mount where the meters are set
 * (SETTINGS ▸ METERS, the POD-22's deep settings) and on the Tap page. The Tap does the work
 * (Ward-Beck-Audio-Tap/apps/x-meter-sacn, docs/SACN.md): every segment of every bar meter is one fixture in its colour.
 *
 * Two mounts:
 * - `mountSacnKey(host)`: the `SACN DMX OUTPUT` key alone (square LED push button, lit = sending, the lamp blinks with the
 *   packets) and a red dot-matrix readout of the packets a second (OFF when off). It drives the plugin's
 *   `meter-sacn/enabled` parameter through POST /api/params. Default off.
 * - `mountSacnSettings(host)`: the key, then the rings: UNIVERSE, FIXTURE (`RGB / RGBW / DIMMER`), SCALE (`STD 41 /
 *   EXT 57 / WIDE 16`), LAW (POD-22 / VU (Volume Unit) / PPM (Peak Programme Meter)), UNLIT (0 / 5 / 10 / 25 %),
 *   COLOURS (CLASSIC / MXL (Media eXchange Layer)), `DEST` (MULTICAST / UNICAST: a click on the screen types the
 *   address), NETWORK (the interface the multicast goes out on: SYSTEM or one of the Tap machine's), and the yellow label of the universes in use.
 *
 * Without the Tap the key is dark and disabled, and the readout says NO TAP.
 */
import './meter-sacn.css';
import { dotNameSvg, setDotAlarm, clearDotAlarm, fitDots } from '../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { watch, setEnabled, setSettings, readFlows, sacnState, universesText, interfaceOptions, type SacnFlow, type SacnState } from './sacn-api';

export { watch as watchSacn, type SacnState } from './sacn-api';

/** Escapes text for HTML (HyperText Markup Language) attributes. */
const escapeAttribute = (text: unknown): string => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The HTML of the key and its readout. Why: the Tap page can print it inside its own markup, then call bindSacnKey. */
export function sacnKeyHtml(): string {
  return `<div class="msacn-key" role="group" aria-label="SACN DMX OUTPUT">`
    + `<button type="button" class="wr-ams-btn msacn-btn" aria-pressed="false" disabled title="SACN DMX OUTPUT: every lamp of every meter as a DMX fixture in its colour (sACN, ANSI E1.31)"><span>SACN DMX OUTPUT</span></button>`
    + `<span class="msacn-rate" aria-live="off"></span></div>`;
}

/** Paints a key group from the state. */
function paintKey(group: HTMLElement, state: SacnState | null): void {
  const button = group.querySelector<HTMLButtonElement>('.msacn-btn');
  const readout = group.querySelector<HTMLElement>('.msacn-rate');
  if (!button || !readout) return;
  const on = !!state?.enabled;
  const sending = on && !!state?.running && (state?.packets_per_s ?? 0) > 0;
  button.disabled = !state;
  button.classList.toggle('active', on);
  button.classList.toggle('msacn-blink', sending);
  if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
  if (!state) { setDotAlarm(readout, 'NO TAP: start the Ward-Beck Audio Tap', 8); return; }
  if (state.error) { setDotAlarm(readout, `SACN FAULT: ${state.error}`, 8); return; }
  clearDotAlarm(readout);
  const text = on ? `${state.packets_per_s}/S` : 'OFF';
  if (readout.dataset.dm !== text) {
    readout.dataset.dm = text;
    readout.title = on ? `${state.packets_per_s} packets a second, ${state.sent} sent; ${universesText(state) || 'no universe yet'}` : 'SACN DMX OUTPUT is off';
    readout.innerHTML = dotNameSvg(text, 8, on ? 'green' : 'red');
  }
}

/** Binds a key group printed by sacnKeyHtml inside `root`. Gives the unsubscribe. */
export function bindSacnKey(root: HTMLElement): () => void {
  const group = root.querySelector<HTMLElement>('.msacn-key');
  if (!group) return () => {};
  group.querySelector('.msacn-btn')?.addEventListener('click', () => void setEnabled(!sacnState()?.enabled));
  return watch((state) => paintKey(group, state));
}

/** Mounts the `SACN DMX OUTPUT` key alone into `host`. Gives the unsubscribe. */
export function mountSacnKey(host: HTMLElement): () => void {
  host.innerHTML = sacnKeyHtml();
  return bindSacnKey(host);
}

/** The universes of the ring: 1 … 64, and the current one when it is past them (set through the API (Application Programming Interface) or IS-12). */
const universeOptions = (current: number): StepOpt[] => {
  const universes = Array.from({ length: 64 }, (_, universeIndex) => universeIndex + 1);
  if (!universes.includes(current)) universes.push(current);
  return universes.map((universe) => [String(universe), `UNIVERSE ${universe}`, `the first bar's universe (239.255.${universe >> 8}.${universe & 255})`, ['UNIV', String(universe)]] as const);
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
const TITLES: Record<string, string> = { universe: 'UNIVERSE', mode: 'FIXTURE', scale: 'SCALE', law: 'LAW', unlit: 'UNLIT', colours: 'COLOURS', dest: 'DEST', interface: 'NETWORK' };

/** Gives the ring of a setting. */
const optionsOf = (setting: string, state: SacnState | null): readonly StepOpt[] => (setting === 'universe' ? universeOptions(state?.universe ?? 1)
  : setting === 'interface' ? interfaceOptions(state?.interface ?? '', state?.interfaces ?? []) : RINGS[setting] ?? []);
/** Gives the ring value of a setting now. */
const valueOf = (setting: string, state: SacnState): string => (setting === 'dest' ? (state.dest ? 'unicast' : '') : String((state as unknown as Record<string, unknown>)[setting] ?? ''));

/** How often the flows the meter list can name are read while a settings group is on screen. */
const FLOWS_MILLISECONDS = 5000;

/** The meter list: the METER ring (every born flow, and listed flows that are away), PICK and ALL. */
const meterListHtml = (): string => `<div class="msacn-meters" hidden>`
  + stepHtml('METER', 'meter', 'SACN METER LIST')
  + `<div class="wbs-keys" style="--wbs-keys:2">`
  + `<button type="button" class="wbs-key" data-sacn-pick aria-pressed="false" title="PICK: this meter is in the list that is sent (a new list starts its addresses afresh)">PICK</button>`
  + `<button type="button" class="wbs-key" data-sacn-all aria-pressed="false" title="ALL: every meter is sent (no list)">ALL</button>`
  + `</div></div>`;

/** Binds the meter list inside `root`: the ring's place is the face's own, the list is the Tap's `meters`. Gives the unsubscribe. */
function bindMeterList(root: HTMLElement): () => void {
  const group = root.querySelector<HTMLElement>('.msacn-meters')!;
  const step = group.querySelector<HTMLElement>('.dm-step')!;
  const pickKey = group.querySelector<HTMLButtonElement>('[data-sacn-pick]')!;
  const allKey = group.querySelector<HTMLButtonElement>('[data-sacn-all]')!;
  let flows: SacnFlow[] | null = null;
  let shown = '';
  /** The flows of the ring: the born ones, then the listed ones that are not born now (so they can be taken out). */
  const ringFlows = (state: SacnState | null): SacnFlow[] => {
    const born = flows ?? [];
    const away = (state?.meters ?? []).filter((listed) => !born.some((flow) => flow.flow === listed));
    return [...born, ...away.map((flow) => ({ flow, label: flow, channels: 0 }))];
  };
  const options = (state: SacnState | null): StepOpt[] => ringFlows(state).map((flow) => [flow.flow, flow.label, flow.channels ? `${flow.label}: ${flow.channels} bar(s)` : `${flow.label}: not there now`,
    [fitDots(flow.label.toUpperCase(), 8), state?.meters.includes(flow.flow) ? 'PICKED' : flow.channels ? `${flow.channels} BAR${flow.channels > 1 ? 'S' : ''}` : 'AWAY']] as const);
  const paint = (state: SacnState | null): void => {
    const ring = options(state);
    group.hidden = !state || !flows;
    if (group.hidden || !state) return;
    if (!ring.some(([flow]) => flow === shown)) shown = ring[0]?.[0] ?? '';
    paintStep(step, ring.length ? ring : [['', 'NO METERS', 'no audio flow is born now', ['NO', 'METERS']]], shown, (pick) => ({ 'sacn-val': pick }), !!state.enabled);
    const picked = state.meters.includes(shown);
    const listKeys: [HTMLButtonElement, boolean][] = [[pickKey, picked], [allKey, state.meters.length === 0]];
    for (const [button, lit] of listKeys) {
      button.classList.toggle('active', lit);
      button.setAttribute('aria-pressed', String(lit));
    }
    pickKey.disabled = !shown;
  };
  group.addEventListener('click', (clickEvent) => {
    // the METER ring is not a setting: its clicks stay here
    clickEvent.stopPropagation();
    const state = sacnState();
    if (!state) return;
    if (stepScreenClick(clickEvent, () => options(state), (_step, pick) => ({ 'sacn-val': pick }))) return;
    const target = (clickEvent.target as Element).closest<HTMLButtonElement>('button');
    if (!target || target.disabled) return;
    if (target === allKey) void setSettings({ meters: [] });
    else if (target === pickKey) void setSettings({ meters: state.meters.includes(shown) ? state.meters.filter((flow) => flow !== shown) : [...state.meters, shown] });
    else if (target.dataset.sacnVal !== undefined) { shown = target.dataset.sacnVal; paint(state); }
  });
  const read = (): void => { void readFlows().then((answer) => { flows = answer; paint(sacnState()); }); };
  read();
  const timer = window.setInterval(() => { if (group.isConnected) read(); }, FLOWS_MILLISECONDS);
  const off = watch(paint);
  return () => { clearInterval(timer); off(); };
}

/** Asks for the unicast address on the dot keyboard, then sets it. */
function askAddress(state: SacnState | null): void {
  openDotKeyboard({
    title: 'SACN UNICAST ADDRESS', value: state?.dest ?? '', max: 15,
    done: (typed) => void setSettings({ dest: typed.trim() }),
  });
}

/** Mounts the whole sACN settings group (the key and the rings) into `host`. Gives the unsubscribe. */
export function mountSacnSettings(host: HTMLElement): () => void {
  host.innerHTML = `<div class="msacn" aria-label="METERS sACN">`
    + `<span class="msacn-label" title="the universes in use"></span>`
    + sacnKeyHtml()
    + Object.keys(TITLES).map((setting) => stepHtml(TITLES[setting]!, setting, `SACN ${TITLES[setting]}`)).join('')
    + meterListHtml()
    + `</div>`;
  const root = host.querySelector<HTMLElement>('.msacn')!;
  const offKey = bindSacnKey(root);
  const offMeters = bindMeterList(root);
  root.addEventListener('click', (clickEvent) => {
    const state = sacnState();
    if (stepScreenClick(clickEvent, (step) => optionsOf(step.dataset.step ?? '', state), (_step, pick) => ({ 'sacn-val': pick }))) return;
    const screen = (clickEvent.target as Element).closest('.dm-step[data-step="dest"] .dm-step-scr');
    if (screen && state?.dest) { askAddress(state); return; }
    const arrowKey = (clickEvent.target as Element).closest<HTMLButtonElement>('[data-step-dir]');
    const step = arrowKey?.closest<HTMLElement>('.dm-step');
    if (!arrowKey || !step || arrowKey.disabled) return;
    const key = step.dataset.step ?? '', pick = arrowKey.dataset.sacnVal ?? '';
    if (key === 'dest') { if (pick) askAddress(state); else void setSettings({ dest: '' }); return; }
    const numeric = key === 'universe' || key === 'unlit';
    void setSettings({ [key]: numeric ? Number(pick) : pick });
  });
  const off = watch((state) => {
    const label = root.querySelector<HTMLElement>('.msacn-label')!;
    const universes = universesText(state) || (state ? 'NO BARS' : '');
    if (label.dataset.dm !== universes) { label.dataset.dm = universes; label.innerHTML = dotNameSvg(universes.slice(0, 8), 8, 'yellow'); label.title = state ? `${state.map.bars.length} bars of ${state.map.fixtures_per_bar ?? 0} fixtures; ${state.map.unpatched.length} not patched` : ''; }
    root.classList.toggle('wbs-dim', !state?.enabled);
    root.querySelectorAll<HTMLElement>(':scope > .dm-step').forEach((step) => {
      const setting = step.dataset.step ?? '';
      paintStep(step, optionsOf(setting, state), state ? valueOf(setting, state) : '', (pick) => ({ 'sacn-val': pick }), !!state?.enabled);
      step.querySelectorAll<HTMLButtonElement>('[data-step-dir]').forEach((button) => { button.disabled = !state; });
      // an Audio Tap without the choice of interface has no NETWORK ring
      if (setting === 'interface') step.hidden = !!state && state.interface === undefined;
      if (setting === 'dest' && state?.dest) step.querySelector('.dm-step-scr')?.setAttribute('title', `UNICAST ${escapeAttribute(state.dest)}: click to change`);
    });
  });
  return () => { off(); offKey(); offMeters(); };
}

/**
 * Mounts the sACN face for the Tap page: one module (specification top right, E1.31, as the NMOS (Networked Media Open
 * Specifications) faces carry theirs) with the `SACN DMX OUTPUT` key and the settings. Not a WBS (Ward-Beck Systems) model: the meters' output is a setting, not a module (user,
 * 2026-12-19: "the tap should talk about this", "there should be a button for sacn dmx output"). Gives the unsubscribe.
 */
export function mountSacnTapFace(host: HTMLElement): () => void {
  host.innerHTML = `<section class="wbs-mod msacn-mod" data-rack-units="2" style="--rack-units:2" aria-label="METERS sACN" title="METERS AS sACN: every lamp of every meter a DMX fixture in its colour (ANSI E1.31, UDP 5568)">`
    + `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>E1.31</span></div>`
    + `<div class="msacn-body"></div><div class="wbs-mod-does">METERS sACN</div></section>`;
  return mountSacnSettings(host.querySelector<HTMLElement>('.msacn-body')!);
}

/**
 * Mounts the OUTPUT of the POD-22 (the POD (Ward-Beck POD console) with 22 channels) on its circuit board (hold the model number): the POD-22 exports DMX through the Tap's
 * sACN plugin (user, 2026-12-19, with the board on screen: "this is where the POD 22 should export DMX", "via the SACN
 * tap").
 *
 * - `out`: the board's OUT section (`.pcb-out`). Its red screen reads NO OUTPUT while off, and `SACN U<first>-<last>`
 *   over the packets a second while on (green); the `SACN DMX OUTPUT` key is under it. The board's own state screen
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
  const firstLine = box.querySelector<HTMLElement>('.msacn-pcb-l1')!, secondLine = box.querySelector<HTMLElement>('.msacn-pcb-l2')!;
  const row = (line: HTMLElement, text: string, colour: 'red' | 'green') => { const shown = `${text}|${colour}`; if (line.dataset.dm !== shown) { line.dataset.dm = shown; line.innerHTML = text ? dotNameSvg(text, 10, colour) : ''; } };
  const path = circuit?.querySelector<HTMLElement>('.pcb-path') ?? null;
  const offWatch = watch((state) => {
    const on = !!state?.enabled;
    // the second line names the key under it (its own legend is put away on the narrow board)
    if (!state) { row(firstLine, 'NO TAP', 'red'); row(secondLine, 'SACN DMX', 'red'); }
    else if (!on) { row(firstLine, 'NO OUTPUT', 'red'); row(secondLine, 'SACN DMX', 'red'); }
    else { row(firstLine, `SACN ${universesText(state) || 'U-'}`.slice(0, 10), 'green'); row(secondLine, state.error ? 'FAULT' : `${state.packets_per_s}/S`, state.error ? 'red' : 'green'); }
    box.title = state?.error ? `sACN: ${state.error}` : on ? `sACN DMX: ${state!.map.bars.length} bars, ${state!.packets_per_s} packets a second` : 'The POD-22 sends DMX through the Tap when SACN DMX OUTPUT is lit';
    if (!path) return;
    let end = path.querySelector<HTMLElement>('.msacn-pcb-end');
    if (on && !end) {
      end = document.createElement('li');
      end.className = 'pcb-end msacn-pcb-end lit';
      end.textContent = 'sACN';
      path.append(end);
    } else if (!on && end) end.remove();
    if (end && state) end.title = `OUT: sACN DMX, ${universesText(state)} (ANSI E1.31, UDP 5568)`;
  });
  return () => {
    offWatch(); offKey();
    box.remove();
    out.classList.remove('msacn-pcb-out');
    path?.querySelector('.msacn-pcb-end')?.remove();
  };
}
