/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MULTIVIEWER bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#197): lay out the monitor wall; the picture stays in the multiviewer
 * (mxl-multiviewer, Apache-2.0, its own container). Control only. The Tap (apps/x-mv) talks to its HTTP (HyperText Transfer Protocol) API (Application Programming Interface) and sends
 * the IS-05 routes to its inputs; this face sends keys.
 *
 *   X745 `MV` LAYOUT (2 wide)   the MULTIVIEWER (its address: a click types it), HEAD 1-4, the LAYOUT ring (the book's
 *                             layouts and presets), MEMORY 1-8 (lit: stored; a push recalls) and STORE (armed, then a
 *                             memory key)
 *   X746 `MV` TILES (2 wide)    the TILE ring 1 … 32, its UMD (yellow: a click types it; empty: back to the IS-04 label),
 *                             SIGNAL and the TSL (Television Systems Limited tally protocol) lamps (`LH`, RH), NOW (what it shows), SOURCE (a click opens the POOL
 *                             MANAGER: video flows only) and eight source keys a page, AUDIO BARS
 *   X747 `MV` TALLY IN          TSL ON, the PORT ring (UDP (User Datagram Protocol); TCP (Transmission Control Protocol) is the next port), a restart alarm when the multiviewer
 *                             must restart for them
 *
 * Control elements after SPOG (Like.audio SPOG)'s multi-viewer (LikeDotAudio/APK.softapp.SPOG: layout presets, tiles, UMD (Under-Monitor Display), audio bars) and
 * its signaling editor (TSL); none of its drawing.
 */
import './mv.css';
import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotMenu, type DotChoice } from '../../../src/views/xtm/lib/dot-select';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { registerApiHover, type ApiTarget } from '../../../src/app/api-hover';
import { multiviewer, type MultiviewerState, type MultiviewerTile } from './mv';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #mv), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'mv', title: 'MULTIVIEWER', order: 50 };

/** The source keys on a page. */
const PAGE = 8;
/** The poll periods while shown (milliseconds): the multiviewer, the flows. */
const POLL_MILLISECONDS = 1000, FLOWS_MILLISECONDS = 5000;
/** The TSL ports offered on the ring (UDP; TCP the next one). 8910 is the multiviewer's default. */
const PORTS = [8910, 8900, 8920, 8930, 9000, 9800, 9910, 40001];

/** The top of a module: brand (the theme's), screw, model number. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A latching key. */
const key = (label: string, attributes: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A lamp (an IS-07 tally: its class ends in lamp, lit with `lit`). */
const lamp = (label: string, attribute: string) => `<span class="ir-lamp ir-lamp-green mv-lamp" ${attribute}><i></i>${escapeMarkup(label)}</span>`;
/** Sets a key lit or not (aria-pressed with it), writing only on a change. Why: the tallies read them. */
function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  if (element.classList.contains('active') !== on) element.classList.toggle('active', on);
  const text = String(on);
  if (element.getAttribute('aria-pressed') !== text) element.setAttribute('aria-pressed', text);
}
/** Lights a lamp in a TSL colour: 0 off, 1 red, 2 green, 3 amber. */
function tslLamp(element: Element | null, value: number | null | undefined): void {
  if (!element) return;
  const colour = value === 1 ? 'red' : value === 2 ? 'green' : value === 3 ? 'amber' : '';
  for (const colourName of ['red', 'green', 'amber']) element.classList.toggle(`ir-lamp-${colourName}`, colour ? colour === colourName : colourName === 'green');
  element.classList.toggle('lit', !!colour);
}

