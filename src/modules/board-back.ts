/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The back end of a module: its card edge, its rails and straps, a photo, and where it came from.
 *
 * Why: the BACK END key of the circuit board (module-board.ts) shows it on CIRCUIT (user, 2026-12-10: "a click and hold
 * Module page that shows the back end of the module", "a set of links of the module console on the wbsps.ca sites").
 * - the card edge with each contact (the signal of each pin, from RTO.json of the module repository),
 * - the power rails and the straps, a photo of the back when the archive has one,
 * - the page and the repository on the archive site, the console series, and each console that has the module.
 * The data is public/module-lineage.json (WBSps.ca tools/module_lineage.py), read on the first hold.
 * Used by: module-board.ts.
 */
import { yearMark } from './deep-panel';

/** The back end of a module, from module-lineage.json. */
interface Back {
  connector?: string | null; contacts?: string | null; type?: string; series?: string; verified?: unknown; variant_of?: string | null;
  power: { rail: string; volts: number; max_a: number; supply: string; ground: string }[];
  straps: { function: string; from: string; to: string }[];
  pins: { pin: string; signal: string; kind: string; polarity: string | null }[];
}
/** One module in module-lineage.json. `consoles`, `mentions` and `series` are indexes into Lineage.consoles. */
export interface Mod { function: string; category?: string; site?: string; github?: string; back?: Back; photo?: string; consoles: number[]; mentions: number[]; series: number[]; is_console?: boolean }
/** One console, series or intercom in module-lineage.json. */
interface Console { name: string; kind: 'series' | 'console' | 'intercom'; year: number | null; site: string; github: string; series?: number[] }
/** The contents of module-lineage.json. */
export interface Lineage { site: string; consoles: Console[]; modules: Record<string, Mod> }

/** Escapes text for HTML (HyperText Markup Language). Why: the archive data goes into innerHTML. */
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The label of each kind of contact. The CSS (Cascading Style Sheets) gives each kind its colour on the finger. */
const KIND: Record<string, string> = { in: 'IN', out: 'OUT', power: 'PWR', ground: 'GND', strap: 'STRAP', logic: 'LOGIC', lamp: 'LAMP', control: 'CTL', control_in: 'CTL', control_out: 'CTL', nc: '' };

/** Gives the card edge: one gold finger for each contact, from top to bottom, with its signal next to it. */
function edge(b: Back): string {
  const n = parseInt(b.contacts ?? '', 10) || Math.max(0, ...b.pins.map((p) => parseInt(p.pin, 10) || 0));
  const at = new Map<string, Back['pins']>();
  for (const p of b.pins) at.set(p.pin, [...(at.get(p.pin) ?? []), p]);
  const rows = Array.from({ length: n }, (_, i) => {
    const ps = at.get(String(i + 1)) ?? [];
    const p = ps[0]?.kind === 'nc' ? undefined : ps[0];
    const sig = ps.filter((q) => q.kind !== 'nc').map((q) => `${q.signal}${q.polarity ? ` ${q.polarity}` : ''}`)
      .join(' · ');
    return `<li class="mp-pin${p ? ` mp-${esc(p.kind)}` : ' mp-nc'}" title="${esc(`pin ${i + 1}${sig ? `: ${sig}` : ': not connected'}`)}"><b>${i + 1}</b><i></i><span>${esc(sig)}</span><em>${p ? esc(KIND[p.kind] ?? p.kind.toUpperCase()) : ''}</em></li>`;
  }).join('');
  return `<ol class="mp-edge">${rows}</ol>`;
}

/** Gives one link to a console, with its repository and the number of times the console names the module. */
function consoleLink(c: Console, n?: number): string {
  const name = c.year && !c.name.startsWith(String(c.year)) ? `${yearMark(+c.year)} · ${c.name}` : c.name;
  return `<li><a href="${esc(c.site)}" target="_blank" rel="noopener">${esc(name)}</a>${c.github ? ` <a class="mp-gh" href="${esc(c.github)}" target="_blank" rel="noopener" title="its repo on GitHub">REPO</a>` : ''}${n && n > 1 ? `<small title="named ${n} times there">×${n}</small>` : ''}</li>`;
}

/** Gives the back end of archive module `code` (null: the module has none in the archive). `l` is null when the archive could not be read. */
export function backHtml(code: string | null, l: Lineage | null): string {
  const m = code && l ? l.modules[code] : undefined;
  if (!l || !m) return `<p class="mp-none">${l ? 'NEW MODULE: it has no card edge' : 'the archive could not be read'}</p>`;
  const b = m.back, cs = l.consoles;
  const series = m.series.map((i) => cs[i]!);
  // The consoles that have the module, without the series that the page shows above.
  const jobs = m.consoles.map((i, j) => [cs[i]!, m.mentions[j]!] as const).filter(([c]) => c.kind !== 'series');
  return `<section class="mp-board">
      <div class="mp-board-top"><span>${esc(code)} ${esc(b?.connector ?? 'BACK')}</span><span>${esc(b?.contacts ?? '')}</span></div>
      ${b?.pins.length ? edge(b) : '<p class="mp-none">no pinout in the archive yet</p>'}
      ${b?.power.length ? `<ul class="mp-rails">${b.power.map((p) => `<li title="${esc(`supply pin ${p.supply}, return pin ${p.ground}, ${p.max_a} A max`)}">${esc(p.rail)} <b>${p.volts} V</b></li>`).join('')}</ul>` : ''}
      ${b?.straps.length ? `<ul class="mp-straps">${b.straps.map((s) => `<li>${esc(s.from)}–${esc(s.to)} <span>${esc(s.function)}</span></li>`).join('')}</ul>` : ''}
    </section>
    <section class="mp-links">
      ${m.photo ? `<a href="${esc(m.photo)}" target="_blank" rel="noopener"><img class="mp-photo" src="${esc(m.photo)}" alt="${esc(`${code} back`)}" loading="lazy"></a>` : ''}
      ${m.site ? `<h3>MODULE</h3><ul><li><a href="${esc(m.site)}" target="_blank" rel="noopener">${esc(`${code} ${m.function}`)}</a>${m.github ? ` <a class="mp-gh" href="${esc(m.github)}" target="_blank" rel="noopener">REPO</a>` : ''}</li></ul>` : ''}
      ${series.length ? `<h3>SERIES</h3><ul>${series.map((c) => consoleLink(c)).join('')}</ul>` : ''}
      ${jobs.length ? `<h3>CONSOLES <small>${jobs.length}</small></h3><ul>${jobs.map(([c, n]) => consoleLink(c, n)).join('')}</ul>` : ''}
      ${!m.site && !series.length && !jobs.length ? '<p class="mp-none">no console found for it in the archive</p>' : ''}
      <p class="mp-foot"><a href="${esc(l.site)}" target="_blank" rel="noopener">WBSps.ca archive</a></p>
    </section>`;
}
