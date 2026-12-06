/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * TC-R, the timecode reader (user, 2026-12-06: "a time code reader and decoder … an audio receiver that has a list
 * of started LTC and a few audio inputs … listen to LTC and decode and decipher the bits that make it work").
 *
 *   RECEIVER   a red pick: the started LTC generators first, then every other flow
 *   timecode   what it reads, on green dot matrix; lamps LOCK (a word in the last ¼ s), DF, CF (colour frame),
 *              PAR (an even number of zeros)
 *   RATE       the rate the labels and the drop flag say; USER the eight user-bit groups (hex)
 *   POP OUT    the reader alone in its own window, one big dot-matrix screen that scales (/tcr, tcr-page.ts)
 *   AUDIO      what it hears (user, 2026-12-06: "an audio vu meter as well displaying the raw audio data pcm"): the
 *              level, RMS bar and peak tick on −60 … 0 dBFS, over a scope of the last 480 samples (10 ms at 48 kHz:
 *              the biphase square wave itself)
 *   BITS       the 80 bits of the last word, five rows of 16, bit 0 top left: lit = 1; the sync word (the last row)
 *              amber
 * The TAP decodes (apps/ltc reader.rs, wbs_generators::ltc::Decoder); this paints what it says.
 */

import { racks } from '../../src/audio/engine/racks';
import { setDotName } from '../../src/views/xtm/lib/dot-name';
import { ltc, tcText } from './ltc';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** the receiver's pick: the started LTC first, then the rest */
function pick(): string {
  const r = ltc.state?.reader, cur = r?.source ?? '';
  const started = new Set(ltc.state?.rates.flatMap((x) => x.gens.filter((g) => g.active).map((g) => g.flow_id)) ?? []);
  const flows = racks.flows;
  const opt = (id: string, label: string) => `<option value="${esc(id)}"${id === cur ? ' selected' : ''}>${esc(label)}</option>`;
  const ltcs = flows.filter((f) => started.has(f.id)).map((f) => opt(f.id, f.label)).join('');
  const rest = flows.filter((f) => !f.id.startsWith('wbs-ltc-')).map((f) => opt(f.id, `${f.label} (${f.channels})`)).join('');
  const lost = cur && !flows.some((f) => f.id === cur) ? opt(cur, r?.label || cur) : '';
  // a TAP from before TC-R answers /api/ltc without a reader: it cannot receive (install the new one)
  const old = ltc.online && !r;
  const off = !ltc.online ? ' disabled title="Start the Ward-Beck Audio Tap: it reads the timecode"' : old ? ' disabled title="This Ward-Beck Audio Tap has no TC-R: install the new one (linux/install.sh)"' : '';
  return `<select class="ltc-rx" data-ltc-rx aria-label="TC-R receives"${off}>
    ${!ltc.online || old ? `<option value="">${!ltc.online ? 'no TAP' : 'UPDATE TAP'}</option>` : ''}${lost}${ltcs ? `<optgroup label="LTC (started)">${ltcs}</optgroup>` : ''}${rest ? `<optgroup label="AUDIO">${rest}</optgroup>` : ''}</select>`;
}

const lamp = (key: string, name: string, title: string) =>
  `<span class="tcr-lamp"><i class="ir-led ir-led-green" data-tcr-lamp="${key}" title="${title}"></i><b>${name}</b></span>`;

/** the bit grid: five rows of 16 dots */
function bitsSvg(): string {
  const dots: string[] = [];
  for (let i = 0; i < 80; i++) {
    const x = 4 + (i % 16) * 7, y = 4 + Math.floor(i / 16) * 7;
    dots.push(`<circle cx="${x}" cy="${y}" r="2.3" data-b="${i}"${i >= 64 ? ' class="sync"' : ''}/>`);
  }
  return `<svg class="tcr-bits" viewBox="0 0 113 36" role="img" aria-label="the 80 bits of the word read">${dots.join('')}</svg>`;
}

export function tcrHtml(): string {
  return `<section class="wbs-mod ltc-mod tcr-mod" aria-label="TC-R Timecode Reader" title="TC-R: reads SMPTE LTC from any flow and shows the bits of each word">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>TC-R</span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RECEIVER</div>${pick()}</div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">TIMECODE</div><span class="dm-name ltc-tc" data-tcr="tc" style="--dm-cols:11"></span>
      <div class="tcr-lamps">${lamp('lock', 'LOCK', 'a word read in the last quarter second')}${lamp('drop', 'DF', 'drop frame (bit 10)')}${lamp('colour', 'CF', 'colour frame (bit 11)')}${lamp('parity', 'PAR', 'an even number of zeros: the phase correction bit right')}</div></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">RATE</div><span class="dm-name" data-tcr="rate" style="--dm-cols:8"></span>
      <div class="ltc-legend">USER BITS</div><span class="dm-name" data-tcr="user" style="--dm-cols:8"></span></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">AUDIO</div>
      <svg class="tcr-scope" viewBox="0 0 480 100" preserveAspectRatio="none" role="img" aria-label="the raw PCM: the last 480 samples"><line x1="0" y1="50" x2="480" y2="50" class="axis"/><polyline data-tcr-scope points=""/></svg>
      <div class="tcr-level" title="level: RMS bar, peak tick (−60 … 0 dBFS)"><i class="tcr-rms" data-tcr-rms></i><i class="tcr-pk" data-tcr-pk></i></div>
      <div class="tcr-scale"><span>-60</span><span>-40</span><span>-20</span><span>-6</span><span>0</span></div></div>
    <div class="wbs-mod-grp tcr-grp"><div class="ltc-legend">BITS</div>${bitsSvg()}</div>
    <div class="wbs-mod-grp tcr-grp"><button type="button" class="wbs-key tcr-pop" data-tcr-pop title="TC-R in its own window: a big dot-matrix screen that scales (the address /tcr)">POP OUT</button></div>
    <div class="wbs-mod-does">Timecode Reader</div>
  </section>`;
}

/** Paint what the TAP read (the grid, the screens, the lamps). */
export function paintTcr(root: Element): void {
  const r = ltc.state?.reader;
  const on = !!r?.locked;
  setDotName(root.querySelector('[data-tcr="tc"]'), r?.tc ? tcText(r.tc, parseFloat(r.rate ?? '') || 0, !!r.drop) : '--:--:--:--', 11, on ? 'green' : 'red');
  const old = ltc.online && !r;
  setDotName(root.querySelector('[data-tcr="rate"]'), old ? 'OLD TAP' : r?.rate ?? (r?.source ? 'NO LTC' : '-'), 8, old ? 'yellow' : 'green');
  setDotName(root.querySelector('[data-tcr="user"]'), r?.user ?? '--------', 8, 'green');
  const lit: Record<string, boolean> = { lock: on, drop: on && !!r?.drop, colour: on && !!r?.colour, parity: on && !!r?.parity_ok };
  root.querySelectorAll<HTMLElement>('[data-tcr-lamp]').forEach((l) => l.classList.toggle('lit', lit[l.dataset.tcrLamp!]));
  // the audio: the level on −60 … 0 dBFS, the raw samples as a trace (full scale = the box)
  const pos = (db: number | undefined) => `${Math.max(0, Math.min(100, (((db ?? -120) + 60) / 60) * 100)).toFixed(1)}%`;
  root.querySelector<HTMLElement>('[data-tcr-rms]')?.style.setProperty('width', pos(r?.rms_dbfs));
  root.querySelector<HTMLElement>('[data-tcr-pk]')?.style.setProperty('left', pos(r?.peak_dbfs));
  const sc = r?.scope ?? [];
  root.querySelector('[data-tcr-scope]')?.setAttribute('points', sc.map((v, i) => `${i},${(50 - v * 48).toFixed(1)}`).join(' '));
  const bits = on ? r?.bits ?? '' : '';
  root.querySelectorAll<SVGCircleElement>('.tcr-bits circle').forEach((c) => c.classList.toggle('on', bits[+c.dataset.b!] === '1'));
}
