/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The OWN CONTROLS bucket: one module (M5206) with eight free knobs and eight free keys. A press on a free one, then
 * a touch on a control of any face, copies that control there.
 *
 * Why: an operator wants the few controls of this show under one hand (XTM (Ward-Beck XTM console) #442). A copy is a
 * parameter of the Audio Tap's registry (src/core/own-controls.ts keeps the choices in this browser), read and set
 * through src/core/parameter-link.ts while this bucket shows. A knob turns from where it is and never jumps; a reading
 * does not move it in the hand. A parameter that is on only while held (`momentary`, a talk key) is a held key here
 * too (src/core/tap-or-hold.ts, `hold_only`). A copy whose module is gone, or with no Audio Tap, keeps its name, is
 * dim, and cannot be pressed until it returns.
 *
 * Used by: src/app.ts (on the ownControlsStage, built when the bucket first shows).
 */
import { patchRack } from '../modules/rack-patch';
import { shownEvery, onShown, isShown } from '../modules/visible-loop';
import { ELMA_GAIN } from '../modules/elma-knob';
import { escapeMarkup } from '../core/escape-markup';
import { tapBase } from '../core/tap-base';
import { tapOrHold } from '../core/tap-or-hold';
import { announce } from '../app/announce';
import { footLine } from '../app/foot-line';
import { readParameters, type Parameter } from '../app/params';
import { pickControl, pickingControl, endControlPick } from '../app/control-pick';
import { askText } from '../modules/ask-text';
import { openDotMenu } from './xtm/lib/dot-select';
import { ParameterLink } from '../core/parameter-link';
import { OWN_CONTROLS_EVENT, OWN_CONTROLS_KEY, OWN_PLACES, knobTravel, knobValue, rangeOfParameter, readOwnControls, setOwnControl, shownName, shownValue, whyNot, type ControlRange, type OwnControl, type OwnControls, type PlaceKind } from '../core/own-controls';

/** The kinds of parameter that a row of places takes. */
const KINDS: Record<PlaceKind, Parameter['kind'][]> = { knobs: ['number', 'enum'], keys: ['bool', 'action'] };
/** The word for one place of a row. */
const WORD: Record<PlaceKind, string> = { knobs: 'knob', keys: 'key' };

/** The OWN CONTROLS bucket. Why: the XTM mounts one view for each stage, and calls build() once. */
export class OwnControlsView {
  /** The choices of this browser. */
  private choices: OwnControls = readOwnControls();
  /** The values of the copied parameters. */
  private link = new ParameterLink(tapBase, () => this.render());
  /** EDIT is on: a used place offers RENAME, PICK AGAIN, FROM LIST and CLEAR. */
  private editing = false;
  /** The place that waits for a touched control, as `knobs:2`, or ''. */
  private picking = '';
  /** The knob in the hand: a reading does not move it. */
  private held: HTMLInputElement | null = null;
  /** A build was held back while a knob was in the hand. */
  private owed = false;

  constructor(private element: HTMLElement) {}

  /** Connects the bucket to the choices and to the Audio Tap, and sets its handlers. */
  build(): this {
    const again = () => { this.choices = readOwnControls(); this.watch(); this.render(); };
    window.addEventListener(OWN_CONTROLS_EVENT, again);
    window.addEventListener('storage', (storageEvent) => { if (storageEvent.key === OWN_CONTROLS_KEY) again(); });
    this.element.addEventListener('click', (clickEvent) => this.clicked(clickEvent));
    this.element.addEventListener('input', (inputEvent) => this.turned(inputEvent));
    this.element.addEventListener('pointerdown', (pointerEvent) => { this.held = (pointerEvent.target as HTMLElement).closest<HTMLInputElement>('input[data-own-knob]'); });
    for (const eventName of ['pointerup', 'pointercancel'] as const) window.addEventListener(eventName, () => { if (this.held) { this.held = null; if (this.owed) this.render(); } });
    // a copy of a parameter that is on only while held: the console's rule of a held key
    tapOrHold(this.element, (target) => {
      const key = target.closest<HTMLElement>('[data-own-key][data-own-momentary]:not([disabled])');
      const control = key && !this.editing ? this.choices.keys[+key.dataset.ownKey!] : null;
      return control ? { name: control.path, manner: 'hold_only', lit: !!this.link.parameter(control.path)?.value, turn: (on) => this.link.set(control.path, on) } : null;
    });
    this.watch();
    this.render();
    shownEvery(this.element, 250, () => void this.link.read());
    onShown(this.element, (on) => { if (on && this.owed) this.render(); });
    return this;
  }

  /** Tells the link which parameters the places hold. */
  private watch(): void {
    this.link.watch([...this.choices.knobs, ...this.choices.keys].filter((control): control is OwnControl => !!control).map((control) => control.path));
  }

  /** Gives the place under an event: its row and number, and its copy if it has one. */
  private placeAt(pageEvent: Event): { kind: PlaceKind; place: number; control: OwnControl | null } | null {
    const name = (pageEvent.target as HTMLElement).closest<HTMLElement>('[data-own-place]')?.dataset.ownPlace;
    if (!name) return null;
    const [kind, place] = name.split(':') as [PlaceKind, string];
    return { kind, place: +place, control: this.choices[kind][+place] ?? null };
  }

  /** A click in the bucket: EDIT, a free place (pick by touch), a used place under EDIT (its list), or a copied key. */
  private clicked(clickEvent: Event): void {
    const target = clickEvent.target as HTMLElement;
    if (target.closest('[data-own-edit]')) { this.editing = !this.editing; announce(this.editing ? 'Edit the own controls: touch a place' : 'Edit ended'); this.render(); return; }
    const at = this.placeAt(clickEvent);
    if (!at) return;
    if (!at.control) { this.pick(at.kind, at.place); return; }
    if (this.editing) { this.menu(target.closest<HTMLElement>('[data-own-place]')!, at.kind, at.place, at.control); return; }
    const key = target.closest<HTMLElement>('[data-own-key]:not([data-own-momentary])');
    if (key) this.pushed(at.control);
  }

  /** A copied key that is not a held key: a switch turns over, an action starts. */
  private pushed(control: OwnControl): void {
    const parameter = this.link.parameter(control.path);
    if (!parameter) return;
    if (parameter.kind === 'action') { void this.link.set(control.path); announce(`${shownName(control)}: done`); }
    else { void this.link.set(control.path, !parameter.value); announce(`${shownName(control)} ${parameter.value ? 'off' : 'on'}`); }
    this.render();
  }

  /** A copied knob turned: its value goes to the source, and its window shows it. */
  private turned(inputEvent: Event): void {
    const slider = (inputEvent.target as HTMLElement).closest<HTMLInputElement>('input[data-own-knob]');
    const control = slider ? this.choices.knobs[+slider.dataset.ownKnob!] : null, parameter = control ? this.link.parameter(control.path) : null;
    const range = parameter && control ? rangeOfParameter(parameter, control.range) : null;
    if (!slider || !control || !parameter || !range) return;
    const number = knobValue(+slider.value, range), value = parameter.kind === 'enum' ? parameter.options?.[number] ?? number : number;
    void this.link.set(control.path, value);
    slider.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${knobTravel(number, range) * 270 - 135}deg`);
    const words = shownValue(value, parameter);
    slider.setAttribute('aria-valuetext', words);
    const shown = slider.closest('.own-place')?.querySelector('.own-value');
    if (shown) shown.textContent = words;
  }

  /** Starts, or ends, the pick by touch for a free place. */
  private pick(kind: PlaceKind, place: number): void {
    const name = `${kind}:${place}`;
    if (this.picking === name && pickingControl()) { endControlPick(); return; }
    pickControl({
      kinds: KINDS[kind],
      words: `Touch the control to copy to ${WORD[kind]} ${place + 1}. Escape ends`,
      picked: (found) => this.copy(kind, place, found.parameter, found.range ?? null),
      ended: () => { this.picking = ''; this.render(); },
    });
    // after the call: a pick that was on has ended first, and its end freed the name
    this.picking = name;
    this.render();
  }

  /** Puts a parameter on a place, and says so. */
  private copy(kind: PlaceKind, place: number, parameter: Parameter, range: ControlRange | null): void {
    setOwnControl(kind, place, { path: parameter.path, label: parameter.label, name: null, range: parameter.kind === 'number' ? rangeOfParameter(parameter, range) : null });
    const said = `${parameter.label} is on ${WORD[kind]} ${place + 1}`;
    footLine(said);
    announce(said);
  }

  /** The list of a used place under EDIT. */
  private menu(anchor: HTMLElement, kind: PlaceKind, place: number, control: OwnControl): void {
    const choices = [
      { value: 'rename', label: 'RENAME', title: 'Give this place your own name' },
      { value: 'pick', label: 'PICK AGAIN', title: 'Touch another control for this place' },
      { value: 'list', label: 'FROM LIST', title: 'Pick the control from the list of parameters' },
      { value: 'clear', label: 'CLEAR', title: 'Free this place' },
    ];
    openDotMenu(anchor, choices, '', (value) => {
      if (value === 'clear') { setOwnControl(kind, place, null); announce(`${WORD[kind]} ${place + 1} is free`); }
      else if (value === 'pick') this.pick(kind, place);
      else if (value === 'list') void this.fromList(anchor, kind, place);
      else if (value === 'rename') void askText(`Name of ${WORD[kind]} ${place + 1} (empty: ${control.label})`, control.name ?? '').then((name) => { if (name !== null) setOwnControl(kind, place, { ...control, name: name.trim() || null }); });
    }, anchor, `${WORD[kind]} ${place + 1}`);
  }

  /** Opens the list of the parameters that the place can take, by module, and copies the picked one. */
  private async fromList(anchor: HTMLElement, kind: PlaceKind, place: number): Promise<void> {
    const all = await readParameters('');
    if (!all) { footLine('UPDATE THIS AUDIO TAP: it has no list of parameters'); return; }
    const fitting = all.filter((parameter) => !whyNot(kind, parameter));
    openDotMenu(anchor, fitting.map((parameter) => ({ value: parameter.path, label: parameter.label, group: parameter.module.toUpperCase() })), '', (path) => {
      const parameter = fitting.find((entry) => entry.path === path);
      if (parameter) this.copy(kind, place, parameter, null);
    }, anchor, `${WORD[kind]} ${place + 1}`, true);
  }

  /** Gives the window of a place: its name and its value, or what is missing. */
  private windowOf(control: OwnControl | null, parameter: Parameter | null): string {
    if (!control) return '<div class="own-window own-window-free"><b>FREE</b><span class="own-value"></span></div>';
    const value = parameter ? shownValue(parameter.value, parameter) : 'OFFLINE';
    return `<div class="own-window"${parameter ? '' : ' data-sign="offline"'} title="${escapeMarkup(`${control.label} (${control.path})`)}"><b>${escapeMarkup(shownName(control))}</b><span class="own-value">${escapeMarkup(value)}</span></div>`;
  }

  /** Gives one place: a free one to press, or the copied knob or key, with its window. */
  private placeHtml(kind: PlaceKind, place: number): string {
    const control = this.choices[kind][place], parameter = control ? this.link.parameter(control.path) : null;
    const name = `${kind}:${place}`, picking = this.picking === name, word = `${WORD[kind]} ${place + 1}`;
    const open = `<div class="own-place own-${kind}${control ? '' : ' own-free'}${control && !parameter ? ' own-offline' : ''}${picking ? ' own-picking' : ''}" data-own-place="${name}">`;
    if (!control) return `${open}<button type="button" class="own-add" aria-pressed="${picking}" aria-label="${escapeMarkup(`Free ${word}: push, then touch a control on any face`)}" title="${escapeMarkup(`Free ${word}: push, then touch a control on any face to copy it here`)}">+</button>${this.windowOf(null, null)}</div>`;
    const off = parameter || this.editing ? '' : ' disabled';
    if (kind === 'keys') {
      const lit = !!parameter && parameter.kind === 'bool' && !!parameter.value;
      return `${open}<button type="button" class="wbs-key own-key${lit ? ' lit on' : ''}" data-own-key="${place}" data-parameter="${escapeMarkup(control.path)}"${parameter?.momentary ? ' data-own-momentary' : ''} aria-pressed="${lit}" aria-label="${escapeMarkup(shownName(control))}" title="${escapeMarkup(`${control.label}${parameter?.momentary ? ': on only while held' : ''}`)}"${off}><b>${escapeMarkup(control.name ?? control.label.split(' · ').pop() ?? control.label)}</b></button>${this.windowOf(control, parameter)}</div>`;
    }
    const range = parameter ? rangeOfParameter(parameter, control.range) : control.range;
    const number = parameter?.kind === 'enum' ? Math.max(0, parameter.options?.indexOf(String(parameter.value)) ?? 0) : Number(parameter?.value ?? range?.minimum ?? 0);
    const travel = range ? knobTravel(number, range) : 0;
    const steps = range?.step && !range.logarithmic ? Math.min(1, range.step / (range.maximum - range.minimum)) : 0.005;
    return `${open}<div class="wr-pan mf-auxknob own-turn" style="--rot:${(travel * 270 - 135).toFixed(1)}deg">${ELMA_GAIN}<input type="range" class="wr-mix-pan" data-own-knob="${place}" data-parameter="${escapeMarkup(control.path)}" min="0" max="1" step="${steps}" value="${travel.toFixed(4)}" aria-label="${escapeMarkup(shownName(control))}" aria-valuetext="${escapeMarkup(parameter ? shownValue(parameter.value, parameter) : 'offline')}" title="${escapeMarkup(control.label)}"${off || (range ? '' : ' disabled')}></div>${this.windowOf(control, parameter)}</div>`;
  }

  /** Draws the module again, except while a knob is in the hand or the bucket is out of sight. */
  private render(): void {
    if (this.held || (this.element.childElementCount && !isShown(this.element))) { this.owed = true; return; }
    this.owed = false;
    const says = this.link.state === 'no-registry' ? 'UPDATE THIS AUDIO TAP' : this.link.state === 'no-tap' ? 'NO AUDIO TAP' : this.picking ? 'TOUCH THE CONTROL' : this.editing ? 'EDIT: TOUCH A PLACE' : 'OWN CONTROLS';
    const columns = Array.from({ length: OWN_PLACES }, (_, place) => `<div class="own-column">${this.placeHtml('knobs', place)}${this.placeHtml('keys', place)}</div>`).join('');
    patchRack(this.element, `<div class="wbs-bay own-bay">
      <section class="wbs-mod own-mod${this.editing ? ' own-editing' : ''}" data-rack-units="8" style="--rack-units:8" aria-label="M5206 own controls: eight knobs and eight keys copied from any face">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M5206</span></div>
        <div class="own-columns">${columns}</div>
        <div class="own-foot"><button type="button" class="wbs-key own-edit${this.editing ? ' lit on' : ''}" data-own-edit aria-pressed="${this.editing}" title="EDIT: then touch a place to rename it, pick again, pick from the list, or clear it">EDIT</button></div>
        <div class="wbs-mod-does" role="status">${says}</div>
      </section>
    </div>`);
  }
}
