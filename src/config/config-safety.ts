/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a .WBS console file must not carry: a password on the way out, and HTML (HyperText Markup Language) markup on
 * the way in.
 *
 * Why a separate file: a console file is made to be copied and shared. The rules for a file from another person are
 * here, apart from the grouping of the settings (config-whole.ts).
 */

/** The settings that hold a password: the setting's key, the field, and the fields that name where the password is sent. */
const SECRETS: Record<string, { field: string; sentTo: string[] }> = {
  'xtm.vlc': { field: 'password', sentTo: ['host', 'port'] },
};

/** The opening of an HTML tag. */
const TAG = /<[a-z!/?]/i;
/** An event handler attribute, with what stands before it. */
const HANDLER = /[\s/"']on[a-z]+\s*=/i;

/**
 * Tells if a text opens a tag, or has a quote with an event handler attribute anywhere after it.
 *
 * Why: a quote ends the attribute that a page puts the text in, and other attributes can stand before the handler.
 * The handler is searched from the first quote on, once, so that a long text with many quotes stays quick.
 */
function marksUp(text: string): boolean {
  if (TAG.test(text)) return true;
  const quote = text.search(/["']/);
  return quote >= 0 && HANDLER.test(text.slice(quote));
}

/** Gives the object in a JSON (JavaScript Object Notation) text, or null when the text is not an object. */
function objectOf(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Tells if a setting holds markup in any name or text inside it. A text that is itself JSON is read too.
 *
 * Why: the pages draw stored names with `innerHTML`. A setting from another person's file must not be able to run a
 * script in this page, which can control the Tap.
 */
export function holdsMarkup(value: unknown): boolean {
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed !== value) return holdsMarkup(parsed);
    } catch { /* a plain text */ }
    return marksUp(value);
  }
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([name, inner]) => marksUp(name) || holdsMarkup(inner));
}

/** Gives the setting's text with no password in it. Why: the export must not put a password into the file. */
export function withoutSecret(key: string, text: string): string {
  const secret = SECRETS[key], stored = secret ? objectOf(text) : null;
  if (!secret || !stored) return text;
  delete stored[secret.field];
  return JSON.stringify(stored);
}

/**
 * Gives the text to restore with this browser's password put back, when the file has none and sends it to the same
 * place. A file that has its own password keeps it.
 *
 * Why: a file from another person must not send the password of this browser to their address.
 */
export function withKeptSecret(key: string, text: string, current: string | null): string {
  const secret = SECRETS[key];
  const restored = secret ? objectOf(text) : null, kept = secret && current ? objectOf(current) : null;
  if (!secret || !restored || !kept || secret.field in restored || !(secret.field in kept)) return text;
  if (!secret.sentTo.every((name) => restored[name] === kept[name])) return text;
  return JSON.stringify({ ...restored, [secret.field]: kept[secret.field] });
}
