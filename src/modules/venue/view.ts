/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rack of a place in MIX (ARENA, STADIUM, STUDIO …): the place eight units wide, the picked POSITION, and the
 * MASTER. It is the rack of the STAGE (PLACE.STAGE.WBSps.ca/web/index.ts) with one master. The TAP does the mix
 * (PLACE.STAGE.WBSps.ca/rust/venues).
 *
 * Why: the user asked for it (user, 2026-12-06: "like stage I would like arena", "and stadium", "and studio").
 * Why a separate file: this is the control of the rack (clicks, knobs, the editor); faces.ts and set.ts draw. Used by:
 * pick.ts and the web/index.ts of the PLACE repositories.
 */

import { runWall } from './wall-clock';
import { installKnobDefs, toT, fromT, moveVane, type PanelKnob } from '../insert-rack';
import { racks } from '../../audio/engine/racks';
import { knobDragT, wheelT } from '../knob-drag';
import { shownFrames, isShown, onShown } from '../visible-loop';
import { setDotName } from '../../views/xtm/lib/dot-name';
import { openDotKeyboard, type DotKeyboard } from '../../views/xtm/lib/dot-keyboard';
import { PlaceClient, PlaceNames, PlaceProps, POSITIONS, FORMATS } from './client';
import type { Prop } from './props';
import { demoOn, demoDb, demoOutDb, installDemo } from './meter-column';
import { setHtml, positionHtml, masterHtml, levelKnob, masterKnob, PPP, pushOfY, yOfPush } from './faces';
import { PlaceSet, type Place } from './set';
import { sayPlace, placementPicked } from './current';
import { onState } from '../../state/statebase';
import { toggle, setBank, type Layer } from './layers';
import { GearStore, openEditor, chosenMic, saveMic } from './editor';
import { gearId, gearTitle } from './coms-gear';
import type { EditHit } from './set';

/** The rack of one place. Why: each place makes one in its element and calls build(). */
export class PlaceView {
  readonly c: PlaceClient;
  readonly names: PlaceNames;
  readonly props: PlaceProps;
  private set!: PlaceSet;
  private dragging = false;
  /** The client stamp that paint() showed last. */
  private stamp = -1;
  /** What to stop when the view is removed (when the user picks a different field: pick.ts). */
  private stops: (() => void)[] = [];

  constructor(private el: HTMLElement, private place: Place, private title: string) {
    this.c = new PlaceClient(place.key, place.home, place.format0);
    // A picked place (SPORTS, PLACES): names and properties are kept for each field. The names of the field show until the user gives names.
    const store = place.store ?? place.key;
    this.names = new PlaceNames(`xtm.${store}.names`, place.who);
    this.props = new PlaceProps(`xtm.${store}.props`, place.props0 ?? (() => 'NONE'));
  }

  /** Removes the view: it stops the polls, the drawing and the listeners. */
  dispose(): void { this.stops.forEach((f) => f()); this.stops = []; }

