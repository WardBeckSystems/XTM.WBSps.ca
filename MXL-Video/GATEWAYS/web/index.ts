/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The GATEWAYS bucket (MXL VIDEO, XTM.WBSps.ca#199): video in and out of the MXL domain, as control. No picture: the
 * gateways keep theirs. The Tap (apps/x-gateways, /api/gateways) drives four MXL functions (MIT, their own
 * containers) over their HTTP and NMOS IS-05.
 *
 *   X760 ST 2110 IN/OUT ×2   the group's name (yellow), IN / OUT (the gateway's), SOURCE (an SDP from DISCOVERY for
 *                            an IN, an MXL video flow for an OUT: the POOL MANAGER), ENABLE, 2022-7 RED, LOSS P / R
 *   X761 SRT IN/OUT ×2       2 wide: IN/OUT, CALLER/LISTENER, PORT, HOST and PASSPHRASE (the dot keyboard), LATENCY
 *                            (orange: a time), ENABLE, CONNECTED, the bitrate, SOURCE (an OUT)
 *   X762 SDI IN/OUT ×2       IN/OUT, FORMAT, ENABLE, SIGNAL, SOURCE (an OUT)
 *   X763 INTERCOM BRIDGE     TALKER, TALK, LISTEN (lamp), TALLY OUT and its PGM lamp
 *
 * An IN's video is the gateway's own MXL flow: the POOL MANAGER's V finds it (media type video/*); the Tap lists it
 * as wbs-video-st2110-n / wbs-video-srt-n / wbs-video-sdi-n.
 */

import { dotName, setDotName } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { esc } from '../../../src/modules/wbs-module';
import { gw, type GwState } from './gateways';
import './gateways.css';

/** The bucket: its id (the address, #gateways), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'gateways', title: 'GATEWAYS', order: 80 };

/** LATENCY of an SRT link, ms (the knob sweeps 20 … 2000; the Tap takes up to 8000). */
const LATENCY: KnobRange = { min: 20, max: 2000, step: 10, log: true };

const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A square LED push button (DESIGN.md §10): the legend above, the LED the state. */
const led = (legend: string, attrs: string, title: string) =>
  `<div class="gw-led"><span class="gw-legend">${esc(legend)}</span><button type="button" class="wr-ams-btn" aria-pressed="false" aria-label="${esc(legend)}" ${attrs} title="${esc(title)}"><span></span></button></div>`;
/** A lamp with its legend. */
const lamp = (legend: string, name: string, title: string) => `<div class="gw-led"><span class="gw-legend">${esc(legend)}</span><i class="gw-lamp" data-gw-lamp="${name}" title="${esc(title)}"></i></div>`;
/** A red readout. */
const readout = (name: string, cols = 8) => `<div class="gw-read" data-gw-read="${name}">${dotName('', cols)}</div>`;
/** A red screen that opens the dot keyboard. */
const typed = (legend: string, name: string, title: string) => `<div class="gw-typed" data-gw-type="${name}" role="button" tabindex="0" title="${esc(title)}"><span class="gw-legend">${esc(legend)}</span>${dotName('', 16)}</div>`;

