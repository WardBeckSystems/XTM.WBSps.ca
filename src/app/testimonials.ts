/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The testimonials: the first module of SETTINGS, QUOTES (settings-modules.ts makes its face; user, 2026-12-13: "the
 * testimonials become the first module"). It was a card at the foot of the GUIDES side bar, which no longer has it.
 *
 * Why: the user asked for it (user, 2026-12-06: "a comments testimonial screen... like quotes. the list should be
 * json"; "maybe a module ... or in the setting"). The card is not in SETTINGS, because SETTINGS holds controls only
 * (audit 2.8, #35).
 * - The card shows one quote at a time, in large text, with the name of the person.
 * - ‹ and › step through the quotes. The quotes also change each 12 s while the card is visible.
 * - The list is public/testimonials.json, beside index.html. To add a quote, edit that file and deploy.
 *
 * Used by: src/app.ts.
 */

import { onLanguage } from '../../Rosetta.WBSps.ca/web/rosetta';

/** One quote from testimonials.json. `in` holds translations by language code. Why: the card reads this shape. */
interface Quote { quote: string; by: string; where?: string; date?: string; in?: Partial<Record<'fr' | 'de' | 'nl' | 'uk', string>> }

/** The time between two quotes, in ms. Why: the card changes the quote by itself. */
const TURN_MS = 12000;
/** Escapes text for HTML. Why: the quotes go into innerHTML. */
const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * Fills the QUOTES module (#settingsStage .set-quote-home), loads testimonials.json and starts the turn timer.
 *
 * Why: src/app.ts calls it once, after the settings racks are built. The module removes itself when the list is empty
 * or cannot load.
 */
export function initTestimonials(): void {
  const home = document.querySelector<HTMLElement>('#settingsStage .set-quote-home');
  if (!home || document.getElementById('quotesCard')) return;
  const card = document.createElement('div');
  card.className = 'quotes-card set-quotes';
  card.id = 'quotesCard';
  // A quote stays in its own words. The Rosetta Stone does not translate .notranslate.
  card.innerHTML = `<figure class="quote-fig" aria-live="polite"></figure>
    <div class="quote-nav" hidden><button type="button" class="wbs-key quote-btn" data-q="-1" aria-label="Previous quote">‹</button>
    <span class="quote-count"></span><button type="button" class="wbs-key quote-btn" data-q="1" aria-label="Next quote">›</button></div>`;
  home.append(card);
  const gone = () => (home.closest('.set-mod') ?? card).remove();
  const fig = card.querySelector<HTMLElement>('.quote-fig')!, nav = card.querySelector<HTMLElement>('.quote-nav')!;
  let list: Quote[] = [], i = 0, timer = 0;
  const show = () => {
    const q = list[i];
    if (!q) return;
    const who = [q.by, q.where].filter(Boolean).map(esc).join(', ');
    // Show the translation into the current language (the MXL logo, Rosetta.WBSps.ca/web/rosetta.ts) when there is one.
    // The tooltip then shows the original words.
    const said = q.in?.[document.documentElement.lang as keyof NonNullable<Quote['in']>];
    fig.innerHTML = `<blockquote class="quote-text notranslate"${said ? ` title="${esc(q.quote)}"` : ''}>${esc(said ?? q.quote)}</blockquote><figcaption class="quote-by">— ${who}</figcaption>`;
    card.querySelector('.quote-count')!.textContent = `${i + 1} / ${list.length}`;
  };
  onLanguage(() => show()); // The MXL logo changed the language.
  const step = (d: number) => { i = (i + d + list.length) % list.length; show(); };
  nav.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-q]');
    if (b) { step(+b.dataset.q!); restart(); }
  });
  // The quotes change only while the card is on the screen ("lazy off screen").
  let seen = false;
  const restart = () => { clearInterval(timer); if (seen && list.length > 1) timer = window.setInterval(() => step(1), TURN_MS); };
  new IntersectionObserver(([en]) => { seen = !!en?.isIntersecting; restart(); }).observe(card);
  void fetch('./testimonials.json', { cache: 'no-cache' }).then((r) => r.json()).then((d: { testimonials?: Quote[] }) => {
    list = (d.testimonials ?? []).filter((q) => q?.quote && q?.by);
    if (!list.length) { gone(); return; }
    nav.hidden = list.length < 2;
    show();
    restart();
  }).catch(gone);
}
