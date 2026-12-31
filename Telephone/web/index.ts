/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the TELEPHONE (INTERCOM ▸ TELEPHONE): the M447, one module a line.
 *
 * Why: issue XTM.WBSps.ca#266 of the XTM (Ward-Beck XTM console): a SIP (Session Initiation Protocol) line in and out,
 * one mono channel each way, with the common keys.
 *
 * A module, top to bottom: the line lamp and the yellow name, the red screen of the number or the caller, the screen of
 * the codec and of the callers who wait, two bar
 * meters (CALLER, SEND), the keys ANSWER / HOLD / ON AIR / DROP, the number with DIAL (during a call: keypad tones),
 * the preset keys A to D with STORE (STORE, then a letter, keeps the name, the send sources and the chains), the send
 * sources (a source that carries the caller shows LEFT OUT), the caller chain and send chain keys, the account.
 *
 * The Tap runs the lines (apps/telephone, /api/telephone); without it the modules stay drawn, unlit.
 */
import './telephone.css';
import { setDotName, fitDots } from '../../src/views/xtm/lib/dot-name';
import { openDotMenu } from '../../src/views/xtm/lib/dot-select';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { escapeMarkup } from '../../src/core/escape-markup';
import { telephone, LINES, type LineReply } from './telephone';

/** The segments of a meter and the level of its foot, decibels relative to full scale. */
const SEGMENTS = 14, METER_FOOT_DECIBELS = -42;
/** The send sources a face shows. */
const SOURCES = 4;
/** The preset keys of a line. */
const PRESETS = ['A', 'B', 'C', 'D'];
/** The names on the chain keys, by module number of the Audio Tap's inserts. */
const INSERT_NAMES: Record<string, string> = { M425: 'GAIN', M464V: 'HPF', M466S: 'NOISE', M406L: 'LEVEL', M466L: 'LIMIT', 'AEC-1': 'ECHO' };

const top = `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M447</span></div>`;
const key = (label: string, action: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" data-tel="${action}" title="${title}">${label}</button>`;
const input = (name: string, label: string, type = 'text') =>
  `<input class="tel-input" data-tel-input="${name}" type="${type}" aria-label="${label}" placeholder="${label}" autocomplete="off" spellcheck="false">`;
const meter = (name: string, label: string) => `<div class="tel-meter-row"><span>${label}</span><div class="tel-meter" data-tel-meter="${name}">${'<i></i>'.repeat(SEGMENTS)}</div></div>`;

/** One line's module. */
function moduleHtml(index: number): string {
  const sources = Array.from({ length: SOURCES }, (_, place) => `<span class="dm-name tel-screen" data-tel-source="${place}" role="button" tabindex="0" aria-haspopup="listbox" aria-label="Send source ${place + 1}" title="Send source ${place + 1}: click for the list"></span>`).join('');
  return `<section class="wbs-mod tel-mod" data-tel-line="${index}" data-rack-units="2" style="--rack-units:2" aria-label="M447 Telephone line ${index + 1}">${top}
    <div class="tel-name"><span class="ir-lamp ir-lamp-green" data-tel-lamp><i></i></span>${input('label', `LINE ${index + 1}`)}</div>
    <span class="dm-name" data-tel-screen></span>
    <span class="dm-name" data-tel-information></span>
    ${meter('caller', 'CALLER')}${meter('send', 'SEND')}
    <div class="wbs-keys" style="--wbs-keys:2">${key('ANSWER', 'answer', 'Answer the call, off air')}${key('HOLD', 'hold', 'Cut the line both ways')}${key('ON AIR', 'on_air', 'Put the caller on the receive flow')}${key('DROP', 'drop', 'End the call')}</div>
    <div class="tel-dial">${input('number', 'NUMBER', 'tel')}${key('DIAL', 'dial', 'Dial the number; during a call, send its keys as tones')}</div>
    <div class="wbs-mod-grp tel-presets" data-title="PRESETS">${PRESETS.map((name) => `<button type="button" class="wbs-key" aria-pressed="false" data-tel-preset="${name}" title="Preset ${name}: recall, or store after STORE">${name}</button>`).join('')}${key('STORE', 'store', 'Keep this name, these send sources and chains on a preset key')}</div>
    <div class="wbs-mod-grp" data-title="SEND (MIX-MINUS)">${sources}</div>
    <div class="wbs-mod-grp tel-chain" data-title="CHAIN" data-tel-chain></div>
    <details class="tel-account"><summary>ACCOUNT</summary>${input('exchange', 'EXCHANGE')}${input('user', 'USER')}${input('password', 'PASSWORD', 'password')}
      <div class="wbs-keys" style="--wbs-keys:3">${key('SAVE', 'save', 'Register with this account')}${key('AUTO ANS', 'auto', 'Answer callers without the operator')}${key('SECURE', 'secure', 'Encrypt the signalling (TLS, port 5061) and the audio (SRTP); the line then makes and takes no plain call')}</div></details>
    <div class="wbs-mod-does">TELEPHONE</div>
  </section>`;
}

/** Sets a key lit or not. */
function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  element.classList.toggle('active', on);
  element.setAttribute('aria-pressed', String(on));
}