/** The HTML of the bucket. */
function html(s: GwState | null): string {
  const st = (n: number) => `<section class="wbs-mod gw-mod" data-gw-mod="st2110" data-gw-n="${n}" aria-label="X760 ST 2110 ${n}">
    ${top('X760')}
    <div class="gw-label" data-gw-name><span class="dm-name"></span></div>
    <div class="gw-row">${led('IN', 'data-gw-dir="ingest" disabled', 'the gateway takes ST 2110 into MXL (set in the gateway)')}${led('OUT', 'data-gw-dir="egress" disabled', 'the gateway sends an MXL flow as ST 2110 (set in the gateway)')}</div>
    ${stepHtml('SOURCE', 'source', `X760 ${n} SOURCE`)}
    <div class="gw-row">${led('ENABLE', 'data-gw-key="enable"', 'the group runs')}${led('2022-7', 'data-gw-key="red"', 'ST 2022-7: two legs, P and R')}</div>
    <div class="gw-row">${lamp('LOSS P', 'loss_p', 'packets lost on leg P since the second before')}${lamp('LOSS R', 'loss_r', 'packets lost on leg R since the second before')}</div>
    ${readout('state')}
    <div class="wbs-mod-does">ST 2110</div>
  </section>`;
  const srt = (n: number) => `<section class="wbs-mod gw-mod gw-srt" data-gw-mod="srt" data-gw-n="${n}" data-rack-units="2" style="--rack-units:2" aria-label="X761 SRT ${n}">
    ${top('X761')}
    <div class="gw-cols">
      <div class="gw-col">
        <div class="gw-row">${led('IN', 'data-gw-set="direction" data-gw-v="ingest"', 'SRT into MXL')}${led('OUT', 'data-gw-set="direction" data-gw-v="egress"', 'an MXL flow out as SRT')}</div>
        <div class="gw-row">${led('CALLER', 'data-gw-set="mode" data-gw-v="caller"', 'calls the far end')}${led('LISTEN', 'data-gw-set="mode" data-gw-v="listener"', 'waits for the far end to call')}</div>
        ${stepHtml('PORT', 'port', `X761 ${n} PORT`, true)}
        ${typed('HOST', 'host', 'the far end a CALLER calls (click to type it)')}
        ${typed('PASSPHRASE', 'passphrase', 'AES encryption, 10 to 79 characters (click to type a new one; empty: none)')}
      </div>
      <div class="gw-col">
        <div class="gw-knob-wrap"><span class="ir-knob gw-knob" data-gw-knob="latency" tabindex="0" role="slider" aria-label="X761 ${n} LATENCY" title="LATENCY: the SRT buffer, ms (a time: orange)"></span><span class="gw-legend">LATENCY</span>${readout('latency')}</div>
        <div class="gw-row">${led('ENABLE', 'data-gw-key="enable"', 'the channel runs')}${lamp('CONNECTED', 'connected', 'the far end is connected')}</div>
        ${readout('bitrate', 10)}
        ${stepHtml('SOURCE', 'source', `X761 ${n} SOURCE`)}
      </div>
    </div>
    <div class="wbs-mod-does">SRT IN/OUT</div>
  </section>`;
  const sdi = (n: number) => `<section class="wbs-mod gw-mod" data-gw-mod="sdi" data-gw-n="${n}" aria-label="X762 SDI ${n}">
    ${top('X762')}
    <div class="gw-row">${led('IN', 'data-gw-set="direction" data-gw-v="input"', 'SDI into MXL')}${led('OUT', 'data-gw-set="direction" data-gw-v="output"', 'an MXL flow out on SDI')}</div>
    ${stepHtml('FORMAT', 'format', `X762 ${n} FORMAT`)}
    <div class="gw-row">${led('ENABLE', 'data-gw-key="enable"', 'the port moves video')}${lamp('SIGNAL', 'signal', 'the input is locked to a signal')}</div>
    ${stepHtml('SOURCE', 'source', `X762 ${n} SOURCE`)}
    ${readout('state')}
    <div class="wbs-mod-does">SDI</div>
  </section>`;
  const ic = `<section class="wbs-mod gw-mod" data-gw-mod="intercom" aria-label="X763 INTERCOM BRIDGE">
    ${top('X763')}
    ${stepHtml('TALKER', 'talker', 'X763 TALKER')}
    <div class="gw-row">${led('TALK', 'data-gw-key="talk"', 'the talker talks into the INTERCOM')}</div>
    <div class="gw-row">${lamp('LISTEN', 'listen', 'someone hears the talker')}</div>
    <div class="gw-row">${led('TALLY OUT', 'data-gw-key="tally"', 'the talker gets the tally of TSL index n')}${lamp('PGM', 'tally_pgm', 'the talker\'s tally is on programme')}</div>
    <div class="wbs-mod-does">INTERCOM</div>
  </section>`;
  const n = (k: 'st2110' | 'srt' | 'sdi') => s?.[k].length || 2;
  const list = (k: 'st2110' | 'srt' | 'sdi', f: (n: number) => string) => Array.from({ length: n(k) }, (_, i) => f(i + 1)).join('');
  return `<div class="wbs-bay gw-bay">${list('st2110', st)}${list('srt', srt)}${list('sdi', sdi)}${ic}</div>`;
}

