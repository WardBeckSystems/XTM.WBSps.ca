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
 * - Under the quotes, the wall of fame scrolls: the society's supporters and contributors (user, 2026-12-17: "the wall
 *   of fame of the donations should scroll below the what people say", "that should be a json file shared between
 *   repositories"). The list is supporters.json in WardBeckSystems/preservation-society, read live, so a name added there shows
 *   on every site without a deploy. No network, no list: the wall stays hidden.
 *
 * Used by: src/app.ts.
 */

import { onLanguage } from '../../Rosetta.WBSps.ca/web/rosetta';

/** One quote from testimonials.json. `in` holds translations by language code. Why: the card reads this shape. */
interface Quote { quote: string; by: string; where?: string; date?: string; in?: Partial<Record<'fr' | 'de' | 'nl' | 'uk', string>> }

/** One person of supporters.json. */
interface Supporter { name: string; as?: string[]; for?: string; since?: string; pin?: number }
/** The shared wall of fame (one file for every repository and site). */
const FAME_URL = 'https://raw.githubusercontent.com/WardBeckSystems/preservation-society/main/supporters.json';
/** The scroll's pace, s per name. Why: slow enough to read each name once as it passes. */
const FAME_SECONDS_PER_NAME = 2.5;

/** The time between two quotes, in milliseconds. Why: the card changes the quote by itself. */
const TURN_MILLISECONDS = 12000;
/** Escapes text for HTML (HyperText Markup Language). Why: the quotes go into innerHTML. */
const escapeText = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/**
 * Fills the QUOTES module (#settingsStage .set-quote-home), loads testimonials.json and starts the turn timer.
 *
 * Why: src/app.ts calls it once, after the settings racks are built. The module removes itself when the list is empty
 * or cannot load.
 */
export function initialiseTestimonials(): void {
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
  const fig = card.querySelector<HTMLElement>('.quote-fig')!, navigation = card.querySelector<HTMLElement>('.quote-nav')!;
  let list: Quote[] = [], quoteIndex = 0, timer = 0;
  const show = () => {
    const quote = list[quoteIndex];
    if (!quote) return;
    const who = [quote.by, quote.where].filter(Boolean).map(escapeText).join(', ');
    // Show the translation into the current language (the MXL (Media eXchange Layer) logo, Rosetta.WBSps.ca/web/rosetta.ts) when there is one.
    // The tooltip then shows the original words.
    const said = quote.in?.[document.documentElement.lang as keyof NonNullable<Quote['in']>];
    fig.innerHTML = `<blockquote class="quote-text notranslate"${said ? ` title="${escapeText(quote.quote)}"` : ''}>${escapeText(said ?? quote.quote)}</blockquote><figcaption class="quote-by">— ${who}</figcaption>`;
    card.querySelector('.quote-count')!.textContent = `${quoteIndex + 1} / ${list.length}`;
  };
  onLanguage(() => show()); // The MXL logo changed the language.
  const step = (offset: number) => { quoteIndex = (quoteIndex + offset + list.length) % list.length; show(); };
  navigation.addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as Element).closest<HTMLElement>('[data-q]');
    if (button) { step(+button.dataset.q!); restart(); }
  });
  // The quotes change only while the card is on the screen ("lazy off screen").
  let seen = false;
  const restart = () => { clearInterval(timer); if (seen && list.length > 1) timer = window.setInterval(() => step(1), TURN_MILLISECONDS); };
  new IntersectionObserver(([entry]) => { seen = !!entry?.isIntersecting; restart(); fame.classList.toggle('fame-run', seen); }).observe(card);
  const fame = wallOfFame(home);
  void fetch('./testimonials.json', { cache: 'no-cache' }).then((response) => response.json()).then((reply: { testimonials?: Quote[] }) => {
    list = (reply.testimonials ?? []).filter((quote) => quote?.quote && quote?.by);
    if (!list.length) { gone(); return; }
    navigation.hidden = list.length < 2;
    show();
    restart();
  }).catch(gone);
}

/** A name that is a company, a site or a family, not one person: shown whole (as tools/engineering/make_index.py). */
const NOT_A_PERSON = /(\.(com|ca|org|net)\b|,|\bLLC\b|\bInc\b|\bElectronics\b|\bAudio\w*\b|\bFamily\b)/i;
/**
 * Gives a person's name as first name and last initial ("Richard L. Hess" → "Richard H."); others whole.
 *
 * Why: the user asked for it (user, 2026-12-17: "first name last initial"); supporters.json keeps the full names.
 */
export function shortName(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length < 2 || NOT_A_PERSON.test(name)) return name;
  return `${words.slice(0, -1).filter((word) => !/^[A-Z]\.$/.test(word)).join(' ')} ${words[words.length - 1][0]}.`;
}

/**
 * Adds the wall of fame under the quotes: the names of supporters.json, rolling up like film credits.
 *
 * Why: the user asked for it (see the file comment). The list is drawn twice, so the roll loops without a jump; it
 * moves only while QUOTES is on the screen (.fame-run), and not at all for a reader who asks for less motion (CSS (Cascading Style Sheets)).
 */
function wallOfFame(home: HTMLElement): HTMLElement {
  const box = document.createElement('section');
  box.className = 'set-fame';
  box.hidden = true;
  box.setAttribute('aria-label', 'Wall of fame');
  // the society's name over it (user, 2026-12-19: "WBSPS.ca wall of fame")
  box.innerHTML = '<div class="fame-head"><span class="notranslate">WBSps.ca</span> WALL OF FAME</div><ul class="fame-pin notranslate"></ul><div class="fame-view"><ul class="fame-roll notranslate"></ul></div>';
  home.append(box);
  void fetch(FAME_URL, { cache: 'no-cache' }).then((response) => response.json()).then((reply: { people?: Supporter[] }) => {
    const all = (reply.people ?? []).filter((person) => person?.name);
    if (!all.length) return;
    // the pinned first, in full and in their order (user, 2026-12-17: "wall of fame should start with Rodger Beck and Ron
    // Ward", "then Eugene and Colleen Johnson"); the rest in three columns, always rolling ("the rest should be 3 columns
    // constantly scrolling")
    const pinned = all.filter((person) => person.pin).sort((first, second) => first.pin! - second.pin!), people = all.filter((person) => !person.pin);
    const title = (person: Supporter) => escapeText([person.as?.join(', '), person.for, person.since && `since ${person.since}`].filter(Boolean).join(' · '));
    const li = (person: Supporter, copy: boolean) => `<li title="${title(person)}"${copy ? ' aria-hidden="true"' : ''}>${escapeText(shortName(person.name))}</li>`;
    box.querySelector<HTMLElement>('.fame-pin')!.innerHTML = pinned.map((person) => `<li title="${title(person)}">${escapeText(person.name)}</li>`).join('');
    const roll = box.querySelector<HTMLElement>('.fame-roll')!;
    // each copy fills whole rows of three, so the loop's half is one copy and the roll never jumps
    const pad = '<li aria-hidden="true"></li>'.repeat((3 - (people.length % 3)) % 3);
    roll.innerHTML = people.map((person) => li(person, false)).join('') + pad + people.map((person) => li(person, true)).join('') + pad;
    roll.style.setProperty('--fame-s', `${Math.max(12, Math.ceil(people.length / 3) * FAME_SECONDS_PER_NAME)}s`);
    box.hidden = false;
  }).catch(() => { /* offline: no wall */ });
  return box;
}
