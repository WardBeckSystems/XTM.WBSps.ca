/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The LTC rack (SCIENCE ▸ LTC; user, 2026-12-06: "LTC generators TC24 TC25 TC29 TC30 TC59 TC60 TC100 … take a 1PPS
 * from the NTP generator and create new mono transmitters … 3 generators per LTC frequency: UTC, Computer time and
 * OFFSET for the user to specify from a red list"). Seven modules, one rack (the blanks fill it).
 *
 *   TC24 … TC100   one rate each (24, 25, 29.97 DF, 30, 59.94 DF, 60, 100 fps). Three generators, each its own mono
 *                  transmitter: UTC (the NTP-disciplined clock, frame 00 on the second; its lamp lit while NTP is
 *                  synchronized), COMPUTER (the computer's local time), OFFSET (UTC plus the zone offset picked on
 *                  its red screen). The running timecode on a green dot-matrix screen each (drop frame: HH:MM:SS;FF).
 *
 * The TAP makes the timecode (apps/ltc, wbs_generators::ltc); without it the rack shows the yellow NO TAP alarm.
 */

import { shownFrames } from '../../src/modules/visible-loop';
import { setDotName, setDotAlarm } from '../../src/views/xtm/lib/dot-name';
import { ltc, label, offsetText, RATES, REFS, type Rate, type Ref } from './ltc';

const COLS = 11; // HH:MM:SS:FF
const NAMES: Record<Ref, string> = { utc: 'UTC', computer: 'COMPUTER', offset: 'OFFSET' };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** the OFFSET pick: the TAP's list of zone offsets (before it answers, only the one set) */
function offsetPick(r: Rate): string {
  const st = ltc.state, cur = st?.rates.find((x) => x.key === r.key)?.offset_s ?? 0;
  const list = st?.offsets ?? [{ s: cur, label: offsetText(cur) }];
  const opts = list.map((o) => `<option value="${o.s}"${o.s === cur ? ' selected' : ''}>UTC${esc(o.label)}</option>`).join('');
  return `<select class="ltc-offset" data-ltc-offset="${r.key}" data-dm-cols="9" aria-label="${r.model} OFFSET: UTC plus"${ltc.online ? '' : ' disabled'}>${opts}</select>`;
}

function genHtml(r: Rate, ref: Ref): string {
  const flow = `wbs-ltc-${r.key}-${ref}`;
  const lamp = ref === 'utc' ? `<i class="ir-led ir-led-green ltc-lock" data-ltc-lock="${r.key}" title="NTP synchronized: the UTC second is the 1PPS"></i>` : '';
  return `<div class="wbs-mod-grp ltc-gen" data-title="${NAMES[ref]}" title="${esc(`${r.model} ${NAMES[ref]}: transmits ${flow} (mono, 48 kHz)`)}">
      ${lamp}<span class="dm-name ltc-tc" data-ltc-tc="${r.key}:${ref}" style="--dm-cols:${COLS}"></span>
      ${ref === 'offset' ? offsetPick(r) : ''}
    </div>`;
}

function moduleHtml(r: Rate): string {
  return `<section class="wbs-mod ltc-mod" data-ltc="${r.key}" aria-label="${r.model} LTC Generator ${r.name} fps" title="${r.model}: SMPTE ST 12-1 linear timecode, ${r.name} fps">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${r.model}</span></div>
    ${REFS.map((ref) => genHtml(r, ref)).join('')}
    <div class="wbs-mod-does">LTC / ${r.name}</div>
  </section>`;
}

export class LtcView {
  constructor(private el: HTMLElement) {}

  build(): this {
    ltc.onChange(() => this.render());
    ltc.watch(this.el);
    this.render();
    this.el.addEventListener('change', (e) => {
      const s = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-ltc-offset]');
      if (s) void ltc.setOffset(s.dataset.ltcOffset!, +s.value);
    });
    // lazy: the screens run only while the rack shows; a screen is drawn again only when its label moved
    shownFrames(this.el, () => this.paint());
    return this;
  }

  private render(): void {
    this.el.innerHTML = `<div class="wbs-bay ltc-bay">${RATES.map(moduleHtml).join('')}</div>`;
    this.paint();
  }

  private paint(): void {
    const now = Date.now() / 1000;
    const ntp = !!ltc.state?.ntp.synchronized;
    for (const r of RATES) {
      for (const ref of REFS) {
        const el = this.el.querySelector(`[data-ltc-tc="${r.key}:${ref}"]`);
        if (!ltc.online) { setDotAlarm(el, 'NO TAP · start the Ward-Beck Audio Tap: it makes the timecode', COLS); continue; }
        const day = (((now + ltc.shift(r.key, ref)) % 86400) + 86400) % 86400;
        setDotName(el, label(r, day), COLS, 'green');
      }
      this.el.querySelector(`[data-ltc-lock="${r.key}"]`)?.classList.toggle('lit', ltc.online && ntp);
    }
  }
}