/** The module's own part of the state. */
type Kind = 'st2110' | 'srt' | 'sdi' | 'intercom';
const partOf = (s: GwState, k: Kind, n: number) => (k === 'intercom' ? s.intercom : s[k][n - 1]);

/** Gives the ring `step` of module (k, n). */
/** Gives a ring's states; never empty (a ring of none cannot step): "-" while the Tap or its list is not there. */
function optsOf(k: Kind, n: number, step: string, s: GwState | null): StepOpt[] {
  const o = ringOf(k, n, step, s);
  return o.length ? o : [['', '-', 'nothing to pick yet', [s ? '-' : 'NO TAP', '']]];
}
/** Gives the ring's states from the state (empty while there is none). */
function ringOf(k: Kind, n: number, step: string, s: GwState | null): StepOpt[] {
  if (!s) return [];
  if (step === 'port') return s.srt_ports.map((p): StepOpt => [String(p), `PORT ${p}`, '', [String(p)]]);
  if (step === 'format') return s.sdi_formats.map((f): StepOpt => [f, f, f === 'auto' ? 'the input finds its format (inputs only)' : '', [f.replace(/^(HD|4K|8K)/, '').slice(0, 8).toUpperCase(), f.startsWith('4K') ? 'UHD' : f.startsWith('HD') ? 'HD' : '']]);
  if (step === 'talker') return [['', 'NONE', 'no talker', ['NONE', '']], ...s.intercom.talkers.map((t): StepOpt => [t.id, t.label, t.id, [t.label.toUpperCase().slice(0, 8), t.label.toUpperCase().slice(8, 16)]])];
  // SOURCE: an ST 2110 IN takes an SDP, every OUT an MXL video flow
  const p = partOf(s, k, n) as { direction: string; source: string; source_label: string };
  const sdp = k === 'st2110' && p.direction !== 'egress';
  const list = (sdp ? gw.sdps : gw.video).map((c): StepOpt => [c.value, c.label, c.title, [c.label.slice(0, 8), c.label.slice(8, 16)]]);
  if (p.source && !list.some(([v]) => v === p.source)) list.unshift([p.source, p.source_label || p.source, p.source, [(p.source_label || 'SOURCE').toUpperCase().slice(0, 8), 'GONE']]);
  return list.length ? list : [['', 'NONE', sdp ? 'DISCOVERY has no SDP yet' : 'no MXL video flow yet', ['NONE', '']]];
}
/** The current value of ring `step` of module (k, n). */
function cur(k: Kind, n: number, step: string, s: GwState | null): string {
  if (!s) return '';
  if (step === 'port') return String(s.srt[n - 1]?.port ?? '');
  if (step === 'format') return s.sdi[n - 1]?.format ?? '';
  if (step === 'talker') return s.intercom.talker;
  return (partOf(s, k, n) as { source: string }).source;
}

/** The face of the bucket. */
class GwView {
  /** The latency knob while a hand turns it: its module and value. */
  private turning: { n: number; v: number } | null = null;
  private drawnFor = -1;
  constructor(private root: HTMLElement) {}

  build(): void {
    installKnobDefs();
    this.root.dataset.rackAlign = 'centre';
    this.draw();
    gw.onChange(() => this.paint());
    gw.watch(this.root);
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('pointerdown', (e) => this.drag(e));
    this.root.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    void gw.videoFlows();
    void gw.sdpList();
  }

  /** Draws the modules again (their count follows the Tap's lists). */
  private draw(): void {
    const s = gw.s;
    this.drawnFor = s ? s.st2110.length * 100 + s.srt.length * 10 + s.sdi.length : -1;
    this.root.innerHTML = html(s);
    this.paint();
  }

  /** The module around `el`: its kind and number. */
  private modOf(el: Element): { k: Kind; n: number } | null {
    const m = el.closest<HTMLElement>('[data-gw-mod]');
    return m ? { k: m.dataset.gwMod as Kind, n: +(m.dataset.gwN ?? 1) } : null;
  }
  /** Sends `body` to module (k, n). */
  private send(k: Kind, n: number, body: Record<string, unknown>): void {
    gw.set({ [k]: k === 'intercom' ? body : { n, ...body } });
  }

