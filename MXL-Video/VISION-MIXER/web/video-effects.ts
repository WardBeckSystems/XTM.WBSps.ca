/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X759 DVE (Digital Video Effects) and X744 VIDEO FOLLOW (XTM (Ward-Beck XTM console) #270).
 *
 * X759 is the box of the keyer being edited: FlowXer draws it, the Tap sends it. X744 is the crosspoint table of
 * audio-follows-video (Tap apps/x-vmix video_follow.rs): for each source, the FADERS channel it moves and how.
 *
 * Why a separate file: two modules beside the switcher's own; index.ts places them in the bay, turns their knobs and
 * sends what they give.
 */

import { fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import type { KnobRange } from '../../../src/modules/knob-drag';
import type { VisionMixerState, VisionMixerFollowRule } from './vmix';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** Sends one body to the Tap. */
type Body = Record<string, unknown>;

/** The box presets of FlowXer: its name and the key's legend. */
const BOX_PRESETS: readonly [string, string][] = [['corner-tl', '◤'], ['corner-tr', '◥'], ['corner-bl', '◣'], ['corner-br', '◢'], ['split', 'SPLIT'], ['quad', 'QUAD'], ['full', 'FULL']];
/** The knobs of the box: the Tap's name, the legend and the range. */
const BOX_KNOBS: readonly { name: 'x' | 'y' | 'size'; label: string; title: string; range: KnobRange }[] = [
  { name: 'x', label: 'ACROSS', title: 'the box centre across the picture (0.5 = the middle)', range: { minimum: -1, maximum: 2, step: 0.01 } },
  { name: 'y', label: 'DOWN', title: 'the box centre down the picture (0.5 = the middle)', range: { minimum: -1, maximum: 2, step: 0.01 } },
  { name: 'size', label: 'SIZE', title: 'the box size (1 = the whole picture)', range: { minimum: 0, maximum: 2, step: 0.01 } },
];
/** The knobs of one source's rule: the Tap's name, the legend, the title and the range. */
const RULE_KNOBS: readonly { name: 'on_db' | 'off_db' | 'attack_ms' | 'release_ms' | 'delay_ms' | 'over_run_ms'; label: string; title: string; range: KnobRange }[] = [
  { name: 'on_db', label: 'ON', title: 'the channel\'s level while the source is in the picture, decibels', range: { minimum: -80, maximum: 15, step: 1 } },
  { name: 'off_db', label: 'OFF', title: 'the channel\'s level while the source is out of the picture, decibels (-80: off)', range: { minimum: -80, maximum: 15, step: 1 } },
  { name: 'attack_ms', label: 'ATTACK', title: 'ATTACK: the ramp up, milliseconds', range: { minimum: 0, maximum: 5000, step: 10 } },
  { name: 'release_ms', label: 'RELEASE', title: 'RELEASE: the ramp down, milliseconds', range: { minimum: 0, maximum: 5000, step: 10 } },
  { name: 'delay_ms', label: 'DELAY', title: 'DELAY: the wait before the fader moves, milliseconds', range: { minimum: 0, maximum: 2000, step: 5 } },
  { name: 'over_run_ms', label: 'OVER-RUN', title: 'OVER-RUN: the sound stays this long after the picture leaves, milliseconds', range: { minimum: 0, maximum: 10000, step: 50 } },
];

/** The source whose rule is on the face. */
let editSource = 1;

/** A latching key. */
const key = (label: string, attributes: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A knob, turned by index.ts (data-vm-knob). */
const knob = (name: string, label: string, title: string) =>
  `<div class="vm-knob-wrap"><span class="ir-knob ir-pknob vm-knob" data-vm-knob="${name}" tabindex="0" role="slider" aria-label="${escapeMarkup(label)}" title="${escapeMarkup(title)}"></span><span class="vm-legend">${escapeMarkup(label)}</span></div>`;
/** Four keys numbered 1 … `count`. */
const numbered = (count: number, attribute: string, title: string, prefix = '') =>
  Array.from({ length: count }, (_, index) => key(`${prefix}${index + 1}`, `${attribute}="${index + 1}"`, `${title} ${index + 1}`)).join('');
/** The top of a module. */
const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;

/** The HTML (HyperText Markup Language) of X759. */
export function boxHtml(): string {
  return `<section class="wbs-mod vm-mod vm-box" aria-label="X759 DVE">${top('X759')}
    <div class="wbs-mod-grp" data-title="KEY"><div class="wbs-keys" style="--wbs-keys:4">${numbered(4, 'data-vm-edit', 'the box of KEY')}</div></div>
    <div class="wbs-keys" style="--wbs-keys:2">${key('BOX', 'data-fx-box', 'BOX: the key in a box')}${key('FLY', 'data-fx-fly', 'FLY: AUTO flies the box instead of fading it')}</div>
    <div class="wbs-mod-grp" data-title="PLACE"><div class="wbs-keys" style="--wbs-keys:4">${BOX_PRESETS.map(([name, label]) => key(label, `data-fx-preset="${name}"`, `the box preset ${name}`)).join('')}</div></div>
    <div class="vm-knobs">${BOX_KNOBS.map((one) => knob(`box-${one.name}`, one.label, one.title)).join('')}</div>
    <div class="wbs-mod-does">BOXES</div></section>`;
}

/** The HTML of X744. */
export function videoFollowHtml(): string {
  return `<section class="wbs-mod vm-mod vm-video-follow" data-rack-units="2" style="--rack-units:2" aria-label="X744 VIDEO FOLLOW">${top('X744')}
    <div class="wbs-keys" style="--wbs-keys:2">${key('FOLLOW', 'data-fx-on', 'VIDEO FOLLOW: the sound follows the picture')}${key('LOCK OUT', 'data-fx-lockout', 'LOCK OUT: this source moves nothing')}</div>
    <div class="wbs-mod-grp" data-title="PROGRAMME M/E"><div class="wbs-keys" style="--wbs-keys:4">${numbered(4, 'data-fx-me', 'follow M/E')}</div></div>
    <div class="wbs-mod-grp" data-title="KEYS OF THE PANEL'S M/E"><div class="wbs-keys" style="--wbs-keys:6">${numbered(4, 'data-fx-key', 'follow KEY', 'K')}${numbered(2, 'data-fx-dsk', 'follow DSK', 'D')}</div></div>
    <div class="vm-fx-rings">${stepHtml('SOURCE', 'fxsource', 'SOURCE OF THE ROW')}${stepHtml('CHANNEL', 'fxchannel', 'CHANNEL IT MOVES')}</div>
    <div class="vm-knobs">${RULE_KNOBS.slice(0, 3).map((one) => knob(`rule-${one.name}`, one.label, one.title)).join('')}</div>
    <div class="vm-knobs">${RULE_KNOBS.slice(3).map((one) => knob(`rule-${one.name}`, one.label, one.title)).join('')}</div>
    <div class="wbs-mod-does">VIDEO FOLLOW</div></section>`;
}

/** The rule of the source on the face, or undefined with an older Tap. */
function rule(state: VisionMixerState): VisionMixerFollowRule | undefined {
  return state.video_follow?.sources[editSource - 1];
}

/** The states of the two rings of X744, or undefined for another ring. */
export function videoFollowOptions(id: string, state: VisionMixerState): StepOption[] | undefined {
  if (id === 'fxsource') return state.sources.slice(0, state.video_follow?.sources.length ?? 0).map((source) => [String(source.n), `${source.n} ${source.name}`, source.id, [fitDots(source.name, 8), `SRC ${source.n}`]] as const);
  if (id === 'fxchannel') return Array.from({ length: 129 }, (_, channel) => [String(channel), channel ? `CHANNEL ${channel}` : 'NONE', channel ? 'FADERS' : 'nothing', channel ? ['CHANNEL', String(channel)] : ['NONE']] as const);
  return undefined;
}

/** A pick of a ring of X744: true when the ring is one of its two. */
export function videoFollowRing(id: string, value: number, send: (body: Body) => void, repaint: () => void): boolean {
  if (id === 'fxsource') { editSource = value; repaint(); return true; }
  if (id === 'fxchannel') { send({ video_follow: { source: editSource, channel: value } }); return true; }
  return false;
}

/** A key of X759 or X744 was clicked: true when it was one of theirs. */
export function videoEffectsClick(target: HTMLElement, state: VisionMixerState, editKey: number, send: (body: Body) => void): boolean {
  const data = target.dataset;
  const box = state.keyers[editKey - 1]?.box;
  const follow = state.video_follow;
  const me = state.me ?? 1;
  if (data.fxBox !== undefined) send({ key: editKey, box: { on: !box?.on } });
  else if (data.fxFly !== undefined) send({ key: editKey, fly: !state.keyers[editKey - 1]?.fly });
  else if (data.fxPreset) send({ key: editKey, box_preset: data.fxPreset });
  else if (data.fxOn !== undefined) send({ video_follow: { enabled: !follow?.enabled } });
  else if (data.fxLockout !== undefined) send({ video_follow: { source: editSource, lock_out: !rule(state)?.lock_out } });
  else if (data.fxMe) send({ video_follow: { me: +data.fxMe, follow: !follow?.mix_effects[+data.fxMe - 1] } });
  else if (data.fxKey) send({ video_follow: { me, key: +data.fxKey, follow: !follow?.keys[me - 1]?.[+data.fxKey - 1] } });
  else if (data.fxDsk) send({ video_follow: { me, dsk: +data.fxDsk, follow: !follow?.dsks[me - 1]?.[+data.fxDsk - 1] } });
  else return false;
  return true;
}

/** A knob of X759 or X744: its range, value and body maker; null for another knob. */
export function videoEffectsKnob(kind: string, state: VisionMixerState, editKey: number): { range: KnobRange; value: number; body: (value: number) => Body } | null {
  const inBox = BOX_KNOBS.find((one) => `box-${one.name}` === kind);
  if (inBox) return { range: inBox.range, value: state.keyers[editKey - 1]?.box?.[inBox.name] ?? 0.5, body: (value) => ({ key: editKey, box: { [inBox.name]: value } }) };
  const inRule = RULE_KNOBS.find((one) => `rule-${one.name}` === kind);
  if (inRule) return { range: inRule.range, value: rule(state)?.[inRule.name] ?? inRule.range.minimum, body: (value) => ({ video_follow: { source: editSource, [inRule.name]: value } }) };
  return null;
}

/** Paints the lamps and rings of both modules (index.ts draws the knobs). */
export function paintVideoEffects(root: HTMLElement, state: VisionMixerState, editKey: number, lit: (element: Element | null, on: boolean) => void): void {
  const query = (selector: string) => root.querySelector<HTMLElement>(selector);
  const keyer = state.keyers[editKey - 1];
  lit(query('[data-fx-box]'), !!keyer?.box?.on);
  lit(query('[data-fx-fly]'), !!keyer?.fly);
  const follow = state.video_follow;
  const me = state.me ?? 1;
  lit(query('[data-fx-on]'), !!follow?.enabled);
  lit(query('[data-fx-lockout]'), !!rule(state)?.lock_out);
  for (let number = 1; number <= 4; number++) {
    lit(query(`[data-fx-me="${number}"]`), !!follow?.mix_effects[number - 1]);
    lit(query(`[data-fx-key="${number}"]`), !!follow?.keys[me - 1]?.[number - 1]);
    if (number <= 2) lit(query(`[data-fx-dsk="${number}"]`), !!follow?.dsks[me - 1]?.[number - 1]);
  }
  const sourceRing = query('[data-step="fxsource"]');
  if (sourceRing) paintStep(sourceRing, videoFollowOptions('fxsource', state)!, String(editSource), (value) => ({ 'vm-step': value }), !!rule(state)?.channel);
  const channelRing = query('[data-step="fxchannel"]');
  if (channelRing) paintStep(channelRing, videoFollowOptions('fxchannel', state)!, String(rule(state)?.channel ?? 0), (value) => ({ 'vm-step': value }), !!follow?.enabled);
}
