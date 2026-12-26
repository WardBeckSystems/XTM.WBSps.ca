/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the CHANGEOVER (FILTERS ▸ CHANGEOVER): the M445 A/V automatic changeover.
 *
 * Why: issue XTM.WBSps.ca#269 of the XTM (Ward-Beck XTM console): PRIMARY and SECONDARY probed all the time,
 * switching together on failure, by hand or by itself.
 *
 * M445 CHANGEOVER (two units), top to bottom: the alarm screen (yellow dot alarm), two meter pairs, a lamp per
 * condition per input (audio first, then video and ancillary data), the two large latching keys PRIMARY and SECONDARY, the AUTO wink key, the screen of the output.
 * M445 SOURCES (two units): the audio, video and ancillary data flow of each input, the two destinations of the VIDEO
 * ROUTER that follow, TRANSITION and RETURN.
 * M445 CONDITIONS (two units): one row a condition in priority order: its name (a click moves it up), ON, HOLD and
 * THRESHOLD.
 *
 * The Tap runs the changeover (apps/changeover, /api/changeover); without it the modules stay drawn, unlit.
 */
import './changeover.css';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../src/views/xtm/lib/dot-name';
import { openDotMenu, type DotChoice } from '../../src/views/xtm/lib/dot-select';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { changeover, CONDITIONS, SIDES, type ChangeoverReply, type Side } from './changeover';

/** The segments of a meter and the level of its foot, dBFS. */
const SEGMENTS = 20, METER_FOOT_DECIBELS = -60;
const HOLD = [0, 0.5, 1, 2, 3, 5, 10, 20, 30, 60, 120];
const TRANSITION_TIMES = [0.1, 0.2, 0.5, 1, 2, 3, 5];
const THRESHOLDS: Record<string, number[]> = {
  silence: [-90, -80, -70, -60, -50, -40, -30, -20], low_level: [-60, -50, -40, -30, -24, -18, -12, -6],
  clipping: [-12, -6, -3, -2, -1, 0], phase: [-1, -0.9, -0.8, -0.6, -0.4, -0.2, 0],
  black: [1, 2, 3, 5, 8, 10, 15, 20],
};
const SIDE_NAMES: Record<Side, string> = { primary: 'PRIMARY', secondary: 'SECONDARY' };

const top = `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M445</span></div>`;
const key = (label: string, attributes: string, title: string, className = '') =>
  `<button type="button" class="wbs-key${className ? ` ${className}` : ''}" aria-pressed="false" ${attributes} title="${title}">${label}</button>`;
/** A screen that opens a list: data-co-pick names what it sets. */
const screen = (pick: string, label: string) => `<span class="dm-name co-screen" data-co-pick="${pick}" role="button" tabindex="0" aria-haspopup="listbox" aria-label="${label}" title="${label}: click for the list"></span>`;

