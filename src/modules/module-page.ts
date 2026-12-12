/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Module page (user, 2026-12-10: "Any and all modules should have a click and hold Module page that shows the back
 * end of the module", "each and every named module linked to the module and the series it came from if it came from a
 * console, a set of links of the module console on the wbsps.ca sites").
 *
 * Hold any module's model number (top right, .wbs-mod-top's last span) and the module turns round: its back end, the
 * card edge with every contact (what each pin carries, from the module repo's RTO.json), its rails and straps, a photo
 * of its back where the archive has one; beside it, its page and repo on the archive site, the console series it came
 * from and every console it is found in. A model number with a hold of its own (`data-hold`: the insert racks' deep
 * settings, the mic panel …) keeps it; their panels carry a BACK END key ([data-module-page]) instead.
 *
 * The data is public/module-lineage.json (WBSps.ca tools/module_lineage.py), fetched the first time a page opens.
 * Hold again, CLOSE or Escape: back.
 */
import { pcbOf } from './deep-panel';

interface Back {
  connector?: string; contacts?: string; type?: string; series?: string; verified?: unknown; variant_of?: string | null;
  power: { rail: string; volts: number; max_a: number; supply: string; ground: string }[];
  straps: { function: string; from: string; to: string }[];
  pins: { pin: string; signal: string; kind: string; polarity: string | null }[];
}
interface Mod { function: string; category?: string; site?: string; github?: string; back?: Back; photo?: string; consoles: number[]; mentions: number[]; series: number[]; is_console?: boolean }
interface Console { name: string; kind: 'series' | 'console' | 'intercom'; year: number | null; site: string; github: string; series?: number[] }
interface Lineage { site: string; consoles: Console[]; modules: Record<string, Mod> }

const HOLD_MS = 600;
const MODEL = '.wbs-mod-top > span:last-child';
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

let data: Promise<Lineage | null> | null = null;
const lineage = () => (data ??= fetch(`${import.meta.env.BASE_URL}module-lineage.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));

/** The archive's entry for a face's model number: as written, then without its last letters (M466S → M466). */
function find(l: Lineage, model: string): [string, Mod] | null {
  const m = model.toUpperCase().replace(/\s+/g, '').match(/[A-Z]*\d+[A-Z0-9]*/)?.[0] ?? '';
  for (let k = m; k && /\d/.test(k); k = k.slice(0, -1)) if (l.modules[k]) return [k, l.modules[k]];
  return null;
}

/** what each kind of contact is called and its colour on the finger */
const KIND: Record<string, string> = { in: 'IN', out: 'OUT', power: 'PWR', ground: 'GND', strap: 'STRAP', logic: 'LOGIC', lamp: 'LAMP', control: 'CTL', control_in: 'CTL', control_out: 'CTL', nc: '' };

/** the card edge: one gold finger per contact, top to bottom, its signal beside it */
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

function consoleLink(c: Console, n?: number): string {
  const name = c.year && !c.name.startsWith(String(c.year)) ? `${c.year} · ${c.name}` : c.name;
  return `<li><a href="${esc(c.site)}" target="_blank" rel="noopener">${esc(name)}</a>${c.github ? ` <a class="mp-gh" href="${esc(c.github)}" target="_blank" rel="noopener" title="its repo on GitHub">REPO</a>` : ''}${n && n > 1 ? `<small title="named ${n} times there">×${n}</small>` : ''}</li>`;
}

function pageHtml(model: string, l: Lineage | null): string {
  const hit = l && find(l, model);
  const [code, m] = hit ?? [model, null];
  const b = m?.back;
  const cs = l?.consoles ?? [];
  const series = (m?.series ?? []).map((i) => cs[i]!);
  // the consoles it is in, less the series already above
  const jobs = (m?.consoles ?? []).map((i, j) => [cs[i]!, m!.mentions[j]!] as const).filter(([c]) => c.kind !== 'series');
  const board = `<section class="mp-board" style="--pcb:${pcbOf(code)}">
      <div class="mp-board-top"><span>${esc(b?.connector ?? 'BACK')}</span><span>${esc(b?.contacts ?? '')}</span></div>
      ${b?.pins.length ? edge(b) : `<p class="mp-none">${l ? 'no pinout in the archive yet' : 'the archive could not be read'}</p>`}
      ${b?.power.length ? `<ul class="mp-rails">${b.power.map((p) => `<li title="${esc(`supply pin ${p.supply}, return pin ${p.ground}, ${p.max_a} A max`)}">${esc(p.rail)} <b>${p.volts} V</b></li>`).join('')}</ul>` : ''}
      ${b?.straps.length ? `<ul class="mp-straps">${b.straps.map((s) => `<li>${esc(s.from)}–${esc(s.to)} <span>${esc(s.function)}</span></li>`).join('')}</ul>` : ''}
    </section>`;
  return `<div class="mp-sheet" role="dialog" aria-modal="true" aria-label="${esc(`${model} module page`)}">
    <header class="mp-head"><h2>${esc(code)}</h2><p>${esc(m?.function || '')}</p>
      <button type="button" class="wbs-key" data-mp-close title="Back (Escape, or hold the model number again)">CLOSE</button></header>
    <div class="mp-body">${board}
      ${m?.photo ? `<figure class="mp-photo"><a href="${esc(m.photo)}" target="_blank" rel="noopener"><img src="${esc(m.photo)}" alt="${esc(`${code} back`)}" loading="lazy"></a></figure>` : ''}
      <section class="mp-links">
        ${m?.site ? `<h3>MODULE</h3><ul><li><a href="${esc(m.site)}" target="_blank" rel="noopener">${esc(`${code} ${m.function}`)}</a> <a class="mp-gh" href="${esc(m.github)}" target="_blank" rel="noopener">REPO</a></li></ul>` : ''}
        ${series.length ? `<h3>SERIES</h3><ul>${series.map((c) => consoleLink(c)).join('')}</ul>` : ''}
        ${jobs.length ? `<h3>CONSOLES <small>${jobs.length}</small></h3><ul class="mp-jobs">${jobs.map(([c, n]) => consoleLink(c, n)).join('')}</ul>` : ''}
        ${!m ? `<p class="mp-none">not in the Ward-Beck archive: an XTM module</p>` : !m.site && !series.length && !jobs.length ? '<p class="mp-none">no console found for it in the archive</p>' : ''}
        ${l ? `<p class="mp-foot"><a href="${esc(l.site)}" target="_blank" rel="noopener">WBSps.ca archive</a></p>` : ''}
      </section>
    </div></div>`;
}

let open: HTMLElement | null = null;
let openModel = '';
let back: HTMLElement | null = null;

export function closeModulePage(): void {
  open?.remove();
  open = null;
  openModel = '';
  back?.focus?.();
  back = null;
}

/** The page for a model number; again for the same one: closed. */
export async function openModulePage(model: string, from?: HTMLElement | null): Promise<void> {
  if (open && openModel === model) return closeModulePage();
  closeModulePage();
  back = from ?? (document.activeElement as HTMLElement | null);
  openModel = model;
  const el = document.createElement('div');
  el.className = 'mp-overlay';
  el.innerHTML = pageHtml(model, null).replace('the archive could not be read', 'reading the archive…');
  document.body.appendChild(el);
  open = el;
  const l = await lineage();
  if (open !== el) return;
  el.innerHTML = pageHtml(model, l);
  el.querySelector<HTMLElement>('[data-mp-close]')?.focus();
}

/** Hold any model number without a hold of its own; [data-module-page] keys; Escape. */
export function initModulePage(): void {
  let timer = 0;
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    const model = t.closest<HTMLElement>(MODEL);
    if (!model || model.closest('[data-hold]') || model.closest('.mp-overlay')) return;
    const text = model.textContent?.trim() ?? '';
    if (!/\d/.test(text)) return;
    const x = e.clientX, y = e.clientY;
    model.classList.add('mp-holding');
    const stop = () => { window.clearTimeout(timer); model.classList.remove('mp-holding'); document.removeEventListener('pointermove', move); };
    const move = (m: PointerEvent) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 6) stop(); };
    document.addEventListener('pointermove', move, { passive: true });
    timer = window.setTimeout(() => {
      stop();
      // the click that follows the hold is not a click on the module
      document.addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
      void openModulePage(text, model);
    }, HOLD_MS);
    for (const ev of ['pointerup', 'pointercancel'] as const) document.addEventListener(ev, stop, { once: true });
  }, true);
  // a finger held on a model number or a momentary key is the hold, not the browser's menu (touch audit, 2026-12-12)
  document.addEventListener('contextmenu', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest?.(`${MODEL}, [data-hold], button[data-ir-key="talkback"], button[data-ir-key="flick"], [data-ls-talk]`)) e.preventDefault();
  });
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const key = t.closest<HTMLElement>('[data-module-page]');
    if (key) { e.preventDefault(); void openModulePage(key.dataset.modulePage!, key); return; }
    if (open && (t.closest('[data-mp-close]') || t === open)) closeModulePage();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) { e.stopImmediatePropagation(); closeModulePage(); }
  }, true);
}
