/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NIELSEN rack (ANALYZERS drop-up): eight watermark decoders.
 *
 * Why: the user asked for it (user, 2026-12-10: "there needs to be a rack called NIELSEN.... this is just an 8
 * channel rack of Nielsen decoders. they each need a square VU (Volume Unit) meter").
 *
 * Each decoder, from top to foot:
 * - INPUT: a red screen. Click it to pick any audio of the system: the list of every other source picker
 *   (nielsen-sources.ts; user, 2026-12-13: "i should be able to route any audio into a neilsen").
 * - The square VU of the input. It shows the peak from the TAP (data-stream-view flowLevels), never the audio.
 * - CODE: the last code that the decoder found. It is green while it is fresh.
 * - FOUND: how many codes it found.
 * - The state of the decoder: the watch status of the TAP. It is a yellow alarm while the licensed PCM (Pulse-Code Modulation) decoder is
 *   not installed.
 *
 * TAP: apps/watermark, /api/watermark {flow} / {stop} (watermark-feed.ts). This browser keeps the inputs. A decoder
 * runs in the TAP only while it has an input (NONE stops its watch).
 * Used by: src/app.ts.
 */

import { shownEvery } from './visible-loop';
import { samePhase } from './rack-patch';
import { squareVuSvg, moveDial, SQVU_DEFS } from './square-vu';
import { dotName } from '../views/xtm/lib/dot-name';
import { openDotMenu, type DotChoice } from '../views/xtm/lib/dot-select';
import { watermarkFeed } from '../app/watermark-feed';
import { fetchSources, sourceChoices, sourceName } from './nielsen-sources';
import type { RackFlow } from '../audio/engine/racks';

/** The number of decoders in the rack. */
const DECODERS = 8;
/** The localStorage key of the picked inputs. */
const KEY = 'xtm.nielsen.inputs';
/** The time, in milliseconds, that a code stays fresh (green) after the decoder finds it. */
const FRESH_MILLISECONDS = 30_000;

/** Escapes text for HTML (HyperText Markup Language). Why: flow names and codes go into innerHTML. */
const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** Reads the picked inputs from localStorage. Why: the inputs stay after a reload. */
const load = (): string[] => { try { const saved = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(saved) ? saved : []; } catch { return []; } };

/** The source of the levels of each flow. Why: the rack shows levels but does not read the audio itself. */
export interface FlowLevels { flowLevels(id: string): { peak: number[] } | null }

/** The NIELSEN rack: it draws the decoders and sends the picks to the TAP. Why: src/app.ts makes one for the rack. */
export class NielsenRack {
  private inputs = load();
  /** The sources as the TAP last gave them (GET /api/racks/flows). */
  private flows: RackFlow[] = [];
  private shape = '';

  constructor(private host: HTMLElement, private levels: FlowLevels | null) {}

  /**
   * Draws the rack and starts its loops: the flow list each 5 s and the needles each 50 milliseconds, only while it shows.
   *
   * Why: src/app.ts calls it one time when it makes the rack.
   */
  build(): this {
    if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFS);
    watermarkFeed.start(this.host);
    watermarkFeed.onChange(() => this.render());
    shownEvery(this.host, 5000, () => void this.list());
    shownEvery(this.host, 50, () => this.paint());
    this.host.addEventListener('click', (clickEvent) => {
      const selector = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-nl-in]');
      if (!selector) return;
      const decoderIndex = +selector.dataset.nlIn!;
      // Built only now, when the list opens (lazy, #38): the STREAM MANAGER of every flow picker.
      const choices: DotChoice[] = sourceChoices(this.flows);
      openDotMenu(selector, choices, this.inputs[decoderIndex] ?? '', (picked) => void this.pick(decoderIndex, picked), undefined, `ND-${decoderIndex + 1} input`);
    });
    this.render();
    return this;
  }

  /** Gets the sources that a decoder can take: any audio of the TAP (nielsen-sources.ts). Why: the INPUT list shows them. */
  private async list(): Promise<void> {
    const flows = await fetchSources();
    if (!flows) return; // no TAP
    const names = (flowList: RackFlow[]) => flowList.map((flow) => flow.id + flow.label).join();
    const renamed = names(flows) !== names(this.flows);
    this.flows = flows;
    // A TAP that restarts forgets the watches, and a source that was gone (an ingest, a receiver) can come back. Ask
    // again for each input that this browser keeps.
    for (const id of new Set(this.inputs)) if (id && !watermarkFeed.watches.some((watch) => watch.id === `flow:${id}`)) void watermarkFeed.watch({ flow: id });
    if (renamed) this.render();
  }

  /** Sets the input of decoder `k` and tells the TAP. Why: the user picks an input on the INPUT screen. */
  private async pick(decoderIndex: number, id: string): Promise<void> {
    const old = this.inputs[decoderIndex];
    this.inputs[decoderIndex] = id;
    try { localStorage.setItem(KEY, JSON.stringify(this.inputs)); } catch { /* none */ }
    if (old && old !== id && !this.inputs.includes(old)) await watermarkFeed.watch({ stop: `flow:${old}` });
    if (id) await watermarkFeed.watch({ flow: id });
    this.render();
  }

  /** Draws all decoders. It writes the DOM (Document Object Model) only when the HTML changes. Why: the feed calls it at each change. */
  private render(): void {
    const decoder = watermarkFeed.decoder, online = watermarkFeed.online;
    const now = Date.now() + watermarkFeed.skewMilliseconds;
    const mods = Array.from({ length: DECODERS }, (_, decoderIndex) => {
      const id = this.inputs[decoderIndex] ?? '', watch = id ? watermarkFeed.watches.find((candidate) => candidate.id === `flow:${id}`) : undefined;
      const last = id ? [...watermarkFeed.found].reverse().find((detection) => detection.watch === `flow:${id}`) : undefined;
      const fresh = !!last && now - last.at_ms < FRESH_MILLISECONDS;
      const name = id ? sourceName(this.flows, id) : 'NONE';
      const state = !online ? 'NO TAP' : !id ? 'IDLE' : decoder && !decoder.pcm ? 'NO DECODER' : (watch?.status ?? 'STARTING').toUpperCase();
      const title = decoder && !decoder.pcm ? `the licensed PCM decoder is not installed (${decoder.why ?? ''}): ${(decoder.search ?? []).join(' or ')}` : watch?.status ?? '';
      return `<section class="wbs-mod nl-mod${online ? '' : ' ir-idle'}" data-nl="${decoderIndex}" aria-label="${escapeHtml(`NIELSEN DECODER ${decoderIndex + 1}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M458N</span></div>
        <div class="mf-page nl-page">
          <span class="nl-in" data-nl-in="${decoderIndex}" role="button" tabindex="0" title="${escapeHtml(`INPUT: ${id || 'none'}. Click to pick`)}">${dotName(name, 10, '', id ? 'green' : 'red')}</span>
          <div class="nl-vu" data-nl-vu="${decoderIndex}">${squareVuSvg(undefined, 'crop')}</div>
          <span class="mf-lbl">CODE</span>
          <span class="nl-code" title="${escapeHtml(last ? `${last.system} ${last.code} ${last.fields.join(' ')}` : 'nothing found yet')}">${dotName(last ? last.code : '—', 10, '', fresh ? 'green' : 'red')}</span>
          <span class="mf-lbl">FOUND ${watch?.found ?? 0}</span>
          <span class="nl-state" title="${escapeHtml(title)}">${dotName(state, 10, '', state === 'NO DECODER' ? 'yellow' : state === 'IDLE' || state === 'NO TAP' ? 'red' : 'green')}</span>
        </div>
        <div class="wbs-mod-does">NIELSEN / ND-${decoderIndex + 1}</div>
      </section>`;
    });
    const html = `<div class="wbs-bay mf-bay nl-bay">${mods.join('')}</div>`;
    // (a scrolling screen's phase is not a change: samePhase, rack-patch.ts; NO TAP scrolls and rebuilt the rack each 5 s)
    if (!samePhase(this.shape, html)) { this.shape = html; this.host.innerHTML = html; }
  }

  /** Moves each needle to the peak of its input. Why: the needles move at 50 milliseconds, between the renders. */
  private paint(): void {
    this.host.querySelectorAll<HTMLElement>('[data-nl-vu]').forEach((meter) => {
      const id = this.inputs[+meter.dataset.nlVu!], needle = meter.querySelector('.ir-vusq-needle');
      const levels = id ? this.levels?.flowLevels(id) : null;
      if (needle) moveDial(needle, (levels?.peak.length ? Math.max(...levels.peak) : -120) + 20);
    });
  }
}
