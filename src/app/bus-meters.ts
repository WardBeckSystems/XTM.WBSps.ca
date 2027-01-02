/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The tiny VU (Volume Unit) meters under the POD-22 (the Ward-Beck bar meter): SUB 1 to 8, then the auxiliary buses 1 to 8
 * (user, 2027-01-02: tiny meters in this space, "stacked stereo if there are more than one outputs to the bus").
 *
 * | The bus has           | What shows                                      |
 * |-----------------------|-------------------------------------------------|
 * | One channel           | One meter                                       |
 * | Two or more           | The left channel over the right channel         |
 * | A width but one level | One meter: an older Tap tells no second level   |
 * | No Tap                | The needles rest: no level is invented          |
 *
 * −20 dBFS (decibels relative to full scale) reads 0 VU, as on the meters of the SUMMING tab.
 * Used by: src/app.ts. Style: css/components/bus-meters.css. Checked by: tools/check-bus-meters.mjs.
 */
import { faders, type Faders } from '../../SUB MODULE - Faders.WBSps.ca/web/faders';
import { moveDial, squareVuSvg, SQVU_DEFINITIONS } from '../modules/square-vu';
import { ShownTimer } from '../modules/visible-loop';

const BUSES = 8, REST_DECIBELS = -120, ZERO_VU_DECIBELS = -20, MOVE_EVERY_MILLISECONDS = 50;
/** A bus of the reply. `channel_dbfs`: the peak of each channel of each SUB or auxiliary bus, from a Tap that tells it. */
type WideBus = Faders['buses']['sub'] & { 'channel_dbfs'?: number[][] };
type Reply = Pick<Faders, 'groups'> & { buses: { sub: WideBus; 'aux': WideBus } };
/** One bus, and the levels of the channels that its meters show: one, or the left and the right. */
export interface BusLevels { name: string; levels: number[] }

/** What the Tap tells of each bus. The level of a SUB is that of its sub-group, which has each channel. */
export function busLevels({ buses, groups }: Reply): BusLevels[] {
  const pair = (levels: number[]): number[] => (levels.length ? levels.slice(0, 2) : [REST_DECIBELS]);
  const numbers = Array.from({ length: BUSES }, (_, place) => place);
  return [
    ...numbers.map((place) => ({ name: `SUB ${place + 1}`, levels: pair(buses.sub.channel_dbfs?.[place] ?? groups.find(({ sub, group }) => (sub ?? group) === place + 1)?.dbfs ?? buses.sub.dbfs.slice(place, place + 1)) })),
    ...numbers.map((place) => ({ name: `AUX ${place + 1}`, levels: pair(buses.aux.channel_dbfs?.[place] ?? buses.aux.dbfs.slice(place, place + 1)) })),
  ];
}

/** Puts the row under the POD-22 in `wrap`. */
export function initialiseBusMeters(wrap: HTMLElement): void {
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFINITIONS);
  const row = document.createElement('div');
  row.className = 'bus-meters';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'VU meters of SUB 1 to 8 and AUX 1 to 8');
  const stage = wrap.querySelector<HTMLElement>('#pod22Stage');
  if (stage) {
    stage.after(row);
    // the meters beside the POD-22 stay as tall as it, and not as tall as the row with it
    new ResizeObserver(() => wrap.style.setProperty('--pod-stage', `${stage.offsetHeight}px`)).observe(stage);
  } else wrap.append(row);

  let drawn = '';
  let needles: Element[][] = [];
  const draw = (buses: BusLevels[]): void => {
    const shape = buses.map(({ levels }) => levels.length).join();
    if (shape !== drawn) {
      drawn = shape;
      row.innerHTML = buses.map(({ name, levels }) => `<div class="bus-meter" data-bus="${name}" title="${name}${levels.length > 1 ? ': the left channel over the right' : ''}">${
        levels.map(() => squareVuSvg(undefined, 'crop')).join('')}<span>${name}</span></div>`).join('');
      needles = [...row.children].map((meter) => [...meter.querySelectorAll('.ir-vusq-needle')]);
    }
    buses.forEach(({ levels }, bus) => levels.forEach((level, channel) => {
      const needle = needles[bus]?.[channel];
      if (needle) moveDial(needle, (faders.online ? level : REST_DECIBELS) - ZERO_VU_DECIBELS);
    }));
  };
  draw(busLevels(faders.s));
  faders.watch(row);
  new ShownTimer(MOVE_EVERY_MILLISECONDS, () => draw(busLevels(faders.s))).watch(row);
}
