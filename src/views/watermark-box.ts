/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NIELSEN box on the data tab. It sets what the watermark decoder listens to.
 *
 * Why a separate file: the box has its own controls and its own feed (app/watermark-feed.ts).
 * data-stream-view.ts uses it.
 * - A flow of the Tap goes to Nielsen's licensed PCM decoder, when the decoder is installed.
 * - An HLS stream gives Nielsen ID3 tags.
 * - Each watch shows its state and its count. ✕ ends the watch.
 * The loudness scope shows each code that the decoder finds.
 */

import { watermarkFeed } from '../app/watermark-feed';

/** Escapes text for HTML. Why: flow names and URLs go into innerHTML. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** The time that the lamp stays lit after the last detection, in ms. Why: one code every few seconds must keep the lamp lit. */
const LIVE_MS = 15000;

/**
 * The NIELSEN WATERMARK box: the decoder state, the WATCH controls and the list of watches.
 *
 * Why: the user starts and stops the watermark watches from the data tab.
 */
export class WatermarkBox {
  private el: HTMLElement;
  private flows: () => { flow_id: string; label: string }[];
  /** The JSON of the last drawn watch list. Why: render() draws the list again only when it changes. */
  private key = '';

  /** Draws the box, connects the controls and starts the feed. Why: `flows` gives the current flows for the list. */
  constructor(el: HTMLElement, flows: () => { flow_id: string; label: string }[]) {
    this.el = el;
    this.flows = flows;
    el.innerHTML = `
      <div class="rc-telemetry-box-title wm-title"><span class="wm-lamp" id="wmLamp"></span>NIELSEN WATERMARK</div>
      <div class="rc-telemetry-box-body">
        <div class="rc-telemetry-item"><span>Decoder:</span> <strong id="wmDecoder">—</strong></div>
        <div class="wm-add">
          <select id="wmFlow" title="A flow the Tap carries: its audio to the PCM decoder"></select>
          <button type="button" class="wm-btn" id="wmWatchFlow">WATCH</button>
        </div>
        <div class="wm-add">
          <input id="wmHls" type="url" placeholder="HLS playlist URL (.m3u8)" spellcheck="false" />
          <button type="button" class="wm-btn" id="wmWatchHls">WATCH</button>
        </div>
        <div class="wm-error" id="wmError"></div>
        <div class="wm-watches" id="wmWatches"></div>
      </div>`;
    const $ = (id: string) => el.querySelector('#' + id) as HTMLElement;
    const go = async (body: { flow?: string; hls?: string; stop?: string }) => {
      $('wmError').textContent = (await watermarkFeed.watch(body)) ?? '';
    };
    $('wmWatchFlow').addEventListener('click', () => {
      const f = ($('wmFlow') as HTMLSelectElement).value;
      if (f) go({ flow: f });
    });
    const hls = () => {
      const u = ($('wmHls') as HTMLInputElement).value.trim();
      if (u) go({ hls: u }).then(() => { if (!$('wmError').textContent) ($('wmHls') as HTMLInputElement).value = ''; });
    };
    $('wmWatchHls').addEventListener('click', hls);
    $('wmHls').addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') hls(); });
    $('wmWatches').addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-wm-stop]')?.dataset.wmStop;
      if (id) go({ stop: id });
    });
    watermarkFeed.onChange(() => this.render());
    watermarkFeed.start(this.el);
    this.render();
  }

  /** Draws the lamp, the decoder line, the flow list and the watches. Why: the feed calls it at each change. */
  render(): void {
    const $ = (id: string) => this.el.querySelector('#' + id) as HTMLElement;
    const f = watermarkFeed;
    const live = f.recent(LIVE_MS).length > 0;
    $('wmLamp').classList.toggle('lit-green', live);

    const dec = f.decoder;
    const d = $('wmDecoder');
    d.textContent = !f.online ? 'Tap not answering' : dec?.pcm ? `PCM ${dec.name}` : 'ID3 only (no PCM decoder)';
    d.title = dec?.pcm ? dec.path ?? '' : dec?.search?.length ? `Nielsen's licensed decoder goes in:\n${dec.search.join('\n')}` : '';
    d.className = dec?.pcm ? 'rc-tone-ok' : '';

    const sel = $('wmFlow') as HTMLSelectElement;
    const flows = this.flows();
    const fk = flows.map((x) => x.flow_id).join('|');
    if (fk !== sel.dataset.key) {
      const keep = sel.value;
      sel.innerHTML = flows.map((x) => `<option value="${esc(x.flow_id)}">${esc(String(x.label || x.flow_id).replace(/\s*\([^)]*\)\s*$/, ''))}</option>`).join('');
      if (keep) sel.value = keep;
      sel.dataset.key = fk;
    }

    const key = JSON.stringify(f.watches);
    if (key === this.key) return;
    this.key = key;
    $('wmWatches').innerHTML = f.watches.map((w) => `
      <div class="wm-watch" title="${esc(w.source)}">
        <span class="wm-kind">${w.kind === 'hls' ? 'HLS' : 'FLOW'}</span>
        <span class="wm-src">${esc(f.sourceName(w.id))}</span>
        <span class="wm-status">${esc(w.status)}</span>
        <strong class="wm-count${w.found ? ' rc-tone-ok' : ''}">${w.found}</strong>
        <button type="button" class="wm-stop" data-wm-stop="${esc(w.id)}" title="Stop watching">✕</button>
      </div>`).join('');
  }
}
