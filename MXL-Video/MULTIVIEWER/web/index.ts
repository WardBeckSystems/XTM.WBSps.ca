/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MULTIVIEWER bucket (MXL VIDEO, XTM.WBSps.ca#197): lay out the monitor wall; the picture stays in the multiviewer
 * (mxl-multiviewer, Apache-2.0, its own container). Control only. The Tap (apps/x-mv) talks to its HTTP API and sends
 * the IS-05 routes to its inputs; this face sends keys.
 *
 *   X745 MV LAYOUT (2 wide)   the MULTIVIEWER (its address: a click types it), HEAD 1-4, the LAYOUT ring (the book's
 *                             layouts and presets), MEMORY 1-8 (lit: stored; a push recalls) and STORE (armed, then a
 *                             memory key)
 *   X746 MV TILES (2 wide)    the TILE ring 1 … 32, its UMD (yellow: a click types it; empty: back to the IS-04 label),
 *                             SIGNAL and the TSL lamps (LH, RH), NOW (what it shows), SOURCE (a click opens the POOL
 *                             MANAGER: video flows only) and eight source keys a page, AUDIO BARS
 *   X747 MV TALLY IN          TSL ON, the PORT ring (UDP; TCP is the next port), a restart alarm when the multiviewer
 *                             must restart for them
 *
 * Control elements after SPOG's multi-viewer (LikeDotAudio/APK.softapp.SPOG: layout presets, tiles, UMD, audio bars) and
 * its signaling editor (TSL); none of its drawing.
 */
import './mv.css';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotMenu, type DotChoice } from '../../../src/views/xtm/lib/dot-select';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { registerApiHover, type ApiTarget } from '../../../src/app/api-hover';
import { esc } from '../../../src/modules/wbs-module';
import { mv, type MvState, type MvTile } from './mv';

/** The bucket: its id (the address, #mv), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'mv', title: 'MULTIVIEWER', order: 50 };

/** The source keys on a page. */
const PAGE = 8;
/** The poll periods while shown (ms): the multiviewer, the flows. */
const POLL_MS = 1000, FLOWS_MS = 5000;
/** The TSL ports offered on the ring (UDP; TCP the next one). 8910 is the multiviewer's default. */
const PORTS = [8910, 8900, 8920, 8930, 9000, 9800, 9910, 40001];

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attrs: string, title: string, cls = '') =>
  `<button type="button" class="wbs-key${cls ? ` ${cls}` : ''}" aria-pressed="false" ${attrs} title="${esc(title)}">${esc(label)}</button>`;
/** A lamp (an IS-07 tally: its class ends in lamp, lit with `lit`). */
const lamp = (label: string, attr: string) => `<span class="ir-lamp ir-lamp-green mv-lamp" ${attr}><i></i>${esc(label)}</span>`;
/** Sets a key lit or not (aria-pressed with it), writing only on a change. Why: the tallies read them. */
function lit(el: Element | null, on: boolean): void {
  if (!el) return;
  if (el.classList.contains('active') !== on) el.classList.toggle('active', on);
  const a = String(on);
  if (el.getAttribute('aria-pressed') !== a) el.setAttribute('aria-pressed', a);
}
/** Lights a lamp in a TSL colour: 0 off, 1 red, 2 green, 3 amber. */
function tslLamp(el: Element | null, v: number | null | undefined): void {
  if (!el) return;
  const c = v === 1 ? 'red' : v === 2 ? 'green' : v === 3 ? 'amber' : '';
  for (const k of ['red', 'green', 'amber']) el.classList.toggle(`ir-lamp-${k}`, c ? c === k : k === 'green');
  el.classList.toggle('lit', !!c);
}

