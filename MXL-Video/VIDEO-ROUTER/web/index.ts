/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VIDEO ROUTER bucket (MXL VIDEO, XTM.WBSps.ca#196): video flows routed the way the audio ROUTER routes sound, with
 * NMOS IS-05 and the MXL transport. Control only: no picture. The Tap (apps/x-vrouter) sends the PATCHes; this face
 * sends keys.
 *
 *   X740 VIDEO X/Y (2 wide)   DESTINATION ring (rooms → monitors, the receivers the IS-04 rack found), its yellow name
 *                             (the dot keyboard), NOW (what it takes: green), SOURCE (a click opens the POOL MANAGER:
 *                             video flows only), eight source keys a page (BACK / NEXT), FOLLOW (video + audio in one
 *                             take), TAKE (lit while the pick is not what the monitor takes)
 *   X741 SALVOS               eight salvo keys (lit: stored; the one waiting for its time blinks), STORE and CLEAR
 *                             (armed, then a salvo key), SCHEDULE (orange: 0 … 60 s from FIRE), the screen (NOW, + n S,
 *                             the count down)
 *   X742 FABRIC MIRRORS (2)   the agent of this host (a click types it), then a row a host: name, LINK lamp, LAG (ms),
 *                             MIRROR key (lit: EAGER, dark: LAZY)
 *
 * Control elements after SPOG (LikeDotAudio/APK.softapp.SPOG): routing-core take / salvo, the Routes/Destinations tree
 * (rooms → monitors), Routes/Schedule; none of its drawing.
 */
import './vrouter.css';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotMenu, type DotChoice } from '../../../src/views/xtm/lib/dot-select';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragT, wheelT, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefs } from '../../../src/modules/insert-panel';
import { registerApiHover, type ApiTarget } from '../../../src/app/api-hover';
import { esc } from '../../../src/modules/wbs-module';
import { vr, nameOf, type VrDest, type VrState } from './vrouter';

/** The bucket: its id (the address, #vrouter), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vrouter', title: 'VIDEO ROUTER', order: 40 };

/** The source keys on a page. */
const PAGE = 8;
/** The hosts on a page of the FABRIC MIRRORS. */
const ROWS = 6;
/** The poll periods while shown (ms). */
const POLL_MS = 1000, FABRIC_MS = 1000;
/** The SCHEDULE knob: 0 … 60 s, a second a step (the Tap's SCHEDULE_MAX_S). */
const SCHEDULE: KnobRange = { min: 0, max: 60, step: 1 };

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attrs: string, title: string, cls = '') =>
  `<button type="button" class="wbs-key${cls ? ` ${cls}` : ''}" aria-pressed="false" ${attrs} title="${esc(title)}">${esc(label)}</button>`;
/** Sets a key lit or not (aria-pressed with it), writing only on a change. Why: the tallies read them. */
function lit(el: Element | null, on: boolean, cls = 'active'): void {
  if (!el) return;
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
  const a = String(on);
  if (el.getAttribute('aria-pressed') !== a) el.setAttribute('aria-pressed', a);
}
/** Gives the name a destination shows: its yellow name (STATEBASE, else the Tap's), else its label. */
const destName = (d: VrDest) => nameOf(d) || d.label;

