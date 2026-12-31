/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the TRANSPORT STREAM output (MOIP (Media over Internet Protocol) ▸ TRANSPORT STREAM): the M449.
 *
 * Why: issue XTM.WBSps.ca#275 of the XTM (Ward-Beck XTM console): console flows out as the audio of one programme of
 * an MPEG-TS (Moving Picture Experts Group Transport Stream).
 *
 * Top to bottom: the list of packet identifiers on red dot matrix, each row with its flow, coding, language and
 * meter; the lamps ON AIR / LATE / VIDEO; the programme ring; the address, video input, delay and rate screens; the
 * keys SEND / RTP (Real-time Transport Protocol) / FEC (Forward Error Correction); the SDP (Session Description
 * Protocol) text to give to the receiver.
 */
import { setDotName, fitDots } from '../../src/views/xtm/lib/dot-name';
import { openDotMenu, type DotChoice } from '../../src/views/xtm/lib/dot-select';
import { stepHtml, paintStep, stepScreenClick, type StepOption } from '../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { transportStreamOutput as output, type OutputReply, type OutputStreamSetting } from './transport-stream-output';

/** The streams of the programme that the face sets. */
const ROWS = 6;
const SEGMENTS = 20, METER_FOOT_DECIBELS = -60;
const CODINGS: readonly [string, string][] = [['mp2', 'MPEG L2'], ['aac', 'AAC'], ['ac3', 'AC-3'], ['302m', '302M']];
const LANGUAGES = ['eng', 'fra', 'spa', 'deu', 'ita', 'por', 'und'];
/** The screens that the dot keyboard sets: the setting's name, its legend and whether it is a number. */
const SCREENS: readonly [string, string, boolean][] = [['address', 'ADDRESS', false], ['video_input', 'VIDEO IN', false], ['delay_milliseconds', 'DELAY', true], ['bits_per_second', 'RATE', true]];
const PROGRAMMES: StepOption[] = Array.from({ length: 16 }, (_, place) => [String(place + 1), `PROGRAMME ${place + 1}`, 'the programme number', ['PROGRAMME', String(place + 1)]] as const);

const key = (label: string, action: string, title: string) => `<button type="button" class="wbs-key" aria-pressed="false" data-ts-out="${action}" title="${title}">${label}</button>`;
const lamp = (name: string, label: string, colour: string) => `<span class="ir-lamp ir-lamp-${colour}" data-ts-out-lamp="${name}"><i></i>${label}</span>`;
const screenHtml = (pick: string, title: string, extra = '') => `<span class="dm-name ${extra}" data-ts-out-pick="${pick}" role="button" tabindex="0" title="${title}"></span>`;

const rowHtml = (place: number) => `<div class="ts-out-row">
  <b data-ts-out-identifier="${place}"></b>${screenHtml(`flow:${place}`, 'The flow of this stream; NONE takes it out')}${screenHtml(`coding:${place}`, 'Coding')}${screenHtml(`language:${place}`, 'Language')}
  <div class="ts-meter" data-ts-out-meter="${place}">${'<i></i>'.repeat(SEGMENTS)}</div></div>`;

export function outputModuleHtml(): string {
  return `<section class="wbs-mod ts-mod ts-out-mod" data-rack-units="3" style="--rack-units:3" aria-label="M449 TRANSPORT STREAM OUTPUT">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M449</span></div>
    <div class="ts-columns">
      <div class="ts-column">
        <div class="wbs-mod-grp" data-title="PID · FLOW · CODING · LANGUAGE">${Array.from({ length: ROWS }, (_, place) => rowHtml(place)).join('')}</div>
        ${stepHtml('PROGRAMME', 'program_number', 'PROGRAMME')}
      </div>
      <div class="ts-column">
        <div class="ts-lamps">${lamp('on_air', 'ON AIR', 'red')}${lamp('late', 'LATE', 'red')}${lamp('video', 'VIDEO', 'green')}</div>
        <span class="dm-name" data-ts-out-state></span>
        ${SCREENS.map(([name, label]) => `<div class="ts-set"><span>${label}</span>${screenHtml(name, `${label}: click to type it (DELAY in milliseconds, RATE in bits a second, 0: chosen from the streams)`)}</div>`).join('')}
        <div class="wbs-keys" style="--wbs-keys:3">${key('SEND', 'enabled', 'Send the stream')}${key('RTP', 'real_time_protocol', 'The datagrams carry RTP')}${key('FEC', 'forward_error_correction', 'ST 2022-1 FEC on the ports 2 and 4 above')}</div>
        <details class="ts-description"><summary>SDP</summary><textarea data-ts-out-description aria-label="SDP text of this output" spellcheck="false" readonly></textarea></details>
      </div>
    </div>
    <div class="wbs-mod-does">STREAM OUT</div>
  </section>`;
}

