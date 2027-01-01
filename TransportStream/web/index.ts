/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the TRANSPORT STREAM input (MOIP (Media over Internet Protocol) ▸ TRANSPORT STREAM): the M448.
 *
 * Why: issue XTM.WBSps.ca#268 of the XTM (Ward-Beck XTM console): an MPEG-TS (Moving Picture Experts Group Transport
 * Stream) over the network in, every audio stream of it out as a flow.
 * The datagrams may carry RTP (Real-time Transport Protocol) and be repaired by FEC (Forward Error Correction).
 *
 * Top to bottom: the audio meters with the list of packet identifiers on red dot matrix (click a row to take or leave
 * it), the lamps LOCK / ERROR / PROTECT, the programme ring, the address screens (the dot keyboard), the keys RECEIVE /
 * RTP / FEC / RESET, the buffer and offset screens, the last splice cue of SCTE (Society of Cable Telecommunications
 * Engineers) 35, the error counters, and the SDP (Session Description Protocol) box.
 *
 * The Tap receives (apps/transport-stream-receiver, /api/transport-stream); without it the module stays drawn, unlit.
 */
import './transport-stream.css';
import { setDotName, fitDots } from '../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { transportStream, type TransportStreamReply } from './transport-stream';
import { mountOutput, outputModuleHtml } from './output';

/** The streams shown at a time. */
const ROWS = 8;
/** The segments of a meter and the level of its foot, decibels relative to full scale. */
const SEGMENTS = 20, METER_FOOT_DECIBELS = -60;

/** The screens that the dot keyboard sets: the setting's name, its legend and whether it is a number. */
const SCREENS: readonly [string, string, boolean][] = [['address', 'PATH 1', false], ['second_address', 'PATH 2', false], ['video_output', 'VIDEO OUT', false], ['buffer_milliseconds', 'BUFFER', true], ['offset_milliseconds', 'OFFSET', true]];
/** The counter lamps' rows: the legend and where the number is. */
const COUNTS: readonly [string, 'counters' | 'protection', string][] = [
  ['SYNC LOSS', 'counters', 'synchronisation_losses'], ['CONTINUITY', 'counters', 'continuity_errors'], ['PAT', 'counters', 'program_association_errors'],
  ['PMT', 'counters', 'program_map_errors'], ['PID', 'counters', 'packet_identifier_errors'], ['TRANSPORT', 'counters', 'transport_errors'],
  ['CRC', 'counters', 'checksum_errors'], ['PCR', 'counters', 'clock_errors'], ['PTS', 'counters', 'presentation_time_errors'],
  ['SCRAMBLED', 'counters', 'scrambled_packets'], ['RECOVERED', 'protection', 'recovered'], ['LOST', 'protection', 'lost'],
  ['PATH 1 MISS', 'protection', 'path_one_missing'], ['PATH 2 MISS', 'protection', 'path_two_missing'],
];
/** The short names of the codings. */
const CODINGS: Record<string, string> = { Mpeg: 'MPEG', AacAdts: 'AAC', AacLatm: 'LATM', Ac3: 'AC-3', EnhancedAc3: 'E-AC-3', Pcm302m: '302M' };

const key = (label: string, action: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" data-ts="${action}" title="${title}">${label}</button>`;
const lamp = (name: string, label: string, colour: string) => `<span class="ir-lamp ir-lamp-${colour}" data-ts-lamp="${name}"><i></i>${label}</span>`;

/** One row: the packet identifier on the screen, its meter and its loudness. */
const rowHtml = (place: number) => `<div class="ts-row">
  <span class="dm-name ts-identifier" data-ts-row="${place}" role="button" tabindex="0" title="Click to take this stream or leave it"></span>
  <div class="ts-meter" data-ts-meter="${place}">${'<i></i>'.repeat(SEGMENTS)}</div><b data-ts-loudness="${place}"></b></div>`;

function moduleHtml(): string {
  const screen = ([name, label]: readonly [string, string, boolean]) => `<div class="ts-set"><span>${label}</span><span class="dm-name" data-ts-screen="${name}" role="button" tabindex="0" title="${label}: click to type it (BUFFER and OFFSET in milliseconds)"></span></div>`;
  return `<section class="wbs-mod ts-mod" data-rack-units="3" style="--rack-units:3" aria-label="M448 TRANSPORT STREAM INPUT">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M448</span></div>
    <div class="ts-columns">
      <div class="ts-column">
        <div class="wbs-mod-grp" data-title="AUDIO · PID · LUFS">${Array.from({ length: ROWS }, (_, place) => rowHtml(place)).join('')}</div>
        <div class="wbs-keys" style="--wbs-keys:2">${key('MORE ▸', 'more', 'The next eight streams')}${key('ALL', 'all', 'Take every audio stream')}</div>
        ${stepHtml('PROGRAMME', 'program', 'PROGRAMME')}
      </div>
      <div class="ts-column">
        <div class="ts-lamps">${lamp('lock', 'LOCK', 'green')}${lamp('error', 'ERROR', 'red')}${lamp('protect', 'PROTECT', 'green')}</div>
        <span class="dm-name" data-ts-state></span>
        ${SCREENS.map(screen).join('')}
        <div class="ts-set"><span>LAST CUE</span><span class="dm-name" data-ts-cue></span></div>
        <div class="wbs-keys" style="--wbs-keys:4">${key('RECEIVE', 'enabled', 'Receive the stream')}${key('RTP', 'real_time_protocol', 'The datagrams carry RTP')}${key('FEC', 'forward_error_correction', 'ST 2022-1 FEC on the ports 2 and 4 above')}${key('RESET', 'reset', 'Counters and meters start again')}</div>
        <div class="ts-counts">${COUNTS.map(([label], place) => `<span>${label}<b data-ts-count="${place}">-</b></span>`).join('')}</div>
        <details class="ts-description"><summary>SDP</summary><textarea data-ts-description aria-label="SDP text" spellcheck="false"></textarea><div class="wbs-keys" style="--wbs-keys:1">${key('TAKE', 'take', 'Take the addresses from this SDP')}</div></details>
      </div>
    </div>
    <div class="wbs-mod-does">TRANSPORT STREAM</div>
  </section>`;
}

/** Sets a key lit or not. */
function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  element.classList.toggle('active', on);
  element.setAttribute('aria-pressed', String(on));
}

