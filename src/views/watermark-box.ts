/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NIELSEN box on the data tab. It sets what the watermark decoder listens to.
 *
 * Why a separate file: the box has its own controls and its own feed (app/watermark-feed.ts).
 * data-stream-view.ts uses it.
 * - A flow of the Tap goes to Nielsen's licensed PCM (Pulse-Code Modulation) decoder, when the decoder is installed.
 * - An HLS (HTTP (HyperText Transfer Protocol) Live Streaming) stream gives Nielsen ID3 tags.
 * - Each watch shows its state and its count. ✕ ends the watch.
 * The loudness scope shows each code that the decoder finds.
 */

import { watermarkFeed } from '../app/watermark-feed';
import { escapeMarkup } from '../core/escape-markup';
import { heldOptionIn, listOf, noteName } from '../modules/pick-presence';

/** The time that the lamp stays lit after the last detection, in milliseconds. Why: one code every few seconds must keep the lamp lit. */
const LIVE_MILLISECONDS = 15000;

/**
 * The NIELSEN WATERMARK box: the decoder state, the WATCH controls and the list of watches.
 *
 * Why: the user starts and stops the watermark watches from the data tab.
 */
export class WatermarkBox {
  private element: HTMLElement;
  private flows: () => { flow_id: string; label: string }[];
  /** The JSON (JavaScript Object Notation) of the last drawn watch list. Why: render() draws the list again only when it changes. */
  private key = '';

  /** Draws the box, connects the controls and starts the feed. Why: `flows` gives the current flows for the list. */
  constructor(element: HTMLElement, flows: () => { flow_id: string; label: string }[]) {
    this.element = element;
    this.flows = flows;
    element.innerHTML = `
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
    const $ = (id: string) => element.querySelector('#' + id) as HTMLElement;
    const go = async (body: { flow?: string; hls?: string; stop?: string }) => {
      $('wmError').textContent = (await watermarkFeed.watch(body)) ?? '';
    };
    $('wmWatchFlow').addEventListener('click', () => {
      const flow = ($('wmFlow') as HTMLSelectElement).value;
      if (flow) go({ flow: flow });
    });
    const hls = () => {
      const address = ($('wmHls') as HTMLInputElement).value.trim();
      if (address) go({ hls: address }).then(() => { if (!$('wmError').textContent) ($('wmHls') as HTMLInputElement).value = ''; });
    };
    $('wmWatchHls').addEventListener('click', hls);
    $('wmHls').addEventListener('keydown', (keyEvent) => { if ((keyEvent as KeyboardEvent).key === 'Enter') hls(); });
    $('wmWatches').addEventListener('click', (clickEvent) => {
      const id = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-wm-stop]')?.dataset.wmStop;
      if (id) go({ stop: id });
    });
    watermarkFeed.onChange(() => this.render());
    watermarkFeed.start(this.element);
    this.render();
  }

  /** Draws the lamp, the decoder line, the flow list and the watches. Why: the feed calls it at each change. */
  render(): void {
    const $ = (id: string) => this.element.querySelector('#' + id) as HTMLElement;
    const feed = watermarkFeed;
    const live = feed.recent(LIVE_MILLISECONDS).length > 0;
    $('wmLamp').classList.toggle('lit-green', live);

    const decoder = feed.decoder;
    const decoderElement = $('wmDecoder');
    decoderElement.textContent = !feed.online ? 'Tap not answering' : decoder?.pcm ? `PCM ${decoder.name}` : 'ID3 only (no PCM decoder)';
    decoderElement.title = decoder?.pcm ? decoder.path ?? '' : decoder?.search?.length ? `Nielsen's licensed decoder goes in:\n${decoder.search.join('\n')}` : '';
    decoderElement.className = decoder?.pcm ? 'rc-tone-ok' : '';

    const flowSelector = $('wmFlow') as HTMLSelectElement;
    const flows = this.flows();
    const flowKeys = flows.map((flow) => flow.flow_id).join('|');
    if (flowKeys !== flowSelector.dataset.key) {
      const keep = flowSelector.value;
      // The box keeps its choice while the flow is gone: its name and GONE, and WATCH is off. It never falls back
      // to the first flow (XTM (Ward-Beck XTM console) issue 444).
      flows.forEach((flow) => noteName(flow.flow_id, flow.label));
      const held = heldOptionIn('watermark', keep, '', 16, 1, listOf(flows.map((flow) => flow.flow_id)));
      flowSelector.innerHTML = held.option + flows.map((flow) => `<option value="${escapeMarkup(flow.flow_id)}">${escapeMarkup(String(flow.label || flow.flow_id).replace(/\s*\([^)]*\)\s*$/, ''))}</option>`).join('');
      if (keep) flowSelector.value = keep;
      flowSelector.dataset.key = flowKeys;
      const watchKey = $('wmWatchFlow') as HTMLButtonElement;
      watchKey.disabled = !!held.option;
      watchKey.title = held.option ? 'The picked flow is gone: WATCH waits until it returns, or pick another' : '';
    }

    const key = JSON.stringify(feed.watches);
    if (key === this.key) return;
    this.key = key;
    $('wmWatches').innerHTML = feed.watches.map((watch) => `
      <div class="wm-watch" title="${escapeMarkup(watch.source)}">
        <span class="wm-kind">${watch.kind === 'hls' ? 'HLS' : 'FLOW'}</span>
        <span class="wm-src">${escapeMarkup(feed.sourceName(watch.id))}</span>
        <span class="wm-status">${escapeMarkup(watch.status)}</span>
        <strong class="wm-count${watch.found ? ' rc-tone-ok' : ''}">${watch.found}</strong>
        <button type="button" class="wm-stop" data-wm-stop="${escapeMarkup(watch.id)}" title="Stop watching">✕</button>
      </div>`).join('');
  }
}
