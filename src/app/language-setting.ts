/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LANGUAGE row of Settings: the language that the console shows, in every theme.
 *
 * Why: no logo changes the language (XTM (Ward-Beck XTM console) #334: a click on a badge changed what the operator reads on
 * air). The MXL (Media eXchange Layer) logo did it, and later the MXL theme alone showed the chosen language, so a push
 * on that logo still changed the words. Now the language is chosen here and shows in every theme. Used by: src/app.ts.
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
  // the list follows the language that shows (a choice by the address, or in another window)
  onLanguage(() => { select.value = document.documentElement.lang.split('-')[0]!; });
}
