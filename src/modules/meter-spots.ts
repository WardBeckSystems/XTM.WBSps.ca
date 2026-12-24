/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The places on the console meters that a hold opens the circuit board from (module-page.ts): no name plate is on a meter,
 * and no letter is added to one.
 *
 * - VU (Volume Unit) M405 and PPM (Peak Programme Meter) M433: the case under the needle (the lower skirt of the bezel). A look with no skirt has the foot of
 *   the window there, and an MXL (Media eXchange Layer) housing its lowest quarter.
 * - POD-22: the end of its scale, from +20 to PEAK, with the lamps over and under it.
 * - The 5.1 strip: the scale at its end.
 *
 * A place is an empty box that the pointer goes through: the logo, the caption and the masking tape under it keep their
 * clicks. The keyboard stops on it, and a screen reader says its name.
 *
 * Why a separate file: the meters are drawn again often, in many shapes. The boxes are laid over them only when one is
 * looked for (a press, the first Tab, an address), so they cost nothing while the meters run.
 * Used by: module-page.ts.
 */
import { audio } from '../audio/audio-engine';
import { channels51 } from '../audio/engine/surround';
import { METER_HEIGHT, METER_WIDTH, METER_CENTRES_LEFT, METER_CENTRE_TOP } from '../views/xtm/layout/wbs-layout';
import { mxlSquareGeometry } from '../views/xtm/meter/mxl-square';
import { boardSource, type Extra } from './board-parts';
import { pageHeard } from './board-meters';

/** A place: the model number and the name of its meter, its name in the address, and its box on the screen (null: the meter does not show). */
interface Spot { model: string; say: string; id: string; copy: number; card?: string; box: () => DOMRect | null; element?: HTMLElement }

/** The first seam of a bezel's skirt (chamber.ts), in units of the console. */
const SEAM = 292;

/** Gives the box of the case under the needle of meter `i`. */
function caseOf(meterIndex: number): DOMRect | null {
  const panel = document.querySelector('#visualizerStage #xtm_master_panel');
  const group = panel?.querySelector<SVGGElement>(`#xtm_meter_group_${meterIndex}`), screenMatrix = group?.getScreenCTM();
  // (APK.audio keeps them unseen behind its buckets)
  if (!group || !screenMatrix || !panel!.checkVisibility({ checkOpacity: true }) || (meterIndex % 2 && panel!.classList.contains('xtm-expanded-meters'))) return null;
  const cx = METER_CENTRES_LEFT[meterIndex]!;
  let left = cx - METER_WIDTH / 2, top = SEAM, width = METER_WIDTH, height = METER_CENTRE_TOP + METER_HEIGHT / 2 - SEAM;
  if (group.classList.contains('meter-style-mxl_square')) {
    const square = mxlSquareGeometry(cx, METER_CENTRE_TOP);
    [left, top, width, height] = [square.ox, square.oy + square.side * 0.75, square.side, square.side * 0.25];
  } else {
    const bezel = [...group.querySelectorAll<SVGGElement>('.bezel-wbs, .bezel-mc')].find((candidate) => candidate.getClientRects().length)?.getBBox();
    if (bezel) height = bezel.y + bezel.height - SEAM;
  }
  return new DOMRect(screenMatrix.e + left * screenMatrix.a, screenMatrix.f + top * screenMatrix.d, width * screenMatrix.a, height * screenMatrix.d);
}