/** What the red screen of a line says, and whether all is well. */
function screenOf(line: LineReply): [string, 'green' | 'red'] {
  if (line.call === 'ringing') return [`RING ${line.caller}`, 'red'];
  if (line.call === 'dialling') return [`DIAL ${line.caller}`, 'green'];
  if (line.call === 'connected') return [`${line.held ? 'HELD' : line.on_air ? 'AIR' : 'OFF'} ${line.caller}`, line.on_air && !line.held ? 'red' : 'green'];
  if (line.registration === 'registered') return ['READY', 'green'];
  if (line.registration === 'registering') return ['REGISTERING', 'green'];
  if (line.registration === 'failed') return [line.error.replace('registration: ', 'REG ') || 'FAILED', 'red'];
  return ['NO ACCOUNT', 'red'];
}

/** The view. Why: the XTM (src/app.ts) mounts it on INTERCOM ▸ TELEPHONE. */
export class TelephoneView {
  /** the lines whose STORE waits for a letter */
  private storing = new Set<number>();

  constructor(private element: HTMLElement) {}

  build(): this {
    this.element.innerHTML = `<div class="wbs-bay tel-bay" data-rack-group="TELEPHONE">${Array.from({ length: LINES }, (_, index) => moduleHtml(index)).join('')}</div>`;
    telephone.onChange(() => this.paint());
    telephone.watch(this.element);
    this.element.addEventListener('click', (event) => this.click(event));
    this.element.addEventListener('keydown', (event) => this.keydown(event));
    this.element.addEventListener('change', (event) => this.change(event));
    registerApiHover((element) => this.apiOf(element));
    this.paint();
    return this;
  }

  private indexOf(element: Element): number { return Number(element.closest<HTMLElement>('[data-tel-line]')?.dataset.telLine ?? -1); }

  private field(index: number, name: string): HTMLInputElement {
    return this.element.querySelector<HTMLInputElement>(`[data-tel-line="${index}"] [data-tel-input="${name}"]`)!;
  }

