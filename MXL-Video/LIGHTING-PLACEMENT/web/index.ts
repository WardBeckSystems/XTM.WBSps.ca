/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LIGHTING PLACEMENT bucket: the studio of a floor in three dimensions with every fixture of the lighting desk hung in
 * it, lit at its live level and colour temperature (GET /api/lighting, apps/x-lighting of the Audio Tap).
 *
 * Why: user, 2026-12-24: "for the lighting i would like a second bucket that is the placement, 3d space, but with lighting".
 *   X783 LIGHT STUDIO   drag a fixture to move it (Shift: up and down), drag its ring to aim it, drag the room to look
 *                       round it, the wheel to come closer
 *   X784 LIGHT FIXTURE  the picked fixture: its channel and universe, its fader, its bump
 * Where the fixtures hang is kept in this browser; the levels are the desk's.
 */
import '../../LIGHTING/web/lighting.css';
import './lighting-placement.css';
import { tapBase } from '../../../src/core/tap-base';
import { dotNameSvg } from '../../../src/views/xtm/lib/dot-name';
import { PG_CAP, installPgDefinitions } from '../../../src/modules/pg-fader';
import { shownEvery } from '../../../src/modules/visible-loop';
import { CEILING, FIXTURES, HALF_DEPTH, HALF_WIDTH, HOME_CAMERA, ZONES, defaultFixtures, drawStudio, onLevel, project, type Camera, type Fixture, type Light } from './studio';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The parts of GET /api/lighting that the studio reads. */
interface LightState {
  floors: { name: string; channels: { level: number; out: number; kelvin: number; fixtures?: number[] }[] }[];
  master: number;
  patch?: { universe: number; channels: { addresses?: number[] }[] }[];
}

const STORE = 'xtm.lighting.place';
const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
const wink = (action: string, colour: string, label: string, title: string): string =>
  `<span class="lp-key"><span class="lx-fdr-name">${label}</span><button type="button" class="mf-wink mf-wink-key mf-wink-${colour}" data-lp="${action}" title="${title}" aria-label="${title}"><span class="mf-lens"></span></button></span>`;
const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

class LightingPlacement {
  private state: LightState | null = null;
  private floor = 0;
  private picked = 0;
  private camera: Camera = { ...HOME_CAMERA };
  /** every floor's fixtures, by the floor's number */
  private places: Fixture[][] = [];
  private canvas: HTMLCanvasElement;
  private drag: { kind: 'move' | 'aim' | 'look'; left: number; top: number } | null = null;
  private faderTouched = 0;

