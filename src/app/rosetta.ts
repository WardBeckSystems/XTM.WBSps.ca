/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The Rosetta Stone (user, 2026-12-06: "MXL every time you press the MXL logo all the text should change languages
 * … EBU … FRENCH, GERMAN, DUTCH", "UKRAINIAN", "I would like this EBU languages to cover a list of words like a
 * rosetta stone"): public/rosetta.json, every word of the console beside its French, German, Dutch and Ukrainian.
 *
 * In the MXL theme the MXL logo pushed again turns the language: English → Français → Deutsch → Nederlands →
 * Українська → English (index.html switchOrCycleTab). Coming into MXL from another theme starts in English (a logo
 * push is a full reset); the other themes are always English.
 *
 * Word by word, the longest phrase first, the case of the original kept (KEY LABELS stay capitals). Everything the
 * page shows: its text, titles and aria labels (a MutationObserver keeps up as views draw), the canvases' text
 * (fillText / strokeText / measureText) and the dot-matrix screens (dot-matrix.ts calls rosettaDots). The English is
 * kept beside each node, so English comes back exactly.
 *
 * Every language of the EBU list (src/app/locales.ts), each in each country it is spoken in, is an address (user,
 * 2026-12-06: "I would like each of these to be a part of the URL"): xtm.wbsps.ca/fr-CA opens MXL in French, and each
 * push of the logo writes the language shown into the address (English with no country of its own is the bare
 * address). The first five keep their words here in rosetta.json; the others are public/rosetta/<code>.json, loaded
 * when first shown. A word a language's file lacks (a new one) stays in English. Arabic and Hebrew are written right
 * to left inside their own text (the console's layout stays as it is); on dot-matrix screens they run right to left.
 */
import { BUILT_IN, LANGUAGES, appFolder, nextLocale, parseLocale, pathLocale, tagOf, type Locale } from './locales';

export type Lang = string;
/** the language alone, for the Rosetta guide (public/rosetta.html); the locale (fr-CA) beside it */
const KEY = 'xtm.lang';
const KEY_LOCALE = 'xtm.locale';

interface Doc {
  languages: { code: Lang; name: string }[];
  words: (Record<Lang, string> & { exact?: boolean; name?: boolean })[];
  /** whole sentences (the tooltips), each number a # put back in order: read as sentences, not word by word */
  sentences?: Record<Lang, string>[];
}
/** a language of its own file: its name and its words by their English */
interface LangFile { code: string; name: string; dir?: 'ltr' | 'rtl'; words: Record<string, string> }
let doc: Doc | null = null;
const files = new Map<string, LangFile>();
const EN: Locale = { lang: 'en', country: 'CA' };
/** the locale chosen: the address's (/fr-CA) first, else the one this browser last turned to */
let chosen: Locale = pathLocale() ?? (() => {
  try { return parseLocale(localStorage.getItem(KEY_LOCALE) ?? localStorage.getItem(KEY)) ?? EN; } catch { return EN; }
})();
/** what is shown: the chosen language in MXL, English elsewhere (or until the list has loaded) */
let lang: Lang = 'en';
let country = 'CA';
let re: RegExp | null = null;
const exact = new Map<string, Record<Lang, string>>();
const anyCase = new Map<string, Record<Lang, string>>();
const cache = new Map<string, string>();
/** names in capitals: the name entries again, by their capitals form */
const shout = new Map<string, Doc['words'][number]>();
const sentences = new Map<string, Record<Lang, string>>();
const NUM = /\d+(?:\.\d+)?/g;
/** a word in the language shown: rosetta.json's own column, or the language's file */
const wordIn = (w: Record<Lang, string>): string | undefined => {
  const t = BUILT_IN.has(lang) ? w[lang] : files.get(lang)?.words[w.en!];
  // Swiss and Liechtenstein German write ss for ß
  return t !== undefined && lang === 'de' && (country === 'CH' || country === 'LI') ? t.replace(/ß/g, 'ss') : t;
};
const isRtl = (l: string) => !!LANGUAGES.find((x) => x.code === l)?.rtl;

const isMxl = () => document.body?.classList.contains('theme-mxl') ?? false;
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function build(d: Doc): void {
  for (const t of d.sentences ?? []) sentences.set(t.en, t);
  for (const w of d.words) (w.en === w.en.toLowerCase() && !w.exact ? anyCase : exact).set(w.en, w);
  // a name in capitals (BLUETOOTH, MICROCOM) is the same name
  for (const w of d.words) if (w.name && w.en !== w.en.toUpperCase()) shout.set(w.en.toUpperCase(), w);
  const keys = d.words.map((w) => w.en).sort((a, b) => b.length - a.length).map(escRe);
  // a whole word, not part of a name joined by . - _ / @ (APK.audio, Ward-Beck.ca, wbs-coms-line1 stay as they are)
  re = new RegExp(`(?<![\\p{L}\\p{N}._/@-])(?:${keys.join('|')})(?![\\p{L}\\p{N}_/@-]|\\.[\\p{L}\\p{N}])`, 'giu');
}

// Georgian has no capitals on screen (its Mtavruli capitals are display letters few fonts carry)
const upper = (s: string) => (lang === 'ka' ? s : s.toLocaleUpperCase(lang));
/** Every translation made, back to its English (any language): text the app copies from a translated label (a
 *  footer key's name, a picker's aria-label) comes back here as English, never as the language it was read in. */
const back = new Map<string, string>();
function toEnglish(s: string): string {
  const e = back.get(s);
  if (e !== undefined) return e;
  if (s.length < 4) return s;
  const l = back.get(s.toLocaleLowerCase());
  if (l === undefined) return s;
  return s === s.toLocaleUpperCase() ? l.toUpperCase() : l;
}
function remember(en: string, out: string): void {
  if (out === en) return;
  if (back.size > 60000) back.clear();
  back.set(out, en);
  if (out.length >= 4) back.set(out.toLocaleLowerCase(), en);
}

/** one string, in the language shown */
export function rosetta(s: string): string {
  if (s && back.size) s = toEnglish(s);
  if (lang === 'en' || !re || !s || !/\p{L}{2}/u.test(s)) return s;
  const hit = cache.get(s);
  if (hit !== undefined) return hit;
  // a whole sentence first (a tooltip), its numbers put back in the order they came
  const whole = sentences.get(s.replace(NUM, '#'))?.[lang];
  let out: string;
  if (whole) {
    const nums = s.match(NUM) ?? [];
    let k = 0;
    out = whole.replace(/#/g, () => nums[k++] ?? '#');
    // in a language of other letters (Ukrainian) every Latin word left in it (a stream's name, Bit Spitter) goes
    // through the word list too; in a Latin one only the key names left in English capitals (LINE, TALK), so the
    // tooltip says what the key says and a French or German word is never read as English
    out = otherLetters()
      ? byWord(out)
      : out.replace(/(?<![\p{L}\p{N}._/@-])[A-Z]{2,}(?![\p{L}\p{N}_/@-])/gu, (m) => {
          const w = exact.get(m) ?? shout.get(m) ?? anyCase.get(m.toLowerCase());
          const t = w && wordIn(w);
          return t ? upper(t) : m;
        });
  } else out = byWord(s);
  if (cache.size > 20000) cache.clear();
  cache.set(s, out);
  remember(s, out);
  return out;
}

/** the language shown is written in other letters than Latin (its own name tells: Українська) */
const otherLetters = () => /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(doc?.languages.find((l) => l.code === lang)?.name ?? '');

/** word by word (the longest phrase first), each in the original's case */
// data inside a sentence stays as typed: a JSON body, an HTTP method before its path (the TAP's log lines)
const AS_TYPED = /(\{[^{}]*"[^{}]*\}|\b(?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)(?= \/))/;
function byWord(s: string): string {
  if (AS_TYPED.test(s)) return s.split(AS_TYPED).map((part, i) => (i % 2 ? part : part && byWord1(part))).join('');
  return byWord1(s);
}
function byWord1(s: string): string {
  let gone = false;
  let out = s.replace(re!, (m) => {
    const w = exact.get(m) ?? shout.get(m) ?? anyCase.get(m.toLowerCase());
    if (!w) return m;
    const t = wordIn(w);
    if (t === undefined) return m;
    if (t === '') { gone = true; return ''; } // a word the language does without (Ukrainian has no "the")
    if (m.length > 1 && m === m.toUpperCase()) return upper(t);
    if (m[0] !== m[0]!.toLowerCase()) return upper(t[0]!) + t.slice(1);
    return t;
  });
  if (gone) out = out.replace(/(\S) {2,}(?=\S)/g, '$1 ').replace(/^ (?=\S)/, '');
  // Ukrainian: a name not in the list (a maker's name from the PTP vendor list: Presonus) spelt in Cyrillic
  if (lang === 'uk') out = out.replace(/(?<![\p{L}\p{N}._/@+-])[A-Z][a-z]{2,}(?![\p{L}\p{N}_/@+-]|\.[\p{L}\p{N}])/gu, cyrillic);
  return out;
}

/** a Latin name in Ukrainian letters, by its sounds (user, 2026-12-06: "Transliterate in Ukrainian") */
const SOUNDS: [RegExp, string][] = [
  [/sch/g, 'ш'], [/sh/g, 'ш'], [/ch/g, 'ч'], [/th/g, 'т'], [/ph/g, 'ф'], [/ck/g, 'к'], [/qu/g, 'кв'], [/oo/g, 'у'], [/ee/g, 'і'],
  [/ea/g, 'і'], [/ou/g, 'ау'], [/c(?=[eiy])/g, 'с'], [/ge(?=[aeiou]|$)/g, 'дже'], [/x/g, 'кс'], [/j/g, 'дж'], [/w/g, 'в'],
  [/y$/g, 'і'], [/(?<=[aeiou])y/g, 'й'], [/ye/g, 'є'], [/yu/g, 'ю'], [/ya/g, 'я'],
];
const LETTER: Record<string, string> = {
  a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'і', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п',
  q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', y: 'и', z: 'з',
};
function cyrillic(w: string): string {
  if (!/[aeiouy]/.test(w.slice(1))) return w; // a channel's name (Lrs, Rrs), not a word
  let t = w.toLowerCase();
  for (const [re, c] of SOUNDS) t = t.replace(re, c);
  t = t.replace(/[a-z]/g, (ch) => LETTER[ch] ?? ch);
  return t[0]!.toUpperCase() + t.slice(1);
}

// ───── the page: text nodes and the attributes a reader sees ─────
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'] as const;
/** each node's English, and what was last written over it (anything else there now is new English from the app) */
const textEn = new WeakMap<Text, string>();
const textOut = new WeakMap<Text, string>();
const attrEn = new WeakMap<Element, Map<string, string>>();
const attrOut = new WeakMap<Element, Map<string, string>>();
// <code> is left as typed (commands); a <pre> map or table is words like any other (the MIDI map)
const SKIP = 'script,style,textarea,input,code,[contenteditable],.notranslate';

function doText(n: Text): void {
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  const v = n.nodeValue ?? '';
  const en = textOut.get(n) === v ? textEn.get(n)! : toEnglish(v);
  const out = rosetta(en);
  textEn.set(n, en);
  textOut.set(n, out);
  if (out !== v) n.nodeValue = out;
}

function doAttr(el: Element, a: string): void {
  const v = el.getAttribute(a);
  if (v == null) return;
  let en = attrEn.get(el), last = attrOut.get(el);
  if (!en) { en = new Map(); attrEn.set(el, en); last = new Map(); attrOut.set(el, last); }
  const base = last!.get(a) === v ? en.get(a)! : toEnglish(v);
  const out = rosetta(base);
  en.set(a, base);
  last!.set(a, out);
  if (out !== v) el.setAttribute(a, out);
}

function doTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) { doText(root as Text); return; }
  if (!(root instanceof Element) && root !== document) return;
  if (root instanceof Element) {
    if (root.matches(SKIP)) return;
    for (const a of ATTRS) if (root.hasAttribute(a)) doAttr(root, a);
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    if (n.nodeType === Node.TEXT_NODE) doText(n as Text);
    else for (const a of ATTRS) if ((n as Element).hasAttribute(a)) doAttr(n as Element, a);
  }
}

/** An element's text as the app wrote it, in English, whatever the page shows now (for code that reads the page's
 *  own text back to lay it out again, src/modules/foot-title.ts: reading the translation would keep it). */
export function englishText(el: Element): string {
  let out = '';
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    const t = n as Text, v = t.nodeValue ?? '';
    out += textOut.get(t) === v ? textEn.get(t)! : v;
  }
  return out;
}

const watcher = new MutationObserver((recs) => {
  for (const r of recs) {
    if (r.type === 'characterData') doText(r.target as Text);
    else if (r.type === 'attributes') doAttr(r.target as Element, r.attributeName!);
    else r.addedNodes.forEach(doTree);
  }
});

// ───── canvases: their text drawn in the language shown ─────
for (const proto of [globalThis.CanvasRenderingContext2D?.prototype, (globalThis as any).OffscreenCanvasRenderingContext2D?.prototype]) {
  if (!proto) continue;
  for (const f of ['fillText', 'strokeText', 'measureText'] as const) {
    const orig = (proto as any)[f];
    if (typeof orig !== 'function') continue;
    (proto as any)[f] = function (this: unknown, t: unknown, ...a: unknown[]) {
      return orig.call(this, lang === 'en' || typeof t !== 'string' ? t : rosetta(t), ...a);
    };
  }
}

/** A dot-matrix screen's text: translated, kept to the cells it had (dot-matrix.ts folds what the font lacks). */
export function rosettaDots(s: string): string {
  if (lang === 'en') return s;
  const t = rosetta(s);
  if (t === s) return s;
  // the whole translation, never cut: a longer one is drawn with smaller dots in the same width (dot-matrix.ts)
  let fit = upper(t);
  if (fit.length > s.length) fit = fit.trim();
  fit = fit.length < s.length ? fit.padEnd(s.length, ' ') : fit;
  return isRtl(lang) ? visual(fit) : fit;
}

/** Right-to-left text laid out for a screen drawn cell by cell from the left: the whole reversed, then each run of
 *  left-to-right characters (numbers, Latin names) turned back so it still reads forwards. */
const visual = (s: string): string =>
  [...s].reverse().join('').replace(/[\p{N}\p{Script=Latin}][\p{N}\p{Script=Latin}.:%/+-]*/gu, (r) => [...r].reverse().join(''));

// ───── turning it ─────
const listeners = new Set<() => void>();
/** Called when the language shown changes (views drawn from strings, canvases, may draw again). */
export const onLanguage = (fn: () => void) => { listeners.add(fn); };

/** one change at a time, each reading the latest choice when its turn comes (quick pushes while the list loads) */
let queue: Promise<void> = Promise.resolve();
function show(): Promise<void> {
  queue = queue.then(apply, apply);
  return queue;
}

const fetchJson = async (f: string) => (await fetch(`${import.meta.env.BASE_URL}${f}`, { cache: 'no-cache' })).json();

/** The address names the locale shown: /fr-CA, or the bare address for English with no country of its own. A page
 *  of its own (/M494.3, /tcr) keeps its address. */
function writeAddress(shown: Locale): void {
  const dir = appFolder();
  if (dir == null) return;
  const L = LANGUAGES.find((x) => x.code === shown.lang)!;
  const bare = shown.lang === 'en' && (!pathLocale() || !L.countries.includes(shown.country) || !isMxl());
  const path = bare ? dir : `${dir}${tagOf(shown)}`;
  if (path !== location.pathname) history.replaceState(history.state, '', `${path}${location.search}${location.hash}`);
}

async function apply(): Promise<void> {
  if (isMxl() && chosen.lang !== 'en') {
    try {
      if (!doc) { doc = await fetchJson('rosetta.json'); build(doc!); }
      if (!BUILT_IN.has(chosen.lang) && !files.has(chosen.lang)) files.set(chosen.lang, await fetchJson(`rosetta/${chosen.lang}.json`));
    } catch { return; }
  }
  const want: Locale = isMxl() && doc ? chosen : EN;
  writeAddress(want);
  if (want.lang === lang && want.country === country) return;
  lang = want.lang;
  country = want.country;
  cache.clear();
  document.documentElement.lang = lang === 'en' ? 'en' : `${lang}-${country}`;
  watcher.disconnect();
  doTree(document.body);
  if (lang !== 'en') watcher.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  const btn = document.getElementById('btnMxl');
  const name = (BUILT_IN.has(lang) ? doc?.languages.find((l) => l.code === lang)?.name : files.get(lang)?.name) ?? 'English';
  if (btn) btn.dataset.lang = lang, btn.setAttribute('aria-description', name);
  listeners.forEach((f) => f());
  window.dispatchEvent(new Event('resize')); // canvases and dot-matrix screens draw again
}

/** The MXL logo pushed again: the next language. */
function choose(l: Locale): void {
  chosen = l;
  try { localStorage.setItem(KEY, l.lang); localStorage.setItem(KEY_LOCALE, tagOf(l)); } catch { /* private mode */ }
  void show();
}
export function cycleLanguage(): void { choose(nextLocale(chosen)); }
/** Into MXL from another theme: English, as it starts (in the country the address had). */
export function resetLanguage(): void { choose({ lang: 'en', country: EN.country }); }
/** A locale by its tag (fr-CA), as the address would carry it. */
export function setLocale(tag: string): void { const l = parseLocale(tag); if (l) choose(l); }

export function initRosetta(): void {
  (window as any).cycleLanguage = cycleLanguage;
  (window as any).resetLanguage = resetLanguage;
  (window as any).setLocale = setLocale;
  // the theme is a body class: leaving MXL is English, coming back the language chosen
  new MutationObserver(() => void show()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  void show();
}
