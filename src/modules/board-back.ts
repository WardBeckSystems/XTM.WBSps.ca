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
export interface LineageModule { function: string; category?: string; site?: string; github?: string; back?: Back; photo?: string; consoles: number[]; mentions: number[]; series: number[]; is_console?: boolean }
/** One console, series or intercom in module-lineage.json. */
interface Console { name: string; kind: 'series' | 'console' | 'intercom'; year: number | null; site: string; github: string; series?: number[] }
/** The contents of module-lineage.json. */
export interface Lineage { site: string; consoles: Console[]; modules: Record<string, LineageModule> }

/** Escapes text for HTML (HyperText Markup Language). Why: the archive data goes into innerHTML. */
const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The label of each kind of contact. The CSS (Cascading Style Sheets) gives each kind its colour on the finger. */
const KIND: Record<string, string> = { in: 'IN', out: 'OUT', power: 'PWR', ground: 'GND', strap: 'STRAP', logic: 'LOGIC', lamp: 'LAMP', control: 'CTL', control_in: 'CTL', control_out: 'CTL', nc: '' };

/** Gives the card edge: one gold finger for each contact, from top to bottom, with its signal next to it. */
function edge(back: Back): string {
  const contactCount = parseInt(back.contacts ?? '', 10) || Math.max(0, ...back.pins.map((pin) => parseInt(pin.pin, 10) || 0));
  const at = new Map<string, Back['pins']>();
  for (const pin of back.pins) at.set(pin.pin, [...(at.get(pin.pin) ?? []), pin]);
  const rows = Array.from({ length: contactCount }, (_, contactIndex) => {
    const ps = at.get(String(contactIndex + 1)) ?? [];
    const firstPin = ps[0]?.kind === 'nc' ? undefined : ps[0];
    const signals = ps.filter((pin) => pin.kind !== 'nc').map((pin) => `${pin.signal}${pin.polarity ? ` ${pin.polarity}` : ''}`)
      .join(' · ');
    return `<li class="mp-pin${firstPin ? ` mp-${escapeHtml(firstPin.kind)}` : ' mp-nc'}" title="${escapeHtml(`pin ${contactIndex + 1}${signals ? `: ${signals}` : ': not connected'}`)}"><b>${contactIndex + 1}</b><i></i><span>${escapeHtml(signals)}</span><em>${firstPin ? escapeHtml(KIND[firstPin.kind] ?? firstPin.kind.toUpperCase()) : ''}</em></li>`;
  }).join('');
  return `<ol class="mp-edge">${rows}</ol>`;
}

/** Gives one link to a console, with its repository and the number of times the console names the module. */
function consoleLink(consoleEntry: Console, mention?: number): string {
  const name = consoleEntry.year && !consoleEntry.name.startsWith(String(consoleEntry.year)) ? `${yearMark(+consoleEntry.year)} · ${consoleEntry.name}` : consoleEntry.name;
  return `<li><a href="${escapeHtml(consoleEntry.site)}" target="_blank" rel="noopener">${escapeHtml(name)}</a>${consoleEntry.github ? ` <a class="mp-gh" href="${escapeHtml(consoleEntry.github)}" target="_blank" rel="noopener" title="its repo on GitHub">REPO</a>` : ''}${mention && mention > 1 ? `<small title="named ${mention} times there">×${mention}</small>` : ''}</li>`;
}

/** Gives the back end of archive module `code` (null: the module has none in the archive). `l` is null when the archive could not be read. */
export function backHtml(code: string | null, lineage: Lineage | null): string {
  const lineageModule = code && lineage ? lineage.modules[code] : undefined;
  if (!lineage || !lineageModule) return `<p class="mp-none">${lineage ? 'NEW MODULE: it has no card edge' : 'the archive could not be read'}</p>`;
  const back = lineageModule.back, consoles = lineage.consoles;
  const series = lineageModule.series.map((consoleIndex) => consoles[consoleIndex]!);
  // The consoles that have the module, without the series that the page shows above.
  const jobs = lineageModule.consoles.map((consoleIndex, mentionIndex) => [consoles[consoleIndex]!, lineageModule.mentions[mentionIndex]!] as const).filter(([consoleEntry]) => consoleEntry.kind !== 'series');
  return `<section class="mp-board">
      <div class="mp-board-top"><span>${escapeHtml(code)} ${escapeHtml(back?.connector ?? 'BACK')}</span><span>${escapeHtml(back?.contacts ?? '')}</span></div>
      ${back?.pins.length ? edge(back) : '<p class="mp-none">no pinout in the archive yet</p>'}
      ${back?.power.length ? `<ul class="mp-rails">${back.power.map((rail) => `<li title="${escapeHtml(`supply pin ${rail.supply}, return pin ${rail.ground}, ${rail.max_a} A max`)}">${escapeHtml(rail.rail)} <b>${rail.volts} V</b></li>`).join('')}</ul>` : ''}
      ${back?.straps.length ? `<ul class="mp-straps">${back.straps.map((strap) => `<li>${escapeHtml(strap.from)}–${escapeHtml(strap.to)} <span>${escapeHtml(strap.function)}</span></li>`).join('')}</ul>` : ''}
    </section>
    <section class="mp-links">
      ${lineageModule.photo ? `<a href="${escapeHtml(lineageModule.photo)}" target="_blank" rel="noopener"><img class="mp-photo" src="${escapeHtml(lineageModule.photo)}" alt="${escapeHtml(`${code} back`)}" loading="lazy"></a>` : ''}
      ${lineageModule.site ? `<h3>MODULE</h3><ul><li><a href="${escapeHtml(lineageModule.site)}" target="_blank" rel="noopener">${escapeHtml(`${code} ${lineageModule.function}`)}</a>${lineageModule.github ? ` <a class="mp-gh" href="${escapeHtml(lineageModule.github)}" target="_blank" rel="noopener">REPO</a>` : ''}</li></ul>` : ''}
      ${series.length ? `<h3>SERIES</h3><ul>${series.map((consoleEntry) => consoleLink(consoleEntry)).join('')}</ul>` : ''}
      ${jobs.length ? `<h3>CONSOLES <small>${jobs.length}</small></h3><ul>${jobs.map(([consoleEntry, mention]) => consoleLink(consoleEntry, mention)).join('')}</ul>` : ''}
      ${!lineageModule.site && !series.length && !jobs.length ? '<p class="mp-none">no console found for it in the archive</p>' : ''}
      <p class="mp-foot"><a href="${escapeHtml(lineage.site)}" target="_blank" rel="noopener">WBSps.ca archive</a></p>
    </section>`;
}