/** The HTML (HyperText Markup Language) of the bucket. Why: drawn once; `paint` fills it from each answer. */
function html(): string {
  const heads = [1, 2, 3, 4].map((head) => key(String(head), `data-mv-head="${head}"`, `HEAD ${head}: the output the LAYOUT keys drive`)).join('');
  const mems = Array.from({ length: 8 }, (_, index) => key(String(index + 1), `data-mv-mem="${index + 1}"`, `MEMORY ${index + 1}`)).join('');
  const panelX745 = `<section class="wbs-mod mv-mod mv-layout" data-rack-units="2" style="--rack-units:2" aria-label="X745 MV LAYOUT">
    ${top('X745')}
    <div class="wbs-mod-grp" data-title="MULTIVIEWER"><span class="dm-name mv-url" data-mv-url role="button" tabindex="0" title="The multiviewer's address: click to type it"></span></div>
    <div class="wbs-mod-grp" data-title="HEAD"><div class="wbs-keys" style="--wbs-keys:4">${heads}</div></div>
    ${stepHtml('LAYOUT', 'layout', 'LAYOUT')}
    <div class="wbs-mod-grp" data-title="MEMORY"><div class="wbs-keys mv-mems" style="--wbs-keys:4">${mems}</div></div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('STORE', 'data-mv-store', 'STORE, then a MEMORY key: keep this head\'s layout there')}</div>
    <div class="wbs-mod-does">MV LAYOUT</div>
  </section>`;
  const sourceKeys = Array.from({ length: PAGE }, (_, index) => `<button type="button" class="wbs-key mv-src" data-mv-src-i="${index}" aria-pressed="false"></button>`).join('');
  const panelX746 = `<section class="wbs-mod mv-mod mv-tiles" data-rack-units="2" style="--rack-units:2" aria-label="X746 MV TILES">
    ${top('X746')}
    ${stepHtml('TILE', 'tile', 'TILE')}
    <div class="wbs-mod-grp" data-title="UMD"><span class="dm-name mv-umd" data-mv-umd role="button" tabindex="0" title="The tile's caption: click to type it (empty: the source's IS-04 name)"></span></div>
    <div class="mv-lamps">${lamp('SIGNAL', 'data-mv-signal')}${lamp('TALLY L', 'data-mv-lh')}${lamp('TALLY R', 'data-mv-rh')}</div>
    <div class="wbs-mod-grp" data-title="NOW"><span class="dm-name mv-now" data-mv-now></span></div>
    <div class="wbs-mod-grp" data-title="SOURCE"><span class="dm-name mv-source" data-mv-source role="button" tabindex="0" aria-haspopup="listbox" title="The tile's source: click for the POOL MANAGER (video flows)"></span></div>
    <div class="wbs-mod-grp" data-title="SOURCES"><div class="wbs-keys mv-srcs" style="--wbs-keys:4">${sourceKeys}</div>
      <div class="wbs-keys" style="--wbs-keys:2">${key('BACK', 'data-mv-page="-1"', 'the sources before')}${key('NEXT', 'data-mv-page="1"', 'the next sources')}</div></div>
    <div class="wbs-keys mv-foot" style="--wbs-keys:1">${key('AUDIO BARS', 'data-mv-bars', 'AUDIO BARS on the tile')}</div>
    <div class="wbs-mod-does">MV TILES</div>
  </section>`;
  const panelX747 = `<section class="wbs-mod mv-mod mv-tally" aria-label="X747 MV TALLY IN">
    ${top('X747')}
    <div class="wbs-keys" style="--wbs-keys:1">${key('TSL ON', 'data-mv-tsl', 'TSL ON: the multiviewer listens for TSL 5.0 from the TALLY bucket', 'mv-big')}</div>
    ${stepHtml('PORT', 'port', 'TSL UDP PORT', true)}
    <div class="wbs-mod-grp" data-title="TCP"><span class="dm-name mv-tcp" data-mv-tcp></span></div>
    <div class="wbs-mod-grp" data-title="STATE"><span class="dm-name mv-restart" data-mv-restart></span></div>
    <div class="wbs-mod-does">MV TALLY IN</div>
  </section>`;
  return `<div class="wbs-bay mv-bay" data-rack-group="MULTIVIEWER">${panelX745}${panelX746}${panelX747}</div>`;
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
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    this.root.addEventListener('keydown', (domEvent) => { if ((domEvent as KeyboardEvent).key === 'Enter' && !(domEvent.target as Element).closest('button')) this.click(domEvent); });
    multiviewer.onChange = () => this.paint();
    new ShownTimer(POLL_MILLISECONDS, () => multiviewer.poll()).watch(this.root);
    new ShownTimer(FLOWS_MILLISECONDS, () => multiviewer.pollFlows()).watch(this.query('.mv-tiles')!);
    registerApiHover((element) => this.apiOf(element));
    this.paint();
  }

  private query<ElementType extends Element = HTMLElement>(selector: string): ElementType | null { return this.root.querySelector<ElementType>(selector); }
  private qa<ElementType extends Element = HTMLElement>(selector: string): ElementType[] { return [...this.root.querySelectorAll<ElementType>(selector)]; }

  /** The rings' states. */
  private layoutOptions(state: MultiviewerState): StepOption[] { return state.layouts.map((layout) => [layout, layout, `layout ${layout}`, [fitDots(layout, 8), /^WBS-\d$/.test(layout) ? 'MEMORY' : 'LAYOUT']] as const); }
  private tileOptions(selector: MultiviewerState): StepOption[] { return selector.tiles.map((tile) => [String(tile.input), `TILE ${tile.input} · ${tile.umd || '-'}`, tile.video?.state ?? '', [`TILE ${tile.input}`, fitDots(tile.umd || '-', 8)]] as const); }
  private portOptions(selector: MultiviewerState): StepOption[] {
    const port = selector.tsl.udp_port;
    const list = port && !PORTS.includes(port) ? [port, ...PORTS] : PORTS;
    return list.map((number) => [String(number), `UDP ${number}`, `TCP ${number + 1}`, [String(number)]] as const);
  }
  /** The tile picked. */
  private tile(selector: MultiviewerState): MultiviewerTile | undefined { return selector.tiles.find((tile) => tile.input === selector.tile); }

  /** Handles a click or Enter on a key or a screen. */
  private click(domEvent: Event): void {
    const selector = multiviewer.s;
    const target = domEvent.target as HTMLElement;
    if (selector && stepScreenClick(domEvent, (group) => {
      const id = group.dataset.step;
      return id === 'layout' ? this.layoutOptions(selector) : id === 'tile' ? this.tileOptions(selector) : id === 'port' ? this.portOptions(selector) : undefined;
    }, (group, value) => ({ [`mv-${group.dataset.step}`]: value }))) return;
    const step = target.closest<HTMLElement>('[data-step-dir]');
    if (step) {
      if (step.dataset.mvLayout) multiviewer.send({ layout: step.dataset.mvLayout });
      else if (step.dataset.mvTile) multiviewer.send({ tile: +step.dataset.mvTile });
      else if (step.dataset.mvPort) multiviewer.send({ tsl_port: +step.dataset.mvPort });
      return;
    }
    if (target.closest('[data-mv-url]')) {
      openDotKeyboard({ title: 'MULTIVIEWER', value: (selector?.url ?? '').replace(/^https?:\/\//, ''), maximum: 32, done: (value) => { if (value) multiviewer.send({ url: value }); } });
      return;
    }
    const head = target.closest<HTMLElement>('[data-mv-head]')?.dataset.mvHead;
    if (head) { multiviewer.send({ head: +head }); return; }
    if (target.closest('[data-mv-store]')) { this.storeArmed = !this.storeArmed; this.paint(); return; }
    const menu = target.closest<HTMLElement>('[data-mv-mem]')?.dataset.mvMem;
    if (menu && selector) {
      if (this.storeArmed) multiviewer.send({ store: +menu });
      else if (selector.memories[+menu - 1]) multiviewer.send({ recall: +menu });
      this.storeArmed = false;
      this.paint();
      return;
    }
    if (target.closest('[data-mv-umd]') && selector) {
      const tl = this.tile(selector);
      openDotKeyboard({ title: `TILE ${selector.tile} UMD`, value: tl?.umd_source === 'manual' ? tl.umd_text : '', maximum: 16, words: selector.tiles.map((tile) => tile.umd).filter(Boolean), done: (value) => multiviewer.send({ umd: { text: value } }) });
      return;
    }
    const source = target.closest<HTMLElement>('[data-mv-source]');
    if (source && selector) {
      const choices: DotChoice[] = multiviewer.flows.map((flow) => ({ value: `mxl:${flow.flow_id}`, label: flow.label, title: `${flow.flow_id} · ${flow.domain_id}` }));
      const current = this.tile(selector)?.video?.flow_id;
      openDotMenu(source, choices, current ? `mxl:${current}` : '', (value) => this.route(value.replace(/^mxl:/, '')), source, 'tile source');
      return;
    }
    const sourceKey = target.closest<HTMLElement>('[data-mv-src]');
    if (sourceKey?.dataset.mvSrc) { this.route(sourceKey.dataset.mvSrc); return; }
    const pageKey = target.closest<HTMLElement>('[data-mv-page]');
    if (pageKey) {
      const pages = Math.max(1, Math.ceil(multiviewer.flows.length / PAGE));
      this.page = (this.page + +pageKey.dataset.mvPage! + pages) % pages;
      this.paint();
      return;
    }
    if (target.closest('[data-mv-bars]') && selector) { multiviewer.send({ bars: { on: !this.tile(selector)?.bars } }); return; }
    if (target.closest('[data-mv-tsl]') && selector) multiviewer.send({ tsl: !selector.tsl.enable });
  }

  /** Routes flow `id` to the tile picked (an IS-05 PATCH of its input receiver, by the Tap). */
  private route(id: string): void {
    const flow = multiviewer.flows.find((flow) => flow.flow_id === id);
    multiviewer.send({ route: { source: id, domain: flow?.domain_id ?? '' } });
  }

  /** Paints every module from the last answers. */
  private paint(): void {
    const selector = multiviewer.s;
    const url = this.query('[data-mv-url]');
    if (multiviewer.tap === false || !selector) {
      setDotAlarm(url, multiviewer.tap === false ? 'NO TAP: start the Ward-Beck Audio Tap' : '', 16);
      this.qa<HTMLButtonElement>('.mv-mod button').forEach((button) => { button.disabled = multiviewer.tap === false; });
      return;
    }
    this.qa<HTMLButtonElement>('.mv-mod button').forEach((button) => { button.disabled = false; });
    if (multiviewer.error) setDotAlarm(url, `REFUSED: ${multiviewer.error}`, 16);
    else if (!selector.ok && selector.error) setDotAlarm(url, `NO MULTIVIEWER: ${selector.error}`, 16);
    else { clearDotAlarm(url); setDotName(url, (selector.label as string) || selector.url.replace(/^https?:\/\//, ''), 16, selector.ok ? 'green' : 'red'); }
    // X745
    this.qa<HTMLButtonElement>('[data-mv-head]').forEach((button) => { const head = +button.dataset.mvHead!; button.disabled = head > selector.outputs; lit(button, head === selector.head); });
    paintStep(this.query('[data-step="layout"]')!, this.layoutOptions(selector), selector.layout, (value) => ({ 'mv-layout': value }), selector.ok);
    this.qa<HTMLButtonElement>('[data-mv-mem]').forEach((button) => {
      const number = +button.dataset.mvMem!;
      lit(button, !!selector.memories[number - 1]);
      button.classList.toggle('live', selector.layout === `WBS-${number}`);
      button.title = selector.memories[number - 1] ? `MEMORY ${number}: push to recall` : `MEMORY ${number}: empty`;
    });
    lit(this.query('[data-mv-store]'), this.storeArmed);
    // X746
    const tl = this.tile(selector);
    paintStep(this.query('[data-step="tile"]')!, this.tileOptions(selector), String(selector.tile), (value) => ({ 'mv-tile': value }), tl?.video?.state === 'running');
    setDotName(this.query('[data-mv-umd]'), tl?.umd || `MV IN ${selector.tile}`, 8, 'yellow', 2, 'left', 'chars');
    const signal = this.query('[data-mv-signal]');
    const running = tl?.video?.state === 'running';
    signal?.classList.toggle('lit', !!tl?.video && tl.video.state !== 'not_routed');
    signal?.classList.toggle('ir-lamp-red', !!tl?.video && !running && tl.video.state !== 'not_routed');
    signal?.classList.toggle('ir-lamp-green', running || !tl?.video || tl.video.state === 'not_routed');
    tslLamp(this.query('[data-mv-lh]'), tl?.tsl_lh);
    tslLamp(this.query('[data-mv-rh]'), tl?.tsl_rh);
    const now = this.query('[data-mv-now]');
    if (tl?.alarm) setDotAlarm(now, `${tl.alarm}: on tile ${tl.input}`, 16);
    else {
      clearDotAlarm(now);
      const st = tl?.video?.state ?? '';
      setDotName(now, running ? (tl?.video?.label || tl?.video?.flow_id || 'RUNNING') : st ? st.replace(/_/g, ' ').toUpperCase() : '-', 16, running ? 'green' : 'red');
    }
    const current = multiviewer.flows.find((tile) => tile.flow_id === tl?.video?.flow_id);
    setDotName(this.query('[data-mv-source]'), current?.label ?? (tl?.video?.flow_id ? tl.video.label || tl.video.flow_id : multiviewer.flows.length ? 'PICK A SOURCE' : 'NO VIDEO FLOWS'), 16, 'red');
    const pages = Math.max(1, Math.ceil(multiviewer.flows.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.qa<HTMLButtonElement>('[data-mv-src-i]').forEach((button, index) => {
      const tile = multiviewer.flows[this.page * PAGE + index];
      button.dataset.mvSrc = tile?.flow_id ?? '';
      button.textContent = tile ? fitDots(tile.label, 6) : '';
      button.title = tile ? `${tile.label} (${tile.flow_id})` : '';
      button.disabled = !tile;
      lit(button, !!tile && tile.flow_id === tl?.video?.flow_id);
    });
    lit(this.query('[data-mv-bars]'), !!tl?.bars);
    this.query('[data-mv-bars]')?.toggleAttribute('disabled', !tl?.shown);
    this.query('.mv-tiles')?.classList.toggle('mv-off-layout', !!tl && !tl.shown);
    // X747
    lit(this.query('[data-mv-tsl]'), selector.tsl.enable);
    paintStep(this.query('[data-step="port"]')!, this.portOptions(selector), String(selector.tsl.udp_port ?? 8910), (value) => ({ 'mv-port': value }), selector.tsl.enable);
    this.query('[data-step="port"]')?.classList.toggle('wbs-dim', !selector.tsl.enable);
    setDotName(this.query('[data-mv-tcp]'), selector.tsl.tcp_port ? String(selector.tsl.tcp_port) : '-', 6, 'red');
    const rs = this.query('[data-mv-restart]');
    if (selector.restart) setDotAlarm(rs, 'RESTART MV: TSL settings take effect after the multiviewer restarts', 10);
    else { clearDotAlarm(rs); setDotName(rs, selector.tsl.enable ? 'LISTENING' : 'OFF', 10, selector.tsl.enable ? 'green' : 'red'); }
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.root.contains(element)) return null;
    const head = element as HTMLElement, selector = multiviewer.s;
    const does = 'mxl-multiviewer over its HTTP API; tile sources by NMOS IS-05 (MXL transport)';
    const menu = head.closest<HTMLElement>('[data-mv-mem]')?.dataset.mvMem;
    if (menu) return { module: 'X745 MV LAYOUT', does, control: `MEMORY ${menu}`, value: selector?.memories[+menu - 1] ? 'stored' : 'empty', method: 'POST', path: '/api/mv', body: { recall: +menu }, parameter: `mv/memory/${menu}/recall` };
    if (head.closest('[data-mv-store]')) return { module: 'X745 MV LAYOUT', does, control: 'STORE', value: selector?.layout ?? '', method: 'POST', path: '/api/mv', body: { store: 1 } };
    if (head.closest('[data-mv-bars]')) return { module: 'X746 MV TILES', does, control: 'AUDIO BARS', value: String(selector ? this.tile(selector)?.bars : ''), range: 'true | false', method: 'POST', path: '/api/mv', body: { bars: { on: true } } };
    if (head.closest('[data-mv-umd]')) return { module: 'X746 MV TILES', does, control: 'UMD', value: selector ? this.tile(selector)?.umd ?? '' : '', method: 'POST', path: '/api/mv', body: { umd: { text: 'CAM 1' } } };
    if (head.closest('[data-mv-src],[data-mv-source]')) return { module: 'X746 MV TILES', does, control: 'SOURCE', value: selector ? this.tile(selector)?.video?.label ?? '' : '', method: 'POST', path: '/api/mv', body: { route: { source: '<flow id>' } } };
    if (head.closest('[data-mv-tsl]')) return { module: 'X747 MV TALLY IN', does: 'TSL 5.0 into the multiviewer', control: 'TSL ON', value: String(selector?.tsl.enable), range: 'true | false', method: 'POST', path: '/api/mv', body: { tsl: !selector?.tsl.enable }, parameter: 'mv/tsl' };
    return null;
  }
}

/** Draws the bucket on `stage` and starts its polls (only while it shows). */
export function mount(stage: HTMLElement): void {
  new Multiviewer(stage).mount();
}
