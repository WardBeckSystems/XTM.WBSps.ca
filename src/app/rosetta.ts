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
 */

export type Lang = 'en' | 'fr' | 'de' | 'nl' | 'uk';
export const LANGS: Lang[] = ['en', 'fr', 'de', 'nl', 'uk'];
const KEY = 'xtm.lang';

interface Doc { languages: { code: Lang; name: string }[]; words: (Record<Lang, string> & { exact?: boolean })[] }
let doc: Doc | null = null;
let chosen: Lang = (() => { try { const v = localStorage.getItem(KEY) as Lang | null; return v && LANGS.includes(v) ? v : 'en'; } catch { return 'en'; } })();
/** what is shown: the chosen language in MXL, English elsewhere (or until the list has loaded) */
let lang: Lang = 'en';
let re: RegExp | null = null;
const exact = new Map<string, Record<Lang, string>>();
const anyCase = new Map<string, Record<Lang, string>>();
const cache = new Map<string, string>();

const isMxl = () => document.body?.classList.contains('theme-mxl') ?? false;
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function build(d: Doc): void {
  for (const w of d.words) (w.en === w.en.toLowerCase() && !w.exact ? anyCase : exact).set(w.en, w);
  const keys = d.words.map((w) => w.en).sort((a, b) => b.length - a.length).map(escRe);
  // a whole word, not part of a name joined by . - _ / @ (APK.audio, Ward-Beck.ca, wbs-coms-line1 stay as they are)
  re = new RegExp(`(?<![\\p{L}\\p{N}._/@-])(?:${keys.join('|')})(?![\\p{L}\\p{N}_/@-]|\\.[\\p{L}\\p{N}])`, 'giu');
}

const upper = (s: string) => s.toLocaleUpperCase(lang);
/** one string, in the language shown */
export function rosetta(s: string): string {
  if (lang === 'en' || !re || !s || !/\p{L}{2}/u.test(s)) return s;
  const hit = cache.get(s);
  if (hit !== undefined) return hit;
  let gone = false;
  let out = s.replace(re, (m) => {
    const w = exact.get(m) ?? anyCase.get(m.toLowerCase());
    if (!w) return m;
    const t = w[lang];
    if (t === undefined) return m;
    if (t === '') { gone = true; return ''; } // a word the language does without (Ukrainian has no "the")
    if (m.length > 1 && m === m.toUpperCase()) return upper(t);
    if (m[0] !== m[0]!.toLowerCase()) return upper(t[0]!) + t.slice(1);
    return t;
  });
  if (gone) out = out.replace(/(\S) {2,}(?=\S)/g, '$1 ').replace(/^ (?=\S)/, '');
  if (cache.size > 20000) cache.clear();
  cache.set(s, out);
  return out;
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
  const en = textOut.get(n) === v ? textEn.get(n)! : v;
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
  const base = last!.get(a) === v ? en.get(a)! : v;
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
  return t === s ? s : upper(t).slice(0, s.length).padEnd(s.length, ' ');
}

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

async function apply(): Promise<void> {
  if (!doc && isMxl() && chosen !== 'en') {
    try {
      doc = await (await fetch(`${import.meta.env.BASE_URL}rosetta.json`, { cache: 'no-cache' })).json();
      build(doc!);
    } catch { return; }
  }
  const want: Lang = isMxl() && doc ? chosen : 'en';
  if (want === lang) return;
  lang = want;
  cache.clear();
  document.documentElement.lang = lang;
  watcher.disconnect();
  doTree(document.body);
  if (lang !== 'en') watcher.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  const btn = document.getElementById('btnMxl');
  const name = doc?.languages.find((l) => l.code === lang)?.name ?? 'English';
  if (btn) btn.dataset.lang = lang, btn.setAttribute('aria-description', name);
  listeners.forEach((f) => f());
  window.dispatchEvent(new Event('resize')); // canvases and dot-matrix screens draw again
}

/** The MXL logo pushed again: the next language. */
export function cycleLanguage(): void {
  chosen = LANGS[(LANGS.indexOf(chosen) + 1) % LANGS.length]!;
  try { localStorage.setItem(KEY, chosen); } catch { /* private mode */ }
  void show();
}
/** Into MXL from another theme: English, as it starts. */
export function resetLanguage(): void {
  chosen = 'en';
  try { localStorage.setItem(KEY, chosen); } catch { /* private mode */ }
  void show();
}

export function initRosetta(): void {
  (window as any).cycleLanguage = cycleLanguage;
  (window as any).resetLanguage = resetLanguage;
  // the theme is a body class: leaving MXL is English, coming back the language chosen
  new MutationObserver(() => void show()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  void show();
}