/** The HTML (HyperText Markup Language) of the three modules. Why: drawn once; `paint` fills them. */
function html(): string {
  const meter = (side: Side) => `<div class="co-meter-pair" data-co-meters="${side}"><span>${side === 'primary' ? 'PRI' : 'SEC'}</span>${[0, 1].map((channel) => `<div class="co-meter" data-co-meter="${channel}">${'<i></i>'.repeat(SEGMENTS)}</div>`).join('')}</div>`;
  const lamps = CONDITIONS.map(([word, name]) => `<span class="ir-lamp ir-lamp-red" data-co-lamp="primary-${word}"><i></i></span><span class="co-condition">${name}</span><span class="ir-lamp ir-lamp-red" data-co-lamp="secondary-${word}"><i></i></span>`).join('');
  const main = `<section class="wbs-mod co-mod co-main" data-rack-units="2" style="--rack-units:2" aria-label="M445 A/V Automatic Changeover">${top}
    <span class="dm-name" data-co-alarm></span>
    <div class="co-meters">${SIDES.map(meter).join('')}</div>
    <div class="co-lamps"><span class="co-head">PRI</span><span></span><span class="co-head">SEC</span>${lamps}</div>
    <div class="wbs-keys co-takes" style="--wbs-keys:2">${SIDES.map((side) => key(SIDE_NAMES[side], `data-co-take="${side}"`, `${SIDE_NAMES[side]}: take it now (sets MANUAL)`, 'co-take')).join('')}</div>
    <div class="wbs-keys" style="--wbs-keys:1">${key('AUTO', 'data-co-auto', 'AUTO: the failure conditions take the source', 'co-auto')}</div>
    <span class="dm-name" data-co-now></span>
    <div class="wbs-mod-does">CHANGEOVER</div>
  </section>`;
  const sources = SIDES.map((side) => `<div class="wbs-mod-grp" data-title="${SIDE_NAMES[side]}">${(['audio', 'video', 'ancillary'] as const).map((kind) => screen(`${side}:${kind}`, `${SIDE_NAMES[side]} ${kind.toUpperCase()}`)).join('')}</div>`).join('');
  const setup = `<section class="wbs-mod co-mod co-sources" data-rack-units="2" style="--rack-units:2" aria-label="M445 sources">${top}
    ${sources}
    <div class="wbs-mod-grp co-pair" data-title="FOLLOW TO">${screen('video_destination', 'VIDEO DESTINATION')}${screen('ancillary_destination', 'ANCILLARY DESTINATION')}</div>
    <div class="wbs-mod-grp co-pair" data-title="TRANSITION">${screen('transition', 'TRANSITION')}${screen('transition_s', 'TRANSITION TIME')}</div>
    <div class="wbs-mod-grp co-pair" data-title="RETURN">${screen('return', 'RETURN')}${screen('return_hold_s', 'RETURN HOLD')}</div>
    <div class="wbs-mod-does">SOURCES</div>
  </section>`;
  const rows = CONDITIONS.map((_, row) => `<div class="co-row" data-co-row="${row}">
      ${key('-', 'data-co-up', 'Move up: a higher priority', 'co-name')}${key('ON', 'data-co-on', 'Use this condition')}
      ${screen('hold', 'HOLD')}${screen('threshold', 'THRESHOLD')}
    </div>`).join('');
  const conditions = `<section class="wbs-mod co-mod co-conditions" data-rack-units="2" style="--rack-units:2" aria-label="M445 conditions">${top}
    <div class="co-row co-head"><span>PRIORITY</span><span>USE</span><span>HOLD</span><span>LIMIT</span></div>
    ${rows}
    <div class="wbs-mod-does">CONDITIONS</div>
  </section>`;
  return `<div class="wbs-bay co-bay" data-rack-group="CHANGEOVER">${main}${setup}${conditions}</div>`;
}

/** Sets a key lit or not. */
function lit(element: Element | null, on: boolean): void {
  if (!element) return;
  element.classList.toggle('active', on);
  element.setAttribute('aria-pressed', String(on));
}

/** The choices and the value of the screen `pick` (of condition `condition` for hold and threshold). */
function choicesOf(pick: string, reply: ChangeoverReply, condition = ''): { choices: DotChoice[]; current: string; body: (value: string) => Record<string, unknown> } {
  const numbers = (list: number[], unit: string): DotChoice[] => list.map((value) => ({ value: String(value), label: `${value} ${unit}`.trim() }));
  const [side, kind] = pick.split(':') as [Side, 'audio' | 'video' | 'ancillary' | undefined];
  if (kind) {
    const own = kind === 'audio'
      ? reply.flows.map((flow) => ({ value: flow.id, label: flow.label || flow.id }))
      : changeover.router.sources.map((flow) => ({ value: flow.flow_id, label: flow.label || flow.flow_id }));
    return { choices: [{ value: '', label: 'NONE' }, ...own], current: reply.sources[side][kind], body: (value) => ({ source: side, [kind]: value }) };
  }
  if (pick === 'video_destination' || pick === 'ancillary_destination') {
    const wanted = pick === 'video_destination' ? 'video' : 'data';
    const own = changeover.router.dests.filter((destination) => destination.kind === wanted).map((destination) => ({ value: destination.id, label: destination.label, group: destination.room }));
    return { choices: [{ value: '', label: 'NONE' }, ...own], current: reply[pick], body: (value) => ({ [pick]: value }) };
  }
  if (pick === 'transition') return { choices: [['cut', 'CUT'], ['fade', 'FADE OUT IN'], ['crossfade', 'CROSS-FADE']].map(([value, label]) => ({ value: value!, label: label! })), current: reply.transition, body: (value) => ({ transition: value }) };
  if (pick === 'transition_s') return { choices: numbers(TRANSITION_TIMES, 'S'), current: String(reply.transition_s), body: (value) => ({ transition_s: +value }) };
  if (pick === 'return') return { choices: [['automatic', 'AUTO'], ['manual', 'MANUAL'], ['none', 'NONE']].map(([value, label]) => ({ value: value!, label: label! })), current: reply.return, body: (value) => ({ return: value }) };
  if (pick === 'return_hold_s') return { choices: numbers(HOLD, 'S'), current: String(reply.return_hold_s), body: (value) => ({ return_hold_s: +value }) };
  const rule = reply.conditions[condition];
  if (pick === 'hold') return { choices: numbers(HOLD, 'S'), current: String(rule?.hold_s), body: (value) => ({ condition, hold_s: +value }) };
  return { choices: numbers(THRESHOLDS[condition] ?? [], condition === 'phase' ? '' : condition === 'black' ? '%' : 'DB'), current: String(rule?.threshold), body: (value) => ({ condition, threshold: +value }) };
}

