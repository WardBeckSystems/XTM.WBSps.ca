/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The GATEWAYS bucket (MXL (Media eXchange Layer) VIDEO, XTM.WBSps.ca#199): video in and out of the MXL domain, as control. No picture: the
 * gateways keep theirs. The Tap (apps/x-gateways, /api/gateways) drives four MXL functions (MIT, their own
 * containers) over their HTTP (HyperText Transfer Protocol) and NMOS (Networked Media Open Specifications) IS-05.
 *
 *   X760 ST 2110 IN/OUT ×2   the group's name (yellow), IN / OUT (the gateway's), SOURCE (an SDP (Session Description Protocol) from DISCOVERY for
 *                            an IN, an MXL video flow for an OUT: the POOL MANAGER), ENABLE, 2022-7 RED, LOSS P / R
 *   X761 SRT (Secure Reliable Transport) IN/OUT ×2       2 wide: IN/OUT, CALLER/LISTENER, PORT, HOST and PASSPHRASE (the dot keyboard), LATENCY
 *                            (orange: a time), ENABLE, CONNECTED, the bitrate, SOURCE (an OUT)
 *   X762 SDI (Serial Digital Interface) IN/OUT ×2       IN/OUT, FORMAT, ENABLE, SIGNAL, SOURCE (an OUT)
 *   X763 INTERCOM BRIDGE     TALKER, TALK, LISTEN (lamp), TALLY OUT and its `PGM` lamp, its TSL (Television Systems
 *                            Limited tally protocol) index
 *
 * An IN's video is the gateway's own MXL flow: the POOL MANAGER's V finds it (media type video/*); the Tap lists it
 * as wbs-video-st2110-n / wbs-video-srt-n / wbs-video-sdi-n.
 */

import { dotName, setDotName } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { knobDragTravel, wheelTravel, type KnobRange } from '../../../src/modules/knob-drag';
import { knobSvg, installKnobDefinitions } from '../../../src/modules/insert-panel';
import { gateways, type GatewayState } from './gateways';
import './gateways.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (the address, #gateways), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'gateways', title: 'GATEWAYS', order: 80 };

/** LATENCY of an SRT link, milliseconds (the knob sweeps 20 … 2000; the Tap takes up to 8000). */
const LATENCY: KnobRange = { minimum: 20, maximum: 2000, step: 10, log: true };

const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A square LED push button (DESIGN.md §10): the legend above, the LED the state. */
const led = (legend: string, attributes: string, title: string) =>
  `<div class="gw-led"><span class="gw-legend">${escapeMarkup(legend)}</span><button type="button" class="wr-ams-btn" aria-pressed="false" aria-label="${escapeMarkup(legend)}" ${attributes} title="${escapeMarkup(title)}"><span></span></button></div>`;
/** A lamp with its legend. */
const lamp = (legend: string, name: string, title: string) => `<div class="gw-led"><span class="gw-legend">${escapeMarkup(legend)}</span><i class="gw-lamp" data-gw-lamp="${name}" title="${escapeMarkup(title)}"></i></div>`;
/** A red readout. */
const readout = (name: string, columns = 8) => `<div class="gw-read" data-gw-read="${name}">${dotName('', columns)}</div>`;
/** A red screen that opens the dot keyboard. */
const typed = (legend: string, name: string, title: string) => `<div class="gw-typed" data-gw-type="${name}" role="button" tabindex="0" title="${escapeMarkup(title)}"><span class="gw-legend">${escapeMarkup(legend)}</span>${dotName('', 16)}</div>`;

