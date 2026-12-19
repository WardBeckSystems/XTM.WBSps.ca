/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CCU BUCKET of MXL VIDEO (XTM.WBSps.ca#194): camera shading, the RCP side of SPOG's camera-control. Two RCPs, A
 * and B, five units each (ten wide), each painting the camera its CAM ring picks:
 *
 * - X720 CCU MASTER (2 units): CAM ring, the camera's yellow label, IRIS, M.BLACK, M.GAIN (Elma double wing), GAMMA,
 *   SHUTTER (orange: a time).
 * - X721 RGB GAIN: R, G, B gain (Elma double wing) and AUTO WB.
 * - X722 RGB BLACK: R, G, B black.
 * - X723 CCU FUNCTIONS: BARS, GAMUT CLIP, SATURATION (double wing), SCENE 1-4 with STORE; the bottom screw brings out
 *   the camera's links (VISCA address, colour-corrector address and channel).
 *
 * Control only: no picture. The Tap (Ward-Beck-Audio-Tap apps/x-ccu, GET / POST /api/ccu) sends each value to the
 * camera's head over VISCA where it has the control, else onto its flow through the mxl-color-corrector; a control
 * that nothing takes is dimmed (held). A send's error is the dot alarm on the camera's label. Polled only while shown.
 */
import './ccu.css';
import type { CamState, CcuPost, CcuState, Paint } from './api-types';
import { esc, knobHtml, signed, turnArt, type KnobSpec } from './knob';
import { tapBase } from '../../../src/core/tap-base';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { installKnobDefs } from '../../../src/modules/insert-rack';
import { installKnobLaw } from '../../../src/modules/knob-drag';
import { dotName, setDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';

/** The bucket: its id, its key's title and its place in the VIDEO drop-up. */
export const bucket = { id: 'ccu', title: 'CCU', order: 20 };

/** The poll period while shown (ms). Why: the paint changes only by a hand; a second is enough for the other desks. */
const POLL_MS = 1000;
/** The fewest ms between two sends of one knob while it turns. Why: about 15 a second, the last one always sent. */
const SEND_MS = 66;

/** One number control of the face: its key, label, range, default, cap and readout. Why: the modules draw from it. */
interface Spec { key: keyof Paint; label: string; min: number; max: number; step: number; def: number; cap: KnobSpec['cap']; wings?: boolean; fmt: (v: number) => string; what: string }
const S: Record<string, Spec> = {
  iris: { key: 'iris', label: 'IRIS', min: 0, max: 100, step: 1, def: 56, cap: 'black', fmt: (v) => `F${(1.8 + (1 - v / 100) * 14).toFixed(1)}`, what: 'IRIS: open (up) to closed (down), shown as the f-stop' },
  m_black: { key: 'm_black', label: 'M.BLACK', min: -100, max: 100, step: 0.5, def: 0, cap: 'black', fmt: signed, what: 'MASTER BLACK (pedestal), ±100 %' },
  m_gain: { key: 'm_gain', label: 'M.GAIN', min: -100, max: 100, step: 0.5, def: 0, cap: 'white', wings: true, fmt: signed, what: 'MASTER GAIN, ±100 %' },
  gamma: { key: 'gamma', label: 'GAMMA', min: -100, max: 100, step: 1, def: 0, cap: 'black', fmt: signed, what: 'GAMMA, ±100' },
  shutter_hz: { key: 'shutter_hz', label: 'SHUTTER', min: 50, max: 1000, step: 1, def: 50, cap: 'orange', fmt: (v) => `1/${Math.round(v)}`, what: 'SHUTTER, 1/50 … 1/1000 s' },
  r_gain: { key: 'r_gain', label: 'R', min: -100, max: 100, step: 0.5, def: 0, cap: 'red', wings: true, fmt: signed, what: 'R GAIN (white balance), ±100 %' },
  g_gain: { key: 'g_gain', label: 'G', min: -100, max: 100, step: 0.5, def: 0, cap: 'green', wings: true, fmt: signed, what: 'G GAIN (white balance), ±100 %' },
  b_gain: { key: 'b_gain', label: 'B', min: -100, max: 100, step: 0.5, def: 0, cap: 'black', wings: true, fmt: signed, what: 'B GAIN (white balance), ±100 %' },
  r_black: { key: 'r_black', label: 'R', min: -100, max: 100, step: 0.5, def: 0, cap: 'red', fmt: signed, what: 'R BLACK, ±100 %' },
  g_black: { key: 'g_black', label: 'G', min: -100, max: 100, step: 0.5, def: 0, cap: 'green', fmt: signed, what: 'G BLACK, ±100 %' },
  b_black: { key: 'b_black', label: 'B', min: -100, max: 100, step: 0.5, def: 0, cap: 'black', fmt: signed, what: 'B BLACK, ±100 %' },
  saturation: { key: 'saturation', label: 'SAT', min: 0, max: 200, step: 1, def: 100, cap: 'white', wings: true, fmt: (v) => `${Math.round(v)}%`, what: 'SATURATION, 0 … 200 %' },
};
/** What each path is called in a tooltip. */
const VIA = { visca: 'at the camera (VISCA)', cc: 'on the flow (colour corrector)', held: 'HELD: no link takes it yet (bottom screw of FUNCTIONS)' } as const;

/** The CCU BUCKET's view. */
class CcuView {
  private d: CcuState | null = null;
  private online: boolean | null = null;
  private last = '';
  private held = false;
  /** the RCPs whose STORE is armed (the next SCENE key stores) */
  private storing = new Set<string>();
  /** the RCPs whose FUNCTIONS show the links (the bottom screw) */
  private cfg = new Set<string>();
  private sentAt = new Map<string, number>();

  constructor(private el: HTMLElement) {}

  /** Draws the bucket, connects the hands and starts the poll. */
  build(): this {
    installKnobDefs();
    installKnobLaw();
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('[role="button"]')) this.click(e); });
    this.el.addEventListener('input', (e) => this.slide(e.target as HTMLElement, false));
    this.el.addEventListener('change', (e) => this.slide(e.target as HTMLElement, true));
    this.el.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('input[type=range]')) this.held = true; });
    this.el.addEventListener('dblclick', (e) => {
      const r = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-ccu-k]');
      if (r && !r.disabled) { r.value = r.dataset.def ?? '0'; turnArt(r); this.slide(r, true); }
    });
    for (const ev of ['pointerup', 'pointercancel'] as const) window.addEventListener(ev, () => { if (this.held) { this.held = false; this.render(true); } });
    this.render(true);
    new ShownTimer(POLL_MS, () => this.poll()).watch(this.el);
    return this;
  }

  /** Reads GET /api/ccu; draws again when anything changed. */
  private poll(): void {
    fetch(`${tapBase()}/api/ccu`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: CcuState) => { this.online = true; this.d = d; this.render(); })
      .catch(() => { this.online = false; this.render(); });
  }

  /** Posts a change; the reply is the new state. Why: every knob, key and ring goes through it. */
  private post(body: CcuPost, draw = true): void {
    fetch(`${tapBase()}/api/ccu`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => { const j = await r.json().catch(() => null); return r.ok ? j : Promise.reject(j?.error ?? `HTTP ${r.status}`); })
      .then((d: CcuState) => { this.d = d; if (draw) this.render(); })
      .catch((err) => { if (body.cam) { const n = this.el.querySelector(`[data-ccu-name="${body.cam}"]`); setDotAlarm(n, String(err)); } });
  }

  /** The camera an RCP paints (1-8). */
  private camOf(rcp: string): CamState | null {
    const n = this.d?.rcps.find((r) => r.id === rcp)?.cam ?? (rcp === 'A' ? 1 : 2);
    return this.d?.cams[n - 1] ?? null;
  }

  /** Draws the bucket again unless a knob is held, a list or keyboard is open, or nothing changed (`force`: always). */
  private render(force = false): void {
    if (this.held || document.querySelector('.dm-menu, .dm-kbd, .dm-kbd-back')) return;
    const key = JSON.stringify([this.d, this.online, [...this.storing], [...this.cfg]]);
    if (!force && key === this.last) return;
    this.last = key;
    this.el.innerHTML = `<div class="wbs-bay xv-bay xv-ccu${this.online === false ? ' ir-idle' : ''}">${['A', 'B'].map((r) => this.rcpHtml(r)).join('')}</div>`;
    for (const r of ['A', 'B']) {
      const grp = this.el.querySelector(`.dm-step[data-step="cam-${r}"]`);
      const c = this.camOf(r);
      if (grp) paintStep(grp, this.camOpts(), String(c?.n ?? (r === 'A' ? 1 : 2)), (v) => ({ 'ccu-rcp': r, 'ccu-pick': v }), !!c && (!!c.link.visca || !!c.link.cc));
      const chg = this.el.querySelector(`.dm-step[data-step="ch-${r}"]`);
      if (chg && c) paintStep(chg, this.chOpts(), String(c.link.cc_channel), (v) => ({ 'ccu-ch': v, 'ccu-cam': String(c.n) }), !!c.link.cc);
      if (c?.fault) setDotAlarm(this.el.querySelector(`[data-ccu-name="${c.n}"][data-rcp="${r}"]`), c.fault);
    }
  }

  /** The CAM ring's states: the eight cameras by their labels. */
  private camOpts(): StepOpt[] {
    return Array.from({ length: 8 }, (_, i): StepOpt => {
      const c = this.d?.cams[i];
      return [String(i + 1), c?.name || `CAM ${i + 1}`, c ? `${c.link.visca ? `VISCA ${c.link.visca}` : 'no VISCA'} · ${c.link.cc ? `CC ${c.link.cc} CH ${c.link.cc_channel}` : 'no colour corrector'}` : '', [`CAM ${i + 1}`, c?.name ?? '']];
    });
  }
  /** The colour corrector's channels 1-16. */
  private chOpts(): StepOpt[] {
    return Array.from({ length: 16 }, (_, i): StepOpt => [String(i + 1), `CH ${i + 1}`, `the colour corrector's channel ${i + 1}`, [`CH ${i + 1}`]]);
  }

  /** A knob of camera `c`. */
  private knob(c: CamState | null, id: string): string {
    const s = S[id]!;
    const v = (c?.paint[s.key] as number | undefined) ?? s.def;
    const via = c?.via[id] ?? 'held';
    return knobHtml({
      attrs: `data-ccu-k="${id}" data-cam="${c?.n ?? 0}"`, label: s.label, v, min: s.min, max: s.max, step: s.step, def: s.def, cap: s.cap, wings: s.wings,
      readout: s.fmt(v), title: `${s.what} · ${VIA[via]} (drag up / down; double tap: ${s.fmt(s.def)})`, held: !!c && via === 'held', off: !this.online || !c,
    });
  }

  /** A latching key of camera `c`. */
  private key(attrs: string, label: string, on: boolean, title: string): string {
    return `<button type="button" class="wbs-key${on ? ' active' : ''}" ${attrs} aria-pressed="${on}" title="${esc(title)}"${this.online ? '' : ' disabled'}>${label}</button>`;
  }

  /** The five units of RCP `r`. */
  private rcpHtml(r: string): string {
    const c = this.camOf(r);
    const n = c?.n ?? 0;
    const top = (m: string) => `<div class="wbs-mod-top"><span>MXL</span><i class="wbs-screw"></i><span>${m}</span></div>`;
    const label = this.online === false ? 'NO TAP' : (c?.name || `CAM ${n || ''}`.trim());
    const name = `<span class="xv-name" data-ccu-name="${n}" data-rcp="${r}" role="button" tabindex="0" title="the camera's label: click to name it">${dotName(label, 8, '', 'yellow')}</span>`;
    const p = c?.paint;
    const scenes = [1, 2, 3, 4].map((s) => `<button type="button" class="wbs-key${c?.scenes[s - 1] ? ' xv-stored' : ''}" data-ccu-scene="${s}" data-cam="${n}" data-rcp="${r}" title="SCENE ${s}: ${this.storing.has(r) ? 'store the paint here' : c?.scenes[s - 1] ? 'recall' : 'empty'}"${this.online ? '' : ' disabled'}>${s}</button>`).join('');
    const cfg = this.cfg.has(r);
    return `
      <section class="wbs-mod xv-mod xv-master" data-rack-units="2" style="--rack-units:2" aria-label="X720 CCU MASTER ${r}">${top('X720')}
        ${stepHtml(`RCP ${r} · CAM`, `cam-${r}`, `RCP ${r} camera`)}
        ${name}
        <div class="wbs-mod-grp" data-title="EXPOSURE"><div class="xv-knobs xv-k3">${this.knob(c, 'iris')}${this.knob(c, 'shutter_hz')}${this.knob(c, 'gamma')}</div></div>
        <div class="wbs-mod-grp" data-title="MASTER"><div class="xv-knobs xv-k2">${this.knob(c, 'm_black')}${this.knob(c, 'm_gain')}</div></div>
        <div class="wbs-mod-does">CCU MASTER ${r}</div></section>
      <section class="wbs-mod xv-mod" aria-label="X721 RGB GAIN ${r}">${top('X721')}
        <div class="wbs-mod-grp" data-title="GAIN"><div class="xv-knobs xv-col">${this.knob(c, 'r_gain')}${this.knob(c, 'g_gain')}${this.knob(c, 'b_gain')}</div></div>
        <div class="wbs-mod-grp" data-title="WHITE"><div class="xv-keys">${this.key(`data-ccu-awb="${n}"`, 'AUTO WB', false, c?.link.visca ? 'AUTO WB: one-push white balance at the camera' : 'AUTO WB needs the camera\'s VISCA (FUNCTIONS, bottom screw)')}</div></div>
        <div class="wbs-mod-does">RGB GAIN ${r}</div></section>
      <section class="wbs-mod xv-mod" aria-label="X722 RGB BLACK ${r}">${top('X722')}
        <div class="wbs-mod-grp" data-title="BLACK"><div class="xv-knobs xv-col">${this.knob(c, 'r_black')}${this.knob(c, 'g_black')}${this.knob(c, 'b_black')}</div></div>
        <div class="wbs-mod-does">RGB BLACK ${r}</div></section>
      <section class="wbs-mod xv-mod xv-func${cfg ? ' xv-cfg-open' : ''}" aria-label="X723 CCU FUNCTIONS ${r}">${top('X723')}
        <div class="xv-face">
          <div class="wbs-mod-grp" data-title="SIGNAL"><div class="xv-keys">
            ${this.key(`data-ccu-sw="bars" data-cam="${n}"`, 'BARS', !!p?.bars, `BARS: the camera's colour bars (${VIA[c?.via['bars'] ?? 'held']})`)}
            ${this.key(`data-ccu-sw="gamut_clip" data-cam="${n}"`, 'GAMUT CLIP', !!p?.gamut_clip, `GAMUT CLIP: RGB gamut clip (${VIA[c?.via['gamut_clip'] ?? 'held']})`)}</div></div>
          <div class="wbs-mod-grp" data-title="CHROMA"><div class="xv-knobs">${this.knob(c, 'saturation')}</div></div>
          <div class="wbs-mod-grp" data-title="SCENE"><div class="xv-keys xv-scenes">${scenes}
            ${this.key(`data-ccu-store="${r}"`, 'STORE', this.storing.has(r), 'STORE: lit, the next SCENE key stores the paint')}</div></div>
        </div>
        <div class="xv-cfg">
          <div class="wbs-mod-grp" data-title="VISCA"><span class="xv-scr" data-ccu-link="visca" data-cam="${n}" role="button" tabindex="0" title="the camera's VISCA host:port (52381: VISCA over IP); click to type">${dotName(c?.link.visca || 'NONE', 10)}</span></div>
          <div class="wbs-mod-grp" data-title="COLOUR CORRECTOR"><span class="xv-scr" data-ccu-link="cc" data-cam="${n}" role="button" tabindex="0" title="the mxl-color-corrector's address (host:8140); click to type">${dotName((c?.link.cc || 'NONE').replace(/^https?:\/\//, ''), 10)}</span></div>
          ${stepHtml('CC CHANNEL', `ch-${r}`, `CAM ${n} colour corrector channel`, true)}
          <div class="xv-keys">${this.key(`data-ccu-resend="${n}"`, 'RESEND', false, 'send the whole paint again (after the camera or the corrector restarted)')}</div>
        </div>
        <button type="button" class="xv-screw-btn${cfg ? ' lit' : ''}" data-ccu-cfg="${r}" aria-pressed="${cfg}" title="the camera's links: VISCA and colour corrector"><i class="wbs-screw"></i></button>
        <div class="wbs-mod-does">FUNCTIONS ${r}</div></section>`;
  }

  /** A knob turned: its art at once, its value to the Tap about 15 times a second (always on release). */
  private slide(t: HTMLElement, done: boolean): void {
    const r = t.closest<HTMLInputElement>('input[data-ccu-k]');
    if (!r) return;
    turnArt(r);
    const k = r.dataset.ccuK!, cam = +r.dataset.cam!, v = +r.value;
    const read = r.closest('.xv-knob')?.querySelector('.xv-read');
    if (read) read.outerHTML = dotName(S[k]!.fmt(v), 6, 'xv-read');
    const id = `${cam}/${k}`, now = performance.now();
    if (!done && now - (this.sentAt.get(id) ?? 0) < SEND_MS) return;
    this.sentAt.set(id, now);
    if (cam) this.post({ cam, set: { [k]: v } }, done);
  }

  /** A click (or Enter / Space). */
  private click(e: Event): void {
    const attrs = (g: HTMLElement, v: string): Record<string, string> => (g.dataset.step?.startsWith('ch-')
      ? { 'ccu-ch': v, 'ccu-cam': String(this.camOf(g.dataset.step.slice(3))?.n ?? 1) }
      : { 'ccu-rcp': g.dataset.step!.slice(4), 'ccu-pick': v });
    if (stepScreenClick(e, (g) => (g.dataset.step?.startsWith('ch-') ? this.chOpts() : this.camOpts()), attrs)) return;
    const t = e.target as HTMLElement;
    const at = (s: string) => t.closest<HTMLElement>(s);
    const screw = at('[data-ccu-cfg]');
    if (screw) { const r = screw.dataset.ccuCfg!; if (!this.cfg.delete(r)) this.cfg.add(r); this.render(true); return; }
    if (!this.online) return;
    const pick = at('[data-ccu-pick]');
    if (pick) { this.post({ rcp: pick.dataset.ccuRcp!, pick: +pick.dataset.ccuPick! }); return; }
    const ch = at('[data-ccu-ch]');
    if (ch) { this.post({ cam: +ch.dataset.ccuCam!, link: { cc_channel: +ch.dataset.ccuCh! } }); return; }
    const sw = at('[data-ccu-sw]');
    if (sw) { const cam = +sw.dataset.cam!, k = sw.dataset.ccuSw as 'bars' | 'gamut_clip'; this.post({ cam, set: { [k]: !this.d?.cams[cam - 1]?.paint[k] } }); return; }
    const awb = at('[data-ccu-awb]');
    if (awb) { this.post({ cam: +awb.dataset.ccuAwb!, auto_wb: true }); return; }
    const store = at('[data-ccu-store]');
    if (store) { const r = store.dataset.ccuStore!; if (!this.storing.delete(r)) this.storing.add(r); this.render(true); return; }
    const sc = at('[data-ccu-scene]');
    if (sc) {
      const r = sc.dataset.rcp!, storing = this.storing.delete(r);
      this.post({ cam: +sc.dataset.cam!, scene: +sc.dataset.ccuScene!, ...(storing ? { store: true } : {}) });
      return;
    }
    const resend = at('[data-ccu-resend]');
    if (resend) { this.post({ cam: +resend.dataset.ccuResend!, resend: true }); return; }
    const nm = at('[data-ccu-name]');
    if (nm && +nm.dataset.ccuName!) {
      const cam = +nm.dataset.ccuName!;
      openDotKeyboard({ title: `CAM ${cam} NAME`, value: this.d?.cams[cam - 1]?.name ?? '', max: 8, done: (v) => this.post({ cam, name: v }) });
      return;
    }
    const link = at('[data-ccu-link]');
    if (link && +link.dataset.cam!) {
      const cam = +link.dataset.cam!, which = link.dataset.ccuLink as 'visca' | 'cc';
      const now = this.d?.cams[cam - 1]?.link[which] ?? '';
      openDotKeyboard({
        title: which === 'visca' ? `CAM ${cam} VISCA HOST:PORT` : `CAM ${cam} COLOUR CORRECTOR HOST:PORT`, value: now.replace(/^https?:\/\//, ''), max: 32,
        done: (v) => {
          const s = v.trim().toLowerCase();
          this.post({ cam, link: { [which]: which === 'cc' && s && !/^https?:\/\//.test(s) ? `http://${s}` : s } });
        },
      });
    }
  }
}

/** Mounts the CCU BUCKET in `stage`. Why: the VIDEO drop-up calls it when the CCU key is pressed. */
export function mount(stage: HTMLElement): void {
  new CcuView(stage).build();
}
