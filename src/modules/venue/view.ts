/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A place's rack in MIX (ARENA, STADIUM, STUDIO; user, 2026-12-06: "like stage I would like arena", "and stadium",
 * "and studio"): the place eight wide, the POSITION picked, the MASTER. The STAGE's rack (PLACE.STAGE.WBSps.ca/web/index.ts)
 * with one master; the TAP mixes (PLACE.STAGE.WBSps.ca/rust/venues).
 */

import { installKnobDefs, toT, fromT, moveVane, type PanelKnob } from '../insert-rack';
import { racks } from '../../audio/engine/racks';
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
import { toggle, type Layer } from './layers';
import { GearStore, openEditor, chosenMic, saveMic } from './editor';
import { gearId, gearTitle } from './coms-gear';
import type { EditHit } from './set';

export class PlaceView {
  readonly c: PlaceClient;
  readonly names: PlaceNames;
  readonly props: PlaceProps;
  private set!: PlaceSet;
  private dragging = false;
  private stamp = -1;
  /** what to stop when the view is taken down (a picked place's field picked again: pick.ts) */
  private stops: (() => void)[] = [];

  constructor(private el: HTMLElement, private place: Place, private title: string) {
    this.c = new PlaceClient(place.key, place.home, place.format0);
    // a picked place (SPORTS, PLACES): names and props kept per field, the field's own names until the user's
    const store = place.store ?? place.key;
    this.names = new PlaceNames(`xtm.${store}.names`, place.who);
    this.props = new PlaceProps(`xtm.${store}.props`, place.props0 ?? (() => 'NONE'));
  }

  /** taken down: no more polling, painting or listening */
  dispose(): void { this.stops.forEach((f) => f()); this.stops = []; }