/** The HTML of the bucket. Why: drawn once; `paint` fills it from each answer. */
function html(): string {
  const srcKeys = Array.from({ length: PAGE }, (_, i) => `<button type="button" class="wbs-key vr-src" data-vr-src-i="${i}" aria-pressed="false"></button>`).join('');
  const x740 = `<section class="wbs-mod vr-mod vr-xy" data-rack-units="2" style="--rack-units:2" aria-label="X740 VIDEO X/Y">
    ${top('X740')}
    ${stepHtml('DESTINATION', 'dest', 'DESTINATION')}
    <div class="wbs-mod-grp" data-title="NAME"><span class="dm-name vr-alias" data-vr-alias role="button" tabindex="0" title="The monitor's yellow name: click to type it"></span></div>
    <div class="wbs-mod-grp" data-title="NOW"><span class="dm-name vr-now" data-vr-now></span></div>
    <div class="wbs-mod-grp" data-title="SOURCE"><span class="dm-name vr-source" data-vr-source role="button" tabindex="0" aria-haspopup="listbox" title="The source: click for the POOL MANAGER (video flows)"></span></div>
    <div class="wbs-mod-grp" data-title="SOURCES"><div class="wbs-keys vr-srcs" style="--wbs-keys:4">${srcKeys}</div>
      <div class="wbs-keys" style="--wbs-keys:2">${key('BACK', 'data-vr-page="-1"', 'the sources before')}${key('NEXT', 'data-vr-page="1"', 'the next sources')}</div></div>
    <div class="vr-run wbs-keys" style="--wbs-keys:2">${key('FOLLOW', 'data-vr-follow', 'FOLLOW: the audio twin goes with the video in the same take')}${key('TAKE', 'data-vr-take', 'TAKE: route the SOURCE to the DESTINATION (IS-05, now)', 'vr-take')}</div>
    <div class="wbs-mod-does">VIDEO X/Y</div>
  </section>`;
  const salvoKeys = Array.from({ length: 8 }, (_, i) => key(String(i + 1), `data-vr-salvo="${i + 1}"`, `SALVO ${i + 1}`, 'vr-salvo')).join('');
  const x741 = `<section class="wbs-mod vr-mod vr-salvos" aria-label="X741 SALVOS">
    ${top('X741')}
    <div class="wbs-mod-grp" data-title="SALVO"><span class="dm-name vr-sv-scr" data-vr-sv-scr></span></div>
    <div class="wbs-mod-grp" data-title="FIRE"><div class="wbs-keys vr-sv-keys" style="--wbs-keys:4">${salvoKeys}</div></div>
    <div class="wbs-keys" style="--wbs-keys:2">${key('STORE', 'data-vr-arm="store"', 'STORE, then a salvo key: keep every MXL route there')}${key('CLEAR', 'data-vr-arm="clear"', 'CLEAR, then a salvo key: empty it')}</div>
    <div class="wbs-mod-grp vr-sched" data-title="SCHEDULE"><div class="vr-sched-row">
      <span class="ir-knob vr-knob" data-vr-knob="schedule" tabindex="0" role="slider" aria-label="SCHEDULE" aria-valuemin="0" aria-valuemax="60" title="SCHEDULE: the salvo switches this long after FIRE (all at one TAI time)"></span>
      <span class="dm-name vr-sched-scr" data-vr-sched></span>
    </div></div>
    <div class="wbs-mod-does">SALVOS</div>
  </section>`;
  const rows = Array.from({ length: ROWS }, (_, i) => `<div class="vr-fab-row" data-vr-row="${i}">
      <span class="dm-name vr-host" data-vr-host="${i}"></span>
      <span class="ir-lamp ir-lamp-green vr-link" data-vr-link="${i}" title="LINK"><i></i>LINK</span>
      <span class="dm-name vr-lag" data-vr-lag="${i}"></span>
      <button type="button" class="wbs-key vr-mirror" data-vr-mirror="${i}" aria-pressed="false" title="MIRROR: lit EAGER (every flow mirrored at once), dark LAZY (on demand)">EAGER</button>
    </div>`).join('');
  const x742 = `<section class="wbs-mod vr-mod vr-fabric" data-rack-units="2" style="--rack-units:2" aria-label="X742 FABRIC MIRRORS">
    ${top('X742')}
    <div class="wbs-mod-grp" data-title="AGENT"><span class="dm-name vr-agent" data-vr-agent role="button" tabindex="0" title="This host's mxl-fabrics-agent: click to type its address"></span></div>
    <div class="vr-fab-head"><span>HOST</span><span>LINK</span><span>LAG MS</span><span>MIRROR</span></div>
    <div class="vr-fab-rows">${rows}</div>
    <div class="wbs-keys" style="--wbs-keys:2">${key('BACK', 'data-vr-fpage="-1"', 'the hosts before')}${key('NEXT', 'data-vr-fpage="1"', 'the next hosts')}</div>
    <div class="wbs-mod-does">FABRIC MIRRORS</div>
  </section>`;
  return `<div class="wbs-bay vr-bay" data-rack-group="VIDEO ROUTER">${x740}${x741}${x742}</div>`;
}

