/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * BUNCH OF METERS (ANALYZERS): square VU (Volume Unit) meters, five stereo and five mono, each on a flow the user picks.
 *
 * Why: the user asked for it (user, 2026-12-24: "another Analyzer of just VU meters Mono ones and stereo ones … a whole
 * bucket the user can choose to use, like a buffet"; 'just "Bunch of meters"').
 * The levels are the rms (root mean square) of each channel from GET /api/mxl/rings of the Audio Tap; −20 dBFS
 * (decibels relative to full scale) reads 0 VU. The picks are kept in this browser.
 */
import './meter-bunch.css';
import { tapBase } from '../core/tap-base';
import { squareVuSvg, moveDial, SQVU_DEFINITIONS } from '../modules/square-vu';
import { shownFrames } from '../modules/visible-loop';
import { escapeMarkup } from '../core/escape-markup';
import { heldOptionIn, listOf, noteName } from '../modules/pick-presence';

interface Flow { flow_id: string; label: string; channel_count: number; channels: { rms_db: number }[] }
interface Pick { flow: string; channel: number }

const STORE = 'xtm.meterbunch';
/** The master bus of the console, the source of a meter that nobody set. */
const MASTER_BUS = 'wbs-flow-master-stereo';
/** The meters of each module, in order: two is stereo, one is mono. */
const WIDTHS = [2, 2, 2, 2, 2, 1, 1, 1, 1, 1];

/** Connects and draws the bucket in `stage`. Why: the XTM (Ward-Beck XTM console) calls it once. */
export function installMeterBunch(stage: HTMLElement): void {
  let flows: Flow[] = [];
  let listed = '';
  let busy = false;
  let read = 0;
  let picks: Pick[] = [];
  try { picks = JSON.parse(localStorage.getItem(STORE) ?? '[]'); } catch { /* none kept */ }
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFINITIONS);
  stage.innerHTML = `<div class="wbs-bay mb-bay">${WIDTHS.map((width, index) => `<section class="wbs-mod mb-mod" data-mb="${index}" aria-label="${width > 1 ? 'Stereo' : 'Mono'} VU meter ${index + 1}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M405</span></div>
    ${Array.from({ length: width }, (_, side) => `<div class="mb-vu" data-mb-side="${side}">${squareVuSvg(undefined, 'crop')}<span>${width > 1 ? 'LR'[side] : 'MONO'}</span></div>`).join('')}
    <select class="mb-source" aria-label="Flow of meter ${index + 1}"></select>
    <select class="mb-channel" aria-label="First channel of meter ${index + 1}"></select>
    <div class="wbs-mod-does">${width > 1 ? 'STEREO VU' : 'MONO VU'}</div>
  </section>`).join('')}</div>`;
  const modules = [...stage.querySelectorAll<HTMLElement>('[data-mb]')];
  // A meter without a pick starts on the master bus, by its fixed id: never on the first flow of the list, which
  // changes with the list (XTM issue 444).
  const pickOf = (index: number): Pick => picks[index] ?? { flow: MASTER_BUS, channel: 0 };

  /** Fills the two pickers of each module. Why: only when the flows or a pick change, so an open list stays. */
  const fill = () => modules.forEach((module, index) => {
    const pick = pickOf(index), flow = flows.find((candidate) => candidate.flow_id === pick.flow);
    const source = module.querySelector<HTMLSelectElement>('.mb-source')!, channel = module.querySelector<HTMLSelectElement>('.mb-channel')!;
    // a source that is gone stays picked: its name and GONE, never another source
    flows.forEach((candidate) => noteName(candidate.flow_id, candidate.label));
    const held = heldOptionIn('meter-bunch', pick.flow, '', 12, 1, listOf(flows.map((candidate) => candidate.flow_id)));
    source.innerHTML = flows.length ? held.option + flows.map((candidate) => `<option value="${escapeMarkup(candidate.flow_id)}">${escapeMarkup(candidate.label)}</option>`).join('') : '<option value="">no TAP</option>';
    source.title = held.title;
    if (flows.length) source.value = pick.flow;
    const step = WIDTHS[index]!;
    channel.innerHTML = Array.from({ length: Math.ceil((flow?.channel_count ?? step) / step) }, (_, group) => `<option value="${group * step}">CH ${group * step + 1}${step > 1 ? `-${group * step + 2}` : ''}</option>`).join('');
    channel.value = String(pick.channel);
  });
  stage.addEventListener('change', (changeEvent) => {
    const module = (changeEvent.target as HTMLElement).closest<HTMLElement>('[data-mb]');
    if (!module) return;
    const source = module.querySelector<HTMLSelectElement>('.mb-source')!, channel = module.querySelector<HTMLSelectElement>('.mb-channel')!;
    // with no TAP the source list is empty: a change of channel keeps the pick, it does not store an empty one
    const index = +module.dataset.mb!;
    picks[index] = { flow: source.value || pickOf(index).flow, channel: changeEvent.target === source ? 0 : +channel.value };
    localStorage.setItem(STORE, JSON.stringify(picks));
    fill();
  });
  fill();

  shownFrames(stage, () => {
    if (!busy && performance.now() - read > 100) {
      busy = true;
      read = performance.now();
      fetch(`${tapBase()}/api/mxl/rings`, { cache: 'no-store' }).then((response) => response.json()).then((reply) => { flows = reply.flows ?? []; })
        .catch(() => { flows = []; }).finally(() => {
          busy = false;
          const signature = flows.map((flow) => `${flow.flow_id} ${flow.label} ${flow.channel_count}`).join();
          if (signature !== listed) { listed = signature; fill(); }
        });
    }
    modules.forEach((module, index) => {
      const pick = pickOf(index), flow = flows.find((candidate) => candidate.flow_id === pick.flow);
      module.querySelectorAll<HTMLElement>('[data-mb-side]').forEach((meter) => {
        const needle = meter.querySelector('.ir-vusq-needle');
        if (needle) moveDial(needle, (flow?.channels[pick.channel + +meter.dataset.mbSide!]?.rms_db ?? -120) + 20);
      });
    });
  });
}