/** The HTML of the bucket. Why: drawn once; `paint` fills it from each answer. */
function html(): string {
  const heads = [1, 2, 3, 4].map((h) => key(String(h), `data-mv-head="${h}"`, `HEAD ${h}: the output the LAYOUT keys drive`)).join('');
  const mems = Array.from({ length: 8 }, (_, i) => key(String(i + 1), `data-mv-mem="${i + 1}"`, `MEMORY ${i + 1}`)).join('');
  const x745 = `<section class="wbs-mod mv-mod mv-layout" data-rack-units="2" style="--rack-units:2" aria-label="X745 MV LAYOUT">
    ${top('X745')}
    <div class="wbs-mod-grp" data-title="MULTIVIEWER"><span class="dm-name mv-url" data-mv-url role="button" tabindex="0" title="The multiviewer's address: click to type it"></span></div>
    <div class="wbs-mod-grp" data-title="HEAD"><div class="wbs-keys" style="--wbs-keys:4">${heads}</div></div>
    ${stepHtml('LAYOUT', 'layout', 'LAYOUT')}
    <div class="wbs-mod-grp" data-title="MEMORY"><div class="wbs-keys mv-mems" style="--wbs-keys:4">${mems}</div></div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('STORE', 'data-mv-store', 'STORE, then a MEMORY key: keep this head\'s layout there')}</div>
    <div class="wbs-mod-does">MV LAYOUT</div>
  </section>`;
  const srcKeys = Array.from({ length: PAGE }, (_, i) => `<button type="button" class="wbs-key mv-src" data-mv-src-i="${i}" aria-pressed="false"></button>`).join('');
  const x746 = `<section class="wbs-mod mv-mod mv-tiles" data-rack-units="2" style="--rack-units:2" aria-label="X746 MV TILES">
    ${top('X746')}
    ${stepHtml('TILE', 'tile', 'TILE')}
    <div class="wbs-mod-grp" data-title="UMD"><span class="dm-name mv-umd" data-mv-umd role="button" tabindex="0" title="The tile's caption: click to type it (empty: the source's IS-04 name)"></span></div>
    <div class="mv-lamps">${lamp('SIGNAL', 'data-mv-signal')}${lamp('TALLY L', 'data-mv-lh')}${lamp('TALLY R', 'data-mv-rh')}</div>
    <div class="wbs-mod-grp" data-title="NOW"><span class="dm-name mv-now" data-mv-now></span></div>
    <div class="wbs-mod-grp" data-title="SOURCE"><span class="dm-name mv-source" data-mv-source role="button" tabindex="0" aria-haspopup="listbox" title="The tile's source: click for the POOL MANAGER (video flows)"></span></div>
    <div class="wbs-mod-grp" data-title="SOURCES"><div class="wbs-keys mv-srcs" style="--wbs-keys:4">${srcKeys}</div>
      <div class="wbs-keys" style="--wbs-keys:2">${key('BACK', 'data-mv-page="-1"', 'the sources before')}${key('NEXT', 'data-mv-page="1"', 'the next sources')}</div></div>
    <div class="wbs-keys mv-foot" style="--wbs-keys:1">${key('AUDIO BARS', 'data-mv-bars', 'AUDIO BARS on the tile')}</div>
    <div class="wbs-mod-does">MV TILES</div>
  </section>`;
  const x747 = `<section class="wbs-mod mv-mod mv-tally" aria-label="X747 MV TALLY IN">
    ${top('X747')}
    <div class="wbs-keys" style="--wbs-keys:1">${key('TSL ON', 'data-mv-tsl', 'TSL ON: the multiviewer listens for TSL 5.0 from the TALLY bucket', 'mv-big')}</div>
    ${stepHtml('PORT', 'port', 'TSL UDP PORT', true)}
    <div class="wbs-mod-grp" data-title="TCP"><span class="dm-name mv-tcp" data-mv-tcp></span></div>
    <div class="wbs-mod-grp" data-title="STATE"><span class="dm-name mv-restart" data-mv-restart></span></div>
    <div class="wbs-mod-does">MV TALLY IN</div>
  </section>`;
  return `<div class="wbs-bay mv-bay" data-rack-group="MULTIVIEWER">${x745}${x746}${x747}</div>`;
}

/** The face. */
class Multiviewer {
  private root!: HTMLElement;
  private page = 0;
  private storeArmed = false;

  constructor(private stage: HTMLElement) {}

  mount(): void {
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.mv-bay')!;
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' && !(e.target as Element).closest('button')) this.click(e); });
    mv.onChange = () => this.paint();
    new ShownTimer(POLL_MS, () => mv.poll()).watch(this.root);
    new ShownTimer(FLOWS_MS, () => mv.pollFlows()).watch(this.q('.mv-tiles')!);
    registerApiHover((el) => this.apiOf(el));
    this.paint();
  }