  private keydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (event.key !== 'Enter') return;
    if (target.matches('[role="button"]')) this.click(event);
    else if (target.matches('[data-tel-input="number"]')) this.dial(this.indexOf(target));
  }

  private change(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target.dataset.telInput === 'label') telephone.set({ line: this.indexOf(target) + 1, label: target.value });
  }

  private dial(index: number): void {
    const number = this.field(index, 'number').value.replace(/[\s().-]/g, '');
    const line = telephone.reply.lines[index];
    if (!line || !number) return;
    telephone.set(line.call === 'connected' ? { line: index + 1, digits: number } : { line: index + 1, dial: number });
  }

  private click(event: Event): void {
    const target = event.target as HTMLElement;
    const index = this.indexOf(target);
    const line = telephone.reply.lines[index];
    if (!telephone.online || !line) return;
    const number = index + 1;
    const action = target.closest<HTMLElement>('[data-tel]')?.dataset.tel;
    if (action === 'answer') telephone.set({ line: number, answer: true });
    else if (action === 'drop') telephone.set({ line: number, drop: true });
    else if (action === 'hold') telephone.set({ line: number, hold: !line.held });
    else if (action === 'on_air') telephone.set({ line: number, on_air: !line.on_air });
    else if (action === 'auto') telephone.set({ line: number, answer_by_itself: !line.answer_by_itself });
    else if (action === 'secure') telephone.set({ line: number, secure: !line.secure });
    else if (action === 'dial') this.dial(index);
    else if (action === 'store') {
      if (!this.storing.delete(index)) this.storing.add(index);
      this.paint();
    }
    else if (action === 'save') {
      const password = this.field(index, 'password');
      telephone.set({ line: number, exchange: this.field(index, 'exchange').value, user: this.field(index, 'user').value, ...(password.value ? { password: password.value } : {}) });
      // the page does not keep the password
      password.value = '';
    }
    const preset = target.closest<HTMLElement>('[data-tel-preset]')?.dataset.telPreset;
    if (preset) telephone.set(this.storing.delete(index) ? { line: number, store_preset: preset } : { line: number, recall_preset: preset });
    const insert = target.closest<HTMLElement>('[data-tel-insert]');
    if (insert) telephone.set({ chain: { slot: insert.dataset.telSlot, index: Number(insert.dataset.telInsert), on: insert.getAttribute('aria-pressed') !== 'true' } });
    const source = target.closest<HTMLElement>('[data-tel-source]');
    if (source) {
      event.preventDefault();
      const place = Number(source.dataset.telSource);
      const choices = [{ value: '', label: 'NONE' }, ...telephone.reply.flows.filter((flow) => flow.id !== line.receive_flow).map((flow) => ({ value: flow.id, label: flow.label || flow.id }))];
      openDotMenu(source, choices, line.send[place] ?? '', (value) => {
        const send = [...line.send];
        send[place] = value;
        telephone.set({ line: number, send: send.filter(Boolean) });
      }, source, source.getAttribute('aria-label') ?? 'Send source');
    }
  }

  private paint(): void {
    const reply = telephone.reply, online = telephone.online;
    this.element.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.tel-mod button, .tel-mod input').forEach((control) => { control.disabled = !online; });
    this.element.querySelectorAll<HTMLElement>('[data-tel-line]').forEach((element) => {
      const index = Number(element.dataset.telLine), line = reply.lines[index];
      if (!line) return;
      const [words, colour] = telephone.refused ? [telephone.refused.toUpperCase(), 'red' as const] : screenOf(line);
      setDotName(element.querySelector('[data-tel-screen]'), online ? fitDots(words.toUpperCase(), 14) : 'NO TAP', 14, online ? colour : 'red');
      const waiting = line.waiting?.length ?? 0;
      const information = [line.codec ?? '', waiting ? `+${waiting} WAIT` : ''].filter(Boolean).join(' ');
      setDotName(element.querySelector('[data-tel-information]'), online ? fitDots(information.toUpperCase() || '-', 18) : '-', 18, online && information ? 'green' : 'red');
      lit(element.querySelector('[data-tel="store"]'), this.storing.has(index));
      element.querySelectorAll<HTMLElement>('[data-tel-preset]').forEach((button) => lit(button, online && !!line.presets?.includes(button.dataset.telPreset ?? '')));
      const lamp = element.querySelector('[data-tel-lamp]')!;
      lamp.classList.toggle('lit', online && (line.registration === 'registered' || line.call !== 'idle'));
      lamp.classList.toggle('tel-wink', line.call === 'ringing');
      for (const [name, level] of [['caller', line.caller_decibels], ['send', line.send_decibels]] as const) {
        const segments = Math.round(Math.max(0, Math.min(1, 1 - level / METER_FOOT_DECIBELS)) * SEGMENTS);
        element.querySelectorAll(`[data-tel-meter="${name}"] i`).forEach((segment, place) => segment.classList.toggle('lit', place < segments));
      }
      lit(element.querySelector('[data-tel="answer"]'), line.call === 'connected');
      element.querySelector('[data-tel="answer"]')!.classList.toggle('tel-wink', line.call === 'ringing');
      lit(element.querySelector('[data-tel="hold"]'), line.held);
      lit(element.querySelector('[data-tel="on_air"]'), line.on_air && !line.held);
      lit(element.querySelector('[data-tel="auto"]'), line.answer_by_itself);
      // an Audio Tap of before the secure lines has no such setting: the key stays dark and does nothing there
      const secure = element.querySelector<HTMLButtonElement>('[data-tel="secure"]')!;
      lit(secure, !!line.secure);
      secure.disabled = !online || line.secure === undefined;
      for (const name of ['label', 'exchange', 'user'] as const) {
        const field = this.field(index, name);
        if (document.activeElement !== field && !(field.closest('details')?.open && field.value)) field.value = line[name];
      }
      this.field(index, 'password').placeholder = line.password_set ? 'PASSWORD (kept)' : 'PASSWORD';
      element.querySelectorAll<HTMLElement>('[data-tel-source]').forEach((screen) => {
        const id = line.send[Number(screen.dataset.telSource)] ?? '';
        // the Tap refuses a source of more than 64 channels, and names it in the error of the line
        const refused = !!id && line.error.includes(`${id}: `);
        const label = line.left_out.includes(id) ? 'LEFT OUT' : refused ? 'REFUSED' : reply.flows.find((flow) => flow.id === id)?.label || id || '-';
        const usualTitle = (screen.dataset.telUsualTitle ??= screen.title);
        screen.title = refused ? line.error : usualTitle;
        setDotName(screen, online ? fitDots(label.toUpperCase(), 18) : '-', 18, id && !refused && !line.left_out.includes(id) ? 'green' : 'red');
      });
      const chain = element.querySelector<HTMLElement>('[data-tel-chain]')!;
      const inserts = ['caller', 'send'].flatMap((way) => (reply.chains.chains?.[`${way}${index + 1}`] ?? []).map((insert, place) => ({ ...insert, slot: `${way}${index + 1}`, place })));
      const drawn = inserts.map((insert) => `${insert.slot}.${insert.place}.${insert.module}`).join();
      if (chain.dataset.drawn !== drawn) {
        chain.dataset.drawn = drawn;
        chain.innerHTML = inserts.map((insert) => `<button type="button" class="wbs-key" data-tel-insert="${insert.place}" data-tel-slot="${escapeMarkup(insert.slot)}" title="${insert.slot.startsWith('send') ? 'Send' : 'Caller'} chain: ${escapeMarkup(insert.module)} in or out">${escapeMarkup(INSERT_NAMES[insert.module] ?? insert.module)}</button>`).join('');
      }
      chain.querySelectorAll('button').forEach((button, place) => lit(button, online && !!inserts[place]?.on));
    });
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.element.contains(element)) return null;
    const action = (element as HTMLElement).closest<HTMLElement>('[data-tel]')?.dataset.tel;
    const index = this.indexOf(element);
    const line = telephone.reply.lines[index];
    if (!action || !line || action === 'dial' || action === 'save' || action === 'store') return null;
    const [name, value, wanted] = ({
      answer: ['ANSWER', line.call, { answer: true }], drop: ['DROP', line.call, { drop: true }],
      hold: ['HOLD', String(line.held), { hold: !line.held }], on_air: ['ON AIR', String(line.on_air), { on_air: !line.on_air }],
      auto: ['AUTO ANSWER', String(line.answer_by_itself), { answer_by_itself: !line.answer_by_itself }],
      secure: ['SECURE', String(!!line.secure), { secure: !line.secure }],
    } as Record<string, [string, string, Record<string, unknown>]>)[action]!;
    return { module: `M447 LINE ${index + 1}`, does: 'One telephone line: the caller never hears their own voice', control: name, value, method: 'POST', path: '/api/telephone', body: { line: index + 1, ...wanted }, parameter: action === 'auto' || action === 'secure' ? undefined : `telephone/${index + 1}/${action}` };
  }
}