/** The view. Why: the XTM (src/app.ts) mounts it on FILTERS ▸ CHANGEOVER. */
export class ChangeoverView {
  constructor(private element: HTMLElement) {}

  build(): this {
    this.element.innerHTML = html();
    changeover.onChange(() => this.paint());
    changeover.watch(this.element);
    this.element.addEventListener('click', (event) => this.click(event));
    this.element.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.target as Element).matches('[role="button"]')) this.click(event); });
    registerApiHover((element) => this.apiOf(element));
    void changeover.readRouter();
    this.paint();
    return this;
  }

  /** The condition of the row around `element`. */
  private conditionOf(element: Element): string {
    const row = element.closest<HTMLElement>('[data-co-row]')?.dataset.coRow;
    return row === undefined ? '' : changeover.reply.priority[+row] ?? '';
  }

  private click(event: Event): void {
    const target = event.target as HTMLElement;
    const reply = changeover.reply;
    if (!changeover.online) return;
    const take = target.closest<HTMLElement>('[data-co-take]')?.dataset.coTake;
    if (take) { changeover.set({ take }); return; }
    if (target.closest('[data-co-auto]')) { changeover.set({ automatic: !reply.automatic }); return; }
    const condition = this.conditionOf(target);
    if (target.closest('[data-co-up]')) {
      const priority = [...reply.priority];
      const at = priority.indexOf(condition);
      if (at > 0) { [priority[at - 1], priority[at]] = [priority[at]!, priority[at - 1]!]; changeover.set({ priority }); }
      return;
    }
    if (target.closest('[data-co-on]')) { changeover.set({ condition, on: !reply.conditions[condition]?.on }); return; }
    const picked = target.closest<HTMLElement>('[data-co-pick]');
    if (!picked) return;
    event.preventDefault();
    const pick = picked.dataset.coPick!;
    if (pick === 'threshold' && !THRESHOLDS[condition]) return;
    void changeover.readRouter();
    const list = choicesOf(pick, reply, condition);
    openDotMenu(picked, list.choices, list.current, (value) => changeover.set(list.body(value)), picked, picked.getAttribute('aria-label') ?? pick);
  }

  private query<ElementType extends Element = HTMLElement>(selector: string): ElementType | null { return this.element.querySelector<ElementType>(selector); }

  private paint(): void {
    const reply = changeover.reply, online = changeover.online;
    this.element.querySelectorAll<HTMLButtonElement>('.co-mod button').forEach((button) => { button.disabled = !online; });
    const alarm = this.query('[data-co-alarm]');
    const faulty = SIDES.flatMap((side) => CONDITIONS.filter(([word]) => reply.sources[side].faults[word]).map(([, name]) => `${side === 'primary' ? 'PRI' : 'SEC'} ${name}`));
    const message = changeover.refused || reply.follow_error || reply.error || [...(reply.active === 'secondary' ? ['ON SECONDARY'] : []), ...faulty].join(', ');
    if (online && message) setDotAlarm(alarm, message.toUpperCase(), 10);
    else { clearDotAlarm(alarm); setDotName(alarm, online ? 'READY' : 'NO TAP', 10, online ? 'green' : 'red'); }
    for (const side of SIDES) {
      const source = reply.sources[side];
      this.element.querySelectorAll<HTMLElement>(`[data-co-meters="${side}"] [data-co-meter]`).forEach((meter) => {
        // a mono source shows the same on both
        const level = source.dbfs[+meter.dataset.coMeter!] ?? source.dbfs[0] ?? METER_FOOT_DECIBELS;
        const segments = Math.round(Math.max(0, Math.min(1, 1 - level / METER_FOOT_DECIBELS)) * SEGMENTS);
        meter.querySelectorAll('i').forEach((segment, index) => segment.classList.toggle('lit', index < segments));
      });
      for (const [word, name] of CONDITIONS) {
        const lamp = this.query(`[data-co-lamp="${side}-${word}"]`)!;
        lamp.classList.toggle('lit', online && !!source.faults[word]);
        lamp.title = `${SIDE_NAMES[side]} ${name}`;
      }
      const takeKey = this.query(`[data-co-take="${side}"]`);
      lit(takeKey, online && reply.active === side);
      takeKey?.classList.toggle('co-ready', side === 'primary' && reply.return_ready);
    }
    const auto = this.query('[data-co-auto]');
    lit(auto, online && reply.automatic);
    auto?.classList.toggle('co-wink', online && reply.automatic);
    setDotName(this.query('[data-co-now]'), online ? fitDots(reply.sources[reply.active].label || 'NO SOURCE', 16) : '', 16, reply.sources[reply.active].label ? 'green' : 'red');
    this.element.querySelectorAll<HTMLElement>('.co-sources [data-co-pick]').forEach((element) => {
      const list = choicesOf(element.dataset.coPick!, reply);
      const label = list.choices.find((choice) => choice.value === list.current)?.label ?? (list.current || 'NONE');
      const columns = element.closest('.co-pair') ? 8 : 20;
      setDotName(element, online ? fitDots(label, columns) : '-', columns, list.current ? 'green' : 'red');
    });
    this.element.querySelectorAll<HTMLElement>('[data-co-row]').forEach((row) => {
      const word = reply.priority[+row.dataset.coRow!]!;
      const rule = reply.conditions[word];
      row.querySelector('[data-co-up]')!.textContent = CONDITIONS.find(([condition]) => condition === word)?.[1] ?? word;
      lit(row.querySelector('[data-co-on]'), online && !!rule?.on);
      setDotName(row.querySelector('[data-co-pick="hold"]'), rule ? `${rule.hold_s} S` : '-', 6, 'red');
      setDotName(row.querySelector('[data-co-pick="threshold"]'), rule?.threshold === undefined ? '-' : String(rule.threshold), 4, 'red');
    });
  }

  /** What a control is on the Tap: the card a resting pointer opens. */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.element.contains(element)) return null;
    const item = element as HTMLElement, reply = changeover.reply;
    const does = 'A/V changeover: audio first; video and ancillary data follow through the VIDEO ROUTER';
    const card = (control: string, value: string, body: Record<string, unknown>, parameter?: string): ApiTarget => ({ module: 'M445 CHANGEOVER', does, control, value, method: 'POST', path: '/api/changeover', body, parameter });
    const take = item.closest<HTMLElement>('[data-co-take]')?.dataset.coTake as Side | undefined;
    if (take) return card(SIDE_NAMES[take], reply.active, { take }, `changeover/take_${take}`);
    if (item.closest('[data-co-auto]')) return card('AUTO', String(reply.automatic), { automatic: !reply.automatic }, 'changeover/automatic');
    const condition = this.conditionOf(item);
    if (item.closest('[data-co-on]')) return card(`${condition} ON`, String(reply.conditions[condition]?.on), { condition, on: !reply.conditions[condition]?.on }, `changeover/${condition}/on`);
    const pick = item.closest<HTMLElement>('[data-co-pick]')?.dataset.coPick;
    if (pick) {
      const list = choicesOf(pick, reply, condition);
      return card(pick.toUpperCase(), list.current || '-', list.body(list.current));
    }
    return null;
  }
}
