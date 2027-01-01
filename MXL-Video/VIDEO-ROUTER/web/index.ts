/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VIDEO ROUTER bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#196): video flows routed the way the audio ROUTER routes sound, with
 * NMOS (Networked Media Open Specifications) IS-05 and the MXL transport. Control only: no picture. The Tap (apps/x-vrouter) sends the PATCHes; this face
 * sends keys.
 *
 *   X740 VIDEO X/Y (2 wide)   DESTINATION ring (rooms → monitors, the receivers the IS-04 rack found), its yellow name
 *                             (the dot keyboard), NOW (what it takes: green), SOURCE (a click opens the POOL MANAGER:
 *                             video flows only), eight source keys a page (BACK / NEXT), FOLLOW (video + audio in one
 *                             take), TAKE (lit while the pick is not what the monitor takes)
 *   X741 SALVOS               eight salvo keys (lit: stored; the one waiting for its time blinks), STORE and CLEAR
 *                             (armed, then a salvo key), SCHEDULE (orange: 0 … 60 s from FIRE), the screen (NOW, + n S,
 *                             the count down)
 *   X742 FABRIC MIRRORS (2)   the agent of this host (a click types it), then a row a host: name, LINK lamp, LAG (milliseconds),
 *                             MIRROR key (lit: EAGER, dark: LAZY)
 *
 * Control elements after SPOG (Like.audio SPOG: LikeDotAudio/APK.softapp.SPOG): routing-core take / salvo, the Routes/Destinations tree
 * (rooms → monitors), Routes/Schedule; none of its drawing.
 */
import './vrouter.css';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotMenu, type DotChoice } from '../../../src/views/xtm/lib/dot-select';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { registerApiHover, type ApiTarget } from '../../../src/app/api-hover';
import { videoRouter, nameOf, type VideoRouterDestination, type VideoRouterState } from './vrouter';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #vrouter), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vrouter', title: 'VIDEO ROUTER', order: 40 };

/** The source keys on a page. */
const PAGE = 8;
/** The hosts on a page of the FABRIC MIRRORS. */
const ROWS = 6;
/** The poll periods while shown (milliseconds). */
const POLL_MILLISECONDS = 1000, FABRIC_MILLISECONDS = 1000;
/** The SCHEDULE knob: 0 … 60 s, a second a step (the Tap's SCHEDULE_MAX_S). */
const SCHEDULE: KnobRange = { minimum: 0, maximum: 60, step: 1 };

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attributes: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** Sets a key lit or not (aria-pressed with it), writing only on a change. Why: the tallies read them. */
function lit(element: Element | null, on: boolean, className = 'active'): void {
  if (!element) return;
  if (element.classList.contains(className) !== on) element.classList.toggle(className, on);
  const text = String(on);
  if (element.getAttribute('aria-pressed') !== text) element.setAttribute('aria-pressed', text);
}
/** Gives the name a destination shows: its yellow name (STATEBASE, else the Tap's), else its label. */
const destinationName = (destination: VideoRouterDestination) => nameOf(destination) || destination.label;