  /** Draws the rack and connects it to the client, the set and the console. Returns this. */
  build(): this {
    installKnobDefs();
    installDemo();
    this.el.innerHTML = `<div class="wbs-bay ir-bay vn-bay">${setHtml(this.place, this.title)}${positionHtml(this.c, this.props, 1, this.depth())}${masterHtml(this.c, this.place)}</div>`;
    this.set = new PlaceSet(this.el.querySelector<HTMLCanvasElement>('.vn-screen canvas')!, this.place, this.c, this.names, this.props, () => this.render());
    this.stops.push(runWall(this.el)); // the wall: the time of day and the up / down timers
    this.set.gearOwn = new GearStore(`xtm.${this.place.store ?? this.place.key}.gear`);
    this.set.onEdit = (t) => this.edit(t);
    this.c.onChange(() => this.render());
    onState((k) => k.endsWith('.names'), () => { this.render(); placementPicked(); });
    // FADERS channel n = position n (current.ts).
    sayPlace(this.place.key, {
      name: (n) => this.names.of(this.c.pos(n)), level: (n) => this.c.pos(n).level_db, setLevel: (n, db) => this.c.setPos(n, { level_db: db }),
      online: () => this.c.online,
      xy: (n) => [this.c.pos(n).x, this.c.pos(n).y],
      setXY: (n, x, y) => { const [cx, cy] = this.place.clamp(x, y); this.c.setPos(n, { x: cx, y: cy }); },
      depth: this.depth(),
      // PICK: the height of the position (the microphone and its tower off the floor).
      z: (n) => this.c.pos(n).z ?? 0,
      setZ: (n, z) => this.c.setPos(n, { z: Math.max(-1, Math.min(1, z)) }),
      mix: this.c.s.master.out_flow, watch: (el) => this.c.watch(el), onChange: (cb) => this.c.onChange(cb),
    });
    // The flows that the receivers offer: draw them when on screen, else when the view shows next (#66: each hidden place drew again at each poll).
    let owed = false;
    this.stops.push(this.c.watch(this.el), racks.onChange(() => { if (isShown(this.el)) this.render(); else owed = true; }), racks.watch(this.el),
      onShown(this.el, (on) => { if (on && owed) { owed = false; this.render(); } }));
    this.render();
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-vn-input]');
      if (t) this.c.setPos(+t.dataset.vnInput!, { flow: t.value });
      const w = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-vn-what]');
      if (w) { this.props.set(+w.dataset.vnWhat!, w.value as Prop); this.c.stamp++; }
    });
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('pointerdown', (e) => this.drag(e));
    this.el.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    this.stops.push(shownFrames(this.el, () => this.paint()));
    return this;
  }

  /** Draws the POSITION and MASTER modules again. Not during a drag. */
  private render(): void {
    if (this.dragging) return;
    const n = this.set.picked;
    this.el.querySelector('[data-vn-slot="pos"]')!.outerHTML = positionHtml(this.c, this.props, n, this.depth());
    this.el.querySelector('[data-vn-slot="master"]')!.outerHTML = masterHtml(this.c, this.place);
    setDotName(this.el.querySelector('[data-vn-name]'), this.names.of(this.c.pos(n)), 8, 'yellow');
    this.stamp = -1;
  }

  /** Opens the channel editor for the item that the user double-clicked (editor.ts). */
  private edit(t: EditHit): void {
    if (t.kind === 'pos') {
      const n = t.n, p = this.c.pos(n);
      this.set.pick(n);
      openEditor({
        title: `POSITION ${n}`, name: this.names.names[n] ?? '', dflt: this.names.of({ ...p, n }), mic: chosenMic(n), what: this.props.of(n),
        save: (v) => {
          this.names.set(n, v.name); saveMic(n, v.mic);
          if (v.what) this.props.set(n, v.what);
          this.c.stamp++; this.render(); placementPicked();
        },
      });
      return;
    }
    const own = this.set.gearOwn!, id = t.kind === 'SPK' ? `SPK ${t.name}` : gearId(t), cur = own.of(id);
    openEditor({
      title: t.kind === 'SPK' ? `SPEAKER ${t.name} (OUTPUT)` : gearTitle(t),
      name: cur.name ?? '', dflt: t.name,
      // The wearer of a turret or a headset has a headset microphone. A panel, a speaker and the press feed have none.
      mic: t.kind === 'STN' || t.kind === 'HS' ? cur.mic ?? null : undefined, headset: t.kind === 'STN' || t.kind === 'HS',
      save: (v) => { own.set(id, { name: v.name || undefined, mic: v.mic ?? undefined }); this.c.stamp++; },
    });
  }

  /** Handles a click: a layer key, the name, BACK / NEXT, ON, FORMAT. */
  private click(e: Event): void {
    const t = e.target as HTMLElement;
    const ly = t.closest<HTMLElement>('[data-vn-layer]');
    if (ly) { toggle(ly.dataset.vnLayer as Layer); return; }
    const bk = t.closest<HTMLElement>('[data-vn-bank]');
    if (bk) { setBank(+bk.dataset.vnBank!); return; }
    const nm = t.closest<HTMLElement>('[data-vn-name]');
    if (nm) {
      const n = +nm.dataset.vnName!;
      // The neighbours are one Control+← / → away (or Control+Enter, one number up).
      const kb = (n: number): DotKeyboard => ({
        title: `POSITION ${n} NAME`, value: this.names.names[n] ?? '', max: 8, words: Object.values(this.names.names),
        done: (v) => { this.names.set(n, v); this.render(); placementPicked(); },
        neighbour: (dir) => (n + dir >= 1 && n + dir <= POSITIONS ? kb(n + dir) : null),
      });
      openDotKeyboard(kb(n));
      return;
    }
    const b = t.closest<HTMLElement>('button[data-ir-mod]');
    if (!b) return;
    const key = b.dataset.irKey!, n = this.set.picked;
    if (key === 'prev' || key === 'next') { this.set.pick(((n - 1 + (key === 'next' ? 1 : POSITIONS - 1)) % POSITIONS) + 1); return; }
    if (!this.c.online) return;
    if (key === 'on') this.c.setPos(n, { on: !this.c.pos(n).on });
    else if (key === 'fmt') this.c.setMix({ format: FORMATS[+b.dataset.irVal!] });
    this.render();
  }

  /** Gives the depth range [far, near] of the place: near is −1 when the floor goes past the middle, else 0. */
  private depth(): [number, number] { return [1, this.place.clamp(0, -1)[1] < 0 ? -1 : 0]; }

  /** Gives the knob, its value now and its setter, for a module and key. Null for an unknown knob. */
  private knobOf(mod: string, key: string): { k: PanelKnob; now: number; send: (v: number) => void } | null {
    const n = this.set.picked;
    const p = this.c.pos(n);
    // PAN / PUSH / PICK: the x, depth and height of the position (the three knobs of the M470F).
    if (key === 'pan') return { k: PPP.pan, now: p.x, send: (v) => { const [x, y] = this.place.clamp(v, p.y); this.c.setPos(n, { x, y }); } };
    if (key === 'push') return { k: PPP.push, now: pushOfY(p.y, this.depth()), send: (v) => { const [x, y] = this.place.clamp(p.x, yOfPush(v, this.depth())); this.c.setPos(n, { x, y }); } };
    if (key === 'pull') return { k: PPP.pull, now: -(p.z ?? 0), send: (v) => this.c.setPos(n, { z: Math.max(-1, Math.min(1, -v)) }) };
    if (key === 'lv') return { k: levelKnob(), now: this.c.pos(n).level_db, send: (v) => this.c.setPos(n, { level_db: v }) };
    if (key === 'mlv' && mod === 'MASTER') return { k: masterKnob(), now: this.c.s.master.master_db, send: (v) => this.c.setMix({ master_db: v }) };
    return null;
  }

  /** Turns a knob to t (0 … 1), sends the value and turns its drawing. */
  private turn(knob: HTMLElement, t: number): void {
    const k = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    const v = fromT(k.k, Math.max(0, Math.min(1, t)));
    if (v === k.now) return;
    k.send(v);
    knob.querySelectorAll('.ir-rot').forEach((g) => g.setAttribute('transform', `rotate(${(-150 + 300 * toT(k.k, v)).toFixed(1)})`));
    knob.title = `${k.k.label} ${k.k.fmt!(v)}`;
  }

  /** Turns a knob by the drag law (knob-drag.ts). */
  private drag(e: PointerEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!knob || !this.c.online) return;
    const k = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    this.dragging = true;
    knobDragT(e, knob, k.k, toT(k.k, k.now), (t) => this.turn(knob, t), () => { this.dragging = false; this.render(); });
  }

  /** Turns a knob with the mouse wheel: 1 % a notch, or a step. */
  private wheel(e: WheelEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!knob || !this.c.online) return;
    const k = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    e.preventDefault();
    const d = wheelT(e, k.k);
    if (d) this.turn(knob, toT(k.k, k.now) + d);
  }

  /** Draws one frame: the set, the lamp, the knobs and the VU (Volume Unit). */
  private paint(): void {
    this.set.draw();
    const fresh = this.c.stamp !== this.stamp || demoOn();
    this.stamp = this.c.stamp;
    if (fresh) {
      const p = this.c.pos(this.set.picked);
      const lit = demoOn() ? p.on && demoDb(p.n) > -50 : this.c.online && !!p.flow && Math.max(-120, ...p.dbfs) > -50;
      this.el.querySelector('[data-vn="POS"] [data-ir-lamp="sig"]')?.classList.toggle('lit', lit);
      const knob = this.el.querySelector<HTMLElement>('[data-vn="POS"] .ir-knob[data-ir-key="lv"]');
      if (knob && !this.dragging) knob.querySelectorAll('.ir-rot').forEach((g) => g.setAttribute('transform', `rotate(${(-150 + 300 * toT(levelKnob(), p.level_db)).toFixed(1)})`));
      // PAN / PUSH / PICK follow the position when the user drags it on the set or moves it from the faders.
      if (!this.dragging) for (const k of ['pan', 'push', 'pull']) {
        const o = this.knobOf('POS', k)!;
        this.el.querySelectorAll(`[data-vn="POS"] .ir-knob[data-ir-key="${k}"] .ir-rot`).forEach((g) => g.setAttribute('transform', `rotate(${(-150 + 300 * toT(o.k, o.now)).toFixed(1)})`));
      }
    }
    const needle = this.el.querySelector('[data-vn="MASTER"] [data-ir-vu="out"] .ir-vu-needle');
    const d = this.c.s.master.out_dbfs;
    if (needle) moveVane(needle, demoOn() ? Math.max(demoOutDb(0), demoOutDb(1)) + 20 : this.c.online && d.length ? Math.max(...d) + 20 : -30);
  }
}