  constructor(private element: HTMLElement) {
    installPgDefinitions();
    element.innerHTML = `<div class="wbs-bay lp-bay">
      <section class="wbs-mod lx-mod lp-studio" data-rack-units="8" style="--rack-units:8" aria-label="X783 LIGHT STUDIO">
        ${top('X783')}
        <div class="lp-screen"><canvas role="img" aria-label="the studio in three dimensions: drag a fixture to move it, drag its ring to aim it, drag the room to look round"></canvas></div>
        <div class="lp-keys">${wink('floor', 'amber', 'STUDIO', 'the next studio')}${wink('look', 'white', 'FRONT', 'look from the cameras again')}${wink('hang', 'red', 'RE-HANG', 'every fixture of this studio back where it hung at first')}</div>
        <div class="wbs-mod-does">LIGHT STUDIO</div></section>
      <section class="wbs-mod lx-mod lp-fixture" data-rack-units="2" style="--rack-units:2" aria-label="X784 LIGHT FIXTURE">
        ${top('X784')}
        <span class="lx-floor" data-lp-name></span>
        <span class="lp-patch" data-lp-patch></span>
        <div class="lx-fdr lp-fader"><span class="lx-fdr-name">LEVEL</span><div class="pgf lx-pgf" style="--pos:0"><i class="pgf-slot" aria-hidden="true"></i>${PG_CAP}<input type="range" class="pgf-range" min="0" max="1" step="0.001" value="0" aria-label="the picked fixture's level" disabled></div></div>
        ${wink('bump', 'red', 'BUMP', 'full while held')}
        <span class="lp-patch" data-lp-height></span>
        <div class="wbs-mod-does">LIGHT FIXTURE</div></section></div>`;
    this.canvas = element.querySelector('canvas')!;
    this.load();
    this.canvas.addEventListener('pointerdown', (pointerEvent) => this.press(pointerEvent));
    this.canvas.addEventListener('pointermove', (pointerEvent) => this.move(pointerEvent));
    for (const name of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(name, () => { if (this.drag) { this.drag = null; this.save(); } });
    this.canvas.addEventListener('wheel', (wheelEvent) => {
      wheelEvent.preventDefault();
      this.camera.distance = Math.max(7, Math.min(28, this.camera.distance * (wheelEvent.deltaY > 0 ? 1.1 : 0.9)));
      this.draw();
    }, { passive: false });
    element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    element.querySelector('[data-lp="bump"]')!.addEventListener('pointerdown', (pointerEvent) => this.bump(pointerEvent as PointerEvent));
    element.querySelector<HTMLInputElement>('.pgf-range')!.addEventListener('input', (inputEvent) => {
      const range = inputEvent.target as HTMLInputElement;
      this.faderTouched = performance.now();
      (range.closest('.pgf') as HTMLElement).style.setProperty('--pos', range.value);
      void this.post({ ...this.target(), level: Number(range.value) });
    });
    new ResizeObserver(() => this.draw()).observe(element.querySelector('.lp-screen')!);
    shownEvery(element, 250, () => void this.read());
    this.paint();
    void this.read();
  }

  /** The floor's fixtures: where they hang. */
  private fixtures(): Fixture[] { return (this.places[this.floor] ??= defaultFixtures()); }
  private target(): { floor: number; 'ch': number; fixture: number } { return { floor: this.floor, 'ch': Math.floor(this.picked / FIXTURES), fixture: this.picked % FIXTURES }; }

  private load(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? '[]') as (Fixture[] | null)[];
      this.places = saved.map((floor) => (floor?.length === ZONES.length * FIXTURES ? floor : defaultFixtures()));
    } catch { this.places = []; }
  }
  private save(): void { try { localStorage.setItem(STORE, JSON.stringify(this.places)); } catch { /* A private window. */ } }

  private async read(): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/lighting`, { cache: 'no-store' });
      this.state = response.ok ? ((await response.json()) as LightState) : null;
    } catch { this.state = null; }
    this.paint();
  }

  private async post(body: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/lighting`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (response.ok) this.state = (await response.json()) as LightState;
    } catch { this.state = null; }
    this.paint();
  }

  /** What every fixture of the floor gives now: zone × master (the desk's `out`) × its own fader. */
  private lights(): Light[] {
    const floor = this.state?.floors[this.floor];
    return Array.from({ length: ZONES.length * FIXTURES }, (_, number) => {
      const zone = floor?.channels[Math.floor(number / FIXTURES)];
      return { level: zone ? zone.out * (zone.fixtures?.[number % FIXTURES] ?? 1) : 0, kelvin: zone?.kelvin ?? 4400 };
    });
  }

  private draw(): void {
    const screen = this.canvas.parentElement!, ratio = window.devicePixelRatio || 1;
    const width = Math.round(screen.clientWidth * ratio), height = Math.round(screen.clientHeight * ratio);
    if (!width || !height) return;
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; }
    drawStudio(this.canvas.getContext('2d')!, width, height, this.camera, this.fixtures(), this.lights(), this.picked, ratio);
  }

  /** The studio, then the picked fixture's module. */
  private paint(): void {
    this.draw();
    const { floor, 'ch': zone, fixture } = this.target();
    const desk = this.state?.floors[floor];
    const name = `${ZONES[zone]} ${fixture + 1}`;
    const screen = this.element.querySelector<HTMLElement>('[data-lp-name]')!;
    if (screen.dataset.dm !== name) { screen.dataset.dm = name; screen.innerHTML = dotNameSvg(name, 8, 'yellow'); }
    const patch = this.state?.patch?.[floor], address = patch?.channels[zone]?.addresses?.[fixture];
    const words = `${escapeMarkup(desk?.name ?? `STUDIO ${floor + 1}`)}<br>${address === undefined ? 'NO TAP' : `CH ${address} · U ${patch!.universe}`}`;
    const patchElement = this.element.querySelector<HTMLElement>('[data-lp-patch]')!;
    // compared with what was written, not with innerHTML: the browser reads &quot; and &#39; back as plain quotes
    if (patchElement.dataset.words !== words) { patchElement.dataset.words = words; patchElement.innerHTML = words; }
    const hung = this.fixtures()[this.picked]!;
    this.element.querySelector<HTMLElement>('[data-lp-height]')!.textContent = `HEIGHT ${hung.up.toFixed(1)} m`;
    const level = desk?.channels[zone]?.fixtures?.[fixture];
    const range = this.element.querySelector<HTMLInputElement>('.pgf-range')!;
    range.disabled = level === undefined;
    if (level !== undefined && performance.now() - this.faderTouched > 800) {
      range.value = level.toFixed(3);
      (range.closest('.pgf') as HTMLElement).style.setProperty('--pos', range.value);
    }
  }

  /** A pointer's place on the canvas, in the canvas's own pixels (the rack is drawn scaled). */
  private where(pointerEvent: PointerEvent): { left: number; top: number; scale: number } {
    const box = this.canvas.getBoundingClientRect(), scale = this.canvas.width / box.width;
    return { left: (pointerEvent.clientX - box.left) * scale, top: (pointerEvent.clientY - box.top) * scale, scale };
  }

  private press(pointerEvent: PointerEvent): void {
    const { left, top: down, scale } = this.where(pointerEvent), width = this.canvas.width, height = this.canvas.height;
    const reach = 10 * scale;
    const near = (place: { left: number; top: number }) => Math.hypot(place.left - left, place.top - down);
    const chosen = this.fixtures()[this.picked]!;
    const aim = project(this.camera, width, height, [chosen.aimAcross, chosen.aimToCamera <= -HALF_DEPTH + 0.3 ? 2 : 0, chosen.aimToCamera]);
    let nearest = -1, distance = reach;
    this.fixtures().forEach((fixture, number) => {
      const gap = near(project(this.camera, width, height, [fixture.across, fixture.up, fixture.toCamera]));
      if (gap < distance) { nearest = number; distance = gap; }
    });
    if (near(aim) < reach) this.drag = { kind: 'aim', left, top: down };
    else if (nearest >= 0) { this.picked = nearest; this.faderTouched = 0; this.drag = { kind: 'move', left, top: down }; }
    else this.drag = { kind: 'look', left, top: down };
    this.canvas.setPointerCapture(pointerEvent.pointerId);
    this.paint();
  }

  private move(pointerEvent: PointerEvent): void {
    if (!this.drag) return;
    const { left, top: down, scale } = this.where(pointerEvent), width = this.canvas.width, height = this.canvas.height;
    const fixture = this.fixtures()[this.picked]!;
    if (this.drag.kind === 'look') {
      this.camera.turn -= (left - this.drag.left) / scale * 0.008;
      this.camera.tilt = Math.max(0.08, Math.min(1.45, this.camera.tilt + (down - this.drag.top) / scale * 0.006));
    } else if (this.drag.kind === 'move' && pointerEvent.shiftKey) {
      fixture.up = Math.max(0.3, Math.min(CEILING, fixture.up - (down - this.drag.top) / scale * 0.02));
    } else {
      const point = onLevel(this.camera, width, height, left, down, this.drag.kind === 'move' ? fixture.up : 0);
      if (point && this.drag.kind === 'move') { fixture.across = clamp(point[0], HALF_WIDTH); fixture.toCamera = clamp(point[2], HALF_DEPTH); }
      else if (point) { fixture.aimAcross = clamp(point[0], HALF_WIDTH); fixture.aimToCamera = clamp(point[2], HALF_DEPTH); }
    }
    this.drag.left = left; this.drag.top = down;
    this.paint();
  }

  private click(clickEvent: Event): void {
    const action = (clickEvent.target as Element).closest<HTMLElement>('[data-lp]')?.dataset.lp;
    if (action === 'floor') this.floor = (this.floor + 1) % Math.max(1, this.state?.floors.length ?? 2);
    else if (action === 'look') this.camera = { ...HOME_CAMERA, turn: 0 };
    else if (action === 'hang') { this.places[this.floor] = defaultFixtures(); this.save(); }
    else return;
    this.paint();
  }

  /** Holds the picked fixture at full while the key is down; renewed so that the Tap keeps it. */
  private bump(pointerEvent: PointerEvent): void {
    pointerEvent.preventDefault();
    const button = pointerEvent.currentTarget as HTMLElement, held = this.target();
    button.classList.add('lit');
    void this.post({ ...held, bump: true });
    const renew = window.setInterval(() => void this.post({ ...held, bump: true }), 500);
    const release = () => {
      window.clearInterval(renew);
      for (const name of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(name, release, true);
      button.classList.remove('lit');
      void this.post({ ...held, bump: false });
    };
    for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, release, true);
  }
}

/** Mounts the LIGHTING PLACEMENT bucket into `stage`. */
export function mount(stage: HTMLElement): void {
  new LightingPlacement(stage);
}
