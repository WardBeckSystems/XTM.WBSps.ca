/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL LANGUAGE row of Settings: the language that the console shows in the MXL (Media eXchange Layer) theme.
 *
 * Why: the MXL logo no longer changes the language (XTM (Ward-Beck XTM console) #334: a click on a badge changed what the operator reads on
 * air), so it is chosen here. Used by: src/app.ts.
 */
import { setLocale, onLanguage } from '../../SUB MODULE - Rosetta.WBSps.ca/web/rosetta';
import { LANGUAGES, parseLocale, pathLocale } from '../../SUB MODULE - Rosetta.WBSps.ca/web/locales';

/** The locale kept in this browser (the key that SUB MODULE - Rosetta.WBSps.ca/web/rosetta.ts writes). */
const storedLocale = () => { try { return parseLocale(localStorage.getItem('xtm.locale')); } catch { return null; } };

/** Fills the list of #selectLanguage and applies a choice. Why: src/app.ts calls it one time, before Settings draws its faces. */
export function initialiseLanguageSetting(): void {
  const select = document.getElementById('selectLanguage') as HTMLSelectElement | null;
  if (!select) return;
  select.replaceChildren(...LANGUAGES.map((language) => new Option(language.en, language.code)));
  select.value = (pathLocale() ?? storedLocale())?.lang ?? 'en';
  select.addEventListener('change', () => {
    // the country of the address first (/de-CH), as rosetta.ts and the list above do
    const country = (pathLocale() ?? storedLocale())?.country;
    // a country where the language is not spoken becomes its home country (parseLocale)
    setLocale(country ? `${select.value}-${country}` : select.value);
  });
  // outside MXL the page is in English whatever was chosen: the list keeps the choice
  onLanguage(() => { if (document.body.classList.contains('theme-mxl')) select.value = document.documentElement.lang.split('-')[0]!; });
}