  private click(e: Event): void {
    const t = e.target as HTMLElement;
    const m = this.modOf(t);
    const s = gw.s;
    if (!m || !s) return;
    const typedEl = t.closest<HTMLElement>('[data-gw-type]');
    if (typedEl) {
      const f = typedEl.dataset.gwType!, c = s.srt[m.n - 1]!;
      openDotKeyboard({ title: `X761 ${m.n} ${f.toUpperCase()}`, value: f === 'host' ? c.host : '', max: f === 'host' ? 40 : 32, done: (v) => this.send('srt', m.n, { [f]: v }) });
      return;
    }
    if (t.closest('[data-step="source"] .dm-step-scr')) void Promise.all([gw.videoFlows(), gw.sdpList()]).then(() => this.paint());
    if (stepScreenClick(e, (g) => optsOf(m.k, m.n, g.dataset.step!, gw.s), (_g, v) => ({ 'gw-v': v }))) return;
    const step = t.closest<HTMLButtonElement>('button[data-step-dir]');
    if (step) {
      const k = step.closest<HTMLElement>('.dm-step')!.dataset.step!, v = step.dataset.gwV;
      if (v === undefined || (k === 'source' && !v)) return;
      this.send(m.k, m.n, { [k]: k === 'port' ? +v : v });
      return;
    }
    const set = t.closest<HTMLElement>('[data-gw-set]');
    if (set) { this.send(m.k, m.n, { [set.dataset.gwSet!]: set.dataset.gwV }); return; }
    const key = t.closest<HTMLElement>('[data-gw-key]');
    if (key) {
      const f = key.dataset.gwKey!;
      const part = partOf(s, m.k, m.n) as unknown as Record<string, unknown>;
      this.send(m.k, m.n, { [f]: !part[f] });
    }
  }

