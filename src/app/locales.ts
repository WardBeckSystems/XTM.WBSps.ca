/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The languages of the Rosetta Stone and the countries each is spoken in (user, 2026-12-06: the EBU list, "I would
 * like each of these to be a part of the URL"). Every language-country pair is an address: xtm.wbsps.ca/fr-CA,
 * /de-CH, /ar-EG … (public/.htaccess serves the app there; src/app/rosetta.ts reads and writes it).
 *
 * The MXL logo pushed again steps through CYCLE (below), the EBU five; the rest by their address. The next language is taken in the same
 * country when it is spoken there (en-CA → fr-CA, fr-CH → de-CH, it-CH → … → rm-CH), else in its home country.
 */

export interface Language {
  code: string;
  /** its name in English (the URL list, the guide) */
  en: string;
  /** the countries it is spoken in, home first */
  countries: string[];
  rtl?: boolean;
}

export const LANGUAGES: Language[] = [
  // the first five, as they were (public/rosetta.json holds their words; the rest are public/rosetta/<code>.json)
  { code: 'en', en: 'English', countries: ['CA', 'GB', 'IE', 'MT'] },
  { code: 'fr', en: 'French', countries: ['FR', 'BE', 'CA', 'LU', 'MC', 'CH'] },
  { code: 'de', en: 'German', countries: ['DE', 'AT', 'BE', 'LU', 'CH'] },
  { code: 'nl', en: 'Dutch', countries: ['NL', 'BE'] },
  { code: 'uk', en: 'Ukrainian', countries: ['UA'] },
  { code: 'sq', en: 'Albanian', countries: ['AL', 'MK'] },
  { code: 'ar', en: 'Arabic', countries: ['EG', 'DZ', 'JO', 'LB', 'LY', 'MA', 'TN'], rtl: true },
  { code: 'hy', en: 'Armenian', countries: ['AM'] },
  { code: 'az', en: 'Azerbaijani', countries: ['AZ'] },
  { code: 'bs', en: 'Bosnian', countries: ['BA'] },
  { code: 'bg', en: 'Bulgarian', countries: ['BG'] },
  { code: 'ca', en: 'Catalan', countries: ['AD'] },
  { code: 'hr', en: 'Croatian', countries: ['HR', 'BA'] },
  { code: 'cs', en: 'Czech', countries: ['CZ'] },
  { code: 'da', en: 'Danish', countries: ['DK'] },
  { code: 'et', en: 'Estonian', countries: ['EE'] },
  { code: 'fi', en: 'Finnish', countries: ['FI'] },
  { code: 'ka', en: 'Georgian', countries: ['GE'] },
  { code: 'el', en: 'Greek', countries: ['GR', 'CY'] },
  { code: 'he', en: 'Hebrew', countries: ['IL'], rtl: true },
  { code: 'hu', en: 'Hungarian', countries: ['HU'] },
  { code: 'is', en: 'Icelandic', countries: ['IS'] },
  { code: 'ga', en: 'Irish', countries: ['IE'] },
  { code: 'it', en: 'Italian', countries: ['IT', 'SM', 'CH', 'VA'] },
  { code: 'la', en: 'Latin', countries: ['VA'] },
  { code: 'lv', en: 'Latvian', countries: ['LV'] },
  { code: 'lt', en: 'Lithuanian', countries: ['LT'] },
  { code: 'lb', en: 'Luxembourgish', countries: ['LU'] },
  { code: 'mk', en: 'Macedonian', countries: ['MK'] },
  { code: 'mt', en: 'Maltese', countries: ['MT'] },
  { code: 'cnr', en: 'Montenegrin', countries: ['ME'] },
  { code: 'nb', en: 'Norwegian', countries: ['NO'] },
  { code: 'pl', en: 'Polish', countries: ['PL'] },
  { code: 'pt', en: 'Portuguese', countries: ['PT'] },
  { code: 'ro', en: 'Romanian', countries: ['RO', 'MD'] },
  { code: 'rm', en: 'Romansh', countries: ['CH'] },
  { code: 'sr', en: 'Serbian', countries: ['RS', 'BA'] },
  { code: 'sk', en: 'Slovak', countries: ['SK'] },
  { code: 'sl', en: 'Slovenian', countries: ['SI'] },
  { code: 'es', en: 'Spanish', countries: ['ES'] },
  { code: 'sv', en: 'Swedish', countries: ['SE', 'FI'] },
  { code: 'zgh', en: 'Tamazight', countries: ['MA', 'DZ'] },
  { code: 'tr', en: 'Turkish', countries: ['TR', 'CY'] },
];

export const LANG_CODES = LANGUAGES.map((l) => l.code);
/** the words of these are in public/rosetta.json; every other language has its own file */
export const BUILT_IN = new Set(['en', 'fr', 'de', 'nl', 'uk']);

/** A locale: a language in a country (fr-CA). */
export interface Locale { lang: string; country: string }
export const tagOf = (l: Locale) => `${l.lang}-${l.country}`;

/** "fr-ca", "FR-CA", "fr" (the old setting) → the locale, or null when it is not one of ours */
export function parseLocale(s: string | null | undefined): Locale | null {
  const m = /^([a-z]{2,3})(?:[-_]([a-z]{2}))?$/i.exec(s ?? '');
  if (!m) return null;
  const L = LANGUAGES.find((x) => x.code === m[1]!.toLowerCase());
  if (!L) return null;
  const c = (m[2] ?? '').toUpperCase();
  return { lang: L.code, country: L.countries.includes(c) ? c : L.countries[0]! };
}

/** the next language after this one, in the same country when it is spoken there */
/** The languages the MXL logo steps through (user, 2026-12-06: "EBU 5 only"): the ones whose tooltips read as whole
 *  sentences. The others are shown by their address (/es-ES …); from one of them the logo goes back to English. */
export const CYCLE = ['en', 'fr', 'de', 'nl', 'uk'];
export function nextLocale(cur: Locale): Locale {
  const i = CYCLE.indexOf(cur.lang);
  const L = LANGUAGES.find((x) => x.code === CYCLE[(i + 1) % CYCLE.length])!;
  return { lang: L.code, country: L.countries.includes(cur.country) ? cur.country : L.countries[0]! };
}

/** A locale at the end of the page's path (/fr-CA, /XTM/fr-CA/) and the path without it. */
export const LOCALE_PATH = /\/([a-z]{2,3}-[a-z]{2})\/?$/i;
export function pathLocale(): Locale | null {
  const m = LOCALE_PATH.exec(location.pathname);
  return m ? parseLocale(m[1]) : null;
}
/** The app's own folder when the page is the console itself (root, index.html or a locale); null on a page of its
 *  own (/M494.3, /tcr), whose address is left as it is. */
export function appFolder(): string | null {
  const p = location.pathname;
  const m = LOCALE_PATH.exec(p);
  if (m) return p.slice(0, m.index + 1);
  if (p.endsWith('/')) return p;
  if (p.endsWith('/index.html')) return p.slice(0, -'index.html'.length);
  return null;
}
