/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the LAB TEST BENCH: the usual front panel of each bench instrument, ten units wide. They are blank
 * structure: no instrument is connected and nothing is measured. A mode key lights and names what the screen would
 * show; a knob turns.
 */
import { elmaKnobSvg, installKnobDefinitions } from '../../src/modules/insert-rack';
import { INSTRUMENTS, type Group, type InstrumentId } from './lab-panel-tables';
import './lab-bench.css';
import { escapeMarkup } from '../../src/core/escape-markup';

/** A key's legend and the unit it puts on the first readout (after its first |). */
const legendOf = (key: string): [string, string] => { const split = key.indexOf('|'); return split < 0 ? [key, ''] : [key.slice(0, split), key.slice(split + 1)]; };

/** Gives the HTML (HyperText Markup Language) of one group. */
function groupHtml(group: Group): string {
  const body = 'keys' in group
    ? `<div class="bench-keys">${group.keys.map((key, place) => {
      const [legend, unit] = legendOf(key), lit = place === (group.lit ?? 0);
      return `<button type="button" class="wbs-key bench-key${lit ? ' active' : ''}" data-bench-unit="${escapeMarkup(unit)}" aria-pressed="${lit}">${escapeMarkup(legend)}</button>`;
    }).join('')}</div>`
    : 'knobs' in group
      ? `<div class="bench-knobs">${group.knobs.map((label) => `<div class="bench-knob"><div class="wr-pan" style="--rot:0deg"><span class="wr-elma ir-knob">${elmaKnobSvg('white')}</span>
        <input type="range" class="wr-mix-pan" min="-1" max="1" step="0.01" value="0" aria-label="${escapeMarkup(label)}" title="${escapeMarkup(label)}: no instrument connected"></div><span class="bench-label">${escapeMarkup(label)}</span></div>`).join('')}</div>`
      : `<div class="bench-jacks">${group.jacks.map((label) => `<span class="bench-jack"><i></i><span class="bench-label">${escapeMarkup(label)}</span></span>`).join('')}</div>`;
  return `<div class="wbs-mod-grp" data-title="${escapeMarkup(group.title)}">${body}</div>`;
}

/** Gives the drawing of an empty graticule of `columns` by `rows` divisions. */
function graticuleSvg(columns: number, rows: number): string {
  const lines = [
    ...Array.from({ length: columns + 1 }, (_, column) => `M${column * 40} 0V${rows * 40}`),
    ...Array.from({ length: rows + 1 }, (_, row) => `M0 ${row * 40}H${columns * 40}`),
  ].join('');
  return `<svg class="bench-graticule" viewBox="-2 -2 ${columns * 40 + 4} ${rows * 40 + 4}" role="img" aria-label="an empty screen"><path d="${lines}"/>
    <path class="bench-axis" d="M${columns * 20} 0V${rows * 40}M0 ${rows * 20}H${columns * 40}"/></svg>`;
}

/** Gives the HTML of one module of `units` width. */
const moduleHtml = (title: string, units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeMarkup(`${title} ${name}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeMarkup(name)}</div></section>`;

/** Draws the instrument `id` on `stage`. Its keys light one at a time in their group. */
export function mount(stage: HTMLElement, id: InstrumentId): void {
  installKnobDefinitions();
  const instrument = INSTRUMENTS[id], screen = instrument.screen;
  const shown = 'graticule' in screen
    ? `<div class="bench-screen">${graticuleSvg(...screen.graticule)}<span class="bench-nothing">NOT CONNECTED</span></div><div class="bench-legend">${escapeMarkup(screen.legend)}</div>`
    : `<div class="bench-readouts">${screen.readouts.map(([label, unit]) => `<div class="bench-readout"><span class="bench-label">${escapeMarkup(label)}</span><output>- - . - - -</output><b>${escapeMarkup(unit)}</b></div>`).join('')}</div>
      <span class="bench-nothing">NOT CONNECTED</span>`;
  stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(instrument.title, instrument.units, instrument.title, shown)}${
    instrument.modules.map((module) => moduleHtml(instrument.title, module.units ?? 1, module.name, module.groups.map(groupHtml).join(''))).join('')}</div>`;
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('.bench-key');
    if (!key) return;
    key.parentElement!.querySelectorAll('.bench-key').forEach((other) => { other.classList.toggle('active', other === key); other.setAttribute('aria-pressed', String(other === key)); });
    const unit = key.dataset.benchUnit, readout = stage.querySelector('.bench-readout b');
    if (!unit || !readout) return;
    // one function of the meter at a time: the keys of the other function modules go out
    stage.querySelectorAll<HTMLElement>('.bench-key[data-bench-unit]:not([data-bench-unit=""])').forEach((other) => { if (other !== key) { other.classList.remove('active'); other.setAttribute('aria-pressed', 'false'); } });
    readout.textContent = unit;
  });
  stage.addEventListener('input', (inputEvent) => {
    const range = (inputEvent.target as Element).closest<HTMLInputElement>('input[type="range"]');
    range?.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${+range.value * 135}deg`);
  });
}