  /** Turns LATENCY by the drag law; sends once, when the hand lets go. */
  private drag(e: PointerEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-gw-knob]');
    const m = el && this.modOf(el);
    const c = m && gw.s?.srt[m.n - 1];
    if (!el || !m || !c) return;
    const t0 = Math.log(c.latency_ms / LATENCY.min) / Math.log(LATENCY.max / LATENCY.min);
    this.turning = { n: m.n, v: c.latency_ms };
    knobDragT(e, el, LATENCY, t0, (t) => {
      const v = Math.round((LATENCY.min * Math.pow(LATENCY.max / LATENCY.min, Math.max(0, Math.min(1, t)))) / 10) * 10;
      this.turning = { n: m.n, v };
      this.paintKnob(el.closest('[data-gw-mod]')!, v);
    }, (moved) => {
      const tv = this.turning;
      this.turning = null;
      if (moved && tv) this.send('srt', tv.n, { latency_ms: tv.v });
    });
  }

  private wheel(e: WheelEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-gw-knob]');
    const m = el && this.modOf(el);
    const c = m && gw.s?.srt[m.n - 1];
    if (!el || !m || !c) return;
    e.preventDefault();
    const t = Math.max(0, Math.min(1, Math.log(c.latency_ms / LATENCY.min) / Math.log(LATENCY.max / LATENCY.min) + wheelT(e, LATENCY)));
    this.send('srt', m.n, { latency_ms: Math.round((LATENCY.min * Math.pow(LATENCY.max / LATENCY.min, t)) / 10) * 10 });
  }

  /** Draws module `mod`'s orange LATENCY knob at `v` ms and its readout. */
  private paintKnob(mod: Element, v: number): void {
    const el = mod.querySelector<HTMLElement>('[data-gw-knob]');
    const t = Math.max(0, Math.min(1, Math.log(Math.max(v, LATENCY.min) / LATENCY.min) / Math.log(LATENCY.max / LATENCY.min)));
    if (el && el.dataset.drawn !== String(v)) { el.dataset.drawn = String(v); el.innerHTML = knobSvg(t, { cap: 'orange' }); }
    setDotName(mod.querySelector('[data-gw-read="latency"] .dm-name'), `${v} MS`, 8);
  }

  private paint(): void {
    const s = gw.s;
    const shape = s ? s.st2110.length * 100 + s.srt.length * 10 + s.sdi.length : -1;
    if (s && shape !== this.drawnFor) { this.draw(); return; }
    const linkOf: Record<Kind, keyof GwState['links']> = { st2110: 'st2110', srt: 'srt', sdi: 'sdi', intercom: 'intercom' };
    this.root.querySelectorAll<HTMLElement>('[data-gw-mod]').forEach((mod) => {
      const k = mod.dataset.gwMod as Kind, n = +(mod.dataset.gwN ?? 1);
      const link = s?.links[linkOf[k]];
      const on = !!link?.online;
      mod.classList.toggle('gw-off', !on);
      mod.title = !s ? 'Start the Ward-Beck Audio Tap: it drives the MXL functions' : !on ? `the MXL function at ${link?.url} does not answer${link?.error ? `: ${link.error}` : ''}` : gw.error;
      const part = (s ? partOf(s, k, n) : {}) as Record<string, unknown>;
      const lit = (sel: string, v: boolean, enabled = on) => mod.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => { b.classList.toggle('active', v); b.setAttribute('aria-pressed', String(v)); if (!b.hasAttribute('data-gw-dir')) b.disabled = !enabled; });
      mod.querySelectorAll<HTMLElement>('[data-gw-key]').forEach((b) => lit(`[data-gw-key="${b.dataset.gwKey}"]`, !!part[b.dataset.gwKey!]));
      mod.querySelectorAll<HTMLElement>('[data-gw-set]').forEach((b) => lit(`[data-gw-set="${b.dataset.gwSet}"][data-gw-v="${b.dataset.gwV}"]`, part[b.dataset.gwSet!] === b.dataset.gwV));
      mod.querySelectorAll<HTMLElement>('[data-gw-dir]').forEach((b) => lit(`[data-gw-dir="${b.dataset.gwDir}"]`, part.direction === b.dataset.gwDir));
      mod.querySelectorAll<HTMLElement>('[data-gw-lamp]').forEach((l) => { l.dataset.on = String(!!part[l.dataset.gwLamp!]); l.classList.toggle('gw-red', /^loss/.test(l.dataset.gwLamp!)); });
      const out = part.direction === 'egress' || part.direction === 'output';
      mod.querySelectorAll<HTMLElement>('.dm-step').forEach((g) => {
        const step = g.dataset.step!;
        // an IN's SOURCE is its far end for SRT / SDI: dim (Rule 10, off greys out); an ST 2110 IN takes an SDP
        const dim = step === 'source' && k !== 'st2110' && !out;
        g.classList.toggle('wbs-dim', dim);
        paintStep(g, optsOf(k, n, step, s), cur(k, n, step, s), (v) => ({ 'gw-v': v }), step === 'source' && !!part.source && !!part.enable);
        g.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.disabled = !on || dim; });
      });
      setDotName(mod.querySelector('[data-gw-name] .dm-name'), String(part.label || (s ? `ST 2110 ${n}` : 'NO TAP')).toUpperCase(), 8, 'yellow');
      setDotName(mod.querySelector('[data-gw-read="state"] .dm-name'), String(part.state || part.active_format || '-').toUpperCase(), 8);
      if (k === 'srt') {
        const c = part as unknown as GwState['srt'][number];
        if (!this.turning || this.turning.n !== n) this.paintKnob(mod, c.latency_ms ?? 200);
        setDotName(mod.querySelector('[data-gw-read="bitrate"] .dm-name'), c.connected ? `${c.bitrate_mbps} MB/S` : (c.state || '-').toUpperCase(), 10);
        setDotName(mod.querySelector('[data-gw-type="host"] .dm-name'), c.mode === 'caller' ? (c.host || 'NO HOST').toUpperCase() : 'LISTENS', 16);
        mod.querySelector('[data-gw-type="host"]')?.classList.toggle('wbs-dim', c.mode !== 'caller');
        setDotName(mod.querySelector('[data-gw-type="passphrase"] .dm-name'), c.passphrase_set ? 'SET' : 'NONE', 16, c.passphrase_set ? 'green' : 'red');
      }
    });
  }
}

/** Mounts the bucket on `stage`. Why: the VIDEO drop-up (MXL look only) calls it once, when its key is first pushed. */
export function mount(stage: HTMLElement): void {
  new GwView(stage).build();
}
