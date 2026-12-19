/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TALLY bucket (MXL VIDEO, XTM.WBSps.ca#203): who is on air, to everything that lights. Control only.
 *
 *   X738 TALLY MASTER (2 wide)  16 lamps (red PGM, green PVW, amber PGM in REH) with their yellow source names; a
 *                               press on a lamp picks it for the SOURCE ring (the source-to-lamp map); LIVE / REH;
 *                               TEST ALL (every lamp lit while it is latched)
 *   X739 TSL OUT (× 8)          per destination: its yellow name, ON (the lamp: packets going out), TSL 3.1 / 5,
 *                               UDP / TCP, the first ADDRESS, HOST and PORT (click a screen to type)
 *
 * The Tap (apps/x-tally) reads the VISION MIXER's PGM / PVW from its IS-07 store, so this bucket needs no page open
 * to work. Control elements after SPOG's signaling editor (LIVE / Rehearsal, PGM / PVW per camera); none of its drawing.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName, setDotAlarm, clearDotAlarm, fitDots } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, stepScreenClick, type StepOpt } from '../../../src/views/xtm/lib/dot-step';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { esc } from '../../../src/modules/wbs-module';
import { tl, type TlState } from './tally';
import './tally.css';

/** The bucket: its id (#tally), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'tally', title: 'TALLY', order: 110 };

const LAMPS = 16;
const DESTS = 8;
const POLL_MS = 250;

/** The lamp the SOURCE ring edits (the face's own). */
const ui = { lamp: 1 };

const top = (model: string) => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
const key = (label: string, attrs: string, title: string) =>
  `<button type="button" class="wbs-key" aria-pressed="false" ${attrs} title="${esc(title)}">${esc(label)}</button>`;

function html(): string {
  const lamps = Array.from({ length: LAMPS }, (_, i) => `<button type="button" class="tl-cell" data-tl-lamp="${i + 1}" aria-pressed="false" aria-label="LAMP ${i + 1}">
      <span class="tl-lamp" data-tl-led="${i + 1}"></span><span class="tl-no">${i + 1}</span><span class="dm-name tl-name" data-tl-name="${i + 1}"></span></button>`).join('');
  const master = `<section class="wbs-mod tl-mod tl-master" data-rack-units="2" style="--rack-units:2" aria-label="X738 TALLY MASTER">
    ${top('X738')}
    <span class="dm-name tl-state" data-tl-state></span>
    <div class="tl-grid">${lamps}</div>
    ${stepHtml('SOURCE', 'map', 'LAMP SOURCE')}
    <div class="wbs-mod-grp" data-title="MODE"><div class="wbs-keys tl-big" style="--wbs-keys:3">
      ${key('LIVE', 'data-tl-mode="live"', 'LIVE: programme red, preset green')}${key('REH', 'data-tl-mode="reh"', 'REHEARSAL: programme amber, nothing red goes out')}${key('TEST ALL', 'data-tl-test', 'TEST ALL: every lamp lit while latched')}
    </div></div>
    <div class="wbs-mod-does">TALLY MASTER</div>
  </section>`;
  const dest = (d: number) => `<section class="wbs-mod tl-mod tl-dest" data-tl-dest="${d}" aria-label="X739 TSL OUT ${d}">
    ${top('X739')}
    <span class="dm-name tl-dname" data-tl-dname="${d}" role="button" tabindex="0" title="the destination's name: click to type it"></span>
    <div class="tl-on">${key('ON', `data-tl-on="${d}"`, 'ON: send TSL to this destination')}<span class="ir-lamp ir-lamp-green" data-tl-ok="${d}"><i></i>SEND</span></div>
    <div class="wbs-mod-grp" data-title="TSL"><div class="wbs-keys" style="--wbs-keys:2">${key('3.1', `data-tl-ver="${d}" data-v="3.1"`, 'TSL UMD v3.1: 18 bytes per lamp, tally 1 red, tally 2 green')}${key('5', `data-tl-ver="${d}" data-v="5"`, 'TSL UMD v5.0: every lamp in one packet, colours')}</div></div>
    <div class="wbs-mod-grp" data-title="PROTOCOL"><div class="wbs-keys" style="--wbs-keys:2">${key('UDP', `data-tl-proto="${d}" data-v="udp"`, 'UDP datagrams')}${key('TCP', `data-tl-proto="${d}" data-v="tcp"`, 'TCP (v5: DLE / STX framed)')}</div></div>
    ${stepHtml('ADDRESS', `addr${d}`, `TSL OUT ${d} FIRST ADDRESS`, true)}
    <div class="wbs-mod-grp" data-title="HOST"><span class="dm-name tl-host" data-tl-host="${d}" role="button" tabindex="0" title="the destination's address: click to type it"></span></div>
    <div class="wbs-mod-grp" data-title="PORT"><span class="dm-name tl-host" data-tl-port="${d}" role="button" tabindex="0" title="the port: click to type it"></span></div>
    <div class="wbs-mod-does">TSL OUT</div>
  </section>`;
  return `<div class="wbs-bay tl-bay" data-rack-group="TALLY">${master}${Array.from({ length: DESTS }, (_, i) => dest(i + 1)).join('')}</div>`;
}

function lit(el: Element | null, on: boolean): void {
  if (!el) return;
  if (el.classList.contains('active') !== on) el.classList.toggle('active', on);
  const a = String(on);
  if (el.getAttribute('aria-pressed') !== a) el.setAttribute('aria-pressed', a);
}

/** The address ring: v3.1 0 … 111 (16 lamps up to 126), v5 0 … 239 here (any index the protocol takes is in the API). */
function addrOpts(v: string): StepOpt[] {
  const n = v === '3.1' ? 112 : 240;
  return Array.from({ length: n }, (_, i) => [String(i), `ADDRESS ${i}`, `lamps at ${i} … ${i + LAMPS - 1}`, [String(i)]] as const);
}

class Tally {
  private root!: HTMLElement;
  constructor(private stage: HTMLElement) {}

  mount(): void {
    this.stage.innerHTML = html();
    this.root = this.stage.querySelector<HTMLElement>('.tl-bay')!;
    this.root.addEventListener('click', (e) => this.click(e));
    tl.onChange(() => this.paint());
    new ShownTimer(POLL_MS, () => tl.poll()).watch(this.root);
    this.paint();
  }

  private q<T extends Element = HTMLElement>(s: string): T | null { return this.root.querySelector<T>(s); }
  private qa<T extends Element = HTMLElement>(s: string): T[] { return [...this.root.querySelectorAll<T>(s)]; }

  private send(body: Record<string, unknown>): void {
    tl.set(body).then((err) => { if (err) setDotAlarm(this.q('[data-tl-state]'), `REFUSED: ${err}`, 12); });
  }

  /** A screen to type on. */
  private type(title: string, value: string, max: number, done: (v: string) => void): void {
    openDotKeyboard({ title, value, max, done });
  }

  private optsOf(id: string, s: TlState): StepOpt[] {
    if (id === 'map') return [['0', 'NONE', 'the lamp stays dark', ['NONE']], ...s.sources.map((x) => [String(x.n), `${x.n} ${x.name}`, '', [fitDots(x.name, 8), `SRC ${x.n}`]] as const)];
    const d = s.dests[+id.slice(4) - 1]!;
    return addrOpts(d.version);
  }

  private click(e: Event): void {
    const s = tl.s;
    if (stepScreenClick(e, (g) => (s ? this.optsOf(g.dataset.step!, s) : undefined), () => ({}))) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!t || !s) return;
    const d = t.dataset;
    if (d.stepDir) {
      const id = t.closest<HTMLElement>('.dm-step')!.dataset.step!;
      const v = +(d.tlStep ?? 0);
      if (id === 'map') this.send({ lamp: ui.lamp, source: v });
      else this.send({ dest: +id.slice(4), address: v });
      return;
    }
    if (d.tlLamp) { ui.lamp = +d.tlLamp; this.paint(); return; }
    if (d.tlMode) this.send({ mode: d.tlMode });
    else if (d.tlTest !== undefined) this.send({ test: !s.test });
    else if (d.tlOn) this.send({ dest: +d.tlOn, on: !s.dests[+d.tlOn - 1]!.on });
    else if (d.tlVer) this.send({ dest: +d.tlVer, version: d.v });
    else if (d.tlProto) this.send({ dest: +d.tlProto, proto: d.v });
    else if (d.tlDname) { const x = s.dests[+d.tlDname - 1]!; this.type(`TSL OUT ${x.n}`, x.name, 12, (v) => this.send({ dest: x.n, name: v || `DEST ${x.n}` })); }
    else if (d.tlHost) { const x = s.dests[+d.tlHost - 1]!; this.type(`${x.name} HOST`, x.host, 40, (v) => this.send({ dest: x.n, host: v })); }
    else if (d.tlPort) { const x = s.dests[+d.tlPort - 1]!; this.type(`${x.name} PORT`, String(x.port), 5, (v) => { if (+v > 0) this.send({ dest: x.n, port: +v }); }); }
  }

  private paint(): void {
    const s = tl.s;
    this.root.classList.toggle('tl-off', !s);
    const st = this.q('[data-tl-state]');
    if (!s) { clearDotAlarm(st); setDotName(st, tl.tap === false ? 'NO TAP' : '', 12, 'red'); return; }
    // the VISION MIXER's tallies not in the store: a fault seen across the room
    if (!s.vmix) setDotAlarm(st, 'NO MIXER: the VISION MIXER (X730) has not given its tallies', 12);
    else { clearDotAlarm(st); setDotName(st, s.mode === 'reh' ? 'REHEARSAL' : 'LIVE', 12, s.mode === 'reh' ? 'yellow' : 'green'); }
    for (const l of s.lamps) {
      const led = this.q(`[data-tl-led="${l.n}"]`);
      if (led && led.dataset.c !== l.colour) {
        led.dataset.c = l.colour;
        led.className = `tl-lamp tl-${l.colour}${l.colour === 'off' ? '' : ' lit'}`;
      }
      const cell = this.q(`[data-tl-lamp="${l.n}"]`);
      lit(cell, ui.lamp === l.n);
      if (cell) cell.title = `LAMP ${l.n}: ${l.source ? `${l.source} ${l.name}` : 'nothing'} (${l.colour.toUpperCase()})`;
      const nm = this.q(`[data-tl-name="${l.n}"]`);
      setDotName(nm, l.name, 4, 'yellow', 2, 'left', 'chars');
    }
    const map = this.q('[data-step="map"]');
    if (map) { map.setAttribute('data-title', `LAMP ${ui.lamp} SOURCE`); paintStep(map, this.optsOf('map', s), String(s.map[ui.lamp - 1] ?? 0), (v) => ({ 'tl-step': v }), true); }
    for (const b of this.qa('[data-tl-mode]')) lit(b, b.dataset.tlMode === s.mode);
    lit(this.q('[data-tl-test]'), s.test);
    for (const x of s.dests) {
      setDotName(this.q(`[data-tl-dname="${x.n}"]`), x.name, 8, 'yellow');
      lit(this.q(`[data-tl-on="${x.n}"]`), x.on);
      this.q(`[data-tl-ok="${x.n}"]`)?.classList.toggle('lit', x.ok);
      for (const b of this.qa(`[data-tl-ver="${x.n}"]`)) lit(b, b.dataset.v === x.version);
      for (const b of this.qa(`[data-tl-proto="${x.n}"]`)) lit(b, b.dataset.v === x.proto);
      const g = this.q(`[data-step="addr${x.n}"]`);
      if (g) paintStep(g, addrOpts(x.version), String(x.address), (v) => ({ 'tl-step': v }), x.ok);
      const host = this.q(`[data-tl-host="${x.n}"]`);
      if (x.on && x.error) setDotAlarm(host, `NO SEND: ${x.error}`, 8);
      else { clearDotAlarm(host); setDotName(host, x.host || '-', 8, 'red'); }
      setDotName(this.q(`[data-tl-port="${x.n}"]`), String(x.port), 8, 'red');
    }
  }
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  new Tally(stage).mount();
}