/** The HTML (HyperText Markup Language) of the bucket. */
function html(state: GatewayState | null): string {
  const st = (panel: number) => `<section class="wbs-mod gw-mod" data-gw-mod="st2110" data-gw-n="${panel}" aria-label="X760 ST 2110 ${panel}">
    ${top('X760')}
    <div class="gw-label" data-gw-name><span class="dm-name"></span></div>
    <div class="gw-row">${led('IN', 'data-gw-dir="ingest" disabled', 'the gateway takes ST 2110 into MXL (set in the gateway)')}${led('OUT', 'data-gw-dir="egress" disabled', 'the gateway sends an MXL flow as ST 2110 (set in the gateway)')}</div>
    ${stepHtml('SOURCE', 'source', `X760 ${panel} SOURCE`)}
    <div class="gw-row">${led('ENABLE', 'data-gw-key="enable"', 'the group runs')}${led('2022-7', 'data-gw-key="red"', 'ST 2022-7: two legs, P and R')}</div>
    <div class="gw-row">${lamp('LOSS P', 'loss_p', 'packets lost on leg P since the second before')}${lamp('LOSS R', 'loss_r', 'packets lost on leg R since the second before')}</div>
    ${readout('state')}
    <div class="wbs-mod-does">ST 2110</div>
  </section>`;
  const srt = (panel: number) => `<section class="wbs-mod gw-mod gw-srt" data-gw-mod="srt" data-gw-n="${panel}" data-rack-units="2" style="--rack-units:2" aria-label="X761 SRT ${panel}">
    ${top('X761')}
    <div class="gw-cols">
      <div class="gw-col">
        <div class="gw-row">${led('IN', 'data-gw-set="direction" data-gw-v="ingest"', 'SRT into MXL')}${led('OUT', 'data-gw-set="direction" data-gw-v="egress"', 'an MXL flow out as SRT')}</div>
        <div class="gw-row">${led('CALLER', 'data-gw-set="mode" data-gw-v="caller"', 'calls the far end')}${led('LISTEN', 'data-gw-set="mode" data-gw-v="listener"', 'waits for the far end to call')}</div>
        ${stepHtml('PORT', 'port', `X761 ${panel} PORT`, true)}
        ${typed('HOST', 'host', 'the far end a CALLER calls (click to type it)')}
        ${typed('PASSPHRASE', 'passphrase', 'AES encryption, 10 to 79 characters (click to type a new one; empty: none)')}
      </div>
      <div class="gw-col">
        <div class="gw-knob-wrap"><span class="ir-knob gw-knob" data-gw-knob="latency" tabindex="0" role="slider" aria-label="X761 ${panel} LATENCY" title="LATENCY: the SRT buffer, ms (a time: orange)"></span><span class="gw-legend">LATENCY</span>${readout('latency')}</div>
        <div class="gw-row">${led('ENABLE', 'data-gw-key="enable"', 'the channel runs')}${lamp('CONNECTED', 'connected', 'the far end is connected')}</div>
        ${readout('bitrate', 10)}
        ${stepHtml('SOURCE', 'source', `X761 ${panel} SOURCE`)}
      </div>
    </div>
    <div class="wbs-mod-does">SRT IN/OUT</div>
  </section>`;
  const sdi = (panel: number) => `<section class="wbs-mod gw-mod" data-gw-mod="sdi" data-gw-n="${panel}" aria-label="X762 SDI ${panel}">
    ${top('X762')}
    <div class="gw-row">${led('IN', 'data-gw-set="direction" data-gw-v="input"', 'SDI into MXL')}${led('OUT', 'data-gw-set="direction" data-gw-v="output"', 'an MXL flow out on SDI')}</div>
    ${stepHtml('FORMAT', 'format', `X762 ${panel} FORMAT`)}
    <div class="gw-row">${led('ENABLE', 'data-gw-key="enable"', 'the port moves video')}${lamp('SIGNAL', 'signal', 'the input is locked to a signal')}</div>
    ${stepHtml('SOURCE', 'source', `X762 ${panel} SOURCE`)}
    ${readout('state')}
    <div class="wbs-mod-does">SDI</div>
  </section>`;
  const panelIntercom = `<section class="wbs-mod gw-mod" data-gw-mod="intercom" aria-label="X763 INTERCOM BRIDGE">
    ${top('X763')}
    ${stepHtml('TALKER', 'talker', 'X763 TALKER')}
    <div class="gw-row">${led('TALK', 'data-gw-key="talk"', 'the talker talks into the INTERCOM')}</div>
    <div class="gw-row">${lamp('LISTEN', 'listen', 'someone hears the talker')}</div>
    <div class="gw-row">${led('TALLY OUT', 'data-gw-key="tally"', 'the talker gets the tally of the TSL (Television Systems Limited tally protocol) index shown below')}${lamp('PGM', 'tally_pgm', 'the talker\'s tally is on programme')}</div>
    ${readout('tally_index')}
    <div class="wbs-mod-does">INTERCOM</div>
  </section>`;
  const number = (kind: 'st2110' | 'srt' | 'sdi') => state?.[kind].length || 2;
  const list = (kind: 'st2110' | 'srt' | 'sdi', render: (number: number) => string) => Array.from({ length: number(kind) }, (_, index) => render(index + 1)).join('');
  return `<div class="wbs-bay gw-bay">${list('st2110', st)}${list('srt', srt)}${list('sdi', sdi)}${panelIntercom}</div>`;
}

/** The module's own part of the state. */
type Kind = 'st2110' | 'srt' | 'sdi' | 'intercom';
const partOf = (state: GatewayState, kind: Kind, number: number) => (kind === 'intercom' ? state.intercom : state[kind][number - 1]);

