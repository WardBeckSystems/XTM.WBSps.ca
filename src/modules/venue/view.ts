/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rack of a place in MIX (ARENA, STADIUM, STUDIO …): the place eight units wide, the picked POSITION, and the
 * MASTER. It is the rack of the STAGE (SUB MODULE - PLACE.STAGE.WBSps.ca/web/index.ts) with one master. The TAP does the mix
 * (SUB MODULE - ENGINE.PLACE.WBSps.ca/rust/venues).
 *
 * Why: the user asked for it (user, 2026-12-06: "like stage I would like arena", "and stadium", "and studio").
 * Why a separate file: this is the control of the rack (clicks, knobs, the editor); faces.ts and set.ts draw. Used by:
 * pick.ts and the web/index.ts of the PLACE repositories.
 */

import { runWall } from './wall-clock';
import { installKnobDefinitions, travelOf, valueAtTravel, moveVane, type PanelKnob } from '../insert-rack';
import { racks } from '../../audio/engine/racks';
import { knobDragTravel, wheelTravel } from '../knob-drag';
import { shownFrames, isShown, onShown } from '../visible-loop';
import { setDotName } from '../../views/xtm/lib/dot-name';
import { openDotKeyboard, type DotKeyboard } from '../../views/xtm/lib/dot-keyboard';
import { PlaceClient, PlaceNames, PlaceProperties, POSITIONS, FORMATS } from './client';
import type { Property } from './props';
import { demoOn, demoDecibels, demoOutputDecibels, installDemo } from './meter-column';
import { setHtml, positionHtml, masterHtml, levelKnob, masterKnob, PAN_PUSH_PICK, pushOfDepth, depthOfPush } from './faces';
import { PlaceSet, type Place } from './set';
import { sayPlace, placementPicked } from './current';
import { onState } from '../../state/statebase';
import { toggle, setBank, type Layer } from './layers';
import { GearStore, openEditor, chosenMicrophone, saveMicrophone } from './editor';
import { gearId, gearTitle } from './coms-gear';
import type { EditHit } from './set';

/** The rack of one place. Why: each place makes one in its element and calls build(). */
export class PlaceView {
  readonly client: PlaceClient;
  readonly names: PlaceNames;
  readonly properties: PlaceProperties;
  private set!: PlaceSet;
  private dragging = false;
  /** The client stamp that paint() showed last. */
  private stamp = -1;
  /** What to stop when the view is removed (when the user picks a different field: pick.ts). */
  private stops: (() => void)[] = [];

  constructor(private element: HTMLElement, private place: Place, private title: string) {
    this.client = new PlaceClient(place.key, place.home, place.format0);
    // A picked place (SPORTS, PLACES): names and properties are kept for each field. The names of the field show until the user gives names.
    const store = place.store ?? place.key;
    this.names = new PlaceNames(`xtm.${store}.names`, place.who);
    this.properties = new PlaceProperties(`xtm.${store}.props`, place.initialProperties ?? (() => 'NONE'));
  }

  /** Removes the view: it stops the polls, the drawing and the listeners. */
  dispose(): void { this.stops.forEach((stopper) => stopper()); this.stops = []; }

  /** Draws the rack and connects it to the client, the set and the console. Returns this. */
  build(): this {
    installKnobDefinitions();
    installDemo();
    this.element.innerHTML = `<div class="wbs-bay ir-bay vn-bay">${setHtml(this.place, this.title)}${positionHtml(this.client, this.properties, 1, this.depth())}${masterHtml(this.client, this.place)}</div>`;
    this.set = new PlaceSet(this.element.querySelector<HTMLCanvasElement>('.vn-screen canvas')!, this.place, this.client, this.names, this.properties, () => this.render());
    this.stops.push(runWall(this.element)); // the wall: the time of day and the up / down timers
    this.set.gearOwn = new GearStore(`xtm.${this.place.store ?? this.place.key}.gear`);
    this.set.onEdit = (hit) => this.edit(hit);
    this.client.onChange(() => this.render());
    onState((key) => key.endsWith('.names'), () => { this.render(); placementPicked(); });
    // FADERS channel n = position n (current.ts).
    sayPlace(this.place.key, {
      name: (position) => this.names.of(this.client.position(position)), level: (position) => this.client.position(position).level_db, setLevel: (position, decibels) => this.client.setPosition(position, { level_db: decibels }),
      online: () => this.client.online,
      position: (position) => [this.client.position(position).x, this.client.position(position).y],
      setPosition: (position, across, depth) => { const [clampedAcross, clampedDepth] = this.place.clamp(across, depth); this.client.setPosition(position, { x: clampedAcross, y: clampedDepth }); },
      depth: this.depth(),
      // PICK: the height of the position (the microphone and its tower off the floor).
      height: (position) => this.client.position(position).z ?? 0,
      setHeight: (position, height) => this.client.setPosition(position, { z: Math.max(-1, Math.min(1, height)) }),
      mix: this.client.state.master.out_flow, watch: (element) => this.client.watch(element), onChange: (callback) => this.client.onChange(callback),
    });
    // The flows that the receivers offer: draw them when on screen, else when the view shows next (#66: each hidden place drew again at each poll).
    let owed = false;
    this.stops.push(this.client.watch(this.element), racks.onChange(() => { if (isShown(this.element)) this.render(); else owed = true; }), racks.watch(this.element),
      onShown(this.element, (on) => { if (on && owed) { owed = false; this.render(); } }));
    this.render();
    this.element.addEventListener('change', (changeEvent) => {
      const inputSelect = (changeEvent.target as HTMLElement).closest<HTMLSelectElement>('select[data-vn-input]');
      if (inputSelect) this.client.setPosition(+inputSelect.dataset.vnInput!, { flow: inputSelect.value });
      const whatSelect = (changeEvent.target as HTMLElement).closest<HTMLSelectElement>('select[data-vn-what]');
      if (whatSelect) { this.properties.set(+whatSelect.dataset.vnWhat!, whatSelect.value as Property); this.client.stamp++; }
    });
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.element.addEventListener('pointerdown', (pointerEvent) => this.drag(pointerEvent));
    this.element.addEventListener('wheel', (wheelEvent) => this.wheel(wheelEvent), { passive: false });
    this.stops.push(shownFrames(this.element, () => this.paint()));
    return this;
  }

