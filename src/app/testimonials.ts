/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Testimonials (user, 2026-12-06: "a comments testimonial screen... like quotes. the list should be json"; "maybe a
 * module ... or in the setting"). A card at the foot of the GUIDES side bar (out of SETTINGS, which is controls only:
 * audit 2.8, #35): one quote at a time, big, with who said it; ‹ › step through
 * them and they turn on their own every 12 s while the card shows. The list is public/testimonials.json (served
 * beside index.html), so a new quote is an edit to that file and a deploy.
 */

import { onLanguage } from '../../Rosetta.WBSps.ca/web/rosetta';

interface Quote { quote: string; by: string; where?: string; date?: string; in?: Partial<Record<'fr' | 'de' | 'nl' | 'uk', string>> }

const TURN_MS = 12000;
const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function initTestimonials(): void {
  const guides = document.getElementById('xtmSidebarBody');
  if (!guides || document.getElementById('quotesCard')) return;
  const card = document.createElement('div');
  card.className = 'drawer-card quotes-card';
  card.id = 'quotesCard';
  // a quote stays in the words it was said in (the Rosetta Stone leaves .notranslate alone)
  card.innerHTML = `<h4>What people say</h4><figure class="quote-fig" aria-live="polite"></figure>
    <div class="quote-nav" hidden><button type="button" class="quote-btn" data-q="-1" aria-label="Previous quote">‹</button>
    <span class="quote-count"></span><button type="button" class="quote-btn" data-q="1" aria-label="Next quote">›</button></div>`;
  guides.append(card);
  const fig = card.querySelector<HTMLElement>('.quote-fig')!, nav = card.querySelector<HTMLElement>('.quote-nav')!;
  let list: Quote[] = [], i = 0, timer = 0;
  const show = () => {
    const q = list[i];
    if (!q) return;
    const who = [q.by, q.where].filter(Boolean).map(esc).join(', ');
    // in the language shown (the MXL logo, Rosetta.WBSps.ca/web/rosetta.ts) when it has been put into it; the words as said in the tooltip
    const said = q.in?.[document.documentElement.lang as keyof NonNullable<Quote['in']>];
    fig.innerHTML = `<blockquote class="quote-text notranslate"${said ? ` title="${esc(q.quote)}"` : ''}>${esc(said ?? q.quote)}</blockquote><figcaption class="quote-by">— ${who}</figcaption>`;
    card.querySelector('.quote-count')!.textContent = `${i + 1} / ${list.length}`;
  };
  onLanguage(() => show()); // the MXL logo turned the language
  const step = (d: number) => { i = (i + d + list.length) % list.length; show(); };
  nav.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-q]');
    if (b) { step(+b.dataset.q!); restart(); }
  });
  // turns only while the card is on screen (lazy off screen)
  let seen = false;
  const restart = () => { clearInterval(timer); if (seen && list.length > 1) timer = window.setInterval(() => step(1), TURN_MS); };
  new IntersectionObserver(([en]) => { seen = !!en?.isIntersecting; restart(); }).observe(card);
  void fetch('./testimonials.json', { cache: 'no-cache' }).then((r) => r.json()).then((d: { testimonials?: Quote[] }) => {
    list = (d.testimonials ?? []).filter((q) => q?.quote && q?.by);
    if (!list.length) { card.remove(); return; }
    nav.hidden = list.length < 2;
    show();
    restart();
  }).catch(() => card.remove());
}