/** The HTML (HyperText Markup Language) of the bucket. Why: drawn once; `paint` fills it from each answer. */
function html(): string {
  const sourceKeys = Array.from({ length: PAGE }, (_, index) => `<button type="button" class="wbs-key vr-src" data-vr-src-i="${index}" aria-pressed="false"></button>`).join('');
  const panelX740 = `<section class="wbs-mod vr-mod vr-xy" data-rack-units="2" style="--rack-units:2" aria-label="X740 VIDEO X/Y">
    ${top('X740')}
    ${stepHtml('DESTINATION', 'dest', 'DESTINATION')}
    <div class="wbs-mod-grp" data-title="NAME"><span class="dm-name vr-alias" data-vr-alias role="button" tabindex="0" title="The monitor's yellow name: click to type it"></span></div>
    <div class="wbs-mod-grp" data-title="NOW"><span class="dm-name vr-now" data-vr-now></span></div>
    <div class="wbs-mod-grp" data-title="SOURCE"><span class="dm-name vr-source" data-vr-source role="button" tabindex="0" aria-haspopup="listbox" title="The source: click for the POOL MANAGER (video flows)"></span></div>
    <div class="wbs-mod-grp" data-title="SOURCES"><div class="wbs-keys vr-srcs" style="--wbs-keys:4">${sourceKeys}</div>
      <div class="wbs-keys" style="--wbs-keys:2">${key('BACK', 'data-vr-page="-1"', 'the sources before')}${key('NEXT', 'data-vr-page="1"', 'the next sources')}</div></div>
    <div class="vr-run wbs-keys" style="--wbs-keys:2">${key('FOLLOW', 'data-vr-follow', 'FOLLOW: the audio twin goes with the video in the same take')}${key('TAKE', 'data-vr-take', 'TAKE: route the SOURCE to the DESTINATION (IS-05, now)', 'vr-take')}</div>
    <div class="wbs-mod-does">VIDEO X/Y</div>
  </section>`;
  const salvoKeys = Array.from({ length: 8 }, (_, index) => key(String(index + 1), `data-vr-salvo="${index + 1}"`, `SALVO ${index + 1}`, 'vr-salvo')).join('');
  const panelX741 = `<section class="wbs-mod vr-mod vr-salvos" aria-label="X741 SALVOS">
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
  const rows = Array.from({ length: ROWS }, (_, index) => `<div class="vr-fab-row" data-vr-row="${index}">
      <span class="dm-name vr-host" data-vr-host="${index}"></span>
      <span class="ir-lamp ir-lamp-green vr-link" data-vr-link="${index}" title="LINK"><i></i>LINK</span>
      <span class="dm-name vr-lag" data-vr-lag="${index}"></span>
      <button type="button" class="wbs-key vr-mirror" data-vr-mirror="${index}" aria-pressed="false" title="MIRROR: lit EAGER (every flow mirrored at once), dark LAZY (on demand)">EAGER</button>
    </div>`).join('');
  const panelX742 = `<section class="wbs-mod vr-mod vr-fabric" data-rack-units="2" style="--rack-units:2" aria-label="X742 FABRIC MIRRORS">
    ${top('X742')}
    <div class="wbs-mod-grp" data-title="AGENT"><span class="dm-name vr-agent" data-vr-agent role="button" tabindex="0" title="This host's mxl-fabrics-agent: click to type its address"></span></div>
    <div class="vr-fab-head"><span>HOST</span><span>LINK</span><span>LAG MS</span><span>MIRROR</span></div>
    <div class="vr-fab-rows">${rows}</div>
    <div class="wbs-keys" style="--wbs-keys:2">${key('BACK', 'data-vr-fpage="-1"', 'the hosts before')}${key('NEXT', 'data-vr-fpage="1"', 'the next hosts')}</div>
    <div class="wbs-mod-does">FABRIC MIRRORS</div>
  </section>`;
  return `<div class="wbs-bay vr-bay" data-rack-group="VIDEO ROUTER">${panelX740}${panelX741}${panelX742}</div>`;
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
    installKnobDefinitions();
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.vr-bay')!;
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    // Enter on a screen (a button clicks by itself)
    this.root.addEventListener('keydown', (domEvent) => { if ((domEvent as KeyboardEvent).key === 'Enter' && !(domEvent.target as Element).closest('button')) this.click(domEvent); });
    this.root.addEventListener('pointerdown', (domEvent) => this.drag(domEvent));
    this.root.addEventListener('wheel', (domEvent) => this.wheel(domEvent), { passive: false });
    videoRouter.onChange = () => this.paint();
    new ShownTimer(POLL_MILLISECONDS, () => videoRouter.poll()).watch(this.query('.vr-xy')!);
    new ShownTimer(FABRIC_MILLISECONDS, () => videoRouter.pollFabric()).watch(this.query('.vr-fabric')!);
    registerApiHover((element) => this.apiOf(element));
    this.paint();
  }

  private query<ElementType extends Element = HTMLElement>(state: string): ElementType | null { return this.root.querySelector<ElementType>(state); }
  private qa<ElementType extends Element = HTMLElement>(state: string): ElementType[] { return [...this.root.querySelectorAll<ElementType>(state)]; }

  /** The video destinations, in the ring's order. */
  private destinations(state: VideoRouterState): VideoRouterDestination[] { return state.dests.filter((destination) => destination.kind === 'video'); }
  /** The ring's states: room / monitor on two rows. */
  private destinationOptions(state: VideoRouterState): StepOption[] {
    return this.destinations(state).map((destination) => [destination.id, `${destination.room} · ${destinationName(destination)}`, destination.routed ? `takes ${destination.routed.label}` : 'takes nothing', [fitDots(destination.room, 8), fitDots(destinationName(destination), 8)]] as const);
  }

  /** Handles a click or Enter on a key or a screen. */
  private click(domEvent: Event): void {
    const target = domEvent.target as HTMLElement;
    const state = videoRouter.s;
    // the destination ring: its screen opens the list by rooms; BACK / NEXT step
    const screen = target.closest<HTMLElement>('.dm-step-scr');
    if (screen && state) {
      domEvent.preventDefault();
      const choices: DotChoice[] = this.destinations(state).map((destination) => ({ value: destination.id, label: destinationName(destination), group: destination.room, title: destination.routed ? `takes ${destination.routed.label}` : 'takes nothing' }));
      openDotMenu(screen, choices, state.dest, (value) => videoRouter.send({ dest: value }), screen.closest('.dm-step') ?? undefined, 'destination');
      return;
    }
    const step = target.closest<HTMLElement>('[data-step-dir]');
    if (step?.dataset.vrDest) { videoRouter.send({ dest: step.dataset.vrDest }); return; }
    if (target.closest('[data-vr-alias]') && state?.dest) {
      const destination = state.dests.find((destination) => destination.id === state.dest);
      if (!destination) return;
      openDotKeyboard({ title: destination.label, value: nameOf(destination), maximum: 8, words: state.dests.map(nameOf).filter(Boolean), done: (value) => { void videoRouter.setName(destination.id, value); } });
      return;
    }
    const source = target.closest<HTMLElement>('[data-vr-source]');
    if (source && state) {
      const choices: DotChoice[] = state.sources.map((source) => ({ value: `mxl:${source.flow_id}`, label: source.label, title: `${source.flow_id} · ${source.domain_id}` }));
      openDotMenu(source, choices, state.source ? `mxl:${state.source}` : '', (value) => videoRouter.send({ source: value.replace(/^mxl:/, '') }), source, 'video source');
      return;
    }
    const sourceKey = target.closest<HTMLElement>('[data-vr-src]');
    if (sourceKey?.dataset.vrSrc) { videoRouter.send({ source: sourceKey.dataset.vrSrc }); return; }
    const pageKey = target.closest<HTMLElement>('[data-vr-page]');
    if (pageKey && state) {
      const pages = Math.max(1, Math.ceil(state.sources.length / PAGE));
      this.page = (this.page + +pageKey.dataset.vrPage! + pages) % pages;
      this.paint();
      return;
    }
    if (target.closest('[data-vr-follow]') && state) { videoRouter.send({ follow: !state.follow }); return; }
    if (target.closest('[data-vr-take]')) { videoRouter.send({ take: true }); return; }
    const arm = target.closest<HTMLElement>('[data-vr-arm]')?.dataset.vrArm as 'store' | 'clear' | undefined;
    if (arm) { this.arm = this.arm === arm ? '' : arm; this.paint(); return; }
    const salvoKey = target.closest<HTMLElement>('[data-vr-salvo]')?.dataset.vrSalvo;
    if (salvoKey && state) {
      const number = +salvoKey;
      if (this.arm === 'store') videoRouter.send({ store: number });
      else if (this.arm === 'clear') videoRouter.send({ clear: number });
      else if (state.salvos[number - 1]) videoRouter.send({ fire: number });
      this.arm = '';
      this.paint();
      return;
    }
    if (target.closest('[data-vr-agent]')) {
      openDotKeyboard({ title: 'FABRICS AGENT', value: (videoRouter.f?.agent ?? '').replace(/^https?:\/\//, ''), maximum: 32, done: (value) => { if (value) videoRouter.send({ agent: value }, true); } });
      return;
    }
    const menu = target.closest<HTMLElement>('[data-vr-mirror]');
    if (menu && videoRouter.f) {
      const row = videoRouter.f.rows[this.fpage * ROWS + +menu.dataset.vrMirror!];
      if (row) videoRouter.send({ host_id: row.host_id, mode: row.mode === 'eager' ? 'lazy' : 'eager' }, true);
      return;
    }
    const fabricPage = target.closest<HTMLElement>('[data-vr-fpage]');
    if (fabricPage && videoRouter.f) {
      const pages = Math.max(1, Math.ceil(videoRouter.f.rows.length / ROWS));
      this.fpage = (this.fpage + +fabricPage.dataset.vrFpage! + pages) % pages;
      this.paint();
    }
  }

  /** SCHEDULE: dragged by the one knob law; the value goes on release. */
  private drag(domEvent: PointerEvent): void {
    const element = (domEvent.target as Element).closest<HTMLElement>('[data-vr-knob]');
    if (!element || !videoRouter.s) return;
    const startFraction = (this.sched ?? videoRouter.s.schedule_s) / SCHEDULE.maximum;
    knobDragTravel(domEvent, element, SCHEDULE, startFraction, (value) => { this.sched = Math.round(value * SCHEDULE.maximum); this.paint(); }, (moved) => {
      if (moved && this.sched !== null) videoRouter.send({ schedule_s: this.sched }).then(() => { this.sched = null; });
      else this.sched = null;
    });
  }

  /** SCHEDULE by the wheel: a second a notch. */
  private wheel(domEvent: WheelEvent): void {
    const element = (domEvent.target as Element).closest<HTMLElement>('[data-vr-knob]');
    if (!element || !videoRouter.s) return;
    domEvent.preventDefault();
    const value = Math.round(Math.max(0, Math.min(1, videoRouter.s.schedule_s / SCHEDULE.maximum + wheelTravel(domEvent, SCHEDULE))) * SCHEDULE.maximum);
    if (value !== videoRouter.s.schedule_s) { videoRouter.s.schedule_s = value; videoRouter.send({ schedule_s: value }); }
  }

  /** Paints every module from the last answers. */
  private paint(): void {
    const state = videoRouter.s;
    const now = this.query('[data-vr-now]');
    if (videoRouter.tap === false || !state) {
      setDotAlarm(now, videoRouter.tap === false ? 'NO TAP: start the Ward-Beck Audio Tap' : '', 16);
      this.qa<HTMLButtonElement>('.vr-mod button').forEach((button) => { button.disabled = videoRouter.tap === false; });
      return;
    }
    this.qa<HTMLButtonElement>('.vr-mod button').forEach((button) => { button.disabled = false; });
    // X740: the ring, the name, NOW, SOURCE, the source keys, FOLLOW, TAKE
    const destination = state.dests.find((destination) => destination.id === state.dest);
    paintStep(this.query('[data-step="dest"]')!, this.destinationOptions(state), state.dest, (value) => ({ 'vr-dest': value }), !!destination?.routed);
    setDotName(this.query('[data-vr-alias]'), destination ? destinationName(destination) : '-', 8, 'yellow');
    if (videoRouter.error) setDotAlarm(now, `REFUSED: ${videoRouter.error}`, 16);
    else if (!state.dests.length) setDotAlarm(now, state.reading ? '' : 'NO MXL RECEIVERS: none found by IS-04', 16);
    else { clearDotAlarm(now); setDotName(now, destination?.routed?.label ?? (destination ? 'NOTHING' : 'PICK A MONITOR'), 16, destination?.routed ? 'green' : 'red'); }
    const source = state.sources.find((item) => item.flow_id === state.source);
    setDotName(this.query('[data-vr-source]'), source?.label ?? (state.sources.length ? 'PICK A SOURCE' : 'NO VIDEO FLOWS'), 16, 'red');
    const pages = Math.max(1, Math.ceil(state.sources.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.qa<HTMLButtonElement>('[data-vr-src-i]').forEach((button, index) => {
      const item = state.sources[this.page * PAGE + index];
      button.dataset.vrSrc = item?.flow_id ?? '';
      button.textContent = item ? fitDots(item.label, 6) : '';
      button.title = item ? `${item.label} (${item.flow_id})` : '';
      button.disabled = !item;
      lit(button, !!item && item.flow_id === state.source);
      button.classList.toggle('live', !!item && destination?.routed?.flow_id === item.flow_id);
    });
    lit(this.query('[data-vr-follow]'), state.follow);
    lit(this.query('[data-vr-take]'), !!destination && !!source && destination.routed?.flow_id !== source.flow_id);
    // X741
    this.qa<HTMLButtonElement>('[data-vr-salvo]').forEach((button) => {
      const number = +button.dataset.vrSalvo!;
      const value = state.salvos[number - 1];
      lit(button, !!value);
      button.title = value ? `SALVO ${number}: ${value.name}, ${value.takes} routes` : `SALVO ${number}: empty`;
      button.classList.toggle('vr-wait', state.pending?.salvo === number);
    });
    lit(this.query('[data-vr-arm="store"]'), this.arm === 'store');
    lit(this.query('[data-vr-arm="clear"]'), this.arm === 'clear');
    const sched = this.sched ?? state.schedule_s;
    const knob = this.query('[data-vr-knob]')!;
    knob.innerHTML = knobSvg(sched / SCHEDULE.maximum, { cap: 'orange', ticks: 7 });
    knob.setAttribute('aria-valuenow', String(sched));
    setDotName(this.query('[data-vr-sched]'), sched ? `+${sched} S` : 'NOW', 6, 'red');
    const salvoScreen = this.query('[data-vr-sv-scr]');
    const fire = state.last && (state.last as { fire?: { sent: number; immediate: number; failed: unknown[] } }).fire;
    if (state.pending) {
      const left = Math.max(0, (state.pending.at_unix_ms - Date.now()) / 1000);
      setDotName(salvoScreen, `${state.pending.salvo} IN ${left.toFixed(1)}`, 10, 'green');
    } else if (this.arm) setDotName(salvoScreen, this.arm === 'store' ? 'STORE TO?' : 'CLEAR?', 10, 'red');
    else if (fire?.failed?.length) setDotAlarm(salvoScreen, `${fire.failed.length} FAILED: a receiver refused`, 10);
    else { clearDotAlarm(salvoScreen); setDotName(salvoScreen, fire ? `SENT ${fire.sent + fire.immediate}` : 'READY', 10, 'red'); }
    this.paintFabric();
  }

  /** Paints the FABRIC MIRRORS. */
  private paintFabric(): void {
    const fabric = videoRouter.f;
    const agent = this.query('[data-vr-agent]');
    if (fabric && !fabric.ok && fabric.error) setDotAlarm(agent, `AGENT ${fabric.error}`, 16);
    else { clearDotAlarm(agent); setDotName(agent, (fabric?.agent ?? '').replace(/^https?:\/\//, '') || 'NO AGENT', 16, fabric?.ok ? 'green' : 'red'); }
    const rows = fabric?.rows ?? [];
    const pages = Math.max(1, Math.ceil(rows.length / ROWS));
    this.fpage = Math.min(this.fpage, pages - 1);
    for (let index = 0; index < ROWS; index++) {
      const entry = rows[this.fpage * ROWS + index];
      const row = this.query(`[data-vr-row="${index}"]`)!;
      row.classList.toggle('wbs-dim', !entry);
      setDotName(this.query(`[data-vr-host="${index}"]`), entry ? (entry.me ? `*${entry.host_id}` : entry.host_id) : '', 8, entry?.me ? 'yellow' : 'red');
      const link = this.query(`[data-vr-link="${index}"]`)!;
      const up = !!entry && entry.up && entry.link_up;
      link.classList.toggle('lit', up);
      link.classList.toggle('ir-lamp-red', !!entry && !up);
      link.classList.toggle('ir-lamp-green', !entry || up);
      if (entry && !up) link.classList.add('lit');
      link.title = entry ? (up ? `${entry.host_id}: link up, ${entry.replications} replications` : `${entry.host_id}: ${entry.link_error || 'down'}`) : '';
      setDotName(this.query(`[data-vr-lag="${index}"]`), entry?.lag_ms != null ? entry.lag_ms.toFixed(entry.lag_ms < 10 ? 1 : 0) : '', 5, 'red');
      const button = this.query<HTMLButtonElement>(`[data-vr-mirror="${index}"]`)!;
      button.textContent = entry?.mode === 'lazy' ? 'LAZY' : entry?.mode === 'eager' ? 'EAGER' : '-';
      button.disabled = !entry || !entry.api;
      lit(button, entry?.mode === 'eager');
    }
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.root.contains(element)) return null;
    const item = element as HTMLElement, state = videoRouter.s;
    const does = 'Video routing: NMOS IS-05 with the MXL transport (BCP-007-03)';
    if (item.closest('[data-vr-take]')) return { module: 'X740 VIDEO X/Y', does, control: 'TAKE', value: state?.source ?? '', method: 'POST', path: '/api/vrouter', body: { take: true }, parameter: 'vrouter/take' };
    if (item.closest('[data-vr-follow]')) return { module: 'X740 VIDEO X/Y', does, control: 'FOLLOW', value: String(state?.follow), range: 'true | false', method: 'POST', path: '/api/vrouter', body: { follow: !state?.follow }, read: '/api/vrouter → follow', parameter: 'vrouter/follow' };
    const salvoKey = item.closest<HTMLElement>('[data-vr-salvo]')?.dataset.vrSalvo;
    if (salvoKey) return { module: 'X741 SALVOS', does: 'IS-05 scheduled activations: one TAI time for every route', control: `SALVO ${salvoKey}`, value: state?.salvos[+salvoKey - 1]?.name ?? 'empty', method: 'POST', path: '/api/vrouter', body: { fire: +salvoKey }, parameter: `vrouter/salvo/${salvoKey}/fire` };
    if (item.closest('[data-vr-knob]')) return { module: 'X741 SALVOS', does: 'IS-05 scheduled activations', control: 'SCHEDULE', value: `${state?.schedule_s ?? 0} s`, range: '0 … 60 s', method: 'POST', path: '/api/vrouter', body: { schedule_s: state?.schedule_s ?? 0 }, read: '/api/vrouter → schedule_s', parameter: 'vrouter/schedule_s' };
    if (item.closest('[data-vr-mirror]')) return { module: 'X742 FABRIC MIRRORS', does: 'mxl-fabrics-agent: MIRROR_MODE eager | on-demand', control: 'MIRROR', value: item.textContent ?? '', range: 'EAGER | LAZY', method: 'POST', path: '/api/vrouter/fabric', body: { host_id: '…', mode: 'lazy' } };
    return null;
  }
}

/** Draws the bucket on `stage` and starts its polls (only while it shows). */
export function mount(stage: HTMLElement): void {
  new VideoRouter(stage).mount();
}