  /** Draws the POSITION and MASTER modules again. Not during a drag. */
  private render(): void {
    if (this.dragging) return;
    const position = this.set.picked;
    this.element.querySelector('[data-vn-slot="pos"]')!.outerHTML = positionHtml(this.client, this.properties, position, this.depth());
    this.element.querySelector('[data-vn-slot="master"]')!.outerHTML = masterHtml(this.client, this.place);
    setDotName(this.element.querySelector('[data-vn-name]'), this.names.of(this.client.position(position)), 8, 'yellow');
    this.stamp = -1;
  }

  /** Opens the channel editor for the item that the user double-clicked (editor.ts). */
  private edit(hit: EditHit): void {
    if (hit.kind === 'pos') {
      const position = hit.number, state = this.client.position(position);
      this.set.pick(position);
      openEditor({
        title: `POSITION ${position}`, name: this.names.names[position] ?? '', fallbackName: this.names.of({ ...state, n: position }), mic: chosenMicrophone(position), what: this.properties.of(position),
        save: (values) => {
          this.names.set(position, values.name); saveMicrophone(position, values.mic);
          if (values.what) this.properties.set(position, values.what);
          this.client.stamp++; this.render(); placementPicked();
        },
      });
      return;
    }
    const own = this.set.gearOwn!, id = hit.kind === 'SPK' ? `SPK ${hit.name}` : gearId(hit), current = own.of(id);
    openEditor({
      title: hit.kind === 'SPK' ? `SPEAKER ${hit.name} (OUTPUT)` : gearTitle(hit),
      name: current.name ?? '', fallbackName: hit.name,
      // The wearer of a turret or a headset has a headset microphone. A panel, a speaker and the press feed have none.
      mic: hit.kind === 'STN' || hit.kind === 'HS' ? current.mic ?? null : undefined, headset: hit.kind === 'STN' || hit.kind === 'HS',
      save: (values) => { own.set(id, { name: values.name || undefined, mic: values.mic ?? undefined }); this.client.stamp++; },
    });
  }

  /** Handles a click: a layer key, the name, BACK / NEXT, ON, FORMAT. */
  private click(clickEvent: Event): void {
    const target = clickEvent.target as HTMLElement;
    const layerKey = target.closest<HTMLElement>('[data-vn-layer]');
    if (layerKey) { toggle(layerKey.dataset.vnLayer as Layer); return; }
    const bankKey = target.closest<HTMLElement>('[data-vn-bank]');
    if (bankKey) { setBank(+bankKey.dataset.vnBank!); return; }
    const nameElement = target.closest<HTMLElement>('[data-vn-name]');
    if (nameElement) {
      const position = +nameElement.dataset.vnName!;
      // The neighbours are one Control+← / → away (or Control+Enter, one number up).
      const keyboardFor = (keyboardPosition: number): DotKeyboard => ({
        title: `POSITION ${keyboardPosition} NAME`, value: this.names.names[keyboardPosition] ?? '', maximum: 8, words: Object.values(this.names.names),
        done: (typedName) => { this.names.set(keyboardPosition, typedName); this.render(); placementPicked(); },
        neighbour: (direction) => (keyboardPosition + direction >= 1 && keyboardPosition + direction <= POSITIONS ? keyboardFor(keyboardPosition + direction) : null),
      });
      openDotKeyboard(keyboardFor(position));
      return;
    }
    const button = target.closest<HTMLElement>('button[data-ir-mod]');
    if (!button) return;
    const key = button.dataset.irKey!, position = this.set.picked;
    if (key === 'prev' || key === 'next') { this.set.pick(((position - 1 + (key === 'next' ? 1 : POSITIONS - 1)) % POSITIONS) + 1); return; }
    if (!this.client.online) return;
    if (key === 'on') this.client.setPosition(position, { on: !this.client.position(position).on });
    else if (key === 'fmt') this.client.setMix({ format: FORMATS[+button.dataset.irVal!] });
    this.render();
  }

