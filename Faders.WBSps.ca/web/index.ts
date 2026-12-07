/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The FADERS rack in MIX: twelve M470F fader modules (M470F.ts), 1-8 mono, 9-12 stereo, each with two pages, FADER and
 * ROUTE. faders.ts is the TAP client (apps/faders → /api/faders). Without the TAP: dim.
 */

import { racks } from '../../src/audio/engine/racks';
import { shownFrames } from '../../src/modules/visible-loop';
import { faders, CHANNELS, SUBS } from './faders';
import { setDotName } from '../../src/views/xtm/lib/dot-name';
import { openDotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';

/** The channels' names (yellow, kept in this browser; both FADERS racks share them) */
const NAMES_KEY = 'xtm.faders.names';
const NAMES: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(NAMES_KEY) || '{}'); } catch { return {}; } })();
const nameOf = (n: number) => (NAMES[n] || `${n > 8 ? 'ST' : 'CH'} ${n}`).toUpperCase();
import { m470fHtml, pgPos, auxRot, sensRot } from './M470F';
import { micPanelHtml, paintMicPanel, micClick, loadMics, tickMic, micPress } from './mic-panel';

/** Two racks showing (APK.audio, quadrants): ROUTE opens the ROUTE rack in the other one (lower-unit-switcher.ts) */
const twoRacks = () => document.documentElement.classList.contains('xtm-apk') || document.documentElement.classList.contains('xtm-quad');

export class FadersView {
  private route = new Set<number>();
  private held = false;      // a fader or knob in the hand: not drawn over
  private stamp = -1;
  private last = new Map<string, number>(); // the last send a control, ~15 a second
  /** the channel whose microphone is open (hold the M470R's model number), null: the rack */
  private mic: number | null = null;
  private holdTimer = 0;
  /** `routeRack`: the FADERS ROUTE rack, every M470F on its ROUTE page (user, 2026-12-06: "When the faders are on the
   *  bottom the routing should open up top", "and visa versa") */
  constructor(private el: HTMLElement, private routeRack = false) {}