/** Gives the ring `step` of module (k, n). */
/** Gives a ring's states; never empty (a ring of none cannot step): "-" while the Tap or its list is not there. */
function optionsOf(kind: Kind, number: number, step: string, state: GatewayState | null): StepOption[] {
  const options = ringOf(kind, number, step, state);
  return options.length ? options : [['', '-', 'nothing to pick yet', [state ? '-' : 'NO TAP', '']]];
}
/** Gives the ring's states from the state (empty while there is none). */
function ringOf(kind: Kind, number: number, step: string, state: GatewayState | null): StepOption[] {
  if (!state) return [];
  if (step === 'port') return state.srt_ports.map((port): StepOption => [String(port), `PORT ${port}`, '', [String(port)]]);
  if (step === 'format') return state.sdi_formats.map((format): StepOption => [format, format, format === 'auto' ? 'the input finds its format (inputs only)' : '', [format.replace(/^(HD|4K|8K)/, '').slice(0, 8).toUpperCase(), format.startsWith('4K') ? 'UHD' : format.startsWith('HD') ? 'HD' : '']]);
  if (step === 'talker') return [['', 'NONE', 'no talker', ['NONE', '']], ...state.intercom.talkers.map((talker): StepOption => [talker.id, talker.label, talker.id, [talker.label.toUpperCase().slice(0, 8), talker.label.toUpperCase().slice(8, 16)]])];
  // SOURCE: an ST 2110 IN takes an SDP, every OUT an MXL video flow
  const part = partOf(state, kind, number) as { direction: string; source: string; source_label: string };
  const sdp = kind === 'st2110' && part.direction !== 'egress';
  const list = (sdp ? gateways.sdps : gateways.video).map((camera): StepOption => [camera.value, camera.label, camera.title, [camera.label.slice(0, 8), camera.label.slice(8, 16)]]);
  if (part.source && !list.some(([port]) => port === part.source)) list.unshift([part.source, part.source_label || part.source, part.source, [(part.source_label || 'SOURCE').toUpperCase().slice(0, 8), 'GONE']]);
  return list.length ? list : [['', 'NONE', sdp ? 'DISCOVERY has no SDP yet' : 'no MXL video flow yet', ['NONE', '']]];
}
/** The current value of ring `step` of module (k, n). */
function current(kind: Kind, number: number, step: string, state: GatewayState | null): string {
  if (!state) return '';
  if (step === 'port') return String(state.srt[number - 1]?.port ?? '');
  if (step === 'format') return state.sdi[number - 1]?.format ?? '';
  if (step === 'talker') return state.intercom.talker;
  return (partOf(state, kind, number) as { source: string }).source;
}

/** The face of the bucket. */
class GatewayView {
  /** The latency knob while a hand turns it: its module and value. */
  private turning: { number: number; value: number } | null = null;
  private drawnFor = -1;
  constructor(private root: HTMLElement) {}

  build(): void {
    installKnobDefinitions();
    this.root.dataset.rackAlign = 'centre';
    this.draw();
    gateways.onChange(() => this.paint());
    gateways.watch(this.root);
    this.root.addEventListener('click', (domEvent) => this.click(domEvent));
    this.root.addEventListener('pointerdown', (domEvent) => this.drag(domEvent));
    this.root.addEventListener('wheel', (domEvent) => this.wheel(domEvent), { passive: false });
    void gateways.videoFlows();
    void gateways.sdpList();
  }

  /** Draws the modules again (their count follows the Tap's lists). */
  private draw(): void {
    const state = gateways.state;
    this.drawnFor = state ? state.st2110.length * 100 + state.srt.length * 10 + state.sdi.length : -1;
    this.root.innerHTML = html(state);
    this.paint();
  }

  /** The module around `el`: its kind and number. */
  private moduleOf(element: Element): { kind: Kind; number: number } | null {
    const moduleElement = element.closest<HTMLElement>('[data-gw-mod]');
    return moduleElement ? { kind: moduleElement.dataset.gwMod as Kind, number: +(moduleElement.dataset.gwN ?? 1) } : null;
  }
  /** Sends `body` to module (k, n). */
  private send(kind: Kind, number: number, body: Record<string, unknown>): void {
    gateways.set({ [kind]: kind === 'intercom' ? body : { n: number, ...body } });
  }

