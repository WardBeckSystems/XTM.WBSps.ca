/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `meters` of a meter bridge: one pair of VU (Volume Unit) meters on one flow (XTM (Ward-Beck XTM console)
 * issue 454).
 *
 * | Setting   | Meaning                                                                                 |
 * |-----------|-----------------------------------------------------------------------------------------|
 * | `flow`    | `source` (or empty): the flow that INPUT 1 to 4 of this bridge picked. Else a flow's name or identifier |
 * | `channel` | The first of its two channels, from 1                                                   |
 *
 * The levels are the rms (root mean square) of each channel from the Tap; −20 dBFS (decibels relative to full scale)
 * reads 0 VU, as on the BUNCH OF METERS. With no Tap, or a flow that the Tap does not list, the needles rest and the
 * legend says so: no level is invented. The needles are the bridge's own: the small dials of the Like.audio look copy
 * the big meters, which a console window does not have.
 */
import { moveDial, squareVuSvg, SQVU_DEFINITIONS } from '../../../modules/square-vu';
import { putText } from '../../../modules/visible-loop';
import { findFlow, watchRings, type RingFlow } from '../meter-feed';
import type { MountPart } from '../bridge-parts';

/** The level of a needle at rest, in decibels relative to full scale. */
const REST_DECIBELS = -120;
/** What 0 VU is, in decibels relative to full scale. */
const ZERO_VU_DECIBELS = -20;

/** Draws the pair in `host` and moves it from the window's one meter reader. */
export const mountMeters: MountPart = (host, context) => {
  if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFINITIONS);
  host.classList.add('bridge-meters');
  host.innerHTML = `${['L', 'R'].map((side) => `<div class="bridge-meter" data-side="${side}">${squareVuSvg(undefined, 'crop')}<span>${side}</span></div>`).join('')}<span class="bridge-legend" role="status"></span>`;
  const needles = [...host.querySelectorAll('.bridge-meter .ir-vusq-needle')];
  const legend = host.querySelector<HTMLElement>('.bridge-legend')!;
  const fixed = String(context.settings.flow ?? '').trim();
  const follows = !fixed || fixed.toLowerCase() === 'source';
  const first = Math.max(1, Math.floor(Number(context.settings.channel) || 1)) - 1;
  const draw = (flows: RingFlow[] | null): void => {
    const wanted = follows ? context.source.flow() : fixed;
    const flow = findFlow(flows, wanted);
    needles.forEach((needle, side) => moveDial(needle, (flow?.channels[first + side]?.rms_db ?? REST_DECIBELS) - ZERO_VU_DECIBELS));
    putText(legend, !flows ? 'NO TAP' : flow ? flow.label || flow.flow_id : wanted ? `${wanted}: NOT THERE` : 'NO FLOW');
    host.dataset.flow = flow?.flow_id ?? '';
  };
  let lastFlows: RingFlow[] | null = null;
  const stopFeed = watchRings(host, (flows) => { lastFlows = flows; draw(flows); });
  const stopSource = context.source.onChange(() => draw(lastFlows));
  draw(null);
  return () => { stopFeed(); stopSource(); host.innerHTML = ''; host.classList.remove('bridge-meters'); delete host.dataset.flow; };
};