/** The face. */
class VideoRouter {
  private root!: HTMLElement;
  /** the source page and the fabric page shown */
  private page = 0;
  private fpage = 0;
  /** STORE or CLEAR armed ('' none) */
  private arm: '' | 'store' | 'clear' = '';
  /** the SCHEDULE as the hand has it while it turns (null: the Tap's) */
  private sched: number | null = null;

  constructor(private stage: HTMLElement) {}

  mount(): void {
    installKnobDefs();
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.vr-bay')!;
    this.root.addEventListener('click', (e) => this.click(e));
    // Enter on a screen (a button clicks by itself)
    this.root.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' && !(e.target as Element).closest('button')) this.click(e); });
    this.root.addEventListener('pointerdown', (e) => this.drag(e));
    this.root.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    vr.onChange = () => this.paint();
    new ShownTimer(POLL_MS, () => vr.poll()).watch(this.q('.vr-xy')!);
    new ShownTimer(FABRIC_MS, () => vr.pollFabric()).watch(this.q('.vr-fabric')!);
    registerApiHover((el) => this.apiOf(el));
    this.paint();
  }

  private q<T extends Element = HTMLElement>(s: string): T | null { return this.root.querySelector<T>(s); }
  private qa<T extends Element = HTMLElement>(s: string): T[] { return [...this.root.querySelectorAll<T>(s)]; }

  /** The video destinations, in the ring's order. */
  private dests(s: VrState): VrDest[] { return s.dests.filter((d) => d.kind === 'video'); }
  /** The ring's states: room / monitor on two rows. */
  private destOpts(s: VrState): StepOpt[] {
    return this.dests(s).map((d) => [d.id, `${d.room} · ${destName(d)}`, d.routed ? `takes ${d.routed.label}` : 'takes nothing', [fitDots(d.room, 8), fitDots(destName(d), 8)]] as const);
  }