/** Gives the box around some elements, or null when none shows. */
function around(elements: Element[]): DOMRect | null {
  const boxes = elements.map((element) => element.getBoundingClientRect()).filter((box) => box.width);
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((box) => box.left)), top = Math.min(...boxes.map((box) => box.top));
  return new DOMRect(left, top, Math.max(...boxes.map((box) => box.right)) - left, Math.max(...boxes.map((box) => box.bottom)) - top);
}
/** Gives the box of the end of the POD-22's scale: its last four positions. */
const podEnd = (): DOMRect | null => around([0, 1].flatMap((row) => [...document.querySelectorAll(`#pod22Stage [id^="pod_slot_${row}_"]`)].slice(-4)));
/** Gives the box of the scale at the end of the 5.1 strip: the right fifth of its last pair, to the end of the strip. */
function stripEnd(): DOMRect | null {
  const last = document.querySelector('#pod22Wrap .p22-51 .p22m-pair:last-child svg'), box = last && around([last]);
  return box ? new DOMRect(box.right - Math.max(24, box.width / 5), box.top, Math.max(24, box.width / 5), box.height) : null;
}

const spots: Spot[] = [
  { model: 'M405', say: 'VU', id: 'm405', copy: 1, box: () => caseOf(0) },
  { model: 'M433', say: 'PPM', id: 'm433', copy: 1, box: () => caseOf(1) },
  { model: 'M405', say: 'VU', id: 'm405.2', copy: 2, box: () => caseOf(2) },
  { model: 'M433', say: 'PPM', id: 'm433.2', copy: 2, box: () => caseOf(3) },
  { model: 'POD-22', say: 'Loudness bar', id: 'pod-22', copy: 1, box: podEnd },
  { model: 'AMS-81', say: '5.1 strip', id: 'ams-81-5.1', copy: 1, card: '5.1 Strip', box: stripEnd },
];

/** What the strip adds to its board: its six channels (the meter of the page itself has two). */
const six: Extra = {
  parts: () => ({}),
  levels: () => {
    // (with no source on the page, or no signal in its frames, its levels rest over silence: only the Tap or a flow can feed the strip then)
    const on = audio.sourceType !== 'none', heard = on ? pageHeard(audio.getLevels()) : [-120, -120] as const, decibels = channels51(heard[0], heard[1]);
    return { online: true, in: on || decibels.some((level) => level > -120) ? decibels : null, from: 'L R C LFE Ls Rs', to: '' };
  },
};

let layer: HTMLElement | null = null;
/** Puts the places over the meters as they are now. Why: a press, a Tab and an address call it before they look for one. */
export function layMeterSpots(): void {
  const pod = document.getElementById('pod22Wrap');
  if (!pod) return;
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'mp-spots';
    for (const spot of spots) {
      const element = spot.element = document.createElement('div');
      element.className = 'mp-spot';
      element.dataset.model = spot.model;
      if (spot.card) element.dataset.card = spot.card;
      element.tabIndex = 0;
      element.setAttribute('role', 'button');
      element.setAttribute('aria-label', `${spot.say} ${spot.model}, circuit board`);
      layer.append(element);
    }
    pod.after(layer);
    boardSource({ root: layer, of: (moduleElement) => { const spot = spots.find((candidate) => candidate.element === moduleElement); return spot ? { id: spot.id, model: spot.model, copy: spot.copy, ...(spot.card ? { open: async () => six } : {}) } : null; } });
    addEventListener('resize', () => { if (layer?.contains(document.activeElement)) requestAnimationFrame(layMeterSpots); });
  }
  for (const spot of spots) {
    const box = spot.box(), element = spot.element!;
    element.hidden = !box;
    const at = box && element.offsetParent?.getBoundingClientRect();
    if (box && at) Object.assign(element.style, { left: `${box.x - at.left}px`, top: `${box.y - at.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  }
}

/** Gives the place under a press on a meter, or null: a key, a logo, a caption and a tape being written keep the press. */
export function spotAt(target: Element, left: number, top: number): HTMLElement | null {
  if (!target.closest('#visualizerStage, #pod22Wrap') || target.closest('.xtm-btn, .mtape-in, .mtape-tools')) return null;
  layMeterSpots();
  return spots.find(({ element }) => { const box = element!.getBoundingClientRect(); return box.width && left >= box.left && left <= box.right && top >= box.top && top <= box.bottom; })?.element ?? null;
}