  private click(domEvent: Event): void {
    const target = domEvent.target as HTMLElement;
    const match = this.moduleOf(target);
    const state = gateways.state;
    if (!match || !state) return;
    const typedElement = target.closest<HTMLElement>('[data-gw-type]');
    if (typedElement) {
      const field = typedElement.dataset.gwType!, channel = state.srt[match.number - 1]!;
      openDotKeyboard({ title: `X761 ${match.number} ${field.toUpperCase()}`, value: field === 'host' ? channel.host : '', maximum: field === 'host' ? 40 : 32, done: (value) => this.send('srt', match.number, { [field]: value }) });
      return;
    }
    if (target.closest('[data-step="source"] .dm-step-scr')) void Promise.all([gateways.videoFlows(), gateways.sdpList()]).then(() => this.paint());
    if (stepScreenClick(domEvent, (group) => optionsOf(match.kind, match.number, group.dataset.step!, gateways.state), (_group, value) => ({ 'gw-v': value }))) return;
    const step = target.closest<HTMLButtonElement>('button[data-step-dir]');
    if (step) {
      const kind = step.closest<HTMLElement>('.dm-step')!.dataset.step!, value = step.dataset.gwV;
      if (value === undefined || (kind === 'source' && !value)) return;
      this.send(match.kind, match.number, { [kind]: kind === 'port' ? +value : value });
      return;
    }
    const set = target.closest<HTMLElement>('[data-gw-set]');
    if (set) { this.send(match.kind, match.number, { [set.dataset.gwSet!]: set.dataset.gwV }); return; }
    const key = target.closest<HTMLElement>('[data-gw-key]');
    if (key) {
      const format = key.dataset.gwKey!;
      const part = partOf(state, match.kind, match.number) as unknown as Record<string, unknown>;
      this.send(match.kind, match.number, { [format]: !part[format] });
    }
  }