  /** Handles a click or Enter on a key or a screen. */
  private click(e: Event): void {
    const t = e.target as HTMLElement;
    const s = vr.s;
    // the destination ring: its screen opens the list by rooms; BACK / NEXT step
    const scr = t.closest<HTMLElement>('.dm-step-scr');
    if (scr && s) {
      e.preventDefault();
      const choices: DotChoice[] = this.dests(s).map((d) => ({ value: d.id, label: destName(d), group: d.room, title: d.routed ? `takes ${d.routed.label}` : 'takes nothing' }));
      openDotMenu(scr, choices, s.dest, (v) => vr.send({ dest: v }), scr.closest('.dm-step') ?? undefined, 'destination');
      return;
    }
    const step = t.closest<HTMLElement>('[data-step-dir]');
    if (step?.dataset.vrDest) { vr.send({ dest: step.dataset.vrDest }); return; }
    if (t.closest('[data-vr-alias]') && s?.dest) {
      const d = s.dests.find((x) => x.id === s.dest);
      if (!d) return;
      openDotKeyboard({ title: d.label, value: nameOf(d), max: 8, words: s.dests.map(nameOf).filter(Boolean), done: (v) => { void vr.setName(d.id, v); } });
      return;
    }
    const src = t.closest<HTMLElement>('[data-vr-source]');
    if (src && s) {
      const choices: DotChoice[] = s.sources.map((x) => ({ value: `mxl:${x.flow_id}`, label: x.label, title: `${x.flow_id} · ${x.domain_id}` }));
      openDotMenu(src, choices, s.source ? `mxl:${s.source}` : '', (v) => vr.send({ source: v.replace(/^mxl:/, '') }), src, 'video source');
      return;
    }
    const sk = t.closest<HTMLElement>('[data-vr-src]');
    if (sk?.dataset.vrSrc) { vr.send({ source: sk.dataset.vrSrc }); return; }
    const pg = t.closest<HTMLElement>('[data-vr-page]');
    if (pg && s) {
      const pages = Math.max(1, Math.ceil(s.sources.length / PAGE));
      this.page = (this.page + +pg.dataset.vrPage! + pages) % pages;
      this.paint();
      return;
    }
    if (t.closest('[data-vr-follow]') && s) { vr.send({ follow: !s.follow }); return; }
    if (t.closest('[data-vr-take]')) { vr.send({ take: true }); return; }
    const arm = t.closest<HTMLElement>('[data-vr-arm]')?.dataset.vrArm as 'store' | 'clear' | undefined;
    if (arm) { this.arm = this.arm === arm ? '' : arm; this.paint(); return; }
    const sv = t.closest<HTMLElement>('[data-vr-salvo]')?.dataset.vrSalvo;
    if (sv && s) {
      const n = +sv;
      if (this.arm === 'store') vr.send({ store: n });
      else if (this.arm === 'clear') vr.send({ clear: n });
      else if (s.salvos[n - 1]) vr.send({ fire: n });
      this.arm = '';
      this.paint();
      return;
    }
    if (t.closest('[data-vr-agent]')) {
      openDotKeyboard({ title: 'FABRICS AGENT', value: (vr.f?.agent ?? '').replace(/^https?:\/\//, ''), max: 32, done: (v) => { if (v) vr.send({ agent: v }, true); } });
      return;
    }
    const m = t.closest<HTMLElement>('[data-vr-mirror]');
    if (m && vr.f) {
      const row = vr.f.rows[this.fpage * ROWS + +m.dataset.vrMirror!];
      if (row) vr.send({ host_id: row.host_id, mode: row.mode === 'eager' ? 'lazy' : 'eager' }, true);
      return;
    }
    const fp = t.closest<HTMLElement>('[data-vr-fpage]');
    if (fp && vr.f) {
      const pages = Math.max(1, Math.ceil(vr.f.rows.length / ROWS));
      this.fpage = (this.fpage + +fp.dataset.vrFpage! + pages) % pages;
      this.paint();
    }
  }

  /** SCHEDULE: dragged by the one knob law; the value goes on release. */
  private drag(e: PointerEvent): void {
    const el = (e.target as Element).closest<HTMLElement>('[data-vr-knob]');
    if (!el || !vr.s) return;
    const t0 = (this.sched ?? vr.s.schedule_s) / SCHEDULE.max;
    knobDragT(e, el, SCHEDULE, t0, (t) => { this.sched = Math.round(t * SCHEDULE.max); this.paint(); }, (moved) => {
      if (moved && this.sched !== null) vr.send({ schedule_s: this.sched }).then(() => { this.sched = null; });
      else this.sched = null;
    });
  }

  /** SCHEDULE by the wheel: a second a notch. */
  private wheel(e: WheelEvent): void {
    const el = (e.target as Element).closest<HTMLElement>('[data-vr-knob]');
    if (!el || !vr.s) return;
    e.preventDefault();
    const v = Math.round(Math.max(0, Math.min(1, vr.s.schedule_s / SCHEDULE.max + wheelT(e, SCHEDULE))) * SCHEDULE.max);
    if (v !== vr.s.schedule_s) { vr.s.schedule_s = v; vr.send({ schedule_s: v }); }
  }

  /** Paints every module from the last answers. */
  private paint(): void {
    const s = vr.s;
    const now = this.q('[data-vr-now]');
    if (vr.tap === false || !s) {
      setDotAlarm(now, vr.tap === false ? 'NO TAP: start the Ward-Beck Audio Tap' : '', 16);
      this.qa<HTMLButtonElement>('.vr-mod button').forEach((b) => { b.disabled = vr.tap === false; });
      return;
    }
    this.qa<HTMLButtonElement>('.vr-mod button').forEach((b) => { b.disabled = false; });
    // X740: the ring, the name, NOW, SOURCE, the source keys, FOLLOW, TAKE
    const d = s.dests.find((x) => x.id === s.dest);
    paintStep(this.q('[data-step="dest"]')!, this.destOpts(s), s.dest, (v) => ({ 'vr-dest': v }), !!d?.routed);
    setDotName(this.q('[data-vr-alias]'), d ? destName(d) : '-', 8, 'yellow');
    if (vr.error) setDotAlarm(now, `REFUSED: ${vr.error}`, 16);
    else if (!s.dests.length) setDotAlarm(now, s.reading ? '' : 'NO MXL RECEIVERS: none found by IS-04', 16);
    else { clearDotAlarm(now); setDotName(now, d?.routed?.label ?? (d ? 'NOTHING' : 'PICK A MONITOR'), 16, d?.routed ? 'green' : 'red'); }
    const src = s.sources.find((x) => x.flow_id === s.source);
    setDotName(this.q('[data-vr-source]'), src?.label ?? (s.sources.length ? 'PICK A SOURCE' : 'NO VIDEO FLOWS'), 16, 'red');
    const pages = Math.max(1, Math.ceil(s.sources.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.qa<HTMLButtonElement>('[data-vr-src-i]').forEach((b, i) => {
      const x = s.sources[this.page * PAGE + i];
      b.dataset.vrSrc = x?.flow_id ?? '';
      b.textContent = x ? fitDots(x.label, 6) : '';
      b.title = x ? `${x.label} (${x.flow_id})` : '';
      b.disabled = !x;
      lit(b, !!x && x.flow_id === s.source);
      b.classList.toggle('live', !!x && d?.routed?.flow_id === x.flow_id);
    });
    lit(this.q('[data-vr-follow]'), s.follow);
    lit(this.q('[data-vr-take]'), !!d && !!src && d.routed?.flow_id !== src.flow_id);
    // X741
    this.qa<HTMLButtonElement>('[data-vr-salvo]').forEach((b) => {
      const n = +b.dataset.vrSalvo!;
      const v = s.salvos[n - 1];
      lit(b, !!v);
      b.title = v ? `SALVO ${n}: ${v.name}, ${v.takes} routes` : `SALVO ${n}: empty`;
      b.classList.toggle('vr-wait', s.pending?.salvo === n);
    });
    lit(this.q('[data-vr-arm="store"]'), this.arm === 'store');
    lit(this.q('[data-vr-arm="clear"]'), this.arm === 'clear');
    const sched = this.sched ?? s.schedule_s;
    const knob = this.q('[data-vr-knob]')!;
    knob.innerHTML = knobSvg(sched / SCHEDULE.max, { cap: 'orange', ticks: 7 });
    knob.setAttribute('aria-valuenow', String(sched));
    setDotName(this.q('[data-vr-sched]'), sched ? `+${sched} S` : 'NOW', 6, 'red');
    const svScr = this.q('[data-vr-sv-scr]');
    const fire = s.last && (s.last as { fire?: { sent: number; immediate: number; failed: unknown[] } }).fire;
    if (s.pending) {
      const left = Math.max(0, (s.pending.at_unix_ms - Date.now()) / 1000);
      setDotName(svScr, `${s.pending.salvo} IN ${left.toFixed(1)}`, 10, 'green');
    } else if (this.arm) setDotName(svScr, this.arm === 'store' ? 'STORE TO?' : 'CLEAR?', 10, 'red');
    else if (fire?.failed?.length) setDotAlarm(svScr, `${fire.failed.length} FAILED: a receiver refused`, 10);
    else { clearDotAlarm(svScr); setDotName(svScr, fire ? `SENT ${fire.sent + fire.immediate}` : 'READY', 10, 'red'); }
    this.paintFabric();
  }

  /** Paints the FABRIC MIRRORS. */
  private paintFabric(): void {
    const f = vr.f;
    const agent = this.q('[data-vr-agent]');
    if (f && !f.ok && f.error) setDotAlarm(agent, `AGENT ${f.error}`, 16);
    else { clearDotAlarm(agent); setDotName(agent, (f?.agent ?? '').replace(/^https?:\/\//, '') || 'NO AGENT', 16, f?.ok ? 'green' : 'red'); }
    const rows = f?.rows ?? [];
    const pages = Math.max(1, Math.ceil(rows.length / ROWS));
    this.fpage = Math.min(this.fpage, pages - 1);
    for (let i = 0; i < ROWS; i++) {
      const r = rows[this.fpage * ROWS + i];
      const row = this.q(`[data-vr-row="${i}"]`)!;
      row.classList.toggle('wbs-dim', !r);
      setDotName(this.q(`[data-vr-host="${i}"]`), r ? (r.me ? `*${r.host_id}` : r.host_id) : '', 8, r?.me ? 'yellow' : 'red');
      const link = this.q(`[data-vr-link="${i}"]`)!;
      const up = !!r && r.up && r.link_up;
      link.classList.toggle('lit', up);
      link.classList.toggle('ir-lamp-red', !!r && !up);
      link.classList.toggle('ir-lamp-green', !r || up);
      if (r && !up) link.classList.add('lit');
      link.title = r ? (up ? `${r.host_id}: link up, ${r.replications} replications` : `${r.host_id}: ${r.link_error || 'down'}`) : '';
      setDotName(this.q(`[data-vr-lag="${i}"]`), r?.lag_ms != null ? r.lag_ms.toFixed(r.lag_ms < 10 ? 1 : 0) : '', 5, 'red');
      const m = this.q<HTMLButtonElement>(`[data-vr-mirror="${i}"]`)!;
      m.textContent = r?.mode === 'lazy' ? 'LAZY' : r?.mode === 'eager' ? 'EAGER' : '-';
      m.disabled = !r || !r.api;
      lit(m, r?.mode === 'eager');
    }
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.root.contains(el)) return null;
    const h = el as HTMLElement, s = vr.s;
    const does = 'Video routing: NMOS IS-05 with the MXL transport (BCP-007-03)';
    if (h.closest('[data-vr-take]')) return { module: 'X740 VIDEO X/Y', does, control: 'TAKE', value: s?.source ?? '', method: 'POST', path: '/api/vrouter', body: { take: true }, parameter: 'vrouter/take' };
    if (h.closest('[data-vr-follow]')) return { module: 'X740 VIDEO X/Y', does, control: 'FOLLOW', value: String(s?.follow), range: 'true | false', method: 'POST', path: '/api/vrouter', body: { follow: !s?.follow }, read: '/api/vrouter → follow', parameter: 'vrouter/follow' };
    const sv = h.closest<HTMLElement>('[data-vr-salvo]')?.dataset.vrSalvo;
    if (sv) return { module: 'X741 SALVOS', does: 'IS-05 scheduled activations: one TAI time for every route', control: `SALVO ${sv}`, value: s?.salvos[+sv - 1]?.name ?? 'empty', method: 'POST', path: '/api/vrouter', body: { fire: +sv }, parameter: `vrouter/salvo/${sv}/fire` };
    if (h.closest('[data-vr-knob]')) return { module: 'X741 SALVOS', does: 'IS-05 scheduled activations', control: 'SCHEDULE', value: `${s?.schedule_s ?? 0} s`, range: '0 … 60 s', method: 'POST', path: '/api/vrouter', body: { schedule_s: s?.schedule_s ?? 0 }, read: '/api/vrouter → schedule_s', parameter: 'vrouter/schedule_s' };
    if (h.closest('[data-vr-mirror]')) return { module: 'X742 FABRIC MIRRORS', does: 'mxl-fabrics-agent: MIRROR_MODE eager | on-demand', control: 'MIRROR', value: h.textContent ?? '', range: 'EAGER | LAZY', method: 'POST', path: '/api/vrouter/fabric', body: { host_id: '…', mode: 'lazy' } };
    return null;
  }
}

/** Draws the bucket on `stage` and starts its polls (only while it shows). */
export function mount(stage: HTMLElement): void {
  new VideoRouter(stage).mount();
}