  build(): this {
    faders.onChange(() => this.render());
    faders.watch(this.el);
    racks.onChange(() => this.render());
    racks.watch(this.el);
    this.fromAddress();
    this.render();
    window.addEventListener('hashchange', () => this.fromAddress());
    window.addEventListener('xtm-address', () => this.fromAddress());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.mic !== null && this.el.offsetParent !== null) this.openMic(null); });
    this.el.addEventListener('pointerdown', (e) => { if (this.mic === null || !micPress(e, this.el, this.mic)) this.hold(e); });
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-mf-ch]');
      if (t) faders.set({ ch: +t.dataset.mfCh!, flow: t.value });
      const r = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-mf]');
      if (r) this.send(r, true);
    });
    this.el.addEventListener('input', (e) => {
      const r = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-mf]');
      if (r) this.send(r, false);
    });
    this.el.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('input[data-mf]')) this.held = true; });
    window.addEventListener('pointerup', () => { if (this.held) { this.held = false; this.render(); } });
    this.el.addEventListener('dblclick', (e) => {
      const r = (e.target as HTMLElement).closest<HTMLInputElement>('input[data-mf]');
      if (!r) return;
      r.value = r.dataset.mf!.startsWith('aux') ? '-60' : '0';
      this.send(r, true);
    });
    this.el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-deep-close]')) { this.openMic(null); return; }
      if (this.mic !== null && micClick(e, this.mic, () => this.render())) return;
      const nm = (e.target as HTMLElement).closest<HTMLElement>('[data-mf-name]');
      if (nm) {
        const n = +nm.dataset.mfName!;
        openDotKeyboard({
          title: `${n > 8 ? 'ST' : 'CH'} ${n} NAME`, value: NAMES[n] ?? '', max: 8, words: Object.values(NAMES),
          done: (v) => {
            if (v) NAMES[n] = v; else delete NAMES[n];
            try { localStorage.setItem(NAMES_KEY, JSON.stringify(NAMES)); } catch {}
            document.querySelectorAll<HTMLElement>(`[data-mf-name="${n}"]`).forEach((x) => setDotName(x, nameOf(n), 8, 'yellow'));
          },
        });
        return;
      }
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-mf-key]');
      const mod = b?.closest<HTMLElement>('[data-mf-mod]');
      if (!b || !mod) return;
      const n = +mod.dataset.mfMod!, k = b.dataset.mfKey!, c = faders.ch(n);
      if (k === 'page') {
        // two racks: the ROUTE rack opens in the other one, the FADER key there closes it
        const w = window as unknown as { xtmBeside?: (v: string, beside: string) => boolean; xtmRackBack?: (v: string) => void };
        if (this.routeRack) { w.xtmRackBack?.('fadersroute'); return; }
        if (twoRacks() && w.xtmBeside?.('fadersroute', 'faders')) return;
        if (!this.route.delete(n)) this.route.add(n);
        this.render();
        return;
      }
      if (!faders.online) return;
      const sub = /^sub(\d)$/.exec(k), pre = /^pre(\d)$/.exec(k), aon = /^aon(\d)$/.exec(k);
      if (k === 'on' || k === 'm1' || k === 'm2') faders.set({ ch: n, [k]: !c[k] });
      else if (k === 'solo') faders.set({ ch: n, solo: !c.solo });
      else if (k === 'filt' || k === 'comp') faders.set({ ch: n, [k]: !c[k] });
      else if (sub) { const subs = Array.from({ length: SUBS }, (_, i) => !!c.subs[i]); subs[+sub[1] - 1] = !subs[+sub[1] - 1]; faders.set({ ch: n, subs }); }
      else if (aon) faders.set({ ch: n, aux: +aon[1], on: c.aux[+aon[1] - 1].on === false });
      else if (pre) faders.set({ ch: n, aux: +pre[1], pre: !c.aux[+pre[1] - 1].pre });
      this.render();
    });
    shownFrames(this.el, () => this.paint());
    return this;
  }

  /** A fader, pan or AUX knob moved: drawn at once, sent ~15 a second (and on letting go). */
  private send(r: HTMLInputElement, now: boolean): void {
    const n = +r.closest<HTMLElement>('[data-mf-mod]')!.dataset.mfMod!, k = r.dataset.mf!, v = +r.value;
    if (k === 'lvl') r.closest<HTMLElement>('.wr-pg')?.style.setProperty('--pos', String(pgPos(v)));
    else if (k === 'pan') r.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${v * 135}deg`);
    else r.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${k === 'sens' ? sensRot(v) : auxRot(v)}deg`);
    const id = `${n}:${k}`, t = performance.now();
    if (!now && t - (this.last.get(id) ?? 0) < 66) return;
    this.last.set(id, t);
    const aux = /^aux(\d)$/.exec(k);
    if (k === 'lvl') faders.set({ ch: n, level_db: v });
    else if (k === 'pan') faders.set({ ch: n, pan: v });
    else if (aux) faders.set({ ch: n, aux: +aux[1], level_db: v });
    else if (k === 'sens') faders.set({ ch: n, sens_db: v });
  }

  /** Hold an M470R's model number 0.6 s: its microphone opens over the rack (or closes). */
  private hold(e: PointerEvent): void {
    const model = (e.target as HTMLElement).closest<HTMLElement>('.mf-route > .wbs-mod-top > span:last-child');
    const n = model?.closest<HTMLElement>('[data-mf-mod]')?.dataset.mfMod;
    if (!model || !n || e.button !== 0) return;
    model.classList.add('ir-holding');
    const stop = () => { window.clearTimeout(this.holdTimer); model.classList.remove('ir-holding'); };
    this.holdTimer = window.setTimeout(() => { stop(); this.openMic(this.mic === +n ? null : +n); }, 600);
    model.addEventListener('pointerup', stop, { once: true });
    model.addEventListener('pointerleave', stop, { once: true });
    model.addEventListener('pointercancel', stop, { once: true });
  }

  /** Open channel n's microphone (null: back to the rack); its address #<view>/<skin>/m470r.<n> as the deep settings'. */
  private openMic(n: number | null): void {
    this.mic = n;
    this.render();
    const [view = '', skin = ''] = location.hash.slice(1).split('/');
    const id = n === null ? '' : n === 1 ? 'm470r' : `m470r.${n}`;
    const want = `#${view}${skin || id ? `/${skin}` : ''}${id ? `/${id}` : ''}`;
    if (view && location.hash !== want) history.replaceState(null, '', `${location.pathname}${location.search}${want}`);
  }

  /** The address's M470R (#mix/mxl/m470r.3), if it is this rack's view: its microphone open, else closed. */
  private fromAddress(): void {
    const [view = '', , named = ''] = location.hash.slice(1).split('/');
    const mine = view === (this.routeRack ? 'fadersroute' : 'faders');
    const m = /^m470r(?:\.(\d+))?$/i.exec(named);
    const want = m ? +(m[1] ?? 1) : null;
    if (want !== null && (!mine || want < 1 || want > CHANNELS)) return;
    if (want !== this.mic && (want !== null || !named)) { this.mic = want; this.render(); }
  }

  private render(): void {
    if (this.held) return;
    if (this.mic !== null) {
      // the M470R in the rack's first place, its microphone over the rest (as a module's deep settings)
      const n = this.mic;
      loadMics(() => this.render());
      this.el.innerHTML = `<div class="wbs-bay mf-bay ir-deep-on">${m470fHtml(n, true)}${micPanelHtml(n)}</div>`;
      this.el.querySelectorAll<HTMLElement>('[data-mf-name]').forEach((e) => setDotName(e, nameOf(+e.dataset.mfName!), 8, 'yellow'));
      paintMicPanel(this.el, n);
      this.stamp = -1;
      return;
    }
    const mods = Array.from({ length: CHANNELS }, (_, i) => m470fHtml(i + 1, this.routeRack || this.route.has(i + 1))).join('');
    this.el.innerHTML = `<div class="wbs-bay mf-bay">${mods}</div>`;
    this.el.querySelectorAll<HTMLElement>('[data-mf-name]').forEach((e) => setDotName(e, nameOf(+e.dataset.mfName!), 8, 'yellow'));
    this.stamp = -1;
  }

  /** Each frame the rack shows and the TAP spoke: the meter bars (0 at the top = 0 dBFS, the foot −60). */
  private lastFrame = 0;
  private paint(): void {
    const now = performance.now();
    if (this.mic !== null) tickMic(this.el, this.mic, this.lastFrame ? (now - this.lastFrame) / 1000 : 0);
    this.lastFrame = now;
    if (faders.stamp === this.stamp) return;
    this.stamp = faders.stamp;
    for (const c of faders.s.channels) {
      const m = this.el.querySelector(`[data-mf-mod="${c.ch}"]`);
      if (!m) continue;
      m.querySelectorAll<HTMLElement>('[data-mf-bar]').forEach((b) => {
        const d = c.dbfs[+b.dataset.mfBar!] ?? c.dbfs[0] ?? -120;
        const f = faders.online ? Math.max(0, Math.min(1, (d + 60) / 60)) : 0;
        b.style.setProperty('--lvl', f.toFixed(3));
        b.classList.toggle('hot', d > -6);
      });
    }
  }
}
