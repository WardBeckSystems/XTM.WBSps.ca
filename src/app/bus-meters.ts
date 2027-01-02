/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tiny VU (Volume Unit) meters under the POD-22 (the Ward-Beck bar meter): SUB 1 to 8, then the auxiliary buses 1 to 8
 * (user, 2027-01-02: tiny meters in this space). MASTER 1 and 2 stand at the left of the bar meter ("where the Pod 22
 * starts there is ample room here for M1 and M2").
 *
 * | The bus has           | What shows                                      |
 * |-----------------------|-------------------------------------------------|
 * | One channel           | One meter                                       |
 * | Two or more           | One meter with two needles: left, and right in red |
 * | A width but one level | One meter: an older Tap tells no second level   |
 * | No Tap                | The needles rest: no level is invented          |
 *
 * −20 dBFS (decibels relative to full scale) reads 0 VU, as on the meters of the SUMMING tab.
 * Used by: src/app.ts. Style: css/components/bus-meters.css. Checked by: tools/check-bus-meters.mjs.
 */
import { faders, type Faders } from '../../SUB MODULE - Faders.WBSps.ca/web/faders';
import { auxiliaryNames, subGroupFallback, subGroupNames } from '../../SUB MODULE - Faders.WBSps.ca/web/bus-names';
import { editTape, maskingTape, tapeBusy, type TapeStore } from '../modules/masking-tape';
import { moveDial, sqvuNeedle, squareVuSvg, SQVU_DEFINITIONS } from '../modules/square-vu';
import { ShownTimer } from '../modules/visible-loop';

const RIGHT_COLOUR = '#c8141e', TAPE_LETTERS = 16, BUSES = 8, REST_DECIBELS = -120, ZERO_VU_DECIBELS = -20, MOVE_EVERY_MILLISECONDS = 50;
/** A bus of the reply. `channel_dbfs`: the peak of each channel of each SUB or auxiliary bus, from a Tap that tells it. */
type WideBus = Faders['buses']['sub'] & { 'channel_dbfs'?: number[][] };
type Reply = Pick<Faders, 'groups'> & { buses: Pick<Faders['buses'], 'master'> & { sub: WideBus; 'aux': WideBus } };
/** The masking tape of a bus: its store, its number in it, and what it shows while nothing is written on it. */
interface BusTape { store: TapeStore; id: string; fallback: string }
/** One bus, its tape, and the levels of the channels that its meter shows: one, or the left and the right. */
export interface BusLevels { name: string; levels: number[]; tape?: BusTape }

/** What the Tap tells of each bus. The level of a SUB is that of its sub-group, which has each channel. */
export function busLevels({ buses, groups }: Reply): BusLevels[] {
  const pair = (levels: number[]): number[] => (levels.length ? levels.slice(0, 2) : [REST_DECIBELS]);
  const numbers = Array.from({ length: BUSES }, (_, place) => place);
  return [
    ...numbers.map((place) => ({ name: `SUB ${place + 1}`, levels: pair(buses.sub.channel_dbfs?.[place] ?? groups.find(({ sub, group }) => (sub ?? group) === place + 1)?.dbfs ?? buses.sub.dbfs.slice(place, place + 1)),
      tape: { store: subGroupNames, id: String(place + 1), fallback: subGroupFallback(groups.find(({ group }) => group === place + 1) ?? { group: place + 1, label: '' }) } })),
    ...numbers.map((place) => ({ name: `AUX ${place + 1}`, levels: pair(buses.aux.channel_dbfs?.[place] ?? buses.aux.dbfs.slice(place, place + 1)),
      tape: { store: auxiliaryNames, id: String(place + 1), fallback: '' } })),
  ];
}

/** What the Tap tells of MASTER 1 and MASTER 2. */
export const masterLevels = ({ buses }: Pick<Reply, 'buses'>): BusLevels[] => [0, 1].map((place) => ({ name: `M${place + 1}`, levels: [buses.master.dbfs[place] ?? REST_DECIBELS] }));

/** Draws the meters of `buses` in `home`, and again when a bus gets another number of needles; then moves the needles. */
export function meterDrawer(home: HTMLElement): (buses: BusLevels[]) => void {
  let drawn = '';
  let needles: Element[][] = [];
  return (buses) => {
    const tapes = buses.map(({ tape }) => (tape ? maskingTape(tape.store, tape.id, tape.fallback, { className: 'bus-tape' }) : ''));
    const shape = buses.map(({ levels }, place) => levels.length + tapes[place]!).join();
    // not while the user writes on a tape: the field would go
    if (shape !== drawn && !tapeBusy(home)) {
      drawn = shape;
      home.innerHTML = buses.map(({ name, levels }, place) => `<div class="bus-meter" data-bus="${name}" title="${name}${levels.length > 1 ? ': left, and right in red' : ''}">${
        squareVuSvg(levels.length > 1 ? sqvuNeedle(undefined, RIGHT_COLOUR) + sqvuNeedle() : undefined, 'crop')}<span class="bus-name">${name}</span>${tapes[place]}</div>`).join('');
      // the needle of the right channel is under that of the left
      needles = [...home.children].map((meter) => [...meter.querySelectorAll('.ir-vusq-needle')].reverse());
    }
    buses.forEach(({ levels }, bus) => levels.forEach((level, channel) => {
      const needle = needles[bus]?.[channel];
      if (needle) moveDial(needle, (faders.online ? level : REST_DECIBELS) - ZERO_VU_DECIBELS);
    }));
  };
}

/** Lets the user write on the tapes of `row`: the same tapes as those of the SUMMING tab. */
function tapesCanBeWritten(row: HTMLElement): void {
  row.addEventListener('click', (clickEvent) => {
    const tape = (clickEvent.target as Element).closest<HTMLElement>('.bus-tape'), bus = tape?.closest<HTMLElement>('[data-bus]')?.dataset.bus;
    if (!tape || !bus) return;
    clickEvent.stopPropagation();
    editTape(tape, bus.startsWith('SUB') ? subGroupNames : auxiliaryNames, () => {}, TAPE_LETTERS);
  });
}

/** Makes a group of meters for a reader that cannot see it too. */
function meterGroup(className: string, label: string): HTMLElement {
  const group = document.createElement('div');
  group.className = className;
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  return group;
}

/**
 * Puts the row under the POD-22 in `wrap`, and MASTER 1 and 2 at its left. `leftIsTaken` tells if the bar meter itself
 * uses the space at the left (its extended range): the two masters then give way.
 */
export function initialiseBusMeters(wrap: HTMLElement, leftIsTaken: () => boolean): void {
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFINITIONS);
  const row = meterGroup('bus-meters', 'VU meters of SUB 1 to 8 and AUX 1 to 8');
  const masters = meterGroup('bus-masters', 'VU meters of MASTER 1 and 2');
  const stage = wrap.querySelector<HTMLElement>('#pod22Stage');
  if (stage) {
    stage.after(row);
    // the meters beside the POD-22 stay as tall as it, and not as tall as the row with it
    new ResizeObserver(() => wrap.style.setProperty('--pod-stage', `${stage.offsetHeight}px`)).observe(stage);
  } else wrap.append(row);

  wrap.append(masters);
  tapesCanBeWritten(row);
  const drawRow = meterDrawer(row), drawMasters = meterDrawer(masters);
  const draw = (): void => {
    masters.hidden = leftIsTaken();
    drawRow(busLevels(faders.s));
    drawMasters(masterLevels(faders.s));
  };
  draw();
  faders.watch(row);
  new ShownTimer(MOVE_EVERY_MILLISECONDS, draw).watch(row);
}