/** Wires the M449 that stands inside `element`. */
export function mountOutput(element: HTMLElement): void {
  const module = element.querySelector<HTMLElement>('.ts-out-mod')!;
  const query = <ElementType extends Element = HTMLElement>(selector: string) => module.querySelector<ElementType>(selector)!;

  const paint = () => {
    const reply = output.reply, online = output.online, settings = reply.settings;
    module.querySelectorAll<HTMLButtonElement>('button').forEach((button) => { button.disabled = !online; });
    for (let place = 0; place < ROWS; place++) {
      const setting = settings.streams[place], running = reply.streams[place];
      query(`[data-ts-out-identifier="${place}"]`).textContent = running ? String(running.packet_identifier) : String(257 + place);
      const flow = reply.flows.find((one) => one.id === setting?.flow);
      const words: [string, string, number] = ['flow', setting ? (flow?.label || setting.flow) : '-', 12];
      for (const [kind, value, width] of [words, ['coding', setting ? CODINGS.find(([name]) => name === setting.coding)?.[1] ?? setting.coding : '-', 7], ['language', setting?.language ?? '-', 3]] as const) {
        setDotName(query(`[data-ts-out-pick="${kind}:${place}"]`), fitDots(String(value).toUpperCase(), width), width, running && !running.present && kind === 'flow' ? 'red' : 'green');
      }
      const segments = (level: number) => Math.round(Math.max(0, Math.min(1, 1 - level / METER_FOOT_DECIBELS)) * SEGMENTS);
      const filled = running ? segments(running.peak_decibels) : 0, top = running ? segments(running.true_peak_decibels) : 0;
      module.querySelectorAll(`[data-ts-out-meter="${place}"] i`).forEach((segment, number) => segment.classList.toggle('lit', number < filled || number === top - 1));
    }
    const late = (reply.counters.late_units ?? 0) + (reply.counters.dropped_units ?? 0) + (reply.counters.refused_units ?? 0);
    for (const [name, on] of [['on_air', reply.on_air], ['late', late > 0], ['video', (reply.video?.datagrams ?? 0) > 0]] as const) {
      query(`[data-ts-out-lamp="${name}"]`).classList.toggle('lit', online && on);
    }
    const refused = output.refused || reply.error || reply.streams.find((stream) => stream.error)?.error;
    const [words, colour]: [string, 'green' | 'red'] = !online ? ['NO TAP', 'red'] : refused ? [refused, 'red'] : !settings.enabled ? ['OFF', 'red'] : reply.on_air ? [`${(reply.bits_per_second / 1e6).toFixed(1)} MBIT/S`, 'green'] : ['STARTING', 'red'];
    setDotName(query('[data-ts-out-state]'), fitDots(words.toUpperCase(), 16), 16, colour);
    for (const [name] of SCREENS) setDotName(query(`[data-ts-out-pick="${name}"]`), online ? fitDots(String(settings[name as 'address'] || '-'), 21) : '-', 21, 'red');
    for (const name of ['enabled', 'real_time_protocol', 'forward_error_correction'] as const) {
      const button = query(`[data-ts-out="${name}"]`);
      button.classList.toggle('active', online && settings[name]);
      button.setAttribute('aria-pressed', String(online && settings[name]));
    }
    query<HTMLTextAreaElement>('[data-ts-out-description]').value = reply.sdp;
    paintStep(query('[data-step="program_number"]'), PROGRAMMES, String(settings.program_number), (value) => ({ 'ts-out-step': value }), true);
  };

  /** Sets one stream; `null` takes it out. A new one takes the values of the pick and the usual others. */
  const setStream = (place: number, change: Partial<OutputStreamSetting> | null) => {
    const streams = [...output.reply.settings.streams];
    const old: Partial<OutputStreamSetting> = streams[place] ?? { coding: 'mp2', language: 'eng', channels: 2, kilobits: 192 };
    if (change === null) streams.splice(place, 1);
    else {
      const next = { ...old, ...change };
      if (change.coding) next.kilobits = change.coding === '302m' ? 0 : 192;
      streams[Math.min(place, streams.length)] = next as OutputStreamSetting;
    }
    // the output stops when its last stream is taken out
    void output.set(streams.length ? { streams } : { enabled: false, streams });
  };

  const choicesOf = (pick: string, reply: OutputReply): { choices: DotChoice[]; current: string; take: (value: string) => void } => {
    const [kind, row] = pick.split(':') as [string, string];
    const place = Number(row), setting = reply.settings.streams[place];
    if (kind === 'flow') return { choices: [{ value: '', label: 'NONE' }, ...reply.flows.map((flow) => ({ value: flow.id, label: flow.label || flow.id }))], current: setting?.flow ?? '', take: (value) => { const channels = reply.flows.find((flow) => flow.id === value)?.channels ?? 2; setStream(place, value ? { flow: value, channels: setting?.channels ?? (channels < 2 ? 1 : 2) } : null); } };
    if (kind === 'coding') return { choices: CODINGS.map(([value, label]) => ({ value, label })), current: setting?.coding ?? '', take: (value) => setStream(place, { coding: value }) };
    return { choices: LANGUAGES.map((value) => ({ value, label: value.toUpperCase() })), current: setting?.language ?? '', take: (value) => setStream(place, { language: value }) };
  };

  const click = (event: Event) => {
    if (stepScreenClick(event, () => PROGRAMMES, (_group, value) => ({ 'ts-out-step': value }))) return;
    if (!output.online) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>('button, [data-ts-out-pick]');
    if (!target) return;
    const data = target.dataset, settings = output.reply.settings;
    if (data.stepDir) void output.set({ program_number: (settings.program_number - 1 + Number(data.stepDir) + PROGRAMMES.length) % PROGRAMMES.length + 1 });
    else if (data.tsOutStep !== undefined) void output.set({ program_number: Number(data.tsOutStep) });
    else if (data.tsOut) void output.set({ [data.tsOut]: !settings[data.tsOut as 'enabled'] });
    else if (data.tsOutPick) {
      const screen = SCREENS.find(([name]) => name === data.tsOutPick);
      if (screen) {
        const [name, label, isNumber] = screen;
        openDotKeyboard({ title: label, value: String(settings[name as 'address']), maximum: 21, done: (value) => void output.set({ [name]: isNumber ? Number(value) || 0 : value }) });
      } else {
        // a coding or a language needs a stream first
        const [kind, row] = data.tsOutPick.split(':');
        if (kind !== 'flow' && !settings.streams[Number(row)]) return;
        const { choices, current, take } = choicesOf(data.tsOutPick, output.reply);
        openDotMenu(target, choices, current, take, undefined, kind);
      }
    }
  };

  const apiOf = (hovered: Element): ApiTarget | null => {
    if (!module.contains(hovered)) return null;
    const action = (hovered as HTMLElement).closest<HTMLElement>('[data-ts-out]')?.dataset.tsOut;
    if (action !== 'enabled' && action !== 'forward_error_correction' && action !== 'real_time_protocol') return null;
    const value = output.reply.settings[action];
    return { module: 'M449 STREAM OUT', does: 'Console flows out as an MPEG transport stream', control: action.replace(/_/g, ' ').toUpperCase(), value: String(value), method: 'POST', path: '/api/transport-stream-output', body: { [action]: !value }, parameter: action === 'real_time_protocol' ? undefined : `transport-stream-output/${action}` };
  };

  output.onChange(paint);
  output.watch(element);
  module.addEventListener('click', click);
  module.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.target as HTMLElement).matches('[role="button"]')) click(event); });
  registerApiHover(apiOf);
  paint();
}