  private q<T extends Element = HTMLElement>(s: string): T | null { return this.root.querySelector<T>(s); }
  private qa<T extends Element = HTMLElement>(s: string): T[] { return [...this.root.querySelectorAll<T>(s)]; }

  /** The rings' states. */
  private layoutOpts(s: MvState): StepOpt[] { return s.layouts.map((l) => [l, l, `layout ${l}`, [fitDots(l, 8), /^WBS-\d$/.test(l) ? 'MEMORY' : 'LAYOUT']] as const); }
  private tileOpts(s: MvState): StepOpt[] { return s.tiles.map((t) => [String(t.input), `TILE ${t.input} · ${t.umd || '-'}`, t.video?.state ?? '', [`TILE ${t.input}`, fitDots(t.umd || '-', 8)]] as const); }
  private portOpts(s: MvState): StepOpt[] {
    const p = s.tsl.udp_port;
    const list = p && !PORTS.includes(p) ? [p, ...PORTS] : PORTS;
    return list.map((n) => [String(n), `UDP ${n}`, `TCP ${n + 1}`, [String(n)]] as const);
  }
  /** The tile picked. */
  private tile(s: MvState): MvTile | undefined { return s.tiles.find((t) => t.input === s.tile); }

  /** Handles a click or Enter on a key or a screen. */
  private click(e: Event): void {
    const s = mv.s;
    const t = e.target as HTMLElement;
    if (s && stepScreenClick(e, (g) => {
      const id = g.dataset.step;
      return id === 'layout' ? this.layoutOpts(s) : id === 'tile' ? this.tileOpts(s) : id === 'port' ? this.portOpts(s) : undefined;
    }, (g, v) => ({ [`mv-${g.dataset.step}`]: v }))) return;
    const step = t.closest<HTMLElement>('[data-step-dir]');
    if (step) {
      if (step.dataset.mvLayout) mv.send({ layout: step.dataset.mvLayout });
      else if (step.dataset.mvTile) mv.send({ tile: +step.dataset.mvTile });
      else if (step.dataset.mvPort) mv.send({ tsl_port: +step.dataset.mvPort });
      return;
    }
    if (t.closest('[data-mv-url]')) {
      openDotKeyboard({ title: 'MULTIVIEWER', value: (s?.url ?? '').replace(/^https?:\/\//, ''), max: 32, done: (v) => { if (v) mv.send({ url: v }); } });
      return;
    }
    const h = t.closest<HTMLElement>('[data-mv-head]')?.dataset.mvHead;
    if (h) { mv.send({ head: +h }); return; }
    if (t.closest('[data-mv-store]')) { this.storeArmed = !this.storeArmed; this.paint(); return; }
    const m = t.closest<HTMLElement>('[data-mv-mem]')?.dataset.mvMem;
    if (m && s) {
      if (this.storeArmed) mv.send({ store: +m });
      else if (s.memories[+m - 1]) mv.send({ recall: +m });
      this.storeArmed = false;
      this.paint();
      return;
    }
    if (t.closest('[data-mv-umd]') && s) {
      const tl = this.tile(s);
      openDotKeyboard({ title: `TILE ${s.tile} UMD`, value: tl?.umd_source === 'manual' ? tl.umd_text : '', max: 16, words: s.tiles.map((x) => x.umd).filter(Boolean), done: (v) => mv.send({ umd: { text: v } }) });
      return;
    }
    const src = t.closest<HTMLElement>('[data-mv-source]');
    if (src && s) {
      const choices: DotChoice[] = mv.flows.map((x) => ({ value: `mxl:${x.flow_id}`, label: x.label, title: `${x.flow_id} · ${x.domain_id}` }));
      const cur = this.tile(s)?.video?.flow_id;
      openDotMenu(src, choices, cur ? `mxl:${cur}` : '', (v) => this.route(v.replace(/^mxl:/, '')), src, 'tile source');
      return;
    }
    const sk = t.closest<HTMLElement>('[data-mv-src]');
    if (sk?.dataset.mvSrc) { this.route(sk.dataset.mvSrc); return; }
    const pg = t.closest<HTMLElement>('[data-mv-page]');
    if (pg) {
      const pages = Math.max(1, Math.ceil(mv.flows.length / PAGE));
      this.page = (this.page + +pg.dataset.mvPage! + pages) % pages;
      this.paint();
      return;
    }
    if (t.closest('[data-mv-bars]') && s) { mv.send({ bars: { on: !this.tile(s)?.bars } }); return; }
    if (t.closest('[data-mv-tsl]') && s) mv.send({ tsl: !s.tsl.enable });
  }

  /** Routes flow `id` to the tile picked (an IS-05 PATCH of its input receiver, by the Tap). */
  private route(id: string): void {
    const f = mv.flows.find((x) => x.flow_id === id);
    mv.send({ route: { source: id, domain: f?.domain_id ?? '' } });
  }

  /** Paints every module from the last answers. */
  private paint(): void {
    const s = mv.s;
    const url = this.q('[data-mv-url]');
    if (mv.tap === false || !s) {
      setDotAlarm(url, mv.tap === false ? 'NO TAP: start the Ward-Beck Audio Tap' : '', 16);
      this.qa<HTMLButtonElement>('.mv-mod button').forEach((b) => { b.disabled = mv.tap === false; });
      return;
    }
    this.qa<HTMLButtonElement>('.mv-mod button').forEach((b) => { b.disabled = false; });
    if (mv.error) setDotAlarm(url, `REFUSED: ${mv.error}`, 16);
    else if (!s.ok && s.error) setDotAlarm(url, `NO MULTIVIEWER: ${s.error}`, 16);
    else { clearDotAlarm(url); setDotName(url, (s.label as string) || s.url.replace(/^https?:\/\//, ''), 16, s.ok ? 'green' : 'red'); }
    // X745
    this.qa<HTMLButtonElement>('[data-mv-head]').forEach((b) => { const h = +b.dataset.mvHead!; b.disabled = h > s.outputs; lit(b, h === s.head); });
    paintStep(this.q('[data-step="layout"]')!, this.layoutOpts(s), s.layout, (v) => ({ 'mv-layout': v }), s.ok);
    this.qa<HTMLButtonElement>('[data-mv-mem]').forEach((b) => {
      const n = +b.dataset.mvMem!;
      lit(b, !!s.memories[n - 1]);
      b.classList.toggle('live', s.layout === `WBS-${n}`);
      b.title = s.memories[n - 1] ? `MEMORY ${n}: push to recall` : `MEMORY ${n}: empty`;
    });
    lit(this.q('[data-mv-store]'), this.storeArmed);
    // X746
    const tl = this.tile(s);
    paintStep(this.q('[data-step="tile"]')!, this.tileOpts(s), String(s.tile), (v) => ({ 'mv-tile': v }), tl?.video?.state === 'running');
    setDotName(this.q('[data-mv-umd]'), tl?.umd || `MV IN ${s.tile}`, 8, 'yellow', 2, 'left', 'chars');
    const sig = this.q('[data-mv-signal]');
    const running = tl?.video?.state === 'running';
    sig?.classList.toggle('lit', !!tl?.video && tl.video.state !== 'not_routed');
    sig?.classList.toggle('ir-lamp-red', !!tl?.video && !running && tl.video.state !== 'not_routed');
    sig?.classList.toggle('ir-lamp-green', running || !tl?.video || tl.video.state === 'not_routed');
    tslLamp(this.q('[data-mv-lh]'), tl?.tsl_lh);
    tslLamp(this.q('[data-mv-rh]'), tl?.tsl_rh);
    const now = this.q('[data-mv-now]');
    if (tl?.alarm) setDotAlarm(now, `${tl.alarm}: on tile ${tl.input}`, 16);
    else {
      clearDotAlarm(now);
      const st = tl?.video?.state ?? '';
      setDotName(now, running ? (tl?.video?.label || tl?.video?.flow_id || 'RUNNING') : st ? st.replace(/_/g, ' ').toUpperCase() : '-', 16, running ? 'green' : 'red');
    }
    const cur = mv.flows.find((x) => x.flow_id === tl?.video?.flow_id);
    setDotName(this.q('[data-mv-source]'), cur?.label ?? (tl?.video?.flow_id ? tl.video.label || tl.video.flow_id : mv.flows.length ? 'PICK A SOURCE' : 'NO VIDEO FLOWS'), 16, 'red');
    const pages = Math.max(1, Math.ceil(mv.flows.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.qa<HTMLButtonElement>('[data-mv-src-i]').forEach((b, i) => {
      const x = mv.flows[this.page * PAGE + i];
      b.dataset.mvSrc = x?.flow_id ?? '';
      b.textContent = x ? fitDots(x.label, 6) : '';
      b.title = x ? `${x.label} (${x.flow_id})` : '';
      b.disabled = !x;
      lit(b, !!x && x.flow_id === tl?.video?.flow_id);
    });
    lit(this.q('[data-mv-bars]'), !!tl?.bars);
    this.q('[data-mv-bars]')?.toggleAttribute('disabled', !tl?.shown);
    this.q('.mv-tiles')?.classList.toggle('mv-off-layout', !!tl && !tl.shown);
    // X747
    lit(this.q('[data-mv-tsl]'), s.tsl.enable);
    paintStep(this.q('[data-step="port"]')!, this.portOpts(s), String(s.tsl.udp_port ?? 8910), (v) => ({ 'mv-port': v }), s.tsl.enable);
    this.q('[data-step="port"]')?.classList.toggle('wbs-dim', !s.tsl.enable);
    setDotName(this.q('[data-mv-tcp]'), s.tsl.tcp_port ? String(s.tsl.tcp_port) : '-', 6, 'red');
    const rs = this.q('[data-mv-restart]');
    if (s.restart) setDotAlarm(rs, 'RESTART MV: TSL settings take effect after the multiviewer restarts', 10);
    else { clearDotAlarm(rs); setDotName(rs, s.tsl.enable ? 'LISTENING' : 'OFF', 10, s.tsl.enable ? 'green' : 'red'); }
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.root.contains(el)) return null;
    const h = el as HTMLElement, s = mv.s;
    const does = 'mxl-multiviewer over its HTTP API; tile sources by NMOS IS-05 (MXL transport)';
    const m = h.closest<HTMLElement>('[data-mv-mem]')?.dataset.mvMem;
    if (m) return { module: 'X745 MV LAYOUT', does, control: `MEMORY ${m}`, value: s?.memories[+m - 1] ? 'stored' : 'empty', method: 'POST', path: '/api/mv', body: { recall: +m }, parameter: `mv/memory/${m}/recall` };
    if (h.closest('[data-mv-store]')) return { module: 'X745 MV LAYOUT', does, control: 'STORE', value: s?.layout ?? '', method: 'POST', path: '/api/mv', body: { store: 1 } };
    if (h.closest('[data-mv-bars]')) return { module: 'X746 MV TILES', does, control: 'AUDIO BARS', value: String(s ? this.tile(s)?.bars : ''), range: 'true | false', method: 'POST', path: '/api/mv', body: { bars: { on: true } } };
    if (h.closest('[data-mv-umd]')) return { module: 'X746 MV TILES', does, control: 'UMD', value: s ? this.tile(s)?.umd ?? '' : '', method: 'POST', path: '/api/mv', body: { umd: { text: 'CAM 1' } } };
    if (h.closest('[data-mv-src],[data-mv-source]')) return { module: 'X746 MV TILES', does, control: 'SOURCE', value: s ? this.tile(s)?.video?.label ?? '' : '', method: 'POST', path: '/api/mv', body: { route: { source: '<flow id>' } } };
    if (h.closest('[data-mv-tsl]')) return { module: 'X747 MV TALLY IN', does: 'TSL 5.0 into the multiviewer', control: 'TSL ON', value: String(s?.tsl.enable), range: 'true | false', method: 'POST', path: '/api/mv', body: { tsl: !s?.tsl.enable }, parameter: 'mv/tsl' };
    return null;
  }
}

/** Draws the bucket on `stage` and starts its polls (only while it shows). */
export function mount(stage: HTMLElement): void {
  new Multiviewer(stage).mount();
}
