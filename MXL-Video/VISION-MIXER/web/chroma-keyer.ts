/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X743 CHROMA KEYER (XTM (Ward-Beck XTM console) #271): the four chroma keys of the outside keyer, a CasparCG server, as keys, knobs and lamps.
 *
 * Why a separate file: the module is one job beside the keyers of the mixer itself. index.ts places it in the bay and
 * turns its knobs; the Tap (apps/x-vmix chroma.rs, chroma_thread.rs) does the work and reads every setting back.
 * No picture on the face: `PICK` takes a colour from anywhere on the screen (the browser's EyeDropper), or from the
 * browser's colour chooser where there is no EyeDropper, and the Tap turns it into the hue.
 */

import { setDotName, setDotAlarm, clearDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import type { KnobRange } from '../../../src/modules/knob-drag';
import type { VisionMixerState } from './vmix';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The knobs of one key: the Tap's name, the legend, the title and the range. The first row is the everyday four. */
const KNOBS: readonly { name: string; label: string; title: string; range: KnobRange; row: number }[] = [
  { name: 'hue', label: 'HUE', title: 'HUE: the colour keyed out, degrees', range: { minimum: 0, maximum: 360, step: 1 }, row: 0 },
  { name: 'range', label: 'RANGE', title: 'RANGE: how far from the HUE is keyed', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 0 },
  { name: 'softness', label: 'SOFT', title: 'SOFTNESS: the width of the edge', range: { minimum: 0.01, maximum: 1, step: 0.01 }, row: 0 },
  { name: 'spill', label: 'SPILL', title: 'SPILL: hues this near the key colour are turned away from it, degrees', range: { minimum: 0, maximum: 180, step: 1 }, row: 0 },
  { name: 'saturation', label: 'SAT', title: 'SATURATION: the least colour that is keyed', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 1 },
  { name: 'brightness', label: 'BRIGHT', title: 'BRIGHTNESS: the darkest that is keyed', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 1 },
  { name: 'spill_saturation', label: 'KEEP', title: 'KEEP: how much colour the spill keeps', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 1 },
  { name: 'matte_left', label: 'LEFT', title: 'GARBAGE MATTE: cut in from the left', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 2 },
  { name: 'matte_top', label: 'TOP', title: 'GARBAGE MATTE: cut in from the top', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 2 },
  { name: 'matte_right', label: 'RIGHT', title: 'GARBAGE MATTE: cut in from the right', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 2 },
  { name: 'matte_bottom', label: 'BOTTOM', title: 'GARBAGE MATTE: cut in from the bottom', range: { minimum: 0, maximum: 1, step: 0.01 }, row: 2 },
];
/** The video latency knob, milliseconds. */
const LATENCY: KnobRange = { minimum: 0, maximum: 500, step: 1 };

/** The key being set on the face. */
let edit = 1;

/** A latching key. */
const key = (label: string, attributes: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
/** A knob, turned by index.ts (data-vm-knob). */
const knob = (name: string, label: string, title: string) =>
  `<div class="vm-knob-wrap"><span class="ir-knob ir-pknob vm-knob" data-vm-knob="chroma-${name}" tabindex="0" role="slider" aria-label="${escapeMarkup(label)}" title="${escapeMarkup(title)}"></span><span class="vm-legend">${escapeMarkup(label)}</span></div>`;
/** A lamp. */
const lamp = (name: string, label: string, color: string) => `<span class="ir-lamp ir-lamp-${color}" data-ck-lamp="${name}"><i></i>${label}</span>`;

/** The HTML (HyperText Markup Language) of the module. */
export function chromaKeyerHtml(): string {
  const row = (number: number) => KNOBS.filter((one) => one.row === number).map((one) => knob(one.name, one.label, one.title)).join('');
  const four = [1, 2, 3, 4].map((keyNumber) => key(String(keyNumber), `data-ck-edit="${keyNumber}"`, `set CHROMA KEY ${keyNumber}`)).join('');
  return `<section class="wbs-mod vm-mod vm-chroma" data-rack-units="2" style="--rack-units:2" aria-label="X743 CHROMA KEYER">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>X743</span></div>
    <div class="wbs-mod-grp" data-title="KEY"><div class="wbs-keys" style="--wbs-keys:4">${four}</div></div>
    <div class="wbs-keys" style="--wbs-keys:3">
      ${key('ON', 'data-ck-on', 'ON: key this layer')}${key('PICK', 'data-ck-pick', 'PICK: take the key colour from the screen')}${key('MASK', 'data-ck-mask', 'MASK: show the matte instead of the picture')}
    </div>
    <input type="color" data-ck-colour value="#00b140" hidden aria-label="PICK: the key colour">
    <div class="vm-ck-lamps">${lamp('online', 'ONLINE', 'green')}${lamp('confirmed', 'SET', 'green')}${lamp('keying', 'KEY', 'red')}</div>
    <div class="vm-knobs">${row(0)}</div>
    <div class="vm-knobs">${row(1)}</div>
    <div class="wbs-mod-grp" data-title="GARBAGE MATTE"><div class="vm-knobs">${row(2)}</div></div>
    <div class="wbs-mod-grp" data-title="CASPARCG"><span class="dm-name vm-host" data-ck-host role="button" tabindex="0" title="the CasparCG server's AMCP port: click to type it"></span></div>
    <div class="vm-ck-link">
      ${key('LINK', 'data-ck-link', 'LINK: set the CasparCG server (off: the Tap keeps the settings only)')}
      ${knob('latency', 'DELAY', 'DELAY: the video latency the keyer adds, as you measured it, milliseconds')}
      <span class="dm-name vm-rate" data-ck-latency></span>
    </div>
    <div class="wbs-mod-does">CHROMA KEYER</div>
  </section>`;
}

/** A chroma knob's range, value and body maker (`name` as in `chroma-<name>`). */
export function chromaKnob(name: string, state: VisionMixerState): { range: KnobRange; value: number; body: (value: number) => Record<string, unknown> } | null {
  const chroma = state.chroma;
  if (!chroma) return null;
  if (name === 'latency') return { range: LATENCY, value: chroma.latency_milliseconds, body: (value) => ({ chroma: { latency_milliseconds: Math.round(value) } }) };
  const found = KNOBS.find((one) => one.name === name);
  if (!found) return null;
  return { range: found.range, value: Number(chroma.keyers[edit - 1]![name as 'hue']), body: (value) => ({ chroma: { key: edit, [name]: value } }) };
}

/** Takes the key colour: the EyeDropper where the browser has one, else its colour chooser. */
function pick(root: HTMLElement, send: (body: Record<string, unknown>) => void): void {
  const keyNumber = edit;
  const Dropper = (window as unknown as { EyeDropper?: new () => { open(): Promise<Record<string, string>> } }).EyeDropper;
  if (Dropper) {
    // a refusal here is the operator pressing Escape: nothing to do
    // 'sRGBHex' is the browser's own name for the colour it gives, #rrggbb
    new Dropper().open().then((picked) => send({ chroma: { key: keyNumber, pick: picked['sRGBHex'] } }), () => {});
    return;
  }
  const chooser = root.querySelector<HTMLInputElement>('[data-ck-colour]')!;
  chooser.onchange = () => send({ chroma: { key: keyNumber, pick: chooser.value } });
  chooser.click();
}

/** A click in the module. `repaint`: the face draws itself again (another key was picked for setting). */
export function chromaClick(target: HTMLElement, root: HTMLElement, state: VisionMixerState, send: (body: Record<string, unknown>) => void, repaint: () => void): void {
  const chroma = state.chroma;
  if (!chroma) return;
  const data = target.dataset;
  const keyer = chroma.keyers[edit - 1]!;
  if (data.ckEdit) { edit = +data.ckEdit; repaint(); }
  else if (data.ckOn !== undefined) send({ chroma: { key: edit, on: !keyer.on } });
  else if (data.ckMask !== undefined) send({ chroma: { key: edit, show_mask: !keyer.show_mask } });
  else if (data.ckPick !== undefined) pick(root, send);
  else if (data.ckLink !== undefined) send({ chroma: { link: { enabled: !chroma.enabled } } });
  else if (data.ckHost !== undefined) {
    openDotKeyboard({ title: 'CASPARCG AMCP', value: chroma.address, maximum: 40, done: (value) => { if (value) send({ chroma: { link: { address: value.toLowerCase() } } }); } });
  }
}

/** Paints the module from the last answer. `lit` sets a key lit or not. */
export function paintChromaKeyer(root: HTMLElement, state: VisionMixerState, lit: (element: Element | null, on: boolean) => void): void {
  const panel = root.querySelector<HTMLElement>('.vm-chroma');
  if (!panel) return;
  const chroma = state.chroma;
  // absent from a Tap older than the CHROMA KEYER
  panel.classList.toggle('vm-off', !chroma);
  if (!chroma) return;
  const keyer = chroma.keyers[edit - 1]!;
  for (const button of panel.querySelectorAll<HTMLElement>('[data-ck-edit]')) {
    const one = chroma.keyers[+button.dataset.ckEdit! - 1]!;
    lit(button, +button.dataset.ckEdit! === edit);
    button.classList.toggle('vm-stored', one.on);
  }
  lit(panel.querySelector('[data-ck-on]'), keyer.on);
  lit(panel.querySelector('[data-ck-mask]'), keyer.show_mask);
  lit(panel.querySelector('[data-ck-link]'), chroma.enabled);
  const lamps = { online: chroma.online, confirmed: keyer.confirmed, keying: keyer.on && keyer.confirmed };
  for (const [name, on] of Object.entries(lamps)) panel.querySelector(`[data-ck-lamp="${name}"]`)?.classList.toggle('lit', on);
  const host = panel.querySelector<HTMLElement>('[data-ck-host]');
  if (chroma.enabled && !chroma.online) setDotAlarm(host, `NO KEYER: ${chroma.error || 'CasparCG does not answer'} (${chroma.address})`, 16);
  else { clearDotAlarm(host); setDotName(host, chroma.address, 16, 'red'); }
  setDotName(panel.querySelector<HTMLElement>('[data-ck-latency]'), `${chroma.latency_milliseconds}`, 4, 'red');
}