  build(): this {
    installKnobDefs();
    installDemo();
    this.el.innerHTML = `<div class="wbs-bay ir-bay vn-bay">${setHtml(this.place, this.title)}${positionHtml(this.c, this.props, 1, this.depth())}${masterHtml(this.c, this.place)}</div>`;
    this.set = new PlaceSet(this.el.querySelector<HTMLCanvasElement>('.vn-screen canvas')!, this.place, this.c, this.names, this.props, () => this.render());
    this.set.gearOwn = new GearStore(`xtm.${this.place.store ?? this.place.key}.gear`);
    this.set.onEdit = (t) => this.edit(t);
    this.c.onChange(() => this.render());
    onState((k) => k.endsWith('.names'), () => { this.render(); placementPicked(); });
    // FADERS channel n = position n (current.ts)
    sayPlace(this.place.key, {
      name: (n) => this.names.of(this.c.pos(n)), level: (n) => this.c.pos(n).level_db, setLevel: (n, db) => this.c.setPos(n, { level_db: db }),
      online: () => this.c.online,
      xy: (n) => [this.c.pos(n).x, this.c.pos(n).y],
      setXY: (n, x, y) => { const [cx, cy] = this.place.clamp(x, y); this.c.setPos(n, { x: cx, y: cy }); },
      depth: this.depth(),
      // PICK: the position's height (the mic and its tower off the floor)
      z: (n) => this.c.pos(n).z ?? 0,
      setZ: (n, z) => this.c.setPos(n, { z: Math.max(-1, Math.min(1, z)) }),
      mix: this.c.s.master.out_flow, watch: (el) => this.c.watch(el), onChange: (cb) => this.c.onChange(cb),
    });
    // the flows the receivers offer: drawn when on screen, else when next shown (#66: every hidden place redrew each poll)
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

  private render(): void {
    if (this.dragging) return;
    const n = this.set.picked;
    this.el.querySelector('[data-vn-slot="pos"]')!.outerHTML = positionHtml(this.c, this.props, n, this.depth());
    this.el.querySelector('[data-vn-slot="master"]')!.outerHTML = masterHtml(this.c, this.place);
    setDotName(this.el.querySelector('[data-vn-name]'), this.names.of(this.c.pos(n)), 8, 'yellow');
    this.stamp = -1;
  }

  /** the channel editor on what was double-clicked (editor.ts) */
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
      // a turret's and a headset's wearer has a headset mic; a panel, a speaker and the press feed none
      mic: t.kind === 'STN' || t.kind === 'HS' ? cur.mic ?? null : undefined, headset: t.kind === 'STN' || t.kind === 'HS',
      save: (v) => { own.set(id, { name: v.name || undefined, mic: v.mic ?? undefined }); this.c.stamp++; },
    });
  }

  private click(e: Event): void {
    const t = e.target as HTMLElement;
    const ly = t.closest<HTMLElement>('[data-vn-layer]');
    if (ly) { toggle(ly.dataset.vnLayer as Layer); return; }
    const nm = t.closest<HTMLElement>('[data-vn-name]');
    if (nm) {
      const n = +nm.dataset.vnName!;
      // its neighbours a Ctrl+← / → (or Ctrl+Enter, one number up) away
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

  /** the place's depth range [far, near]: down to −1 where the floor runs past the middle, else 0 */
  private depth(): [number, number] { return [1, this.place.clamp(0, -1)[1] < 0 ? -1 : 0]; }

  private knobOf(mod: string, key: string): { k: PanelKnob; now: number; send: (v: number) => void } | null {
    const n = this.set.picked;
    const p = this.c.pos(n);
    // PAN / PUSH / PICK: the position's x, depth and height (the M470F's three)
    if (key === 'pan') return { k: PPP.pan, now: p.x, send: (v) => { const [x, y] = this.place.clamp(v, p.y); this.c.setPos(n, { x, y }); } };
    if (key === 'push') return { k: PPP.push, now: pushOfY(p.y, this.depth()), send: (v) => { const [x, y] = this.place.clamp(p.x, yOfPush(v, this.depth())); this.c.setPos(n, { x, y }); } };
    if (key === 'pull') return { k: PPP.pull, now: -(p.z ?? 0), send: (v) => this.c.setPos(n, { z: Math.max(-1, Math.min(1, -v)) }) };
    if (key === 'lv') return { k: levelKnob(), now: this.c.pos(n).level_db, send: (v) => this.c.setPos(n, { level_db: v }) };
    if (key === 'mlv' && mod === 'MASTER') return { k: masterKnob(), now: this.c.s.master.master_db, send: (v) => this.c.setMix({ master_db: v }) };
    return null;
  }

  private turn(knob: HTMLElement, t: number): void {
    const k = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    const v = fromT(k.k, Math.max(0, Math.min(1, t)));
    if (v === k.now) return;
    k.send(v);
    knob.querySelectorAll('.ir-rot').forEach((g) => g.setAttribute('transform', `rotate(${(-150 + 300 * toT(k.k, v)).toFixed(1)})`));
    knob.title = `${k.k.label} ${k.k.fmt!(v)}`;
  }

  private drag(e: PointerEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!knob || !this.c.online) return;
    const k = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    e.preventDefault();
    knob.setPointerCapture(e.pointerId);
    this.dragging = true;
    const y0 = e.clientY, start = toT(k.k, k.now);
    const move = (m: PointerEvent) => this.turn(knob, start + (y0 - m.clientY) / 160);
    const up = () => { knob.removeEventListener('pointermove', move); this.dragging = false; this.render(); };
    knob.addEventListener('pointermove', move);
    knob.addEventListener('pointerup', up, { once: true });
    knob.addEventListener('pointercancel', up, { once: true });
  }

  private wheel(e: WheelEvent): void {
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!knob || !this.c.online) return;
    const k = this.knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    e.preventDefault();
    this.turn(knob, toT(k.k, k.now) + (e.deltaY < 0 ? 0.02 : -0.02));
  }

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
      // PAN / PUSH / PICK follow the position as it is dragged on the set or moved from the faders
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
