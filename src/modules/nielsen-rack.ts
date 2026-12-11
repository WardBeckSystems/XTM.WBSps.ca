/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * NIELSEN (ANALYZERS drop-up): a rack of eight watermark decoders (user, 2026-12-10: "there needs to be a rack called
 * NIELSEN.... this is just an 8 channel rack of Nielsen decoders. they each need a square VU meter").
 *
 * Each decoder, top to foot: its input (a red screen, click to pick any MXL flow), the square VU of that input (the
 * TAP's peak, data-stream-view flowLevels: never the audio itself), the last code it found (green while fresh), how
 * many, and the decoder's state (the TAP's watch status; a yellow alarm while the licensed PCM decoder is not
 * installed). TAP: apps/watermark, /api/watermark {flow} / {stop} (watermark-feed.ts); the inputs kept in this browser.
 */

import { shownEvery } from './visible-loop';
import { squareVuSvg, moveDial, SQVU_DEFS } from './square-vu';
import { dotName } from '../views/xtm/lib/dot-name';
import { openDotMenu, type DotChoice } from '../views/xtm/lib/dot-select';
import { watermarkFeed } from '../app/watermark-feed';

const DECODERS = 8;
const KEY = 'xtm.nielsen.inputs';
/** a code is fresh this long after it was found */
const FRESH_MS = 30_000;

const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const load = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

export interface FlowLevels { flowLevels(id: string): { peak: number[] } | null }

export class NielsenRack {
  private inputs = load();
  private flows: { id: string; label: string }[] = [];
  private shape = '';

  constructor(private el: HTMLElement, private levels: FlowLevels | null) {}

  build(): this {
    if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFS);
    watermarkFeed.start(this.el);
    watermarkFeed.onChange(() => this.render());
    shownEvery(this.el, 5000, () => void this.list());
    shownEvery(this.el, 50, () => this.paint());
    this.el.addEventListener('click', (e) => {
      const s = (e.target as HTMLElement).closest<HTMLElement>('[data-nl-in]');
      if (!s) return;
      const k = +s.dataset.nlIn!;
      const choices: DotChoice[] = [{ value: '', label: 'NONE' }, ...this.flows.map((f) => ({ value: f.id, label: f.label, group: 'MXL', title: f.id }))];
      openDotMenu(s, choices, this.inputs[k] ?? '', (v) => void this.pick(k, v));
    });
    this.render();
    return this;
  }

  /** the flows a decoder may take (the TAP's MXL domain) */
  private async list(): Promise<void> {
    try {
      const d = await (await fetch('http://localhost:8467/api/mxl', { cache: 'no-store' })).json();
      this.flows = (d.flows ?? []).map((f: { flow_id: string; label?: string }) => ({ id: f.flow_id, label: (f.label || f.flow_id).toUpperCase().slice(0, 16) }));
      // what this browser asked for and the TAP has forgotten (restarted): asked again
      for (const id of this.inputs) if (id && !watermarkFeed.watches.some((w) => w.id === `flow:${id}`)) void watermarkFeed.watch({ flow: id });
    } catch { /* no TAP */ }
  }

  private async pick(k: number, id: string): Promise<void> {
    const old = this.inputs[k];
    this.inputs[k] = id;
    try { localStorage.setItem(KEY, JSON.stringify(this.inputs)); } catch { /* none */ }
    if (old && old !== id && !this.inputs.includes(old)) await watermarkFeed.watch({ stop: `flow:${old}` });
    if (id) await watermarkFeed.watch({ flow: id });
    this.render();
  }

  private render(): void {
    const dec = watermarkFeed.decoder, online = watermarkFeed.online;
    const now = Date.now() + watermarkFeed.skewMs;
    const mods = Array.from({ length: DECODERS }, (_, k) => {
      const id = this.inputs[k] ?? '', w = id ? watermarkFeed.watches.find((x) => x.id === `flow:${id}`) : undefined;
      const last = id ? [...watermarkFeed.found].reverse().find((d) => d.watch === `flow:${id}`) : undefined;
      const fresh = !!last && now - last.at_ms < FRESH_MS;
      const name = id ? (this.flows.find((f) => f.id === id)?.label ?? id.toUpperCase()) : 'NONE';
      const state = !online ? 'NO TAP' : !id ? 'IDLE' : dec && !dec.pcm ? 'NO DECODER' : (w?.status ?? 'STARTING').toUpperCase();
      const title = dec && !dec.pcm ? `the licensed PCM decoder is not installed (${dec.why ?? ''}): ${(dec.search ?? []).join(' or ')}` : w?.status ?? '';
      return `<section class="wbs-mod nl-mod${online ? '' : ' ir-idle'}" data-nl="${k}" aria-label="${esc(`NIELSEN DECODER ${k + 1}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>ND-${k + 1}</span></div>
        <div class="mf-page nl-page">
          <span class="nl-in" data-nl-in="${k}" role="button" tabindex="0" title="${esc(`INPUT: ${id || 'none'}. Click to pick`)}">${dotName(name, 10, '', id ? 'green' : 'red')}</span>
          <div class="nl-vu" data-nl-vu="${k}">${squareVuSvg(undefined, 'crop')}</div>
          <span class="mf-lbl">CODE</span>
          <span class="nl-code" title="${esc(last ? `${last.system} ${last.code} ${last.fields.join(' ')}` : 'nothing found yet')}">${dotName(last ? last.code : '—', 10, '', fresh ? 'green' : 'red')}</span>
          <span class="mf-lbl">FOUND ${w?.found ?? 0}</span>
          <span class="nl-state" title="${esc(title)}">${dotName(state, 10, '', state === 'NO DECODER' ? 'yellow' : state === 'IDLE' || state === 'NO TAP' ? 'red' : 'green')}</span>
        </div>
        <div class="wbs-mod-does">NIELSEN</div>
      </section>`;
    });
    const html = `<div class="wbs-bay mf-bay nl-bay">${mods.join('')}</div>`;
    if (html !== this.shape) { this.shape = html; this.el.innerHTML = html; }
  }

  private paint(): void {
    this.el.querySelectorAll<HTMLElement>('[data-nl-vu]').forEach((v) => {
      const id = this.inputs[+v.dataset.nlVu!], n = v.querySelector('.ir-vusq-needle');
      const l = id ? this.levels?.flowLevels(id) : null;
      if (n) moveDial(n, (l?.peak.length ? Math.max(...l.peak) : -120) + 20);
    });
  }
}