/** The programmes as the ring's states. */
function programOptions(reply: TransportStreamReply): StepOption[] {
  const numbers = new Set([0, reply.settings.program, ...reply.programs.map((program) => program.number)]);
  return [...numbers].sort((first, second) => first - second).map((number) => [String(number), number ? `PROGRAMME ${number}` : 'ALL PROGRAMMES', number ? 'one programme' : 'every programme', number ? ['PROGRAMME', String(number)] : ['ALL']] as const);
}

/** Every audio stream of the programme that is taken: the list of the rows. */
function listed(reply: TransportStreamReply) {
  return reply.programs.filter((program) => !reply.settings.program || program.number === reply.settings.program).flatMap((program) => program.streams).filter((stream) => stream.coding);
}

/** The view. Why: the XTM (src/app.ts) mounts it on MOIP ▸ TRANSPORT STREAM. */
export class TransportStreamView {
  private page = 0;
  constructor(private element: HTMLElement) {}

  build(): this {
    this.element.innerHTML = `<div class="wbs-bay ts-bay" data-rack-group="TRANSPORT STREAM">${moduleHtml()}${outputModuleHtml()}</div>`;
    transportStream.onChange(() => this.paint());
    transportStream.watch(this.element);
    this.element.addEventListener('click', (event) => this.click(event));
    this.element.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.target as HTMLElement).matches('[role="button"]')) this.click(event); });
    registerApiHover((element) => this.apiOf(element));
    mountOutput(this.element);
    this.paint();
    return this;
  }

  private click(event: Event): void {
    const reply = transportStream.reply;
    if ((event.target as HTMLElement).closest('.ts-out-mod')) return;
    if (stepScreenClick(event, () => programOptions(reply), (_group, value) => ({ 'ts-step': value }))) return;
    if (!transportStream.online) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>('button, [data-ts-row], [data-ts-screen]');
    if (!target || target.closest('.ts-out-mod')) return;
    const data = target.dataset;
    const settings = reply.settings;
    if (data.stepDir) {
      const options = programOptions(reply);
      const place = options.findIndex(([value]) => value === String(settings.program));
      const next = options[(place + Number(data.stepDir) + options.length) % options.length]!;
      void transportStream.set({ program: Number(next[0]) });
    } else if (data.tsStep !== undefined) void transportStream.set({ program: Number(data.tsStep) });
    else if (data.tsRow !== undefined) {
      const stream = listed(reply)[this.page * ROWS + Number(data.tsRow)];
      if (!stream) return;
      const taken = new Set(settings.packet_identifiers ?? listed(reply).map((one) => one.packet_identifier));
      if (!taken.delete(stream.packet_identifier)) taken.add(stream.packet_identifier);
      void transportStream.set({ packet_identifiers: [...taken] });
    } else if (data.tsScreen) {
      const [name, label, isNumber] = SCREENS.find(([one]) => one === data.tsScreen)!;
      openDotKeyboard({ title: label, value: String(settings[name as 'address']), maximum: 21, done: (value) => void transportStream.set({ [name]: isNumber ? Number(value) || 0 : value }) });
    } else if (data.ts === 'more') { this.page = (this.page + 1) * ROWS < listed(reply).length ? this.page + 1 : 0; this.paint(); }
    else if (data.ts === 'all') void transportStream.set({ packet_identifiers: null });
    else if (data.ts === 'reset') void transportStream.set({ reset: true });
    else if (data.ts === 'take') void transportStream.set({ sdp: this.element.querySelector<HTMLTextAreaElement>('[data-ts-description]')!.value });
    else if (data.ts) void transportStream.set({ [data.ts]: !settings[data.ts as 'enabled'] });
  }

  private paint(): void {
    const reply = transportStream.reply, online = transportStream.online, settings = reply.settings;
    const query = <ElementType extends Element = HTMLElement>(selector: string) => this.element.querySelector<ElementType>(selector)!;
    this.element.querySelectorAll<HTMLButtonElement>('.ts-mod:not(.ts-out-mod) button').forEach((button) => { button.disabled = !online; });
    const streams = listed(reply);
    if (this.page * ROWS >= streams.length) this.page = 0;
    for (let place = 0; place < ROWS; place++) {
      const stream = streams[this.page * ROWS + place];
      const decoded = reply.streams.find((one) => one.packet_identifier === stream?.packet_identifier);
      const words = stream ? `${stream.packet_identifier} ${CODINGS[stream.coding!] ?? stream.coding} ${stream.language ?? ''}` : '';
      const screen = query(`[data-ts-row="${place}"]`);
      setDotName(screen, fitDots(words.trim().toUpperCase(), 14), 14, 'red');
      screen.classList.toggle('ts-left', !!stream && !decoded);
      const segments = (level: number) => Math.round(Math.max(0, Math.min(1, 1 - level / METER_FOOT_DECIBELS)) * SEGMENTS);
      const filled = decoded ? segments(decoded.peak_decibels) : 0, top = decoded ? segments(decoded.true_peak_decibels) : 0;
      this.element.querySelectorAll(`[data-ts-meter="${place}"] i`).forEach((segment, number) => segment.classList.toggle('lit', number < filled || number === top - 1));
      query(`[data-ts-loudness="${place}"]`).textContent = decoded && decoded.short_term > -100 ? decoded.short_term.toFixed(1) : '';
    }
    const errors = COUNTS.slice(0, 10).reduce((sum, [, group, name]) => sum + (reply[group][name] ?? 0), 0);
    for (const [name, on] of [['lock', reply.locked], ['error', errors > 0 || (reply.protection.lost ?? 0) > 0], ['protect', reply.online && (!!settings.second_address || settings.forward_error_correction)]] as const) {
      query(`[data-ts-lamp="${name}"]`).classList.toggle('lit', online && on);
    }
    const refused = transportStream.refused || reply.error || reply.streams.find((stream) => stream.error)?.error;
    const [words, colour]: [string, 'green' | 'red'] = !online ? ['NO TAP', 'red'] : refused ? [refused, 'red'] : !settings.enabled ? ['OFF', 'red'] : reply.locked ? ['LOCKED', 'green'] : reply.online ? ['NO TABLES', 'red'] : ['NO STREAM', 'red'];
    setDotName(query('[data-ts-state]'), fitDots(words.toUpperCase(), 16), 16, colour);
    for (const [name] of SCREENS) setDotName(query(`[data-ts-screen="${name}"]`), online ? fitDots(String(settings[name as 'address'] || '-'), 21) : '-', 21, 'red');
    this.paintCue(query('[data-ts-cue]'), online ? reply.cues : undefined);
    for (const name of ['enabled', 'real_time_protocol', 'forward_error_correction'] as const) lit(query(`[data-ts="${name}"]`), online && settings[name]);
    lit(query('[data-ts="all"]'), online && settings.packet_identifiers === null);
    COUNTS.forEach(([, group, name], place) => { query(`[data-ts-count="${place}"]`).textContent = online && reply[group][name] !== undefined ? String(reply[group][name]) : '-'; });
    paintStep(query('[data-step="program"]'), programOptions(reply), String(settings.program), (value) => ({ 'ts-step': value }), settings.program > 0);
  }

  /** The last splice cue in a few words; its times and the counts are in the title. A damaged one is red. */
  private paintCue(screen: HTMLElement, cues: TransportStreamReply['cues']): void {
    const last = cues?.recent[0];
    setDotName(screen, fitDots(last?.summary || '-', 21), 21, last && !last.error ? 'green' : 'red');
    const wait = last && last.seconds_to_splice !== null ? `, splice at ${last.splice_time_text}, ${last.seconds_to_splice.toFixed(1)} s after the cue` : '';
    screen.title = last ? `SCTE 35 cue of ${last.time_of_day}${wait}${last.error && `, ${last.error}`}. ${cues!.cues} good, ${cues!.damaged} damaged` : 'The last SCTE 35 splice cue: none yet';
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.element.contains(element)) return null;
    const action = (element as HTMLElement).closest<HTMLElement>('[data-ts]')?.dataset.ts;
    if (action !== 'enabled' && action !== 'forward_error_correction' && action !== 'real_time_protocol') return null;
    const value = transportStream.reply.settings[action];
    return { module: 'M448 TRANSPORT STREAM', does: 'An MPEG transport stream in, its audio to flows', control: action.replace(/_/g, ' ').toUpperCase(), value: String(value), method: 'POST', path: '/api/transport-stream', body: { [action]: !value }, parameter: action === 'real_time_protocol' ? undefined : `transport-stream/${action}` };
  }
}
