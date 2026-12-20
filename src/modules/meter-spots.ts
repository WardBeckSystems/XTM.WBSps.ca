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
import { MH, MW, MX, MYc } from '../views/xtm/layout/wbs-layout';
import { mxlSquareGeom } from '../views/xtm/meter/mxl-square';
import { boardSource, type Extra } from './board-parts';
import { pageHeard } from './board-meters';

/** A place: the model number and the name of its meter, its name in the address, and its box on the screen (null: the meter does not show). */
interface Spot { model: string; say: string; id: string; copy: number; card?: string; box: () => DOMRect | null; el?: HTMLElement }

/** The first seam of a bezel's skirt (chamber.ts), in units of the console. */
const SEAM = 292;

/** Gives the box of the case under the needle of meter `i`. */
function caseOf(i: number): DOMRect | null {
  const panel = document.querySelector('#visualizerStage #xtm_master_panel');
  const g = panel?.querySelector<SVGGElement>(`#xtm_meter_group_${i}`), m = g?.getScreenCTM();
  // (APK.audio keeps them unseen behind its buckets)
  if (!g || !m || !panel!.checkVisibility({ checkOpacity: true }) || (i % 2 && panel!.classList.contains('xtm-expanded-meters'))) return null;
  const cx = MX[i]!;
  let x = cx - MW / 2, y = SEAM, w = MW, h = MYc + MH / 2 - SEAM;
  if (g.classList.contains('meter-style-mxl_square')) {
    const q = mxlSquareGeom(cx, MYc);
    [x, y, w, h] = [q.ox, q.oy + q.side * 0.75, q.side, q.side * 0.25];
  } else {
    const bezel = [...g.querySelectorAll<SVGGElement>('.bezel-wbs, .bezel-mc')].find((b) => b.getClientRects().length)?.getBBox();
    if (bezel) h = bezel.y + bezel.height - SEAM;
  }
  return new DOMRect(m.e + x * m.a, m.f + y * m.d, w * m.a, h * m.d);
}

/** Gives the box around some elements, or null when none shows. */
function around(els: Element[]): DOMRect | null {
  const r = els.map((e) => e.getBoundingClientRect()).filter((b) => b.width);
  if (!r.length) return null;
  const x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top));
  return new DOMRect(x, y, Math.max(...r.map((b) => b.right)) - x, Math.max(...r.map((b) => b.bottom)) - y);
}
/** Gives the box of the end of the POD-22's scale: its last four positions. */
const podEnd = (): DOMRect | null => around([0, 1].flatMap((row) => [...document.querySelectorAll(`#pod22Stage [id^="pod_slot_${row}_"]`)].slice(-4)));
/** Gives the box of the scale at the end of the 5.1 strip: the right fifth of its last pair, to the end of the strip. */
function stripEnd(): DOMRect | null {
  const last = document.querySelector('#pod22Wrap .p22-51 .p22m-pair:last-child svg'), b = last && around([last]);
  return b ? new DOMRect(b.right - Math.max(24, b.width / 5), b.top, Math.max(24, b.width / 5), b.height) : null;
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
    const on = audio.sourceType !== 'none', d = on ? pageHeard(audio.getLevels()) : [-120, -120] as const, db = channels51(d[0], d[1]);
    return { online: true, in: on || db.some((v) => v > -120) ? db : null, from: 'L R C LFE Ls Rs', to: '' };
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
    for (const s of spots) {
      const e = s.el = document.createElement('div');
      e.className = 'mp-spot';
      e.dataset.model = s.model;
      if (s.card) e.dataset.card = s.card;
      e.tabIndex = 0;
      e.setAttribute('role', 'button');
      e.setAttribute('aria-label', `${s.say} ${s.model}, circuit board`);
      layer.append(e);
    }
    pod.after(layer);
    boardSource({ root: layer, of: (m) => { const s = spots.find((x) => x.el === m); return s ? { id: s.id, model: s.model, copy: s.copy, ...(s.card ? { open: async () => six } : {}) } : null; } });
    addEventListener('resize', () => { if (layer?.contains(document.activeElement)) requestAnimationFrame(layMeterSpots); });
  }
  for (const s of spots) {
    const b = s.box(), e = s.el!;
    e.hidden = !b;
    const at = b && e.offsetParent?.getBoundingClientRect();
    if (b && at) Object.assign(e.style, { left: `${b.x - at.left}px`, top: `${b.y - at.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  }
}

/** Gives the place under a press on a meter, or null: a key, a logo, a caption and a tape being written keep the press. */
export function spotAt(t: Element, x: number, y: number): HTMLElement | null {
  if (!t.closest('#visualizerStage, #pod22Wrap') || t.closest('.xtm-btn, .mtape-in, .mtape-tools')) return null;
  layMeterSpots();
  return spots.find(({ el }) => { const r = el!.getBoundingClientRect(); return r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.el ?? null;
}