  /** Turns LATENCY by the drag law; sends once, when the hand lets go. */
  private drag(domEvent: PointerEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-gw-knob]');
    const match = element && this.moduleOf(element);
    const channel = match && gateways.state?.srt[match.number - 1];
    if (!element || !match || !channel) return;
    const startFraction = Math.log(channel.latency_ms / LATENCY.minimum) / Math.log(LATENCY.maximum / LATENCY.minimum);
    this.turning = { number: match.number, value: channel.latency_ms };
    knobDragTravel(domEvent, element, LATENCY, startFraction, (moved) => {
      const value = Math.round((LATENCY.minimum * Math.pow(LATENCY.maximum / LATENCY.minimum, Math.max(0, Math.min(1, moved)))) / 10) * 10;
      this.turning = { number: match.number, value };
      this.paintKnob(element.closest('[data-gw-mod]')!, value);
    }, (moved) => {
      const tv = this.turning;
      this.turning = null;
      if (moved && tv) this.send('srt', tv.number, { latency_ms: tv.value });
    });
  }

  private wheel(domEvent: WheelEvent): void {
    const element = (domEvent.target as HTMLElement).closest<HTMLElement>('[data-gw-knob]');
    const match = element && this.moduleOf(element);
    const camera = match && gateways.state?.srt[match.number - 1];
    if (!element || !match || !camera) return;
    domEvent.preventDefault();
    const talker = Math.max(0, Math.min(1, Math.log(camera.latency_ms / LATENCY.minimum) / Math.log(LATENCY.maximum / LATENCY.minimum) + wheelTravel(domEvent, LATENCY)));
    this.send('srt', match.number, { latency_ms: Math.round((LATENCY.minimum * Math.pow(LATENCY.maximum / LATENCY.minimum, talker)) / 10) * 10 });
  }

  /** Draws module `mod`'s orange LATENCY knob at `v` milliseconds and its readout. */
  private paintKnob(moduleElement: Element, value: number): void {
    const element = moduleElement.querySelector<HTMLElement>('[data-gw-knob]');
    const talker = Math.max(0, Math.min(1, Math.log(Math.max(value, LATENCY.minimum) / LATENCY.minimum) / Math.log(LATENCY.maximum / LATENCY.minimum)));
    if (element && element.dataset.drawn !== String(value)) { element.dataset.drawn = String(value); element.innerHTML = knobSvg(talker, { cap: 'orange' }); }
    setDotName(moduleElement.querySelector('[data-gw-read="latency"] .dm-name'), `${value} MS`, 8);
  }

  private paint(): void {
    const state = gateways.state;
    const shape = state ? state.st2110.length * 100 + state.srt.length * 10 + state.sdi.length : -1;
    if (state && shape !== this.drawnFor) { this.draw(); return; }
    const linkOf: Record<Kind, keyof GatewayState['links']> = { st2110: 'st2110', srt: 'srt', sdi: 'sdi', intercom: 'intercom' };
    this.root.querySelectorAll<HTMLElement>('[data-gw-mod]').forEach((moduleElement) => {
      const kind = moduleElement.dataset.gwMod as Kind, number = +(moduleElement.dataset.gwN ?? 1);
      const link = state?.links[linkOf[kind]];
      const on = !!link?.online;
      moduleElement.classList.toggle('gw-off', !on);
      moduleElement.title = !state ? 'Start the Ward-Beck Audio Tap: it drives the MXL functions' : !on ? `the MXL function at ${link?.url} does not answer${link?.error ? `: ${link.error}` : ''}` : gateways.error;
      const part = (state ? partOf(state, kind, number) : {}) as Record<string, unknown>;
      const lit = (selector: string, value: boolean, enabled = on) => moduleElement.querySelectorAll<HTMLButtonElement>(selector).forEach((key) => { key.classList.toggle('active', value); key.setAttribute('aria-pressed', String(value)); if (!key.hasAttribute('data-gw-dir')) key.disabled = !enabled; });
      moduleElement.querySelectorAll<HTMLElement>('[data-gw-key]').forEach((key) => lit(`[data-gw-key="${key.dataset.gwKey}"]`, !!part[key.dataset.gwKey!]));
      moduleElement.querySelectorAll<HTMLElement>('[data-gw-set]').forEach((key) => lit(`[data-gw-set="${key.dataset.gwSet}"][data-gw-v="${key.dataset.gwV}"]`, part[key.dataset.gwSet!] === key.dataset.gwV));
      moduleElement.querySelectorAll<HTMLElement>('[data-gw-dir]').forEach((button) => lit(`[data-gw-dir="${button.dataset.gwDir}"]`, part.direction === button.dataset.gwDir));
      moduleElement.querySelectorAll<HTMLElement>('[data-gw-lamp]').forEach((lamp) => { lamp.dataset.on = String(!!part[lamp.dataset.gwLamp!]); lamp.classList.toggle('gw-red', /^loss/.test(lamp.dataset.gwLamp!)); });
      const out = part.direction === 'egress' || part.direction === 'output';
      moduleElement.querySelectorAll<HTMLElement>('.dm-step').forEach((group) => {
        const step = group.dataset.step!;
        // an IN's SOURCE is its far end for SRT / SDI: dim (Rule 10, off greys out); an ST 2110 IN takes an SDP
        const dim = step === 'source' && kind !== 'st2110' && !out;
        group.classList.toggle('wbs-dim', dim);
        paintStep(group, optionsOf(kind, number, step, state), current(kind, number, step, state), (value) => ({ 'gw-v': value }), step === 'source' && !!part.source && !!part.enable);
        group.querySelectorAll<HTMLButtonElement>('button').forEach((button) => { button.disabled = !on || dim; });
      });
      setDotName(moduleElement.querySelector('[data-gw-name] .dm-name'), String(part.label || (state ? `ST 2110 ${number}` : 'NO TAP')).toUpperCase(), 8, 'yellow');
      setDotName(moduleElement.querySelector('[data-gw-read="state"] .dm-name'), String(part.state || part.active_format || '-').toUpperCase(), 8);
      if (kind === 'intercom') {
        const index = state?.intercom.tally_index;
        setDotName(moduleElement.querySelector('[data-gw-read="tally_index"] .dm-name'), `TSL ${index ?? '-'}`, 10);
      }
      if (kind === 'srt') {
        const camera = part as unknown as GatewayState['srt'][number];
        if (!this.turning || this.turning.number !== number) this.paintKnob(moduleElement, camera.latency_ms ?? 200);
        setDotName(moduleElement.querySelector('[data-gw-read="bitrate"] .dm-name'), camera.connected ? `${camera.bitrate_mbps} MB/S` : (camera.state || '-').toUpperCase(), 10);
        setDotName(moduleElement.querySelector('[data-gw-type="host"] .dm-name'), camera.mode === 'caller' ? (camera.host || 'NO HOST').toUpperCase() : 'LISTENS', 16);
        moduleElement.querySelector('[data-gw-type="host"]')?.classList.toggle('wbs-dim', camera.mode !== 'caller');
        setDotName(moduleElement.querySelector('[data-gw-type="passphrase"] .dm-name'), camera.passphrase_set ? 'SET' : 'NONE', 16, camera.passphrase_set ? 'green' : 'red');
      }
    });
  }
}

/** Mounts the bucket on `stage`. Why: the VIDEO drop-up (MXL look only) calls it once, when its key is first pushed. */
export function mount(stage: HTMLElement): void {
  new GatewayView(stage).build();
}
