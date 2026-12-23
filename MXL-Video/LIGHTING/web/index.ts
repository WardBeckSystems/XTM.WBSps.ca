/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LIGHTING bucket of the MXL VIDEO set (XTM#206, umbrella #185): the studio rig, by scene and cue.
 *
 * Why: XTM#206 ("The studio rig, by scene and cue"), from SPOG's lighting editor, control only (no picture, no rig
 * plan): keys, rings, faders, lamps and dot-matrix screens. The Tap plugin is Ward-Beck-Audio-Tap/apps/x-lighting
 * (/api/lighting), sent as sACN through the same sender as the meters (utils/sacn).
 *
 *   X780 LIGHT SCENES   the SCENE ring (the armed cue), CUE GO / CUE BACK, the FADE ring, the LIVE screen, MASTER fader
 *   X781 LIGHT CHANNELS one per floor (2 wide): the floor's name on a yellow screen (click: rename), KEY FILL BACK SET faders,
 *                       each with its colour temperature knob (3200 to 5600 K, sent when SLOTS is DIM+CCT)
 *   X782 sACN OUT       SACN DMX OUTPUT (the lighting's own), UNIVERSE, SLOTS (DIM / DIM+CCT), PRIORITY rings
 *
 * Every control is an IS-12 parameter of the plugin (lighting/…); GO and BACK are actions. Nothing is sent until
 * SACN DMX OUTPUT is lit. Without the Tap the controls are disabled and the LIVE screen says NO TAP.
 */
import './lighting.css';
import { tapBase } from '../../../src/core/tap-base';
import { dotNameSvg, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { PG_CAP, installPgDefs } from '../../../src/modules/pg-fader';
import { shownEvery } from '../../../src/modules/visible-loop';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefs } from '../../../src/modules/insert-panel';

/** The bucket: its key in the MXL VIDEO set. */
export const bucket = { id: 'lighting', title: 'LIGHTING', order: 140 };

/** GET /api/lighting (apps/x-lighting/src/lib.rs). */
interface Chan { name: string; level: number; cct: number; kelvin: number; out: number }
interface LightState {
  enabled: boolean; universe: number; address: number; footprint: string; priority: number; dest: string;
  running: boolean; sent: number; packets_per_s: number; error: string;
  floors: { name: string; channels: Chan[] }[]; scenes: { name: string; levels: number[] }[];
  live: number | null; armed: number; armed_name: string | null; live_name: string | null; fade_s: number; master: number; fading: boolean;
}

/** The colour temperature knob: kelvin, in the Tap's range (apps/x-lighting `desk::kelvin`). */
const KELVIN: KnobRange = { min: 3200, max: 5600, step: 100 };
/** The knob and its readout under one fader. */
const kelvinKnob = (floor: number, channel: number, name: string): string =>
  `<span class="ir-knob lx-kelvin" data-lx-kelvin="${floor}/${channel}" tabindex="0" role="slider" aria-valuemin="3200" aria-valuemax="5600" aria-label="floor ${floor + 1} ${name} colour temperature" title="${name} colour temperature (K), sent when SLOTS is DIM+CCT"></span><span class="lx-kelvin-screen" data-lx-kelvin-screen="${floor}/${channel}"></span>`;

const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const CH_NAMES = ['KEY', 'FILL', 'BACK', 'SET'];
const FADES: StepOpt[] = [0, 1, 2, 3, 5, 10].map((s) => [String(s), `FADE ${s} s`, s ? `GO and BACK fade in ${s} s` : 'GO and BACK cut', ['FADE', s ? `${s} S` : 'CUT']] as const);
const SLOTS: StepOpt[] = [['DIM', 'DIM', '1 slot a channel: intensity', ['SLOTS', 'DIM']], ['DIM+CCT', 'DIM+CCT', '2 slots: intensity, colour temperature', ['SLOTS', 'DIM+CCT']]];
const PRIOS: StepOpt[] = [50, 100, 150, 200].map((p) => [String(p), `PRIORITY ${p}`, 'sACN priority (the highest source wins a universe)', ['PRIORITY', String(p)]] as const);
const unis = (cur: number): StepOpt[] => {
  const n = Array.from({ length: 64 }, (_, i) => 100 + i + 1);
  if (!n.includes(cur)) n.unshift(cur);
  return n.map((u) => [String(u), `UNIVERSE ${u}`, 'the first floor\'s universe; each next floor one more', ['UNIV', String(u)]] as const);
};

/** The top of a module: brand by theme, model no. */
const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A P&G fader: its label above, the slot, the cap and the range. */
const fader = (label: string, attrs: string, aria: string, below = ''): string =>
  `<div class="lx-fdr"><span class="lx-fdr-name">${label}</span><div class="pgf lx-pgf" style="--pos:0"><i class="pgf-slot" aria-hidden="true"></i>${PG_CAP}`
  + `<input type="range" class="pgf-range" min="0" max="1" step="0.001" value="0" ${attrs} aria-label="${esc(aria)}" disabled></div>${below}</div>`;
/** A square LED push button (DESIGN.md §10), legend above. */
const ledKey = (legend: string, attrs: string, title: string, preset = false): string =>
  `<button type="button" class="wr-ams-btn${preset ? ' wr-ams-preset' : ''} lx-key" ${attrs} aria-pressed="false" title="${esc(title)}" disabled><span>${legend}</span></button>`;

/** The bucket's view. */
class LightingBucket {
  private st: LightState | null = null;
  private floors = -1;
  /** the time of the last fader move (the poll does not move a fader under a finger) */
  private touched = 0;
  private pend = new Map<string, number>();
  private sendT = 0;

  constructor(private el: HTMLElement) {
    installPgDefs();
    installKnobDefs();
    el.addEventListener('pointerdown', (pointerEvent) => this.turnKelvin(pointerEvent));
    el.addEventListener('wheel', (wheelEvent) => this.wheelKelvin(wheelEvent), { passive: false });
    el.addEventListener('keydown', (keyEvent) => this.keyKelvin(keyEvent));
    el.addEventListener('click', (e) => this.click(e));
    el.addEventListener('input', (e) => this.input(e));
    el.addEventListener('dblclick', (e) => this.rename(e));
    shownEvery(el, 500, () => void this.read());
    void this.read();
  }

  private async read(): Promise<void> {
    try {
      const r = await fetch(`${tapBase()}/api/lighting`, { cache: 'no-store' });
      this.st = r.ok ? ((await r.json()) as LightState) : null;
    } catch { this.st = null; }
    this.paint();
  }

  private async post(body: Record<string, unknown>): Promise<void> {
    try {
      const r = await fetch(`${tapBase()}/api/lighting`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) this.st = (await r.json()) as LightState;
    } catch { this.st = null; }
    this.paint();
  }

  /** Draws the modules (again when the number of floors changes). */
  private build(n: number): void {
    this.floors = n;
    const floorMods = Array.from({ length: n }, (_, f) => `<section class="wbs-mod lx-mod lx-chan" data-rack-units="2" style="--rack-units:2" data-floor="${f}" aria-label="X781 LIGHT CHANNELS ${f + 1}" title="X781: KEY, FILL, BACK and SET of one floor">
      ${top('X781')}
      <span class="lx-floor" role="button" tabindex="0" data-lx-rename="${f}" title="the floor (double-click: rename)"></span>
      <div class="wbs-mod-grp lx-fdrs" data-title="CHANNELS">${CH_NAMES.map((c, k) => fader(c, `data-lx-floor="${f}" data-lx-ch="${k}"`, `floor ${f + 1} ${c}`, kelvinKnob(f, k, c))).join('')}</div>
      <div class="wbs-mod-does">LIGHT CHANNELS</div></section>`).join('');
    this.el.innerHTML = `<div class="wbs-bay lx-bay">
      <section class="wbs-mod lx-mod lx-scenes" data-rack-units="2" style="--rack-units:2" aria-label="X780 LIGHT SCENES" title="X780: the scenes and the cue stack of the rig">
        ${top('X780')}
        <span class="lx-live" title="the live cue"></span>
        ${stepHtml('SCENE', 'armed', 'SCENE: the next cue', true)}
        <div class="wbs-mod-grp" data-title="CUE"><div class="wr-ams-btns lx-cues">${ledKey('BACK', 'data-lx-act="back"', 'CUE BACK: fade to the cue before the live one')}${ledKey('GO', 'data-lx-act="go"', 'CUE GO: fade to the armed scene', true)}</div></div>
        ${stepHtml('FADE', 'fade', 'FADE time', true)}
        <div class="wbs-mod-grp lx-fdrs" data-title="MASTER">${fader('MASTER', 'data-lx-master="1"', 'lighting master')}</div>
        <div class="wbs-mod-does">LIGHT SCENES</div></section>
      ${floorMods}
      <section class="wbs-mod lx-mod lx-out" aria-label="X782 sACN OUT" title="X782: the lighting's sACN output (ANSI E1.31, UDP 5568)">
        ${top('X782')}
        <span class="lx-unis" title="the universes in use"></span>
        <div class="wbs-mod-grp" data-title="OUTPUT"><div class="wr-ams-btns">${ledKey('SACN DMX OUTPUT', 'data-lx-act="enable"', 'SACN DMX OUTPUT: send the rig as sACN (off: nothing is sent)')}</div><span class="lx-rate"></span></div>
        ${stepHtml('UNIVERSE', 'universe', 'UNIVERSE of the first floor')}
        ${stepHtml('SLOTS', 'footprint', 'SLOTS a channel', true)}
        ${stepHtml('PRIORITY', 'priority', 'sACN PRIORITY', true)}
        <div class="wbs-mod-does">sACN OUT</div></section>
    </div>`;
  }

  private optsOf(k: string): readonly StepOpt[] {
    const s = this.st;
    if (k === 'armed') return (s?.scenes ?? []).map((x, i) => [String(i), x.name, `cue ${i + 1}: ${x.name}`, ['NEXT', x.name.slice(0, 8)]] as const);
    if (k === 'fade') return FADES;
    if (k === 'universe') return unis(s?.universe ?? 101);
    if (k === 'footprint') return SLOTS;
    if (k === 'priority') return PRIOS;
    return [];
  }

  private valOf(k: string): string {
    const s = this.st;
    if (!s) return '';
    return k === 'armed' ? String(s.armed) : k === 'fade' ? String(s.fade_s) : k === 'universe' ? String(s.universe) : k === 'footprint' ? s.footprint : String(s.priority);
  }

  private paint(): void {
    const s = this.st;
    const n = s?.floors.length ?? 2;
    if (n !== this.floors) this.build(n);
    const on = !!s;
    this.el.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input').forEach((b) => { b.disabled = !on; });
    // LIVE: the live cue (green while it fades in), else a fault
    const live = this.el.querySelector<HTMLElement>('.lx-live');
    if (live) {
      if (!s) setDotAlarm(live, 'NO TAP: start the Ward-Beck Audio Tap', 8);
      else {
        clearDotAlarm(live);
        const t = (s.live_name ?? 'MANUAL').slice(0, 8);
        const key = `${t}|${s.fading}`;
        if (live.dataset.dm !== key) { live.dataset.dm = key; live.innerHTML = dotNameSvg(t, 8, s.fading ? 'green' : 'red'); }
      }
    }
    this.el.querySelectorAll<HTMLElement>('.dm-step').forEach((g) => {
      const k = g.dataset.step ?? '';
      const stepOptions = this.optsOf(k);
      // no scenes yet (no Tap): nothing to step through, and the ring's next and back would read an empty list
      if (!stepOptions.length) return;
      paintStep(g, stepOptions, this.valOf(k), (v) => ({ 'lx-val': v }), k === 'armed' ? false : !!s?.enabled);
    });
    const fresh = performance.now() - this.touched > 800;
    if (s && fresh) {
      s.floors.forEach((f, i) => {
        const fl = this.el.querySelector<HTMLElement>(`.lx-chan[data-floor="${i}"]`);
        const nm = fl?.querySelector<HTMLElement>('.lx-floor');
        if (nm && nm.dataset.dm !== f.name) { nm.dataset.dm = f.name; nm.innerHTML = dotNameSvg(f.name.slice(0, 8), 8, 'yellow'); }
        f.channels.forEach((channel, channelIndex) => this.drawKelvin(fl?.querySelector<HTMLElement>(`[data-lx-kelvin="${i}/${channelIndex}"]`), channel.kelvin));
        f.channels.forEach((c, k) => this.setFader(fl?.querySelector<HTMLInputElement>(`[data-lx-ch="${k}"]`), c.level, `${f.name} ${c.name} ${Math.round(c.level * 100)} % · ${c.kelvin} K`));
      });
      this.setFader(this.el.querySelector<HTMLInputElement>('[data-lx-master]'), s.master, `MASTER ${Math.round(s.master * 100)} %`);
    }
    // the keys: GO lit while a fade runs; SACN DMX OUTPUT lit while on, blinking while it sends
    const act = (a: string) => this.el.querySelector<HTMLButtonElement>(`[data-lx-act="${a}"]`);
    const lamp = (b: HTMLButtonElement | null, lit: boolean) => { if (!b) return; b.classList.toggle('active', lit); b.setAttribute('aria-pressed', String(lit)); };
    lamp(act('go'), !!s?.fading);
    lamp(act('back'), false);
    const en = act('enable');
    lamp(en, !!s?.enabled);
    en?.classList.toggle('lx-blink', !!s?.enabled && (s?.packets_per_s ?? 0) > 0);
    const rate = this.el.querySelector<HTMLElement>('.lx-rate');
    if (rate) {
      if (s?.error) setDotAlarm(rate, `SACN FAULT: ${s.error}`, 8);
      else {
        clearDotAlarm(rate);
        const t = s?.enabled ? `${s.packets_per_s}/S` : 'OFF';
        if (rate.dataset.dm !== t) { rate.dataset.dm = t; rate.innerHTML = dotNameSvg(t, 8, s?.enabled ? 'green' : 'red'); }
      }
    }
    const u = this.el.querySelector<HTMLElement>('.lx-unis');
    if (u && s) {
      const t = s.floors.length > 1 ? `U${s.universe}-${s.universe + s.floors.length - 1}` : `U${s.universe}`;
      if (u.dataset.dm !== t) { u.dataset.dm = t; u.innerHTML = dotNameSvg(t, 8, 'yellow'); }
    }
  }

  private setFader(r: HTMLInputElement | null | undefined, v: number, title: string): void {
    if (!r) return;
    const s = v.toFixed(3);
    if (r.value !== s) r.value = s;
    r.title = title;
    (r.closest('.pgf') as HTMLElement | null)?.style.setProperty('--pos', s);
  }

  private click(e: Event): void {
    if (stepScreenClick(e, (g) => this.optsOf(g.dataset.step ?? ''), (_g, v) => ({ 'lx-val': v }))) return;
    const t = e.target as Element;
    const a = t.closest<HTMLButtonElement>('[data-lx-act]');
    if (a && !a.disabled) {
      const k = a.dataset.lxAct;
      if (k === 'go') void this.post({ go: true });
      else if (k === 'back') void this.post({ back: true });
      else if (k === 'enable') void this.param('lighting/enabled', !this.st?.enabled);
      return;
    }
    const step = t.closest<HTMLButtonElement>('[data-step-dir]');
    const g = step?.closest<HTMLElement>('.dm-step');
    if (!step || !g || step.disabled) return;
    const v = step.dataset.lxVal ?? '';
    const k = g.dataset.step ?? '';
    if (k === 'armed') void this.post({ armed: Number(v) });
    else if (k === 'fade') void this.post({ fade_s: Number(v) });
    else if (k === 'universe') void this.post({ universe: Number(v) });
    else if (k === 'footprint') void this.post({ footprint: v });
    else if (k === 'priority') void this.post({ priority: Number(v) });
  }

  /** SACN DMX OUTPUT goes through the parameter API (lighting/enabled), as every key does. */
  private async param(path: string, value: unknown): Promise<void> {
    try {
      await fetch(`${tapBase()}/api/params`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, value }) });
    } catch { /* no Tap */ }
    await this.read();
  }

  /** A fader moved: the cap follows at once; the Tap gets the newest value of each fader at most 20 times a second. */
  private input(e: Event): void {
    const r = e.target as HTMLInputElement;
    if (!r.classList.contains('pgf-range')) return;
    this.touched = performance.now();
    (r.closest('.pgf') as HTMLElement | null)?.style.setProperty('--pos', r.value);
    const key = r.dataset.lxMaster ? 'm' : `${r.dataset.lxFloor}/${r.dataset.lxCh}`;
    this.pend.set(key, Number(r.value));
    if (this.sendT) return;
    this.sendT = window.setTimeout(() => {
      this.sendT = 0;
      const all = [...this.pend];
      this.pend.clear();
      for (const [k, v] of all) {
        if (k === 'm') void this.post({ master: v });
        else { const [f, c] = k.split('/'); void this.post({ floor: Number(f), ch: Number(c), level: v }); }
      }
    }, 50);
  }

  /** Draws one colour temperature knob and its readout at `kelvin`. */
  private drawKelvin(knob: HTMLElement | null | undefined, kelvin: number): void {
    if (!knob) return;
    const drawn = String(Math.round(kelvin));
    if (knob.dataset.drawn === drawn) return;
    knob.dataset.drawn = drawn;
    knob.innerHTML = knobSvg((kelvin - KELVIN.min) / (KELVIN.max - KELVIN.min), { cap: 'black' });
    knob.setAttribute('aria-valuenow', drawn);
    const screen = this.el.querySelector<HTMLElement>(`[data-lx-kelvin-screen="${knob.dataset.lxKelvin}"]`);
    if (screen) screen.innerHTML = dotNameSvg(drawn, 4, 'yellow');
  }

  /** Sends a knob's new kelvin (on the step of the knob) to the Tap, as the 0 to 1 it takes. */
  private setKelvin(knob: HTMLElement, kelvin: number): void {
    const step = KELVIN.step!;
    const value = Math.max(KELVIN.min, Math.min(KELVIN.max, Math.round(kelvin / step) * step));
    if (knob.dataset.drawn === String(value)) return;
    this.touched = performance.now();
    this.drawKelvin(knob, value);
    const [floor, channel] = knob.dataset.lxKelvin!.split('/');
    void this.post({ floor: Number(floor), ch: Number(channel), cct: (value - KELVIN.min) / (KELVIN.max - KELVIN.min) });
  }

  /** The knob under an event, when there is a Tap to hear it. */
  private kelvinKnobOf(event: Event): HTMLElement | null {
    return this.st ? (event.target as Element).closest<HTMLElement>('[data-lx-kelvin]') : null;
  }

  /** Turns a colour temperature knob by the drag law (knob-drag.ts). */
  private turnKelvin(pointerEvent: PointerEvent): void {
    const knob = this.kelvinKnobOf(pointerEvent);
    if (!knob) return;
    const span = KELVIN.max - KELVIN.min;
    knobDragT(pointerEvent, knob, KELVIN, (Number(knob.dataset.drawn) - KELVIN.min) / span, (travel) => this.setKelvin(knob, KELVIN.min + travel * span));
  }

  /** Turns a colour temperature knob by the wheel: one step a notch. */
  private wheelKelvin(wheelEvent: WheelEvent): void {
    const knob = this.kelvinKnobOf(wheelEvent);
    if (!knob) return;
    wheelEvent.preventDefault();
    this.setKelvin(knob, Number(knob.dataset.drawn) + Math.sign(wheelT(wheelEvent, KELVIN)) * KELVIN.step!);
  }

  /** Turns a colour temperature knob by the arrow keys: one step a press. */
  private keyKelvin(keyEvent: KeyboardEvent): void {
    const knob = this.kelvinKnobOf(keyEvent);
    const direction = keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowRight' ? 1 : keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowLeft' ? -1 : 0;
    if (!knob || !direction) return;
    keyEvent.preventDefault();
    this.setKelvin(knob, Number(knob.dataset.drawn) + direction * KELVIN.step!);
  }

  /** Renames a floor on the dot keyboard (the yellow screen of X781). */
  private rename(e: Event): void {
    const el = (e.target as Element).closest<HTMLElement>('[data-lx-rename]');
    if (!el || !this.st) return;
    const f = Number(el.dataset.lxRename);
    const names = this.st.floors.map((x) => x.name);
    openDotKeyboard({
      title: `FLOOR ${f + 1}`, value: names[f] ?? '', max: 8, words: names,
      done: (v) => { names[f] = v.trim().toUpperCase() || `STUDIO ${String.fromCharCode(65 + f)}`; void this.post({ floors: names }); },
    });
  }
}

/** Mounts the LIGHTING bucket into `stage`. */
export function mount(stage: HTMLElement): void {
  new LightingBucket(stage);
}