  /** Gives the depth range [far, near] of the place: near is −1 when the floor goes past the middle, else 0. */
  private depth(): [number, number] { return [1, this.place.clamp(0, -1)[1] < 0 ? -1 : 0]; }

  /** Gives the knob, its value now and its setter, for a module and key. Null for an unknown knob. */
  private knobOf(moduleName: string, key: string): { knob: PanelKnob; now: number; send: (value: number) => void } | null {
    const position = this.set.picked;
    const state = this.client.position(position);
    // PAN / PUSH / PICK: the x, depth and height of the position (the three knobs of the M470F).
    if (key === 'pan') return { knob: PAN_PUSH_PICK.pan, now: state.x, send: (value) => { const [across, depth] = this.place.clamp(value, state.y); this.client.setPosition(position, { x: across, y: depth }); } };
    if (key === 'push') return { knob: PAN_PUSH_PICK.push, now: pushOfDepth(state.y, this.depth()), send: (value) => { const [across, depth] = this.place.clamp(state.x, depthOfPush(value, this.depth())); this.client.setPosition(position, { x: across, y: depth }); } };
    if (key === 'pull') return { knob: PAN_PUSH_PICK.pull, now: -(state.z ?? 0), send: (value) => this.client.setPosition(position, { z: Math.max(-1, Math.min(1, -value)) }) };
    if (key === 'lv') return { knob: levelKnob(), now: this.client.position(position).level_db, send: (value) => this.client.setPosition(position, { level_db: value }) };
    if (key === 'mlv' && moduleName === 'MASTER') return { knob: masterKnob(), now: this.client.state.master.master_db, send: (value) => this.client.setMix({ master_db: value }) };
    return null;
  }

  /** Turns a knob to t (0 … 1), sends the value and turns its drawing. */
  private turn(knob: HTMLElement, fraction: number): void {
    const entry = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!entry) return;
    const value = valueAtTravel(entry.knob, Math.max(0, Math.min(1, fraction)));
    if (value === entry.now) return;
    entry.send(value);
    knob.querySelectorAll('.ir-rot').forEach((rotor) => rotor.setAttribute('transform', `rotate(${(-150 + 300 * travelOf(entry.knob, value)).toFixed(1)})`));
    knob.title = `${entry.knob.label} ${entry.knob.fmt!(value)}`;
  }

  /** Turns a knob by the drag law (knob-drag.ts). */
  private drag(pointerEvent: PointerEvent): void {
    const knob = (pointerEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!knob || !this.client.online) return;
    const entry = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!entry) return;
    this.dragging = true;
    knobDragTravel(pointerEvent, knob, entry.knob, travelOf(entry.knob, entry.now), (fraction) => this.turn(knob, fraction), () => { this.dragging = false; this.render(); });
  }

  /** Turns a knob with the mouse wheel: 1 % a notch, or a step. */
  private wheel(wheelEvent: WheelEvent): void {
    const knob = (wheelEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!knob || !this.client.online) return;
    const entry = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!entry) return;
    wheelEvent.preventDefault();
    const step = wheelTravel(wheelEvent, entry.knob);
    if (step) this.turn(knob, travelOf(entry.knob, entry.now) + step);
  }

  /** Draws one frame: the set, the lamp, the knobs and the VU (Volume Unit). */
  private paint(): void {
    this.set.draw();
    const fresh = this.client.stamp !== this.stamp || demoOn();
    this.stamp = this.client.stamp;
    if (fresh) {
      const state = this.client.position(this.set.picked);
      const lit = demoOn() ? state.on && demoDecibels(state.n) > -50 : this.client.online && !!state.flow && Math.max(-120, ...state.dbfs) > -50;
      this.element.querySelector('[data-vn="POS"] [data-ir-lamp="sig"]')?.classList.toggle('lit', lit);
      const knob = this.element.querySelector<HTMLElement>('[data-vn="POS"] .ir-knob[data-ir-key="lv"]');
      if (knob && !this.dragging) knob.querySelectorAll('.ir-rot').forEach((rotor) => rotor.setAttribute('transform', `rotate(${(-150 + 300 * travelOf(levelKnob(), state.level_db)).toFixed(1)})`));
      // PAN / PUSH / PICK follow the position when the user drags it on the set or moves it from the faders.
      if (!this.dragging) for (const knobKey of ['pan', 'push', 'pull']) {
        const entry = this.knobOf('POS', knobKey)!;
        this.element.querySelectorAll(`[data-vn="POS"] .ir-knob[data-ir-key="${knobKey}"] .ir-rot`).forEach((rotor) => rotor.setAttribute('transform', `rotate(${(-150 + 300 * travelOf(entry.knob, entry.now)).toFixed(1)})`));
      }
    }
    const needle = this.element.querySelector('[data-vn="MASTER"] [data-ir-vu="out"] .ir-vu-needle');
    const outputLevels = this.client.state.master.out_dbfs;
    if (needle) moveVane(needle, demoOn() ? Math.max(demoOutputDecibels(0), demoOutputDecibels(1)) + 20 : this.client.online && outputLevels.length ? Math.max(...outputLevels) + 20 : -30);
  }
}
